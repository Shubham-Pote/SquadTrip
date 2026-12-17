import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { RoomSummary } from '../../../Shared/types';
import { ErrorNote, LoadingBlock, StatusBadge } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { api, errorText } from '../lib/api';
import { formatDateRange, formatDateTime } from '../lib/format';
import { setPendingInvite } from '../lib/session';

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

  return (
    <div className="stack-lg">
      <div className="page-head">
        <div>
          <p className="eyebrow">Hi {user?.name}</p>
          <h1>My trips</h1>
          <p className="muted">Create a room, invite friends, and settle on one plan together.</p>
        </div>
        <div className="page-actions">
          <button type="button" className="btn subtle" onClick={() => void load()}>
            Refresh
          </button>
          <Link className="btn primary" to="/rooms/new">
            + Create a trip
          </Link>
        </div>
      </div>

      <ErrorNote>{error}</ErrorNote>

      <section className="card join-link-card">
        <div>
          <h3>Have an invite link?</h3>
          <p className="muted small">Paste it here to join a friend's room.</p>
        </div>
        <form className="join-link-form" onSubmit={openInviteLink}>
          <input
            type="text"
            placeholder="http://localhost:5173/join/rm_…#invite=…"
            value={linkInput}
            onChange={(event) => setLinkInput(event.target.value)}
          />
          <button type="submit" className="btn secondary">
            Open invite
          </button>
        </form>
        {linkError ? <p className="field-error">{linkError}</p> : null}
      </section>

      {loading ? (
        <LoadingBlock label="Loading your trips…" />
      ) : rooms.length === 0 ? (
        <section className="card empty-state">
          <h3>No trips yet</h3>
          <p className="muted">
            Start a room for your group. Everyone adds private preferences, then you compare trips that fit
            everyone.
          </p>
          <Link className="btn primary" to="/rooms/new">
            Create your first trip
          </Link>
        </section>
      ) : (
        <div className="trip-grid">
          {rooms.map((room) => (
            <Link key={room.roomId} to={`/rooms/${room.roomId}`} className="trip-card card">
              <div className="trip-card-top">
                <div>
                  <h3>{room.name}</h3>
                  <p className="muted small">
                    {formatDateRange(room.startDate, room.endDate)}
                    {room.destination ? ` · ${room.destination}` : ''}
                  </p>
                </div>
                <StatusBadge status={room.status} />
              </div>
              <div className="trip-card-bottom">
                <span className="small">
                  <strong>
                    {room.memberCount} of {room.size}
                  </strong>{' '}
                  joined · <strong>{room.replyCount}</strong> replied
                </span>
                <span className="muted small">
                  {room.role === 'organiser' ? 'Organiser · ' : ''}Updated {formatDateTime(room.updatedAt)}
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
