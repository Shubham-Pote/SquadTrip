import type { Room, RoomStatus } from '../../../Shared/types';

export function isRoomOpen(status: RoomStatus): boolean {
  return status === 'collecting' || status === 'ready';
}

export function acceptsPublicRequests(room: Room): boolean {
  return room.visibility === 'public' && room.members.includes(room.organiserId) && isRoomOpen(room.status) && room.members.length < room.size;
}

export function addRoomMember(room: Room, userId: string, name: string, at: string): void {
  room.members.push(userId);
  if (room.inviteReplies) room.inviteReplies = room.inviteReplies.filter(reply => reply.userId !== userId);
  if (room.joinRequests) room.joinRequests = room.joinRequests.filter(request => request.userId !== userId);
  if (room.members.length >= room.size && room.invite) room.invite.closed = true;
  room.status = statusFromReplies(room);
  room.events.push({ at, type: 'member_joined', actorId: userId, summary: `${name} joined the room` });
}

/** collecting while any active member lacks an answer, otherwise ready. */
export function statusFromReplies(room: Room): RoomStatus {
  const everyoneReplied = room.members.length > 0 && room.members.every((memberId) => Boolean(room.answers[memberId]));
  return everyoneReplied ? 'ready' : 'collecting';
}

/** Move the current accepted snapshot into history and clear the active slot. */
export function archiveAgreement(room: Room): boolean {
  if (!room.agreement) return false;
  room.history.push(room.agreement);
  room.agreement = undefined;
  return true;
}

/**
 * Remove one member in a single room mutation. Used by leave and organiser removal.
 * - removes the member and their private answers
 * - invalidates the active proposal and votes
 * - archives the accepted agreement to history and marks review when one existed
 * - shrinks `size` by one so the seat never reopens, and closes any invite
 */
export function applyMemberDeparture(args: {
  room: Room;
  targetId: string;
  actorId: string;
  actorName: string;
  targetName: string;
  eventType: 'member_left' | 'member_removed';
  at: string;
}): void {
  const { room, targetId, actorId, actorName, targetName, eventType, at } = args;
  room.members = room.members.filter((memberId) => memberId !== targetId);
  delete room.answers[targetId];
  archiveAgreement(room);
  room.proposal = undefined;
  room.votes = {};
  room.size = Math.max(room.members.length, room.size - 1);
  if (room.invite) room.invite.closed = true;
  room.status = room.history.length > 0 ? 'review' : statusFromReplies(room);
  const summary =
    eventType === 'member_left' ? `${actorName} left the trip` : `${actorName} removed ${targetName} from the trip`;
  room.events.push({ at, type: eventType, actorId, summary });
}
