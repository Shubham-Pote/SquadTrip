import type { Room, UserProfile } from '../../../Shared/types';
import type { Account } from '../auth/accounts';
import type { Store, StoreClock, UpdateResult } from './Store';

export class MemoryStore implements Store {
  private rooms = new Map<string, Room>();
  private deletedRoomIds = new Set<string>();
  private profiles = new Map<string, UserProfile>();
  private accounts = new Map<string, Account>();

  constructor(private readonly now: StoreClock = () => new Date()) {}

  async getRoom(roomId: string): Promise<Room | null> {
    const room = this.rooms.get(roomId);
    return room ? structuredClone(room) : null;
  }

  async createRoom(room: Room): Promise<boolean> {
    if (this.rooms.has(room.roomId) || this.deletedRoomIds.has(room.roomId)) return false;
    this.rooms.set(room.roomId, structuredClone(room));
    return true;
  }

  async updateRoom<T>(roomId: string, expectedRevision: number, mutate: (draft: Room) => T): Promise<UpdateResult<T>> {
    // No awaits before the final store: check, mutate and commit run as one synchronous step.
    const stored = this.rooms.get(roomId);
    if (!stored) return { ok: false, reason: 'not_found' };
    if (stored.revision !== expectedRevision) {
      return { ok: false, reason: 'revision_mismatch', currentRevision: stored.revision };
    }
    const draft = structuredClone(stored);
    draft.revision = expectedRevision + 1;
    draft.updatedAt = this.now().toISOString();
    const value = mutate(draft);
    this.rooms.set(roomId, draft);
    return { ok: true, revision: draft.revision, value };
  }

  async listRooms(): Promise<Room[]> {
    return [...this.rooms.values()].map((room) => structuredClone(room));
  }

  async deleteRoom(roomId: string, expectedRevision: number): Promise<UpdateResult<null>> {
    const stored = this.rooms.get(roomId);
    if (!stored) return { ok: false, reason: 'not_found' };
    if (stored.revision !== expectedRevision) return { ok: false, reason: 'revision_mismatch', currentRevision: stored.revision };
    this.rooms.delete(roomId);
    this.deletedRoomIds.add(roomId);
    return { ok: true, revision: expectedRevision + 1, value: null };
  }

  async getProfile(userId: string): Promise<UserProfile | null> {
    const profile = this.profiles.get(userId);
    return profile ? structuredClone(profile) : null;
  }

  async updateProfile(userId: string, defaultName: string, mutate: (profile: UserProfile) => void): Promise<UserProfile> {
    const profile = structuredClone(this.profiles.get(userId) ?? { userId, name: defaultName });
    mutate(profile);
    this.profiles.set(userId, profile);
    return structuredClone(profile);
  }

  async getAccount(username: string): Promise<Account | null> {
    const account = this.accounts.get(username);
    return account ? structuredClone(account) : null;
  }

  async createAccount(account: Account): Promise<boolean> {
    if (this.accounts.has(account.username)) return false;
    this.accounts.set(account.username, structuredClone(account));
    return true;
  }
}
