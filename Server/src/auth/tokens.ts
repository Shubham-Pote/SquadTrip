import { createHmac, timingSafeEqual } from 'node:crypto';

// Dev token shim. Claims mimic API Gateway's JWT access-token claims (verified subject + scope).

export const API_SCOPE = 'squadtrip/api';

export type DevTokenClaims = {
  sub: string;
  name: string;
  scope: string;
  token_use: 'access';
  iat: number;
  exp: number;
};

const base64url = (value: string | Buffer) => Buffer.from(value).toString('base64url');

function sign(input: string, secret: string): string {
  return createHmac('sha256', secret).update(input).digest('base64url');
}

export function signDevToken(
  user: { userId: string; name: string },
  options: { secret: string; ttlSeconds: number; now: Date },
): { token: string; claims: DevTokenClaims; expiresAt: string } {
  const issuedAt = Math.floor(options.now.getTime() / 1000);
  const claims: DevTokenClaims = {
    sub: user.userId,
    name: user.name,
    scope: API_SCOPE,
    token_use: 'access',
    iat: issuedAt,
    exp: issuedAt + options.ttlSeconds,
  };
  const header = base64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = base64url(JSON.stringify(claims));
  const token = `${header}.${payload}.${sign(`${header}.${payload}`, options.secret)}`;
  return { token, claims, expiresAt: new Date(claims.exp * 1000).toISOString() };
}

export function verifyDevToken(
  token: string,
  options: { secret: string; now: Date; requiredScope?: string },
): DevTokenClaims | null {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [header, payload, signature] = parts;
  try {
    const headerJson = JSON.parse(Buffer.from(header, 'base64url').toString('utf8')) as { alg?: string };
    if (headerJson.alg !== 'HS256') return null;
    const expected = sign(`${header}.${payload}`, options.secret);
    const a = Buffer.from(signature);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
    const claims = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as Partial<DevTokenClaims>;
    if (typeof claims.sub !== 'string' || claims.sub.length === 0) return null;
    if (typeof claims.exp !== 'number' || claims.exp <= Math.floor(options.now.getTime() / 1000)) return null;
    if (claims.token_use !== 'access') return null;
    const requiredScope = options.requiredScope ?? API_SCOPE;
    if (typeof claims.scope !== 'string' || !claims.scope.split(' ').includes(requiredScope)) return null;
    return claims as DevTokenClaims;
  } catch {
    return null;
  }
}
