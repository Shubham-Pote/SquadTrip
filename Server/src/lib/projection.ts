import type {
  Agreement,
  AgreementSharedView,
  BaselineSummaryView,
  CandidateView,
  ChangeView,
  DevUserView,
  MemberView,
  Paise,
  PlanChoice,
  Proposal,
  ProposalView,
  PublicTripOverview,
  Room,
  RoomMeView,
  RoomSummary,
  RoomView,
  TripperEstimateView,
} from '../../../Shared/types';
import type { Catalogue } from '../../../Data/packages';
import { formatLongDate } from '../../../Shared/dates';
import { personaFor } from '../../../Shared/personas';
import { formatPaise } from '../../../Shared/money';
import type { CandidateInternal, MemberQuote } from '../algorithms/planner';
import { buildSharedPlan } from '../algorithms/planner';
import { acceptsPublicRequests } from '../domain/room';

export function replyCount(room: Room): number {
  return room.members.filter((memberId) => Boolean(room.answers[memberId])).length;
}

export function allReplied(room: Room): boolean {
  return room.members.length > 0 && room.members.every((memberId) => Boolean(room.answers[memberId]));
}

export function approvalCount(room: Room): number {
  if (!room.proposal) return 0;
  return room.members.filter(
    (memberId) =>
      room.votes[memberId]?.proposalId === room.proposal?.proposalId && room.votes[memberId]?.decision === 'approve',
  ).length;
}

export function toEstimate(quote: { totalPaise: Paise; breakdown: MemberQuote['breakdown']; personal: MemberQuote['personal'] }, budgetPaise: Paise): TripperEstimateView {
  const budgetLeftPaise = budgetPaise - quote.totalPaise;
  return {
    totalPaise: quote.totalPaise,
    budgetPaise,
    budgetLeftPaise,
    shortfallPaise: Math.max(0, -budgetLeftPaise),
    breakdown: quote.breakdown,
    personal: quote.personal,
  };
}

export function estimateFromAgreement(agreement: Agreement, userId: string, budgetPaise: Paise): TripperEstimateView | null {
  const personal = agreement.personal[userId];
  const totalPaise = agreement.perPersonPaise[userId];
  if (!personal || totalPaise === undefined) return null;
  return toEstimate({ totalPaise, breakdown: personal.breakdown, personal }, budgetPaise);
}

export function projectAgreementShared(agreement: Agreement, catalogue: Catalogue): AgreementSharedView {
  const pkg = catalogue.packages.find((item) => item.id === agreement.destinationId);
  return {
    agreementId: agreement.agreementId,
    proposalId: agreement.proposalId,
    candidateId: agreement.candidateId,
    catalogueVersion: agreement.catalogueVersion,
    destinationId: agreement.destinationId,
    destinationName: pkg?.name ?? agreement.destinationId,
    startDate: agreement.startDate,
    endDate: agreement.endDate,
    shared: {
      schedule: [...agreement.shared.schedule],
      meetingPoint: agreement.shared.meetingPoint,
      activities: [...agreement.shared.activities],
      approvals: agreement.shared.approvals,
    },
    acceptedAt: agreement.acceptedAt,
    acceptedRevision: agreement.acceptedRevision,
  };
}

export function projectProposal(proposal: Proposal, catalogue: Catalogue): ProposalView {
  const pkg = catalogue.packages.find((item) => item.id === proposal.terms.destinationId);
  return {
    proposalId: proposal.proposalId,
    candidateId: proposal.candidateId,
    catalogueVersion: proposal.catalogueVersion,
    roomRevision: proposal.roomRevision,
    terms: {
      destinationId: proposal.terms.destinationId,
      startDate: proposal.terms.startDate,
      endDate: proposal.terms.endDate,
      activities: [...proposal.terms.activities],
    },
    destinationName: pkg?.name ?? proposal.terms.destinationId,
  };
}

