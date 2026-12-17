import type { Room, UserProfile } from '../../../Shared/types';
import type { Store, StoreClock, UpdateResult } from './Store';

export class MemoryStore implements Store {
  private rooms = new Map<string, Room>();
  private profiles = new Map<string, UserProfile>();

  constructor(private readonly now: StoreClock = () => new Date()) {}

  async getRoom(roomId: string): Promise<Room | null> {
    const room = this.rooms.get(roomId);
    return room ? structuredClone(room) : null;
  }

  async createRoom(room: Room): Promise<boolean> {
    if (this.rooms.has(room.roomId)) return false;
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

  async getProfile(userId: string): Promise<UserProfile | null> {
    const profile = this.profiles.get(userId);
    return profile ? { ...profile } : null;
  }

  async saveProfile(profile: UserProfile): Promise<void> {
    this.profiles.set(profile.userId, { ...profile });
  }
}
