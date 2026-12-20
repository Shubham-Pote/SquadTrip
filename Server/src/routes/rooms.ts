import type { Hono } from 'hono';
import { CreateRoomSchema, RoomRevisionSchema, JoinRequestDecisionSchema, JoinRequestSchema } from '../../../Shared/schemas';
import type { PublicTrip, Room } from '../../../Shared/types';
import type { AppDeps, AppEnv } from '../context';
import { deriveRoomId } from '../lib/ids';
import { projectPublicTrip, projectRoom, projectRoomSummary } from '../lib/projection';
import { AppError } from '../lib/errors';
import { assertOrganiser, getRoomOrThrow, mapUpdateFailure, nowIso, parseBody, requireMemberRoom, resolveMemberIdentities, resolveName, setRevision, updateOrThrow, updateRoomWithRetry } from './helpers';
import { acceptsPublicRequests, addRoomMember, isRoomOpen } from '../domain/room';

export function registerRoomRoutes(api: Hono<AppEnv>, deps: AppDeps): void {
  api.get('/destinations', (c) => c.json({
    destinations: deps.catalogue.packages.map(pkg => pkg.name),
  }));

  api.get('/rooms/public', async (c) => {
    c.set('operation', 'listPublicTrips');
    const rooms = (await deps.store.listRooms()).filter(room => room.visibility === 'public');
    if (c.req.query('details') === 'true') {
      const hosts = await resolveMemberIdentities(deps.store, [...new Set(rooms.map(room => room.organiserId))]);
      return c.json({ trips: rooms.map(room => projectPublicTrip(room, c.get('userId'), hosts[room.organiserId])) });
    }
    const trips: PublicTrip[] = rooms.map(({ roomId, name, startDate, endDate, destination, destinationPlaceId, terrain, size, members }) => ({
      roomId, name, startDate, endDate, destination, destinationPlaceId, terrain, size, memberCount: members.length,
    }));
    c.header('Cache-Control', 'no-store');
    return c.json({ trips });
  });
  api.get('/rooms/public/:id', async (c) => {
    const room = await getRoomOrThrow(deps.store, c.req.param('id'));
    if (room.visibility !== 'public') throw new AppError(404, 'room_not_found', 'Room not found.');
    const hosts = await resolveMemberIdentities(deps.store, [room.organiserId]);
    return c.json(projectPublicTrip(room, c.get('userId'), hosts[room.organiserId]));
  });

  api.post('/rooms/:id/join-requests', async (c) => {
    const userId = c.get('userId');
    const roomId = c.req.param('id');
    const room = await getRoomOrThrow(deps.store, roomId);
    if (room.visibility !== 'public') throw new AppError(404, 'room_not_found', 'Room not found.');
    if (room.members.includes(userId)) return c.json({ status: 'member' });
    const prior = room.joinRequests?.find(request => request.userId === userId);
    if (prior) return c.json({ status: prior.status });
    const { application } = await parseBody(c, JoinRequestSchema);

    const { revision, value } = await updateRoomWithRetry(deps.store, roomId, current => {
      if (current.visibility !== 'public') throw new AppError(404, 'room_not_found', 'Room not found.');
      if (current.members.includes(userId)) return () => 'member';
      const existing = current.joinRequests?.find(request => request.userId === userId);
      if (existing) return () => existing.status;
      if (!acceptsPublicRequests(current)) throw new AppError(409, 'room_not_open', 'This trip is no longer accepting join requests.');
      return draft => {
        (draft.joinRequests ??= []).push({ userId, status: 'pending', requestedAt: nowIso(deps), application });
        return 'pending';
      };
    });
    setRevision(c, revision);
    return c.json({ status: value });
  });

  api.post('/rooms/:id/join-requests/:userId', async (c) => {
    const roomId = c.req.param('id');
    const callerId = c.get('userId');
    const applicantId = c.req.param('userId');
    assertOrganiser(await requireMemberRoom(deps.store, roomId, callerId), callerId);
    const { decision } = await parseBody(c, JoinRequestDecisionSchema);
    const applicantName = await resolveName(deps.store, applicantId);
    const { revision } = await updateRoomWithRetry(deps.store, roomId, current => {
      assertOrganiser(current, callerId);
      if (current.visibility !== 'public') throw new AppError(404, 'room_not_found', 'Room not found.');
      if (!current.joinRequests?.some(request => request.userId === applicantId && request.status === 'pending')) {
        throw new AppError(404, 'request_not_found', 'This join request is no longer pending.');
      }
      if (decision === 'approve' && !acceptsPublicRequests(current)) throw new AppError(409, 'room_not_open', 'This trip is no longer accepting new members.');
      return draft => {
        if (decision === 'approve') addRoomMember(draft, applicantId, applicantName, nowIso(deps));
        else draft.joinRequests!.find(request => request.userId === applicantId)!.status = 'declined';
      };
    });
    setRevision(c, revision);
    return c.json({ decision, revision });
  });
  api.get('/rooms', async (c) => {
    c.set('operation', 'listRooms');
    const userId = c.get('userId');
    const rooms = await deps.store.listRooms();
    const summaries = rooms
      .filter((room) => room.members.includes(userId))
      .map((room) => projectRoomSummary(room, userId))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    c.header('Cache-Control', 'no-store');
    return c.json({ rooms: summaries });
  });

  api.post('/rooms', async (c) => {
    c.set('operation', 'createRoom');
    const userId = c.get('userId');
    const body = await parseBody(c, CreateRoomSchema);
    const destination = body.destination?.trim() ? body.destination.trim() : undefined;
    const roomId = deriveRoomId(userId, body.creationRequestId);
    const at = nowIso(deps);
    const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Kolkata' }).format(new Date(at));
    if (body.startDate < today && !(await deps.store.getRoom(roomId))) {
      throw new AppError(400, 'validation_error', 'Check the submitted fields.', {
        issues: ['startDate: Choose today or a future start date.'],
      });
    }
    const organiserName = await resolveName(deps.store, userId);
    const room: Room = {
      roomId,
      name: body.name,
      organiserId: userId,
      startDate: body.startDate,
      endDate: body.endDate,
      size: body.size,
      destination,
      destinationPlaceId: body.destinationPlaceId,
      terrain: body.terrain,
      description: body.description,
      visibility: body.visibility,
      members: [userId],
      answers: {},
      revision: 1,
      status: 'collecting',
      votes: {},
      history: [],
      events: [{ at, type: 'room_created', actorId: userId, summary: `${organiserName} created the trip` }],
      catalogueVersion: deps.catalogue.version,
      createdAt: at,
      updatedAt: at,
    };
    const created = await deps.store.createRoom(room);
    if (created) {
      setRevision(c, room.revision);
      return c.json({ roomId, revision: room.revision }, 201);
    }
    const existing = await deps.store.getRoom(roomId);
    if (!existing) throw new AppError(409, 'creation_conflict', 'Could not create the room. Try again.');
    const sameRequest =
      existing.organiserId === userId &&
      existing.name === room.name &&
      existing.description === room.description &&
      existing.startDate === room.startDate &&
      existing.endDate === room.endDate &&
      existing.size === room.size &&
      (existing.visibility ?? 'private') === body.visibility &&
      existing.destinationPlaceId === body.destinationPlaceId &&
      existing.terrain === body.terrain &&
      (existing.destination ?? undefined) === destination;
    if (!sameRequest) {
      throw new AppError(409, 'creation_conflict', 'That creation request was already used for a different trip.');
    }
    setRevision(c, existing.revision);
    return c.json({ roomId: existing.roomId, revision: existing.revision });
  });

  api.get('/rooms/:id', async (c) => {
    c.set('operation', 'getRoom');
    const userId = c.get('userId');
    const roomId = c.req.param('id');
    const room = await requireMemberRoom(deps.store, roomId, userId);
    const applicants = room.organiserId === userId ? (room.joinRequests ?? []).filter(request => request.status === 'pending').map(request => request.userId) : [];
    const respondents = room.organiserId === userId ? (room.inviteReplies ?? []).map(reply => reply.userId) : [];
    const memberIdentities = await resolveMemberIdentities(deps.store, [...new Set([...room.members, ...applicants, ...respondents])]);
    setRevision(c, room.revision);
    c.header('Cache-Control', 'no-store');
    return c.json(projectRoom(room, userId, { catalogue: deps.catalogue, memberIdentities, nowIso: nowIso(deps) }));
  });

  api.post('/rooms/:id/close-seats', async (c) => {
    const roomId = c.req.param('id');
    const userId = c.get('userId');
    assertOrganiser(await requireMemberRoom(deps.store, roomId, userId), userId);
    const { expectedRevision } = await parseBody(c, RoomRevisionSchema);
    const { revision } = await updateOrThrow(deps.store, roomId, expectedRevision, draft => {
      if (!isRoomOpen(draft.status) || draft.members.length < 2 || draft.members.length >= draft.size) {
        throw new AppError(409, 'room_not_open', 'You need at least two travellers and an open seat to close invitations.');
      }
      draft.size = draft.members.length;
      if (draft.invite) draft.invite.closed = true;
      for (const request of draft.joinRequests ?? []) request.status = 'declined';
      draft.events.push({ at: nowIso(deps), type: 'seats_closed', actorId: userId, summary: `Squad confirmed with ${draft.size} travellers` });
    });
    setRevision(c, revision);
    return c.json({ revision });
  });

  api.delete('/rooms/:id', async (c) => {
    const userId = c.get('userId');
    const roomId = c.req.param('id');
    const room = await requireMemberRoom(deps.store, roomId, userId);
    assertOrganiser(room, userId);
    const { expectedRevision } = await parseBody(c, RoomRevisionSchema);
    const result = await deps.store.deleteRoom(roomId, expectedRevision);
    if (!result.ok) mapUpdateFailure(result);
    return c.json({ deleted: true });
  });
}
