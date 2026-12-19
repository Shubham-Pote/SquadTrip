import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Clock,
  History,
  ListChecks,
  Lock,
  Map,
  Pencil,
  Plus,
  RefreshCw,
  TriangleAlert,
  UserCog,
  UserPlus,
  Vote,
  type LucideIcon,
} from 'lucide-react';
import type { PreviewResponse, RoomMeView, RoomStatus, RoomView } from '../../../Shared/types';
import { EventIcon } from '../components/EventIcon';
import { InvitePanel } from '../components/InvitePanel';
import { JourneyRail } from '../components/JourneyRail';
import { ManageMembersDialog } from '../components/ManageMembersDialog';
import { PageHeader } from '../components/PageHeader';
import {
  Avatar,
  Button,
  Card,
  Dialog,
  ErrorNote,
  InfoNote,
  LoadingBlock,
  Note,
  ProgressBar,
  StatusBadge,
  ToneBadge,
} from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { api, errorText, isNotFound } from '../lib/api';
import {
  formatDateRange,
  formatDateTime,
  formatDayMonth,
  formatLongDate,
  formatPaise,
} from '../lib/format';
import { fetchRoomAndMe } from '../lib/roomData';

const BANNER_META: Record<RoomStatus, { tone: 'ochre' | 'sky' | 'plum' | 'success' | 'danger'; icon: LucideIcon }> = {
  collecting: { tone: 'ochre', icon: Clock },
  ready: { tone: 'sky', icon: ListChecks },
  voting: { tone: 'plum', icon: Vote },
  confirmed: { tone: 'success', icon: CheckCircle2 },
  review: { tone: 'danger', icon: TriangleAlert },
};

