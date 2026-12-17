import type { Hono } from 'hono';
import type { AppDeps, AppEnv } from '../context';
import { applyMemberDeparture } from '../domain/room';
import { AppError } from '../lib/errors';
import { nowIso, resolveName, setRevision, updateRoomWithRetry } from './helpers';

export function registerLeaveRoutes(api: Hono<AppEnv>, deps: AppDeps): void {
  api.post('/rooms/:id/leave', async (c) => {
    c.set('operation', 'leaveRoom');
    const userId = c.get('userId');
    const roomId = c.req.param('id');
    const actorName = await resolveName(deps.store, userId);

    const { revision } = await updateRoomWithRetry(deps.store, roomId, (room) => {
      if (!room.members.includes(userId)) throw new AppError(404, 'room_not_found', 'Room not found.');
      if (userId === room.organiserId && (room.agreement || room.status === 'voting' || room.status === 'review' || room.status === 'confirmed')) {
        throw new AppError(409, 'organiser_cannot_leave', 'The organiser cannot leave while a trip is being voted on or agreed.');
      }
      const at = nowIso(deps);
      return (draft) => {
        applyMemberDeparture({
          room: draft,
          targetId: userId,
          actorId: userId,
          actorName,
          targetName: actorName,
          eventType: 'member_left',
          at,
        });
      };
    });

    setRevision(c, revision);
    return c.json({ left: true, revision });
  });

  api.post('/rooms/:id/members/:userId/remove', async (c) => {
    c.set('operation', 'removeMember');
    const callerId = c.get('userId');
    const roomId = c.req.param('id');
    const targetId = c.req.param('userId');
    const callerName = await resolveName(deps.store, callerId);
    const targetName = await resolveName(deps.store, targetId);

    const { revision } = await updateRoomWithRetry(deps.store, roomId, (room) => {
      if (!room.members.includes(callerId)) throw new AppError(404, 'room_not_found', 'Room not found.');
      if (room.organiserId !== callerId) throw new AppError(403, 'forbidden', 'Only the organiser can remove members.');
      if (targetId === callerId) throw new AppError(400, 'cannot_remove_self', 'The organiser cannot remove themselves.');
      if (!room.members.includes(targetId)) throw new AppError(404, 'member_not_found', 'Member not found.');
      const at = nowIso(deps);
      return (draft) => {
        applyMemberDeparture({
          room: draft,
          targetId,
          actorId: callerId,
          actorName: callerName,
          targetName,
          eventType: 'member_removed',
          at,
        });
      };
    });

    setRevision(c, revision);
    return c.json({ removed: true, revision });
  });
}
