import type { Context } from 'hono';
import type { z } from 'zod';
import type { DevUserView, Room } from '../../../Shared/types';
import { DEV_USERS } from '../../../Data/users';
import type { AppDeps, AppEnv } from '../context';
import { AppError } from '../lib/errors';
import type { Store } from '../store/Store';

export async function parseBody<T extends z.ZodTypeAny>(c: Context<AppEnv>, schema: T): Promise<z.infer<T>> {
  let raw: unknown;
  try {
    raw = await c.req.json();
  } catch {
    throw new AppError(400, 'validation_error', 'Send a valid JSON body.');
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((issue) => `${issue.path.join('.') || 'body'}: ${issue.message}`);
    throw new AppError(400, 'validation_error', 'Check the submitted fields.', { issues });
  }
  return parsed.data;
}

export async function getRoomOrThrow(store: Store, roomId: string): Promise<Room> {
  const room = await store.getRoom(roomId);
  if (!room) throw new AppError(404, 'room_not_found', 'Room not found.');
  return room;
}

/** Member-only room read. Strangers get 404 so they cannot learn a room exists by guessing IDs. */
export async function requireMemberRoom(store: Store, roomId: string, userId: string): Promise<Room> {
  const room = await store.getRoom(roomId);
  if (!room || !room.members.includes(userId)) {
    throw new AppError(404, 'room_not_found', 'Room not found.');
  }
  return room;
}

export function assertOrganiser(room: Room, userId: string): void {
  if (!room.members.includes(userId)) throw new AppError(404, 'room_not_found', 'Room not found.');
  if (room.organiserId !== userId) {
    throw new AppError(403, 'forbidden', 'Only the organiser can do that.');
  }
}

export async function resolveName(store: Store, userId: string): Promise<string> {
  const profile = await store.getProfile(userId);
  if (profile?.name) return profile.name;
  return DEV_USERS.find((user) => user.userId === userId)?.name ?? userId;
}

export async function resolveMemberIdentities(store: Store, memberIds: string[]): Promise<Record<string, DevUserView>> {
  const entries = await Promise.all(
    memberIds.map(async (userId) => {
      const profile = await store.getProfile(userId);
      return [userId, { userId, name: profile?.name ?? DEV_USERS.find(user => user.userId === userId)?.name ?? userId, avatarId: profile?.avatarId }] as const;
    }),
  );
  return Object.fromEntries(entries);
}

export function mapUpdateFailure(result: { reason: 'not_found' } | { reason: 'revision_mismatch'; currentRevision: number }): never {
  if (result.reason === 'not_found') throw new AppError(404, 'room_not_found', 'Room not found.');
  throw new AppError(409, 'stale_revision', 'This room changed. Refresh and try again.', {
    currentRevision: result.currentRevision,
  });
}

export async function updateOrThrow<T>(
  store: Store,
  roomId: string,
  expectedRevision: number,
  mutate: (draft: Room) => T,
): Promise<{ revision: number; value: T }> {
  const result = await store.updateRoom(roomId, expectedRevision, mutate);
  if (!result.ok) mapUpdateFailure(result);
  return { revision: result.revision, value: result.value };
}

/**
 * For writes that do not carry expectedRevision from the client (invite issue, join, leave,
 * removal): read, prepare, attempt one conditional write, and on a revision conflict reread and
 * decide again against fresh state.
 */
export async function updateRoomWithRetry<T>(
  store: Store,
  roomId: string,
  prepare: (room: Room) => (draft: Room) => T,
): Promise<{ revision: number; value: T }> {
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const room = await store.getRoom(roomId);
    if (!room) throw new AppError(404, 'room_not_found', 'Room not found.');
    const mutate = prepare(room);
    const result = await store.updateRoom(roomId, room.revision, mutate);
    if (result.ok) return { revision: result.revision, value: result.value };
    if (result.reason === 'not_found') throw new AppError(404, 'room_not_found', 'Room not found.');
    // revision_mismatch: reread and decide again
  }
  throw new AppError(409, 'stale_revision', 'The room changed too quickly. Refresh and try again.');
}

export function setRevision(c: Context<AppEnv>, revision: number): void {
  c.set('revision', revision);
}

export function nowIso(deps: AppDeps): string {
  return deps.now().toISOString();
}