export default function Room() {
  const { roomId = '' } = useParams();
  const { user } = useAuth();
  const [room, setRoom] = useState<RoomView | null>(null);
  const [me, setMe] = useState<RoomMeView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<{ notFound: boolean; message: string } | null>(null);
  const [notice, setNotice] = useState('');
  const [showMembers, setShowMembers] = useState(false);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [showAllEvents, setShowAllEvents] = useState(false);

  const load = useCallback(
    async (showSpinner = false) => {
      if (showSpinner) setLoading(true);
      try {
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
    setLoading(true);
    void load();
  }, [load]);

  useEffect(() => {
    const onFocus = () => void load();
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [load]);

  if (loading && !room) {
    return (
      <div className="page-center">
        <LoadingBlock label="Opening the room…" />
      </div>
    );
  }
  if (error) {
    return (
      <div className="narrow stack">
        <Card>
          <h2>{error.notFound ? 'Trip unavailable' : 'Could not load this room'}</h2>
          <ErrorNote>{error.message}</ErrorNote>
          <div className="button-row">
            {!error.notFound ? (
              <Button variant="primary" onClick={() => void load(true)}>
                Try again
              </Button>
            ) : null}
            <Button variant="subtle" to="/trips">
              Back to My trips
            </Button>
          </div>
        </Card>
      </div>
    );
  }
  if (!room || !me) return null;

  const isOrganiser = room.isOrganiser;
  const missing = room.members.filter((member) => !member.replied);
  const hasReplied = Boolean(me.preference);
  const allReplied = room.replyCount === room.memberCount && room.memberCount > 0;
  const proposal = room.proposal;
  const agreement = room.agreement;
  const joinedPercent = room.size > 0 ? Math.min(100, Math.round((room.memberCount / room.size) * 100)) : 0;
  const repliedPercent = room.size > 0 ? Math.min(100, Math.round((room.replyCount / room.size) * 100)) : 0;
  const pendingNames = missing.map((member) => member.name);
  const myVote = room.myVote;
  const organizerName = room.members.find((member) => member.isOrganiser)?.name ?? 'the organiser';
  const roomOpen = room.status === 'collecting' || room.status === 'ready';
  const showHeaderInvite = isOrganiser && roomOpen && room.memberCount < room.size;
  const bannerMeta = BANNER_META[room.status];
  const BannerIcon = bannerMeta.icon;

  const waitingTitle =
    room.memberCount < room.size
      ? missing.length === 0
        ? 'Waiting for friends to join'
        : missing.length === 1
          ? 'Waiting for 1 reply'
          : `Waiting for ${missing.length} replies`
      : missing.length === 1
        ? 'Waiting for one friend'
        : `Waiting for ${missing.length} friends`;

  const bannerTitle =
    room.status === 'collecting'
      ? waitingTitle
      : room.status === 'ready'
        ? 'Everyone has replied'
        : room.status === 'voting'
          ? `Voting on ${proposal?.destinationName ?? 'a shortlisted trip'}`
          : room.status === 'confirmed'
            ? `Trip confirmed: ${agreement?.destinationName ?? ''}`
            : 'Needs review';

  const bannerText =
    room.status === 'collecting'
      ? 'Everyone adds private preferences first. Trips can be compared once all active members have replied.'
      : room.status === 'ready'
        ? `All ${room.memberCount} active members are in. Compare the feasible trips and pick one to propose.`
        : room.status === 'voting'
          ? proposal
            ? `${formatDateRange(proposal.terms.startDate, proposal.terms.endDate)} · ${room.approvalCount} of ${room.memberCount} travellers approved so far.`
            : 'A plan is waiting for votes.'
          : room.status === 'confirmed'
            ? agreement
              ? `${formatDateRange(agreement.startDate, agreement.endDate)} · ${agreement.shared.approvals} of ${room.memberCount} travellers approved.`
              : 'The group agreed on a plan.'
            : 'A budget, date or member change moved the trip to review. The previous agreement stays in history until a new plan is approved.';

  const eventsNewestFirst = [...room.events].reverse();
  const visibleEvents = showAllEvents ? eventsNewestFirst : eventsNewestFirst.slice(0, 5);

  return (
    <div className="stack-lg room-page">
      <PageHeader
        back={{ to: '/trips', label: 'My trips' }}
        title={room.name}
        badge={<StatusBadge status={room.status} />}
        meta={
          <>
            {formatDateRange(room.startDate, room.endDate)}
            {room.visibility === 'public' ? ' · Public trip' : ' · Private trip'}
            {room.destination ? ` · Destination hint: ${room.destination}` : ''} · Revision {room.revision}
          </>
        }
        actions={
          <>
            {showHeaderInvite ? (
              <Button href="#invite-panel" variant="secondary" size="sm" icon={UserPlus}>
                Invite friends
              </Button>
            ) : null}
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
          </>
        }
      />

      <JourneyRail status={room.status} hasHistory={room.history.length > 0} />
      <InfoNote>{notice}</InfoNote>

      <div className="workspace-grid room-workspace">
        <div className="workspace-main">
          <Card className={`status-banner tone-${bannerMeta.tone}`}>
            <div className="status-banner-main">
              <span className="status-icon" aria-hidden="true">
                <BannerIcon size={22} strokeWidth={1.75} />
              </span>
              <div className="status-banner-text">
                <h2>{bannerTitle}</h2>
                <p className="muted">{bannerText}</p>
              </div>
            </div>

            {room.status === 'collecting' && missing.length > 0 ? (
              <div className="pending-row">
                <span className="muted small">Waiting on</span>
                <div className="chips">
                  {missing.map((member) => (
                    <span key={member.userId} className="person-chip">
                      <Avatar name={member.name} avatarId={member.avatarId} size="xs" />
                      {member.name}
                    </span>
                  ))}
                </div>
              </div>
            ) : null}

            {room.status === 'review' && me.previous && me.previous.shortfallPaise > 0 ? (
              <Note variant="warning">
                Your budget is {formatPaise(me.previous.budgetPaise)}. The previous plan cost you{' '}
                {formatPaise(me.previous.totalPaise)} — {formatPaise(me.previous.shortfallPaise)} over. Only you can see
                this.
              </Note>
            ) : null}

            <div className="banner-actions">
              {room.status === 'collecting' ? (
                <>
                  <Button to={`/rooms/${room.roomId}/preferences`} variant="primary" icon={hasReplied ? Pencil : Plus}>
                    {hasReplied ? 'Edit preferences' : 'Add preferences'}
                  </Button>
                  {allReplied ? (
                    <Button to={`/rooms/${room.roomId}/compare`} variant="secondary">
                      Compare trips
                    </Button>
                  ) : (
                    <Button variant="secondary" disabled>
                      Compare trips
                    </Button>
                  )}
                </>
              ) : null}
              {room.status === 'ready' ? (
                <>
                  <Button to={`/rooms/${room.roomId}/compare`} variant="primary" icon={ListChecks}>
                    Compare trips
                  </Button>
                  <Button to={`/rooms/${room.roomId}/preferences`} variant="subtle">
                    Edit preferences
                  </Button>
                </>
              ) : null}
              {room.status === 'voting' ? (
                <>
                  <Button to={`/rooms/${room.roomId}/vote`} variant="primary" icon={Vote}>
                    Review and vote
                  </Button>
                  <Button to={`/rooms/${room.roomId}/compare`} variant="subtle">
                    Compare other options
                  </Button>
                </>
              ) : null}
              {room.status === 'confirmed' ? (
                <>
                  <Button to={`/rooms/${room.roomId}/itinerary`} variant="primary" icon={Map}>
                    View itinerary
                  </Button>
                  <Button to={`/rooms/${room.roomId}/changes`} variant="subtle">
                    Repairs and changes
                  </Button>
                </>
              ) : null}
              {room.status === 'review' ? (
                <>
                  <Button to={`/rooms/${room.roomId}/changes`} variant="primary">
                    Review changes
                  </Button>
                  <Button to={`/rooms/${room.roomId}/history`} variant="subtle">
                    History
                  </Button>
                </>
              ) : null}
              {myVote && room.status === 'voting' ? (
                <span className="banner-vote small muted">
                  You {myVote.decision === 'approve' ? 'approved' : 'requested changes on'} this proposal.
                </span>
              ) : null}
            </div>
          </Card>

          <Card className="stats-strip">
            <div className="stat-grid">
              <div className="stat">
                <span className="stat-label muted small">Joined</span>
                <strong className="stat-big">
                  {room.memberCount} of {room.size}
                </strong>
                <ProgressBar value={joinedPercent} label={`${room.memberCount} of ${room.size} joined`} tone="pine" />
              </div>
              <div className="stat">
                <span className="stat-label muted small">Replied</span>
                <strong className="stat-big">
                  {room.replyCount} of {room.size}
                </strong>
                <ProgressBar value={repliedPercent} label={`${room.replyCount} of ${room.size} replied`} tone="sky" />
              </div>
              <div className="stat">
                <span className="stat-label muted small">Your role</span>
                <strong className="stat-big">{isOrganiser ? 'Organiser' : 'Member'}</strong>
                <span className="muted small stat-note">
                  {isOrganiser ? 'You created this room' : 'You joined by invite'}
                </span>
              </div>
            </div>
          </Card>

          <Card tone="private" className="pref-summary-card">
            <div className="private-label">
              <Lock size={14} strokeWidth={1.75} aria-hidden="true" />
              <span>Private to you</span>
            </div>
            <div className="card-head">
              <h3>Your preferences</h3>
              <Button
                to={`/rooms/${room.roomId}/preferences`}
                variant="subtle"
                size="sm"
                icon={me.preference ? Pencil : Plus}
              >
                {me.preference ? 'Edit preferences' : 'Add preferences'}
              </Button>
            </div>
            {me.preference ? (
              <p className="small pref-summary-line">
                <strong>{me.preference.origin}</strong> · budget {formatPaise(me.preference.budgetPaise)} ·{' '}
                {formatDayMonth(me.preference.earliestDeparture)} to {formatDayMonth(me.preference.latestReturn)}
              </p>
            ) : (
              <p className="small muted">You haven't saved your private answers yet.</p>
            )}
            <p className="fine-print">Others only see that you replied.</p>
          </Card>

          {room.status === 'voting' && proposal ? (
            <Card className="next-step-card">
              <div className="card-head">
                <div>
                  <p className="eyebrow">Next step</p>
                  <h3>Proposal awaiting votes</h3>
                </div>
                <ToneBadge tone="whatif">Voting</ToneBadge>
              </div>
              <p className="small">
                <strong>{proposal.destinationName}</strong> · {formatDateRange(proposal.terms.startDate, proposal.terms.endDate)} ·{' '}
                {room.approvalCount} of {room.memberCount} approved
              </p>
              <Button to={`/rooms/${room.roomId}/vote`} variant="subtle" size="sm">
                Review and vote
                <ArrowRight size={14} strokeWidth={1.75} aria-hidden="true" />
              </Button>
            </Card>
          ) : null}

          <Card className="activity-card">
            <div className="card-head">
              <h2>Room activity</h2>
              <span className="muted small">Shared by everyone in the room</span>
            </div>
            {eventsNewestFirst.length === 0 ? (
              <p className="muted small">No activity yet.</p>
            ) : (
              <>
                <ol className="timeline event-timeline">
                  {visibleEvents.map((event, index) => (
                    <li key={`${event.at}-${index}`} className="event-row">
                      <EventIcon type={event.type} />
                      <div className="timeline-content">
                        <p className="small">{event.summary}</p>
                        <span className="muted small">{formatDateTime(event.at)}</span>
                      </div>
                    </li>
                  ))}
                </ol>
                {eventsNewestFirst.length > 5 ? (
                  <Button
                    variant="subtle"
                    size="sm"
                    icon={ChevronDown}
                    className={showAllEvents ? 'details-open' : undefined}
                    aria-expanded={showAllEvents}
                    onClick={() => setShowAllEvents((value) => !value)}
                  >
                    {showAllEvents ? 'Show fewer events' : `Show all ${eventsNewestFirst.length} events`}
                  </Button>
                ) : null}
              </>
            )}
          </Card>
        </div>

        <aside className="workspace-rail">
          {isOrganiser ? (
            <InvitePanel room={room} onChanged={() => void load()} />
          ) : (
            <Card tone="sunk" className="invite-note">
              <p className="eyebrow">Invites</p>
              <h3>Invited by {organizerName}</h3>
              <p className="muted small">
                The organiser manages invite links. {room.memberCount} of {room.size} seats are filled.
              </p>
            </Card>
          )}

          <Card className="travellers-card">
            <div className="card-head">
              <h3>Travellers</h3>
              <span className="muted small">{room.memberCount} active</span>
            </div>
            <ul className="member-list compact">
              {room.members.map((member) => (
                <li key={member.userId} className="member-row">
                  <div className="member-main">
                    <Avatar name={member.name} avatarId={member.avatarId} size="md" />
                    <div>
                      <strong>
                        {member.name}
                        {member.userId === user?.userId ? ' (you)' : ''}
                      </strong>
                      <div className="muted small">
                        {member.isOrganiser ? 'Organiser · ' : ''}
                        {member.replied ? 'Replied' : 'Not replied yet'}
                      </div>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
            <div className="button-row">
              {isOrganiser ? (
                <Button variant="subtle" size="sm" icon={UserCog} onClick={() => setShowMembers(true)}>
                  Manage members
                </Button>
              ) : (
                <Button variant="subtle" size="sm" className="danger-text" onClick={() => setLeaveOpen(true)}>
                  Leave trip
                </Button>
              )}
            </div>
            {isOrganiser ? (
              <p className="fine-print">
                Organiser controls: invite, propose and remove members. The organiser cannot leave once a plan is in
                progress.
              </p>
            ) : null}
          </Card>

          {room.history.length > 0 ? (
            <Card tone="sunk" className="rail-link-card">
              <h3>Trip history</h3>
              <p className="muted small">
                {room.history.length} earlier agreement{room.history.length === 1 ? '' : 's'} kept as historical
                snapshots.
              </p>
              <Button to={`/rooms/${room.roomId}/history`} variant="subtle" size="sm" icon={History}>
                View history
              </Button>
            </Card>
          ) : null}

          {room.status === 'confirmed' && agreement ? (
            <Card tone="sunk" className="rail-link-card">
              <h3>Final itinerary</h3>
              <p className="muted small">
                {agreement.destinationName} · {formatDateRange(agreement.startDate, agreement.endDate)}
              </p>
              <Button to={`/rooms/${room.roomId}/itinerary`} variant="subtle" size="sm" icon={Map}>
                Open itinerary
              </Button>
            </Card>
          ) : null}
        </aside>
      </div>

      {showMembers ? (
        <ManageMembersDialog
          room={room}
          onClose={() => setShowMembers(false)}
          onChanged={() => void load()}
        />
      ) : null}

      {leaveOpen && user ? (
        <LeaveTripDialog
          room={room}
          userId={user.userId}
          onClose={() => setLeaveOpen(false)}
          onLeft={() => {
            setLeaveOpen(false);
            setNotice('You left the trip.');
          }}
        />
      ) : null}
    </div>
  );
}

function LeaveTripDialog({
  room,
  userId,
  onClose,
  onLeft,
}: {
  room: RoomView;
  userId: string;
  onClose: () => void;
  onLeft: () => void;
}) {
  const navigate = useNavigate();
  const [preview, setPreview] = useState<PreviewResponse | null>(null);
  const [previewError, setPreviewError] = useState('');
  const [loadingPreview, setLoadingPreview] = useState(true);
  const [leaving, setLeaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    api
      .post<PreviewResponse>(`/rooms/${room.roomId}/preview`, {
        expectedRevision: room.revision,
        kind: 'cancellation',
        overrides: { memberId: userId },
      })
      .then((data) => {
        if (!cancelled) setPreview(data);
      })
      .catch((err) => {
        if (!cancelled) setPreviewError(errorText(err));
      })
      .finally(() => {
        if (!cancelled) setLoadingPreview(false);
      });
    return () => {
      cancelled = true;
    };
  }, [room.roomId, room.revision, userId]);

  const leave = async () => {
    setLeaving(true);
    setError('');
    try {
      await api.post(`/rooms/${room.roomId}/leave`);
      onLeft();
      navigate('/trips', { replace: true });
    } catch (err) {
      setError(errorText(err));
      setLeaving(false);
    }
  };

  const proposed = preview?.repair?.proposed;

  return (
    <Dialog
      title={`Leave ${room.name}?`}
      onClose={() => {
        if (!leaving) onClose();
      }}
      footer={
        <>
          <Button variant="subtle" onClick={onClose} disabled={leaving}>
            Cancel
          </Button>
          <Button variant="danger" onClick={() => void leave()} loading={leaving} loadingLabel="Leaving…">
            Leave trip
          </Button>
        </>
      }
    >
      <p className="muted small">
        This removes you from the room, deletes your private preferences and clears active votes. The group drops to{' '}
        {Math.max(0, room.memberCount - 1)} travellers; invitations stay closed and the seat is not reopened.
      </p>
      <ErrorNote>{error}</ErrorNote>
      <Note variant="info" title="Impact preview">
        {loadingPreview ? (
          'Checking the impact on the group…'
        ) : proposed ? (
          <>
            <strong>If you leave, the best alternative for the remaining group:</strong> {proposed.destinationName}{' '}
            ({formatLongDate(proposed.startDate)} – {formatLongDate(proposed.endDate)}), {proposed.stayName}. Shared
            stay &amp; local travel {formatPaise(proposed.sharedPaise)} ({formatPaise(proposed.sharedPerPersonPaise)}{' '}
            each).
          </>
        ) : preview?.noSolution ? (
          <>
            <strong>If you leave, no automatic alternative fits.</strong> The remaining group will see “Needs review”
            and keep the previous agreement in history.
          </>
        ) : previewError ? (
          'Impact preview is unavailable right now. You can still leave; the group will review the plan.'
        ) : (
          'The remaining group will review the plan after you leave.'
        )}
      </Note>
      <p className="fine-print">No refunds are promised or calculated; nothing has been booked.</p>
    </Dialog>
  );
}
