import type { MiddlewareHandler } from 'hono';
import type { Catalogue } from '../../Data/packages';
import { CATALOGUE } from '../../Data/packages';
import type { DevTokenClaims } from './auth/tokens';
import { verifyDevToken } from './auth/tokens';
import { AppError } from './lib/errors';
import type { LogSink } from './lib/logging';
import { consoleLogSink } from './lib/logging';
import { MemoryStore } from './store/MemoryStore';
import type { Store, StoreClock } from './store/Store';

export type AppVariables = {
  claims: DevTokenClaims;
  userId: string;
  requestId: string;
  operation: string;
  outcome?: string;
  revision?: number;
};

export type AppEnv = { Variables: AppVariables };

export type AppDeps = {
  store: Store;
  now: StoreClock;
  jwtSecret: string;
  tokenTtlSeconds: number;
  inviteTtlMs: number;
  catalogue: Catalogue;
  logger: LogSink;
};

export function resolveDeps(overrides: Partial<AppDeps> = {}): AppDeps {
  const now = overrides.now ?? (() => new Date());
  return {
    store: overrides.store ?? new MemoryStore(now),
    now,
    jwtSecret: overrides.jwtSecret ?? process.env.SQUADTRIP_DEV_JWT_SECRET ?? 'squadtrip-local-dev-secret-change-me',
    tokenTtlSeconds: overrides.tokenTtlSeconds ?? 12 * 60 * 60,
    inviteTtlMs: overrides.inviteTtlMs ?? 24 * 60 * 60 * 1000,
    catalogue: overrides.catalogue ?? CATALOGUE,
    logger: overrides.logger ?? consoleLogSink,
  };
}

export function requireAuth(deps: AppDeps): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    const header = c.req.header('Authorization');
    if (!header || !header.startsWith('Bearer ')) {
      throw new AppError(401, 'unauthorized', 'Sign in to continue.');
    }
    const token = header.slice('Bearer '.length).trim();
    const claims = verifyDevToken(token, { secret: deps.jwtSecret, now: deps.now() });
    if (!claims) {
      throw new AppError(401, 'unauthorized', 'Your session has expired. Sign in again.');
    }
    c.set('claims', claims);
    c.set('userId', claims.sub);
    await next();
  };
}
