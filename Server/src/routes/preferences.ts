import type { Hono } from 'hono';
import { SavePreferenceSchema } from '../../../Shared/schemas';
import { catalogueOrigin } from '../../../Shared/locations';
import type { Preference } from '../../../Shared/types';
import { rebuildCandidate } from '../algorithms/planner';
import type { AppDeps, AppEnv } from '../context';
import { archiveAgreement, statusFromReplies } from '../domain/room';
import { AppError } from '../lib/errors';
import { projectRoomMe } from '../lib/projection';
import {
  nowIso,
  parseBody,
  requireMemberRoom,
  resolveName,
  setRevision,
  updateOrThrow,
} from './helpers';

export function registerPreferenceRoutes(api: Hono<AppEnv>, deps: AppDeps): void {
  api.get('/rooms/:id/me', async (c) => {
    c.set('operation', 'getRoomMe');
    const userId = c.get('userId');
    const roomId = c.req.param('id');
    const room = await requireMemberRoom(deps.store, roomId, userId);

    let proposalQuote = null;
    if (room.proposal) {
      const candidate = rebuildCandidate(room.proposal.plan, {
        members: room.members,
        answers: room.answers,
        catalogue: deps.catalogue,
        revision: room.revision,
        requireBudget: false,
      });
      proposalQuote = candidate?.quotes[userId] ?? null;
    }
    const view = projectRoomMe({ room, callerId: userId, catalogue: deps.catalogue, proposalQuote });
    setRevision(c, room.revision);
    c.header('Cache-Control', 'no-store');
    return c.json(view);
  });

  api.put('/rooms/:id/me', async (c) => {
    c.set('operation', 'saveRoomMe');
    const userId = c.get('userId');
    const roomId = c.req.param('id');
    const room = await requireMemberRoom(deps.store, roomId, userId);
    const body = await parseBody(c, SavePreferenceSchema);
    if (body.expectedRevision !== room.revision) {
      throw new AppError(409, 'stale_revision', 'This room changed. Refresh and try again.', {
        currentRevision: room.revision,
      });
    }

    const issues: string[] = [];
    for (const interest of body.interests) {
      if (!deps.catalogue.interests.includes(interest)) issues.push(`interests: Unsupported interest "${interest}"`);
    }
    for (const need of body.firmNeeds) {
      if (!deps.catalogue.firmNeedIds.includes(need)) issues.push(`firmNeeds: Unsupported firm need "${need}"`);
    }
    if (body.earliestDeparture < room.startDate || body.latestReturn > room.endDate) {
      issues.push('latestReturn: Dates must fall inside the trip window');
    }
    if (issues.length > 0) {
      throw new AppError(400, 'validation_error', 'Check the submitted fields.', { issues });
    }

    const preference: Preference = {
      origin: body.origin,
      earliestDeparture: body.earliestDeparture,
      latestReturn: body.latestReturn,
      budgetPaise: body.budgetPaise,
      interests: [...body.interests].sort(),
      firmNeeds: [...body.firmNeeds].sort(),
    };
    const actorName = await resolveName(deps.store, userId);
    const at = nowIso(deps);

    const result = await updateOrThrow(deps.store, roomId, body.expectedRevision, (draft) => {
      if (!draft.members.includes(userId)) throw new AppError(404, 'room_not_found', 'Room not found.');
      const previous = draft.answers[userId];
      const travelStyle = body.travelStyle ?? previous?.travelStyle;
      const flexibleAspects = body.flexibleAspects ?? previous?.flexibleAspects;
      if (travelStyle) preference.travelStyle = travelStyle;
      if (flexibleAspects) preference.flexibleAspects = [...flexibleAspects].sort();
      const { sharePersona, originPlaceId, ...previousAnswers } = previous ?? {};
      // Older clients omit IDs. Explicit null switches back to a manually entered city.
      const nextId = body.originPlaceId === undefined && previous?.origin === body.origin ? originPlaceId : body.originPlaceId;
      const changed = !previous || JSON.stringify(previousAnswers) !== JSON.stringify(preference) ||
        catalogueOrigin(previous.origin, originPlaceId) !== catalogueOrigin(body.origin, nextId);
      if (nextId) preference.originPlaceId = nextId;
      if (body.sharePersona ?? sharePersona) preference.sharePersona = true;
      draft.answers[userId] = preference;

      const hadActivePlan = Boolean(draft.proposal) || Boolean(draft.agreement);
      if (changed && hadActivePlan) {
        // Budget/date change during voting or after agreement: invalidate active votes in the same write.
        archiveAgreement(draft);
        draft.proposal = undefined;
        draft.votes = {};
        draft.status = draft.history.length > 0 ? 'review' : statusFromReplies(draft);
        draft.events.push({ at, type: 'review_started', actorId: userId, summary: 'Trip marked for review after a preference update' });
      } else if (draft.status === 'collecting' || draft.status === 'ready') {
        draft.status = statusFromReplies(draft);
      }
      draft.events.push({ at, type: 'preferences_updated', actorId: userId, summary: `${actorName} updated their preferences` });
      return { status: draft.status };
    });

    setRevision(c, result.revision);
    return c.json({ revision: result.revision, status: result.value.status });
  });
}
