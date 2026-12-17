import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import type { PreviewResponse, RoomMeView, RoomView } from '../../../Shared/types';
import { PACKAGES } from '../../../Data/packages';
import { CandidateCard } from '../components/CandidateCard';
import { ErrorNote, InfoNote, LoadingBlock, StatusBadge } from '../components/ui';
import { api, ApiError, errorText, isNotFound } from '../lib/api';
import { formatDateRange, formatDateTime, formatPaise } from '../lib/format';
import { fetchRoomAndMe } from '../lib/roomData';

function highlightChange(label: string): boolean {
  return /earlier return|later return|cheaper route|different stay/i.test(label);
}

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
  const [dateStart, setDateStart] = useState('');
  const [dateEnd, setDateEnd] = useState('');
  const [weatherDest, setWeatherDest] = useState('');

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

  const simulateWeather = () => {
    if (!weatherDest) {
      setSimError('Choose a destination to simulate a weather disruption.');
      return;
    }
    void runPreview('weather', { weather: { destinationId: weatherDest, severity: 'disruption' } });
  };

  const simulateDates = () => {
    if (!dateStart || !dateEnd) {
      setSimError('Enter both a start date and an end date.');
      return;
    }
    if (dateEnd <= dateStart) {
      setSimError('The end date must be after the start date.');
      return;
    }
    void runPreview('dates', { dateWindow: { start: dateStart, end: dateEnd } });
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

  if (loading && !room) return <LoadingBlock label="Checking what changed…" />;
  if (pageError) {
    return (
      <div className="narrow">
        <div className="card">
          <h2>{pageError.notFound ? 'Trip unavailable' : 'Could not load changes'}</h2>
          <ErrorNote>{pageError.message}</ErrorNote>
          <Link className="btn subtle" to="/">
            Back to My trips
          </Link>
        </div>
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
    <div className="stack-lg">
      <div className="page-head">
        <div>
          <Link className="back-link" to={`/rooms/${room.roomId}`}>
            ← {room.name}
          </Link>
          <div className="title-row">
            <h1>Plan changes &amp; repair</h1>
            <StatusBadge status={room.status} />
          </div>
          <p className="muted">
            {room.name} · {formatDateRange(room.startDate, room.endDate)} · revision {room.revision}
          </p>
        </div>
        <div className="page-actions">
          <button type="button" className="btn subtle" onClick={() => void load()} disabled={loading}>
            {loading ? 'Refreshing…' : 'Refresh'}
          </button>
        </div>
      </div>

      <InfoNote>
        Previews never change the trip. Repairs keep commitments where possible and never show another traveller's
        budget or private limits.
      </InfoNote>
      <ErrorNote>{actionError}</ErrorNote>

      {isReview ? (
        <section className="card status-banner status-card-review">
          <div className="status-banner-top">
            <h2>Needs review</h2>
          </div>
          <p className="muted">
            The previous agreement is kept in history and marked historical until a new plan gets every remaining
            traveller's approval. Review the repaired option below.
          </p>
          {preview?.noSolution ? (
            <div className="note note-warn">
              <strong>No automatic option fits right now.</strong>
              <ul>
                {preview.noSolution.reasons.map((reason) => (
                  <li key={reason}>{reason}</li>
                ))}
              </ul>
              <p className="small">
                The trip stays in “Needs review” and the old agreement remains in history. A member can adjust their
                budget or dates privately, then the organiser can try again.
              </p>
            </div>
          ) : null}
          {!allReplied ? <p className="muted small">Waiting for all remaining members' preferences before planning.</p> : null}
        </section>
      ) : null}

      {me ? (
        <section className="card private-card">
          <div className="card-head">
            <h2>Your share</h2>
            <span className="muted small">Private to you</span>
          </div>
          {currentBudget !== undefined ? (
            <p className="small">
              Your saved budget: <strong>{formatPaise(currentBudget)}</strong>.
            </p>
          ) : (
            <p className="muted small">Save your preferences to see your private share.</p>
          )}
          {repricedPrevious ? (
            <p className="small">
              If the plan stayed exactly as it was, your share would be{' '}
              <strong>{formatPaise(repricedPrevious.totalPaise)}</strong>
              {repricedPrevious.shortfallPaise > 0 ? (
                <>
                  {' '}
                  — <span className="over-text">{formatPaise(repricedPrevious.shortfallPaise)} over your budget</span>.
                </>
              ) : (
                <> — within your budget.</>
              )}
            </p>
          ) : previousEstimate ? (
            <p className="small">
              The previous plan cost you <strong>{formatPaise(previousEstimate.totalPaise)}</strong>
              {previousEstimate.shortfallPaise > 0 ? (
                <>
                  {' '}
                  — <span className="over-text">{formatPaise(previousEstimate.shortfallPaise)} over your budget</span>.
                </>
              ) : (
                <> — within your budget.</>
              )}
            </p>
          ) : null}
          {proposedEstimate ? (
            <p className="small">
              Repaired option estimate for you: <strong>{formatPaise(proposedEstimate.totalPaise)}</strong>
              {proposedEstimate.shortfallPaise > 0
                ? ` — ${formatPaise(proposedEstimate.shortfallPaise)} over your budget.`
                : ' — fits your budget.'}
            </p>
          ) : null}
          {proposedEstimate ? (
            <ul className="breakdown">
              {proposedEstimate.breakdown.map((item) => (
                <li key={item.label}>
                  <span>{item.label}</span>
                  <span>{formatPaise(item.paise)}</span>
                </li>
              ))}
            </ul>
          ) : null}
        </section>
      ) : null}

      {repair && proposed && baseline ? (
        <>
          <div className="compare-grid">
            <section className="card historical-card">
              <span className="badge tone-historical">Previous agreement · historical</span>
              <h3>{baseline.destinationName}</h3>
              <p className="small">
                {formatDateRange(baseline.startDate, baseline.endDate)} · {baseline.stayName}
              </p>
              <p className="small muted">
                {baseline.travellers} travellers · shared stay &amp; local travel {formatPaise(baseline.sharedPaise)} (
                {formatPaise(baseline.sharedPerPersonPaise)} each) · group total {formatPaise(baseline.totalGroupPaise)}
              </p>
              <div className="chips">
                {baseline.activities.map((activity) => (
                  <span key={activity} className="chip subtle">
                    {activity}
                  </span>
                ))}
              </div>
            </section>
            <section className="card proposed-card">
              <span className="badge tone-repair">Proposed repair</span>
              <h3>{proposed.destinationName}</h3>
              <p className="small">
                {formatDateRange(proposed.startDate, proposed.endDate)} · {proposed.stayName}
              </p>
              <p className="small muted">
                {room.memberCount} travellers · shared stay &amp; local travel {formatPaise(proposed.sharedPaise)} (
                {formatPaise(proposed.sharedPerPersonPaise)} each) · group total {formatPaise(proposed.totalGroupPaise)}
              </p>
              <div className="chips">
                {proposed.activities.map((activity) => (
                  <span key={activity.id} className="chip">
                    {activity.name}
                  </span>
                ))}
              </div>
            </section>
          </div>

          <section className="card">
            <h2>What changes</h2>
            {changes.length === 0 ? (
              <p className="muted small">No changes to dates, stay, routes or shared costs.</p>
            ) : (
              <ul className="change-list">
                {changes.map((change) => (
                  <li key={change.label} className={highlightChange(change.label) ? 'change-row highlight' : 'change-row'}>
                    <strong>{change.label}</strong>
                    <span className="change-before">{change.before}</span>
                    <span className="change-arrow" aria-hidden="true">
                      →
                    </span>
                    <span className="change-after">{change.after}</span>
                  </li>
                ))}
              </ul>
            )}
            {retained.length > 0 ? (
              <div className="activity-block">
                <span className="fact-label">Kept from the previous plan</span>
                <div className="chips">
                  {retained.map((activity) => (
                    <span key={activity} className="chip chip-kept">
                      ✓ {activity}
                    </span>
                  ))}
                </div>
              </div>
            ) : null}
            {removed.length > 0 ? (
              <div className="activity-block">
                <span className="fact-label">No longer included</span>
                <div className="chips">
                  {removed.map((activity) => (
                    <span key={activity} className="chip subtle">
                      {activity}
                    </span>
                  ))}
                </div>
              </div>
            ) : null}
            {added.length > 0 ? (
              <div className="activity-block">
                <span className="fact-label">New activities</span>
                <div className="chips">
                  {added.map((activity) => (
                    <span key={activity} className="chip">
                      + {activity}
                    </span>
                  ))}
                </div>
              </div>
            ) : null}
          </section>
        </>
      ) : preview?.noSolution && !isReview ? (
        <section className="card">
          <h2>No option fits that preview</h2>
          <ul>
            {preview.noSolution.reasons.map((reason) => (
              <li key={reason}>{reason}</li>
            ))}
          </ul>
        </section>
      ) : preview && preview.candidates.length > 0 ? (
        <div className="stack">
          {preview.note ? <InfoNote>{preview.note}</InfoNote> : null}
          {preview.candidates.map((candidate, index) => (
            <CandidateCard
              key={candidate.candidateId}
              candidate={candidate}
              badge={index === 0 ? 'Simulation result' : 'Alternative'}
              badgeTone="whatif"
            />
          ))}
        </div>
      ) : null}

      {isReview && proposed && repair ? (
        <section className="card">
          <div className="card-head">
            <h2>Next step</h2>
            {simLabel ? <span className="muted small">Showing {simLabel}</span> : null}
          </div>
          {room.isOrganiser ? (
            <>
              <p className="muted small">
                Proposing starts a fresh vote. Everyone still in the room must approve the new version; old approvals
                never carry over.
              </p>
              <button type="button" className="btn primary" onClick={() => void proposeRepair()} disabled={proposing || simLoading}>
                {proposing ? 'Proposing…' : 'Propose repaired trip for a fresh vote'}
              </button>
            </>
          ) : (
            <p className="muted small">
              Waiting for {room.members.find((m) => m.isOrganiser)?.name ?? 'the organiser'} to propose the repaired
              plan for a fresh vote.
            </p>
          )}
        </section>
      ) : null}

      {!isReview && room.agreement ? (
        <section className="card">
          <div className="card-head">
            <div>
              <span className="badge tone-best">Current agreement</span>
              <h2 className="itinerary-title">{room.agreement.destinationName}</h2>
              <p className="muted">
                {formatDateRange(room.agreement.startDate, room.agreement.endDate)} · approved by{' '}
                {room.agreement.shared.approvals} travellers
              </p>
            </div>
            <Link className="btn subtle small" to={`/rooms/${room.roomId}/itinerary`}>
              Open itinerary
            </Link>
          </div>
          <div className="chips">
            {room.agreement.shared.activities.map((activity) => (
              <span key={activity} className="chip">
                {activity}
              </span>
            ))}
          </div>
          <p className="fine-print">
            To trigger a repair, edit your private budget or dates in preferences (the trip moves to review), or use
            the simulations below to explore weather and dates without saving anything.
          </p>
        </section>
      ) : null}

      {allReplied ? (
        <section className="card simulator">
          <div className="card-head">
            <div>
              <h3>Simulate dates or weather</h3>
              <p className="muted small">
                Preview-only simulations. Nothing is saved and no votes change. To change a saved budget or date
                limit, edit your private preferences.
              </p>
            </div>
            {simLabel ? <span className="badge tone-whatif">Showing {simLabel}</span> : null}
          </div>
          <ErrorNote>{simError}</ErrorNote>
          {preview?.note ? <InfoNote>{preview.note}</InfoNote> : null}
          <div className="sim-grid two">
            <div className="sim-group">
              <h4>Different dates</h4>
              <div className="field-row">
                <label className="field">
                  <span>New start date</span>
                  <input type="date" value={dateStart} onChange={(event) => setDateStart(event.target.value)} />
                </label>
                <label className="field">
                  <span>New end date</span>
                  <input type="date" value={dateEnd} onChange={(event) => setDateEnd(event.target.value)} />
                </label>
              </div>
              <button type="button" className="btn secondary small" onClick={simulateDates} disabled={simLoading}>
                {simLoading ? 'Checking…' : 'Preview new dates'}
              </button>
            </div>
            <div className="sim-group">
              <h4>Weather disruption</h4>
              <label className="field">
                <span>Destination hit by disruption</span>
                <select value={weatherDest} onChange={(event) => setWeatherDest(event.target.value)}>
                  <option value="">Choose destination</option>
                  {PACKAGES.map((pkg) => (
                    <option key={pkg.id} value={pkg.id}>
                      {pkg.name}, {pkg.region}
                    </option>
                  ))}
                </select>
              </label>
              <button type="button" className="btn secondary small" onClick={simulateWeather} disabled={simLoading}>
                {simLoading ? 'Checking…' : 'Simulate weather disruption'}
              </button>
            </div>
          </div>
          <div className="button-row">
            <button type="button" className="btn subtle small" onClick={() => void load()} disabled={loading || simLoading}>
              Reset to room state
            </button>
          </div>
        </section>
      ) : null}

      {room.history.length > 0 ? (
        <section className="card">
          <div className="card-head">
            <h2>History snapshots</h2>
            <Link className="small link" to={`/rooms/${room.roomId}/history`}>
              Open full history →
            </Link>
          </div>
          <ul className="history-list">
            {room.history.map((item) => (
              <li key={item.agreementId}>
                <span className="badge tone-historical">Historical</span>
                <span className="small">
                  <strong>{item.destinationName}</strong> · {formatDateRange(item.startDate, item.endDate)} ·{' '}
                  {item.shared.approvals} approvals · accepted {formatDateTime(item.acceptedAt)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
