import { useEffect, useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import type { DevUserView } from '../../../Shared/types';
import { ErrorNote, LoadingBlock } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { apiRequest as api, errorText } from '../lib/api';

function safeNext(raw: string | null): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//')) return '/';
  return raw;
}

export default function SignIn() {
  const { user, loading, signIn } = useAuth();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const next = safeNext(searchParams.get('next'));
  const [users, setUsers] = useState<DevUserView[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [listLoading, setListLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    api<{ users: DevUserView[] }>('GET', '/dev/users', { auth: false })
      .then((data) => {
        if (!cancelled) setUsers(data.users);
      })
      .catch((err) => {
        if (!cancelled) setError(errorText(err));
      })
      .finally(() => {
        if (!cancelled) setListLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) {
    return (
      <div className="page-center">
        <LoadingBlock label="Checking your session…" />
      </div>
    );
  }
  if (user) return <Navigate to={next} replace />;

  const choose = async (userId: string) => {
    setBusyId(userId);
    setError('');
    try {
      await signIn(userId);
      navigate(next, { replace: true });
    } catch (err) {
      setError(errorText(err));
      setBusyId(null);
    }
  };

  return (
    <div className="auth-page">
      <section className="auth-hero">
        <div className="brand large">
          <span className="brand-mark" aria-hidden="true">S</span>
          <span>SquadTrip</span>
        </div>
        <p className="eyebrow">Winter Hacks · local prototype</p>
        <h1>Plan a trip everyone can actually agree on.</h1>
        <p className="auth-lede">
          Friends join a room, share private limits, compare feasible trips, vote on one plan, and repair it
          together when plans change.
        </p>
        <ul className="auth-points">
          <li>Private budgets stay private. The group only sees a plan that fits.</li>
          <li>Compare a best fit and a cheaper alternative.</li>
          <li>Budget change or a cancellation? Repair the plan without starting over.</li>
        </ul>
        <p className="auth-footnote">Sample rates are fictional. No bookings or payments are made.</p>
      </section>

      <section className="auth-panel">
        <div className="auth-card card">
          <h2>Sign in</h2>
          <p className="muted">Choose one of six local dev accounts. No password needed.</p>
          <ErrorNote>{error}</ErrorNote>
          {listLoading ? (
            <LoadingBlock label="Loading accounts…" />
          ) : (
            <div className="account-grid">
              {users.map((account) => (
                <button
                  key={account.userId}
                  type="button"
                  className="account-btn"
                  disabled={busyId !== null}
                  onClick={() => choose(account.userId)}
                >
                  <span className="avatar" aria-hidden="true">{account.name.charAt(0)}</span>
                  <span className="account-meta">
                    <strong>{account.name}</strong>
                    <small>{busyId === account.userId ? 'Signing in…' : 'Continue'}</small>
                  </span>
                </button>
              ))}
            </div>
          )}
          <p className="fine-print">
            Dev shim: tokens mimic API Gateway JWT claims and live only in this tab's session storage.
          </p>
        </div>
      </section>
    </div>
  );
}
