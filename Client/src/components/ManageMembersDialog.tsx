import { useState } from 'react';
import type { RoomView } from '../../../Shared/types';
import { api, errorText } from '../lib/api';
import { Avatar, Button, Dialog, ErrorNote } from './ui';

export function ManageMembersDialog({
  room,
  onClose,
  onChanged,
}: {
  room: RoomView;
  onClose: () => void;
  onChanged: () => void;
}) {
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState('');

  const remove = async (userId: string) => {
    setBusyId(userId);
    setError('');
    try {
      await api.post(`/rooms/${room.roomId}/members/${userId}/remove`);
      setConfirmId(null);
      onChanged();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <Dialog
      title="Manage members"
      onClose={onClose}
      footer={
        <Button variant="subtle" onClick={onClose}>
          Close
        </Button>
      }
    >
      <p className="muted small">
        {room.memberCount} of {room.size} seats filled. Removing someone deletes their private answers, clears active
        votes and moves the trip to review. The seat does not reopen.
      </p>
      <ErrorNote>{error}</ErrorNote>
      <ul className="member-list dialog-member-list">
        {room.members.map((member) => {
          const confirming = confirmId === member.userId;
          return (
            <li key={member.userId} className="member-row">
              <div className="member-main">
                <Avatar name={member.name} avatarId={member.avatarId} size="md" />
                <div>
                  <strong>
                    {member.name}
                    {member.isOrganiser ? ' · Organiser' : ''}
                  </strong>
                  <div className="muted small">{member.replied ? 'Preferences saved' : 'Waiting for preferences'}</div>
                </div>
              </div>
              {member.isOrganiser ? null : confirming ? (
                <div className="confirm-row">
                  <span className="small">Remove {member.name}?</span>
                  <Button
                    variant="danger"
                    size="sm"
                    loading={busyId === member.userId}
                    loadingLabel="Removing…"
                    onClick={() => void remove(member.userId)}
                  >
                    Remove
                  </Button>
                  <Button variant="subtle" size="sm" onClick={() => setConfirmId(null)} disabled={busyId === member.userId}>
                    Cancel
                  </Button>
                </div>
              ) : (
                <Button variant="subtle" size="sm" onClick={() => setConfirmId(member.userId)}>
                  Remove
                </Button>
              )}
            </li>
          );
        })}
      </ul>
    </Dialog>
  );
}