export function projectRoom(
  room: Room,
  callerId: string,
  options: { catalogue: Catalogue; memberIdentities: Record<string, DevUserView>; nowIso: string },
): RoomView {
  const { catalogue, memberIdentities, nowIso } = options;
  const members: MemberView[] = room.members.map((userId) => ({
    userId,
    name: memberIdentities[userId]?.name ?? userId,
    avatarId: memberIdentities[userId]?.avatarId,
    isOrganiser: userId === room.organiserId,
    replied: Boolean(room.answers[userId]),
    persona: room.answers[userId]?.sharePersona ? personaFor(room.answers[userId])?.title : undefined,
  }));
  const inviteActive = Boolean(room.invite && !room.invite.closed && room.invite.expiresAt > nowIso);
  const myVote =
    room.proposal && room.votes[callerId]?.proposalId === room.proposal.proposalId ? room.votes[callerId] : undefined;

  return {
    roomId: room.roomId,
    name: room.name,
    organiserId: room.organiserId,
    visibility: room.visibility ?? 'private',
    startDate: room.startDate,
    endDate: room.endDate,
    size: room.size,
    destination: room.destination,
    destinationPlaceId: room.destinationPlaceId,
    terrain: room.terrain,
    memberCount: room.members.length,
    replyCount: replyCount(room),
    status: room.status,
    revision: room.revision,
    catalogueVersion: room.catalogueVersion,
    members,
    description: room.description,
    inviteReplies: room.organiserId === callerId ? room.inviteReplies?.map(reply => ({
      ...reply, name: memberIdentities[reply.userId]?.name ?? reply.userId,
    })) : undefined,
    inviteActive,
    inviteExpiresAt: room.invite?.expiresAt,
    joinRequests: callerId === room.organiserId ? (room.joinRequests ?? []).filter(request => request.status === 'pending' && !room.members.includes(request.userId)).map(request => ({ ...memberIdentities[request.userId], userId: request.userId, name: memberIdentities[request.userId]?.name ?? request.userId, requestedAt: request.requestedAt, application: request.application })) : undefined,
    proposal: room.proposal ? projectProposal(room.proposal, catalogue) : undefined,
    approvalCount: approvalCount(room),
    myVote: myVote ? { ...myVote } : undefined,
    agreement: room.agreement ? projectAgreementShared(room.agreement, catalogue) : undefined,
    history: room.history.map((item) => projectAgreementShared(item, catalogue)),
    events: room.events.map((event) => ({ ...event })),
    isOrganiser: callerId === room.organiserId,
    createdAt: room.createdAt,
    updatedAt: room.updatedAt,
  };
}

export function projectPublicTrip(room: Room, callerId: string, organiser: DevUserView): PublicTripOverview {
  return {
    description: room.description,
    roomId: room.roomId,
    name: room.name,
    startDate: room.startDate,
    endDate: room.endDate,
    destination: room.destination,
    destinationPlaceId: room.destinationPlaceId,
    terrain: room.terrain,
    size: room.size,
    memberCount: room.members.length,
    organiser,
    status: room.status,
    replyCount: replyCount(room),
    approvalCount: room.agreement?.shared.approvals ?? approvalCount(room),
    joined: room.members.includes(callerId),
    requestStatus: room.joinRequests?.find(request => request.userId === callerId)?.status ?? 'none',
    acceptingRequests: acceptsPublicRequests(room),
  };
}

export function projectRoomSummary(room: Room, callerId: string): RoomSummary {
  const latest = room.events.at(-1);
  return {
    latestEvent: latest ? { at: latest.at, summary: latest.summary } : undefined,
    hasReplied: Boolean(room.answers[callerId]),
    hasVoted: Boolean(room.proposal && room.votes[callerId]?.proposalId === room.proposal.proposalId),
    pendingApplications: room.organiserId === callerId
      ? (room.joinRequests ?? []).filter(request => request.status === 'pending').length : 0,
    visibility: room.visibility ?? 'private',
    roomId: room.roomId,
    name: room.name,
    startDate: room.startDate,
    endDate: room.endDate,
    size: room.size,
    memberCount: room.members.length,
    replyCount: replyCount(room),
    status: room.status,
    revision: room.revision,
    destination: room.destination,
    destinationPlaceId: room.destinationPlaceId,
    terrain: room.terrain,
    role: callerId === room.organiserId ? 'organiser' : 'member',
    confirmedTrip: room.status === 'confirmed' && room.agreement ? {
      destinationId: room.agreement.destinationId, startDate: room.agreement.startDate, endDate: room.agreement.endDate,
    } : undefined,
    updatedAt: room.updatedAt,
  };
}

