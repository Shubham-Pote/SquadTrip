import type {
  BreakdownItem,
  Origin,
  Paise,
  PersonalJourney,
  PlanChoice,
  Preference,
  TravelLeg,
  TravelMode,
} from '../../../Shared/types';
import { ORIGINS } from '../../../Shared/types';
import { catalogueOrigin } from '../../../Shared/locations';
import { addDaysIso, diffDaysIso, formatDayMonth, isoToUtcMidnight, isValidIsoDate } from '../../../Shared/dates';
import type { Catalogue, DestinationPackage, LegTemplate, RouteOption, StayOption } from '../../../Data/packages';
import { stableHash } from '../lib/ids';

// Pure planner: no store, no HTTP, no clock. Takes plain inputs and returns deterministic results.

export type WeatherOverride = { destinationId: string; severity: 'disruption' };

export type PlannerInput = {
  members: string[]; // active member IDs in room order
  startDate: string; // room window
  endDate: string;
  revision: number;
  answers: Record<string, Preference>; // effective answers for these members
  catalogue: Catalogue;
  dateMode?: 'fixed' | 'flexible'; // fixed = only the window itself; flexible = any sub-window inside it
  baseline?: PlanChoice;
  window?: { start: string; end: string }; // override search bounds (what-if / dates preview)
  weather?: WeatherOverride; // disruption removes the affected destination from consideration
};

export type MemberQuote = {
  userId: string;
  totalPaise: Paise;
  breakdown: BreakdownItem[];
  personal: PersonalJourney;
};

export type CandidateInternal = {
  candidateId: string;
  choice: PlanChoice;
  destinationId: string;
  destinationName: string;
  stayId: string;
  stayName: string;
  startDate: string;
  endDate: string;
  nights: number;
  sharedPaise: Paise;
  sharedPerPersonPaise: Paise;
  totalGroupPaise: Paise;
  activities: { id: string; name: string; tags: string[] }[];
  activityIds: string[];
  activityNames: string[];
  travelByOrigin: { origin: Origin; routeId: string; label: string; mode: TravelMode; costPaise: Paise }[];
  score: number;
  rawScore: number;
  interestMatchAvg: number;
  interestMatchMin: number;
  budgetLeftAvg: number;
  quotes: Record<string, MemberQuote>;
};

export type PlanDiagnostics = {
  missingAnswers: boolean;
  missingOrigins?: boolean;
  dateStayMatches: number;
  capacityExcluded: number;
  routeFailures: number;
  budgetFailures: number;
};

export type PlanResult = { candidates: CandidateInternal[]; diagnostics: PlanDiagnostics };

const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;
const MODES: TravelMode[] = ['flight', 'train', 'bus', 'cab'];

function routingOrigin(preference?: Preference): Origin | undefined {
  if (!preference) return undefined;
  return catalogueOrigin(preference.origin, preference.originPlaceId);
}

