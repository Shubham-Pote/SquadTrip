import { describe, expect, test } from 'bun:test';
import { call, createRoom, getRoom, issueInvite, joinRoom, makeTestApp, signIn } from './helpers';

const baseBody = {
  name: 'Winter Escape',
  startDate: '2026-12-24',
  endDate: '2026-12-28',
  size: 6,
  destination: 'Mussoorie',
  creationRequestId: 'create-request-001',
};

describe('02 create a room', () => {
  test('the organiser can close unused seats for the current squad, guarded against concurrent joins', async () => {
    const { app } = makeTestApp();
    const host = await signIn(app, 'rahul');
    const friend = await signIn(app, 'sneha');
    const guest = await signIn(app, 'rohan');
    const { roomId } = await createRoom(app, host, { visibility: 'public' });
    const secret = await issueInvite(app, host, roomId);
    const close = (token: string, expectedRevision: number) =>
      call(app, token, 'POST', `/rooms/${roomId}/close-seats`, { expectedRevision });
    const initial = await getRoom(app, host, roomId);
    expect((await close(host, initial.revision)).status).toBe(409);
    expect((await joinRoom(app, friend, roomId, secret)).status).toBe(200);
    expect((await close(host, initial.revision)).status).toBe(409);
    await call(app, guest, 'POST', `/rooms/${roomId}/join-requests`, { application: { message: 'I love mountain trips!' } });
    const current = await getRoom(app, host, roomId);
    expect((await call(app, host, 'GET', '/rooms')).data.rooms[0].pendingApplications).toBe(1);
    expect((await call(app, friend, 'GET', '/rooms')).data.rooms[0].pendingApplications).toBe(0);
    expect((await close(friend, current.revision)).status).toBe(403);
    expect((await close(host, current.revision)).status).toBe(200);
    expect(await getRoom(app, host, roomId)).toMatchObject({ memberCount: 2, size: 2, inviteActive: false, joinRequests: [] });
    expect((await joinRoom(app, guest, roomId, secret)).status).toBe(409);
    expect((await call(app, guest, 'GET', `/rooms/public/${roomId}`)).data.requestStatus).toBe('declined');
  });
  test('only the organiser can delete a trip', async () => {
    const { app } = makeTestApp();
    const host = await signIn(app, 'rahul');
    const friend = await signIn(app, 'sneha');
    const guest = await signIn(app, 'rohan');
    const { roomId } = await createRoom(app, host);
    const secret = await issueInvite(app, host, roomId);
    expect((await joinRoom(app, friend, roomId, secret)).status).toBe(200);
    const path = `/rooms/${roomId}`;
    const latest = await getRoom(app, host, roomId);
    expect((await call(app, friend, 'DELETE', path, { expectedRevision: latest.revision })).status).toBe(403);
    expect((await call(app, guest, 'DELETE', path, { expectedRevision: latest.revision })).status).toBe(404);
    expect((await call(app, host, 'DELETE', path, { expectedRevision: latest.revision - 1 })).status).toBe(409);
    expect((await call(app, host, 'DELETE', path, { expectedRevision: latest.revision })).status).toBe(200);
    expect((await call(app, friend, 'GET', path)).status).toBe(404);
    expect((await joinRoom(app, guest, roomId, secret)).status).toBe(403);
    expect((await call(app, host, 'GET', '/rooms')).data.rooms).toEqual([]);
  });
  test('accepts long trips starting today in India and rejects yesterday', async () => {
    const { app, clock } = makeTestApp();
    clock.set('2026-12-18T19:00:00Z');
    const token = await signIn(app, 'rahul');
    const trip = { ...baseBody, endDate: '2028-03-01' };
    expect((await call(app, token, 'POST', '/rooms', { ...trip, startDate: '2026-12-18' })).status).toBe(400);
    expect((await call(app, token, 'POST', '/rooms', { ...trip, startDate: '2026-12-19' })).status).toBe(201);
    const places = await call(app, token, 'GET', '/destinations');
    expect(places.data.destinations).toContain('Manali');
  });

  test('creates a room with an opaque ID, revision 1, collecting status and organiser from token', async () => {
    const { app } = makeTestApp();
    const token = await signIn(app, 'rahul');
    const created = await call(app, token, 'POST', '/rooms', { ...baseBody, organiserId: 'sneha', userId: 'sneha' });
    expect(created.status).toBe(201);
    expect(created.data.revision).toBe(1);
    expect(created.data.roomId).toMatch(/^rm_[0-9a-f]{16}$/);
    expect(created.data.roomId).not.toContain('rahul');

    const room = await getRoom(app, token, created.data.roomId);
    expect(room).toMatchObject({
      name: 'Winter Escape',
      visibility: 'private',
      organiserId: 'rahul',
      startDate: '2026-12-24',
      endDate: '2026-12-28',
      size: 6,
      memberCount: 1,
      replyCount: 0,
      status: 'collecting',
      revision: 1,
      isOrganiser: true,
    });
    expect(room.members).toEqual([{ userId: 'rahul', name: 'Rahul', isOrganiser: true, replied: false }]);
    expect(JSON.stringify(room)).not.toContain('answers');
    expect(created.response.headers.get('Cache-Control')).toBe('no-store');
  });

  test('repeat request with same owner and inputs returns the existing room; conflicting reuse is rejected', async () => {
    const { app } = makeTestApp();
    const token = await signIn(app, 'rahul');
    const first = await call(app, token, 'POST', '/rooms', baseBody);
    expect(first.status).toBe(201);
    const repeat = await call(app, token, 'POST', '/rooms', baseBody);
    expect(repeat.status).toBe(200);
    expect(repeat.data).toEqual({ roomId: first.data.roomId, revision: 1 });

    const conflict = await call(app, token, 'POST', '/rooms', { ...baseBody, name: 'Different Trip' });
    expect(conflict.status).toBe(409);
    expect(conflict.data.error).toBe('creation_conflict');

    const rooms = await call(app, token, 'GET', '/rooms');
    expect(rooms.data.rooms).toHaveLength(1);
  });

  test('double-tap Create sends concurrent repeats and yields one room', async () => {
    const { app } = makeTestApp();
    const token = await signIn(app, 'rahul');
    const [a, b] = await Promise.all([
      call(app, token, 'POST', '/rooms', baseBody),
      call(app, token, 'POST', '/rooms', baseBody),
    ]);
    expect([a.status, b.status].sort()).toEqual([200, 201]);
    expect(a.data.roomId).toBe(b.data.roomId);
    const rooms = await call(app, token, 'GET', '/rooms');
    expect(rooms.data.rooms).toHaveLength(1);
  });

  test('public visibility is saved, discoverable and included in idempotency checks', async () => {
    const { app } = makeTestApp();
    const owner = await signIn(app, 'rahul');
    const other = await signIn(app, 'sneha');
    const created = await call(app, owner, 'POST', '/rooms', { ...baseBody, visibility: 'public' });
    expect(created.status).toBe(201);
    const roomId = created.data.roomId;
    expect((await getRoom(app, owner, roomId)).visibility).toBe('public');
    const ownTrips = await call(app, owner, 'GET', '/rooms');
    expect(ownTrips.data.rooms[0].visibility).toBe('public');
    const conflict = await call(app, owner, 'POST', '/rooms', { ...baseBody, visibility: 'private' });
    expect(conflict.status).toBe(409);
    await createRoom(app, owner, { name: 'Private Trip', creationRequestId: 'private-room' });
    const publicTrips = await call(app, other, 'GET', '/rooms/public');
    expect(publicTrips.status).toBe(200);
    expect(publicTrips.data.trips).toEqual([{
      roomId, name: baseBody.name, startDate: baseBody.startDate, endDate: baseBody.endDate,
      destination: baseBody.destination, size: baseBody.size, memberCount: 1,
    }]);
    expect((await call(app, other, 'GET', `/rooms/${roomId}`)).status).toBe(404);
    expect((await call(app, other, 'GET', '/rooms')).data.rooms).toEqual([]);
    expect((await call(app, owner, 'POST', '/rooms', { ...baseBody, creationRequestId: 'bad-visibility', visibility: 'everyone' })).status).toBe(400);
  });

  test('destination selection and terrain survive retries, listings and invite previews', async () => {
    const { app } = makeTestApp();
    const owner = await signIn(app, 'rahul');
    const guest = await signIn(app, 'sneha');
    const location = { destination: 'Mussoorie', destinationPlaceId: 'in:mussoorie', terrain: 'snow' };
    const body = { ...baseBody, ...location, visibility: 'public' };
    const created = await call(app, owner, 'POST', '/rooms', body);
    expect(created.status).toBe(201);
    const { roomId } = created.data;
    expect((await call(app, owner, 'POST', '/rooms', body)).status).toBe(200);
    for (const change of [{ terrain: 'cloud' }, { destinationPlaceId: 'another-place' }]) {
      expect((await call(app, owner, 'POST', '/rooms', { ...body, ...change })).status).toBe(409);
    }
    expect(await getRoom(app, owner, roomId)).toMatchObject(location);
    expect((await call(app, owner, 'GET', '/rooms')).data.rooms[0]).toMatchObject(location);
    expect((await call(app, guest, 'GET', '/rooms/public')).data.trips[0]).toMatchObject(location);
    expect((await call(app, guest, 'GET', `/rooms/public/${roomId}`)).data).toMatchObject(location);
    const secret = await issueInvite(app, owner, roomId);
    expect((await call(app, guest, 'POST', `/rooms/${roomId}/invite-preview`, { secret, details: true })).data).toMatchObject(location);
  });

  test('the same creationRequestId from another organiser creates a separate room', async () => {
    const { app } = makeTestApp();
    const rahul = await signIn(app, 'rahul');
    const sneha = await signIn(app, 'sneha');
    const first = await createRoom(app, rahul, { creationRequestId: 'shared-req-id' });
    const second = await call(app, sneha, 'POST', '/rooms', { ...baseBody, creationRequestId: 'shared-req-id' });
    expect(second.status).toBe(201);
    expect(second.data.roomId).not.toBe(first.roomId);
  });

  test('a stranger with a guessed room URL is blocked on every member route', async () => {
    const { app } = makeTestApp();
    const rahul = await signIn(app, 'rahul');
    const sneha = await signIn(app, 'sneha');
    const { roomId } = await createRoom(app, rahul);
    for (const [method, path, body] of [
      ['GET', `/rooms/${roomId}`, undefined],
      ['GET', `/rooms/${roomId}/me`, undefined],
      ['PUT', `/rooms/${roomId}/me`, { expectedRevision: 1 }],
      ['POST', `/rooms/${roomId}/invites`, undefined],
      ['POST', `/rooms/${roomId}/preview`, { expectedRevision: 1, kind: 'compare' }],
      ['POST', `/rooms/${roomId}/proposals`, { candidateId: 'x', catalogueVersion: 'x', expectedRevision: 1 }],
      ['PUT', `/rooms/${roomId}/vote`, { proposalId: 'x', decision: 'approve', expectedRevision: 1 }],
      ['POST', `/rooms/${roomId}/leave`, undefined],
    ] as const) {
      const res = await call(app, sneha, method, path, body);
      expect(res.status).toBe(404);
      expect(JSON.stringify(res.data)).not.toContain('Winter Escape');
    }
    const missing = await call(app, sneha, 'GET', '/rooms/rm_doesnotexist0000');
    expect(missing.status).toBe(404);
  });

  test('GET /rooms returns only rooms the caller belongs to, most recent first', async () => {
    const { app, clock } = makeTestApp();
    const rahul = await signIn(app, 'rahul');
    const sneha = await signIn(app, 'sneha');
    const first = await createRoom(app, rahul);
    clock.advance(60_000);
    const second = await createRoom(app, rahul, { name: 'Second Trip', creationRequestId: 'create-request-002' });
    await createRoom(app, sneha, { name: 'Sneha Trip', creationRequestId: 'create-request-003' });
    const list = await call(app, rahul, 'GET', '/rooms');
    expect(list.status).toBe(200);
    expect(list.data.rooms.map((r: any) => r.roomId)).toEqual([second.roomId, first.roomId]);
    expect(list.data.rooms[0].role).toBe('organiser');
    const snehaList = await call(app, sneha, 'GET', '/rooms');
    expect(snehaList.data.rooms).toHaveLength(1);
    expect(snehaList.data.rooms[0].name).toBe('Sneha Trip');
  });

  test('validates create room input with 400 and never mutates on failure', async () => {
    const { app } = makeTestApp();
    const token = await signIn(app, 'rahul');
    const cases: Record<string, unknown>[] = [
      { ...baseBody, name: '   ' },
      { ...baseBody, size: 1 },
      { ...baseBody, startDate: '2026-12-28', endDate: '2026-12-24' },
      { ...baseBody, startDate: '2026-02-30' },
      { ...baseBody, endDate: '2026-12-24' },
      { ...baseBody, startDate: '2026-12-01', endDate: '2026-12-30' },
      { ...baseBody, creationRequestId: '' },
      { ...baseBody, terrain: 'invalid' },
      { ...baseBody, destination: undefined, destinationPlaceId: 'orphan' },
    ];
    for (const body of cases) {
      const res = await call(app, token, 'POST', '/rooms', body);
      expect(res.status).toBe(400);
      expect(res.data.error).toBe('validation_error');
      expect(Array.isArray(res.data.issues)).toBe(true);
    }
    const list = await call(app, token, 'GET', '/rooms');
    expect(list.data.rooms).toHaveLength(0);
  });

  test('invite hash and expiresAt are never in the shared room view', async () => {
    const { app } = makeTestApp();
    const rahul = await signIn(app, 'rahul');
    const { roomId } = await createRoom(app, rahul);
    const secret = await issueInvite(app, rahul, roomId);
    const room = await getRoom(app, rahul, roomId);
    expect(room.inviteActive).toBe(true);
    expect(JSON.stringify(room)).not.toContain(secret);
    expect(room).not.toHaveProperty('invite');
    const sneha = await signIn(app, 'sneha');
    const joined = await joinRoom(app, sneha, roomId, secret);
    expect(joined.status).toBe(200);
    expect(joined.data.joined).toBe(true);
  });
});
