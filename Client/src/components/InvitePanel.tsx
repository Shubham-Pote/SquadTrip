import { useState } from 'react';
import { Check, Copy, Share2, UserPlus } from 'lucide-react';
import type { InviteResponse, RoomView } from '../../../Shared/types';
import { api, errorText } from '../lib/api';
import { formatDateTime } from '../lib/format';
import { Button, Card, ErrorNote, Note } from './ui';

export function InvitePanel({ room, onChanged }: { room: RoomView; onChanged: () => void }) {
  const [secret, setSecret] = useState<string | null>(null);
  const [expiresAt, setExpiresAt] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [shared, setShared] = useState(false);

  if (!room.isOrganiser) return null;

  const roomOpen = room.status === 'collecting' || room.status === 'ready';
  const hasSeat = room.memberCount < room.size;
  const canInvite = roomOpen && hasSeat;
  const activeExpiry = expiresAt ?? room.inviteExpiresAt ?? null;
  const link = secret ? `${window.location.origin}/join/${room.roomId}#invite=${secret}` : null;

  const createInvite = async () => {
    setBusy(true);
    setError('');
    try {
      const data = await api.post<InviteResponse>(`/rooms/${room.roomId}/invites`);
      setSecret(data.secret);
      setExpiresAt(data.expiresAt);
      setCopied(false);
      setShared(false);
      onChanged();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setError('Could not copy automatically. Select the link and copy it.');
    }
  };

  const share = async () => {
    if (!link) return;
    const nav = navigator as Navigator & { share?: (data: { title?: string; text?: string; url?: string }) => Promise<void> };
    if (typeof nav.share === 'function') {
      try {
        await nav.share({ title: `Join ${room.name} on SquadTrip`, text: `Join our trip "${room.name}" on SquadTrip`, url: link });
        setShared(true);
        window.setTimeout(() => setShared(false), 2200);
        return;
      } catch (err) {
        if ((err as DOMException | undefined)?.name === 'AbortError') return;
      }
    }
    await copy();
  };

  return (
    <Card className="invite-panel" id="invite-panel">
      <div className="card-head">
        <div>
          <p className="eyebrow">Invite</p>
          <h3>Invite friends</h3>
        </div>
        <span className="muted small">
          {room.memberCount} of {room.size} joined
        </span>
      </div>

      <ErrorNote>{error}</ErrorNote>

      {link ? (
        <>
          <p className="muted small">
            Share this link in your group chat. It admits friends until it expires, is replaced, or the room fills.
          </p>
          <div className="invite-link-row">
            <code className="invite-link">{link}</code>
          </div>
          <div className="button-row">
            <Button variant="primary" size="sm" icon={shared ? Check : Share2} onClick={() => void share()}>
              {shared ? 'Shared' : 'Share'}
            </Button>
            <Button variant="secondary" size="sm" icon={copied ? Check : Copy} onClick={() => void copy()}>
              {copied ? 'Copied' : 'Copy link'}
            </Button>
            <Button variant="ghost" size="sm" onClick={() => void createInvite()} loading={busy} loadingLabel="Creating…" disabled={!canInvite}>
              Replace invitation
            </Button>
          </div>
          {activeExpiry ? <p className="fine-print">Link expires {formatDateTime(activeExpiry)}.</p> : null}
          <Note variant="warning" className="note-compact">
            Replacing the invitation stops the previous link from working. The secret stays in memory only, so reloading
            loses it.
          </Note>
        </>
      ) : room.inviteActive ? (
        <>
          <p className="muted small">
            An invitation is already active, but its link isn't kept on this device (links stay in memory only).
          </p>
          <Note variant="warning" className="note-compact">
            Creating a new link stops the previous one from working.
          </Note>
          <div className="button-row">
            <Button variant="primary" size="sm" onClick={() => void createInvite()} loading={busy} loadingLabel="Creating…" disabled={!canInvite}>
              Replace invitation
            </Button>
          </div>
        </>
      ) : canInvite ? (
        <>
          <p className="muted small">Create a private invite link to share with the group chat.</p>
          <div className="button-row">
            <Button variant="primary" size="sm" icon={UserPlus} onClick={() => void createInvite()} loading={busy} loadingLabel="Creating…">
              Invite friends
            </Button>
          </div>
        </>
      ) : (
        <Note variant="warning" className="note-compact">
          {room.memberCount >= room.size
            ? 'The room is full. Every seat is taken.'
            : 'Invitations are closed once voting or review starts.'}
        </Note>
      )}
    </Card>
  );
}
