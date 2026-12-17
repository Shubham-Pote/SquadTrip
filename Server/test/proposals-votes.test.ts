import { describe, expect, test } from 'bun:test';
import { CATALOGUE_VERSION } from '../../Data/packages';
import { approveAll, call, confirmBestComparePlan, getRoom, makeTestApp, previewCall, setupSampleRoom } from './helpers';

describe('07 vote and agree', () => {
  test('only the organiser proposes; the server recalculates the candidate and clears old votes', async () => {
    const { app, store } = makeTestApp();
    const { roomId, tokens } = await setupSampleRoom(app);
    const room = await getRoom(app, tokens.rahul, roomId);
    const preview = await previewCall(app, tokens.rahul, roomId, { expectedRevision: room.revision, kind: 'compare' });
    const best = preview.data.candidates[0];

    const memberAttempt = await call(app, tokens.sneha, 'POST', `/rooms/${roomId}/proposals`, {
      candidateId: best.candidateId,
      catalogueVersion: CATALOGUE_VERSION,
      expectedRevision: room.revision,
    });
    expect(memberAttempt.status).toBe(403);

    const stale = await call(app, tokens.rahul, 'POST', `/rooms/${roomId}/proposals`, {
      candidateId: best.candidateId,
      catalogueVersion: CATALOGUE_VERSION,
      expectedRevision: room.revision - 1,
    });
    expect(stale.status).toBe(409);
    expect(stale.data.error).toBe('stale_revision');

    const wrongVersion = await call(app, tokens.rahul, 'POST', `/rooms/${roomId}/proposals`, {
      candidateId: best.candidateId,
      catalogueVersion: 'cat-old',
      expectedRevision: room.revision,
    });
    expect(wrongVersion.status).toBe(409);
    expect(wrongVersion.data.error).toBe('catalogue_mismatch');

    const fakeCandidate = await call(app, tokens.rahul, 'POST', `/rooms/${roomId}/proposals`, {
      candidateId: 'cand_made_up',
      catalogueVersion: CATALOGUE_VERSION,
      expectedRevision: room.revision,
    });
    expect(fakeCandidate.status).toBe(409);
    expect(fakeCandidate.data.error).toBe('candidate_unavailable');

    // Server ignores client-sent terms and saves its own recalculated plan.
    const proposed = await call(app, tokens.rahul, 'POST', `/rooms/${roomId}/proposals`, {
      candidateId: best.candidateId,
      catalogueVersion: CATALOGUE_VERSION,
      expectedRevision: room.revision,
      terms: { destinationId: 'goa', startDate: '2026-12-24', endDate: '2026-12-28', activities: ['Hack'] },
    });
    expect(proposed.status).toBe(201);
    expect(proposed.data.approvalCount).toBe(0);
    expect(proposed.data.revision).toBe(room.revision + 1);
    expect(proposed.data.proposalId).toMatch(/^prop_/);

    const voting = await getRoom(app, tokens.sneha, roomId);
    expect(voting.status).toBe('voting');
    expect(voting.proposal.proposalId).toBe(proposed.data.proposalId);
    expect(voting.proposal.candidateId).toBe(best.candidateId);
    expect(voting.proposal.destinationName).toBe('Mussoorie');
    expect(voting.proposal.terms.destinationId).toBe('mussoorie');
    expect(voting.proposal.terms.startDate).toBe('2026-12-24');
    expect(voting.proposal.terms.endDate).toBe('2026-12-28');
    expect(voting.proposal.terms.activities).toContain('Mountain walk to Gun Hill');
    expect(voting.approvalCount).toBe(0);
    expect(voting.myVote).toBeUndefined();
    const votingText = JSON.stringify(voting);
    expect(votingText).not.toContain('"plan"');
    expect(votingText).not.toContain('perPersonPaise');
    expect(votingText).not.toContain('budgetPaise');

    const snehaMe = await call(app, tokens.sneha, 'GET', `/rooms/${roomId}/me`);
    expect(snehaMe.status).toBe(200);
    expect(snehaMe.response.headers.get('Cache-Control')).toBe('no-store');
    expect(snehaMe.data.proposal.proposalId).toBe(proposed.data.proposalId);
    expect(snehaMe.data.proposal.totalPaise).toBe(880_000);
    expect(snehaMe.data.proposal.personal.userId).toBe('sneha');
    expect(snehaMe.data.proposal.breakdown.reduce((sum: number, item: any) => sum + item.paise, 0)).toBe(880_000);
    expect(snehaMe.data.agreement).toBeNull();
    expect(JSON.stringify(snehaMe.data)).not.toContain('1000000');

    const stored = await store.getRoom(roomId);
    expect(stored?.proposal?.candidateId).toBe(best.candidateId);
    expect(stored?.votes).toEqual({});
  });

  test('votes bind to one proposal; voting twice counts once; request for changes blocks acceptance; all approve creates the snapshot', async () => {
    const { app, store } = makeTestApp();
    const { roomId, tokens } = await setupSampleRoom(app);
    const room = await getRoom(app, tokens.rahul, roomId);
    const preview = await previewCall(app, tokens.rahul, roomId, { expectedRevision: room.revision, kind: 'compare' });
    const proposed = await call(app, tokens.rahul, 'POST', `/rooms/${roomId}/proposals`, {
      candidateId: preview.data.candidates[0].candidateId,
      catalogueVersion: CATALOGUE_VERSION,
      expectedRevision: room.revision,
    });
    const proposalId = proposed.data.proposalId as string;

    // Wrong proposal ID and stale revision are rejected.
    let current = await getRoom(app, tokens.sneha, roomId);
    const wrongProposal = await call(app, tokens.sneha, 'PUT', `/rooms/${roomId}/vote`, {
      proposalId: 'prop_other',
      decision: 'approve',
      expectedRevision: current.revision,
    });
    expect(wrongProposal.status).toBe(409);
    expect(wrongProposal.data.error).toBe('stale_proposal');
    const staleVote = await call(app, tokens.sneha, 'PUT', `/rooms/${roomId}/vote`, {
      proposalId,
      decision: 'approve',
      expectedRevision: current.revision - 1,
    });
    expect(staleVote.status).toBe(409);
    expect(staleVote.data.error).toBe('stale_revision');

    // Sneha approves; voting twice keeps the approval count at 1 but bumps revision.
    const firstVote = await call(app, tokens.sneha, 'PUT', `/rooms/${roomId}/vote`, {
      proposalId,
      decision: 'approve',
      expectedRevision: current.revision,
    });
    expect(firstVote.status).toBe(200);
    expect(firstVote.data).toMatchObject({ status: 'voting', approvalCount: 1, agreementCreated: false });
    current = await getRoom(app, tokens.sneha, roomId);
    expect(current.myVote.decision).toBe('approve');
    const repeatVote = await call(app, tokens.sneha, 'PUT', `/rooms/${roomId}/vote`, {
      proposalId,
      decision: 'approve',
      expectedRevision: current.revision,
    });
    expect(repeatVote.status).toBe(200);
    expect(repeatVote.data.approvalCount).toBe(1);
    expect(repeatVote.data.revision).toBe(current.revision); // idempotent repeat does not churn the revision
    const storedAfterRepeat = await store.getRoom(roomId);
    expect(Object.keys(storedAfterRepeat?.votes ?? {})).toEqual(['sneha']);

    // Rohan requests changes with a comment; the comment stays private to his own myVote view.
    current = await getRoom(app, tokens.rohan, roomId);
    const requestChanges = await call(app, tokens.rohan, 'PUT', `/rooms/${roomId}/vote`, {
      proposalId,
      decision: 'changes_requested',
      comment: 'Please check the return time',
      expectedRevision: current.revision,
    });
    expect(requestChanges.status).toBe(200);
    expect(requestChanges.data).toMatchObject({ status: 'voting', approvalCount: 1, agreementCreated: false });
    const rohanRoom = await getRoom(app, tokens.rohan, roomId);
    expect(rohanRoom.myVote.decision).toBe('changes_requested');
    expect(rohanRoom.myVote.comment).toBe('Please check the return time');
    const rahulRoom = await getRoom(app, tokens.rahul, roomId);
    expect(ragahulIsPrivate(rahulRoom)).toBe(true);
    expect(JSON.stringify(rohanRoom.events)).not.toContain('Please check the return time');

    // Rahul, Aditi, Karan, Meera approve -> 5 approvals, still pending because Rohan asked for changes.
    for (const id of ['rahul', 'aditi', 'karan', 'meera']) {
      const r = await getRoom(app, tokens[id], roomId);
      const vote = await call(app, tokens[id], 'PUT', `/rooms/${roomId}/vote`, {
        proposalId,
        decision: 'approve',
        expectedRevision: r.revision,
      });
      expect(vote.status).toBe(200);
      expect(vote.data.status).toBe('voting');
    }
    const five = await getRoom(app, tokens.rahul, roomId);
    expect(five.approvalCount).toBe(5);
    expect(five.status).toBe('voting');
    expect(five.agreement).toBeUndefined();
    expect(five.myVote.decision).toBe('approve');

    // Rohan switches to approve -> 6 of 6 creates the immutable agreement snapshot in that write.
    const finalRoom = await getRoom(app, tokens.rohan, roomId);
    const finalVote = await call(app, tokens.rohan, 'PUT', `/rooms/${roomId}/vote`, {
      proposalId,
      decision: 'approve',
      expectedRevision: finalRoom.revision,
    });
    expect(finalVote.status).toBe(200);
    expect(finalVote.data).toMatchObject({ status: 'confirmed', approvalCount: 6, agreementCreated: true });

    const confirmed = await getRoom(app, tokens.rahul, roomId);
    expect(confirmed.status).toBe('confirmed');
    expect(confirmed.approvalCount).toBe(6);
    expect(confirmed.agreement.destinationId).toBe('mussoorie');
    expect(confirmed.agreement.destinationName).toBe('Mussoorie');
    expect(confirmed.agreement.startDate).toBe('2026-12-24');
    expect(confirmed.agreement.endDate).toBe('2026-12-28');
    expect(confirmed.agreement.shared.approvals).toBe(6);
    expect(confirmed.agreement.shared.meetingPoint).toBe('Dehradun railway station, main exit');
    expect(confirmed.agreement.shared.activities).toContain('Mountain walk to Gun Hill');
    expect(confirmed.agreement.shared.schedule).toHaveLength(5);
    expect(confirmed.agreement.acceptedRevision).toBe(finalVote.data.revision);
    expect(confirmed.history).toEqual([]);
    const confirmedText = JSON.stringify(confirmed);
    for (const forbidden of ['perPersonPaise', 'personal', '"plan"', 'budgetPaise', 'answers', '890000', '880000']) {
      expect(confirmedText).not.toContain(forbidden);
    }

    const stored = await store.getRoom(roomId);
    expect(stored?.agreement?.shared.schedule).toHaveLength(5);
    expect(stored?.agreement?.perPersonPaise.sneha).toBe(880_000);
    expect(stored?.agreement?.personal.sneha.travelLegs[0].from).toBe('Mumbai');

    // Agreement is immutable: further votes are rejected.
    const afterConfirm = await getRoom(app, tokens.rahul, roomId);
    const lateVote = await call(app, tokens.rahul, 'PUT', `/rooms/${roomId}/vote`, {
      proposalId,
      decision: 'changes_requested',
      expectedRevision: afterConfirm.revision,
    });
    expect(lateVote.status).toBe(409);
    expect(lateVote.data.error).toBe('already_confirmed');
  });

  test('a new proposal clears old approvals, keeps old agreement as history, and only the latest fully approved plan is current', async () => {
    const { app, store } = makeTestApp();
    const { roomId, tokens } = await setupSampleRoom(app);
    const first = await confirmBestComparePlan(app, tokens, roomId);
    expect(first.finalVote.data.agreementCreated).toBe(true);

    const confirmed = await getRoom(app, tokens.rahul, roomId);
    const oldAgreementId = confirmed.agreement.agreementId;

    // A fresh compare at the new revision produces new candidate IDs tied to that revision.
    const freshPreview = await previewCall(app, tokens.rahul, roomId, { expectedRevision: confirmed.revision, kind: 'compare' });
    expect(freshPreview.data.candidates[0].candidateId).not.toBe(first.candidateId);
    const rishikesh = freshPreview.data.candidates[1];

    // The old candidate ID is tied to the old revision and is unavailable.
    const oldCandidate = await call(app, tokens.rahul, 'POST', `/rooms/${roomId}/proposals`, {
      candidateId: first.candidateId,
      catalogueVersion: CATALOGUE_VERSION,
      expectedRevision: confirmed.revision,
    });
    expect(oldCandidate.status).toBe(409);
    expect(oldCandidate.data.error).toBe('candidate_unavailable');

    const second = await call(app, tokens.rahul, 'POST', `/rooms/${roomId}/proposals`, {
      candidateId: rishikesh.candidateId,
      catalogueVersion: CATALOGUE_VERSION,
      expectedRevision: confirmed.revision,
    });
    expect(second.status).toBe(201);
    const afterPropose = await getRoom(app, tokens.rahul, roomId);
    expect(afterPropose.status).toBe('voting');
    expect(afterPropose.proposal.terms.destinationId).toBe('rishikesh');
    expect(afterPropose.approvalCount).toBe(0);
    expect(afterPropose.myVote).toBeUndefined();
    expect(afterPropose.agreement).toBeUndefined();
    expect(afterPropose.history).toHaveLength(1);
    expect(afterPropose.history[0].agreementId).toBe(oldAgreementId);
    expect(afterPropose.history[0].destinationId).toBe('mussoorie');
    expect(JSON.stringify(afterPropose.history[0])).not.toContain('perPersonPaise');
    expect(JSON.stringify(afterPropose.history[0])).not.toContain('personal');
    const stored = await store.getRoom(roomId);
    expect(stored?.votes).toEqual({});

    // Old proposal and old approvals do not carry over.
    const staleProposalVote = await call(app, tokens.sneha, 'PUT', `/rooms/${roomId}/vote`, {
      proposalId: first.proposalId,
      decision: 'approve',
      expectedRevision: afterPropose.revision,
    });
    expect(staleProposalVote.status).toBe(409);
    expect(staleProposalVote.data.error).toBe('stale_proposal');

    const finalVote = await approveAll(app, tokens, roomId, second.data.proposalId);
    expect(finalVote.data).toMatchObject({ status: 'confirmed', approvalCount: 6, agreementCreated: true });
    const finalRoom = await getRoom(app, tokens.rahul, roomId);
    expect(finalRoom.agreement.destinationId).toBe('rishikesh');
    expect(finalRoom.agreement.shared.approvals).toBe(6);
    expect(finalRoom.agreement.agreementId).not.toBe(oldAgreementId);
    expect(finalRoom.history).toHaveLength(1);
    expect(finalRoom.history[0].agreementId).toBe(oldAgreementId);
    expect(finalRoom.history[0].destinationId).toBe('mussoorie');
  });
});

function ragahulIsPrivate(rahulRoom: any): boolean {
  return rahulRoom.myVote === undefined && !JSON.stringify(rahulRoom).includes('Please check the return time');
}
