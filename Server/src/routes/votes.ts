import type { Hono } from 'hono';
import { VoteSchema } from '../../../Shared/schemas';
import { formatDateRange } from '../../../Shared/dates';
import type { Vote } from '../../../Shared/types';
import { rebuildCandidate } from '../algorithms/planner';
import type { AppDeps, AppEnv } from '../context';
import { archiveAgreement } from '../domain/room';
import { AppError } from '../lib/errors';
import { newId } from '../lib/ids';
import { agreementFromCandidate, approvalCount } from '../lib/projection';
import {
  nowIso,
  parseBody,
  requireMemberRoom,
  resolveName,
  setRevision,
  updateOrThrow,
} from './helpers';

export function registerVoteRoutes(api: Hono<AppEnv>, deps: AppDeps): void {
  api.put('/rooms/:id/vote', async (c) => {
    c.set('operation', 'castVote');
    const userId = c.get('userId');
    const roomId = c.req.param('id');
    const room = await requireMemberRoom(deps.store, roomId, userId);
    const body = await parseBody(c, VoteSchema);

    if (!room.proposal || room.proposal.proposalId !== body.proposalId) {
      throw new AppError(409, 'stale_proposal', 'This proposal is no longer active. Refresh to review the latest plan.');
    }
    if (room.status === 'confirmed') {
      throw new AppError(409, 'already_confirmed', 'This trip is already agreed. Refresh to see the itinerary.');
    }
    if (body.expectedRevision !== room.revision) {
      throw new AppError(409, 'stale_revision', 'The room changed. Refresh and review the latest terms.', {
        currentRevision: room.revision,
      });
    }

    // Repeating the same decision is an idempotent no-op: it never double-counts or spams history.
    const existingVote = room.votes[userId];
    if (
      existingVote &&
      existingVote.proposalId === body.proposalId &&
      existingVote.decision === body.decision &&
      (existingVote.comment ?? undefined) === (body.comment || undefined)
    ) {
      setRevision(c, room.revision);
      return c.json({
        proposalId: body.proposalId,
        revision: room.revision,
        status: room.status,
        approvalCount: approvalCount(room),
        agreementCreated: false,
      });
    }

    const actorName = await resolveName(deps.store, userId);
    const at = nowIso(deps);
    const proposalId = body.proposalId;

    const result = await updateOrThrow(deps.store, roomId, body.expectedRevision, (draft) => {
      if (!draft.members.includes(userId)) throw new AppError(404, 'room_not_found', 'Room not found.');
      const proposal = draft.proposal;
      if (!proposal || proposal.proposalId !== proposalId) {
        throw new AppError(409, 'stale_proposal', 'This proposal is no longer active. Refresh to review the latest plan.');
      }
      if (draft.status === 'confirmed') {
        throw new AppError(409, 'already_confirmed', 'This trip is already agreed. Refresh to see the itinerary.');
      }
      const fresh = rebuildCandidate(proposal.plan, {
        members: draft.members,
        answers: draft.answers,
        catalogue: deps.catalogue,
        revision: draft.revision,
        requireBudget: true,
      });
      if (!fresh) {
        throw new AppError(409, 'proposal_infeasible', 'This proposal no longer fits the group. Refresh and pick a new option.');
      }

      const vote: Vote = {
        proposalId,
        decision: body.decision,
        ...(body.comment ? { comment: body.comment } : {}),
        updatedAt: at,
      };
      draft.votes[userId] = vote;
      draft.events.push({
        at,
        type: body.decision === 'approve' ? 'vote_approved' : 'vote_changes_requested',
        actorId: userId,
        summary:
          body.decision === 'approve' ? `${actorName} approved ${fresh.destinationName}` : `${actorName} requested changes`,
      });

      const allApproved = draft.members.every(
        (memberId) => draft.votes[memberId]?.proposalId === proposalId && draft.votes[memberId]?.decision === 'approve',
      );
      let agreementCreated = false;
      if (allApproved) {
        archiveAgreement(draft);
        draft.agreement = agreementFromCandidate({
          agreementId: newId('agr'),
          proposalId,
          candidate: fresh,
          candidateId: proposal.candidateId,
          catalogue: deps.catalogue,
          approverCount: draft.members.length,
          acceptedAt: at,
          acceptedRevision: draft.revision,
        });
        draft.status = 'confirmed';
        agreementCreated = true;
        draft.events.push({
          at,
          type: 'agreement_accepted',
          actorId: userId,
          summary: `${draft.members.length} of ${draft.members.length} approved — ${fresh.destinationName} (${formatDateRange(fresh.startDate, fresh.endDate)}) is confirmed`,
        });
      }
      const approvals = draft.members.filter(
        (memberId) => draft.votes[memberId]?.proposalId === proposalId && draft.votes[memberId]?.decision === 'approve',
      ).length;
      return { status: draft.status, approvalCount: approvals, agreementCreated };
    });

    setRevision(c, result.revision);
    return c.json({
      proposalId,
      revision: result.revision,
      status: result.value.status,
      approvalCount: result.value.approvalCount,
      agreementCreated: result.value.agreementCreated,
    });
  });
}
