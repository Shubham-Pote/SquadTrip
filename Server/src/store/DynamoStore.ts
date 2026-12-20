import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import {
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  QueryCommand,
  type GetCommandInput,
  type PutCommandInput,
  type QueryCommandInput,
} from '@aws-sdk/lib-dynamodb';
import type { Room, UserProfile } from '../../../Shared/types';
import type { Account } from '../auth/accounts';
import type { Store, StoreClock, UpdateResult } from './Store';

/** DocumentClient surface used by DynamoStore, so tests can inject an in-memory fake. */
export type DynamoStoreClient = {
  get(params: GetCommandInput): Promise<{ Item?: Record<string, any> }>;
  put(params: PutCommandInput): Promise<unknown>;
  query(params: QueryCommandInput): Promise<{ Items?: Record<string, any>[]; LastEvaluatedKey?: Record<string, any> }>;
};

const ROOM_PK = 'ROOM';
const PROFILE_PK = 'PROFILE';
const ACCOUNT_PK = 'ACCOUNT';
const CONDITION_REVISION = 'attribute_exists(pk) AND attribute_not_exists(#deleted) AND #revision = :expected';
const REVISION_NAMES = { '#deleted': 'deleted', '#revision': 'revision' };

function isConditionalCheckFailed(error: unknown): boolean {
  return typeof error === 'object' && error !== null && (error as { name?: unknown }).name === 'ConditionalCheckFailedException';
}

function defaultClient(): DynamoStoreClient {
  const doc = DynamoDBDocumentClient.from(new DynamoDBClient({}), {
    marshallOptions: { removeUndefinedValues: true },
  });
  return {
    get: (params) => doc.send(new GetCommand(params)),
    put: (params) => doc.send(new PutCommand(params)),
    query: (params) => doc.send(new QueryCommand(params)),
  };
}

/**
 * DynamoDB single-table store (pk/sk) with the same conditional revision check as MemoryStore/JsonFileStore.
 * One conditional PutItem per room write enforces optimistic concurrency; deleted rooms keep a tombstone item.
 */
export class DynamoStore implements Store {
  private readonly client: DynamoStoreClient;
  private readonly tableName: string;
  private readonly now: StoreClock;

  constructor(options: { tableName: string; client?: DynamoStoreClient; now?: StoreClock }) {
    this.tableName = options.tableName;
    this.client = options.client ?? defaultClient();
    this.now = options.now ?? (() => new Date());
  }

  private async getRoomItem(roomId: string): Promise<Record<string, any> | null> {
    const { Item } = await this.client.get({
      TableName: this.tableName,
      Key: { pk: ROOM_PK, sk: roomId },
      ConsistentRead: true,
    });
    return Item && Item.deleted !== true ? Item : null;
  }

  private async roomFailure(roomId: string): Promise<UpdateResult<never>> {
    const item = await this.getRoomItem(roomId);
    if (!item) return { ok: false, reason: 'not_found' };
    return { ok: false, reason: 'revision_mismatch', currentRevision: item.revision as number };
  }

  async getRoom(roomId: string): Promise<Room | null> {
    const item = await this.getRoomItem(roomId);
    return item ? structuredClone(item.data as Room) : null;
  }

  async createRoom(room: Room): Promise<boolean> {
    try {
      await this.client.put({
        TableName: this.tableName,
        Item: { pk: ROOM_PK, sk: room.roomId, revision: room.revision, data: structuredClone(room) },
        ConditionExpression: 'attribute_not_exists(pk) AND attribute_not_exists(sk)',
      });
      return true;
    } catch (error) {
      if (isConditionalCheckFailed(error)) return false;
      throw error;
    }
  }

