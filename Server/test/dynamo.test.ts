import { describe, expect, test } from 'bun:test';
import type { GetCommandInput, PutCommandInput, QueryCommandInput } from '@aws-sdk/lib-dynamodb';
import type { Room } from '../../Shared/types';
import type { Account } from '../src/auth/accounts';
import { DynamoStore, type DynamoStoreClient } from '../src/store/DynamoStore';

const REVISION_CONDITION = 'attribute_exists(pk) AND attribute_not_exists(#deleted) AND #revision = :expected';
const CREATE_CONDITION = 'attribute_not_exists(pk) AND attribute_not_exists(sk)';

function conditionalFailure(): Error {
  const error = new Error('The conditional request failed');
  error.name = 'ConditionalCheckFailedException';
  return error;
}

/** In-memory DocumentClient stand-in: evaluates only the conditions DynamoStore emits. */
function fakeDynamo(options: { pageSize?: number } = {}): DynamoStoreClient & { items: Map<string, Record<string, any>> } {
  const items = new Map<string, Record<string, any>>();
  const keyOf = (key: { pk: string; sk: string }) => `${key.pk}\u0000${key.sk}`;

  return {
    items,
    async get(params: GetCommandInput) {
      const item = items.get(keyOf(params.Key as { pk: string; sk: string }));
      return item ? { Item: structuredClone(item) } : {};
    },
    async put(params: PutCommandInput) {
      const item = params.Item as Record<string, any>;
      const existing = items.get(keyOf(item as { pk: string; sk: string }));
      if (params.ConditionExpression === CREATE_CONDITION) {
        if (existing) throw conditionalFailure();
      } else if (params.ConditionExpression === REVISION_CONDITION) {
        const expected = params.ExpressionAttributeValues?.[':expected'];
        if (
          !existing ||
          existing.deleted === true ||
          params.ExpressionAttributeNames?.['#deleted'] !== 'deleted' ||
          params.ExpressionAttributeNames?.['#revision'] !== 'revision' ||
          existing.revision !== expected
        ) {
          throw conditionalFailure();
        }
      } else if (params.ConditionExpression !== undefined) {
        throw new Error(`Unsupported condition: ${params.ConditionExpression}`);
      }
      items.set(keyOf(item as { pk: string; sk: string }), structuredClone(item));
    },
    async query(params: QueryCommandInput) {
      if (params.KeyConditionExpression !== 'pk = :pk') throw new Error(`Unsupported query: ${params.KeyConditionExpression}`);
      const pk = params.ExpressionAttributeValues?.[':pk'];
      const all = [...items.values()]
        .filter((item) => item.pk === pk)
        .sort((a, b) => String(a.sk).localeCompare(String(b.sk)));
      const start = params.ExclusiveStartKey as { pk: string; sk: string } | undefined;
      const afterStart = start ? all.filter((item) => String(item.sk) > String(start.sk)) : all;
      const size = options.pageSize ?? 100;
      const page = afterStart.slice(0, size);
      const hasMore = afterStart.length > size;
      return {
        Items: page.map((item) => structuredClone(item)),
        ...(hasMore ? { LastEvaluatedKey: { pk: page[page.length - 1]!.pk, sk: page[page.length - 1]!.sk } } : {}),
      };
    },
  };
}

