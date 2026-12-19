import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, History, Pencil, RefreshCw, RouteOff, TriangleAlert } from 'lucide-react';
import type { PreviewResponse, RoomMeView, RoomView } from '../../../Shared/types';
import { CandidateCard } from '../components/CandidateCard';
import { JourneyRail } from '../components/JourneyRail';
import { PageHeader } from '../components/PageHeader';
import { PrivateShareCard } from '../components/PrivateShareCard';
import { BaselineVsRepair, ChangeDiff } from '../components/RepairDiff';
import { SimulationPanel } from '../components/SimulationPanel';
import {
  Button,
  Card,
  EmptyState,
  ErrorNote,
  InfoNote,
  LoadingBlock,
  Note,
  StatusBadge,
  ToneBadge,
} from '../components/ui';
import { api, ApiError, errorText, isNotFound } from '../lib/api';
import { formatDateRange, formatDateTime } from '../lib/format';
import { fetchRoomAndMe } from '../lib/roomData';

export default function PlanChanges() {
  const { roomId = '' } = useParams();
  const navigate = useNavigate();
  const [room, setRoom] = useState<RoomView | null>(null);
  const [me, setMe] = useState<RoomMeView | null>(null);
  const [preview, setPreview] = useState<PreviewResponse | null>(null);
  const [activeLabel, setActiveLabel] = useState('');
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState<{ notFound: boolean; message: string } | null>(null);
  const [actionError, setActionError] = useState('');
  const [simError, setSimError] = useState('');
  const [simLoading, setSimLoading] = useState(false);
  const [proposing, setProposing] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setActionError('');
    setSimError('');
    try {
      const data = await fetchRoomAndMe(roomId);
      setRoom(data.room);
      setMe(data.me);
      setPageError(null);
      if (data.room.status === 'review' && data.room.memberCount > 0 && data.room.replyCount === data.room.memberCount) {
        const lastRelevant = [...data.room.events]
          .reverse()
          .find((event) => event.type === 'member_left' || event.type === 'member_removed' || event.type === 'review_started');
        const kind = lastRelevant?.type === 'member_left' || lastRelevant?.type === 'member_removed' ? 'cancellation' : 'budget';
        try {
          const result = await api.post<PreviewResponse>(`/rooms/${roomId}/preview`, {
            expectedRevision: data.room.revision,
            kind,
          });
          setPreview(result);
          setActiveLabel(kind);
        } catch (err) {
          setPreview(null);
          setSimError(errorText(err));
        }
      } else {
        setPreview(null);
        setActiveLabel('');
      }
    } catch (err) {
      if (isNotFound(err)) {
        setPageError({ notFound: true, message: 'You are not a member of this trip, or the room no longer exists.' });
      } else {
        setPageError({ notFound: false, message: errorText(err) });
      }
    } finally {
      setLoading(false);
    }
  }, [roomId]);

  useEffect(() => {
    void load();
  }, [load]);

  const runPreview = async (kind: 'weather' | 'dates', overrides: Record<string, unknown>) => {
    if (!room) return;
    setSimLoading(true);
    setSimError('');
    setActionError('');
    try {
      const result = await api.post<PreviewResponse>(`/rooms/${room.roomId}/preview`, {
        expectedRevision: room.revision,
        kind,
        overrides,
      });
      setPreview(result);
      setActiveLabel(kind);
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        await load();
        setSimError('The room changed. We refreshed the latest state — run the preview again.');
      } else {
        setSimError(errorText(err));
      }
    } finally {
      setSimLoading(false);
    }
  };

  const proposeRepair = async () => {
    if (!room || !preview || !preview.repair?.proposed || !room.isOrganiser) return;
    setProposing(true);
    setActionError('');
    try {
      await api.post(`/rooms/${room.roomId}/proposals`, {
        candidateId: preview.repair.proposed.candidateId,
        catalogueVersion: preview.catalogueVersion,
        expectedRevision: room.revision,
      });
      navigate(`/rooms/${room.roomId}/vote`);
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        await load();
        setActionError('The room changed while proposing. The latest preview is loaded — review it again.');
      } else {
        setActionError(errorText(err));
      }
      setProposing(false);
    }
  };

  if (loading && !room) {
    return (
      <div className="page-center">
        <LoadingBlock label="Checking what changed…" />
      </div>
    );
  }
  if (pageError) {
    return (
      <div className="narrow stack">
        <Card>
          <h2>{pageError.notFound ? 'Trip unavailable' : 'Could not load changes'}</h2>
          <ErrorNote>{pageError.message}</ErrorNote>
          <Button variant="subtle" to="/trips">
            Back to My trips
          </Button>
        </Card>
      </div>
    );
  }
  if (!room) return null;

  const isReview = room.status === 'review';
  const allReplied = room.memberCount > 0 && room.replyCount === room.memberCount;
  const repair = preview?.repair;
  const proposed = repair?.proposed ?? preview?.candidates[0] ?? null;
  const baseline = repair?.baseline ?? null;
  const changes = repair?.changes ?? [];
  const retained = repair?.retainedActivities ?? [];
  const removed = repair?.removedActivities ?? [];
  const added = repair?.addedActivities ?? [];
  const currentBudget = me?.preference?.budgetPaise;
  const repricedPrevious = preview?.caller.repricedPrevious;
  const previousEstimate = preview?.caller.previous ?? me?.previous ?? (me?.agreement && me.preference ? me.agreement : null);
  const proposedEstimate = proposed?.callerEstimate ?? null;
  const organiserName = room.members.find((member) => member.isOrganiser)?.name ?? 'the organiser';
  const simLabel =
    activeLabel === 'weather'
      ? 'weather disruption simulation'
      : activeLabel === 'dates'
        ? 'different-dates simulation'
        : activeLabel === 'cancellation'
          ? 'cancellation repair'
          : activeLabel === 'budget'
            ? 'repair preview'
            : '';

  return (
    <div className="stack-lg changes-page">
      <PageHeader
        back={{ to: `/rooms/${room.roomId}`, label: room.name }}
        title="Plan changes & repair"
        badge={<StatusBadge status={room.status} />}
        meta={
          <>
            {room.name} · {formatDateRange(room.startDate, room.endDate)} · Revision {room.revision}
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

      <JourneyRail status={room.status} hasHistory={room.history.length > 0} />

      <Note variant="info">
        Previews never change the trip. Repairs keep commitments where possible and never show another traveller's
        budget or private limits.
      </Note>
      <ErrorNote>{actionError}</ErrorNote>

      {isReview ? (
        <Card className="status-banner tone-danger">
          <div className="status-banner-main">
            <span className="status-icon" aria-hidden="true">
              <TriangleAlert size={22} strokeWidth={1.75} />
            </span>
            <div className="status-banner-text">
              <h2>Needs review</h2>
              <p className="muted">
                The previous agreement is kept in history and marked historical until a new plan gets every remaining
                traveller's approval. Review the repaired option below.
              </p>
            </div>
          </div>
          {preview?.noSolution ? (
            <Note variant="warning" title="No automatic option fits right now">
              <ul className="note-list">
                {preview.noSolution.reasons.map((reason) => (
                  <li key={reason}>{reason}</li>
                ))}
              </ul>
              <p className="small">
                The trip stays in “Needs review” and the old agreement remains in history. A member can adjust their
                budget or dates privately, then the organiser can try again.
              </p>
            </Note>
          ) : null}
          {!allReplied ? (
            <p className="muted small">Waiting for all remaining members' preferences before planning.</p>
          ) : null}
        </Card>
      ) : null}

      <div className="workspace-grid changes-workspace">
        <div className="workspace-main">
          {repair && proposed && baseline ? (
            <Card className="what-changed-card">
              <div className="card-head">
                <div>
                  <h2>What changed</h2>
                  <p className="muted small">
                    The previous agreement stays historical until the group approves a new plan.
                  </p>
                </div>
              </div>
              <BaselineVsRepair baseline={baseline} proposed={proposed} travellers={room.memberCount} />
              <ChangeDiff changes={changes} retained={retained} removed={removed} added={added} />
            </Card>
          ) : preview && preview.candidates.length > 0 ? (
            <div className="stack sim-inline-result">
              {preview.candidates.map((candidate, index) => (
                <CandidateCard
                  key={candidate.candidateId}
                  candidate={candidate}
                  badge={index === 0 ? 'Simulation result' : 'Alternative'}
                  badgeTone="whatif"
                  compact
                />
              ))}
            </div>
          ) : preview?.noSolution && !isReview ? (
            <Card className="state-card">
              <EmptyState
                icon={RouteOff}
                tone="ochre"
                title="No option fits that preview"
                actions={
                  <Button variant="subtle" icon={RefreshCw} onClick={() => void load()}>
                    Reset to room state
                  </Button>
                }
              >
                <ul className="reason-list">
                  {preview.noSolution.reasons.map((reason) => (
                    <li key={reason}>{reason}</li>
                  ))}
                </ul>
              </EmptyState>
            </Card>
          ) : isReview ? (
            <Card className="state-card">
              <EmptyState
                icon={RouteOff}
                tone="danger"
                title="No automatic repair yet"
                actions={
                  <Button to={`/rooms/${room.roomId}/preferences`} variant="primary" icon={Pencil}>
                    Edit preferences
                  </Button>
                }
              >
                <p>
                  The trip stays in Needs review while the previous agreement remains in history. A member can adjust
                  their budget or dates privately, then the organiser can try again.
                </p>
              </EmptyState>
            </Card>
          ) : null}

          {!isReview && room.agreement ? (
            <Card className="current-agreement-card">
              <div className="card-head">
                <div>
                  <ToneBadge tone="best">Current agreement</ToneBadge>
                  <h2 className="itinerary-title">{room.agreement.destinationName}</h2>
                  <p className="muted">
                    {formatDateRange(room.agreement.startDate, room.agreement.endDate)} · approved by{' '}
                    {room.agreement.shared.approvals} travellers
                  </p>
                </div>
                <Button to={`/rooms/${room.roomId}/itinerary`} variant="secondary" size="sm">
                  Open itinerary
                </Button>
              </div>
              <div className="chips">
                {room.agreement.shared.activities.map((activity) => (
                  <span key={activity} className="chip">
                    {activity}
                  </span>
                ))}
              </div>
              <p className="fine-print">
                To trigger a repair, edit your private budget or dates in preferences (the trip moves to review), or
                use the simulations below to explore weather and dates without saving anything.
              </p>
            </Card>
          ) : null}
        </div>

        <aside className="workspace-rail">
          {me ? (
            <PrivateShareCard
              budgetPaise={currentBudget}
              repricedPrevious={repricedPrevious}
              previousEstimate={previousEstimate}
              proposedEstimate={proposedEstimate}
            />
          ) : null}

          {isReview && proposed && repair ? (
            <Card className="next-step-card">
              <div className="card-head">
                <div>
                  <p className="eyebrow">Decision</p>
                  <h2>Next step</h2>
                </div>
                {simLabel ? <ToneBadge tone="whatif">Showing {simLabel}</ToneBadge> : null}
              </div>
              {room.isOrganiser ? (
                <>
                  <Button
                    variant="primary"
                    fullWidth
                    onClick={() => void proposeRepair()}
                    loading={proposing}
                    loadingLabel="Proposing…"
                    disabled={proposing || simLoading}
                  >
                    Propose repaired trip for a fresh vote
                  </Button>
                  <p className="fine-print">
                    Starts a fresh vote. Old approvals never carry over. Everyone still in the room must approve the new
                    version.
                  </p>
                </>
              ) : (
                <p className="muted small">Waiting for {organiserName} to propose the repaired plan.</p>
              )}
            </Card>
          ) : null}

          <Card tone="sunk" className="rail-link-card rail-links">
            <Button to={`/rooms/${room.roomId}`} variant="subtle" size="sm" icon={ArrowLeft}>
              Back to room
            </Button>
            {room.history.length > 0 ? (
              <Button to={`/rooms/${room.roomId}/history`} variant="subtle" size="sm" icon={History}>
                Trip history
              </Button>
            ) : null}
          </Card>
        </aside>
      </div>

      {allReplied ? (
        <SimulationPanel
          defaultOpen={isReview}
          simLabel={simLabel}
          simError={simError}
          simLoading={simLoading}
          loading={loading}
          previewNote={preview?.note}
          onRun={(kind, overrides) => void runPreview(kind, overrides)}
          onReset={() => void load()}
        />
      ) : null}

      {room.history.length > 0 ? (
        <Card tone="sunk" className="history-strip">
          <div className="card-head">
            <h2>History snapshots</h2>
            <Button to={`/rooms/${room.roomId}/history`} variant="subtle" size="sm">
              Open full history
            </Button>
          </div>
          <ul className="history-list">
            {room.history.map((item) => (
              <li key={item.agreementId}>
                <ToneBadge tone="historical">Historical</ToneBadge>
                <span className="small">
                  <strong>{item.destinationName}</strong> · {formatDateRange(item.startDate, item.endDate)} ·{' '}
                  {item.shared.approvals} approvals · accepted {formatDateTime(item.acceptedAt)}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
    </div>
  );
}
