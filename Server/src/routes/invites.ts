import type { Hono } from 'hono';
import { InvitePreviewSchema, InviteReplySchema, InviteSecretSchema } from '../../../Shared/schemas';
import type { InviteDetails } from '../../../Shared/types';
import type { Room } from '../../../Shared/types';
import type { AppDeps, AppEnv } from '../context';
import { addRoomMember, isRoomOpen } from '../domain/room';
import { AppError } from '../lib/errors';
import { hashInviteSecret, newInviteSecret } from '../lib/ids';
import { assertOrganiser, parseBody, resolveName, setRevision, updateRoomWithRetry } from './helpers';

function checkInvite(room: Room, secret: string, nowMs: number): void {
  const invite = room.invite;
  if (!invite || invite.hash !== hashInviteSecret(secret)) {
    throw new AppError(403, 'invite_invalid', 'This invite link is not valid.');
  }
  if (Date.parse(invite.expiresAt) <= nowMs) {
    throw new AppError(403, 'invite_expired', 'This invite link has expired. Ask the organiser for a new one.');
  }
  if (room.members.length >= room.size) {
    throw new AppError(409, 'room_full', 'This room is full.');
  }
  if (invite.closed) {
    throw new AppError(403, 'invite_closed', 'This invitation has been closed.');
  }
  if (!isRoomOpen(room.status)) {
    throw new AppError(409, 'room_not_open', 'This trip is no longer accepting new members.');
  }
}

export function registerInviteRoutes(api: Hono<AppEnv>, deps: AppDeps): void {
  api.post('/rooms/:id/invites', async (c) => {
    c.set('operation', 'createInvite');
    const roomId = c.req.param('id');
    const userId = c.get('userId');
    const actorName = await resolveName(deps.store, userId);
    const secret = newInviteSecret();
    const hash = hashInviteSecret(secret);
    const nowMs = deps.now().getTime();
    const expiresAt = new Date(nowMs + deps.inviteTtlMs).toISOString();
    const at = new Date(nowMs).toISOString();

    const { revision } = await updateRoomWithRetry(deps.store, roomId, (room) => {
      assertOrganiser(room, userId);
      if (room.members.length >= room.size) {
        throw new AppError(409, 'room_full', 'The room is full.');
      }
      if (!isRoomOpen(room.status)) {
        throw new AppError(409, 'room_not_open', 'This trip is no longer collecting members.');
      }
      return (draft) => {
        draft.invite = { hash, expiresAt, closed: false };
        draft.events.push({ at, type: 'invite_created', actorId: userId, summary: `${actorName} shared a new invitation link` });
      };
    });
    setRevision(c, revision);
    c.header('Cache-Control', 'no-store');
    return c.json({ secret, expiresAt }, 201);
  });

  api.post('/rooms/:id/invite-preview', async (c) => {
    c.set('operation', 'invitePreview');
    const roomId = c.req.param('id');
    const userId = c.get('userId');
    const body = await parseBody(c, InvitePreviewSchema);
    const room = await deps.store.getRoom(roomId);
    if (!room) throw new AppError(403, 'invite_invalid', 'This invite link is not valid.');
    c.header('Cache-Control', 'no-store');
    const alreadyMember = room.members.includes(userId);
    if (!alreadyMember) checkInvite(room, body.secret, deps.now().getTime());
    setRevision(c, room.revision);
    if (!body.details) return c.json({ name: room.name });
    const { name, destination, startDate, endDate, size } = room;
    return c.json({
      name, destination, startDate, endDate, size, alreadyMember,
      destinationPlaceId: room.destinationPlaceId,
      terrain: room.terrain,
      description: room.description,
      response: room.inviteReplies?.find(reply => reply.userId === userId)?.response,
      host: await resolveName(deps.store, room.organiserId), memberCount: room.members.length,
    } satisfies InviteDetails);
  });

  api.post('/rooms/:id/rsvp', async (c) => {
    const roomId = c.req.param('id');
    const userId = c.get('userId');
    const { secret, response } = await parseBody(c, InviteReplySchema);
    const { revision } = await updateRoomWithRetry(deps.store, roomId, room => {
      checkInvite(room, secret, deps.now().getTime());
      if (room.members.includes(userId)) throw new AppError(409, 'already_joined', 'You are already in this squad.');
      return draft => {
        const replies = (draft.inviteReplies ??= []);
        const prior = replies.find(reply => reply.userId === userId);
        if (prior) prior.response = response;
        else replies.push({ userId, response });
      };
    });
    setRevision(c, revision);
    return c.json({ response, revision });
  });

  api.post('/rooms/:id/join', async (c) => {
    c.set('operation', 'joinRoom');
    const roomId = c.req.param('id');
    const userId = c.get('userId');
    const body = await parseBody(c, InviteSecretSchema);
    const actorName = await resolveName(deps.store, userId);

    for (let attempt = 0; attempt < 6; attempt += 1) {
      const room = await deps.store.getRoom(roomId);
      if (!room) throw new AppError(403, 'invite_invalid', 'This invite link is not valid.');
      if (room.members.includes(userId)) {
        setRevision(c, room.revision);
        return c.json({ roomId: room.roomId, revision: room.revision, joined: false });
      }
      const nowMs = deps.now().getTime();
      const at = new Date(nowMs).toISOString();
      checkInvite(room, body.secret, nowMs);

      const result = await deps.store.updateRoom(roomId, room.revision, (draft) => {
        checkInvite(draft, body.secret, nowMs);
        if (draft.members.includes(userId)) return;
        addRoomMember(draft, userId, actorName, at);
      });
      if (result.ok) {
        setRevision(c, result.revision);
        return c.json({ roomId, revision: result.revision, joined: true });
      }
      if (result.reason === 'not_found') throw new AppError(403, 'invite_invalid', 'This invite link is not valid.');
      // revision_mismatch: reread and decide again (e.g. last-seat race)
    }
    throw new AppError(409, 'stale_revision', 'The room changed too quickly. Refresh and try again.');
  });
}
