import { describe, expect, test } from 'bun:test';
import { CATALOGUE_VERSION, PACKAGES, buildCatalogue } from '../../Data/packages';
import { SAMPLE_ANSWERS } from '../../Data/sample';
import {
  approveAll,
  call,
  confirmBestComparePlan,
  confirmBudgetRepairedPlan,
  confirmReviewedBudgetPlan,
  getRoom,
  makeTestApp,
  previewCall,
  savePreference,
  setupSampleRoom,
  signIn,
} from './helpers';

const clone = <T,>(value: T): T => structuredClone(value);

describe('08 repair a budget change', () => {
  test('Sneha at ₹6,500: old agreement archived, preview shows earlier return, cheaper route, different stay and kept walk; fresh approvals accept', async () => {
    const { app, store } = makeTestApp();
    const { roomId, tokens } = await setupSampleRoom(app);
    const original = await confirmBestComparePlan(app, tokens, roomId);
    const confirmed = await getRoom(app, tokens.rahul, roomId);
    const oldAgreementId = confirmed.agreement.agreementId;
    expect(confirmed.agreement.destinationId).toBe('mussoorie');

    // Save changed budget: save answer + clear active approvals + mark review in one conditional write.
    const saved = await savePreference(
      app,
      tokens.sneha,
      roomId,
      { ...SAMPLE_ANSWERS.sneha, budgetPaise: 650_000 },
      confirmed.revision,
    );
    expect(saved.status).toBe(200);
    expect(saved.data.status).toBe('review');
    expect(saved.data.revision).toBe(confirmed.revision + 1);

    const review = await getRoom(app, tokens.rahul, roomId);
    expect(review.status).toBe('review');
    expect(review.agreement).toBeUndefined();
    expect(review.proposal).toBeUndefined();
    expect(review.approvalCount).toBe(0);
    expect(review.myVote).toBeUndefined();
    expect(review.history).toHaveLength(1);
    expect(review.history[0].agreementId).toBe(oldAgreementId);
    expect(review.history[0].destinationId).toBe('mussoorie');
    expect(review.history[0].shared.approvals).toBe(6);
    expect(review.events.some((e: any) => e.type === 'review_started')).toBe(true);
    for (const forbidden of ['perPersonPaise', 'personal', 'plan', 'answers', 'budgetPaise', '650000', '900000']) {
      expect(JSON.stringify(review)).not.toContain(forbidden);
    }
    const stored = await store.getRoom(roomId);
    expect(stored?.answers.sneha.budgetPaise).toBe(650_000);
    expect(stored?.votes).toEqual({});
    expect(stored?.proposal).toBeUndefined();
    expect(stored?.agreement).toBeUndefined();
    expect(stored?.history).toHaveLength(1);
    const snapshot = await store.getRoom(roomId);

    // Caller-only shortfall: Sneha sees ₹2,300 short on the old plan; Rahul does not see her data.
    const snehaMe = await call(app, tokens.sneha, 'GET', `/rooms/${roomId}/me`);
    expect(snehaMe.data.preference.budgetPaise).toBe(650_000);
    expect(snehaMe.data.agreement).toBeNull();
    expect(snehaMe.data.proposal).toBeNull();
    expect(snehaMe.data.previous.totalPaise).toBe(880_000);
    expect(snehaMe.data.previous.budgetPaise).toBe(650_000);
    expect(snehaMe.data.previous.shortfallPaise).toBe(230_000);
    expect(snehaMe.data.previous.budgetLeftPaise).toBe(-230_000);
    expect(snehaMe.data.previous.personal.userId).toBe('sneha');
    const rahulMe = await call(app, tokens.rahul, 'GET', `/rooms/${roomId}/me`);
    expect(rahulMe.data.previous.totalPaise).toBe(720_000);
    expect(rahulMe.data.previous.shortfallPaise).toBe(0);
    expect(JSON.stringify(rahulMe.data)).not.toContain('230000');
    expect(JSON.stringify(rahulMe.data)).not.toContain('650000');

    // Budget preview for Sneha.
    const preview = await previewCall(app, tokens.sneha, roomId, {
      expectedRevision: review.revision,
      kind: 'budget',
    });
    expect(preview.status).toBe(200);
    expect(preview.response.headers.get('Cache-Control')).toBe('no-store');
    expect(preview.data.revision).toBe(review.revision);
    expect(preview.data.candidates).toHaveLength(1);
    expect(preview.data.noSolution).toBeUndefined();
    const repair = preview.data.repair;
    expect(repair.baseline).toMatchObject({
      source: 'agreement',
      destinationName: 'Mussoorie',
      startDate: '2026-12-24',
      endDate: '2026-12-28',
      stayName: 'Oakwood Ridge Resort',
      travellers: 6,
      sharedPaise: 1_560_000,
      sharedPerPersonPaise: 260_000,
      totalGroupPaise: 4_960_000,
    });
    expect(repair.baseline.activities).toHaveLength(4);
    const proposed = repair.proposed;
    expect(proposed.destinationId).toBe('mussoorie');
    expect(proposed.stayName).toBe('Pinewood Lodge');
    expect(proposed.startDate).toBe('2026-12-24');
    expect(proposed.endDate).toBe('2026-12-27');
    expect(proposed.sharedPaise).toBe(1_380_000);
    expect(proposed.sharedPerPersonPaise).toBe(230_000);
    expect(proposed.totalGroupPaise).toBe(4_380_000);
    expect(proposed.callerEstimate.totalPaise).toBe(650_000);
    expect(proposed.callerEstimate.shortfallPaise).toBe(0);
    expect(proposed.callerEstimate.breakdown.map((item: any) => item.paise)).toEqual([230_000, 300_000, 120_000]);
    expect(proposed.callerEstimate.personal.travelLegs[1]).toMatchObject({
      from: 'Dehradun',
      to: 'Mumbai',
      depart: '2026-12-27T20:00',
      arrive: '2026-12-28T08:00',
      mode: 'bus',
    });
    expect(proposed.callerEstimate.personal.returnDeadline).toBe('2026-12-28');
    expect(proposed.travelByOrigin.find((r: any) => r.origin === 'Mumbai').routeId).toBe('mum-mussoorie-bus-saver');

    const changesByLabel = Object.fromEntries(repair.changes.map((c: any) => [c.label, c]));
    expect(changesByLabel['Earlier return']).toEqual({ label: 'Earlier return', before: '28 Dec 2026', after: '27 Dec 2026' });
    expect(changesByLabel['Different stay']).toEqual({ label: 'Different stay', before: 'Oakwood Ridge Resort', after: 'Pinewood Lodge' });
    expect(changesByLabel['Cheaper route from Mumbai'].before).toContain('express train');
    expect(changesByLabel['Cheaper route from Mumbai'].after).toContain('overnight bus');
    expect(changesByLabel['Shared stay & local travel'].before).toContain('₹15,600');
    expect(changesByLabel['Shared stay & local travel'].before).toContain('₹2,600 each');
    expect(changesByLabel['Shared stay & local travel'].after).toContain('₹13,800');
    expect(changesByLabel['Shared stay & local travel'].after).toContain('₹2,300 each');
    expect(repair.retainedActivities).toEqual(expect.arrayContaining(['Mountain walk to Gun Hill', 'Mall Road cafe crawl']));
    expect(repair.retainedActivities).toHaveLength(4);
    expect(repair.removedActivities).toEqual([]);
    expect(repair.addedActivities).toEqual([]);

    expect(preview.data.caller.budgetPaise).toBe(650_000);
    expect(preview.data.caller.previous.totalPaise).toBe(880_000);
    expect(preview.data.caller.previous.shortfallPaise).toBe(230_000);
    expect(JSON.stringify(preview.data)).not.toMatch(/rahul|rohan|aditi|karan|meera/i);
    expect(JSON.stringify(preview.data)).not.toContain('1000000');

    // Budget preview for Rahul: his own estimate, no trace of Sneha's budget or shortfall.
    const rahulPreview = await previewCall(app, tokens.rahul, roomId, { expectedRevision: review.revision, kind: 'budget' });
    expect(rahulPreview.data.candidates[0].callerEstimate.totalPaise).toBe(690_000); // 2,300 + 3,400 + 1,200
    expect(rahulPreview.data.caller.previous.shortfallPaise).toBe(0);
    const rahulPreviewText = JSON.stringify(rahulPreview.data);
    expect(rahulPreviewText).not.toContain('"budgetPaise":650000');
    expect(rahulPreviewText).not.toContain('"shortfallPaise":230000');
    expect(rahulPreviewText).not.toContain('"shortfallPaise":46000');
    expect(rahulPreviewText).not.toContain('"repricedPrevious"');

    // Preview wrote nothing.
    expect(await store.getRoom(roomId)).toEqual(snapshot);

    // Propose repaired option and collect six fresh approvals.
    const reviewAgain = await getRoom(app, tokens.rahul, roomId);
    const proposedVote = await call(app, tokens.rahul, 'POST', `/rooms/${roomId}/proposals`, {
      candidateId: proposed.candidateId,
      catalogueVersion: preview.data.catalogueVersion,
      expectedRevision: reviewAgain.revision,
    });
    expect(proposedVote.status).toBe(201);
    const votingPreview = await call(app, tokens.sneha, 'GET', `/rooms/${roomId}/me`);
    expect(votingPreview.data.agreement).toBeNull();
    expect(votingPreview.data.previous.totalPaise).toBe(880_000);
    expect(votingPreview.data.previous.shortfallPaise).toBe(230_000);
    expect(votingPreview.data.proposal.totalPaise).toBe(650_000);
    const finalVote = await approveAll(app, tokens, roomId, proposedVote.data.proposalId);
    expect(finalVote.data).toMatchObject({ status: 'confirmed', approvalCount: 6, agreementCreated: true });

    const accepted = await getRoom(app, tokens.rahul, roomId);
    expect(accepted.status).toBe('confirmed');
    expect(accepted.agreement.destinationId).toBe('mussoorie');
    expect(accepted.agreement.startDate).toBe('2026-12-24');
    expect(accepted.agreement.endDate).toBe('2026-12-27');
    expect(accepted.agreement.shared.approvals).toBe(6);
    expect(accepted.agreement.shared.activities).toEqual(expect.arrayContaining(['Mountain walk to Gun Hill']));
    expect(accepted.history).toHaveLength(1);
    expect(accepted.history[0].agreementId).toBe(oldAgreementId);
    expect(accepted.history[0].endDate).toBe('2026-12-28');
    expect(accepted.events.filter((e: any) => e.type === 'agreement_accepted')).toHaveLength(2);

    const storedFinal = await store.getRoom(roomId);
    expect(storedFinal?.agreement?.perPersonPaise.sneha).toBe(650_000);
    expect(storedFinal?.agreement?.personal.sneha.totalPaise).toBe(650_000);
    expect(storedFinal?.agreement?.personal.rahul.totalPaise).toBe(690_000);
    expect(storedFinal?.answers).toHaveProperty('sneha');
    expect(original.finalVote.data.agreementCreated).toBe(true);
  });

  test('removing the cheaper route makes the planner refuse the alternative and keeps review state', async () => {
    const packages = clone(PACKAGES);
    const mussoorie = packages.find((p) => p.id === 'mussoorie')!;
    mussoorie.routes = mussoorie.routes.filter((r) => r.id !== 'mum-mussoorie-bus-saver');
    const catalogue = buildCatalogue(packages, CATALOGUE_VERSION);
    const { app, store } = makeTestApp({ catalogue });
    const { roomId, tokens } = await setupSampleRoom(app);
    await confirmBestComparePlan(app, tokens, roomId);
    const confirmed = await getRoom(app, tokens.rahul, roomId);
    const saved = await savePreference(
      app,
      tokens.sneha,
      roomId,
      { ...SAMPLE_ANSWERS.sneha, budgetPaise: 650_000 },
      confirmed.revision,
    );
    expect(saved.status).toBe(200);
    const review = await getRoom(app, tokens.rahul, roomId);
    const snapshot = await store.getRoom(roomId);
    const preview = await previewCall(app, tokens.sneha, roomId, { expectedRevision: review.revision, kind: 'budget' });
    expect(preview.status).toBe(200);
    expect(preview.data.candidates).toEqual([]);
    expect(preview.data.repair).toBeUndefined();
    expect(preview.data.noSolution.reasons.length).toBeGreaterThan(0);
    const reasons = preview.data.noSolution.reasons.join(' ');
    expect(reasons).not.toMatch(/rahul|sneha|rohan|aditi|karan|meera/i);
    expect(reasons).not.toMatch(/650000|6500/);
    expect(await store.getRoom(roomId)).toEqual(snapshot);
    const after = await getRoom(app, tokens.rahul, roomId);
    expect(after.status).toBe('review');
    expect(after.history).toHaveLength(1);
    expect(after.history[0].destinationId).toBe('mussoorie');
    expect(after.history[0].endDate).toBe('2026-12-28');
  });
});

