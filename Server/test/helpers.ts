import { expect } from 'bun:test';
import { createApp } from '../src/app';
import type { AppDeps } from '../src/context';
import type { LogEntry } from '../src/lib/logging';
import { MemoryStore } from '../src/store/MemoryStore';
import type { Store } from '../src/store/Store';
import type { Preference, SignInResponse } from '../../Shared/types';
import { SAMPLE_ANSWERS, SAMPLE_MEMBERS, SAMPLE_ROOM } from '../../Data/sample';

export function makeClock(startIso = '2026-12-18T10:00:00.000Z') {
  let current = new Date(startIso).getTime();
  return {
    now: () => new Date(current),
    advance(ms: number) {
      current += ms;
    },
    set(iso: string) {
      current = new Date(iso).getTime();
    },
  };
}

export function makeTestApp(overrides: Partial<AppDeps> = {}) {
  const clock = makeClock();
  const store: Store = overrides.store ?? new MemoryStore(clock.now);
  const logs: LogEntry[] = [];
  const app = createApp({
    store,
    now: clock.now,
    logger: (entry) => logs.push(entry),
    ...overrides,
  });
  return { app, store, clock, logs };
}

export type TestApp = ReturnType<typeof makeTestApp>['app'];

export async function signIn(app: TestApp, userId: string): Promise<string> {
  const res = await app.request('/api/dev/sign-in', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userId }),
  });
  expect(res.status).toBe(200);
  const data = (await res.json()) as SignInResponse;
  return data.token;
}

