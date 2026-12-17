import { useEffect, useState, type ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { UserPlus } from 'lucide-react';
import type { InvitePreviewResponse, JoinResponse } from '../../../Shared/types';
import { Brand } from '../components/Shell';
import { Button, Card, ErrorNote, LoadingBlock, Skeleton } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { api, ApiError, errorText } from '../lib/api';
import { clearPendingInvite, getPendingInvite, setPendingInvite } from '../lib/session';

const TERMINAL_INVITE_ERRORS: Record<string, string> = {
  invite_invalid: "This invite link isn't valid. Ask the organiser for a fresh one.",
  invite_expired: 'This invite link has expired. Ask the organiser for a new one.',
  invite_closed: 'This invitation has been closed.',
  room_full: 'This room is full.',
  room_not_open: 'This trip is no longer accepting new members.',
};

function JoinShell({ children }: { children: ReactNode }) {
  return (
    <div className="join-page">
      <Brand />
      <Card className="join-card">
        <div className="join-band" aria-hidden="true">
          <svg viewBox="0 0 480 96" preserveAspectRatio="xMidYMid slice" focusable="false">
            <path d="M-20 58 C 90 18, 180 98, 280 58 S 430 18, 500 62" />
            <path d="M-20 82 C 100 42, 190 122, 290 82 S 440 44, 500 88" />
            <path d="M-20 104 C 110 70, 200 142, 300 106 S 450 72, 500 112" />
          </svg>
        </div>
        <div className="join-card-body">{children}</div>
      </Card>
    </div>
  );
}

export default function JoinRoom() {
  const params = useParams();
  const roomId = params.roomId ?? '';
  const navigate = useNavigate();
  const { user, loading } = useAuth();
  const [secret, setSecret] = useState<string | null>(null);
  const [resolved, setResolved] = useState(false);
  const [roomName, setRoomName] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [retryable, setRetryable] = useState(false);
  const [checking, setChecking] = useState(false);
  const [joining, setJoining] = useState(false);
  const [nonce, setNonce] = useState(0);

  // Read the secret from the URL fragment and strip it from the address bar immediately.
  useEffect(() => {
    const hash = window.location.hash;
    let fromHash: string | null = null;
    if (hash.length > 1) {
      const parsed = new URLSearchParams(hash.replace(/^#/, '')).get('invite');
      if (parsed) fromHash = parsed;
      window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
    }
    if (fromHash) setPendingInvite({ roomId, secret: fromHash });
    const pending = getPendingInvite();
    const chosen = fromHash ?? (pending && pending.roomId === roomId ? pending.secret : null);
    setSecret(chosen);
    setResolved(true);
  }, [roomId]);

  useEffect(() => {
    if (!resolved || loading) return;
    if (!user) {
      if (secret) setPendingInvite({ roomId, secret });
      navigate(`/signin?next=${encodeURIComponent(`/join/${roomId}`)}`, { replace: true });
      return;
    }
    if (!secret) {
      setError('This link is missing its invite secret. Open the full link from the organiser again.');
      return;
    }
    let cancelled = false;
    setChecking(true);
    setError('');
    setRetryable(false);
    api
      .post<InvitePreviewResponse>(`/rooms/${roomId}/invite-preview`, { secret })
      .then((data) => {
        if (!cancelled) setRoomName(data.name);
      })
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof ApiError && TERMINAL_INVITE_ERRORS[err.code]) {
          clearPendingInvite();
          setError(TERMINAL_INVITE_ERRORS[err.code]);
        } else if (err instanceof ApiError && err.status === 401) {
          // Session expired: AuthContext clears the user and the effect above redirects to sign-in.
        } else {
          setError(errorText(err));
          setRetryable(true);
        }
      })
      .finally(() => {
        if (!cancelled) setChecking(false);
      });
    return () => {
      cancelled = true;
    };
  }, [resolved, loading, user, secret, roomId, navigate, nonce]);

  const join = async () => {
    if (!secret) return;
    setJoining(true);
    setError('');
    try {
      const data = await api.post<JoinResponse>(`/rooms/${roomId}/join`, { secret });
      clearPendingInvite();
      navigate(`/rooms/${data.roomId}`, { replace: true });
    } catch (err) {
      if (err instanceof ApiError && TERMINAL_INVITE_ERRORS[err.code]) {
        clearPendingInvite();
        setError(TERMINAL_INVITE_ERRORS[err.code]);
      } else {
        setError(errorText(err));
      }
      setJoining(false);
    }
  };

  const notNow = () => {
    clearPendingInvite();
    navigate('/', { replace: true });
  };

  if (loading || !resolved) {
    return (
      <JoinShell>
        <Skeleton lines={2} />
        <LoadingBlock label="Opening invitation…" />
      </JoinShell>
    );
  }

  if (error) {
    return (
      <JoinShell>
        <h1>Invitation</h1>
        <ErrorNote>{error}</ErrorNote>
        <div className="button-row">
          {retryable ? (
            <Button variant="primary" onClick={() => setNonce((n) => n + 1)}>
              Try again
            </Button>
          ) : null}
          <Button variant="subtle" to={user ? '/' : '/signin'}>
            {user ? 'Go to My trips' : 'Sign in'}
          </Button>
        </div>
      </JoinShell>
    );
  }

  if (checking) {
    return (
      <JoinShell>
        <Skeleton lines={2} />
        <LoadingBlock label="Checking invitation…" />
      </JoinShell>
    );
  }

  if (roomName && user) {
    return (
      <JoinShell>
        <p className="eyebrow">You're invited</p>
        <h1 className="join-title">{roomName}</h1>
        <p className="muted">
          Signed in as <strong>{user.name}</strong>. Join the room to add your private preferences.
        </p>
        <div className="button-row">
          <Button variant="primary" icon={UserPlus} onClick={() => void join()} loading={joining} loadingLabel="Joining…">
            Join {roomName}
          </Button>
          <Button variant="subtle" onClick={notNow} disabled={joining}>
            Not now
          </Button>
        </div>
        <p className="fine-print">The invite secret was removed from the address bar as soon as this page opened.</p>
      </JoinShell>
    );
  }

  return (
    <JoinShell>
      <Skeleton lines={2} />
      <LoadingBlock label="Waiting for sign-in…" />
    </JoinShell>
  );
}
