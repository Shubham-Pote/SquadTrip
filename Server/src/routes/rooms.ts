import type { Hono } from 'hono';
import { CreateRoomSchema } from '../../../Shared/schemas';
import type { PublicTrip, Room } from '../../../Shared/types';
import type { AppDeps, AppEnv } from '../context';
import { deriveRoomId } from '../lib/ids';
import { projectRoom, projectRoomSummary } from '../lib/projection';
import { AppError } from '../lib/errors';
import { nowIso, parseBody, requireMemberRoom, resolveMemberIdentities, resolveName, setRevision } from './helpers';

export function registerRoomRoutes(api: Hono<AppEnv>, deps: AppDeps): void {
  api.get('/destinations', (c) => c.json({
    destinations: deps.catalogue.packages.map(pkg => pkg.name),
  }));

  api.get('/rooms/public', async (c) => {
    c.set('operation', 'listPublicTrips');
    const rooms = await deps.store.listRooms();
    const trips: PublicTrip[] = rooms
      .filter((room) => room.visibility === 'public')
      .map(({ roomId, name, startDate, endDate, destination, size, members }) => ({
        roomId, name, startDate, endDate, destination, size, memberCount: members.length,
      }));
    c.header('Cache-Control', 'no-store');
    return c.json({ trips });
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
      existing.startDate === room.startDate &&
      existing.endDate === room.endDate &&
      existing.size === room.size &&
      (existing.visibility ?? 'private') === body.visibility &&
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
    const memberIdentities = await resolveMemberIdentities(deps.store, room.members);
    setRevision(c, room.revision);
    c.header('Cache-Control', 'no-store');
    return c.json(projectRoom(room, userId, { catalogue: deps.catalogue, memberIdentities, nowIso: nowIso(deps) }));
  });
}
