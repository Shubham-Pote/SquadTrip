import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import type { PreviewResponse, RoomMeView, RoomView } from '../../../Shared/types';
import { InvitePanel } from '../components/InvitePanel';
import { ManageMembersDialog } from '../components/ManageMembersDialog';
import { ErrorNote, InfoNote, LoadingBlock, StatusBadge } from '../components/ui';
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
    return <LoadingBlock label="Opening the room…" />;
  }
  if (error) {
    return (
      <div className="narrow stack">
        <div className="card">
          <h2>{error.notFound ? 'Trip unavailable' : 'Could not load this room'}</h2>
          <ErrorNote>{error.message}</ErrorNote>
          <div className="button-row">
            {!error.notFound ? (
              <button type="button" className="btn primary" onClick={() => void load(true)}>
                Try again
              </button>
            ) : null}
            <Link className="btn subtle" to="/">
              Back to My trips
            </Link>
          </div>
        </div>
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

  return (
    <div className="stack-lg">
      <div className="page-head">
        <div>
          <Link className="back-link" to="/">
            ← My trips
          </Link>
          <div className="title-row">
            <h1>{room.name}</h1>
            <StatusBadge status={room.status} />
          </div>
          <p className="muted">
            {formatDateRange(room.startDate, room.endDate)}
            {room.destination ? ` · Destination hint: ${room.destination}` : ''}
            {' · '}Revision {room.revision}
          </p>
        </div>
        <div className="page-actions">
          <button type="button" className="btn subtle" onClick={() => void load(true)}>
            Refresh
          </button>
        </div>
      </div>

      <InfoNote>{notice}</InfoNote>

      <section className="card stat-card">
        <div className="stat-grid">
          <div className="stat">
            <strong className="stat-big">
              {room.memberCount} of {room.size}
            </strong>
            <span className="muted small">joined</span>
            <div className="progress" aria-hidden="true">
              <span style={{ width: `${joinedPercent}%` }} />
            </div>
          </div>
          <div className="stat">
            <strong className="stat-big">
              {room.replyCount} of {room.size}
            </strong>
            <span className="muted small">replied</span>
            <div className="progress" aria-hidden="true">
              <span style={{ width: `${repliedPercent}%` }} />
            </div>
          </div>
          <div className="stat">
            <strong className="stat-big">{isOrganiser ? 'Organiser' : 'Member'}</strong>
            <span className="muted small">
              {isOrganiser ? `${room.members.find((m) => m.isOrganiser)?.name ?? 'You'} created this room` : 'You joined by invite'}
            </span>
          </div>
        </div>
      </section>

      <div className="room-grid">
        <div className="stack">
          <section className={`card status-banner status-card-${room.status}`}>
            <div className="status-banner-top">
              <h2>{bannerTitle}</h2>
              {room.status === 'collecting' && pendingNames.length > 0 ? (
                <span className="muted small">Waiting on: {pendingNames.join(', ')}</span>
              ) : null}
            </div>
            <p className="muted">{bannerText}</p>

            {room.status === 'review' && me.previous && me.previous.shortfallPaise > 0 ? (
              <div className="note note-warn">
                Your budget is {formatPaise(me.previous.budgetPaise)}. The previous plan cost you{' '}
                {formatPaise(me.previous.totalPaise)} — {formatPaise(me.previous.shortfallPaise)} over. Only you can
                see this.
              </div>
            ) : null}

            <div className="button-row">
              {room.status === 'collecting' ? (
                <>
                  <Link className="btn primary" to={`/rooms/${room.roomId}/preferences`}>
                    {hasReplied ? 'Edit my preferences' : 'Add your preferences'}
                  </Link>
                  {allReplied ? (
                    <Link className="btn secondary" to={`/rooms/${room.roomId}/compare`}>
                      Compare trips
                    </Link>
                  ) : (
                    <button type="button" className="btn secondary" disabled>
                      Compare trips
                    </button>
                  )}
                </>
              ) : null}
              {room.status === 'ready' ? (
                <>
                  <Link className="btn primary" to={`/rooms/${room.roomId}/compare`}>
                    Compare trips
                  </Link>
                  <Link className="btn subtle" to={`/rooms/${room.roomId}/preferences`}>
                    Edit my preferences
                  </Link>
                </>
              ) : null}
              {room.status === 'voting' ? (
                <>
                  <Link className="btn primary" to={`/rooms/${room.roomId}/vote`}>
                    Review &amp; vote
                  </Link>
                  <Link className="btn subtle" to={`/rooms/${room.roomId}/compare`}>
                    Compare other options
                  </Link>
                </>
              ) : null}
              {room.status === 'confirmed' ? (
                <>
                  <Link className="btn primary" to={`/rooms/${room.roomId}/itinerary`}>
                    View itinerary
                  </Link>
                  <Link className="btn subtle" to={`/rooms/${room.roomId}/changes`}>
                    Repairs &amp; changes
                  </Link>
                </>
              ) : null}
              {room.status === 'review' ? (
                <>
                  <Link className="btn primary" to={`/rooms/${room.roomId}/changes`}>
                    Review changes
                  </Link>
                  <Link className="btn subtle" to={`/rooms/${room.roomId}/history`}>
                    History
                  </Link>
                </>
              ) : null}
              {myVote && room.status === 'voting' ? (
                <span className="muted small align-center">
                  You {myVote.decision === 'approve' ? 'approved' : 'requested changes on'} this proposal.
                </span>
              ) : null}
            </div>
          </section>

          <div className="action-grid">
            <section className="card action-card">
              <h3>Your preferences</h3>
              {me.preference ? (
                <>
                  <p className="small">
                    <strong>{me.preference.origin}</strong> · budget {formatPaise(me.preference.budgetPaise)} ·{' '}
                    {formatDayMonth(me.preference.earliestDeparture)} to {formatDayMonth(me.preference.latestReturn)}
                  </p>
                  <p className="fine-print">Private to you. Others only see that you replied.</p>
                  <Link className="btn subtle small" to={`/rooms/${room.roomId}/preferences`}>
                    Edit preferences
                  </Link>
                </>
              ) : (
                <>
                  <p className="small muted">You haven't saved your private answers yet.</p>
                  <Link className="btn primary small" to={`/rooms/${room.roomId}/preferences`}>
                    Add preferences
                  </Link>
                </>
              )}
            </section>

            <section className="card action-card">
              <h3>Compare trips</h3>
              {allReplied ? (
                <>
                  <p className="small muted">See the best fit and a cheaper alternative, with your own estimate only.</p>
                  <Link className="btn secondary small" to={`/rooms/${room.roomId}/compare`}>
                    Open compare
                  </Link>
                </>
              ) : (
                <>
                  <p className="small muted">
                    {missing.length === 1 && room.memberCount === room.size
                      ? 'Waiting for one friend to reply before trips can be compared.'
                      : missing.length === 1
                        ? 'Waiting for 1 reply before trips can be compared.'
                        : `Waiting for ${missing.length} replies before trips can be compared.`}
                  </p>
                  <button type="button" className="btn subtle small" disabled>
                    Compare trips
                  </button>
                </>
              )}
            </section>

            {agreement ? (
              <section className="card action-card">
                <h3>Final itinerary</h3>
                <p className="small muted">
                  {agreement.destinationName} · {formatDateRange(agreement.startDate, agreement.endDate)}
                </p>
                <Link className="btn secondary small" to={`/rooms/${room.roomId}/itinerary`}>
                  Open itinerary
                </Link>
              </section>
            ) : null}

            {room.history.length > 0 ? (
              <section className="card action-card">
                <h3>Trip history</h3>
                <p className="small muted">
                  {room.history.length} earlier agreement{room.history.length === 1 ? '' : 's'} kept as historical
                  snapshots.
                </p>
                <Link className="btn subtle small" to={`/rooms/${room.roomId}/history`}>
                  View history
                </Link>
              </section>
            ) : null}
          </div>
        </div>

        <aside className="stack">
          <InvitePanel room={room} onChanged={() => void load()} />

          <section className="card">
            <div className="card-head">
              <h3>Travellers</h3>
              <span className="muted small">{room.memberCount} active</span>
            </div>
            <ul className="member-list compact">
              {room.members.map((member) => (
                <li key={member.userId} className="member-row">
                  <div className="member-main">
                    <span className="avatar small" aria-hidden="true">
                      {member.name.charAt(0).toUpperCase()}
                    </span>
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
                <button type="button" className="btn subtle small" onClick={() => setShowMembers(true)}>
                  Manage members
                </button>
              ) : (
                <button type="button" className="btn subtle small danger-text" onClick={() => setLeaveOpen(true)}>
                  Leave trip
                </button>
              )}
            </div>
            {isOrganiser ? (
              <p className="fine-print">Organiser controls: invite, propose and remove members. The organiser cannot leave once a plan is in progress.</p>
            ) : null}
          </section>
        </aside>
      </div>

      <section className="card">
        <div className="card-head">
          <h2>Room activity</h2>
          <span className="muted small">Shared by everyone in the room</span>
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
                  <span className="muted small">{formatDateTime(event.at)}</span>
                </div>
              </li>
            ))}
          </ol>
        )}
      </section>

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
      navigate('/', { replace: true });
    } catch (err) {
      setError(errorText(err));
      setLeaving(false);
    }
  };

  const proposed = preview?.repair?.proposed;

  return (
    <div className="modal-backdrop" role="presentation" onClick={onClose}>
      <div className="modal card" role="dialog" aria-modal="true" aria-label="Leave trip" onClick={(event) => event.stopPropagation()}>
        <h3>Leave {room.name}?</h3>
        <p className="muted small">
          This removes you from the room, deletes your private preferences and clears active votes. The group drops to{' '}
          {Math.max(0, room.memberCount - 1)} travellers; invitations stay closed and the seat is not reopened.
        </p>
        <ErrorNote>{error}</ErrorNote>
        <div className="note note-info">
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
        </div>
        <p className="fine-print">No refunds are promised or calculated; nothing has been booked.</p>
        <div className="button-row">
          <button type="button" className="btn danger" onClick={leave} disabled={leaving}>
            {leaving ? 'Leaving…' : 'Leave trip'}
          </button>
          <button type="button" className="btn subtle" onClick={onClose} disabled={leaving}>
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
