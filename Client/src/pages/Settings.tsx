import { useState, type FormEvent } from 'react';
import { EyeOff, Info, LogOut, Sparkles, Wallet } from 'lucide-react';
import { PageHeader } from '../components/PageHeader';
import {
  Avatar,
  Button,
  Card,
  ErrorNote,
  Field,
  LoadingBlock,
  SuccessNote,
} from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { api, errorText } from '../lib/api';

const ABOUT_ITEMS = [
  {
    icon: Info,
    text: 'Local-first v1: React client + Hono API on Bun with a JSON-file store and a dev JWT shim.',
  },
  {
    icon: Sparkles,
    text: 'All prices, routes and weather disruptions are fictional seeded samples. No bookings or payments.',
  },
  {
    icon: EyeOff,
    text: 'Preview requests never write: repairs, dates and weather simulations are read-only until a member saves, leaves or the organiser proposes.',
  },
  {
    icon: Wallet,
    text: 'Money is stored as integer paise; rupees appear only on screen. Private answers and personal journeys never enter shared room responses or logs.',
  },
];

export default function Settings() {
  const { user, loading, signOut, updateUserName } = useAuth();
  const [name, setName] = useState(user?.name ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState('');

  if (loading && !user) {
    return (
      <div className="page-center">
        <LoadingBlock label="Loading your profile…" />
      </div>
    );
  }
  if (!user) return null;

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setSaved('');
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Name is required.');
      return;
    }
    if (trimmed.length > 60) {
      setError('Keep the name under 60 characters.');
      return;
    }
    setSaving(true);
    try {
      const updated = await api.patch<{ userId: string; name: string }>('/profile', { name: trimmed });
      updateUserName(updated.name);
      setName(updated.name);
      setSaved('Profile saved. Other members see your new name on the next refresh.');
    } catch (err) {
      setError(errorText(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="narrow stack-lg settings-page">
      <PageHeader
        eyebrow="Account"
        title="Settings"
        meta="Your local dev profile and session for this tab."
      />

      <Card className="settings-card">
        <h2>Profile</h2>
        <div className="profile-row">
          <Avatar name={user.name} size="xl" />
          <div>
            <h3 className="profile-name">{user.name}</h3>
            <p className="muted small profile-meta">
              Dev shim account · userId <code>{user.userId}</code> · scope <code>squadtrip/api</code>
            </p>
          </div>
        </div>
        <form className="stack" onSubmit={save}>
          <SuccessNote>{saved}</SuccessNote>
          <ErrorNote>{error}</ErrorNote>
          <Field label="Display name" hint="Shown to other members in rooms and activity.">
            <input
              type="text"
              value={name}
              maxLength={60}
              onChange={(event) => {
                setName(event.target.value);
                setSaved('');
              }}
            />
          </Field>
          <div className="button-row">
            <Button type="submit" variant="primary" loading={saving} loadingLabel="Saving…">
              Save profile
            </Button>
          </div>
          <p className="fine-print">
            Dev shim only — every account's name is stored locally. Real Cognito profiles replace this at deploy.
          </p>
        </form>
      </Card>

      <Card className="settings-card">
        <h2>Session and privacy</h2>
        <p className="small muted">
          Your token lives in this tab's session storage, so two tabs can act as two accounts. Signing out clears the
          token, cached name and any pending invite secret, then reloads a clean sign-in page.
        </p>
        <div className="button-row">
          <Button variant="danger" icon={LogOut} onClick={signOut}>
            Sign out and clear this tab
          </Button>
        </div>
      </Card>

      <Card className="settings-card">
        <h2>About this build</h2>
        <ul className="about-list">
          {ABOUT_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <li key={item.text}>
                <span className="about-icon" aria-hidden="true">
                  <Icon size={18} strokeWidth={1.75} />
                </span>
                <span className="small muted">{item.text}</span>
              </li>
            );
          })}
        </ul>
      </Card>
    </div>
  );
}
