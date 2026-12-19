import { useEffect, useState, type FormEvent } from "react";
import { TRAVELLER_PORTRAITS, type RoomSummary, type UserProfile } from "../../Shared/types";
import { ArrowLeft, Calendar, Check, Lock, Luggage, Pencil } from "./components/TripIcons";
import { api, dates } from "./home";
import { Portrait, portraitId } from "./Portrait";
import "./profile.css";

// Row order in city-stamps.png. India is the reward for visiting all five.
const cities = ["Mussoorie", "Rishikesh", "Jaipur", "Manali", "Goa"];

function StampBook({ trips = [], error }: { trips: UserProfile["completedTrips"]; error: string }) {
  const visited = new Set(trips.map(trip => trip.destinationId));
  const count = cities.filter(city => visited.has(city.toLowerCase())).length;
  return <section className="stamp-book" aria-labelledby="stamp-title">
    <div className="stamp-heading">
      <h2 id="stamp-title">City stamps</h2>
      <span>{count} / {cities.length} collected</span>
    </div>
    {error ? <p role="alert">{error}</p> :
      <p>Earn a stamp when a confirmed trip ends. Collect all five for the India stamp.</p>}
    <ul>{[...cities, "India"].map((city, index) => {
      const earned = city === "India" ? count === cities.length : visited.has(city.toLowerCase());
      return <li key={city} className={earned ? "earned" : ""}>
        <span className="postage" aria-hidden="true" style={{
          backgroundPosition: `${index % 2 * 100}% ${Math.floor(index / 2) * 50}%`,
        }}/>
        <span className="stamp-label">
          <span aria-label={earned ? "Collected" : "Locked"} role="img">{earned ? <Check size={15}/> : <Lock size={14}/>}</span>
          {city}
        </span>
      </li>;
    })}</ul>
  </section>;
}

function CurrentTrips({ trips }: { trips: RoomSummary[] | undefined }) {
  return <section className="current-trips">
    <h3><Luggage size={20}/>{!trips ? "Trips unavailable" : trips.length === 0 ? "No active trips" :
      trips.length === 1 ? "1 active trip" : `${trips.length} active trips`}</h3>
    {trips?.slice(0, 3).map(trip => {
      const { startDate, endDate } = trip.confirmedTrip ?? trip;
      return <div key={trip.roomId}>
        <div><strong title={trip.name}>{trip.name}</strong>
          <p><Calendar size={15}/>{dates.formatRange(new Date(startDate), new Date(endDate))}</p>
        </div>
        <span>{trip.status}</span>
      </div>;
    })}
  </section>;
}

export function Profile({ onExit, onUser }: { onExit: () => void; onUser: (user: UserProfile) => void }) {
  const [user, setUser] = useState<UserProfile>();
  const [draft, setDraft] = useState<UserProfile>();
  const [trips, setTrips] = useState<RoomSummary[]>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [stampError, setStampError] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      let profile = await api<UserProfile>("/me");
      if (!active) return;
      try {
        const { rooms } = await api<{ rooms: RoomSummary[] }>("/rooms");
        const today = new Date().toISOString().slice(0, 10);
        if (!active) return;
        setTrips(rooms.filter(room => (room.confirmedTrip ?? room).endDate >= today)
          .sort((a, b) => (a.confirmedTrip ?? a).startDate.localeCompare((b.confirmedTrip ?? b).startDate)));
        for (const room of rooms) {
          if (!active) return;
          if (room.status === "confirmed" && room.confirmedTrip && room.confirmedTrip.endDate < today &&
              !profile.completedTrips?.some(trip => trip.roomId === room.roomId)) {
            profile = await api<UserProfile>("/profile", { completeTripId: room.roomId }, "PATCH");
          }
        }
      } catch {
        if (active) setStampError("Some stamps may be missing. Reopen your profile to try again.");
      }
      if (active) setUser(profile);
    }
    load().catch(e => { if (active) setError(e.message); });
    return () => { active = false; };
  }, []);

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!draft || busy) return;
    setBusy(true);
    setError("");
    try {
      const { name, bio, avatarId } = draft;
      const saved = await api<UserProfile>("/profile", { name, bio, avatarId }, "PATCH");
      setUser(saved);
      setDraft(undefined);
      onUser(saved);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const shown = draft ?? user;
  function stopEditing() {
    setDraft(undefined);
    setError("");
  }

  return <main className="setup account">
    <header>
      <button className="back" disabled={busy} onClick={() => onExit()}><ArrowLeft size={18}/> Back</button>
      <h1>My profile</h1>
    </header>
    {!user || !shown ? <p role="status">{error || "Loading profile…"}</p> :
      <div className="account-body">
        <section className={draft ? "account-info" : "account-info profile-card"}>
          <div className="identity-preview">
            <Portrait {...shown}/>
            <div className="profile-name"><h2 title={shown.name}>{shown.name.trim() || "Traveller"}</h2>
              <p>{user.completedTrips?.length ?? 0} completed {user.completedTrips?.length === 1 ? "trip" : "trips"}</p>
            </div>
            {!draft && <button className="edit-profile" aria-label="Edit profile" title="Edit profile"
              onClick={() => setDraft({...user, avatarId: portraitId(user)})}>
              <Pencil size={19}/>
            </button>}
          </div>
          {draft ? <form onSubmit={save} onChange={() => setError("")}>
            <fieldset disabled={busy}>
              <fieldset className="avatar-picker">
                <legend>Choose your avatar</legend>
                {TRAVELLER_PORTRAITS.map(id => <label key={id} title={id}>
                  <input type="radio" name="avatar" aria-label={id} checked={portraitId(draft) === id}
                    onChange={() => setDraft({...draft, avatarId: id})}/>
                  <Portrait {...draft} avatarId={id}/>
                </label>)}
              </fieldset>
              <label>Display name
                <input autoFocus value={draft.name} required maxLength={60} pattern=".*\S.*" autoComplete="nickname"
                  onChange={e => setDraft({...draft, name: e.target.value})}/>
              </label>
              <label><span>Bio <small>{draft.bio?.length ?? 0} / 180</small></span>
                <textarea rows={3} maxLength={180} placeholder="What’s your idea of a perfect trip?"
                  value={draft.bio ?? ""} onChange={e => setDraft({...draft, bio: e.target.value})}/>
              </label>
              <div className="profile-actions">
                <button type="button" onClick={stopEditing}>Cancel</button>
                <button className="confirm">{busy ? "Saving…" : "Save changes"}</button>
              </div>
            </fieldset>
          </form> : <>
            {user.bio && <p className="bio" title={user.bio}>{user.bio}</p>}
            <CurrentTrips trips={trips}/>
          </>}
          {error && <p role="alert">{error}</p>}
        </section>
        <StampBook trips={user.completedTrips} error={stampError}/>
      </div>}
  </main>;
}
