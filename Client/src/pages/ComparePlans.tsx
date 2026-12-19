import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Pencil, RefreshCw, RouteOff, Users } from 'lucide-react';
import type { PreviewResponse, RoomMeView, RoomView } from '../../../Shared/types';
import { CandidateCard } from '../components/CandidateCard';
import { JourneyRail } from '../components/JourneyRail';
import { PageHeader } from '../components/PageHeader';
import { WhatIfSimulator } from '../components/WhatIfSimulator';
import {
  Avatar,
  Button,
  Card,
  EmptyState,
  ErrorNote,
  InfoNote,
  LoadingBlock,
  Note,
  StatusBadge,
} from '../components/ui';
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

  if (loading && !room) {
    return (
      <div className="page-center">
        <LoadingBlock label="Checking feasible trips…" />
      </div>
    );
  }
  if (error) {
    return (
      <div className="narrow stack">
        <Card>
          <h2>{error.notFound ? 'Trip unavailable' : 'Could not load options'}</h2>
          <ErrorNote>{error.message}</ErrorNote>
          <div className="button-row">
            {!error.notFound ? (
              <Button variant="primary" onClick={() => void load()}>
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
  if (!room) return null;

  const missing = room.members.filter((member) => !member.replied);
  const allReplied = room.memberCount > 0 && room.replyCount === room.memberCount;
  const myBudget = me?.preference?.budgetPaise;
  const organiserName = room.members.find((member) => member.isOrganiser)?.name ?? 'the organiser';
  const waitingTitle =
    missing.length === 1 && room.memberCount === room.size
      ? 'Waiting for one friend'
      : missing.length === 1
        ? 'Waiting for 1 reply'
        : `Waiting for ${missing.length} replies`;

  return (
    <div className="stack-lg compare-page">
      <PageHeader
        back={{ to: `/rooms/${room.roomId}`, label: room.name }}
        title="Compare feasible trips"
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
        Rates are fictional samples. Previewing writes nothing to the room, and personal costs are visible only to their
        owner.
      </Note>
      <ErrorNote>{refreshMessage || actionError}</ErrorNote>

      {!allReplied ? (
        <Card className="state-card">
          <EmptyState
            icon={Users}
            tone="sky"
            title={waitingTitle}
            actions={
              <>
                <Button to={`/rooms/${room.roomId}/preferences`} variant="primary" icon={Pencil}>
                  Edit preferences
                </Button>
                <Button to={`/rooms/${room.roomId}`} variant="subtle">
                  Back to room
                </Button>
              </>
            }
          >
            <p>
              {missing.map((member) => member.name).join(', ')} {missing.length === 1 ? "hasn't" : "haven't"} replied
              yet. Trips can be compared once every active member has shared their private preferences.
            </p>
            <div className="chips pending-chips">
              {missing.map((member) => (
                <span key={member.userId} className="person-chip">
                  <Avatar name={member.name} avatarId={member.avatarId} size="xs" />
                  {member.name}
                </span>
              ))}
            </div>
          </EmptyState>
        </Card>
      ) : loading && !preview ? (
        <Card>
          <LoadingBlock label="Checking every trip against everyone's limits…" />
        </Card>
      ) : preview?.noSolution ? (
        <Card className="state-card">
          <EmptyState
            icon={RouteOff}
            tone="ochre"
            title="Nothing fits everyone yet"
            actions={
              <>
                <Button to={`/rooms/${room.roomId}/preferences`} variant="primary" icon={Pencil}>
                  Edit preferences
                </Button>
                <Button variant="subtle" icon={RefreshCw} onClick={() => void load()}>
                  Refresh
                </Button>
              </>
            }
          >
            <ul className="reason-list">
              {preview.noSolution.reasons.map((reason) => (
                <li key={reason}>{reason}</li>
              ))}
            </ul>
            <p>
              These reasons never identify a traveller. Someone could widen their budget or dates privately, without
              sharing why in the group.
            </p>
            {myBudget !== undefined ? (
              <p className="small">
                <strong>Your own budget is {formatPaise(myBudget)}</strong> — only you see this.
              </p>
            ) : null}
          </EmptyState>
        </Card>
      ) : preview ? (
        <>
          {room.status === 'voting' || room.status === 'confirmed' ? (
            <Note variant="info">
              The room already has {room.status === 'confirmed' ? 'an agreed plan' : 'a proposal being voted on'}.
              The organiser can propose a different option; that replaces the current plan and starts a fresh vote.
            </Note>
          ) : null}
          {preview.candidates.length === 1 ? (
            <p className="single-note muted">
              The best fit is also the cheapest feasible option, so there is one recommendation.
            </p>
          ) : null}
          <div className={`candidate-grid ${preview.candidates.length === 1 ? 'single' : ''}`}>
            {preview.candidates.map((candidate, index) => (
              <CandidateCard
                key={candidate.candidateId}
                candidate={candidate}
                badge={index === 0 ? 'Best fit' : 'Cheaper alternative'}
                badgeTone={index === 0 ? 'best' : 'cheaper'}
                onPropose={room.isOrganiser && allReplied ? () => void propose(candidate.candidateId) : undefined}
                proposeLabel={room.agreement ? 'Propose as new plan' : 'Propose this trip'}
                proposing={proposingId === candidate.candidateId}
              />
            ))}
          </div>
          {!room.isOrganiser ? (
            <Note variant="info">
              Only {organiserName} can propose a plan. You'll be able to approve it or request changes in the vote step.
            </Note>
          ) : null}
        </>
      ) : (
        <Card className="state-card">
          <EmptyState
            icon={RefreshCw}
            tone="sky"
            title="Options are not loaded"
            actions={
              <Button variant="primary" onClick={() => void load()} loading={loading} loadingLabel="Refreshing…">
                Refresh
              </Button>
            }
          >
            <p>Refresh to run the comparison again.</p>
          </EmptyState>
        </Card>
      )}

      {room && allReplied ? (
        <WhatIfSimulator key={`${room.roomId}-${room.revision}`} room={room} onStale={() => void load()} />
      ) : null}
    </div>
  );
}
