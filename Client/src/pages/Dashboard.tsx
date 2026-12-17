import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, Link2, Plus, RefreshCw, Users } from 'lucide-react';
import type { RoomSummary } from '../../../Shared/types';
import { PageHeader } from '../components/PageHeader';
import { TripCard } from '../components/TripCard';
import { Button, Card, ErrorNote, Field, Skeleton } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { api, errorText } from '../lib/api';
import { setPendingInvite } from '../lib/session';

const STEPS = [
  { icon: Users, title: 'Reply privately', copy: 'Everyone shares limits only they can see.' },
  { icon: CheckCircle2, title: 'Compare and pick', copy: 'See best fit and cheaper options with your share.' },
  { icon: Link2, title: 'Approve and go', copy: 'Vote together, then get the shared itinerary.' },
];

export default function Dashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [rooms, setRooms] = useState<RoomSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [linkInput, setLinkInput] = useState('');
  const [linkError, setLinkError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      const data = await api.get<{ rooms: RoomSummary[] }>('/rooms');
      setRooms(data.rooms);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    const onFocus = () => void load();
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [load]);

  const openInviteLink = (event: FormEvent) => {
    event.preventDefault();
    setLinkError('');
    const raw = linkInput.trim();
    if (!raw) {
      setLinkError('Paste the invite link a friend sent you.');
      return;
    }
    try {
      const url = new URL(raw, window.location.origin);
      const match = /^\/join\/([^/]+)\/?$/.exec(url.pathname);
      const secret = new URLSearchParams(url.hash.replace(/^#/, '')).get('invite');
      if (!match || !secret) {
        setLinkError('That does not look like a SquadTrip invite link (expected /join/<room>#invite=<secret>).');
        return;
      }
      const roomId = decodeURIComponent(match[1]);
      setPendingInvite({ roomId, secret });
      setLinkInput('');
      navigate(`/join/${encodeURIComponent(roomId)}`);
    } catch {
      setLinkError('That does not look like a valid invite link.');
    }
  };

  const header = (
    <PageHeader
      eyebrow={`Hi ${user?.name ?? ''}`}
      title="My trips"
      meta="Create a room, invite friends, and settle on one plan together."
      actions={
        <>
          <Button variant="subtle" size="sm" icon={RefreshCw} onClick={() => void load()}>
            Refresh
          </Button>
          <Button to="/rooms/new" variant="primary" icon={Plus}>
            Create a trip
          </Button>
        </>
      }
    />
  );

  return (
    <div className="stack-lg dashboard-page">
      {header}
      <ErrorNote>{error}</ErrorNote>

      <Card className="start-join-card">
        <div className="start-join-col start-join-start">
          <p className="eyebrow">Start a trip</p>
          <h2>Set the dates. Invite your squad.</h2>
          <p className="muted">
            You'll be the organiser. Everyone adds private preferences, then you compare trips that fit everyone and
            vote on one.
          </p>
          <Button to="/rooms/new" variant="primary" icon={Plus}>
            Create a trip
          </Button>
        </div>
        <div className="start-join-col start-join-invite">
          <p className="eyebrow">Join a trip</p>
          <h3>Have an invite link?</h3>
          <p className="muted small">Paste it here to join a friend's room.</p>
          <form className="invite-open-form" onSubmit={openInviteLink} noValidate>
            <Field label="Invite link" error={linkError} className="invite-open-field">
              <input
                type="text"
                placeholder="http://localhost:5173/join/rm_…#invite=…"
                value={linkInput}
                onChange={(event) => setLinkInput(event.target.value)}
              />
            </Field>
            <Button type="submit" variant="secondary" className="invite-open-btn">
              Open invite
            </Button>
          </form>
        </div>
      </Card>

      {loading ? (
        <div className="trip-grid" aria-hidden="true">
          {[0, 1].map((item) => (
            <div key={item} className="card trip-card-skeleton">
              <Skeleton block />
              <Skeleton lines={3} />
            </div>
          ))}
        </div>
      ) : rooms.length === 0 ? (
        <>
          <p className="muted empty-flow-note">No trips yet. Start one above, or open an invite link a friend sent you.</p>
          <ol className="explainer-strip" aria-label="How SquadTrip works">
            {STEPS.map((step) => {
              const Icon = step.icon;
              return (
                <li key={step.title} className="explainer-step">
                  <span className="explainer-icon" aria-hidden="true">
                    <Icon size={18} strokeWidth={1.75} />
                  </span>
                  <div>
                    <strong>{step.title}</strong>
                    <p className="muted small">{step.copy}</p>
                  </div>
                </li>
              );
            })}
          </ol>
        </>
      ) : (
        <div className="trip-grid">
          {rooms.map((room, index) => (
            <TripCard key={room.roomId} room={room} featured={index === 0} />
          ))}
        </div>
      )}
    </div>
  );
}
