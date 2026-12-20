import { randomUUID } from 'node:crypto';
import type { Hono } from 'hono';
import { DEV_USERS } from '../../../Data/users';
import { RegisterAccountSchema, SignInAccountSchema } from '../../../Shared/schemas';
import { TRAVELLER_PORTRAITS } from '../../../Shared/types';
import { hashPassword, verifyPassword, type Account } from '../auth/accounts';
import { signDevToken } from '../auth/tokens';
import type { AppDeps, AppEnv } from '../context';
import { AppError } from '../lib/errors';
import { parseBody } from './helpers';

export function registerAccountRoutes(app: Hono<AppEnv>, deps: AppDeps): void {
  app.post('/api/auth/register', async (c) => {
    c.set('operation', 'registerAccount');
    const body = await parseBody(c, RegisterAccountSchema);
    if (DEV_USERS.some((user) => user.userId === body.username) || (await deps.store.getAccount(body.username))) {
      throw new AppError(409, 'username_taken', 'That username is taken. Try another.');
    }
    const userId = `u_${randomUUID().replace(/-/g, '').slice(0, 16)}`;
    const avatarId = TRAVELLER_PORTRAITS[parseInt(userId.slice(-2), 16) % TRAVELLER_PORTRAITS.length]!;
    const account: Account = {
      userId,
      username: body.username,
      name: body.name,
      passwordHash: hashPassword(body.password),
      createdAt: deps.now().toISOString(),
    };
    if (!(await deps.store.createAccount(account))) {
      throw new AppError(409, 'username_taken', 'That username is taken. Try another.');
    }
    await deps.store.updateProfile(userId, body.name, (profile) => {
      profile.name = body.name;
      profile.avatarId = avatarId;
    });
    const signed = signDevToken(
      { userId, name: body.name },
      { secret: deps.jwtSecret, ttlSeconds: deps.tokenTtlSeconds, now: deps.now() },
    );
    c.header('Cache-Control', 'no-store');
    return c.json({ token: signed.token, user: { userId, name: body.name, avatarId }, expiresAt: signed.expiresAt }, 201);
  });

  app.post('/api/auth/sign-in', async (c) => {
    c.set('operation', 'signInAccount');
    const body = await parseBody(c, SignInAccountSchema);
    const account = await deps.store.getAccount(body.username);
    if (!account || !verifyPassword(body.password, account.passwordHash)) {
      throw new AppError(401, 'invalid_credentials', 'Wrong username or password.');
    }
    const profile = await deps.store.getProfile(account.userId);
    const name = profile?.name ?? account.name;
    const signed = signDevToken(
      { userId: account.userId, name },
      { secret: deps.jwtSecret, ttlSeconds: deps.tokenTtlSeconds, now: deps.now() },
    );
    c.header('Cache-Control', 'no-store');
    return c.json({ token: signed.token, user: { userId: account.userId, name, avatarId: profile?.avatarId }, expiresAt: signed.expiresAt });
  });
}
