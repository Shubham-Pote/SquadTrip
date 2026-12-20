import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

// Local account record for the dev-shim sign-in. Real Cognito users replace this at deploy.
export type Account = {
  userId: string;
  username: string; // lowercase, unique
  name: string;
  passwordHash: string; // scrypt salt:hash, never returned to clients
  createdAt: string;
};

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex');
  return `${salt}:${scryptSync(password, salt, 32).toString('hex')}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(':');
  if (!salt || !hash) return false;
  const expected = Buffer.from(hash, 'hex');
  const actual = scryptSync(password, salt, 32);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}
