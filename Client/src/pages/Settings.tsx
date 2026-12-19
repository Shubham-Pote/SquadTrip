import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowUpRight, Check, LockKeyhole, LogOut, Pencil, Stamp, X } from 'lucide-react';
import { PACKAGES } from '../../../Data/packages';
import { PROFILE_AVATARS, type CompletedTrip, type MeView, type ProfileAvatar, type RoomSummary, type UserProfile } from '../../../Shared/types';
import { Button, Dialog, ErrorNote, LoadingBlock, StatusBadge } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { api, errorText } from '../lib/api';
import { formatDateRange } from '../lib/format';
import { CHARACTER_NAMES, characterImage, destinationStamp } from '../lib/profileArtwork';
import '../styles/profile-journal.css';

type ProfileChanges = Partial<Pick<UserProfile, 'name' | 'bio' | 'avatarId'>> & { completeTripId?: string };

export default function Settings() {
  const { user, signOut, updateUserProfile } = useAuth();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [rooms, setRooms] = useState<RoomSummary[]>([]);
  const [loadError, setLoadError] = useState('');
  const [retry, setRetry] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState('');
  const [bio, setBio] = useState('');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [tripsOpen, setTripsOpen] = useState(false);
  const [choice, setChoice] = useState<ProfileAvatar>('explorer');
  const [newStamp, setNewStamp] = useState<string>();
  const nameEdit = useRef<HTMLButtonElement>(null);
  const nameInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editing) nameInput.current?.focus();
  }, [editing]);

  useEffect(() => {
    let cancelled = false;
    setLoadError('');
    Promise.all([api.get<MeView>('/me'), api.get<{ rooms: RoomSummary[] }>('/rooms')])
      .then(([me, trips]) => {
        if (cancelled) return;
        setProfile(me);
        setRooms(trips.rooms);
        updateUserProfile(me);
      })
      .catch(err => { if (!cancelled) setLoadError(errorText(err)); });
    return () => { cancelled = true; };
  }, [user?.userId, retry, updateUserProfile]);

  const save = async (changes: ProfileChanges) => {
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const updated = await api.patch<UserProfile>('/profile', changes);
      setProfile(updated);
      updateUserProfile(updated);
      setNotice(changes.completeTripId ? 'Adventure recorded in your journal.' : 'Profile saved.');
      return updated;
    } catch (err) {
      setError(errorText(err));
      return null;
    } finally {
      setSaving(false);
    }
  };

  function openEditor() {
    if (!profile) return;
    setName(profile.name);
    setBio(profile.bio ?? '');
    setError('');
    setEditing(true);
  }

  function closeEditor() {
    setEditing(false);
    setError('');
    requestAnimationFrame(() => nameEdit.current?.focus());
  }

  async function submitIdentity(event: FormEvent) {
    event.preventDefault();
    if (!name.trim()) { setError('Enter your name.'); return; }
    if (await save({ name: name.trim(), bio: bio.trim() })) closeEditor();
  }

  async function collectStamp(roomId: string) {
    const updated = await save({ completeTripId: roomId });
    const trip = updated?.completedTrips?.find(item => item.roomId === roomId);
    if (trip) setNewStamp(trip.destinationId);
  }

  const completed = profile?.completedTrips ?? [];
  const completedIds = new Set(completed.map(trip => trip.roomId));
  const visited = new Set(completed.map(trip => trip.destinationId));
  const today = new Date().toISOString().slice(0, 10);
  const upcoming = rooms.filter(room => !completedIds.has(room.roomId) && (room.confirmedTrip?.endDate ?? room.endDate) >= today)
    .sort((a, b) => (a.confirmedTrip?.startDate ?? a.startDate).localeCompare(b.confirmedTrip?.startDate ?? b.startDate));
  const past = rooms.filter(room => !completedIds.has(room.roomId) && (room.confirmedTrip?.endDate ?? room.endDate) < today)
    .sort((a, b) => (b.confirmedTrip?.endDate ?? b.endDate).localeCompare(a.confirmedTrip?.endDate ?? a.endDate));
  const memories = completed.slice().sort((a, b) => b.endDate.localeCompare(a.endDate));
  const previewTrip = past.find(room => room.confirmedTrip) ?? upcoming[0] ?? past[0];
  const character = profile?.avatarId ?? 'explorer';
  const allDestinations = [...PACKAGES.map(place => ({ id: place.id, name: place.name })), ...completed
    .filter((trip, index) => !PACKAGES.some(place => place.id === trip.destinationId) && completed.findIndex(other => other.destinationId === trip.destinationId) === index)
    .map(trip => ({ id: trip.destinationId, name: trip.destinationName }))];

  return (
    <div className="profile-journal travel-theme">
      <div className="journal-wrap">
        <header className="journal-top">
          <Link to="/" className="creation-back"><ArrowLeft size={20} aria-hidden="true" /> Back</Link>
          <h1>My travel journal</h1>
        </header>
        {loadError ? <div className="journal-load"><ErrorNote>{loadError}</ErrorNote><Button onClick={() => setRetry(value => value + 1)}>Try again</Button></div>
          : !profile ? <div className="journal-load"><LoadingBlock label="Opening your journal…" /></div>
          : <div className="journal-book">
            <section className="journal-identity" aria-label="Your profile">
              <div className="journal-profile-row">
                <button type="button" className="journal-character" aria-label="Change your traveller character" disabled={saving || editing}
                  onClick={() => { setChoice(character); setError(''); setPickerOpen(true); }}>
                  <img key={character} src={characterImage(character)} alt={CHARACTER_NAMES[character]} />
                </button>
                {!editing && <div className="journal-profile-copy">
                  <div className="journal-name"><h2 title={profile.name}>{profile.name}</h2><button ref={nameEdit} type="button" aria-label="Edit name and bio" onClick={openEditor} disabled={saving}><Pencil size={16} aria-hidden="true" /></button></div>
                  {profile.bio ? <p className="journal-bio">{profile.bio}</p> : <button type="button" className="journal-text-action" onClick={openEditor}>Add bio</button>}
                </div>}
              </div>
              {editing ? (
                <form className="journal-edit" onSubmit={submitIdentity} aria-busy={saving}>
                  <label htmlFor="profile-name">Your name</label>
                  <input id="profile-name" ref={nameInput} value={name} maxLength={60} required onChange={event => setName(event.target.value)} />
                  <label htmlFor="profile-bio">A little about you</label>
                  <textarea id="profile-bio" value={bio} maxLength={180} rows={3} onChange={event => setBio(event.target.value)} />
                  <ErrorNote>{error}</ErrorNote>
                  <div className="journal-edit-actions"><Button variant="ghost" onClick={closeEditor} disabled={saving} icon={X}>Cancel</Button><Button type="submit" loading={saving} icon={Check}>Save</Button></div>
                </form>
              ) : null}
              <dl className="journal-stats">
                <div><dt>Adventures</dt><dd>{completed.length}</dd></div>
                <div><dt>Places visited</dt><dd>{visited.size}</dd></div>
                <div><dt>Upcoming</dt><dd>{upcoming.length}</dd></div>
              </dl>
              <section className="journal-trips" aria-labelledby="journey-heading">
                <div className="journal-section-heading"><h2 id="journey-heading">Trips</h2><button type="button" className="journal-text-action" onClick={() => { setError(''); setTripsOpen(true); }}>View all <ArrowUpRight size={15} aria-hidden="true" /></button></div>
                {previewTrip ? <TripPostcard room={previewTrip} onComplete={past.includes(previewTrip) && previewTrip.confirmedTrip ? () => collectStamp(previewTrip.roomId) : undefined} saving={saving || editing || pickerOpen} compact />
                  : memories[0] ? <CompletedPostcard trip={memories[0]} available={rooms.some(room => room.roomId === memories[0].roomId)} />
                  : <p className="journal-empty"><Link to="/rooms/new">Plan a trip <ArrowUpRight size={14} aria-hidden="true" /></Link></p>}
                {!editing && !pickerOpen && !tripsOpen && <ErrorNote>{error}</ErrorNote>}
                <p className="journal-notice" role="status">{notice}</p>
              </section>
              <footer className="journal-account">
                <details>
                  <summary>Account &amp; privacy</summary>
                  <div className="journal-privacy-copy">
                    <p>Your bio and journal are private. Fellow travellers can see your name and character.</p>
                    <p>Sign out clears this tab's session. No real bookings or payments are made.</p>
                  </div>
                </details>
                <button type="button" className="journal-text-action" onClick={signOut} disabled={saving}><LogOut size={16} aria-hidden="true" /> Sign out</button>
              </footer>
            </section>
            <section className="journal-collection" aria-label="Destination stamp collection">
                <ul className="journal-stamps">
                  {allDestinations.map(place => {
                    const trip = completed.find(item => item.destinationId === place.id);
                    return (
                      <li key={place.id} className={(trip ? 'stamp-collected' : 'stamp-locked') + (newStamp === place.id ? ' stamp-new' : '')}>
                        <div className="stamp-art" title={place.name + (trip ? ' · ' + formatDateRange(trip.startDate, trip.endDate) : ' · Yet to visit')}>
                          <img src={destinationStamp(place.id)} alt={place.name + (trip ? ', collected' : ', yet to visit')} />
                          {!trip && <span className="stamp-lock" aria-hidden="true"><LockKeyhole size={14} /></span>}
                        </div>
                      </li>
                    );
                  })}
                </ul>
            </section>
          </div>}
      </div>
      {tripsOpen && <Dialog title="Trip journal" appearance="travel" onClose={() => { if (!saving) { setTripsOpen(false); setError(''); } }}
        footer={<Button to="/trips" variant="secondary">My trips</Button>}>
        {upcoming.length === 0 && past.length === 0 && memories.length === 0 && <p className="journal-empty">No trips yet.</p>}
        {upcoming.map(room => <TripPostcard key={room.roomId} room={room} />)}
        {past.map(room => <TripPostcard key={room.roomId} room={room} onComplete={room.confirmedTrip ? () => collectStamp(room.roomId) : undefined} saving={saving} />)}
        {memories.map(trip => <CompletedPostcard key={trip.roomId} trip={trip} available={rooms.some(room => room.roomId === trip.roomId)} />)}
        <ErrorNote>{error}</ErrorNote>
      </Dialog>}
      {pickerOpen && <Dialog title="Choose your character" appearance="travel" onClose={() => { if (!saving) { setPickerOpen(false); setError(''); } }}
        footer={<><Button variant="ghost" disabled={saving} onClick={() => { setPickerOpen(false); setError(''); }}>Cancel</Button><Button loading={saving} onClick={async () => { if (await save({ avatarId: choice })) setPickerOpen(false); }}>Use this character</Button></>}>
        <fieldset className="character-picker" disabled={saving}><legend className="sr-only">Select a character</legend>
          {PROFILE_AVATARS.map(id => (
            <label key={id} className={'character-option' + (id === choice ? ' is-selected' : '')}>
              <input type="radio" name="character" value={id} checked={id === choice} onChange={() => setChoice(id)} />
              <img src={characterImage(id)} alt="" />
              <span>{CHARACTER_NAMES[id]}</span>
              {id === choice && <Check className="character-selected-check" size={18} aria-hidden="true" />}
            </label>
          ))}
        </fieldset>
        <ErrorNote>{error}</ErrorNote>
      </Dialog>}
    </div>
  );
}
function TripPostcard({ room, onComplete, saving, compact }: { room: RoomSummary; onComplete?: () => void; saving?: boolean; compact?: boolean }) {
  const destinationId = room.confirmedTrip?.destinationId ?? PACKAGES.find(place => place.name.toLowerCase() === room.destination?.toLowerCase())?.id;
  return (
    <article className="journey-postcard">
      <img src={destinationStamp(destinationId ?? 'india')} alt="" className="postcard-art" />
      <div className="postcard-copy">
        <Link to={'/rooms/' + room.roomId} className="postcard-title">{room.name} <ArrowUpRight size={15} aria-hidden="true" /></Link>
        <p>{formatDateRange(room.confirmedTrip?.startDate ?? room.startDate, room.confirmedTrip?.endDate ?? room.endDate)}</p>
        {!compact && <StatusBadge status={room.status} />}
        {onComplete && <button type="button" className="journal-text-action" disabled={saving} onClick={onComplete}><Stamp size={15} aria-hidden="true" /> Record completed trip</button>}
      </div>
    </article>
  );
}

function CompletedPostcard({ trip, available }: { trip: CompletedTrip; available: boolean }) {
  return (
    <article className="journey-postcard completed-postcard">
      <img src={destinationStamp(trip.destinationId)} alt="" className="postcard-art" />
      <div className="postcard-copy">
        {available ? <Link to={'/rooms/' + trip.roomId} className="postcard-title">{trip.name} <ArrowUpRight size={15} aria-hidden="true" /></Link> : <strong className="postcard-title">{trip.name}</strong>}
        <p>{trip.destinationName} · {formatDateRange(trip.startDate, trip.endDate)}</p>
        <span className="postcard-complete"><Check size={15} aria-hidden="true" /> Adventure completed</span>
      </div>
    </article>
  );
}