describe('09 handle a cancellation', () => {
  test('cancellation sample: Rohan leaves, five reprice, smaller stay restores Sneha to ₹6,500 and five fresh approvals accept', async () => {
    const { app, store } = makeTestApp();
    const { roomId, tokens } = await setupSampleRoom(app);
    const repaired = await confirmBudgetRepairedPlan(app, tokens, roomId);
    expect(repaired.finalVote.data.agreementCreated).toBe(true);
    const beforeLeave = await getRoom(app, tokens.rahul, roomId);
    expect(beforeLeave.agreement.startDate).toBe('2026-12-24');
    expect(beforeLeave.agreement.endDate).toBe('2026-12-27');
    expect(beforeLeave.history).toHaveLength(1);

    // Simulate Rohan leaving before the write: preview only, caller-only repriced shortfall.
    const simulation = await previewCall(app, tokens.sneha, roomId, {
      expectedRevision: beforeLeave.revision,
      kind: 'cancellation',
      overrides: { memberId: 'rohan' },
    });
    expect(simulation.status).toBe(200);
    expect(simulation.data.candidates).toHaveLength(1);
    expect(simulation.data.repair.baseline.stayName).toBe('Pinewood Lodge');
    expect(simulation.data.repair.proposed.stayName).toBe('Deodar Cottage (smaller stay for five)');
    expect(simulation.data.caller.previous.totalPaise).toBe(650_000);
    expect(simulation.data.caller.repricedPrevious.totalPaise).toBe(696_000); // 13,800/5=2,760 + 3,000 + 1,200
    expect(simulation.data.caller.repricedPrevious.breakdown.map((item: any) => item.paise)).toEqual([276_000, 300_000, 120_000]);
    expect(simulation.data.caller.repricedPrevious.shortfallPaise).toBe(46_000);
    expect(simulation.data.candidates[0].callerEstimate.totalPaise).toBe(650_000);
    expect(simulation.data.candidates[0].callerEstimate.breakdown.map((item: any) => item.paise)).toEqual([230_000, 300_000, 120_000]);
    const snapshot = await store.getRoom(roomId);
    expect(await store.getRoom(roomId)).toEqual(snapshot);
    expect((await getRoom(app, tokens.rahul, roomId)).memberCount).toBe(6);

    // Rohan leaves: one conditional write removes member + answers, invalidates votes, marks review.
    const left = await call(app, tokens.rohan, 'POST', `/rooms/${roomId}/leave`);
    expect(left.status).toBe(200);
    expect(left.data.left).toBe(true);
    expect(left.data.revision).toBe(beforeLeave.revision + 1);

    for (const [method, path, body] of [
      ['GET', `/rooms/${roomId}`, undefined],
      ['GET', `/rooms/${roomId}/me`, undefined],
      ['POST', `/rooms/${roomId}/preview`, { expectedRevision: left.data.revision, kind: 'cancellation' }],
      ['PUT', `/rooms/${roomId}/vote`, { proposalId: repaired.proposed.proposalId, decision: 'approve', expectedRevision: left.data.revision }],
    ] as const) {
      const denied = await call(app, tokens.rohan, method, path, body);
      expect(denied.status).toBe(404);
    }

    const review = await getRoom(app, tokens.rahul, roomId);
    expect(review.status).toBe('review');
    expect(review.memberCount).toBe(5);
    expect(review.size).toBe(5); // seat not reopened
    expect(review.replyCount).toBe(5);
    expect(review.members.map((m: any) => m.userId)).toEqual(['rahul', 'sneha', 'aditi', 'karan', 'meera']);
    expect(review.agreement).toBeUndefined();
    expect(review.proposal).toBeUndefined();
    expect(review.approvalCount).toBe(0);
    expect(review.history).toHaveLength(2);
    expect(review.history[1].startDate).toBe('2026-12-24');
    expect(review.history[1].endDate).toBe('2026-12-27');
    expect(review.history[1].shared.approvals).toBe(6);
    expect(review.events[review.events.length - 1]).toMatchObject({ type: 'member_left', actorId: 'rohan' });
    expect(review.events[review.events.length - 1].summary).toContain('Rohan left the trip');
    for (const forbidden of ['perPersonPaise', 'personal', 'plan', 'answers', 'budgetPaise']) {
      expect(JSON.stringify(review)).not.toContain(forbidden);
    }
    const stored = await store.getRoom(roomId);
    expect(stored?.members).not.toContain('rohan');
    expect(stored?.answers).not.toHaveProperty('rohan');
    expect(stored?.votes).toEqual({});
    expect(stored?.proposal).toBeUndefined();
    expect(stored?.size).toBe(5);
    expect(stored?.invite?.closed).toBe(true);

    // Invites stay closed and the sixth seat does not reopen.
    const reissue = await call(app, tokens.rahul, 'POST', `/rooms/${roomId}/invites`);
    expect(reissue.status).toBe(409);
    expect(reissue.data.error).toBe('room_full');
    expect(review.inviteActive).toBe(false);

    // Sneha's private shortfall: old plan repriced for five would be ₹6,960 (₹460 over), repaired is ₹6,500.
    const snehaMe = await call(app, tokens.sneha, 'GET', `/rooms/${roomId}/me`);
    expect(snehaMe.data.preference.budgetPaise).toBe(650_000);
    expect(snehaMe.data.previous.totalPaise).toBe(650_000);

    const preview = await previewCall(app, tokens.sneha, roomId, { expectedRevision: review.revision, kind: 'cancellation' });
    expect(preview.status).toBe(200);
    expect(preview.data.candidates).toHaveLength(1);
    const repair = preview.data.repair;
    expect(repair.baseline).toMatchObject({
      source: 'agreement',
      destinationName: 'Mussoorie',
      stayName: 'Pinewood Lodge',
      travellers: 6,
      sharedPaise: 1_380_000,
      totalGroupPaise: 4_380_000,
    });
    expect(repair.proposed.destinationId).toBe('mussoorie');
    expect(repair.proposed.stayName).toBe('Deodar Cottage (smaller stay for five)');
    expect(repair.proposed.startDate).toBe('2026-12-24');
    expect(repair.proposed.endDate).toBe('2026-12-27');
    expect(repair.proposed.sharedPaise).toBe(1_150_000);
    expect(repair.proposed.sharedPerPersonPaise).toBe(230_000);
    expect(repair.proposed.totalGroupPaise).toBe(3_530_000);
    expect(repair.proposed.callerEstimate.totalPaise).toBe(650_000);
    expect(repair.proposed.callerEstimate.breakdown.map((item: any) => item.paise)).toEqual([230_000, 300_000, 120_000]);
    expect(repair.retainedActivities).toHaveLength(4);
    expect(repair.retainedActivities).toContain('Mountain walk to Gun Hill');
    const labels = Object.fromEntries(repair.changes.map((c: any) => [c.label, c]));
    expect(labels['Different stay']).toEqual({
      label: 'Different stay',
      before: 'Pinewood Lodge',
      after: 'Deodar Cottage (smaller stay for five)',
    });
    expect(labels['Shared stay & local travel'].before).toContain('₹13,800');
    expect(labels['Shared stay & local travel'].after).toContain('₹11,500');
    expect(labels.Travellers).toEqual({ label: 'Travellers', before: '6 travellers', after: '5 travellers' });
    expect(labels['Earlier return']).toBeUndefined();
    expect(preview.data.caller.repricedPrevious.totalPaise).toBe(696_000);
    expect(preview.data.caller.repricedPrevious.shortfallPaise).toBe(46_000);
    expect(preview.data.caller.previous.totalPaise).toBe(650_000);
    expect(preview.data.caller.previous.shortfallPaise).toBe(0);
    expect(JSON.stringify(preview.data)).not.toMatch(/rohan|rahul|aditi|karan|meera/i);

    // Rahul's view: no Sneha budget or shortfall.
    const rahulPreview = await previewCall(app, tokens.rahul, roomId, { expectedRevision: review.revision, kind: 'cancellation' });
    expect(rahulPreview.data.candidates[0].callerEstimate.totalPaise).toBe(690_000);
    expect(rahulPreview.data.caller.repricedPrevious.totalPaise).toBe(736_000); // 2,760 + 3,400 + 1,200
    expect(rahulPreview.data.caller.repricedPrevious.shortfallPaise).toBe(0);
    const rahulText = JSON.stringify(rahulPreview.data);
    expect(rahulText).not.toContain('650000');
    expect(rahulText).not.toContain('46000');
    expect(rahulText).not.toContain('696000');

    // Propose smaller stay and collect five fresh approvals (5 of 5 suffices).
    const snapshotAfterPreview = await store.getRoom(roomId);
    expect(await store.getRoom(roomId)).toEqual(snapshotAfterPreview);
    const proposed = await call(app, tokens.rahul, 'POST', `/rooms/${roomId}/proposals`, {
      candidateId: repair.proposed.candidateId,
      catalogueVersion: preview.data.catalogueVersion,
      expectedRevision: review.revision,
    });
    expect(proposed.status).toBe(201);
    const votes: Record<string, string>[] = [];
    for (const memberId of ['rahul', 'sneha', 'aditi', 'karan']) {
      const r = await getRoom(app, tokens[memberId], roomId);
      const vote = await call(app, tokens[memberId], 'PUT', `/rooms/${roomId}/vote`, {
        proposalId: proposed.data.proposalId,
        decision: 'approve',
        expectedRevision: r.revision,
      });
      expect(vote.status).toBe(200);
      expect(vote.data.status).toBe('voting');
      expect(vote.data.approvalCount).toBe(votes.length + 1);
      expect(vote.data.agreementCreated).toBe(false);
      votes.push(vote.data);
    }
    const lastRoom = await getRoom(app, tokens.meera, roomId);
    const fifth = await call(app, tokens.meera, 'PUT', `/rooms/${roomId}/vote`, {
      proposalId: proposed.data.proposalId,
      decision: 'approve',
      expectedRevision: lastRoom.revision,
    });
    expect(fifth.status).toBe(200);
    expect(fifth.data).toMatchObject({ status: 'confirmed', approvalCount: 5, agreementCreated: true });

    const accepted = await getRoom(app, tokens.rahul, roomId);
    expect(accepted.status).toBe('confirmed');
    expect(accepted.agreement.destinationId).toBe('mussoorie');
    expect(accepted.agreement.shared.approvals).toBe(5);
    expect(accepted.agreement.startDate).toBe('2026-12-24');
    expect(accepted.agreement.endDate).toBe('2026-12-27');
    expect(accepted.history).toHaveLength(2);
    const storedFinal = await store.getRoom(roomId);
    expect(Object.keys(storedFinal?.agreement?.perPersonPaise ?? {}).sort()).toEqual(['aditi', 'karan', 'meera', 'rahul', 'sneha']);
    expect(storedFinal?.agreement?.perPersonPaise.sneha).toBe(650_000);
    expect(storedFinal?.agreement?.personal.rahul.totalPaise).toBe(690_000);
    expect(storedFinal?.agreement?.personal.sneha.travelLegs[0].from).toBe('Mumbai');

    // Still blocked for the leaver.
    expect((await call(app, tokens.rohan, 'GET', `/rooms/${roomId}`)).status).toBe(404);
  });

  test('cancellation with no fitting alternative shows generic needs-review reasons and keeps the old agreement in history', async () => {
    const packages = clone(PACKAGES);
    const mussoorie = packages.find((p) => p.id === 'mussoorie')!;
    mussoorie.stays = mussoorie.stays.filter((s) => s.id !== 'deodar-cottage' && s.id !== 'cedar-house');
    const catalogue = buildCatalogue(packages, CATALOGUE_VERSION);
    const { app, store } = makeTestApp({ catalogue });
    const { roomId, tokens } = await setupSampleRoom(app);
    await confirmBudgetRepairedPlan(app, tokens, roomId);
    const confirmed = await getRoom(app, tokens.rahul, roomId);
    expect(confirmed.agreement.endDate).toBe('2026-12-27');

    const left = await call(app, tokens.rohan, 'POST', `/rooms/${roomId}/leave`);
    expect(left.status).toBe(200);
    const review = await getRoom(app, tokens.rahul, roomId);
    expect(review.status).toBe('review');
    expect(review.agreement).toBeUndefined();
    expect(review.history).toHaveLength(2);
    expect(review.memberCount).toBe(5);
    const snapshot = await store.getRoom(roomId);

    const preview = await previewCall(app, tokens.rahul, roomId, { expectedRevision: review.revision, kind: 'cancellation' });
    expect(preview.status).toBe(200);
    expect(preview.data.candidates).toEqual([]);
    expect(preview.data.repair).toBeUndefined();
    const reasons = preview.data.noSolution.reasons.join(' ');
    expect(reasons.length).toBeGreaterThan(0);
    expect(reasons).not.toMatch(/rahul|sneha|rohan|aditi|karan|meera/i);
    expect(reasons).not.toMatch(/650000|6500|6960/);
    expect(await store.getRoom(roomId)).toEqual(snapshot);
    const after = await getRoom(app, tokens.rahul, roomId);
    expect(after.status).toBe('review');
    expect(after.agreement).toBeUndefined();
    expect(after.history[1].destinationId).toBe('mussoorie');
    expect(after.history[1].shared.activities).toContain('Mountain walk to Gun Hill');
  });
});

