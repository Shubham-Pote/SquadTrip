import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { ChevronDown, MapPin, RefreshCw } from 'lucide-react';
import type { AgreementSharedView, RoomView } from '../../../Shared/types';
import { EventIcon } from '../components/EventIcon';
import { PageHeader } from '../components/PageHeader';
import { ScheduleTimeline } from '../components/ScheduleTimeline';
import {
  Button,
  Card,
  ErrorNote,
  LoadingBlock,
  StatusBadge,
  ToneBadge,
} from '../components/ui';
import { api, errorText, isNotFound } from '../lib/api';
import { formatDateRange, formatDateTime } from '../lib/format';

function AgreementCard({ agreement, current }: { agreement: AgreementSharedView; current: boolean }) {
  return (
    <article className={`agreement-card ${current ? 'agreement-current' : 'agreement-historical'}`}>
      <div className="agreement-head">
        <div>
          <ToneBadge tone={current ? 'best' : 'historical'}>{current ? 'Current' : 'Historical'}</ToneBadge>
          <h3 className="agreement-destination">{agreement.destinationName}</h3>
          <p className="muted small">{formatDateRange(agreement.startDate, agreement.endDate)}</p>
        </div>
        <div className="right-meta">
          <strong>{agreement.shared.approvals} approvals</strong>
          <span className="muted small">
            Accepted {formatDateTime(agreement.acceptedAt)} · revision {agreement.acceptedRevision}
          </span>
        </div>
      </div>

      <div className="meeting-row compact-meeting">
        <span className="row-icon" aria-hidden="true">
          <MapPin size={16} strokeWidth={1.75} />
        </span>
        <div>
          <span className="fact-label">Meeting point</span>
          <strong>{agreement.shared.meetingPoint}</strong>
        </div>
      </div>

      <div className="chips">
        {agreement.shared.activities.map((activity) => (
          <span key={activity} className={current ? 'chip' : 'chip chip-subtle'}>
            {activity}
          </span>
        ))}
      </div>

      <details className="history-details">
        <summary>
          <span>View shared schedule</span>
          <ChevronDown className="details-chevron" size={16} strokeWidth={1.75} aria-hidden="true" />
        </summary>
        <ScheduleTimeline lines={agreement.shared.schedule} />
      </details>

      {!current ? (
        <p className="fine-print">Superseded snapshot · no personal costs stored here.</p>
      ) : null}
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

  if (loading && !room) {
    return (
      <div className="page-center">
        <LoadingBlock label="Loading trip history…" />
      </div>
    );
  }
  if (error) {
    return (
      <div className="narrow">
        <Card>
          <h2>{error.notFound ? 'Trip unavailable' : 'Could not load history'}</h2>
          <ErrorNote>{error.message}</ErrorNote>
          <Button variant="subtle" to="/trips">
            Back to My trips
          </Button>
        </Card>
      </div>
    );
  }
  if (!room) return null;

  const historyNewestFirst = [...room.history].reverse();

  return (
    <div className="stack-lg history-page">
      <PageHeader
        back={{ to: `/rooms/${room.roomId}`, label: room.name }}
        title="Trip history"
        badge={<StatusBadge status={room.status} />}
        meta={
          <>
            {room.name} · {formatDateRange(room.startDate, room.endDate)}
          </>
        }
        actions={
          <Button
            variant="subtle"
            size="sm"
            icon={RefreshCw}
            onClick={() => void load()}
            loading={loading}
            loadingLabel="Refreshing…"
          >
            Refresh
          </Button>
        }
      />

      <Card className="info-card info-card-wide">
        <p className="small muted">
          Shared history only. Every member sees the same events and old agreement snapshots; budgets and personal
          journeys never appear here.
        </p>
      </Card>

      <div className="history-layout">
        <Card className="history-agreements-card">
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
        </Card>

        <Card className="history-events-card">
          <div className="card-head">
            <h2>Trip events</h2>
            <span className="muted small">{room.events.length} events</span>
          </div>
          {room.events.length === 0 ? (
            <p className="muted small">No activity yet.</p>
          ) : (
            <ol className="timeline event-timeline">
              {[...room.events].reverse().map((event, index) => (
                <li key={`${event.at}-${index}`} className="event-row">
                  <EventIcon type={event.type} />
                  <div className="timeline-content">
                    <p className="small">{event.summary}</p>
                    <span className="event-meta muted">
                      {formatDateTime(event.at)} · {event.type}
                    </span>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </Card>
      </div>
    </div>
  );
}
