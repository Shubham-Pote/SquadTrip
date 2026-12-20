import type { Room, UserProfile } from '../../../Shared/types';
import type { Account } from '../auth/accounts';

export type UpdateResult<T> =
  | { ok: true; revision: number; value: T }
  | { ok: false; reason: 'not_found' }
  | { ok: false; reason: 'revision_mismatch'; currentRevision: number };

/**
 * One storage interface for local and deployed runtimes.
 * Room updates and deletions succeed only when the stored revision matches
 * `expectedRevision`, bumps the revision, and stores the mutated draft atomically. A mutator that
 * throws leaves the stored room untouched.
 */
export interface Store {
  getRoom(roomId: string): Promise<Room | null>;
  createRoom(room: Room): Promise<boolean>; // false when a room with this ID already exists
  updateRoom<T>(roomId: string, expectedRevision: number, mutate: (draft: Room) => T): Promise<UpdateResult<T>>;
  deleteRoom(roomId: string, expectedRevision: number): Promise<UpdateResult<null>>;
  listRooms(): Promise<Room[]>;
  getProfile(userId: string): Promise<UserProfile | null>;
  updateProfile(userId: string, defaultName: string, mutate: (profile: UserProfile) => void): Promise<UserProfile>;
  getAccount(username: string): Promise<Account | null>;
  createAccount(account: Account): Promise<boolean>; // false when the username is already taken
}

export type StoreClock = () => Date;
