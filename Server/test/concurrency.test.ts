import { describe, expect, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Room } from '../../Shared/types';
import { JsonFileStore } from '../src/store/JsonFileStore';
import { MemoryStore } from '../src/store/MemoryStore';
import type { Store } from '../src/store/Store';

function draftRoom(): Room {
  return {
    roomId: 'rm_concurrency_test',
    name: 'Race Room',
    organiserId: 'rahul',
    startDate: '2026-12-24',
    endDate: '2026-12-28',
    size: 6,
    members: ['rahul'],
    answers: {},
    revision: 1,
    status: 'collecting',
    votes: {},
    history: [],
    events: [],
    catalogueVersion: 'test',
    createdAt: '2026-12-18T10:00:00.000Z',
    updatedAt: '2026-12-18T10:00:00.000Z',
  };
}

async function runSameRevisionRace(store: Store, label: string) {
  await store.createRoom(draftRoom());
  const [first, second] = await Promise.all([
    store.updateRoom('rm_concurrency_test', 1, (draft) => {
      draft.members.push('sneha');
      return 'sneha';
    }),
    store.updateRoom('rm_concurrency_test', 1, (draft) => {
      draft.members.push('rohan');
      return 'rohan';
    }),
  ]);
  const winners = [first, second].filter((result) => result.ok);
  const losers = [first, second].filter((result) => !result.ok);
  expect(winners.length, `${label}: exactly one conditional write wins`).toBe(1);
  expect(losers.length).toBe(1);
  expect(losers[0].ok).toBe(false);
  if (!losers[0].ok) {
    expect(losers[0].reason).toBe('revision_mismatch');
    if (losers[0].reason === 'revision_mismatch') expect(losers[0].currentRevision).toBe(2);
  }
  const stored = await store.getRoom('rm_concurrency_test');
  expect(stored?.revision).toBe(2);
  expect(stored?.members).toHaveLength(2);
}

describe('store-level conditional writes', () => {
  test('room deletion checks the revision and prevents recreation by a stale request', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'squadtrip-delete-'));
    try {
      for (const store of [new MemoryStore(), new JsonFileStore(join(dir, 'db.json'))]) {
        const room = draftRoom();
        await store.createRoom(room);
        expect((await store.deleteRoom(room.roomId, 0)).ok).toBe(false);
        expect((await store.deleteRoom(room.roomId, 1)).ok).toBe(true);
        expect(await store.getRoom(room.roomId)).toBeNull();
        expect(await store.createRoom(room)).toBe(false);
      }
      const reopened = new JsonFileStore(join(dir, 'db.json'));
      expect(await reopened.getRoom(draftRoom().roomId)).toBeNull();
      expect(await reopened.createRoom(draftRoom())).toBe(false);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
  test('MemoryStore: two writes against the same revision, exactly one succeeds', async () => {
    await runSameRevisionRace(new MemoryStore(), 'MemoryStore');
  });

  test('JsonFileStore: two writes against the same revision, exactly one succeeds', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'squadtrip-store-'));
    try {
      const store = new JsonFileStore(join(dir, 'db.json'));
      await runSameRevisionRace(store, 'JsonFileStore');
      // A fresh store instance reads the persisted winning state.
      const reopened = new JsonFileStore(join(dir, 'db.json'));
      const stored = await reopened.getRoom('rm_concurrency_test');
      expect(stored?.revision).toBe(2);
      expect(stored?.members).toHaveLength(2);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  test('a mutator that throws leaves the stored room untouched and revision unchanged', async () => {
    for (const store of [new MemoryStore(), new JsonFileStore(join(mkdtempSync(join(tmpdir(), 'squadtrip-store-')), 'db.json'))]) {
      await store.createRoom(draftRoom());
      await expect(
        store.updateRoom('rm_concurrency_test', 1, (draft) => {
          draft.members.push('sneha');
          throw new Error('abort');
        }),
      ).rejects.toThrow('abort');
      const stored = await store.getRoom('rm_concurrency_test');
      expect(stored?.revision).toBe(1);
      expect(stored?.members).toEqual(['rahul']);
    }
  });

  test('createRoom is atomic: only the first create returns true', async () => {
    for (const store of [new MemoryStore(), new JsonFileStore(join(mkdtempSync(join(tmpdir(), 'squadtrip-store-')), 'db.json'))]) {
      const results = await Promise.all([store.createRoom(draftRoom()), store.createRoom(draftRoom())]);
      expect(results.filter(Boolean)).toHaveLength(1);
    }
  });
});