function timeMinutes(value: unknown): number | null {
  if (typeof value !== 'string') return null;
  const match = TIME_PATTERN.exec(value);
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

function validLeg(leg: unknown): leg is LegTemplate {
  if (!leg || typeof leg !== 'object') return false;
  const candidate = leg as Partial<LegTemplate>;
  return (
    timeMinutes(candidate.departTime) !== null &&
    timeMinutes(candidate.arriveTime) !== null &&
    (candidate.arriveDayOffset === 0 || candidate.arriveDayOffset === 1) &&
    MODES.includes(candidate.mode as TravelMode) &&
    typeof candidate.overnight === 'boolean'
  );
}

type ValidRoute = RouteOption & { returnLeg: LegTemplate };

function validRoute(route: RouteOption): route is ValidRoute {
  return (
    route.returnLeg !== null &&
    validLeg(route.outbound) &&
    validLeg(route.returnLeg) &&
    Number.isInteger(route.costPaise) &&
    route.costPaise > 0 &&
    typeof route.returnBufferMinutes === 'number' &&
    Number.isFinite(route.returnBufferMinutes) &&
    route.returnBufferMinutes >= 0
  );
}

function validStay(stay: StayOption): boolean {
  return (
    typeof stay.id === 'string' &&
    stay.id.length > 0 &&
    typeof stay.name === 'string' &&
    Number.isInteger(stay.capacity) &&
    stay.capacity >= 1 &&
    Number.isInteger(stay.nights) &&
    stay.nights >= 1 &&
    Number.isInteger(stay.stayPaise) &&
    stay.stayPaise >= 0 &&
    Number.isInteger(stay.localTravelPaise) &&
    stay.localTravelPaise >= 0
  );
}

function validPackageCosts(pkg: DestinationPackage): boolean {
  return Number.isInteger(pkg.extrasPaise) && pkg.extrasPaise >= 0;
}

function validActivity(activity: { id: string; name: string; tags: string[]; outdoor: boolean }): boolean {
  return (
    typeof activity.id === 'string' &&
    activity.id.length > 0 &&
    typeof activity.name === 'string' &&
    Array.isArray(activity.tags) &&
    activity.tags.every((tag) => typeof tag === 'string')
  );
}

/** A leg is a late arrival when it arrives between 22:00 and 04:59. */
export function isLateArrivalTime(arriveTime: string): boolean {
  const minutes = timeMinutes(arriveTime);
  if (minutes === null) return true;
  return minutes >= 22 * 60 || minutes < 5 * 60;
}

function legMeetsFirmNeeds(leg: LegTemplate, firmNeeds: string[], supported: Set<string>): boolean {
  for (const need of firmNeeds) {
    if (!supported.has(need)) return false; // unknown need is conservative: route excluded
    if (need === 'no-overnight-bus' && leg.mode === 'bus' && leg.overnight) return false;
    if (need === 'no-late-arrival' && isLateArrivalTime(leg.arriveTime)) return false;
    if (need === 'no-flight' && leg.mode === 'flight') return false;
  }
  return true;
}

function routeFitsMember(
  route: ValidRoute,
  pref: Preference,
  startDate: string,
  endDate: string,
  supportedFirmNeeds: Set<string>,
): boolean {
  if (startDate < pref.earliestDeparture) return false;
  if (endDate > pref.latestReturn) return false;
  if (!legMeetsFirmNeeds(route.outbound, pref.firmNeeds, supportedFirmNeeds)) return false;
  const returnLeg = route.returnLeg;
  if (!legMeetsFirmNeeds(returnLeg, pref.firmNeeds, supportedFirmNeeds)) return false;
  const arriveDate = addDaysIso(endDate, returnLeg.arriveDayOffset);
  const arriveMinutes = timeMinutes(returnLeg.arriveTime);
  if (arriveMinutes === null) return false;
  const arrivalAbs = isoToUtcMidnight(arriveDate) / 60_000 + arriveMinutes;
  const deadlineAbs = isoToUtcMidnight(pref.latestReturn) / 60_000 + 23 * 60 + 59;
  return arrivalAbs + route.returnBufferMinutes <= deadlineAbs;
}

/** Split shared costs in paise; the first `remainder` members (by room order) get the extra paise. */
export function splitSharedPaise(sharedPaise: Paise, memberCount: number, memberIndex: number): Paise {
  const base = Math.floor(sharedPaise / memberCount);
  const remainder = sharedPaise - base * memberCount;
  return base + (memberIndex < remainder ? 1 : 0);
}

const round4 = (value: number) => Math.round(value * 10_000) / 10_000;

type BuildArgs = {
  pkg: DestinationPackage;
  stay: StayOption;
  startDate: string;
  endDate: string;
  routesByOrigin: Map<Origin, ValidRoute>;
  activities: { id: string; name: string; tags: string[]; outdoor: boolean }[];
  members: string[];
  answers: Record<string, Preference>;
  catalogue: Catalogue;
  revision: number;
};

function buildCandidate(args: BuildArgs): CandidateInternal | null {
  const { pkg, stay, startDate, endDate, routesByOrigin, activities, members, answers, catalogue, revision } = args;
  const nights = diffDaysIso(startDate, endDate);
  if (nights < 1 || stay.nights !== nights || stay.capacity < members.length || members.length === 0) return null;

  const supportedFirmNeeds = new Set(catalogue.firmNeedIds);
  const sharedPaise = stay.stayPaise + stay.localTravelPaise;
  const tagSet = new Set<string>();
  for (const activity of activities) for (const tag of activity.tags) tagSet.add(tag);

  const quotes: Record<string, MemberQuote> = {};
  const interestMatches: number[] = [];
  const budgetLefts: number[] = [];
  let totalGroupPaise = 0;

  for (let index = 0; index < members.length; index += 1) {
    const memberId = members[index];
    const pref = answers[memberId];
    if (!pref) return null;
    const origin = routingOrigin(pref);
    const route = origin ? routesByOrigin.get(origin) : undefined;
    if (!route) return null;
    if (!routeFitsMember(route, pref, startDate, endDate, supportedFirmNeeds)) return null;

    const share = splitSharedPaise(sharedPaise, members.length, index);
    const totalPaise = share + route.costPaise + pkg.extrasPaise;
    const outboundArrive = addDaysIso(startDate, route.outbound.arriveDayOffset);
    const returnArrive = addDaysIso(endDate, route.returnLeg.arriveDayOffset);
    const travelLegs: TravelLeg[] = [
      {
        from: route.origin,
        to: pkg.hubName,
        depart: `${startDate}T${route.outbound.departTime}`,
        arrive: `${outboundArrive}T${route.outbound.arriveTime}`,
        mode: route.outbound.mode,
      },
      {
        from: pkg.hubName,
        to: route.origin,
        depart: `${endDate}T${route.returnLeg.departTime}`,
        arrive: `${returnArrive}T${route.returnLeg.arriveTime}`,
        mode: route.returnLeg.mode,
      },
    ];
    const breakdown: BreakdownItem[] = [
      { label: 'Shared stay & local travel', paise: share },
      { label: `Travel · ${route.label}`, paise: route.costPaise },
      { label: 'Personal extras', paise: pkg.extrasPaise },
    ];
    const personal: PersonalJourney = {
      userId: memberId,
      travelLegs,
      returnDeadline: pref.latestReturn,
      breakdown,
      totalPaise,
    };
    quotes[memberId] = { userId: memberId, totalPaise, breakdown, personal };
    totalGroupPaise += totalPaise;

    const wanted = pref.interests.length;
    const matched = wanted === 0 ? 0 : pref.interests.filter((interest) => tagSet.has(interest)).length;
    interestMatches.push(wanted === 0 ? 0 : matched / wanted);
    budgetLefts.push((pref.budgetPaise - totalPaise) / pref.budgetPaise);
  }

  const avg = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
  const interestMatchAvg = avg(interestMatches);
  const interestMatchMin = Math.min(...interestMatches);
  const budgetLeftAvg = avg(budgetLefts);
  const rawScore = 0.5 * interestMatchAvg + 0.3 * interestMatchMin + 0.2 * budgetLeftAvg;

  const routeByOrigin: Partial<Record<Origin, string>> = {};
  const travelByOrigin: CandidateInternal['travelByOrigin'] = [];
  for (const origin of ORIGINS) {
    const route = routesByOrigin.get(origin);
    if (!route) continue;
    routeByOrigin[origin] = route.id;
    travelByOrigin.push({
      origin,
      routeId: route.id,
      label: route.label,
      mode: route.outbound.mode,
      costPaise: route.costPaise,
    });
  }

  const activityIds = activities.map((activity) => activity.id);
  const canonical = [
    pkg.id,
    stay.id,
    startDate,
    endDate,
    ORIGINS.map((origin) => routeByOrigin[origin] ?? '-').join(','),
    activityIds.join(','),
  ].join('|');
  const candidateId = `cand_${catalogue.version}_r${revision}_${stableHash(canonical)}_${startDate}_${endDate}`;

  return {
    candidateId,
    choice: { destinationId: pkg.id, stayId: stay.id, startDate, endDate, routeByOrigin, activityIds },
    destinationId: pkg.id,
    destinationName: pkg.name,
    stayId: stay.id,
    stayName: stay.name,
    startDate,
    endDate,
    nights,
    sharedPaise,
    sharedPerPersonPaise: Math.floor(sharedPaise / members.length),
    totalGroupPaise,
    activities: activities.map((activity) => ({ id: activity.id, name: activity.name, tags: [...activity.tags] })),
    activityIds,
    activityNames: activities.map((activity) => activity.name),
    travelByOrigin,
    score: round4(rawScore),
    rawScore,
    interestMatchAvg,
    interestMatchMin,
    budgetLeftAvg,
    quotes,
  };
}

function buildDatePairs(windowStart: string, windowEnd: string, input: PlannerInput) {
  const pairs: { start: string; end: string; nights: number }[] = [];
  if (windowStart >= windowEnd) return pairs;
  if (input.dateMode !== 'flexible') {
    const nights = diffDaysIso(windowStart, windowEnd);
    if (nights >= 1) pairs.push({ start: windowStart, end: windowEnd, nights });
    return pairs;
  }
  // Catalogue fares are date-independent. The earliest departure maximizes return
  // slack. Only dates retaining a baseline endpoint can improve repair ranking.
  const { members, answers, catalogue, baseline } = input;
  const earliest = [windowStart, ...members.map(id => answers[id].earliestDeparture)].sort().at(-1)!;
  const lengths = new Set(catalogue.packages.flatMap(pkg => pkg.stays.filter(validStay).map(stay => stay.nights)));
  for (const nights of lengths) {
    if (nights > diffDaysIso(earliest, windowEnd)) continue;
    const latest = addDaysIso(windowEnd, -nights);
    const starts = new Set([earliest, latest]);
    if (baseline) {
      starts.add(baseline.startDate);
      starts.add(addDaysIso(baseline.endDate, -nights));
    }
    for (const start of starts) {
      if (start >= earliest && start <= latest) pairs.push({ start, end: addDaysIso(start, nights), nights });
    }
  }
  return pairs;
}

export function planTrips(input: PlannerInput): PlanResult {
  const { members, answers, catalogue, revision } = input;
  const diagnostics: PlanDiagnostics = {
    missingAnswers: false,
    dateStayMatches: 0,
    capacityExcluded: 0,
    routeFailures: 0,
    budgetFailures: 0,
  };
  const candidates: CandidateInternal[] = [];
  if (members.length === 0 || members.some((memberId) => !answers[memberId])) {
    diagnostics.missingAnswers = true;
    return { candidates, diagnostics };
  }

  const windowStart = input.window?.start ?? input.startDate;
  const windowEnd = input.window?.end ?? input.endDate;
  const datePairs = buildDatePairs(windowStart, windowEnd, input);
  if (members.some(memberId => !routingOrigin(answers[memberId]))) {
    diagnostics.missingOrigins = true;
    return { candidates, diagnostics };
  }
  const activeOrigins = ORIGINS.filter((origin) => members.some((memberId) => routingOrigin(answers[memberId]) === origin));
  const membersByOrigin = new Map<Origin, string[]>();
  for (const origin of activeOrigins) {
    membersByOrigin.set(
      origin,
      members.filter((memberId) => routingOrigin(answers[memberId]) === origin),
    );
  }
  const supportedFirmNeeds = new Set(catalogue.firmNeedIds);
  const weatherDestination = input.weather?.severity === 'disruption' ? input.weather.destinationId : undefined;

  for (const pkg of catalogue.packages) {
    if (weatherDestination && pkg.id === weatherDestination) continue;
    if (!validPackageCosts(pkg)) continue;
    const activities = pkg.activities.filter(validActivity);

    for (const dates of datePairs) {
      for (const stay of pkg.stays) {
        if (!validStay(stay)) continue;
        if (stay.nights !== dates.nights) continue;
        diagnostics.dateStayMatches += 1;
        if (stay.capacity < members.length) {
          diagnostics.capacityExcluded += 1;
          continue;
        }

        let routesMissing = false;
        const routesPerOrigin = new Map<Origin, ValidRoute[]>();
        for (const origin of activeOrigins) {
          const originMembers = membersByOrigin.get(origin) ?? [];
          const usable = pkg.routes.filter(
            (route): route is ValidRoute =>
              route.origin === origin &&
              validRoute(route) &&
              originMembers.every((memberId) =>
                routeFitsMember(route, answers[memberId], dates.start, dates.end, supportedFirmNeeds),
              ),
          );
          if (usable.length === 0) {
            routesMissing = true;
            break;
          }
          routesPerOrigin.set(origin, usable);
        }
        if (routesMissing) {
          diagnostics.routeFailures += 1;
          continue;
        }

        const combos: Map<Origin, ValidRoute>[] = [];
        const collectCombos = (index: number, current: Map<Origin, ValidRoute>) => {
          if (index === activeOrigins.length) {
            combos.push(new Map(current));
            return;
          }
          const origin = activeOrigins[index];
          for (const route of routesPerOrigin.get(origin) ?? []) {
            current.set(origin, route);
            collectCombos(index + 1, current);
          }
        };
        collectCombos(0, new Map());

        for (const routesByOrigin of combos) {
          const candidate = buildCandidate({
            pkg,
            stay,
            startDate: dates.start,
            endDate: dates.end,
            routesByOrigin,
            activities,
            members,
            answers,
            catalogue,
            revision,
          });
          if (!candidate) continue;
          const overBudget = members.some(
            (memberId) => candidate.quotes[memberId].totalPaise > answers[memberId].budgetPaise,
          );
          if (overBudget) {
            diagnostics.budgetFailures += 1;
            continue;
          }
          candidates.push(candidate);
        }
      }
    }
  }

  return { candidates, diagnostics };
}

/** Rebuild a candidate for a stored PlanChoice (proposal estimate, acceptance, repricing). */
export function rebuildCandidate(
  choice: PlanChoice,
  options: {
    members: string[];
    answers: Record<string, Preference>;
    catalogue: Catalogue;
    revision: number;
    requireBudget?: boolean;
  },
): CandidateInternal | null {
  const { members, answers, catalogue, revision } = options;
  const requireBudget = options.requireBudget ?? true;
  const pkg = catalogue.packages.find((item) => item.id === choice.destinationId);
  if (!pkg || !validPackageCosts(pkg)) return null;
  const stay = pkg.stays.find((item) => item.id === choice.stayId);
  if (!stay || !validStay(stay)) return null;
  const nights = diffDaysIso(choice.startDate, choice.endDate);
  if (nights < 1 || stay.nights !== nights || stay.capacity < members.length || members.length === 0) return null;

  const activities: DestinationPackage['activities'] = [];
  for (const activityId of choice.activityIds) {
    const activity = pkg.activities.find((item) => item.id === activityId);
    if (!activity || !validActivity(activity)) return null;
    activities.push(activity);
  }

  const supportedFirmNeeds = new Set(catalogue.firmNeedIds);
  const routesByOrigin = new Map<Origin, ValidRoute>();
  for (const origin of ORIGINS) {
    const originMembers = members.filter((memberId) => routingOrigin(answers[memberId]) === origin);
    const chosenRouteId = choice.routeByOrigin[origin];
    if (originMembers.length === 0) continue;
    if (!chosenRouteId) return null;
    const route = pkg.routes.find((item) => item.id === chosenRouteId && item.origin === origin);
    if (!route || !validRoute(route)) return null;
    if (
      !originMembers.every((memberId) =>
        routeFitsMember(route, answers[memberId], choice.startDate, choice.endDate, supportedFirmNeeds),
      )
    ) {
      return null;
    }
    routesByOrigin.set(origin, route);
  }

  const candidate = buildCandidate({
    pkg,
    stay,
    startDate: choice.startDate,
    endDate: choice.endDate,
    routesByOrigin,
    activities,
    members,
    answers,
    catalogue,
    revision,
  });
  if (!candidate) return null;
  if (requireBudget) {
    const overBudget = members.some(
      (memberId) => candidate.quotes[memberId].totalPaise > answers[memberId].budgetPaise,
    );
    if (overBudget) return null;
  }
  return candidate;
}

/** Find a feasible candidate by ID across the room's own window (fixed and repaired dates). */
export function findCandidateById(
  candidateId: string,
  input: Omit<PlannerInput, 'dateMode' | 'window' | 'weather'>,
): CandidateInternal | null {
  // Dates are only a lookup hint. Rebuild and match the entire candidate ID.
  const [start, end] = candidateId.split('_').slice(-2);
  if (!isValidIsoDate(start) || !isValidIsoDate(end) || start < input.startDate || end > input.endDate) return null;
  const { candidates } = planTrips({ ...input, dateMode: 'fixed', window: { start, end } });
  return candidates.find((candidate) => candidate.candidateId === candidateId) ?? null;
}

function compareByScore(a: CandidateInternal, b: CandidateInternal): number {
  return b.rawScore - a.rawScore || a.totalGroupPaise - b.totalGroupPaise || a.candidateId.localeCompare(b.candidateId);
}

/** Compare shortlist: best fit, plus a cheaper alternative only when it is a different plan. */
export function pickCompareRecommendations(candidates: CandidateInternal[]): CandidateInternal[] {
  if (candidates.length === 0) return [];
  const best = [...candidates].sort(compareByScore)[0];
  const cheapest = [...candidates].sort(
    (a, b) =>
      a.totalGroupPaise - b.totalGroupPaise ||
      (a.candidateId === best.candidateId ? -1 : 0) ||
      (b.candidateId === best.candidateId ? 1 : 0) ||
      b.rawScore - a.rawScore ||
      a.candidateId.localeCompare(b.candidateId),
  )[0];
  return cheapest.candidateId === best.candidateId ? [best] : [best, cheapest];
}

function countDateChanges(candidate: CandidateInternal, baseline: PlanChoice): number {
  return (candidate.startDate !== baseline.startDate ? 1 : 0) + (candidate.endDate !== baseline.endDate ? 1 : 0);
}

function countRouteChanges(candidate: CandidateInternal, baseline: PlanChoice): number {
  let changes = 0;
  for (const origin of ORIGINS) {
    const before = baseline.routeByOrigin[origin];
    const after = candidate.choice.routeByOrigin[origin];
    if (before === undefined && after === undefined) continue;
    if (before !== after) changes += 1;
  }
  return changes;
}

/**
 * Repair preference order: same destination, then more retained activities, then fewer date/route
 * changes, then lower group cost, then better score.
 */
export function rankRepairCandidates(
  candidates: CandidateInternal[],
  baseline: { plan: PlanChoice; activityNames: string[] },
): CandidateInternal[] {
  const baselineActivities = new Set(baseline.activityNames);
  const retained = (candidate: CandidateInternal) =>
    candidate.activityNames.filter((name) => baselineActivities.has(name)).length;
  return [...candidates].sort((a, b) => {
    const sameDestA = a.destinationId === baseline.plan.destinationId ? 0 : 1;
    const sameDestB = b.destinationId === baseline.plan.destinationId ? 0 : 1;
    if (sameDestA !== sameDestB) return sameDestA - sameDestB;
    const retainedDiff = retained(b) - retained(a);
    if (retainedDiff !== 0) return retainedDiff;
    const changesA = countDateChanges(a, baseline.plan) + countRouteChanges(a, baseline.plan);
    const changesB = countDateChanges(b, baseline.plan) + countRouteChanges(b, baseline.plan);
    if (changesA !== changesB) return changesA - changesB;
    if (a.totalGroupPaise !== b.totalGroupPaise) return a.totalGroupPaise - b.totalGroupPaise;
    if (a.rawScore !== b.rawScore) return b.rawScore - a.rawScore;
    return a.candidateId.localeCompare(b.candidateId);
  });
}

/** Generic no-solution reasons that never identify a traveller. */
export function describeNoSolution(diagnostics: PlanDiagnostics): string[] {
  if (diagnostics.missingAnswers) return ['Waiting for everyone to reply before trips can be checked.'];
  if (diagnostics.missingOrigins) return ['Sample routes are unavailable from at least one departure city.'];
  const reasons: string[] = [];
  if (diagnostics.dateStayMatches === 0) {
    reasons.push('No stay is offered for a trip of this length on these dates.');
  } else if (diagnostics.capacityExcluded === diagnostics.dateStayMatches) {
    reasons.push('No available stay has enough room for the whole group.');
  }
  if (diagnostics.routeFailures > 0) {
    reasons.push('Travel options do not meet everyone’s dates or firm travel needs on these dates.');
  }
  if (diagnostics.budgetFailures > 0) {
    reasons.push('Budgets do not cover any available trip on these dates.');
  }
  if (reasons.length === 0) {
    reasons.push('No feasible trip fits all requirements right now.');
  }
  return reasons;
}

/** Shared-only schedule, meeting point and activity names for an agreement snapshot. */
export function buildSharedPlan(
  candidate: CandidateInternal,
  pkg: DestinationPackage,
): { schedule: string[]; meetingPoint: string; activities: string[] } {
  const days = candidate.nights + 1;
  const schedule: string[] = [];
  const activityNames = candidate.activityNames;
  const dateFor = (dayIndex: number) => addDaysIso(candidate.startDate, dayIndex - 1);

  if (days <= 2) {
    const joined = activityNames.length > 0 ? `, then ${activityNames.join(' and ')}` : '';
    schedule.push(
      `Day 1 · ${formatDayMonth(candidate.startDate)} — Arrive in ${pkg.name}, check in at ${candidate.stayName}${joined}`,
    );
  } else {
    schedule.push(
      `Day 1 · ${formatDayMonth(candidate.startDate)} — Arrive in ${pkg.name} and check in at ${candidate.stayName}`,
    );
    const middleDays = days - 2;
    for (let day = 2; day <= days - 1; day += 1) {
      const from = Math.floor(((day - 2) * activityNames.length) / middleDays);
      const to = Math.floor(((day - 1) * activityNames.length) / middleDays);
      const assigned = activityNames.slice(from, to);
      const text = assigned.length > 0 ? assigned.join(' · ') : 'Slow morning and local exploring';
      schedule.push(`Day ${day} · ${formatDayMonth(dateFor(day))} — ${text}`);
    }
  }
  schedule.push(`Day ${days} · ${formatDayMonth(candidate.endDate)} — Check out and return travel`);
  return {
    schedule,
    meetingPoint: pkg.meetingPoint,
    activities: [...activityNames],
  };
}
