import type { Hono } from 'hono';
import { ProfilePatchSchema } from '../../../Shared/schemas';
import type { AppDeps, AppEnv } from '../context';
import { parseBody } from './helpers';

export function registerMeRoutes(api: Hono<AppEnv>, deps: AppDeps): void {
  api.get('/me', async (c) => {
    c.set('operation', 'getMe');
    const claims = c.get('claims');
    const profile = await deps.store.getProfile(claims.sub);
    c.header('Cache-Control', 'no-store');
    return c.json({ userId: claims.sub, name: profile?.name ?? claims.name, scope: claims.scope });
  });

  api.patch('/profile', async (c) => {
    c.set('operation', 'patchProfile');
    const userId = c.get('userId');
    const body = await parseBody(c, ProfilePatchSchema);
    await deps.store.saveProfile({ userId, name: body.name });
    c.header('Cache-Control', 'no-store');
    return c.json({ userId, name: body.name });
  });
}
