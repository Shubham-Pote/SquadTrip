import type { MiddlewareHandler } from 'hono';
import type { Catalogue } from '../../Data/packages';
import { CATALOGUE } from '../../Data/packages';
import { API_SCOPE, verifyDevToken } from './auth/tokens';
import type { CognitoAuthService } from './auth/cognitoAuth';
import { AppError } from './lib/errors';
import type { LogSink } from './lib/logging';
import { consoleLogSink } from './lib/logging';
import { MemoryStore } from './store/MemoryStore';
import type { Store, StoreClock } from './store/Store';

export type AuthClaims = {
  sub: string;
  name: string;
  scope: string;
};

export type AppVariables = {
  claims: AuthClaims;
  userId: string;
  requestId: string;
  operation: string;
  outcome?: string;
  revision?: number;
};

/** In Lambda, @hono/aws-lambda passes the API Gateway HTTP API event as env. */
export type AppBindings = {
  requestContext?: {
    authorizer?: {
      jwt?: {
        claims?: Record<string, unknown>;
      };
    };
  };
};

export type AppEnv = { Bindings: AppBindings; Variables: AppVariables };

export type AppDeps = {
  store: Store;
  now: StoreClock;
  jwtSecret: string;
  tokenTtlSeconds: number;
  inviteTtlMs: number;
  catalogue: Catalogue;
  logger: LogSink;
  authMode: 'dev' | 'cognito';
  cognitoAuth?: CognitoAuthService;
  allowedOrigins: string[];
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
    authMode: overrides.authMode ?? 'dev',
    cognitoAuth: overrides.cognitoAuth,
    allowedOrigins: overrides.allowedOrigins ?? (process.env.SQUADTRIP_ALLOWED_ORIGINS ?? '').split(',').map((origin) => origin.trim()).filter(Boolean),
  };
}

/** API Gateway's Cognito JWT authorizer already verified the token; read its verified claims. */
function cognitoClaims(c: { env?: AppBindings }): AuthClaims | null {
  const raw = c.env?.requestContext?.authorizer?.jwt?.claims;
  if (!raw) return null;
  const sub = typeof raw.sub === 'string' ? raw.sub : '';
  const scope = typeof raw.scope === 'string' ? raw.scope : '';
  const scopes = scope.split(' ');
  // Hosted UI access tokens carry squadtrip/api; InitiateAuth user tokens carry the Cognito admin scope.
  const hasScope = scopes.includes(API_SCOPE) || scopes.includes('aws.cognito.signin.user.admin');
  if (!sub || raw.token_use !== 'access' || !hasScope) return null;
  const nameClaim = [raw.name, raw.username, raw['cognito:username']].find((value) => typeof value === 'string' && value.trim());
  return { sub, name: typeof nameClaim === 'string' ? nameClaim.trim() : 'Traveller', scope };
}

export function requireAuth(deps: AppDeps): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    if (deps.authMode === 'cognito') {
      const claims = cognitoClaims(c);
      if (!claims) throw new AppError(401, 'unauthorized', 'Sign in to continue.');
      c.set('claims', claims);
      c.set('userId', claims.sub);
      await next();
      return;
    }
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