export function projectCandidate(
  candidate: CandidateInternal,
  callerId: string,
  budgetPaise: Paise,
  tradeOff: string,
): CandidateView {
  const quote = candidate.quotes[callerId];
  return {
    candidateId: candidate.candidateId,
    destinationId: candidate.destinationId,
    destinationName: candidate.destinationName,
    stayId: candidate.stayId,
    stayName: candidate.stayName,
    startDate: candidate.startDate,
    endDate: candidate.endDate,
    nights: candidate.nights,
    sharedPaise: candidate.sharedPaise,
    sharedPerPersonPaise: candidate.sharedPerPersonPaise,
    totalGroupPaise: candidate.totalGroupPaise,
    activities: candidate.activities.map((activity) => ({ ...activity, tags: [...activity.tags] })),
    travelByOrigin: candidate.travelByOrigin.map((route) => ({
      origin: route.origin,
      routeId: route.routeId,
      label: route.label,
      mode: route.mode,
    })),
    score: candidate.score,
    interestMatchAvg: candidate.interestMatchAvg,
    interestMatchMin: candidate.interestMatchMin,
    budgetLeftAvg: candidate.budgetLeftAvg,
    tradeOff,
    callerEstimate: quote ? toEstimate(quote, budgetPaise) : null,
  };
}

export function bestFitTradeOff(candidate: CandidateInternal): string {
  return `Best overall fit · ${Math.round(candidate.interestMatchAvg * 100)}% average interest match`;
}

export function cheaperTradeOff(candidate: CandidateInternal, best: CandidateInternal): string {
  const saving = best.totalGroupPaise - candidate.totalGroupPaise;
  if (saving > 0) return `Cheaper alternative · saves ${formatPaise(saving)} for the group vs ${best.destinationName}`;
  return 'Cheaper alternative that still fits everyone';
}

export function describeBaselineFromAgreement(agreement: Agreement, catalogue: Catalogue): BaselineSummaryView {
  const pkg = catalogue.packages.find((item) => item.id === agreement.destinationId);
  const stay = pkg?.stays.find((item) => item.id === agreement.plan.stayId);
  const travellers = Object.keys(agreement.perPersonPaise).length || agreement.shared.approvals;
  const sharedPaise = stay ? stay.stayPaise + stay.localTravelPaise : 0;
  const totalGroupPaise = Object.values(agreement.perPersonPaise).reduce((sum, value) => sum + value, 0);
  const travelByOrigin = pkg
    ? (Object.entries(agreement.plan.routeByOrigin) as [keyof typeof agreement.plan.routeByOrigin, string][])
        .map(([origin, routeId]) => {
          const route = pkg.routes.find((item) => item.id === routeId);
          return route ? { origin: origin as BaselineSummaryView['travelByOrigin'][number]['origin'], label: route.label } : null;
        })
        .filter((item): item is BaselineSummaryView['travelByOrigin'][number] => item !== null)
    : [];
  return {
    source: 'agreement',
    destinationId: agreement.destinationId,
    destinationName: pkg?.name ?? agreement.destinationId,
    startDate: agreement.startDate,
    endDate: agreement.endDate,
    stayName: stay?.name ?? agreement.plan.stayId,
    travellers,
    sharedPaise,
    sharedPerPersonPaise: travellers > 0 ? Math.floor(sharedPaise / travellers) : 0,
    totalGroupPaise,
    activities: [...agreement.shared.activities],
    travelByOrigin,
  };
}

export function describeBaselineFromCandidate(candidate: CandidateInternal, source: 'proposal'): BaselineSummaryView {
  return {
    source,
    destinationId: candidate.destinationId,
    destinationName: candidate.destinationName,
    startDate: candidate.startDate,
    endDate: candidate.endDate,
    stayName: candidate.stayName,
    travellers: Object.keys(candidate.quotes).length,
    sharedPaise: candidate.sharedPaise,
    sharedPerPersonPaise: candidate.sharedPerPersonPaise,
    totalGroupPaise: candidate.totalGroupPaise,
    activities: [...candidate.activityNames],
    travelByOrigin: candidate.travelByOrigin.map((route) => ({ origin: route.origin, label: route.label })),
  };
}

