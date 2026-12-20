import type { Hono } from 'hono';
import { ProposeSchema } from '../../../Shared/schemas';
import { formatDateRange } from '../../../Shared/dates';
import { findCandidateById } from '../algorithms/planner';
import type { AppDeps, AppEnv } from '../context';
import { archiveAgreement } from '../domain/room';
import { AppError } from '../lib/errors';
import { newId } from '../lib/ids';
import { allReplied } from '../lib/projection';
import {
  assertOrganiser,
  nowIso,
  parseBody,
  requireMemberRoom,
  resolveName,
  setRevision,
  updateOrThrow,
} from './helpers';

export function registerProposalRoutes(api: Hono<AppEnv>, deps: AppDeps): void {
  api.post('/rooms/:id/proposals', async (c) => {
    c.set('operation', 'createProposal');
    const userId = c.get('userId');
    const roomId = c.req.param('id');
    const room = await requireMemberRoom(deps.store, roomId, userId);
    assertOrganiser(room, userId);
    const body = await parseBody(c, ProposeSchema);
    if (body.expectedRevision !== room.revision) {
      throw new AppError(409, 'stale_revision', 'This room changed. Refresh and choose the trip again.', {
        currentRevision: room.revision,
      });
    }
    if (body.catalogueVersion !== deps.catalogue.version || room.catalogueVersion !== deps.catalogue.version) {
      throw new AppError(409, 'catalogue_mismatch', 'Trip prices changed. Refresh and choose again.');
    }
    if (!allReplied(room)) {
      throw new AppError(409, 'replies_incomplete', 'Waiting for everyone to reply before a trip can be proposed.');
    }
    if (room.status === 'ready' && room.members.length < room.size) {
      throw new AppError(409, 'open_seats', 'Confirm your squad or fill the remaining seats before proposing a plan.');
    }

    // Recalculate the chosen candidate on the server; never trust client-sent terms.
    const candidate = findCandidateById(body.candidateId, {
      members: room.members,
      startDate: room.startDate,
      endDate: room.endDate,
      revision: room.revision,
      answers: room.answers,
      catalogue: deps.catalogue,
    });
    if (!candidate) {
      throw new AppError(409, 'candidate_unavailable', 'That trip option is no longer available. Refresh and choose again.');
    }

    const actorName = await resolveName(deps.store, userId);
    const at = nowIso(deps);
    const proposalId = newId('prop');

    const result = await updateOrThrow(deps.store, roomId, body.expectedRevision, (draft) => {
      assertOrganiser(draft, userId);
      // A new proposal replaces any accepted snapshot; the old schedule becomes history.
      archiveAgreement(draft);
      draft.proposal = {
        proposalId,
        candidateId: candidate.candidateId,
        catalogueVersion: deps.catalogue.version,
        roomRevision: draft.revision,
        terms: {
          destinationId: candidate.destinationId,
          startDate: candidate.startDate,
          endDate: candidate.endDate,
          activities: [...candidate.activityNames],
        },
        plan: candidate.choice,
      };
      draft.votes = {};
      draft.status = 'voting';
      draft.events.push({
        at,
        type: 'proposal_created',
        actorId: userId,
        summary: `${actorName} proposed ${candidate.destinationName} (${formatDateRange(candidate.startDate, candidate.endDate)})`,
      });
      return { status: draft.status };
    });

    setRevision(c, result.revision);
    return c.json({ proposalId, revision: result.revision, approvalCount: 0 }, 201);
  });
}
