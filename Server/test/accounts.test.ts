import { describe, expect, test } from 'bun:test';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from '../src/app';
import { hashPassword, verifyPassword } from '../src/auth/accounts';
import { JsonFileStore } from '../src/store/JsonFileStore';
import { personaFor } from '../../Shared/personas';
import { SAMPLE_ANSWERS } from '../../Data/sample';
import { call, createRoom, getRoom, makeTestApp, savePreference, setupSampleRoom, signIn } from './helpers';

const register = (app: Parameters<typeof call>[0], body: unknown) => call(app, null, 'POST', '/auth/register', body);
const accountSignIn = (app: Parameters<typeof call>[0], body: unknown) => call(app, null, 'POST', '/auth/sign-in', body);

describe('local accounts: create account and sign in', () => {
  test('a new traveller can create an account, gets a working token and appears by name in rooms', async () => {
    const { app } = makeTestApp();
    const created = await register(app, { name: 'Priya Nair', username: 'priya_n', password: 'winter-trip-26' });
    expect(created.status).toBe(201);
    expect(created.data.token.split('.')).toHaveLength(3);
    expect(created.data.user).toMatchObject({ name: 'Priya Nair', avatarId: expect.any(String) });
    expect(created.data.user.userId).toMatch(/^u_[a-f0-9]{16}$/);
    expect(created.data.user.userId).not.toContain('priya');

    const me = await call(app, created.data.token, 'GET', '/me');
    expect(me.status).toBe(200);
    expect(me.data).toMatchObject({ userId: created.data.user.userId, name: 'Priya Nair', scope: 'squadtrip/api' });

    const room = await createRoom(app, created.data.token, { name: 'Priya Trip' });
    const view = await getRoom(app, created.data.token, room.roomId);
    expect(view.members[0]).toMatchObject({ name: 'Priya Nair', isOrganiser: true });
    expect(view.organiserId).toBe(created.data.user.userId);

    // Signing in again with the same credentials issues a token for the same account.
    const signedIn = await accountSignIn(app, { username: 'PRIYA_N', password: 'winter-trip-26' });
    expect(signedIn.status).toBe(200);
    expect(signedIn.data.user.userId).toBe(created.data.user.userId);
    expect((await call(app, signedIn.data.token, 'GET', '/me')).data.name).toBe('Priya Nair');
  });

  test('usernames are unique and dev account names are reserved', async () => {
    const { app } = makeTestApp();
    const first = await register(app, { name: 'Priya', username: 'priya', password: 'password-123' });
    expect(first.status).toBe(201);
    const duplicate = await register(app, { name: 'Someone Else', username: 'priya', password: 'password-456' });
    expect(duplicate.status).toBe(409);
    expect(duplicate.data.error).toBe('username_taken');
    const reserved = await register(app, { name: 'Fake Rahul', username: 'rahul', password: 'password-123' });
    expect(reserved.status).toBe(409);
    expect(reserved.data.error).toBe('username_taken');
  });

  test('rejects malformed registrations and wrong credentials without leaking which field failed', async () => {
    const { app } = makeTestApp();
    expect((await register(app, { name: '', username: 'valid_name', password: 'password-123' })).status).toBe(400);
    expect((await register(app, { name: 'A', username: 'ab', password: 'password-123' })).status).toBe(400);
    expect((await register(app, { name: 'A', username: 'bad name!', password: 'password-123' })).status).toBe(400);
    expect((await register(app, { name: 'A', username: 'valid_name', password: 'short' })).status).toBe(400);

    expect((await register(app, { name: 'A', username: 'valid_name', password: 'password-123' })).status).toBe(201);
    const wrongPassword = await accountSignIn(app, { username: 'valid_name', password: 'not-the-password' });
    const unknownUser = await accountSignIn(app, { username: 'nobody_here', password: 'password-123' });
    expect(wrongPassword.status).toBe(401);
    expect(unknownUser.status).toBe(401);
    expect(wrongPassword.data.error).toBe('invalid_credentials');
    expect(unknownUser.data.error).toBe('invalid_credentials');
    expect(wrongPassword.data.message).toBe(unknownUser.data.message);
    expect((await accountSignIn(app, { username: '', password: '' })).status).toBe(400);
  });

  test('passwords are hashed, never returned, and accounts persist in the JSON file store', async () => {
    expect(verifyPassword('secret-pass', hashPassword('secret-pass'))).toBe(true);
    expect(verifyPassword('other-pass', hashPassword('secret-pass'))).toBe(false);

    const dir = mkdtempSync(join(tmpdir(), 'squadtrip-accounts-'));
    const file = join(dir, 'db.json');
    const clock = () => new Date('2026-12-18T10:00:00.000Z');
    const app = createApp({ store: new JsonFileStore(file, clock), now: clock, logger: () => {} });
    const created = await register(app, { name: 'Priya', username: 'priya', password: 'winter-trip-26' });
    expect(created.status).toBe(201);
    expect(JSON.stringify(created.data)).not.toContain('winter-trip-26');
    expect(JSON.stringify(created.data)).not.toContain('passwordHash');
    const stored = readFileSync(file, 'utf8');
    expect(stored).not.toContain('winter-trip-26');
    expect(stored).toContain('passwordHash');

    // A fresh store on the same file still accepts the account's credentials.
    const app2 = createApp({ store: new JsonFileStore(file, clock), now: clock, logger: () => {} });
    const signedIn = await accountSignIn(app2, { username: 'priya', password: 'winter-trip-26' });
    expect(signedIn.status).toBe(200);
    expect(signedIn.data.user.userId).toBe(created.data.user.userId);
  });
});