export function describeBaselineFromPlan(plan: PlanChoice, catalogue: Catalogue): BaselineSummaryView {
  const pkg = catalogue.packages.find((item) => item.id === plan.destinationId);
  const stay = pkg?.stays.find((item) => item.id === plan.stayId);
  const travelByOrigin = pkg
    ? (Object.entries(plan.routeByOrigin) as [BaselineSummaryView['travelByOrigin'][number]['origin'], string][])
        .map(([origin, routeId]) => {
          const route = pkg.routes.find((item) => item.id === routeId);
          return route ? { origin, label: route.label } : null;
        })
        .filter((item): item is BaselineSummaryView['travelByOrigin'][number] => item !== null)
    : [];
  const stayShared = stay ? stay.stayPaise + stay.localTravelPaise : 0;
  return {
    source: 'agreement',
    destinationId: plan.destinationId,
    destinationName: pkg?.name ?? plan.destinationId,
    startDate: plan.startDate,
    endDate: plan.endDate,
    stayName: stay?.name ?? plan.stayId,
    travellers: 0,
    sharedPaise: stayShared,
    sharedPerPersonPaise: 0,
    totalGroupPaise: 0,
    activities: [],
    travelByOrigin,
  };
}

/** Build the side-by-side repair diff plus retained/removed/added activities. */
export function buildRepairDiff(
  baseline: BaselineSummaryView,
  baselinePlan: PlanChoice,
  proposed: CandidateInternal,
  catalogue: Catalogue,
): { changes: ChangeView[]; retainedActivities: string[]; removedActivities: string[]; addedActivities: string[] } {
  const changes: ChangeView[] = [];
  const baselineActivities = new Set(baseline.activities);
  const proposedActivities = new Set(proposed.activityNames);
  const retainedActivities = proposed.activityNames.filter((name) => baselineActivities.has(name));
  const removedActivities = baseline.activities.filter((name) => !proposedActivities.has(name));
  const addedActivities = proposed.activityNames.filter((name) => !baselineActivities.has(name));

  if (baseline.destinationId !== proposed.destinationId) {
    changes.push({ label: 'Destination', before: baseline.destinationName, after: proposed.destinationName });
  }
  if (baseline.startDate !== proposed.startDate) {
    changes.push({ label: 'Start date', before: formatLongDate(baseline.startDate), after: formatLongDate(proposed.startDate) });
  }
  if (baseline.endDate !== proposed.endDate) {
    changes.push({
      label: proposed.endDate < baseline.endDate ? 'Earlier return' : 'Later return',
      before: formatLongDate(baseline.endDate),
      after: formatLongDate(proposed.endDate),
    });
  }
  if (baseline.stayName !== proposed.stayName) {
    changes.push({ label: 'Different stay', before: baseline.stayName, after: proposed.stayName });
  }

  const beforePkg = catalogue.packages.find((item) => item.id === baselinePlan.destinationId);
  for (const route of proposed.travelByOrigin) {
    const beforeRouteId = baselinePlan.routeByOrigin[route.origin];
    if (beforeRouteId === undefined || beforeRouteId === route.routeId) continue;
    const beforeRoute = beforePkg?.routes.find((item) => item.id === beforeRouteId);
    if (!beforeRoute) continue;
    const beforeCost = beforeRoute.costPaise;
    const afterRoute = beforePkg?.routes.find((item) => item.id === route.routeId);
    const afterCost = afterRoute?.costPaise ?? beforeCost;
    const cheaper = afterCost < beforeCost;
    changes.push({
      label: `${cheaper ? 'Cheaper route' : 'Route change'} from ${route.origin}`,
      before: beforeRoute.label,
      after: route.label,
    });
  }
  if (baseline.sharedPaise !== proposed.sharedPaise || baseline.sharedPerPersonPaise !== proposed.sharedPerPersonPaise) {
    changes.push({
      label: 'Shared stay & local travel',
      before: `${formatPaise(baseline.sharedPaise)} (${formatPaise(baseline.sharedPerPersonPaise)} each)`,
      after: `${formatPaise(proposed.sharedPaise)} (${formatPaise(proposed.sharedPerPersonPaise)} each)`,
    });
  }
  if (baseline.travellers > 0 && baseline.travellers !== Object.keys(proposed.quotes).length) {
    const afterCount = Object.keys(proposed.quotes).length;
    changes.push({
      label: 'Travellers',
      before: `${baseline.travellers} travellers`,
      after: `${afterCount} travellers`,
    });
  }
  return { changes, retainedActivities, removedActivities, addedActivities };
}

