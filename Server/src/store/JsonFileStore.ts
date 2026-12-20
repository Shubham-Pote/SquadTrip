import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import type { Room, UserProfile } from '../../../Shared/types';
import type { Account } from '../auth/accounts';
import type { Store, StoreClock, UpdateResult } from './Store';

type Dump = { rooms: Record<string, Room>; profiles: Record<string, UserProfile>; accounts?: Record<string, Account>; deletedRoomIds?: string[] };

/**
 * Local JSON-file store with the same atomic revision check as MemoryStore/DynamoDB.
 * Writes are serialized through one in-process queue and persisted via temp file + rename.
 */
export class JsonFileStore implements Store {
  private queue: Promise<unknown> = Promise.resolve();

  constructor(
    private readonly filePath: string,
    private readonly now: StoreClock = () => new Date(),
  ) {
    mkdirSync(dirname(this.filePath), { recursive: true });
  }

  private readDb(): Dump {
    if (!existsSync(this.filePath)) return { rooms: {}, profiles: {} };
    const parsed = JSON.parse(readFileSync(this.filePath, 'utf8')) as Partial<Dump>;
    return { rooms: parsed.rooms ?? {}, profiles: parsed.profiles ?? {}, accounts: parsed.accounts, deletedRoomIds: parsed.deletedRoomIds };
  }

  private writeDb(db: Dump): void {
    const temp = `${this.filePath}.${process.pid}.tmp`;
    writeFileSync(temp, JSON.stringify(db, null, 2), 'utf8');
    renameSync(temp, this.filePath);
  }

  private runExclusive<T>(task: () => T): Promise<T> {
    const run = this.queue.then(task, task);
    this.queue = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  }

  async getRoom(roomId: string): Promise<Room | null> {
    const room = this.readDb().rooms[roomId];
    return room ? structuredClone(room) : null;
  }

  async createRoom(room: Room): Promise<boolean> {
    return this.runExclusive(() => {
      const db = this.readDb();
      if (db.rooms[room.roomId] || db.deletedRoomIds?.includes(room.roomId)) return false;
      db.rooms[room.roomId] = structuredClone(room);
      this.writeDb(db);
      return true;
    });
  }

  async updateRoom<T>(roomId: string, expectedRevision: number, mutate: (draft: Room) => T): Promise<UpdateResult<T>> {
    return this.runExclusive(() => {
      const db = this.readDb();
      const stored = db.rooms[roomId];
      if (!stored) return { ok: false, reason: 'not_found' };
      if (stored.revision !== expectedRevision) {
        return { ok: false, reason: 'revision_mismatch', currentRevision: stored.revision };
      }
      const draft = structuredClone(stored);
      draft.revision = expectedRevision + 1;
      draft.updatedAt = this.now().toISOString();
      const value = mutate(draft);
      db.rooms[roomId] = draft;
      this.writeDb(db);
      return { ok: true, revision: draft.revision, value };
    });
  }

  async listRooms(): Promise<Room[]> {
    return Object.values(this.readDb().rooms).map((room) => structuredClone(room));
  }

  async deleteRoom(roomId: string, expectedRevision: number): Promise<UpdateResult<null>> {
    return this.runExclusive(() => {
      const db = this.readDb();
      const stored = db.rooms[roomId];
      if (!stored) return { ok: false, reason: 'not_found' };
      if (stored.revision !== expectedRevision) return { ok: false, reason: 'revision_mismatch', currentRevision: stored.revision };
      delete db.rooms[roomId];
      (db.deletedRoomIds ??= []).push(roomId);
      this.writeDb(db);
      return { ok: true, revision: expectedRevision + 1, value: null };
    });
  }

  async getProfile(userId: string): Promise<UserProfile | null> {
    const profile = this.readDb().profiles[userId];
    return profile ? structuredClone(profile) : null;
  }

  async updateProfile(userId: string, defaultName: string, mutate: (profile: UserProfile) => void): Promise<UserProfile> {
    return this.runExclusive(() => {
      const db = this.readDb();
      const profile = db.profiles[userId] ?? { userId, name: defaultName };
      mutate(profile);
      db.profiles[userId] = profile;
      this.writeDb(db);
      return structuredClone(profile);
    });
  }

  async getAccount(username: string): Promise<Account | null> {
    const account = this.readDb().accounts?.[username];
    return account ? structuredClone(account) : null;
  }

  async createAccount(account: Account): Promise<boolean> {
    return this.runExclusive(() => {
      const db = this.readDb();
      const accounts = (db.accounts ??= {});
      if (accounts[account.username]) return false;
      accounts[account.username] = structuredClone(account);
      this.writeDb(db);
      return true;
    });
  }
}
