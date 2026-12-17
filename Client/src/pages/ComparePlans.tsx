import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import type { PreviewResponse, RoomMeView, RoomView } from '../../../Shared/types';
import { CandidateCard } from '../components/CandidateCard';
import { WhatIfSimulator } from '../components/WhatIfSimulator';
import { ErrorNote, InfoNote, LoadingBlock, StatusBadge } from '../components/ui';
import { api, ApiError, errorText, isNotFound } from '../lib/api';
import { formatDateRange, formatPaise } from '../lib/format';
import { fetchRoomAndMe } from '../lib/roomData';

export default function ComparePlans() {
  const { roomId = '' } = useParams();
  const navigate = useNavigate();
  const [room, setRoom] = useState<RoomView | null>(null);
  const [me, setMe] = useState<RoomMeView | null>(null);
  const [preview, setPreview] = useState<PreviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<{ notFound: boolean; message: string } | null>(null);
  const [refreshMessage, setRefreshMessage] = useState('');
  const [actionError, setActionError] = useState('');
  const [proposingId, setProposingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setActionError('');
    setRefreshMessage('');
    try {
      const data = await fetchRoomAndMe(roomId);
      setRoom(data.room);
      setMe(data.me);
      setError(null);
      if (data.room.memberCount > 0 && data.room.replyCount === data.room.memberCount) {
        try {
          const result = await api.post<PreviewResponse>(`/rooms/${roomId}/preview`, {
            expectedRevision: data.room.revision,
            kind: 'compare',
          });
          setPreview(result);
        } catch (previewErr) {
          setPreview(null);
          if (previewErr instanceof ApiError && previewErr.status === 409) {
            setRefreshMessage('The room changed while loading options. Refresh to see the latest shortlist.');
          } else {
            throw previewErr;
          }
        }
      } else {
        setPreview(null);
      }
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

  const propose = async (candidateId: string) => {
    if (!room || !preview || !room.isOrganiser) return;
    if (
      room.agreement &&
      !window.confirm(
        'This replaces the agreed plan with a new proposal. The old agreement moves to history and everyone votes again. Continue?',
      )
    ) {
      return;
    }
    setProposingId(candidateId);
    setActionError('');
    try {
      await api.post(`/rooms/${room.roomId}/proposals`, {
        candidateId,
        catalogueVersion: preview.catalogueVersion,
        expectedRevision: room.revision,
      });
      navigate(`/rooms/${room.roomId}/vote`);
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        await load();
        setActionError('That option or the room changed while you were choosing. The latest shortlist is loaded now.');
      } else {
        setActionError(errorText(err));
      }
      setProposingId(null);
    }
  };

  if (loading && !room) return <LoadingBlock label="Checking feasible trips…" />;
  if (error) {
    return (
      <div className="narrow stack">
        <div className="card">
          <h2>{error.notFound ? 'Trip unavailable' : 'Could not load options'}</h2>
          <ErrorNote>{error.message}</ErrorNote>
          <div className="button-row">
            {!error.notFound ? (
              <button type="button" className="btn primary" onClick={() => void load()}>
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
  if (!room) return null;

  const missing = room.members.filter((member) => !member.replied);
  const allReplied = room.memberCount > 0 && room.replyCount === room.memberCount;
  const myBudget = me?.preference?.budgetPaise;

  return (
    <div className="stack-lg">
      <div className="page-head">
        <div>
          <Link className="back-link" to={`/rooms/${room.roomId}`}>
            ← {room.name}
          </Link>
          <div className="title-row">
            <h1>Compare feasible trips</h1>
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
        Rates are fictional samples. Previewing writes nothing to the room, and personal costs are visible only to
        their owner.
      </InfoNote>
      <ErrorNote>{refreshMessage || actionError}</ErrorNote>

      {!allReplied ? (
        <section className="card empty-state">
          <h2>
            {missing.length === 1 && room.memberCount === room.size
              ? 'Waiting for one friend'
              : missing.length === 1
                ? 'Waiting for 1 reply'
                : `Waiting for ${missing.length} replies`}
          </h2>
          <p className="muted">
            {missing.map((member) => member.name).join(', ')} {missing.length === 1 ? "hasn't" : "haven't"} replied
            yet. Trips can be compared once every active member has shared their private preferences.
          </p>
          <div className="button-row">
            <Link className="btn primary" to={`/rooms/${room.roomId}/preferences`}>
              Edit my preferences
            </Link>
            <Link className="btn subtle" to={`/rooms/${room.roomId}`}>
              Back to room
            </Link>
          </div>
        </section>
      ) : loading && !preview ? (
        <LoadingBlock label="Checking every trip against everyone's limits…" />
      ) : preview?.noSolution ? (
        <section className="card empty-state">
          <h2>Nothing fits everyone yet</h2>
          <ul>
            {preview.noSolution.reasons.map((reason) => (
              <li key={reason}>{reason}</li>
            ))}
          </ul>
          <p className="muted small">
            These reasons never identify a traveller. Someone could widen their budget or dates privately, without
            sharing why in the group.
          </p>
          {myBudget !== undefined ? (
            <p className="small">Your own budget is {formatPaise(myBudget)} — only you see this.</p>
          ) : null}
          <div className="button-row">
            <Link className="btn primary" to={`/rooms/${room.roomId}/preferences`}>
              Edit my preferences
            </Link>
            <button type="button" className="btn subtle" onClick={() => void load()}>
              Refresh
            </button>
          </div>
        </section>
      ) : preview ? (
        <>
          {room.status === 'voting' || room.status === 'confirmed' ? (
            <InfoNote>
              The room already has {room.status === 'confirmed' ? 'an agreed plan' : 'a proposal being voted on'}.
              The organiser can propose a different option; that replaces the current plan and starts a fresh vote.
            </InfoNote>
          ) : null}
          {preview.candidates.length === 1 ? (
            <p className="muted small">
              The best fit is also the cheapest feasible option, so there is one recommendation.
            </p>
          ) : null}
          <div className="candidate-grid">
            {preview.candidates.map((candidate, index) => (
              <CandidateCard
                key={candidate.candidateId}
                candidate={candidate}
                badge={index === 0 ? 'Best fit' : 'Cheaper alternative'}
                badgeTone={index === 0 ? 'best' : 'cheaper'}
                onPropose={
                  room.isOrganiser && allReplied ? () => void propose(candidate.candidateId) : undefined
                }
                proposeLabel={room.agreement ? 'Propose as new plan' : 'Propose this trip'}
                proposing={proposingId === candidate.candidateId}
                proposeDisabledReason={
                  room.isOrganiser ? undefined : 'Only the organiser can propose a trip. Everyone then votes on it.'
                }
              />
            ))}
          </div>
          {!room.isOrganiser ? (
            <p className="muted small">
              Only {room.members.find((m) => m.isOrganiser)?.name ?? 'the organiser'} can propose a plan. You'll be
              able to approve it or request changes in the vote step.
            </p>
          ) : null}
        </>
      ) : (
        <section className="card">
          <h2>Options are not loaded</h2>
          <p className="muted">Refresh to run the comparison again.</p>
        </section>
      )}

      {room && allReplied ? (
        <WhatIfSimulator key={`${room.roomId}-${room.revision}`} room={room} onStale={() => void load()} />
      ) : null}
    </div>
  );
}
