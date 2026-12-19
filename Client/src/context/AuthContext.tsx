import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { DevUserView, MeView, SignInResponse } from '../../../Shared/types';
import { apiRequest } from '../lib/api';
import { clearSession, getStoredUser, getToken, setSession, setStoredUser } from '../lib/session';

type AuthContextValue = {
  user: DevUserView | null;
  loading: boolean;
  signIn: (userId: string) => Promise<DevUserView>;
  signOut: () => void;
  updateUserProfile: (profile: DevUserView) => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<DevUserView | null>(() => getStoredUser());
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const token = getToken();
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    apiRequest<MeView>('GET', '/me')
      .then((me) => {
        if (cancelled) return;
        const next: DevUserView = { userId: me.userId, name: me.name, avatarId: me.avatarId };
        setStoredUser(next);
        setUser(next);
      })
      .catch(() => {
        if (cancelled) return;
        clearSession();
        setUser(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const onUnauthorized = () => {
      clearSession();
      setUser(null);
    };
    window.addEventListener('squadtrip:unauthorized', onUnauthorized);
    return () => window.removeEventListener('squadtrip:unauthorized', onUnauthorized);
  }, []);

  const signIn = useCallback(async (userId: string): Promise<DevUserView> => {
    const data = await apiRequest<SignInResponse>('POST', '/dev/sign-in', { body: { userId }, auth: false });
    setSession(data.token, data.user);
    setUser(data.user);
    return data.user;
  }, []);

  const signOut = useCallback(() => {
    clearSession();
    setUser(null);
    window.location.replace('/signin');
  }, []);

  const updateUserProfile = useCallback((profile: DevUserView) => {
    setUser((previous) => {
      if (!previous || previous.userId !== profile.userId) return previous;
      const next = { userId: profile.userId, name: profile.name, avatarId: profile.avatarId };
      setStoredUser(next);
      return next;
    });
  }, []);

  const value = useMemo(
    () => ({ user, loading, signIn, signOut, updateUserProfile }),
    [user, loading, signIn, signOut, updateUserProfile],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
