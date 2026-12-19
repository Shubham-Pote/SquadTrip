import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  Check,
  CheckCircle2,
  Info,
  Lock,
  Map,
  MessageSquareWarning,
  RefreshCw,
  Vote,
} from 'lucide-react';
import type { RoomMeView, RoomView } from '../../../Shared/types';
import { EstimatePanel } from '../components/EstimatePanel';
import { JourneyRail } from '../components/JourneyRail';
import { PageHeader } from '../components/PageHeader';
import {
  Button,
  Card,
  EmptyState,
  ErrorNote,
  Field,
  LoadingBlock,
  Note,
  ProgressBar,
  StatusBadge,
  SuccessNote,
  ToneBadge,
} from '../components/ui';
import { api, ApiError, errorText, isNotFound } from '../lib/api';
import { formatDateRange, formatDayMonth } from '../lib/format';
import { fetchRoomAndMe } from '../lib/roomData';

type Decision = 'approve' | 'changes_requested';

export default function VotePanel() {
  const { roomId = '' } = useParams();
  const [room, setRoom] = useState<RoomView | null>(null);
  const [me, setMe] = useState<RoomMeView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<{ notFound: boolean; message: string } | null>(null);
  const [comment, setComment] = useState('');
  const [selected, setSelected] = useState<Decision | null>(null);
  const [submitting, setSubmitting] = useState<Decision | null>(null);
  const [actionError, setActionError] = useState('');
  const [conflict, setConflict] = useState('');
  const [notice, setNotice] = useState('');
  const ballotHeadingRef = useRef<HTMLHeadingElement>(null);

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

  const proposalId = room?.proposal?.proposalId;
  const myVoteDecision = room?.myVote?.decision;

  useEffect(() => {
    if (!proposalId) {
      setSelected(null);
      return;
    }
    setSelected(myVoteDecision ?? null);
  }, [proposalId, myVoteDecision]);

  useEffect(() => {
    if (conflict) ballotHeadingRef.current?.focus();
  }, [conflict]);

  const vote = async (decision: Decision) => {
    if (!room?.proposal) return;
    setSubmitting(decision);
    setActionError('');
    setConflict('');
    setNotice('');
    try {
      const body: Record<string, unknown> = {
        proposalId: room.proposal.proposalId,
        decision,
        expectedRevision: room.revision,
      };
      if (decision === 'changes_requested' && comment.trim()) body.comment = comment.trim();
      const result = await api.put<{ status: string; approvalCount: number; agreementCreated: boolean }>(
        `/rooms/${room.roomId}/vote`,
        body,
      );
      setComment('');
      await load();
      setNotice(
        result.agreementCreated
          ? 'Everyone approved — the trip is confirmed.'
          : decision === 'approve'
            ? 'Approval saved. The plan stays pending until every active member approves.'
            : 'Change request saved. A request for changes blocks acceptance until it is updated.',
      );
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        await load();
        setConflict('The terms or votes changed. We reloaded the latest version. Review the terms and vote again.');
      } else {
        setActionError(errorText(err));
      }
    } finally {
      setSubmitting(null);
    }
  };

  if (loading && !room) {
    return (
      <div className="page-center">
        <LoadingBlock label="Loading the vote…" />
      </div>
    );
  }
  if (error) {
    return (
      <div className="narrow">
        <Card>
          <h2>{error.notFound ? 'Trip unavailable' : 'Could not load this vote'}</h2>
          <ErrorNote>{error.message}</ErrorNote>
          <Button variant="subtle" to="/trips">
            Back to My trips
          </Button>
        </Card>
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

  const refreshButton = (
    <Button variant="subtle" size="sm" icon={RefreshCw} onClick={() => void load()}>
      Refresh
    </Button>
  );

  if (!proposal && !agreement) {
    return (
      <div className="stack-lg vote-page">
        <PageHeader
          back={{ to: `/rooms/${room.roomId}`, label: room.name }}
          title="Vote on a plan"
          badge={<StatusBadge status={room.status} />}
          meta={
            <>
              {room.name} · Revision {room.revision}
            </>
          }
          actions={refreshButton}
        />
        <JourneyRail status={room.status} hasHistory={room.history.length > 0} />
        <Card className="state-card">
          <EmptyState
            icon={Vote}
            tone="plum"
            title="No active proposal"
            actions={
              <>
                {room.status === 'review' ? (
                  <Button to={`/rooms/${room.roomId}/changes`} variant="primary">
                    Review changes
                  </Button>
                ) : (
                  <Button to={`/rooms/${room.roomId}/compare`} variant="primary">
                    Compare trips
                  </Button>
                )}
                <Button to={`/rooms/${room.roomId}`} variant="subtle">
                  Back to room
                </Button>
              </>
            }
          >
            <p>
              {room.status === 'review'
                ? 'The previous plan moved to review. The organiser can propose a repaired option from the changes page.'
                : 'The organiser proposes a shortlisted trip before anyone votes.'}
            </p>
          </EmptyState>
        </Card>
      </div>
    );
  }

  const approvals = confirmed ? agreement?.shared.approvals ?? room.approvalCount : room.approvalCount;
  const approvalPercent = room.memberCount > 0 ? Math.round((approvals / room.memberCount) * 100) : 0;

  return (
    <div className="stack-lg vote-page">
      <PageHeader
        back={{ to: `/rooms/${room.roomId}`, label: room.name }}
        title={confirmed ? `Agreed: ${destinationName}` : `Vote on ${destinationName}`}
        badge={<StatusBadge status={room.status} />}
        meta={
          <>
            {room.name} · Revision {room.revision}
          </>
        }
        actions={refreshButton}
      />

      <JourneyRail status={room.status} hasHistory={room.history.length > 0} />

      <div aria-live="polite" className="notice-stack">
        <SuccessNote>{notice}</SuccessNote>
      </div>
      <Note variant="warning" icon={RefreshCw}>
        {conflict}
      </Note>
      <ErrorNote>{actionError}</ErrorNote>

      <div className="workspace-grid vote-workspace">
        <div className="workspace-main">
          {confirmed ? (
            <Card className="confirmed-hero">
              <div className="confirmed-badge-row">
                <ToneBadge tone="best" icon={CheckCircle2}>
                  Everyone approved
                </ToneBadge>
              </div>
              <h2 className="confirmed-destination">{destinationName}</h2>
              <p className="muted confirmed-dates">{formatDateRange(startDate, endDate)}</p>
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
                    {approvals} of {room.memberCount} approved
                  </strong>
                </div>
                <ProgressBar value={approvalPercent} label={`${approvals} of ${room.memberCount} approved`} tone="success" />
                <p className="fine-print">
                  All active members approved this version. Only a new proposal or a preference change can reopen it.
                </p>
              </div>
              <div className="button-row">
                <Button to={`/rooms/${room.roomId}/itinerary`} variant="primary" icon={Map}>
                  View itinerary
                </Button>
                <Button to={`/rooms/${room.roomId}`} variant="subtle">
                  Back to room
                </Button>
              </div>
            </Card>
          ) : proposal ? (
            <>
              <Card className="proposal-card">
                <div className="proposal-head">
                  <div>
                    <p className="eyebrow">Proposal terms</p>
                    <h2>{destinationName}</h2>
                    <p className="muted proposal-dates">{formatDateRange(startDate, endDate)}</p>
                  </div>
                  <ToneBadge tone="whatif">Voting</ToneBadge>
                </div>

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
                      {approvals} of {room.memberCount} approved
                    </strong>
                  </div>
                  <ProgressBar value={approvalPercent} label={`${approvals} of ${room.memberCount} approved`} tone="plum" />
                  <p className="fine-print">
                    Proposed at revision {proposal.roomRevision ?? room.revision}.{' '}
                    {myVote?.decision === 'approve'
                      ? 'You approved this version.'
                      : myVote?.decision === 'changes_requested'
                        ? 'You requested changes on this version.'
                        : 'You have not voted on this version yet.'}
                  </p>
                </div>
              </Card>

              <Card className="ballot-card">
                <div className="ballot-head">
                  <p className="eyebrow">One decision</p>
                  <h3 ref={ballotHeadingRef} tabIndex={-1} className="ballot-title">
                    Your vote
                  </h3>
                  <p className="muted small">
                    Choose one option for this exact version. If everyone approves, the trip is confirmed immediately.
                  </p>
                </div>

                {myVote ? (
                  <Note
                    variant={myVote.decision === 'approve' ? 'success' : 'warning'}
                    icon={myVote.decision === 'approve' ? CheckCircle2 : MessageSquareWarning}
                  >
                    {myVote.decision === 'approve'
                      ? 'You approved this version. You can update your vote until everyone approves.'
                      : 'You requested changes on this version. You can update your vote if the plan now works for you.'}
                    {myVote.comment ? ` “${myVote.comment}”` : ''}
                  </Note>
                ) : null}

                <div className="ballot-options" role="radiogroup" aria-label="Your vote">
                  <label className={`ballot-option ${selected === 'approve' ? 'selected' : ''}`}>
                    <input
                      type="radio"
                      name="vote-decision"
                      className="sr-only"
                      value="approve"
                      checked={selected === 'approve'}
                      disabled={submitting !== null}
                      onChange={() => setSelected('approve')}
                    />
                    <span className="ballot-icon" aria-hidden="true">
                      <CheckCircle2 size={22} strokeWidth={1.75} />
                    </span>
                    <span className="ballot-text">
                      <strong>Approve this trip</strong>
                      <small>Counts toward unanimous approval.</small>
                    </span>
                    <span className="ballot-mark" aria-hidden="true">
                      {selected === 'approve' ? <Check size={14} strokeWidth={2.4} /> : null}
                    </span>
                  </label>

                  <label className={`ballot-option ${selected === 'changes_requested' ? 'selected' : ''}`}>
                    <input
                      type="radio"
                      name="vote-decision"
                      className="sr-only"
                      value="changes_requested"
                      checked={selected === 'changes_requested'}
                      disabled={submitting !== null}
                      onChange={() => setSelected('changes_requested')}
                    />
                    <span className="ballot-icon" aria-hidden="true">
                      <MessageSquareWarning size={22} strokeWidth={1.75} />
                    </span>
                    <span className="ballot-text">
                      <strong>Request changes</strong>
                      <small>Blocks acceptance until the plan is updated.</small>
                    </span>
                    <span className="ballot-mark" aria-hidden="true">
                      {selected === 'changes_requested' ? <Check size={14} strokeWidth={2.4} /> : null}
                    </span>
                  </label>
                </div>

                {selected === 'changes_requested' ? (
                  <Field label="Comment for the organiser (optional)" hint="Your comment appears only in your own vote summary.">
                    <textarea
                      rows={3}
                      maxLength={500}
                      placeholder="What should change?"
                      value={comment}
                      onChange={(event) => setComment(event.target.value)}
                    />
                  </Field>
                ) : null}

                <div className="ballot-footer">
                  <div className="ballot-footer-actions">
                    <Button
                      variant="primary"
                      onClick={() => selected && void vote(selected)}
                      disabled={!selected || submitting !== null}
                      loading={Boolean(selected && submitting === selected)}
                      loadingLabel="Saving…"
                    >
                      {selected === 'changes_requested' ? 'Request changes' : 'Approve trip'}
                    </Button>
                    <Button to={`/rooms/${room.roomId}`} variant="subtle">
                      Back to room
                    </Button>
                  </div>
                  <p className="fine-print">
                    A request for changes blocks acceptance. The organiser can propose another option, or you can
                    update your vote later.
                  </p>
                </div>
              </Card>
            </>
          ) : null}
        </div>

        <aside className="workspace-rail">
          <Card className="rail-card vote-share-card">
            {estimate ? (
              <EstimatePanel
                estimate={estimate}
                heading="Your share"
                headingMeta={
                  <span className="private-tag">
                    <Lock size={12} strokeWidth={1.75} aria-hidden="true" />
                    Private to you
                  </span>
                }
                totalLabel="Total for you"
                totalSize="lg"
                showJourney
                showReturnDeadline
                showSampleNote
                caption="Fictional sample estimate. No one else can see this section."
              />
            ) : (
              <>
                <div className="estimate-head">
                  <span className="estimate-heading">Your share</span>
                  <span className="private-tag">
                    <Lock size={12} strokeWidth={1.75} aria-hidden="true" />
                    Private to you
                  </span>
                </div>
                <p className="muted small">
                  Your estimate appears here once your preferences are saved. Return by {formatDayMonth(room.endDate)}.
                </p>
              </>
            )}
          </Card>

          {!confirmed ? (
            <Card tone="sunk" className="info-card">
              <span className="info-card-icon" aria-hidden="true">
                <Info size={18} strokeWidth={1.75} />
              </span>
              <h3>How approval works</h3>
              <ul className="info-list">
                <li>One decision per member for this exact version.</li>
                <li>All active members, including the organiser, must approve.</li>
                <li>A request for changes blocks acceptance until the plan is updated.</li>
                <li>If the room changed, refresh and review the latest version.</li>
              </ul>
            </Card>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
