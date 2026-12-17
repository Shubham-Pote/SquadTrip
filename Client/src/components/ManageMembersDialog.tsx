import { useEffect, useState } from 'react';
import type { RoomView } from '../../../Shared/types';
import { api, errorText } from '../lib/api';
import { ErrorNote } from './ui';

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

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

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
    <div className="modal-backdrop" role="presentation" onClick={onClose}>
      <div className="modal card" role="dialog" aria-modal="true" aria-label="Manage members" onClick={(e) => e.stopPropagation()}>
        <div className="card-head">
          <h3>Manage members</h3>
          <button type="button" className="btn subtle small" onClick={onClose}>
            Close
          </button>
        </div>
        <p className="muted small">
          {room.memberCount} of {room.size} seats filled. Removing someone deletes their private answers, clears
          active votes and moves the trip to review. The seat does not reopen.
        </p>
        <ErrorNote>{error}</ErrorNote>
        <ul className="member-list">
          {room.members.map((member) => {
            const confirming = confirmId === member.userId;
            return (
              <li key={member.userId} className="member-row">
                <div className="member-main">
                  <span className="avatar small" aria-hidden="true">{member.name.charAt(0).toUpperCase()}</span>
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
                    <button
                      type="button"
                      className="btn danger small"
                      disabled={busyId === member.userId}
                      onClick={() => remove(member.userId)}
                    >
                      {busyId === member.userId ? 'Removing…' : 'Remove'}
                    </button>
                    <button type="button" className="btn subtle small" onClick={() => setConfirmId(null)}>
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button type="button" className="btn subtle small" onClick={() => setConfirmId(member.userId)}>
                    Remove
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
