import { describe, expect, test } from 'bun:test';
import type { AppBindings, AppDeps } from '../src/context';
import { createApp } from '../src/app';

function claimsEnv(claims: Record<string, unknown>): AppBindings {
  return { requestContext: { authorizer: { jwt: { claims } } } };
}

function makeCognitoApp(overrides: Partial<AppDeps> = {}) {
  return createApp({ authMode: 'cognito', logger: () => {}, ...overrides });
}

describe('Cognito mode auth (API Gateway JWT authorizer claims)', () => {
  test('dev sign-in and local account routes are not registered', async () => {
    const app = makeCognitoApp();
    const env = claimsEnv({ sub: 'cog-sub-1', scope: 'squadtrip/api' });
    expect((await app.request('/api/dev/users')).status).toBe(401);
    expect((await app.request('/api/dev/users', {}, env)).status).toBe(404);
    const signIn = await app.request('/api/auth/sign-in', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'rahul', password: 'password123' }),
    }, env);
    expect(signIn.status).toBe(404);
    const register = await app.request('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Asha', username: 'asha', password: 'password123' }),
    }, env);
    expect(register.status).toBe(404);
  });

  test('accepts verified authorizer claims for sub and scope without a bearer token', async () => {
    const app = makeCognitoApp();
    const res = await app.request('/api/me', {}, claimsEnv({ sub: 'cog-sub-1', username: 'asha', scope: 'squadtrip/api' }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ userId: 'cog-sub-1', name: 'asha', scope: 'squadtrip/api' });

    const named = await app.request('/api/me', {}, claimsEnv({ sub: 'cog-sub-2', name: 'Asha Nair', scope: 'openid squadtrip/api' }));
    expect(named.status).toBe(200);
    expect((await named.json() as { name: string }).name).toBe('Asha Nair');
  });

  test('rejects missing claims, missing sub and missing scope with 401', async () => {
    const app = makeCognitoApp();
    expect((await app.request('/api/me')).status).toBe(401);
    expect((await app.request('/api/me', {}, {})).status).toBe(401);
    expect((await app.request('/api/me', {}, claimsEnv({ scope: 'squadtrip/api' }))).status).toBe(401);
    expect((await app.request('/api/me', {}, claimsEnv({ sub: 'cog-sub-1', scope: 'other/scope' }))).status).toBe(401);
  });

  test('member routes use the verified sub and persist profile patches', async () => {
    const app = makeCognitoApp();
    const env = claimsEnv({ sub: 'cog-sub-3', scope: 'squadtrip/api' });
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
    expect(await me.json()).toMatchObject({ userId: 'cog-sub-3', name: 'Asha', avatarId: 'explorer', scope: 'squadtrip/api' });
  });
});
