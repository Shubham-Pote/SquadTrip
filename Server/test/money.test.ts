import { describe, expect, test } from 'bun:test';
import { formatPaise, paiseToRupeeInput, parseRupeesToPaise } from '../../Shared/money';
import { describeNoSolution, findCandidateById, planTrips, pickCompareRecommendations, rankRepairCandidates, rebuildCandidate, splitSharedPaise } from '../src/algorithms/planner';
import { CATALOGUE, CATALOGUE_VERSION, PACKAGES, buildCatalogue, type Catalogue, type DestinationPackage } from '../../Data/packages';
import { SAMPLE_ANSWERS, SAMPLE_MEMBERS } from '../../Data/sample';
import type { Preference } from '../../Shared/types';

const sampleInput = (overrides: Partial<Parameters<typeof planTrips>[0]> = {}) => ({
  members: SAMPLE_MEMBERS,
  startDate: '2026-12-24',
  endDate: '2026-12-28',
  revision: 1,
  answers: SAMPLE_ANSWERS,
  catalogue: CATALOGUE,
  dateMode: 'fixed' as const,
  ...overrides,
});

const clone = <T,>(value: T): T => structuredClone(value);

describe('money parsing and formatting', () => {
  test('parses validated rupee decimal strings into integer paise', () => {
    expect(parseRupeesToPaise('9000')).toBe(900_000);
    expect(parseRupeesToPaise('6500.5')).toBe(650_050);
    expect(parseRupeesToPaise('6500.50')).toBe(650_050);
    expect(parseRupeesToPaise('0.01')).toBe(1);
    expect(parseRupeesToPaise(' 125.25 ')).toBe(12_525);
    for (const bad of ['', '0', '0.00', '-5', '1,000', '9000.999', 'abc', '1e3', '.5', '10000001', '00012']) {
      expect(parseRupeesToPaise(bad), bad).toBeNull();
    }
  });

  test('formats paise as Indian rupees and round-trips editable inputs', () => {
    expect(formatPaise(900_000)).toBe('₹9,000');
    expect(formatPaise(650_000)).toBe('₹6,500');
    expect(formatPaise(650_050)).toBe('₹6,500.50');
    expect(formatPaise(4_960_000)).toBe('₹49,600');
    expect(formatPaise(-650_000)).toBe('-₹6,500');
    expect(paiseToRupeeInput(650_000)).toBe('6500');
    expect(paiseToRupeeInput(650_050)).toBe('6500.50');
  });
});