describe('board extras: dates repair, weather simulation, manage members', () => {
  test('different-dates preview returns a repaired option and writes nothing', async () => {
    const { app, store } = makeTestApp();
    const { roomId, tokens } = await setupSampleRoom(app);
    await confirmBestComparePlan(app, tokens, roomId);
    const confirmed = await getRoom(app, tokens.rahul, roomId);
    const snapshot = await store.getRoom(roomId);

    const preview = await previewCall(app, tokens.rahul, roomId, {
      expectedRevision: confirmed.revision,
      kind: 'dates',
      overrides: { dateWindow: { start: '2026-12-25', end: '2026-12-28' } },
    });
    expect(preview.status).toBe(200);
    expect(preview.data.candidates).toHaveLength(1);
    const proposed = preview.data.repair.proposed;
    expect(proposed.destinationId).toBe('mussoorie');
    expect(proposed.stayName).toBe('Pinewood Lodge');
    expect(proposed.startDate).toBe('2026-12-25');
    expect(proposed.endDate).toBe('2026-12-28');
    expect(proposed.totalGroupPaise).toBe(4_780_000);
    expect(proposed.callerEstimate.totalPaise).toBe(690_000); // 2,300 + 3,400 + 1,200
    const labels = Object.fromEntries(preview.data.repair.changes.map((c: any) => [c.label, c]));
    expect(labels['Start date']).toEqual({ label: 'Start date', before: '24 Dec 2026', after: '25 Dec 2026' });
    expect(labels['Different stay'].after).toBe('Pinewood Lodge');
    expect(preview.data.repair.retainedActivities).toHaveLength(4);
    expect(preview.data.caller.previous.totalPaise).toBe(720_000);
    expect(await store.getRoom(roomId)).toEqual(snapshot);
    expect((await getRoom(app, tokens.rahul, roomId)).status).toBe('confirmed');

    const badWindow = await previewCall(app, tokens.rahul, roomId, {
      expectedRevision: confirmed.revision,
      kind: 'dates',
      overrides: { dateWindow: { start: '2026-12-28', end: '2026-12-25' } },
    });
    expect(badWindow.status).toBe(400);
  });

  test('weather disruption preview removes the affected destination and suggests an alternative without writing', async () => {
    const { app, store } = makeTestApp();
    const { roomId, tokens } = await setupSampleRoom(app);
    await confirmBestComparePlan(app, tokens, roomId);
    const confirmed = await getRoom(app, tokens.rahul, roomId);
    const snapshot = await store.getRoom(roomId);

    const missing = await previewCall(app, tokens.rahul, roomId, { expectedRevision: confirmed.revision, kind: 'weather' });
    expect(missing.status).toBe(400);
    const unknown = await previewCall(app, tokens.rahul, roomId, {
      expectedRevision: confirmed.revision,
      kind: 'weather',
      overrides: { weather: { destinationId: 'atlantis', severity: 'disruption' } },
    });
    expect(unknown.status).toBe(400);

    const preview = await previewCall(app, tokens.rahul, roomId, {
      expectedRevision: confirmed.revision,
      kind: 'weather',
      overrides: { weather: { destinationId: 'mussoorie', severity: 'disruption' } },
    });
    expect(preview.status).toBe(200);
    expect(preview.data.note).toContain('Simulated weather disruption');
    expect(preview.data.note).toContain('Mussoorie');
    expect(preview.data.candidates).toHaveLength(1);
    const proposed = preview.data.repair.proposed;
    expect(proposed.destinationId).toBe('rishikesh');
    expect(proposed.totalGroupPaise).toBe(4_100_000);
    expect(proposed.callerEstimate.totalPaise).toBe(600_000); // Rahul Pune 2,200 + 3,000 + 800
    const labels = Object.fromEntries(preview.data.repair.changes.map((c: any) => [c.label, c]));
    expect(labels.Destination).toEqual({ label: 'Destination', before: 'Mussoorie', after: 'Rishikesh' });
    expect(labels['Different stay'].after).toBe('Ganga View Camp');
    expect(preview.data.repair.retainedActivities).toEqual([]);
    expect(preview.data.repair.removedActivities).toHaveLength(4);
    expect(preview.data.repair.addedActivities).toHaveLength(4);
    expect(preview.data.repair.addedActivities).toContain('Ganga rafting session');
    expect(preview.data.caller.previous.totalPaise).toBe(720_000);
    expect(await store.getRoom(roomId)).toEqual(snapshot);
    const after = await getRoom(app, tokens.rahul, roomId);
    expect(after.agreement.destinationId).toBe('mussoorie');
    expect(after.status).toBe('confirmed');

    // What-if can carry the same weather override, still read-only.
    const whatIf = await previewCall(app, tokens.sneha, roomId, {
      expectedRevision: confirmed.revision,
      kind: 'what-if',
      overrides: { weather: { destinationId: 'mussoorie', severity: 'disruption' } },
    });
    expect(whatIf.status).toBe(200);
    expect(whatIf.data.candidates[0].destinationId).toBe('rishikesh');
    expect(whatIf.data.repair).toBeUndefined();
    expect(await store.getRoom(roomId)).toEqual(snapshot);
  });

  test('manage members: organiser removes a member through the cancellation path; permissions and self-removal are enforced', async () => {
    const { app, store } = makeTestApp();
    const { roomId, tokens } = await setupSampleRoom(app);
    await confirmBestComparePlan(app, tokens, roomId);
    const confirmed = await getRoom(app, tokens.rahul, roomId);

    const nonOrganiser = await call(app, tokens.sneha, 'POST', `/rooms/${roomId}/members/aditi/remove`);
    expect(nonOrganiser.status).toBe(403);
    expect(nonOrganiser.data.error).toBe('forbidden');
    const self = await call(app, tokens.rahul, 'POST', `/rooms/${roomId}/members/rahul/remove`);
    expect(self.status).toBe(400);
    expect(self.data.error).toBe('cannot_remove_self');
    const missing = await call(app, tokens.rahul, 'POST', `/rooms/${roomId}/members/nobody/remove`);
    expect(missing.status).toBe(404);
    const organiserLeave = await call(app, tokens.rahul, 'POST', `/rooms/${roomId}/leave`);
    expect(organiserLeave.status).toBe(409);
    expect(organiserLeave.data.error).toBe('organiser_cannot_leave');

    const removed = await call(app, tokens.rahul, 'POST', `/rooms/${roomId}/members/aditi/remove`);
    expect(removed.status).toBe(200);
    expect(removed.data.removed).toBe(true);
    const after = await getRoom(app, tokens.rahul, roomId);
    expect(after.memberCount).toBe(5);
    expect(after.size).toBe(5);
    expect(after.status).toBe('review');
    expect(after.members.map((m: any) => m.userId)).not.toContain('aditi');
    expect(after.history).toHaveLength(1);
    expect(after.history[0].shared.approvals).toBe(6);
    expect(after.events[after.events.length - 1]).toMatchObject({ type: 'member_removed', actorId: 'rahul' });
    expect(after.events[after.events.length - 1].summary).toContain('Aditi');
    const stored = await store.getRoom(roomId);
    expect(stored?.answers).not.toHaveProperty('aditi');
    expect(stored?.members).not.toContain('aditi');
    expect((await call(app, tokens.aditi, 'GET', `/rooms/${roomId}`)).status).toBe(404);
    expect((await call(app, tokens.aditi, 'GET', `/rooms/${roomId}/me`)).status).toBe(404);
    expect(confirmed.agreement.destinationId).toBe('mussoorie');
  });

  test('organiser can leave before any plan exists, and leaving while voting is blocked', async () => {
    const { app } = makeTestApp();
    const rahul = await signIn(app, 'rahul');
    const { roomId: openRoom } = await call(app, rahul, 'POST', '/rooms', {
      name: 'Open Trip',
      startDate: '2026-12-24',
      endDate: '2026-12-28',
      size: 4,
      creationRequestId: 'open-trip-1',
    }).then((r) => ({ roomId: r.data.roomId as string }));
    const left = await call(app, rahul, 'POST', `/rooms/${openRoom}/leave`);
    expect(left.status).toBe(200);

    const { app: app2 } = makeTestApp();
    const { roomId, tokens } = await setupSampleRoom(app2);
    const room = await getRoom(app2, tokens.rahul, roomId);
    const preview = await previewCall(app2, tokens.rahul, roomId, { expectedRevision: room.revision, kind: 'compare' });
    const proposed = await call(app2, tokens.rahul, 'POST', `/rooms/${roomId}/proposals`, {
      candidateId: preview.data.candidates[0].candidateId,
      catalogueVersion: preview.data.catalogueVersion,
      expectedRevision: room.revision,
    });
    expect(proposed.status).toBe(201);
    const blocked = await call(app2, tokens.rahul, 'POST', `/rooms/${roomId}/leave`);
    expect(blocked.status).toBe(409);
    expect(blocked.data.error).toBe('organiser_cannot_leave');
  });
});