describe('travel personas in the preferences flow', () => {
  test('members can opt in to sharing just their persona, then revoke it', async () => {
    const { app } = makeTestApp();
    const { roomId, tokens } = await setupSampleRoom(app);
    const room = await getRoom(app, tokens.rahul, roomId);
    const styled = { ...SAMPLE_ANSWERS.rahul, travelStyle: 'experience' as const, sharePersona: true };
    expect((await savePreference(app, tokens.rahul, roomId, styled, room.revision)).status).toBe(200);
    const shared = await getRoom(app, tokens.sneha, roomId);
    expect(shared.members.find((m: { userId: string }) => m.userId === 'rahul').persona).toBe(personaFor(styled)?.title);
    expect(shared.members.find((m: { userId: string }) => m.userId === 'rahul').persona).toBe('Moment Chaser');
    expect(shared.members.find((m: { userId: string }) => m.userId === 'sneha').persona).toBeUndefined();
    const text = JSON.stringify(shared);
    for (const forbidden of ['travelStyle', 'flexibleAspects', 'budgetPaise', 'answers']) expect(text).not.toContain(forbidden);
    expect((await savePreference(app, tokens.rahul, roomId, { ...styled, sharePersona: false }, shared.revision)).status).toBe(200);
    expect((await getRoom(app, tokens.sneha, roomId)).members[0].persona).toBeUndefined();
  });

  test('personas stay private by default, including after a style change', async () => {
    const { app } = makeTestApp();
    const rahul = await signIn(app, 'rahul');
    const { roomId } = await createRoom(app, rahul);
    let room = await getRoom(app, rahul, roomId);
    expect(room.members[0].persona).toBeUndefined();

    const saved = await savePreference(app, rahul, roomId, { ...SAMPLE_ANSWERS.rahul, travelStyle: 'comfort' }, room.revision);
    expect(saved.status).toBe(200);
    room = await getRoom(app, rahul, roomId);
    expect(room.members[0].persona).toBeUndefined();
    expect(room.members.find((m: { userId: string }) => m.userId === 'rahul').replied).toBe(true);

    const changed = await savePreference(app, rahul, roomId, { ...SAMPLE_ANSWERS.rahul, travelStyle: 'experience' }, saved.data.revision);
    expect(changed.status).toBe(200);
    room = await getRoom(app, rahul, roomId);
    expect(room.members[0].persona).toBeUndefined();
    expect(personaFor({ travelStyle: undefined })).toBeUndefined();
  });
});
