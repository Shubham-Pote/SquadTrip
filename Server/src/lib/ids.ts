import { createHash, randomBytes, randomUUID } from 'node:crypto';

export function sha256Hex(value: string): string {
  return createHash('sha256').update(value, 'utf8').digest('hex');
}

/** Opaque room ID derived deterministically from owner + creation request ID. */
export function deriveRoomId(organiserId: string, creationRequestId: string): string {
  return `rm_${sha256Hex(`room:${organiserId}:${creationRequestId}`).slice(0, 16)}`;
}

export function newId(prefix: string): string {
  return `${prefix}_${randomUUID()}`;
}

export function newInviteSecret(): string {
  return randomBytes(32).toString('base64url');
}

export function hashInviteSecret(secret: string): string {
  return sha256Hex(`invite:${secret}`);
}

/** Stable, dependency-free 32-bit FNV-1a hash rendered as 8 hex chars. */
export function stableHash(value: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}
