import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import type { AgreementSharedView, PersonalJourney, RoomMeView, RoomView } from '../../../Shared/types';
import { ErrorNote, InfoNote, LoadingBlock, StatusBadge, SuccessNote } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { api, errorText, isNotFound } from '../lib/api';
import {
  formatDateRange,
  formatDateTime,
  formatLegDateTime,
  formatLongDate,
  formatPaise,
  modeLabel,
} from '../lib/format';
import { fetchRoomAndMe } from '../lib/roomData';

function buildSafeSummary(room: RoomView, agreement: AgreementSharedView): string {
  return [
    `${room.name} — ${agreement.destinationName}`,
    formatDateRange(agreement.startDate, agreement.endDate),
    `Approved by ${agreement.shared.approvals} of ${room.memberCount} travellers`,
    `Meeting point: ${agreement.shared.meetingPoint}`,
    'Agreed activities:',
    ...agreement.shared.activities.map((activity) => `• ${activity}`),
    'Schedule:',
    ...agreement.shared.schedule.map((line) => `• ${line}`),
    'Rates are fictional samples. No reservations have been made.',
  ].join('\n');
}

export default function Itinerary() {
  const { roomId = '' } = useParams();
  const { user } = useAuth();
  const [room, setRoom] = useState<RoomView | null>(null);
  const [me, setMe] = useState<RoomMeView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<{ notFound: boolean; message: string } | null>(null);
  const [notice, setNotice] = useState('');

  const load = useCallback(
    async (showSpinner: boolean) => {
      if (showSpinner) setLoading(true);
      try {
        // fetchRoomAndMe refetches both views when their revisions differ.
        const data = await fetchRoomAndMe(roomId);
        setRoom(data.room);
        setMe(data.me);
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
    },
    [roomId],
  );

  useEffect(() => {
    void load(true);
  }, [load]);

  useEffect(() => {
    const onFocus = () => void load(false);
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [load]);

  if (loading && !room) return <LoadingBlock label="Loading itinerary…" />;
  if (error) {
    return (
      <div className="narrow">
        <div className="card">
          <h2>{error.notFound ? 'Trip unavailable' : 'Could not load the itinerary'}</h2>
          <ErrorNote>{error.message}</ErrorNote>
          <Link className="btn subtle" to="/">
            Back to My trips
          </Link>
        </div>
      </div>
    );
  }
  if (!room) return null;

  const agreement = room.agreement;
  const myJourney = me?.agreement ?? null;
  const isReview = room.status === 'review';
  const lastHistory = room.history[room.history.length - 1];
  const revisionMismatch = Boolean(me && room.revision !== me.revision);

  const copySafeSummary = async (source: AgreementSharedView) => {
    const text = buildSafeSummary(room, source);
    try {
      await navigator.clipboard.writeText(text);
      setNotice('Safe summary copied. It includes only the shared plan — never personal journeys or costs.');
    } catch {
      setNotice('Could not copy automatically. Your browser blocked clipboard access.');
    }
  };

  const shareSafeSummary = async (source: AgreementSharedView) => {
    const text = buildSafeSummary(room, source);
    const nav = navigator as Navigator & { share?: (data: { title?: string; text?: string }) => Promise<void> };
    if (typeof nav.share === 'function') {
      try {
        await nav.share({ title: `${room.name} — shared plan`, text });
        return;
      } catch (err) {
        if ((err as DOMException | undefined)?.name === 'AbortError') return;
      }
    }
    await copySafeSummary(source);
  };

  return (
    <div className="stack-lg">
      <div className="page-head">
        <div>
          <Link className="back-link" to={`/rooms/${room.roomId}`}>
            ← {room.name}
          </Link>
          <div className="title-row">
            <h1>{isReview ? 'Itinerary under review' : 'Final itinerary'}</h1>
            <StatusBadge status={room.status} />
          </div>
          <p className="muted">
            {room.name} · revision {room.revision}
          </p>
        </div>
        <div className="page-actions">
          <button type="button" className="btn subtle" onClick={() => void load(true)} disabled={loading}>
            {loading ? 'Refreshing…' : 'Refresh'}
          </button>
        </div>
      </div>

      <SuccessNote>{notice}</SuccessNote>
      <ErrorNote>
        {revisionMismatch
          ? 'Another update just landed — tap Refresh to sync the shared plan and your journey together.'
          : ''}
      </ErrorNote>

      {isReview ? (
        <>
          <section className="card status-banner status-card-review">
            <h2>Previous schedule is historical</h2>
            <p className="muted">
              A change moved this trip to review. The last approved plan is kept below as history and will not be
              replaced until the group approves a new version. No reservations have been made.
            </p>
            <div className="button-row">
              <Link className="btn primary" to={`/rooms/${room.roomId}/changes`}>
                Review changes
              </Link>
              <Link className="btn subtle" to={`/rooms/${room.roomId}/history`}>
                Trip history
              </Link>
            </div>
          </section>
          {lastHistory ? (
            <div className="itinerary-grid">
              <section className="card historical-card">
                <span className="badge tone-historical">Historical plan</span>
                <h2>{lastHistory.destinationName}</h2>
                <p className="muted">
                  {formatDateRange(lastHistory.startDate, lastHistory.endDate)} · approved by{' '}
                  {lastHistory.shared.approvals} travellers
                </p>
                <h3>Shared schedule</h3>
                <ol className="schedule-list">
                  {lastHistory.shared.schedule.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ol>
                <h3>Meeting point</h3>
                <p className="small">{lastHistory.shared.meetingPoint}</p>
                <h3>Agreed activities</h3>
                <div className="chips">
                  {lastHistory.shared.activities.map((activity) => (
                    <span key={activity} className="chip">
                      {activity}
                    </span>
                  ))}
                </div>
                <div className="button-row">
                  <button type="button" className="btn subtle small" onClick={() => void copySafeSummary(lastHistory)}>
                    Copy safe summary
                  </button>
                </div>
              </section>
              <section className="card private-card">
                <div className="card-head">
                  <h2>My previous journey</h2>
                  <span className="muted small">Private to you · historical</span>
                </div>
                {me?.previous ? (
                  <>
                    <div className="estimate-top big">
                      <span>Total for you</span>
                      <strong>{formatPaise(me.previous.totalPaise)}</strong>
                    </div>
                    <ul className="breakdown">
                      {me.previous.breakdown.map((item) => (
                        <li key={item.label}>
                          <span>{item.label}</span>
                          <span>{formatPaise(item.paise)}</span>
                        </li>
                      ))}
                    </ul>
                    <JourneyLegs personal={me.previous.personal} />
                    <p className="fine-print">
                      Your saved budget is {formatPaise(me.previous.budgetPaise)}
                      {me.previous.shortfallPaise > 0
                        ? ` — this is ${formatPaise(me.previous.shortfallPaise)} over it.`
                        : ' — within it.'}
                    </p>
                  </>
                ) : (
                  <p className="muted small">No personal estimate is stored for you on the previous plan.</p>
                )}
              </section>
            </div>
          ) : null}
        </>
      ) : agreement ? (
        <>
          <div className="itinerary-grid">
            <section className="card">
              <div className="card-head">
                <div>
                  <span className="badge tone-best">Confirmed</span>
                  <h2 className="itinerary-title">{agreement.destinationName}</h2>
                  <p className="muted">
                    {formatDateRange(agreement.startDate, agreement.endDate)} · {room.name}
                  </p>
                </div>
              </div>

              <div className="itinerary-block">
                <h3>Meeting point</h3>
                <p className="small">{agreement.shared.meetingPoint}</p>
              </div>

              <div className="itinerary-block">
                <h3>Shared schedule</h3>
                <ol className="schedule-list">
                  {agreement.shared.schedule.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ol>
              </div>

              <div className="itinerary-block">
                <h3>Agreed activities</h3>
                <div className="chips">
                  {agreement.shared.activities.map((activity) => (
                    <span key={activity} className="chip">
                      {activity}
                    </span>
                  ))}
                </div>
              </div>

              <p className="small">
                <strong>
                  {agreement.shared.approvals} of {room.memberCount} travellers approved
                </strong>{' '}
                · accepted {formatDateTime(agreement.acceptedAt)} (revision {agreement.acceptedRevision})
              </p>
              <p className="fine-print">
                Every member sees this same shared plan. Rates are fictional samples and no reservations have been
                made.
              </p>

              <div className="button-row">
                <button type="button" className="btn secondary small" onClick={() => void copySafeSummary(agreement)}>
                  Copy safe summary
                </button>
                <button type="button" className="btn subtle small" onClick={() => void shareSafeSummary(agreement)}>
                  Share safe summary
                </button>
              </div>
              <p className="fine-print">Safe summary contains only shared fields — never personal journeys or costs.</p>
            </section>

            <section className="card private-card">
              <div className="card-head">
                <h2>My journey</h2>
                <span className="muted small">Private to {user?.name ?? 'you'}</span>
              </div>
              {myJourney ? (
                <>
                  <div className="estimate-top big">
                    <span>Your estimated spend</span>
                    <strong>{formatPaise(myJourney.totalPaise)}</strong>
                  </div>
                  <JourneyLegs personal={myJourney.personal} />
                  <h3>Cost breakdown</h3>
                  <ul className="breakdown">
                    {myJourney.breakdown.map((item) => (
                      <li key={item.label}>
                        <span>{item.label}</span>
                        <span>{formatPaise(item.paise)}</span>
                      </li>
                    ))}
                  </ul>
                  <p className="fine-print">
                    Your budget: {formatPaise(myJourney.budgetPaise)}
                    {myJourney.shortfallPaise > 0
                      ? ` · ${formatPaise(myJourney.shortfallPaise)} over`
                      : ` · ${formatPaise(myJourney.budgetLeftPaise)} left`}
                    . Fictional sample estimate. No one else can see this section.
                  </p>
                </>
              ) : (
                <p className="muted small">No personal journey is recorded for you on this agreement.</p>
              )}
            </section>
          </div>

          <InfoNote>
            No reservations have been made. If someone edits their preferences later, this schedule is marked
            historical until another vote passes.
          </InfoNote>
        </>
      ) : (
        <section className="card empty-state">
          <h2>No confirmed itinerary yet</h2>
          <p className="muted">
            {room.status === 'voting'
              ? 'The group is voting on a proposal. The itinerary appears once every active member approves.'
              : room.status === 'review'
                ? 'The trip needs review before a new itinerary is confirmed.'
                : 'Once everyone replies, the organiser proposes a trip and the group approves it.'}
          </p>
          <div className="button-row">
            <Link className="btn primary" to={`/rooms/${room.roomId}`}>
              Back to room
            </Link>
            {room.status === 'voting' ? (
              <Link className="btn subtle" to={`/rooms/${room.roomId}/vote`}>
                Open vote
              </Link>
            ) : null}
          </div>
        </section>
      )}

      {room.history.length > 0 && !isReview ? (
        <section className="card action-card">
          <h3>Earlier agreements</h3>
          <p className="small muted">
            {room.history.length} historical snapshot{room.history.length === 1 ? '' : 's'} are kept in trip history
            and are not current.
          </p>
          <Link className="btn subtle small" to={`/rooms/${room.roomId}/history`}>
            View trip history
          </Link>
        </section>
      ) : null}
    </div>
  );
}

function JourneyLegs({ personal }: { personal: PersonalJourney }) {
  return (
    <>
      <h3>Travel legs</h3>
      <ul className="leg-list">
        {personal.travelLegs.map((leg, index) => (
          <li key={index}>
            <strong>
              {leg.from} → {leg.to}
            </strong>{' '}
            <span className="muted small">
              {modeLabel(leg.mode)} · {formatLegDateTime(leg.depart)} to {formatLegDateTime(leg.arrive)}
            </span>
          </li>
        ))}
      </ul>
      <p className="small">
        <strong>Return deadline:</strong> {formatLongDate(personal.returnDeadline)}
      </p>
    </>
  );
}
