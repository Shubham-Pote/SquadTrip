import type { Hono } from 'hono';
import { DevSignInSchema } from '../../../Shared/schemas';
import { DEV_USERS } from '../../../Data/users';
import { signDevToken } from '../auth/tokens';
import type { AppDeps, AppEnv } from '../context';
import { AppError } from '../lib/errors';
import { parseBody } from './helpers';

export function registerDevRoutes(app: Hono<AppEnv>, deps: AppDeps): void {
  app.get('/api/dev/users', (c) => {
    c.set('operation', 'devUsers');
    return c.json({ users: DEV_USERS });
  });

  app.post('/api/dev/sign-in', async (c) => {
    c.set('operation', 'devSignIn');
    const body = await parseBody(c, DevSignInSchema);
    const devUser = DEV_USERS.find((user) => user.userId === body.userId);
    if (!devUser) throw new AppError(401, 'unknown_user', 'Choose one of the dev accounts.');
    const profile = await deps.store.getProfile(devUser.userId);
    const name = profile?.name ?? devUser.name;
    const signed = signDevToken(
      { userId: devUser.userId, name },
      { secret: deps.jwtSecret, ttlSeconds: deps.tokenTtlSeconds, now: deps.now() },
    );
    return c.json({
      token: signed.token,
      user: { userId: devUser.userId, name, avatarId: profile?.avatarId },
      expiresAt: signed.expiresAt,
    });
  });
}
