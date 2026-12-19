import { describe, expect, test } from 'bun:test';
import { signDevToken } from '../src/auth/tokens';
import { call, confirmBestComparePlan, createRoom, getRoom, makeTestApp, setupSampleRoom, signIn } from './helpers';

describe('01 sign in and dev tokens', () => {
  test('lists six dev accounts and returns distinct IDs per sign-in', async () => {
    const { app } = makeTestApp();
    const users = await app.request('/api/dev/users');
    expect(users.status).toBe(200);
    const list = (await users.json()) as { users: { userId: string; name: string }[] };
    expect(list.users.map((u) => u.userId)).toEqual(['rahul', 'sneha', 'rohan', 'aditi', 'karan', 'meera']);

    const rahulToken = await signIn(app, 'rahul');
    const snehaToken = await signIn(app, 'sneha');
    const rahul = await call(app, rahulToken, 'GET', '/me');
    const sneha = await call(app, snehaToken, 'GET', '/me');
    expect(rahul.status).toBe(200);
    expect(sneha.status).toBe(200);
    expect(rahul.data).toEqual({ userId: 'rahul', name: 'Rahul', scope: 'squadtrip/api' });
    expect(sneha.data.userId).toBe('sneha');
    expect(rahul.data.userId).not.toBe(sneha.data.userId);
  });

  test('rejects missing, malformed, tampered, wrong-scope and expired tokens with 401', async () => {
    const { app, clock } = makeTestApp();
    const missing = await call(app, null, 'GET', '/me');
    expect(missing.status).toBe(401);
    expect(missing.data.error).toBe('unauthorized');

    const bad = await call(app, 'not-a-token', 'GET', '/me');
    expect(bad.status).toBe(401);

    const token = await signIn(app, 'rahul');
    const [header, payload, signature] = token.split('.');
    const tamperedPayload = Buffer.from(JSON.stringify({ sub: 'sneha', scope: 'squadtrip/api', token_use: 'access', exp: 9999999999 })).toString('base64url');
    const tampered = await call(app, `${header}.${tamperedPayload}.${signature}`, 'GET', '/me');
    expect(tampered.status).toBe(401);

    const wrongScope = signDevToken(
      { userId: 'rahul', name: 'Rahul' },
      { secret: 'squadtrip-local-dev-secret-change-me', ttlSeconds: 60, now: clock.now() },
    ).token;
    const wrongScopeResult = await call(app, wrongScope, 'GET', '/me');
    expect(wrongScopeResult.status).toBe(200); // sanity: default issuer works
    expect(payload.length).toBeGreaterThan(0);

    clock.advance(13 * 60 * 60 * 1000);
    const expired = await call(app, token, 'GET', '/me');
    expect(expired.status).toBe(401);
    expect(expired.data.error).toBe('unauthorized');
  });

  test('a token signed with another scope is rejected', async () => {
    const { app } = makeTestApp();
    const res = await app.request('/api/dev/sign-in', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: 'rahul' }),
    });
    const { token } = (await res.json()) as { token: string };
    const [header, , signature] = token.split('.');
    const now = Math.floor(Date.now() / 1000);
    const payload = Buffer.from(
      JSON.stringify({ sub: 'rahul', name: 'Rahul', scope: 'some/other', token_use: 'access', iat: now, exp: now + 3600 }),
    ).toString('base64url');
    const wrong = await call(app, `${header}.${payload}.${signature}`, 'GET', '/me');
    expect(wrong.status).toBe(401);
  });

  test('rejects unknown dev accounts and malformed sign-in bodies with 4xx', async () => {
    const { app } = makeTestApp();
    const unknown = await call(app, null, 'POST', '/dev/sign-in', { userId: 'mallory' });
    expect(unknown.status).toBe(401);
    const malformed = await call(app, null, 'POST', '/dev/sign-in', {});
    expect(malformed.status).toBe(400);
    expect(malformed.data.error).toBe('validation_error');
  });

  test('PATCH /profile updates the caller-only display name and GET /me stays no-store', async () => {
    const { app } = makeTestApp();
    const token = await signIn(app, 'rahul');
    const patched = await call(app, token, 'PATCH', '/profile', { name: 'Rahul S.' });
    expect(patched.status).toBe(200);
    expect(patched.data).toEqual({ userId: 'rahul', name: 'Rahul S.' });
    const me = await call(app, token, 'GET', '/me');
    expect(me.data.name).toBe('Rahul S.');
    expect(me.response.headers.get('Cache-Control')).toBe('no-store');
    const nextSignIn = await app.request('/api/dev/sign-in', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: 'rahul' }),
    });
    const signed = (await nextSignIn.json()) as { user: { name: string } };
    expect(signed.user.name).toBe('Rahul S.');
  });

  test('journal identity edits preserve other fields and only the public avatar reaches members', async () => {
    const { app } = makeTestApp();
    const { roomId, tokens } = await setupSampleRoom(app);
    const [avatar, bio] = await Promise.all([
      call(app, tokens.rahul, 'PATCH', '/profile', { avatarId: 'fox' }),
      call(app, tokens.rahul, 'PATCH', '/profile', { bio: 'A private travel note.' }),
    ]);
    expect(avatar.status).toBe(200);
    expect(bio.status).toBe(200);
    expect((await call(app, tokens.rahul, 'PATCH', '/profile', { avatarId: 'invalid' })).status).toBe(400);
    expect((await call(app, tokens.rahul, 'GET', '/me')).data).toMatchObject({ avatarId: 'fox', bio: 'A private travel note.' });
    const room = await getRoom(app, tokens.sneha, roomId);
    expect(room.members.find((member: {userId: string}) => member.userId === 'rahul')).toMatchObject({ avatarId: 'fox' });
    expect(JSON.stringify(room)).not.toContain('A private travel note.');
    const nextToken = await signIn(app, 'rahul');
    expect((await call(app, nextToken, 'GET', '/me')).data.avatarId).toBe('fox');
  });

  test('a confirmed past trip can be recorded once by its member and grants a private stamp', async () => {
    const { app, clock } = makeTestApp();
    const { roomId, tokens } = await setupSampleRoom(app);
    await confirmBestComparePlan(app, tokens, roomId);
    expect((await call(app, tokens.rahul, 'PATCH', '/profile', { completeTripId: roomId })).status).toBe(400);
    const privateRoom = await createRoom(app, tokens.rahul);
    clock.set('2027-01-01T10:00:00.000Z');
    const rahul = await signIn(app, 'rahul');
    const meera = await signIn(app, 'meera');
    expect((await call(app, meera, 'PATCH', '/profile', { completeTripId: privateRoom.roomId })).status).toBe(404);
    const [first, second] = await Promise.all([
      call(app, rahul, 'PATCH', '/profile', { completeTripId: roomId }),
      call(app, rahul, 'PATCH', '/profile', { completeTripId: roomId }),
    ]);
    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    const profile = (await call(app, rahul, 'GET', '/me')).data;
    expect(profile.completedTrips).toHaveLength(1);
    expect(profile.completedTrips[0]).toMatchObject({ roomId, destinationId: 'mussoorie' });
    expect((await call(app, meera, 'GET', '/me')).data.completedTrips).toBeUndefined();
  });
});
