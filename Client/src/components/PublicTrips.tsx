import { useEffect, useState } from 'react';
import { Compass } from 'lucide-react';
import type { PublicTrip } from '../../../Shared/types';
import { api, errorText } from '../lib/api';
import { formatDateRange } from '../lib/format';
import { Button, ErrorNote, LoadingBlock } from './ui';

export function PublicTrips() {
  const [trips, setTrips] = useState<PublicTrip[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    api.get<{ trips: PublicTrip[] }>('/rooms/public')
      .then(data => { if (active) setTrips(data.trips); })
      .catch(err => { if (active) setError(errorText(err)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [attempt]);

  return (
    <section className="passage-public-trips" aria-label="Public trips">
      <h3>Public trips</h3>
      {loading ? <LoadingBlock label="Finding trips…" /> : error ? (
        <><ErrorNote>{error}</ErrorNote><Button variant="subtle" size="sm" onClick={() => setAttempt(n => n + 1)}>Retry</Button></>
      ) : trips.length ? trips.map(trip => (
        <div className="passage-place" key={trip.roomId}>
          <strong>{trip.name}</strong>
          <p className="muted small">{formatDateRange(trip.startDate, trip.endDate)} · {trip.destination || 'Any destination'} · {trip.memberCount} of {trip.size} joined</p>
          <p className="small">Ask the organiser for an invite to join.</p>
        </div>
      )) : <div className="passage-empty">
        <Compass size={28} strokeWidth={1.65} aria-hidden="true" />
        <div><strong>No public trips yet</strong><p className="muted small">Start an adventure or explore the destination ideas below.</p></div>
      </div>}
    </section>
  );
}
