import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import type { RoomMeView, RoomView } from '../../../Shared/types';
import { ErrorNote, InfoNote, LoadingBlock, StatusBadge, SuccessNote } from '../components/ui';
import { api, ApiError, errorText, isNotFound } from '../lib/api';
import {
  formatDateRange,
  formatDayMonth,
  formatLegDateTime,
  formatLongDate,
  formatPaise,
  modeLabel,
} from '../lib/format';
import { fetchRoomAndMe } from '../lib/roomData';

type Decision = 'approve' | 'changes_requested';

export default function VotePanel() {
  const { roomId = '' } = useParams();
  const [room, setRoom] = useState<RoomView | null>(null);
  const [me, setMe] = useState<RoomMeView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<{ notFound: boolean; message: string } | null>(null);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState<Decision | null>(null);
  const [actionError, setActionError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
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
  }, [roomId]);

  useEffect(() => {
    void load();
    const onFocus = () => void load();
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [load]);

  const vote = async (decision: Decision) => {
    if (!room?.proposal) return;
    setSubmitting(decision);
    setActionError('');
    setNotice('');
    try {
      const body: Record<string, unknown> = {
        proposalId: room.proposal.proposalId,
        decision,
        expectedRevision: room.revision,
      };
      if (comment.trim()) body.comment = comment.trim();
      const result = await api.put<{ status: string; approvalCount: number; agreementCreated: boolean }>(
        `/rooms/${room.roomId}/vote`,
        body,
      );
      setComment('');
      await load();
      setNotice(
        result.agreementCreated
          ? 'Everyone approved — the trip is confirmed!'
          : decision === 'approve'
            ? 'Approval saved. The plan stays pending until every active member approves.'
            : 'Change request saved. A request for changes blocks acceptance until it is updated.',
      );
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        await load();
        setActionError('The terms or votes changed. We reloaded the latest version — review the terms and vote again.');
      } else {
        setActionError(errorText(err));
      }
    } finally {
      setSubmitting(null);
    }
  };

  if (loading && !room) return <LoadingBlock label="Loading the vote…" />;
  if (error) {
    return (
      <div className="narrow">
        <div className="card">
          <h2>{error.notFound ? 'Trip unavailable' : 'Could not load this vote'}</h2>
          <ErrorNote>{error.message}</ErrorNote>
          <Link className="btn subtle" to="/">
            Back to My trips
          </Link>
        </div>
      </div>
    );
  }
  if (!room) return null;

  const proposal = room.proposal;
  const agreement = room.agreement;
  const confirmed = room.status === 'confirmed' && Boolean(agreement);
  const destinationName = proposal?.destinationName ?? agreement?.destinationName ?? '';
  const startDate = proposal?.terms.startDate ?? agreement?.startDate ?? room.startDate;
  const endDate = proposal?.terms.endDate ?? agreement?.endDate ?? room.endDate;
  const activities = proposal?.terms.activities ?? agreement?.shared.activities ?? [];
  const estimate = me?.proposal ?? me?.agreement ?? null;
  const myVote = room.myVote;

  if (!proposal && !agreement) {
    return (
      <div className="narrow stack-lg">
        <div>
          <Link className="back-link" to={`/rooms/${room.roomId}`}>
            ← {room.name}
          </Link>
          <div className="title-row">
            <h1>Vote on a plan</h1>
            <StatusBadge status={room.status} />
          </div>
        </div>
        <section className="card empty-state">
          <h2>No active proposal</h2>
          <p className="muted">
            {room.status === 'review'
              ? 'The previous plan moved to review. The organiser can propose a repaired option from the changes page.'
              : 'The organiser proposes a shortlisted trip before anyone votes.'}
          </p>
          <div className="button-row">
            {room.status === 'review' ? (
              <Link className="btn primary" to={`/rooms/${room.roomId}/changes`}>
                Review changes
              </Link>
            ) : (
              <Link className="btn primary" to={`/rooms/${room.roomId}/compare`}>
                Compare trips
              </Link>
            )}
            <Link className="btn subtle" to={`/rooms/${room.roomId}`}>
              Back to room
            </Link>
          </div>
        </section>
      </div>
    );
  }

  const approvals = confirmed ? agreement?.shared.approvals ?? room.approvalCount : room.approvalCount;
  const approvalPercent = room.memberCount > 0 ? Math.round((approvals / room.memberCount) * 100) : 0;

  return (
    <div className="stack-lg">
      <div className="page-head">
        <div>
          <Link className="back-link" to={`/rooms/${room.roomId}`}>
            ← {room.name}
          </Link>
          <div className="title-row">
            <h1>{confirmed ? `Agreed: ${destinationName}` : `Vote on ${destinationName}`}</h1>
            <StatusBadge status={room.status} />
          </div>
          <p className="muted">
            {room.name} · revision {room.revision}
          </p>
        </div>
        <div className="page-actions">
          <button type="button" className="btn subtle" onClick={() => void load()}>
            Refresh
          </button>
        </div>
      </div>

      <SuccessNote>{notice}</SuccessNote>
      <ErrorNote>{actionError}</ErrorNote>
      {!confirmed ? (
        <InfoNote>
          Every active member, including the organiser, approves or requests changes on this exact version. Any new
          proposal or preference change clears old votes.
        </InfoNote>
      ) : null}

      <div className="vote-grid">
        <section className="card">
          <div className="card-head">
            <h2>Proposal terms</h2>
            <span className="muted small">{confirmed ? 'Final version' : `Proposed at revision ${proposal?.roomRevision ?? room.revision}`}</span>
          </div>
          <p className="lead">
            {destinationName} · {formatDateRange(startDate, endDate)}
          </p>
          <div className="activity-block">
            <span className="fact-label">Agreed activities</span>
            <div className="chips">
              {activities.map((activity) => (
                <span key={activity} className="chip">
                  {activity}
                </span>
              ))}
            </div>
          </div>
          <div className="approval-block">
            <div className="estimate-top">
              <span>Approvals</span>
              <strong>
                {approvals} of {room.memberCount}
              </strong>
            </div>
            <div className="progress" aria-hidden="true">
              <span style={{ width: `${Math.min(100, approvalPercent)}%` }} />
            </div>
            <p className="fine-print">
              {confirmed
                ? 'All active members approved this version. Only a new proposal or a preference change can reopen it.'
                : myVote?.decision === 'approve'
                  ? 'You approved this version. You can still change your vote before everyone approves.'
                  : myVote?.decision === 'changes_requested'
                    ? 'You requested changes. Update your vote if the plan now works for you.'
                    : 'You have not voted on this version yet.'}
            </p>
          </div>
        </section>

        <section className="card">
          <div className="card-head">
            <h2>Your estimate</h2>
            <span className="muted small">Private to you</span>
          </div>
          {estimate ? (
            <>
              <div className="estimate-top big">
                <span>Total for you</span>
                <strong>{formatPaise(estimate.totalPaise)}</strong>
              </div>
              <ul className="breakdown">
                {estimate.breakdown.map((item) => (
                  <li key={item.label}>
                    <span>{item.label}</span>
                    <span>{formatPaise(item.paise)}</span>
                  </li>
                ))}
              </ul>
              <h4>Your journey</h4>
              <ul className="leg-list">
                {estimate.personal.travelLegs.map((leg, index) => (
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
              <p className="fine-print">Return by {formatLongDate(estimate.personal.returnDeadline)}.</p>
              <p className="fine-print">
                Your budget: {formatPaise(estimate.budgetPaise)}
                {estimate.shortfallPaise > 0
                  ? ` · ${formatPaise(estimate.shortfallPaise)} over`
                  : ` · ${formatPaise(estimate.budgetLeftPaise)} left`}
                . Sample rate only.
              </p>
            </>
          ) : (
            <p className="muted small">
              Your estimate appears here once your preferences are saved. Return by{' '}
              {formatDayMonth(room.endDate)}.
            </p>
          )}
        </section>
      </div>

      <section className="card">
        {confirmed ? (
          <div className="stack">
            <SuccessNote>
              Everyone approved. {destinationName} ({formatDateRange(startDate, endDate)}) is the final itinerary.
            </SuccessNote>
            <div className="button-row">
              <Link className="btn primary" to={`/rooms/${room.roomId}/itinerary`}>
                View itinerary
              </Link>
              <Link className="btn subtle" to={`/rooms/${room.roomId}`}>
                Back to room
              </Link>
            </div>
          </div>
        ) : (
          <div className="stack">
            <div>
              <h2>Your vote</h2>
              <p className="muted small">
                One decision per member for this proposal. If everyone approves, the trip is confirmed immediately.
              </p>
            </div>
            {myVote ? (
              <div className={`note ${myVote.decision === 'approve' ? 'note-success' : 'note-warn'}`}>
                You {myVote.decision === 'approve' ? 'approved' : 'requested changes on'} this version.
                {myVote.comment ? ` “${myVote.comment}”` : ''}
              </div>
            ) : null}
            <label className="field">
              <span>Comment for a change request (optional)</span>
              <textarea
                rows={3}
                maxLength={500}
                placeholder="What should change? (visible only in your own vote summary)"
                value={comment}
                onChange={(event) => setComment(event.target.value)}
              />
            </label>
            <div className="button-row">
              <button
                type="button"
                className="btn primary"
                onClick={() => void vote('approve')}
                disabled={submitting !== null}
              >
                {submitting === 'approve' ? 'Saving…' : 'Approve'}
              </button>
              <button
                type="button"
                className="btn secondary danger-text"
                onClick={() => void vote('changes_requested')}
                disabled={submitting !== null}
              >
                {submitting === 'changes_requested' ? 'Saving…' : 'Request changes'}
              </button>
              <Link className="btn subtle" to={`/rooms/${room.roomId}`}>
                Back to room
              </Link>
            </div>
            <p className="fine-print">
              A request for changes blocks acceptance. The organiser can propose another option, or you can update your
              vote later.
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
