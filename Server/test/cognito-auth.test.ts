import { describe, expect, test } from 'bun:test';
import type { AppBindings, AppDeps } from '../src/context';
import type { CognitoAuthResult, CognitoAuthService } from '../src/auth/cognitoAuth';
import { createApp } from '../src/app';

function claimsEnv(claims: Record<string, unknown>): AppBindings {
  return { requestContext: { authorizer: { jwt: { claims } } } };
}

function fakeAuth(): CognitoAuthService {
  const accounts = new Map<string, { name: string; password: string }>();
  const result = (token: string, email: string, name: string): CognitoAuthResult => ({
    token,
    sub: `sub-${email.split('@')[0]}`,
    name,
    expiresAt: '2026-12-21T00:00:00.000Z',
  });
  return {
    async register({ name, email, password }) {
      if (accounts.has(email)) {
        const error = new Error('exists');
        error.name = 'UsernameExistsException';
        throw error;
      }
      accounts.set(email, { name, password });
      return result('reg-token', email, name);
    },
    async signIn({ email, password }) {
      const account = accounts.get(email);
      if (!account || account.password !== password) {
        const error = new Error('bad credentials');
        error.name = 'NotAuthorizedException';
        throw error;
      }
      return result('sign-token', email, account.name);
    },
    async demoSignIn(userId) {
      if (userId !== 'rahul') {
        const error = new Error('unknown demo');
        error.name = 'NotAuthorizedException';
        throw error;
      }
      return { token: 'demo-token', sub: 'sub-rahul', name: 'Rahul', expiresAt: '2026-12-21T00:00:00.000Z' };
    },
  };
}

function makeCognitoApp(overrides: Partial<AppDeps> = {}) {
  return createApp({ authMode: 'cognito', cognitoAuth: fakeAuth(), logger: () => {}, ...overrides });
}

describe('Cognito mode auth (in-app local-style sign-in backed by Cognito)', () => {
  test('public sign-in, register and demo routes work without an authorizer', async () => {
    const app = makeCognitoApp();
    const users = await app.request('/api/dev/users');
    expect(users.status).toBe(200);
    expect(((await users.json()) as { users: { userId: string }[] }).users.map((u) => u.userId))
      .toEqual(['rahul', 'sneha', 'rohan', 'aditi', 'karan', 'meera']);

    const demo = await app.request('/api/dev/sign-in', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: 'rahul' }),
    });
    expect(demo.status).toBe(200);
    expect(await demo.json()).toEqual({
      token: 'demo-token',
      user: { userId: 'sub-rahul', name: 'Rahul', avatarId: expect.any(String) },
      expiresAt: '2026-12-21T00:00:00.000Z',
    });

    const register = await app.request('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Asha Nair', username: 'asha@example.com', password: 'password123' }),
    });
    expect(register.status).toBe(201);
    const registered = await register.json() as { token: string; user: { userId: string; name: string; avatarId?: string } };
    expect(registered.token).toBe('reg-token');
    expect(registered.user).toMatchObject({ userId: 'sub-asha', name: 'Asha Nair' });
    expect(registered.user.avatarId).toBeTruthy();

    const duplicate = await app.request('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Asha Again', username: 'asha@example.com', password: 'password123' }),
    });
    expect(duplicate.status).toBe(409);
    expect((await duplicate.json() as { error: string }).error).toBe('username_taken');

    const signIn = await app.request('/api/auth/sign-in', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'asha@example.com', password: 'password123' }),
    });
    expect(signIn.status).toBe(200);
    expect(await signIn.json()).toMatchObject({ token: 'sign-token', user: { userId: 'sub-asha', name: 'Asha Nair' } });

    const wrong = await app.request('/api/auth/sign-in', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'asha@example.com', password: 'wrong-password' }),
    });
    expect(wrong.status).toBe(401);
    expect((await wrong.json() as { error: string }).error).toBe('invalid_credentials');

    const badEmail = await app.request('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Bad', username: 'priya_n', password: 'password123' }),
    });
    expect(badEmail.status).toBe(400);
    expect((await badEmail.json() as { error: string }).error).toBe('validation_error');

    const unknownDemo = await app.request('/api/dev/sign-in', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: 'mallory' }),
    });
    expect(unknownDemo.status).toBe(401);
  });

  test('accepts API Gateway access-token claims with either scope, rejects missing/id/wrong scope', async () => {
    const app = makeCognitoApp();
    const valid = await app.request('/api/me', {}, claimsEnv({ sub: 'cog-sub-1', username: 'asha', token_use: 'access', scope: 'squadtrip/api' }));
    expect(valid.status).toBe(200);
    expect(await valid.json()).toEqual({ userId: 'cog-sub-1', name: 'asha', scope: 'squadtrip/api' });

    const adminScope = await app.request('/api/me', {}, claimsEnv({ sub: 'cog-sub-1', name: 'Asha', token_use: 'access', scope: 'aws.cognito.signin.user.admin' }));
    expect(adminScope.status).toBe(200);
    expect((await adminScope.json() as { name: string }).name).toBe('Asha');

    expect((await app.request('/api/me')).status).toBe(401);
    expect((await app.request('/api/me', {}, claimsEnv({ sub: 'cog-sub-1', scope: 'squadtrip/api' }))).status).toBe(401);
    expect((await app.request('/api/me', {}, claimsEnv({ sub: 'cog-sub-1', token_use: 'id', scope: 'squadtrip/api' }))).status).toBe(401);
    expect((await app.request('/api/me', {}, claimsEnv({ sub: 'cog-sub-1', token_use: 'access', scope: 'other/scope' }))).status).toBe(401);
  });

  test('member routes use the verified sub and persist profile patches', async () => {
    const app = makeCognitoApp();
    const env = claimsEnv({ sub: 'cog-sub-3', token_use: 'access', scope: 'aws.cognito.signin.user.admin' });
    const created = await app.request('/api/rooms', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Winter Escape', startDate: '2026-12-24', endDate: '2026-12-28', size: 4, creationRequestId: 'req-cog-1',
      }),
    }, env);
    expect(created.status).toBe(201);
    const room = await created.json() as { roomId: string };
    const fetched = await app.request(`/api/rooms/${room.roomId}`, {}, env);
    expect(fetched.status).toBe(200);
    expect((await fetched.json() as { organiserId: string }).organiserId).toBe('cog-sub-3');

    const patched = await app.request('/api/profile', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Asha', avatarId: 'explorer' }),
    }, env);
    expect(patched.status).toBe(200);
    expect(await patched.json()).toMatchObject({ userId: 'cog-sub-3', name: 'Asha', avatarId: 'explorer' });
    const me = await app.request('/api/me', {}, env);
    expect(await me.json()).toMatchObject({ userId: 'cog-sub-3', name: 'Asha', avatarId: 'explorer' });
  });
});
