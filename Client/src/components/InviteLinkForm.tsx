import { useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Clipboard, Link2 } from 'lucide-react';
import { InviteSecretSchema } from '../../../Shared/schemas';
import { Button, Field } from './ui';
import { setPendingInvite } from '../lib/session';

export function InviteLinkForm({ invitation = false }: { invitation?: boolean }) {
  const navigate = useNavigate();
  const [linkInput, setLinkInput] = useState('');
  const [linkError, setLinkError] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  const pasteLink = async () => {
    try {
      const text = (await navigator.clipboard.readText()).trim();
      if (!text) {
        setLinkError('Your clipboard is empty. Copy your invitation link first.');
        return;
      }
      setLinkInput(text);
      setLinkError('');
    } catch {
      setLinkError('Clipboard access is unavailable. Paste your link directly.');
    } finally {
      inputRef.current?.focus();
    }
  };

  const openInviteLink = (event: FormEvent) => {
    event.preventDefault();
    setLinkError('');
    const raw = linkInput.trim();
    if (!raw) {
      setLinkError('Paste the invite link a friend sent you.');
      inputRef.current?.focus();
      return;
    }
    try {
      const url = new URL(raw, window.location.origin);
      const match = /^\/join\/([^/]+)\/?$/.exec(url.pathname);
      const invite = InviteSecretSchema.safeParse({ secret: new URLSearchParams(url.hash.replace(/^#/, '')).get('invite') });
      if (!match || !['http:', 'https:'].includes(url.protocol) || !invite.success) {
        setLinkError('Use the complete SquadTrip invitation link from your organiser.');
        inputRef.current?.focus();
        return;
      }
      const roomId = decodeURIComponent(match[1]);
      setPendingInvite({ roomId, secret: invite.data.secret });
      setLinkInput('');
      navigate(`/join/${encodeURIComponent(roomId)}`);
    } catch {
      setLinkError('This link could not be read. Copy the invitation again.');
      inputRef.current?.focus();
    }
  };

  return (
    <form className={`invite-open-form${invitation ? ' join-invitation' : ''}`} onSubmit={openInviteLink} noValidate>
      {invitation && <p className="join-invitation-intro">Paste the invitation link your trip organiser shared.</p>}
      <div className={invitation ? 'join-link-row' : 'invite-field-row'}>
        <Field label={invitation ? 'Invitation link' : 'Invite link'} error={linkError} className="invite-open-field">
          <input
            type="text"
            ref={inputRef}
            placeholder={invitation ? 'Paste link here' : 'Paste your invitation link'}
            data-dialog-autofocus={invitation ? '' : undefined}
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            inputMode="url"
            value={linkInput}
            onChange={(event) => { setLinkInput(event.target.value); setLinkError(''); }}
          />
        </Field>
        {invitation && <button className="join-paste-button" type="button" onClick={() => void pasteLink()}>
          <Clipboard size={16} aria-hidden="true" /> Paste
        </button>}
      </div>
      <Button type="submit" variant={invitation ? 'primary' : 'secondary'} className="invite-open-btn"
        icon={invitation ? ArrowRight : undefined}>
        {invitation ? 'Open invitation' : 'Open invite'}
      </Button>
      {invitation && <p className="join-invitation-note"><Link2 size={14} aria-hidden="true" /> You'll review the trip before joining.</p>}
    </form>
  );
}
