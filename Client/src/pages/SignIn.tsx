import { useEffect, useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, Check, ShieldCheck } from 'lucide-react';
import type { DevUserView } from '../../../Shared/types';
import { Brand } from '../components/Shell';
import { Avatar, Card, ErrorNote, LoadingBlock } from '../components/ui';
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
        <div className="auth-hero-art" aria-hidden="true">
          <svg viewBox="0 0 720 720" preserveAspectRatio="xMidYMid slice" focusable="false">
            <circle className="hero-sun" cx="560" cy="150" r="96" />
            <path d="M-40 250 C 120 170, 240 320, 420 240 S 700 180, 780 270" />
            <path d="M-40 320 C 130 240, 250 390, 430 310 S 710 250, 780 340" />
            <path d="M-40 390 C 140 310, 260 460, 440 380 S 720 320, 780 410" />
            <path d="M-40 460 C 150 380, 270 530, 450 450 S 730 390, 780 480" />
            <path d="M-40 530 C 160 450, 280 600, 460 520 S 740 460, 780 550" />
            <path d="M-40 600 C 170 520, 290 670, 470 590 S 750 530, 780 620" />
          </svg>
        </div>

        <div className="auth-hero-content">
          <Brand onDark />
          <p className="eyebrow eyebrow-on-dark">Winter Hacks · local prototype</p>
          <h1 className="t-display auth-headline">Plan a trip everyone can actually agree on.</h1>
          <p className="auth-lede">
            Friends join a room, share private limits, compare feasible trips, vote on one plan, and repair it
            together when plans change.
          </p>
          <ul className="auth-points">
            <li>
              <span className="point-icon" aria-hidden="true">
                <Check size={14} strokeWidth={2.2} />
              </span>
              <span>Private budgets stay private. The group only sees a plan that fits.</span>
            </li>
            <li>
              <span className="point-icon" aria-hidden="true">
                <Check size={14} strokeWidth={2.2} />
              </span>
              <span>Compare a best fit and a cheaper alternative.</span>
            </li>
            <li>
              <span className="point-icon" aria-hidden="true">
                <Check size={14} strokeWidth={2.2} />
              </span>
              <span>Budget change or a cancellation? Repair the plan without starting over.</span>
            </li>
          </ul>
          <p className="auth-footnote">Sample rates are fictional. No bookings or payments are made.</p>
        </div>
      </section>

      <section className="auth-panel">
        <Card className="auth-card">
          <h2 className="auth-card-title">Sign in</h2>
          <p className="muted">Choose one of six local dev accounts. No password needed.</p>
          <ErrorNote>{error}</ErrorNote>
          {listLoading ? (
            <LoadingBlock label="Loading accounts…" />
          ) : (
            <div className="account-grid">
              {users.map((account) => {
                const busy = busyId === account.userId;
                return (
                  <button
                    key={account.userId}
                    type="button"
                    className="account-btn"
                    disabled={busyId !== null}
                    aria-busy={busy || undefined}
                    onClick={() => void choose(account.userId)}
                  >
                    <Avatar name={account.name} size="md" />
                    <span className="account-meta">
                      <strong>{account.name}</strong>
                      <small>{busy ? 'Signing in…' : 'Continue'}</small>
                    </span>
                    {busy ? (
                      <span className="spinner spinner-sm account-trail" aria-hidden="true" />
                    ) : (
                      <ArrowRight className="account-arrow" size={16} strokeWidth={1.75} aria-hidden="true" />
                    )}
                  </button>
                );
              })}
            </div>
          )}
          <p className="fine-print dev-shim-note">
            <ShieldCheck size={15} strokeWidth={1.75} aria-hidden="true" />
            <span>Dev shim: tokens mimic API Gateway JWT claims and live only in this tab's session storage.</span>
          </p>
        </Card>
      </section>
    </div>
  );
}