  async updateRoom<T>(roomId: string, expectedRevision: number, mutate: (draft: Room) => T): Promise<UpdateResult<T>> {
    const item = await this.getRoomItem(roomId);
    if (!item) return { ok: false, reason: 'not_found' };
    const currentRevision = item.revision as number;
    if (currentRevision !== expectedRevision) {
      return { ok: false, reason: 'revision_mismatch', currentRevision };
    }
    const draft = structuredClone(item.data as Room);
    draft.revision = expectedRevision + 1;
    draft.updatedAt = this.now().toISOString();
    const value = mutate(draft);
    try {
      await this.client.put({
        TableName: this.tableName,
        Item: { pk: ROOM_PK, sk: roomId, revision: draft.revision, data: draft },
        ConditionExpression: CONDITION_REVISION,
        ExpressionAttributeNames: REVISION_NAMES,
        ExpressionAttributeValues: { ':expected': expectedRevision },
      });
      return { ok: true, revision: draft.revision, value };
    } catch (error) {
      if (isConditionalCheckFailed(error)) return this.roomFailure(roomId);
      throw error;
    }
  }

  async listRooms(): Promise<Room[]> {
    const rooms: Room[] = [];
    let exclusiveStartKey: Record<string, any> | undefined;
    do {
      const page = await this.client.query({
        TableName: this.tableName,
        KeyConditionExpression: 'pk = :pk',
        ExpressionAttributeValues: { ':pk': ROOM_PK },
        ConsistentRead: true,
        ...(exclusiveStartKey ? { ExclusiveStartKey: exclusiveStartKey } : {}),
      });
      for (const item of page.Items ?? []) {
        if (item.deleted !== true && item.data) rooms.push(structuredClone(item.data as Room));
      }
      exclusiveStartKey = page.LastEvaluatedKey;
    } while (exclusiveStartKey);
    return rooms;
  }

  async deleteRoom(roomId: string, expectedRevision: number): Promise<UpdateResult<null>> {
    const item = await this.getRoomItem(roomId);
    if (!item) return { ok: false, reason: 'not_found' };
    const currentRevision = item.revision as number;
    if (currentRevision !== expectedRevision) {
      return { ok: false, reason: 'revision_mismatch', currentRevision };
    }
    try {
      await this.client.put({
        TableName: this.tableName,
        Item: { pk: ROOM_PK, sk: roomId, deleted: true, revision: expectedRevision + 1 },
        ConditionExpression: CONDITION_REVISION,
        ExpressionAttributeNames: REVISION_NAMES,
        ExpressionAttributeValues: { ':expected': expectedRevision },
      });
      return { ok: true, revision: expectedRevision + 1, value: null };
    } catch (error) {
      if (isConditionalCheckFailed(error)) return this.roomFailure(roomId);
      throw error;
    }
  }

  async getProfile(userId: string): Promise<UserProfile | null> {
    const { Item } = await this.client.get({
      TableName: this.tableName,
      Key: { pk: PROFILE_PK, sk: userId },
      ConsistentRead: true,
    });
    return Item?.data ? structuredClone(Item.data as UserProfile) : null;
  }

  async updateProfile(userId: string, defaultName: string, mutate: (profile: UserProfile) => void): Promise<UserProfile> {
    const { Item } = await this.client.get({
      TableName: this.tableName,
      Key: { pk: PROFILE_PK, sk: userId },
      ConsistentRead: true,
    });
    const profile = structuredClone((Item?.data as UserProfile | undefined) ?? { userId, name: defaultName });
    mutate(profile);
    await this.client.put({
      TableName: this.tableName,
      Item: { pk: PROFILE_PK, sk: userId, data: profile },
    });
    return structuredClone(profile);
  }

  async getAccount(username: string): Promise<Account | null> {
    const { Item } = await this.client.get({
      TableName: this.tableName,
      Key: { pk: ACCOUNT_PK, sk: username },
      ConsistentRead: true,
    });
    return Item?.data ? structuredClone(Item.data as Account) : null;
  }

  async createAccount(account: Account): Promise<boolean> {
    try {
      await this.client.put({
        TableName: this.tableName,
        Item: { pk: ACCOUNT_PK, sk: account.username, data: structuredClone(account) },
        ConditionExpression: 'attribute_not_exists(pk) AND attribute_not_exists(sk)',
      });
      return true;
    } catch (error) {
      if (isConditionalCheckFailed(error)) return false;
      throw error;
    }
  }
}