export function agreementFromCandidate(args: {
  agreementId: string;
  proposalId: string;
  candidate: CandidateInternal;
  catalogue: Catalogue;
  approverCount: number;
  acceptedAt: string;
  acceptedRevision: number;
  candidateId?: string;
}): Agreement {
  const { agreementId, proposalId, candidate, catalogue, approverCount, acceptedAt, acceptedRevision, candidateId } = args;
  const pkg = catalogue.packages.find((item) => item.id === candidate.destinationId);
  if (!pkg) throw new Error('Agreement created for a destination missing from the catalogue');
  const shared = buildSharedPlan(candidate, pkg);
  const perPersonPaise: Record<string, Paise> = {};
  const personal: Agreement['personal'] = {};
  for (const [userId, quote] of Object.entries(candidate.quotes)) {
    perPersonPaise[userId] = quote.totalPaise;
    personal[userId] = quote.personal;
  }
  return {
    agreementId,
    proposalId,
    candidateId: candidateId ?? candidate.candidateId,
    catalogueVersion: catalogue.version,
    destinationId: candidate.destinationId,
    startDate: candidate.startDate,
    endDate: candidate.endDate,
    shared: { ...shared, approvals: approverCount },
    perPersonPaise,
    personal,
    acceptedAt,
    acceptedRevision,
    plan: candidate.choice,
  };
}

/** Assemble GET /rooms/:id/me from caller-only data. */
export function projectRoomMe(args: {
  room: Room;
  callerId: string;
  catalogue: Catalogue;
  proposalQuote?: MemberQuote | null;
}): RoomMeView {
  const { room, callerId, catalogue, proposalQuote } = args;
  const preference = room.answers[callerId] ? structuredClone(room.answers[callerId]) : null;
  const budget = room.answers[callerId]?.budgetPaise;
  const destinationName = (id: string) => catalogue.packages.find((item) => item.id === id)?.name ?? id;

  const view: RoomMeView = {
    roomId: room.roomId,
    revision: room.revision,
    preference,
    agreement: null,
    proposal: null,
    previous: null,
  };

  if (room.agreement && budget !== undefined) {
    const est = estimateFromAgreement(room.agreement, callerId, budget);
    if (est) {
      view.agreement = {
        ...est,
        agreementId: room.agreement.agreementId,
        destinationId: room.agreement.destinationId,
        destinationName: destinationName(room.agreement.destinationId),
        startDate: room.agreement.startDate,
        endDate: room.agreement.endDate,
      };
    }
  }

  if (room.proposal && budget !== undefined && proposalQuote) {
    view.proposal = {
      ...toEstimate(proposalQuote, budget),
      proposalId: room.proposal.proposalId,
      candidateId: room.proposal.candidateId,
      destinationId: room.proposal.terms.destinationId,
      destinationName: destinationName(room.proposal.terms.destinationId),
      startDate: room.proposal.terms.startDate,
      endDate: room.proposal.terms.endDate,
    };
  }

  const latestHistory = room.history[room.history.length - 1];
  if (!room.agreement && latestHistory && budget !== undefined) {
    const est = estimateFromAgreement(latestHistory, callerId, budget);
    if (est) {
      view.previous = {
        ...est,
        agreementId: latestHistory.agreementId,
        destinationId: latestHistory.destinationId,
        destinationName: destinationName(latestHistory.destinationId),
        startDate: latestHistory.startDate,
        endDate: latestHistory.endDate,
      };
    }
  }
  return view;
}