export async function call(
  app: TestApp,
  token: string | null,
  method: string,
  path: string,
  body?: unknown,
): Promise<{ status: number; data: any; response: Response }> {
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const response = await app.request(`/api${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  let data: any = null;
  const text = await response.text();
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }
  return { status: response.status, data, response };
}

export async function createRoom(
  app: TestApp,
  token: string,
  overrides: Partial<{ name: string; startDate: string; endDate: string; size: number; destination: string; creationRequestId: string; visibility: 'public' | 'private' }> = {},
): Promise<{ roomId: string; revision: number }> {
  const res = await call(app, token, 'POST', '/rooms', {
    name: overrides.name ?? SAMPLE_ROOM.name,
    startDate: overrides.startDate ?? SAMPLE_ROOM.startDate,
    endDate: overrides.endDate ?? SAMPLE_ROOM.endDate,
    size: overrides.size ?? SAMPLE_ROOM.size,
    destination: overrides.destination ?? SAMPLE_ROOM.destination,
    visibility: overrides.visibility,
    creationRequestId: overrides.creationRequestId ?? `req-${Math.random().toString(36).slice(2)}`,
  });
  expect(res.status).toBe(201);
  return res.data;
}

export async function issueInvite(app: TestApp, token: string, roomId: string): Promise<string> {
  const res = await call(app, token, 'POST', `/rooms/${roomId}/invites`);
  expect(res.status).toBe(201);
  return res.data.secret as string;
}

export async function joinRoom(app: TestApp, token: string, roomId: string, secret: string): Promise<{ status: number; data: any }> {
  const res = await call(app, token, 'POST', `/rooms/${roomId}/join`, { secret });
  return { status: res.status, data: res.data };
}

export async function getRoom(app: TestApp, token: string, roomId: string): Promise<any> {
  const res = await call(app, token, 'GET', `/rooms/${roomId}`);
  expect(res.status).toBe(200);
  return res.data;
}

export async function savePreference(
  app: TestApp,
  token: string,
  roomId: string,
  preference: Preference,
  expectedRevision?: number,
): Promise<{ status: number; data: any }> {
  const revision = expectedRevision ?? (await getRoom(app, token, roomId)).revision;
  const res = await call(app, token, 'PUT', `/rooms/${roomId}/me`, { expectedRevision: revision, ...preference });
  return { status: res.status, data: res.data };
}

export async function previewCall(
  app: TestApp,
  token: string,
  roomId: string,
  body: Record<string, unknown>,
): Promise<{ status: number; data: any; response: Response }> {
  return call(app, token, 'POST', `/rooms/${roomId}/preview`, body);
}

export async function approveAll(
  app: TestApp,
  tokens: Record<string, string>,
  roomId: string,
  proposalId: string,
  memberIds?: string[],
): Promise<{ status: number; data: any }> {
  const activeIds = memberIds ?? (await getRoom(app, tokens.rahul, roomId)).members.map((m: any) => m.userId as string);
  let last: { status: number; data: any } | null = null;
  for (const memberId of activeIds) {
    const room = await getRoom(app, tokens[memberId], roomId);
    last = await call(app, tokens[memberId], 'PUT', `/rooms/${roomId}/vote`, {
      proposalId,
      decision: 'approve',
      expectedRevision: room.revision,
    });
    expect(last.status).toBe(200);
  }
  if (!last) throw new Error('approveAll called with no active members');
  return last;
}

export async function confirmBestComparePlan(app: TestApp, tokens: Record<string, string>, roomId: string) {
  const room = await getRoom(app, tokens.rahul, roomId);
  const preview = await previewCall(app, tokens.rahul, roomId, { expectedRevision: room.revision, kind: 'compare' });
  expect(preview.status).toBe(200);
  const best = preview.data.candidates[0];
  const proposed = await call(app, tokens.rahul, 'POST', `/rooms/${roomId}/proposals`, {
    candidateId: best.candidateId,
    catalogueVersion: preview.data.catalogueVersion,
    expectedRevision: room.revision,
  });
  expect(proposed.status).toBe(201);
  const finalVote = await approveAll(app, tokens, roomId, proposed.data.proposalId);
  return { candidateId: best.candidateId as string, proposalId: proposed.data.proposalId as string, preview: preview.data, proposed: proposed.data, finalVote };
}

export async function confirmReviewedBudgetPlan(app: TestApp, tokens: Record<string, string>, roomId: string) {
  const room = await getRoom(app, tokens.rahul, roomId);
  const preview = await previewCall(app, tokens.sneha, roomId, { expectedRevision: room.revision, kind: 'budget' });
  expect(preview.status).toBe(200);
  expect(preview.data.candidates).toHaveLength(1);
  const proposed = await call(app, tokens.rahul, 'POST', `/rooms/${roomId}/proposals`, {
    candidateId: preview.data.candidates[0].candidateId,
    catalogueVersion: preview.data.catalogueVersion,
    expectedRevision: room.revision,
  });
  expect(proposed.status).toBe(201);
  const finalVote = await approveAll(app, tokens, roomId, proposed.data.proposalId);
  expect(finalVote.data.agreementCreated).toBe(true);
  return { preview: preview.data, proposed: proposed.data, finalVote };
}

/** Full sample path: confirm original Mussoorie plan, Sneha lowers to ₹6,500, confirm repaired plan. */
export async function confirmBudgetRepairedPlan(app: TestApp, tokens: Record<string, string>, roomId: string) {
  const original = await confirmBestComparePlan(app, tokens, roomId);
  const room = await getRoom(app, tokens.rahul, roomId);
  const saved = await savePreference(
    app,
    tokens.sneha,
    roomId,
    { ...SAMPLE_ANSWERS.sneha, budgetPaise: 650_000 },
    room.revision,
  );
  expect(saved.status).toBe(200);
  const confirmed = await confirmReviewedBudgetPlan(app, tokens, roomId);
  return { original, saved, ...confirmed };
}

export async function setupSampleRoom(app: TestApp) {
  const organiserToken = await signIn(app, 'rahul');
  const { roomId } = await createRoom(app, organiserToken);
  const secret = await issueInvite(app, organiserToken, roomId);
  const tokens: Record<string, string> = { rahul: organiserToken };
  for (const memberId of SAMPLE_MEMBERS.filter((id) => id !== 'rahul')) {
    tokens[memberId] = await signIn(app, memberId);
    const joined = await joinRoom(app, tokens[memberId], roomId, secret);
    expect(joined.status).toBe(200);
  }
  for (const memberId of SAMPLE_MEMBERS) {
    const saved = await savePreference(app, tokens[memberId], roomId, SAMPLE_ANSWERS[memberId]);
    expect(saved.status).toBe(200);
  }
  return { roomId, tokens };
}
