import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { CheckCircle2, Copy, History, Map, MapPin, RefreshCw, TriangleAlert, Users } from 'lucide-react';
import type { AgreementSharedView, RoomMeView, RoomView } from '../../../Shared/types';
import { DestinationCover } from '../components/DestinationCover';
import { JourneyRail } from '../components/JourneyRail';
import { JourneyTicket } from '../components/JourneyTicket';
import { PageHeader } from '../components/PageHeader';
import { SafeSummaryActions } from '../components/SafeSummaryActions';
import { ScheduleTimeline } from '../components/ScheduleTimeline';
import {
  Button,
  Card,
  EmptyState,
  ErrorNote,
  InfoNote,
  LoadingBlock,
  Note,
  StatusBadge,
  SuccessNote,
  ToneBadge,
} from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { api, errorText, isNotFound } from '../lib/api';
import { formatDateRange, formatDateTime } from '../lib/format';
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
  const [noticeIsError, setNoticeIsError] = useState(false);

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

  if (loading && !room) {
    return (
      <div className="page-center">
        <LoadingBlock label="Loading itinerary…" />
      </div>
    );
  }
  if (error) {
    return (
      <div className="narrow stack">
        <Card>
          <h2>{error.notFound ? 'Trip unavailable' : 'Could not load the itinerary'}</h2>
          <ErrorNote>{error.message}</ErrorNote>
          <Button variant="subtle" to="/trips">
            Back to My trips
          </Button>
        </Card>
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
      setNoticeIsError(false);
    } catch {
      setNotice('Could not copy automatically. Your browser blocked clipboard access.');
      setNoticeIsError(true);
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
    <div className="stack-lg itinerary-page">
      <PageHeader
        back={{ to: `/rooms/${room.roomId}`, label: room.name }}
        title={isReview ? 'Itinerary under review' : 'Final itinerary'}
        badge={<StatusBadge status={room.status} />}
        meta={
          <>
            {room.name} · Revision {room.revision}
          </>
        }
        actions={
          <Button
            variant="subtle"
            size="sm"
            icon={RefreshCw}
            onClick={() => void load(true)}
            loading={loading}
            loadingLabel="Refreshing…"
          >
            Refresh
          </Button>
        }
      />

      <JourneyRail status={room.status} hasHistory={room.history.length > 0} />

      <div aria-live="polite" className="notice-stack">
        {noticeIsError ? <ErrorNote>{notice}</ErrorNote> : <SuccessNote>{notice}</SuccessNote>}
      </div>
      {revisionMismatch ? (
        <Note variant="warning">
          Another update just landed. Refresh to sync the shared plan and your journey together.
        </Note>
      ) : null}

      {isReview ? (
        <>
          <Card className="status-banner tone-danger">
            <div className="status-banner-main">
              <span className="status-icon" aria-hidden="true">
                <TriangleAlert size={22} strokeWidth={1.75} />
              </span>
              <div className="status-banner-text">
                <h2>Previous schedule is historical</h2>
                <p className="muted">
                  A change moved this trip to review. The last approved plan is kept below as history and will not be
                  replaced until the group approves a new version. No reservations have been made.
                </p>
              </div>
            </div>
            <div className="banner-actions">
              <Button to={`/rooms/${room.roomId}/changes`} variant="primary">
                Review changes
              </Button>
              <Button to={`/rooms/${room.roomId}/history`} variant="subtle">
                Trip history
              </Button>
            </div>
          </Card>

          {lastHistory ? (
            <div className="workspace-grid itinerary-workspace">
              <div className="workspace-main">
                <Card tone="historical" className="historical-plan-card">
                  <ToneBadge tone="historical">Historical plan</ToneBadge>
                  <h2 className="itinerary-title">{lastHistory.destinationName}</h2>
                  <p className="muted">
                    {formatDateRange(lastHistory.startDate, lastHistory.endDate)} · approved by{' '}
                    {lastHistory.shared.approvals} travellers
                  </p>

                  <div className="meeting-row">
                    <span className="row-icon" aria-hidden="true">
                      <MapPin size={18} strokeWidth={1.75} />
                    </span>
                    <div>
                      <span className="fact-label">Meeting point</span>
                      <strong>{lastHistory.shared.meetingPoint}</strong>
                    </div>
                  </div>

                  <div className="itinerary-block">
                    <h3>Shared schedule</h3>
                    <ScheduleTimeline lines={lastHistory.shared.schedule} />
                  </div>

                  <div className="itinerary-block">
                    <h3>Agreed activities</h3>
                    <div className="chips">
                      {lastHistory.shared.activities.map((activity) => (
                        <span key={activity} className="chip chip-subtle">
                          {activity}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="button-row">
                    <Button variant="secondary" size="sm" icon={Copy} onClick={() => void copySafeSummary(lastHistory)}>
                      Copy safe summary
                    </Button>
                  </div>
                  <p className="fine-print">Superseded snapshot · kept for reference. No personal costs are stored here.</p>
                </Card>
              </div>
              <aside className="workspace-rail">
                <JourneyTicket
                  journey={me?.previous ?? null}
                  personName={user?.name}
                  historical
                  emptyText="No personal estimate is stored for you on the previous plan."
                />
              </aside>
            </div>
          ) : (
            <Card className="state-card">
              <EmptyState icon={History} tone="historical" title="No previous schedule saved">
                <p>The last approved plan will appear in history once one exists.</p>
              </EmptyState>
            </Card>
          )}
        </>
      ) : agreement ? (
        <>
          <div className="workspace-grid itinerary-workspace">
            <div className="workspace-main">
              <Card className="hero-card">
                <DestinationCover
                  destinationId={agreement.destinationId}
                  name={agreement.destinationName}
                  size="hero"
                  titleAs="h2"
                  badge={
                    <ToneBadge tone="best" icon={CheckCircle2}>
                      Confirmed
                    </ToneBadge>
                  }
                  meta={
                    <>
                      <span>{formatDateRange(agreement.startDate, agreement.endDate)}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {agreement.shared.approvals} of {room.memberCount} travellers approved
                      </span>
                    </>
                  }
                />
              </Card>

              <Card className="shared-details-card">
                <div className="shared-label">
                  <Users size={14} strokeWidth={1.75} aria-hidden="true" />
                  <span>Shared with everyone in the room</span>
                </div>
                <h2>Shared plan</h2>

                <div className="meeting-row">
                  <span className="row-icon" aria-hidden="true">
                    <MapPin size={18} strokeWidth={1.75} />
                  </span>
                  <div>
                    <span className="fact-label">Meeting point</span>
                    <strong>{agreement.shared.meetingPoint}</strong>
                  </div>
                </div>

                <div className="itinerary-block">
                  <h3>Shared schedule</h3>
                  <ScheduleTimeline lines={agreement.shared.schedule} />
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

                <div className="approval-summary">
                  <CheckCircle2 size={18} strokeWidth={1.75} aria-hidden="true" />
                  <p className="small">
                    <strong>
                      {agreement.shared.approvals} of {room.memberCount} travellers approved
                    </strong>{' '}
                    · accepted {formatDateTime(agreement.acceptedAt)} (revision {agreement.acceptedRevision})
                  </p>
                </div>

                <p className="fine-print">
                  Every member sees this same shared plan. Rates are fictional samples and no reservations have been
                  made.
                </p>
              </Card>
            </div>

            <aside className="workspace-rail">
              <JourneyTicket
                journey={myJourney}
                personName={user?.name}
                emptyText="No personal journey is recorded for you on this agreement."
              />
              <SafeSummaryActions
                onCopy={() => void copySafeSummary(agreement)}
                onShare={() => void shareSafeSummary(agreement)}
              />
            </aside>
          </div>

          <InfoNote>
            No reservations have been made. If someone edits their preferences later, this schedule is marked historical
            until another vote passes.
          </InfoNote>

          {room.history.length > 0 ? (
            <Card tone="sunk" className="rail-link-card history-link-card">
              <h3>Earlier agreements</h3>
              <p className="muted small">
                {room.history.length} historical snapshot{room.history.length === 1 ? '' : 's'} are kept in trip
                history and are not current.
              </p>
              <Button to={`/rooms/${room.roomId}/history`} variant="subtle" size="sm" icon={History}>
                View trip history
              </Button>
            </Card>
          ) : null}
        </>
      ) : (
        <Card className="state-card">
          <EmptyState
            icon={Map}
            tone="sky"
            title="No confirmed itinerary yet"
            actions={
              <>
                <Button to={`/rooms/${room.roomId}`} variant="primary">
                  Back to room
                </Button>
                {room.status === 'voting' ? (
                  <Button to={`/rooms/${room.roomId}/vote`} variant="secondary">
                    Open vote
                  </Button>
                ) : null}
              </>
            }
          >
            <p>
              {room.status === 'voting'
                ? 'The group is voting on a proposal. The itinerary appears once every active member approves.'
                : room.status === 'review'
                  ? 'The trip needs review before a new itinerary is confirmed.'
                  : 'Once everyone replies, the organiser proposes a trip and the group approves it.'}
            </p>
          </EmptyState>
        </Card>
      )}
    </div>
  );
}