describe('planner: feasibility, split and scoring', () => {
  test('large flexible windows keep feasible stays and revalidate proposals for interior dates', () => {
    const answers = clone(SAMPLE_ANSWERS);
    for (const answer of Object.values(answers)) answer.latestReturn = '2099-12-31';
    const input = sampleInput({ answers, endDate: '2099-12-31', dateMode: 'flexible' });
    const interior = planTrips({ ...input, dateMode: 'fixed', window: { start: '2031-02-10', end: '2031-02-14' } }).candidates[0];
    expect(findCandidateById(interior.candidateId, input)?.startDate).toBe('2031-02-10');
    expect(findCandidateById(interior.candidateId, sampleInput())).toBeNull();
    const repairs = planTrips({ ...input, baseline: interior.choice }).candidates;
    expect(repairs.some(candidate => candidate.candidateId === interior.candidateId)).toBe(true);
  });

  test('sample compare derives Mussoorie ₹49,600 and Rishikesh ₹41,000 without hardcoding', () => {
    const result = planTrips(sampleInput());
    expect(result.candidates.map((c) => c.destinationId).sort()).toEqual(['jaipur', 'mussoorie', 'rishikesh']);

    const mussoorie = result.candidates.find((c) => c.destinationId === 'mussoorie')!;
    const rishikesh = result.candidates.find((c) => c.destinationId === 'rishikesh')!;
    const jaipur = result.candidates.find((c) => c.destinationId === 'jaipur')!;
    expect(mussoorie.stayId).toBe('oakwood-ridge');
    expect(mussoorie.startDate).toBe('2026-12-24');
    expect(mussoorie.endDate).toBe('2026-12-28');
    expect(mussoorie.sharedPaise).toBe(1_560_000);
    expect(mussoorie.totalGroupPaise).toBe(4_960_000);
    expect(rishikesh.totalGroupPaise).toBe(4_100_000);
    expect(jaipur.totalGroupPaise).toBe(4_520_000);

    expect(mussoorie.quotes.rahul.totalPaise).toBe(720_000);
    expect(mussoorie.quotes.sneha.totalPaise).toBe(880_000);
    expect(mussoorie.quotes.rohan.totalPaise).toBe(880_000);
    expect(mussoorie.quotes.aditi.totalPaise).toBe(720_000);
    expect(mussoorie.quotes.karan.totalPaise).toBe(880_000);
    expect(mussoorie.quotes.meera.totalPaise).toBe(880_000);
    expect(rishikesh.quotes.sneha.totalPaise).toBe(720_000);

    const recs = pickCompareRecommendations(result.candidates);
    expect(recs).toHaveLength(2);
    expect(recs[0].destinationId).toBe('mussoorie');
    expect(recs[0].totalGroupPaise).toBe(4_960_000);
    expect(recs[1].destinationId).toBe('rishikesh');
    expect(recs[1].totalGroupPaise).toBe(4_100_000);

    // Score = 0.50 * avg interest + 0.30 * lowest interest + 0.20 * avg budget left.
    const lefts = SAMPLE_MEMBERS.map((id) => (SAMPLE_ANSWERS[id].budgetPaise - mussoorie.quotes[id].totalPaise) / SAMPLE_ANSWERS[id].budgetPaise);
    const avgLeft = lefts.reduce((a, b) => a + b, 0) / lefts.length;
    const expected = 0.5 * 1 + 0.3 * 1 + 0.2 * avgLeft;
    expect(mussoorie.interestMatchAvg).toBe(1);
    expect(mussoorie.interestMatchMin).toBe(1);
    expect(mussoorie.budgetLeftAvg).toBeCloseTo(avgLeft, 10);
    expect(mussoorie.score).toBeCloseTo(Math.round(expected * 10_000) / 10_000, 10);
    expect(recs[0].rawScore).toBeGreaterThan(recs[1].rawScore);
  });

  test('candidate IDs are tied to room revision and catalogue version', () => {
    const first = planTrips(sampleInput()).candidates[0];
    const same = planTrips(sampleInput()).candidates.find((c) => c.choice.destinationId === first.choice.destinationId && c.candidateId === first.candidateId);
    expect(same).toBeDefined();
    const nextRevision = planTrips(sampleInput({ revision: 2 })).candidates;
    expect(nextRevision.some((c) => c.candidateId === first.candidateId)).toBe(false);
    expect(nextRevision[0].candidateId).toContain('_r2_');
    expect(first.candidateId).toContain(CATALOGUE_VERSION);
    const nextCatalogue = buildCatalogue(PACKAGES, 'cat-other');
    const nextVersion = planTrips(sampleInput({ catalogue: nextCatalogue })).candidates;
    expect(nextVersion.some((c) => c.candidateId === first.candidateId)).toBe(false);
  });

  test('equal to the limit passes; one paise less excludes the option', () => {
    const exact: Record<string, Preference> = clone(SAMPLE_ANSWERS);
    exact.rahul.budgetPaise = 720_000;
    exact.sneha.budgetPaise = 880_000;
    exact.rohan.budgetPaise = 880_000;
    exact.aditi.budgetPaise = 720_000;
    exact.karan.budgetPaise = 880_000;
    exact.meera.budgetPaise = 880_000;
    const exactResult = planTrips(sampleInput({ answers: exact }));
    expect(exactResult.candidates.find((c) => c.destinationId === 'mussoorie')?.totalGroupPaise).toBe(4_960_000);

    const short = clone(exact);
    short.sneha.budgetPaise = 879_999;
    const shortResult = planTrips(sampleInput({ answers: short }));
    expect(shortResult.candidates.some((c) => c.destinationId === 'mussoorie')).toBe(false);
  });

  test('splits shared paise with a deterministic remainder for first members in room order', () => {
    expect([0, 1, 2].map((i) => splitSharedPaise(100, 3, i))).toEqual([34, 33, 33]);
    expect([0, 1, 2].map((i) => splitSharedPaise(1, 3, i))).toEqual([1, 0, 0]);
    expect([0, 1].map((i) => splitSharedPaise(0, 2, i))).toEqual([0, 0]);

    const pkg = clone(PACKAGES.find((p) => p.id === 'mussoorie')!) as DestinationPackage;
    pkg.stays = [{ id: 'odd-stay', name: 'Odd Stay', capacity: 6, nights: 4, stayPaise: 100, localTravelPaise: 0 }];
    pkg.extrasPaise = 0;
    pkg.routes = pkg.routes.filter((r) => r.id === 'pune-mussoorie-flight' || r.id === 'mum-mussoorie-train' || r.id === 'delhi-mussoorie-train');
    const catalogue: Catalogue = buildCatalogue([pkg], CATALOGUE_VERSION);
    const rich: Record<string, Preference> = clone(SAMPLE_ANSWERS);
    for (const id of SAMPLE_MEMBERS) rich[id].budgetPaise = 5_000_000;
    const result = planTrips(sampleInput({ answers: rich, catalogue }));
    expect(result.candidates).toHaveLength(1);
    const candidate = result.candidates[0];
    const shares = SAMPLE_MEMBERS.map((id) => candidate.quotes[id].breakdown[0].paise);
    expect(shares).toEqual([17, 17, 17, 17, 16, 16]);
    expect(shares.reduce((a, b) => a + b, 0)).toBe(100);
    expect(candidate.sharedPerPersonPaise).toBe(16);
    expect(candidate.quotes.rahul.personal.userId).toBe('rahul');
  });

  test('missing return leg or missing rate excludes the route, never guesses', () => {
    const pkg = clone(PACKAGES.find((p) => p.id === 'mussoorie')!);
    const train = pkg.routes.find((r) => r.id === 'mum-mussoorie-train')!;
    train.returnLeg = null;
    const noReturn = buildCatalogue([pkg], CATALOGUE_VERSION);
    const result = planTrips(sampleInput({ catalogue: noReturn }));
    expect(result.candidates).toHaveLength(0);
    expect(result.diagnostics.routeFailures).toBeGreaterThan(0);
    expect(describeNoSolution(result.diagnostics).join(' ')).toMatch(/Travel options/);

    const pkg2 = clone(PACKAGES.find((p) => p.id === 'mussoorie')!);
    const train2 = pkg2.routes.find((r) => r.id === 'mum-mussoorie-train')!;
    train2.costPaise = 0;
    const noRate = buildCatalogue([pkg2], CATALOGUE_VERSION);
    expect(planTrips(sampleInput({ catalogue: noRate })).candidates).toHaveLength(0);
  });

  test('forbids overnight bus for a member who asked for it', () => {
    const manali = clone(PACKAGES.find((p) => p.id === 'manali')!);
    const onlyManali = buildCatalogue([manali], CATALOGUE_VERSION);
    const rich: Record<string, Preference> = clone(SAMPLE_ANSWERS);
    for (const id of SAMPLE_MEMBERS) rich[id].budgetPaise = 5_000_000;

    const excluded = planTrips(sampleInput({ answers: rich, catalogue: onlyManali }));
    expect(excluded.candidates).toHaveLength(0);

    const relaxed: Record<string, Preference> = clone(rich);
    relaxed.rahul.firmNeeds = [];
    const allowed = planTrips(sampleInput({ answers: relaxed, catalogue: onlyManali }));
    expect(allowed.candidates).toHaveLength(1);
    expect(allowed.candidates[0].destinationId).toBe('manali');
    expect(allowed.candidates[0].travelByOrigin.find((r) => r.origin === 'Pune')?.routeId).toBe('pune-manali-bus');
  });

  test('forbids late arrivals (22:00-04:59) for a member who asked for it', () => {
    const pkg = clone(PACKAGES.find((p) => p.id === 'mussoorie')!);
    const train = pkg.routes.find((r) => r.id === 'mum-mussoorie-train')!;
    train.returnLeg!.arriveTime = '22:10';
    const catalogue = buildCatalogue([pkg], CATALOGUE_VERSION);
    const rich: Record<string, Preference> = clone(SAMPLE_ANSWERS);
    for (const id of SAMPLE_MEMBERS) rich[id].budgetPaise = 5_000_000;

    // Karan (Mumbai) has no-late-arrival, so the only usable Mumbai route is rejected.
    const excluded = planTrips(sampleInput({ answers: rich, catalogue }));
    expect(excluded.candidates).toHaveLength(0);

    const relaxed: Record<string, Preference> = clone(rich);
    relaxed.karan.firmNeeds = [];
    const allowed = planTrips(sampleInput({ answers: relaxed, catalogue }));
    expect(allowed.candidates).toHaveLength(1);
    expect(allowed.candidates[0].travelByOrigin.find((r) => r.origin === 'Mumbai')?.routeId).toBe('mum-mussoorie-train');
  });

  test('respects per-member date windows: earlier return can fit while the full window does not', () => {
    const tight: Record<string, Preference> = clone(SAMPLE_ANSWERS);
    tight.sneha.latestReturn = '2026-12-27';
    const fixed = planTrips(sampleInput({ answers: tight }));
    // Mussoorie's 4-night Oakwood stay ends 28 Dec, which is past Sneha's latest return.
    expect(fixed.candidates.some((c) => c.destinationId === 'mussoorie')).toBe(false);
    const flexible = planTrips(sampleInput({ answers: tight, dateMode: 'flexible' }));
    const mussoorie = flexible.candidates.find((c) => c.destinationId === 'mussoorie' && c.stayId === 'pinewood-lodge');
    expect(mussoorie).toBeDefined();
    expect(mussoorie!.endDate).toBe('2026-12-27');
  });

  test('capacity requires enough room for every active member; a five-person stay works only after a cancellation', () => {
    const pkg = clone(PACKAGES.find((p) => p.id === 'mussoorie')!);
    pkg.stays = pkg.stays.filter((s) => s.id === 'deodar-cottage');
    const catalogue = buildCatalogue([pkg], CATALOGUE_VERSION);
    expect(planTrips(sampleInput({ catalogue })).candidates).toHaveLength(0);
    const fiveMembers = SAMPLE_MEMBERS.filter((id) => id !== 'rohan');
    const answers: Record<string, Preference> = { ...SAMPLE_ANSWERS, sneha: { ...SAMPLE_ANSWERS.sneha, budgetPaise: 650_000 } };
    const result = planTrips(sampleInput({ members: fiveMembers, answers, catalogue, dateMode: 'flexible' }));
    expect(result.candidates).toHaveLength(1);
    expect(result.candidates[0].stayId).toBe('deodar-cottage');
    expect(result.candidates[0].quotes.sneha.totalPaise).toBe(650_000);
  });

  test('budget repair sample: Sneha at ₹6,500 gets earlier return, cheaper route, different stay, walk retained', () => {
    const answers: Record<string, Preference> = clone(SAMPLE_ANSWERS);
    answers.sneha.budgetPaise = 650_000;
    const result = planTrips(sampleInput({ answers, dateMode: 'flexible' }));
    expect(result.candidates).toHaveLength(1);
    const repaired = result.candidates[0];
    expect(repaired.destinationId).toBe('mussoorie');
    expect(repaired.stayId).toBe('pinewood-lodge');
    expect(repaired.startDate).toBe('2026-12-24');
    expect(repaired.endDate).toBe('2026-12-27');
    expect(repaired.sharedPaise).toBe(1_380_000);
    expect(repaired.quotes.sneha.totalPaise).toBe(650_000); // 2,300 shared + 3,000 saver + 1,200 extras
    expect(repaired.quotes.sneha.breakdown.map((item) => item.paise)).toEqual([230_000, 300_000, 120_000]);
    expect(repaired.travelByOrigin.find((r) => r.origin === 'Mumbai')?.routeId).toBe('mum-mussoorie-bus-saver');
    expect(repaired.totalGroupPaise).toBe(4_380_000);
    expect(repaired.activityNames).toContain('Mountain walk to Gun Hill');
    expect(repaired.travelByOrigin.find((r) => r.origin === 'Mumbai')?.routeId).not.toBe('mum-mussoorie-train');

    const original = planTrips(sampleInput()).candidates.find((c) => c.destinationId === 'mussoorie')!;
    const ranked = rankRepairCandidates(result.candidates, { plan: original.choice, activityNames: original.activityNames });
    expect(ranked[0].candidateId).toBe(repaired.candidateId);

    // Removing the cheaper route makes the planner refuse the alternative.
    const noSaver = clone(PACKAGES);
    const mussoorie = noSaver.find((p) => p.id === 'mussoorie')!;
    mussoorie.routes = mussoorie.routes.filter((r) => r.id !== 'mum-mussoorie-bus-saver');
    const withoutSaver = planTrips(sampleInput({ answers, dateMode: 'flexible', catalogue: buildCatalogue(noSaver, CATALOGUE_VERSION) }));
    expect(withoutSaver.candidates).toHaveLength(0);
    const reasons = describeNoSolution(withoutSaver.diagnostics).join(' ');
    expect(reasons).not.toMatch(/rahul|sneha|rohan|aditi|karan|meera/i);
    expect(reasons.length).toBeGreaterThan(0);
  });

  test('cancellation repair sample: five people reprice to the ₹11,500 stay at ₹2,300 each', () => {
    const repairedBudgetAnswers: Record<string, Preference> = clone(SAMPLE_ANSWERS);
    repairedBudgetAnswers.sneha.budgetPaise = 650_000;
    const sixPlan = planTrips(sampleInput({ answers: repairedBudgetAnswers, dateMode: 'flexible' })).candidates[0]; // 24-27 Pinewood
    expect(sixPlan.stayId).toBe('pinewood-lodge');

    const fiveMembers = SAMPLE_MEMBERS.filter((id) => id !== 'rohan');
    const fiveAnswers: Record<string, Preference> = clone(repairedBudgetAnswers);
    delete fiveAnswers.rohan;

    // Repriced old plan on five people: 13,800 / 5 = 2,760 + 3,000 + 1,200 = 6,960.
    const repricedOld = rebuildCandidate(sixPlan.choice, {
      members: fiveMembers,
      answers: fiveAnswers,
      catalogue: CATALOGUE,
      revision: 1,
      requireBudget: false,
    })!;
    expect(repricedOld.quotes.sneha.totalPaise).toBe(696_000);
    expect(repricedOld.quotes.sneha.breakdown[0].paise).toBe(276_000);

    // Repaired plan: 11,500 / 5 = 2,300 + 3,000 + 1,200 = 6,500 (exact limit passes).
    const result = planTrips({
      members: fiveMembers,
      startDate: '2026-12-24',
      endDate: '2026-12-27',
      revision: 2,
      answers: fiveAnswers,
      catalogue: CATALOGUE,
      dateMode: 'flexible',
    });
    expect(result.candidates).toHaveLength(1);
    const repaired = result.candidates[0];
    expect(repaired.destinationId).toBe('mussoorie');
    expect(repaired.stayId).toBe('deodar-cottage');
    expect(repaired.sharedPaise).toBe(1_150_000);
    expect(repaired.quotes.sneha.totalPaise).toBe(650_000);
    expect(repaired.quotes.sneha.breakdown[0].paise).toBe(230_000);
    expect(repaired.startDate).toBe('2026-12-24');
    expect(repaired.endDate).toBe('2026-12-27');
    expect(repaired.activityNames).toContain('Mountain walk to Gun Hill');
  });

  test('weather disruption excludes the affected destination deterministically', () => {
    const result = planTrips(sampleInput({ weather: { destinationId: 'mussoorie', severity: 'disruption' } }));
    expect(result.candidates.some((c) => c.destinationId === 'mussoorie')).toBe(false);
    const recs = pickCompareRecommendations(result.candidates);
    expect(recs[0].destinationId).toBe('rishikesh');
  });

  test('same recommendation for best fit and cheapest returns one card', () => {
    const onlyRishikesh = buildCatalogue([PACKAGES.find((p) => p.id === 'rishikesh')!], CATALOGUE_VERSION);
    const recs = pickCompareRecommendations(planTrips(sampleInput({ catalogue: onlyRishikesh })).candidates);
    expect(recs).toHaveLength(1);
    expect(recs[0].destinationId).toBe('rishikesh');
  });
});
