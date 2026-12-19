import { PROFILE_AVATARS, type DevUserView } from '../../../Shared/types';

// sessionStorage is per-tab, so two tabs can act as two accounts at the same time.
const TOKEN_KEY = 'squadtrip.token';
const USER_KEY = 'squadtrip.user';
const PENDING_INVITE_KEY = 'squadtrip.pendingInvite';

export type PendingInvite = { roomId: string; secret: string };

export function getToken(): string | null {
  try {
    return sessionStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function getStoredUser(): DevUserView | null {
  try {
    const raw = sessionStorage.getItem(USER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<DevUserView>;
    return typeof parsed.userId === 'string' && typeof parsed.name === 'string'
      ? { userId: parsed.userId, name: parsed.name, avatarId: parsed.avatarId && PROFILE_AVATARS.includes(parsed.avatarId) ? parsed.avatarId : undefined }
      : null;
  } catch {
    return null;
  }
}

export function setSession(token: string, user: DevUserView): void {
  sessionStorage.setItem(TOKEN_KEY, token);
  setStoredUser(user);
}

export function setStoredUser(user: DevUserView): void {
  sessionStorage.setItem(USER_KEY, JSON.stringify(user));
}

/** Clear tokens, cached user and any held invite secret (sign-out / expiry). */
export function clearSession(): void {
  try {
    for (const key of Object.keys(sessionStorage)) {
      if (key.startsWith('squadtrip.')) sessionStorage.removeItem(key);
    }
  } catch {
    // storage unavailable: nothing cached to clear
  }
}

export function getPendingInvite(): PendingInvite | null {
  try {
    const raw = sessionStorage.getItem(PENDING_INVITE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PendingInvite>;
    return typeof parsed.roomId === 'string' && typeof parsed.secret === 'string'
      ? { roomId: parsed.roomId, secret: parsed.secret }
      : null;
  } catch {
    return null;
  }
}

export function setPendingInvite(invite: PendingInvite): void {
  sessionStorage.setItem(PENDING_INVITE_KEY, JSON.stringify(invite));
}

export function clearPendingInvite(): void {
  try {
    sessionStorage.removeItem(PENDING_INVITE_KEY);
  } catch {
    // ignore
  }
}
