import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import type { AgreementSharedView, RoomView } from '../../../Shared/types';
import { ErrorNote, InfoNote, LoadingBlock, StatusBadge } from '../components/ui';
import { api, errorText, isNotFound } from '../lib/api';
import { formatDateRange, formatDateTime } from '../lib/format';

function AgreementCard({ agreement, current }: { agreement: AgreementSharedView; current: boolean }) {
  return (
    <article className={`card agreement-card ${current ? '' : 'historical-card'}`}>
      <div className="card-head">
        <div>
          <span className={`badge ${current ? 'tone-best' : 'tone-historical'}`}>{current ? 'Current' : 'Historical'}</span>
          <h3>{agreement.destinationName}</h3>
          <p className="muted small">{formatDateRange(agreement.startDate, agreement.endDate)}</p>
        </div>
        <div className="right-meta">
          <strong>{agreement.shared.approvals} approvals</strong>
          <span className="muted small">
            Accepted {formatDateTime(agreement.acceptedAt)} · revision {agreement.acceptedRevision}
          </span>
        </div>
      </div>
      <p className="small">
        <strong>Meeting point:</strong> {agreement.shared.meetingPoint}
      </p>
      <div className="chips">
        {agreement.shared.activities.map((activity) => (
          <span key={activity} className="chip subtle">
            {activity}
          </span>
        ))}
      </div>
      <details className="history-details">
        <summary>View shared schedule</summary>
        <ol className="schedule-list">
          {agreement.shared.schedule.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ol>
      </details>
      {!current ? <p className="fine-print">Superseded snapshot — kept for reference. No personal costs are stored in history.</p> : null}
    </article>
  );
}

export default function History() {
  const { roomId = '' } = useParams();
  const [room, setRoom] = useState<RoomView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<{ notFound: boolean; message: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.get<RoomView>(`/rooms/${roomId}`);
      setRoom(data);
      setError(null);
    } catch (err) {
      if (isNotFound(err)) {
        setError({ notFound: true, message: 'You are not a member of this trip, or the room no longer exists.' });
      } else {
        setError({ notFound: false, message: errorText(err) });
      }
    } finally {
      setLoading(false);
    }
  }, [roomId]);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading && !room) return <LoadingBlock label="Loading trip history…" />;
  if (error) {
    return (
      <div className="narrow">
        <div className="card">
          <h2>{error.notFound ? 'Trip unavailable' : 'Could not load history'}</h2>
          <ErrorNote>{error.message}</ErrorNote>
          <Link className="btn subtle" to="/">
            Back to My trips
          </Link>
        </div>
      </div>
    );
  }
  if (!room) return null;

  const historyNewestFirst = [...room.history].reverse();

  return (
    <div className="stack-lg">
      <div className="page-head">
        <div>
          <Link className="back-link" to={`/rooms/${room.roomId}`}>
            ← {room.name}
          </Link>
          <div className="title-row">
            <h1>Trip history</h1>
            <StatusBadge status={room.status} />
          </div>
          <p className="muted">
            {room.name} · {formatDateRange(room.startDate, room.endDate)}
          </p>
        </div>
        <div className="page-actions">
          <button type="button" className="btn subtle" onClick={() => void load()} disabled={loading}>
            {loading ? 'Refreshing…' : 'Refresh'}
          </button>
        </div>
      </div>

      <InfoNote>
        Shared history only. Every member sees the same events and old agreement snapshots; budgets and personal
        journeys never appear here.
      </InfoNote>

      <section className="card">
        <div className="card-head">
          <h2>Agreements</h2>
          <span className="muted small">
            {room.agreement ? 1 : 0} current · {room.history.length} historical
          </span>
        </div>
        <div className="stack">
          {room.agreement ? <AgreementCard agreement={room.agreement} current /> : null}
          {historyNewestFirst.map((agreement) => (
            <AgreementCard key={agreement.agreementId} agreement={agreement} current={false} />
          ))}
          {!room.agreement && room.history.length === 0 ? (
            <p className="muted small">No agreements yet. The first approved plan will appear here.</p>
          ) : null}
        </div>
      </section>

      <section className="card">
        <div className="card-head">
          <h2>Trip events</h2>
          <span className="muted small">{room.events.length} events</span>
        </div>
        {room.events.length === 0 ? (
          <p className="muted small">No activity yet.</p>
        ) : (
          <ol className="timeline">
            {[...room.events].reverse().map((event, index) => (
              <li key={`${event.at}-${index}`}>
                <span className="timeline-dot" aria-hidden="true" />
                <div>
                  <p className="small">{event.summary}</p>
                  <span className="muted small">
                    {formatDateTime(event.at)} · {event.type}
                  </span>
                </div>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}