function draftRoom(roomId = 'rm_dynamo_test', i = 1): Room {
  return {
    roomId,
    name: `Race Room ${i}`,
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

function makeStore(nowIso = '2026-12-18T11:00:00.000Z', pageSize?: number) {
  const client = fakeDynamo({ pageSize });
  const store = new DynamoStore({ tableName: 'squadtrip-test', client, now: () => new Date(nowIso) });
  return { store, client };
}

describe('DynamoStore conditional writes', () => {
  test('create, get, update, delete tombstone and no recreation', async () => {
    const { store } = makeStore();
    const room = draftRoom();
    expect(await store.getRoom(room.roomId)).toBeNull();
    expect(await store.createRoom(room)).toBe(true);
    expect(await store.createRoom(room)).toBe(false);

    const stored = await store.getRoom(room.roomId);
    expect(stored).toEqual(room);
    stored!.members.push('mallory');
    expect((await store.getRoom(room.roomId))!.members).toEqual(['rahul']);

    const updated = await store.updateRoom(room.roomId, 1, (draft) => {
      draft.members.push('sneha');
      return 'sneha';
    });
    expect(updated).toEqual({ ok: true, revision: 2, value: 'sneha' });
    const afterUpdate = await store.getRoom(room.roomId);
    expect(afterUpdate?.revision).toBe(2);
    expect(afterUpdate?.updatedAt).toBe('2026-12-18T11:00:00.000Z');
    expect(afterUpdate?.members).toEqual(['rahul', 'sneha']);

    expect((await store.deleteRoom(room.roomId, 1)).ok).toBe(false);
    expect(await store.deleteRoom(room.roomId, 2)).toEqual({ ok: true, revision: 3, value: null });
    expect(await store.getRoom(room.roomId)).toBeNull();
    expect(await store.updateRoom(room.roomId, 3, () => 'x')).toEqual({ ok: false, reason: 'not_found' });
    expect(await store.deleteRoom(room.roomId, 3)).toEqual({ ok: false, reason: 'not_found' });
    expect(await store.createRoom(room)).toBe(false);
  });

  test('two writes against the same revision: exactly one succeeds', async () => {
    const { store } = makeStore();
    await store.createRoom(draftRoom());
    const [first, second] = await Promise.all([
      store.updateRoom('rm_dynamo_test', 1, (draft) => {
        draft.members.push('sneha');
        return 'sneha';
      }),
      store.updateRoom('rm_dynamo_test', 1, (draft) => {
        draft.members.push('rohan');
        return 'rohan';
      }),
    ]);
    const winners = [first, second].filter((result) => result.ok);
    const losers = [first, second].filter((result) => !result.ok);
    expect(winners).toHaveLength(1);
    expect(losers).toHaveLength(1);
    expect(losers[0]).toEqual({ ok: false, reason: 'revision_mismatch', currentRevision: 2 });
    const stored = await store.getRoom('rm_dynamo_test');
    expect(stored?.revision).toBe(2);
    expect(stored?.members).toHaveLength(2);
  });

  test('a mutator that throws leaves the stored room untouched', async () => {
    const { store } = makeStore();
    await store.createRoom(draftRoom());
    await expect(
      store.updateRoom('rm_dynamo_test', 1, (draft) => {
        draft.members.push('sneha');
        throw new Error('abort');
      }),
    ).rejects.toThrow('abort');
    const stored = await store.getRoom('rm_dynamo_test');
    expect(stored?.revision).toBe(1);
    expect(stored?.members).toEqual(['rahul']);
  });

  test('non-conditional client errors propagate instead of becoming not_found', async () => {
    const client: DynamoStoreClient = {
      get: async () => ({ Item: { pk: 'ROOM', sk: 'rm_x', revision: 1, data: draftRoom('rm_x') } }),
      put: async () => {
        throw new Error('network down');
      },
      query: async () => ({ Items: [] }),
    };
    const store = new DynamoStore({ tableName: 't', client });
    await expect(store.updateRoom('rm_x', 1, () => 'x')).rejects.toThrow('network down');
    await expect(store.createRoom(draftRoom('rm_y'))).rejects.toThrow('network down');
  });
});

describe('DynamoStore rooms, profiles and accounts', () => {
  test('listRooms returns active rooms across pages and skips deleted rooms', async () => {
    const { store } = makeStore('2026-12-18T11:00:00.000Z', 1);
    for (const id of ['rm_a', 'rm_b', 'rm_c']) await store.createRoom(draftRoom(id));
    await store.deleteRoom('rm_b', 1);
    const rooms = await store.listRooms();
    expect(rooms.map((room) => room.roomId)).toEqual(['rm_a', 'rm_c']);
  });

  test('profiles create with default name, update, and return clones', async () => {
    const { store } = makeStore();
    expect(await store.getProfile('u_1')).toBeNull();
    const created = await store.updateProfile('u_1', 'Traveller', (profile) => {
      profile.name = 'Asha';
    });
    expect(created).toEqual({ userId: 'u_1', name: 'Asha' });
    const updated = await store.updateProfile('u_1', 'Ignored', (profile) => {
      profile.bio = 'Loves trains';
    });
    expect(updated).toEqual({ userId: 'u_1', name: 'Asha', bio: 'Loves trains' });
    const fetched = await store.getProfile('u_1');
    fetched!.name = 'Tampered';
    expect((await store.getProfile('u_1'))!.name).toBe('Asha');
  });

  test('accounts are unique by username and never returned by reference', async () => {
    const { store } = makeStore();
    const account: Account = {
      userId: 'u_2',
      username: 'asha',
      name: 'Asha',
      passwordHash: 'salt:hash',
      createdAt: '2026-12-18T10:00:00.000Z',
    };
    expect(await store.getAccount('asha')).toBeNull();
    expect(await store.createAccount(account)).toBe(true);
    expect(await store.createAccount(account)).toBe(false);
    const fetched = await store.getAccount('asha');
    expect(fetched).toEqual(account);
    fetched!.name = 'Tampered';
    expect((await store.getAccount('asha'))!.name).toBe('Asha');
  });
});
