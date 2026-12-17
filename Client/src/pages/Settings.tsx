import { useState, type FormEvent } from 'react';
import { ErrorNote, LoadingBlock, SuccessNote } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { api, errorText } from '../lib/api';

export default function Settings() {
  const { user, loading, signOut, updateUserName } = useAuth();
  const [name, setName] = useState(user?.name ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState('');

  if (loading && !user) return <LoadingBlock label="Loading your profile…" />;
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
    <div className="narrow stack-lg">
      <div>
        <h1>Settings</h1>
        <p className="muted">Your local dev profile and session for this tab.</p>
      </div>

      <section className="card">
        <div className="profile-row">
          <span className="avatar big" aria-hidden="true">{user.name.charAt(0).toUpperCase()}</span>
          <div>
            <h2>{user.name}</h2>
            <p className="muted small">
              Dev shim account · userId <code>{user.userId}</code> · scope <code>squadtrip/api</code>
            </p>
          </div>
        </div>
        <form className="stack" onSubmit={save}>
          <SuccessNote>{saved}</SuccessNote>
          <ErrorNote>{error}</ErrorNote>
          <label className="field">
            <span>Display name</span>
            <input
              type="text"
              value={name}
              maxLength={60}
              onChange={(event) => {
                setName(event.target.value);
                setSaved('');
              }}
            />
          </label>
          <div className="button-row">
            <button type="submit" className="btn primary" disabled={saving}>
              {saving ? 'Saving…' : 'Save profile'}
            </button>
          </div>
          <p className="fine-print">
            Dev shim only — every account's name is stored locally. Real Cognito profiles replace this at deploy.
          </p>
        </form>
      </section>

      <section className="card">
        <h2>Session &amp; privacy</h2>
        <p className="small muted">
          Your token lives in this tab's session storage, so two tabs can act as two accounts. Signing out clears the
          token, cached name and any pending invite secret, then reloads a clean sign-in page.
        </p>
        <div className="button-row">
          <button type="button" className="btn danger" onClick={signOut}>
            Sign out &amp; clear this tab
          </button>
        </div>
      </section>

      <section className="card">
        <h2>About this build</h2>
        <ul className="small muted plain-list">
          <li>Local-first v1: React client + Hono API on Bun with a JSON-file store and a dev JWT shim.</li>
          <li>All prices, routes and weather disruptions are fictional seeded samples. No bookings or payments.</li>
          <li>Preview requests never write: repairs, dates and weather simulations are read-only until a member saves, leaves or the organiser proposes.</li>
          <li>Money is stored as integer paise; rupees appear only on screen. Private answers and personal journeys never enter shared room responses or logs.</li>
        </ul>
      </section>
    </div>
  );
}
