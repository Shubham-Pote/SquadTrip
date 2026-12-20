import { useEffect, useState, type FormEvent } from "react";
import { TRAVELLER_PORTRAITS, type RoomSummary, type UserProfile } from "../../Shared/types";
import { ArrowLeft, Calendar, Check, Lock, Luggage, Pencil } from "./components/TripIcons";
import { TerrainIcon } from "./components/TravelKit";
import { REGIONS, regionForDestination, type TerrainId } from "./regions";
import { api, dates } from "./home";
import { Portrait, portraitId } from "./Portrait";
import "./profile.css";

// Row order in city-stamps.png. India is the reward for visiting all five.
const cities = ["Mussoorie", "Rishikesh", "Jaipur", "Manali", "Goa"];
const chapters: TerrainId[] = ["snow", "dune", "backwater", "cloud"];

function mrzFor(name: string, trips: number) {
  const surname = name.toUpperCase().replace(/[^A-Z ]/g, "").trim().replace(/\s+/g, "<").padEnd(20, "<").slice(0, 20);
  return `P<STU${surname}<<SQUADTRIP<<${String(trips).padStart(2, "0")}`;
}

function StampBook({ trips = [], error }: { trips: UserProfile["completedTrips"]; error: string }) {
  const visited = new Set(trips.map(trip => trip.destinationId));
  const count = cities.filter(city => visited.has(city.toLowerCase())).length;
  const earned = (city: string) => visited.has(city.toLowerCase());
  return <section className="stamp-book passport-pages" aria-labelledby="stamp-title">
    <div className="passport-head">
      <div><span className="passport-country">SquadTrip · Republic of Elsewhere</span><h2 id="stamp-title">Traveller’s passport</h2></div>
      <span className="passport-count" aria-label={`${count} of ${cities.length} city stamps collected`}>{count} / {cities.length} stamps</span>
    </div>
    {error ? <p role="alert">{error}</p> :
      <p className="passport-intro">Earn a stamp when a confirmed trip ends. Four terrains, one passport — collect all five cities for the India visa.</p>}
    <div className="passport-chapter-grid">
      {chapters.map(id => {
        const meta = REGIONS[id];
        const chapterCities = cities.filter(city => regionForDestination(city).id === id);
        const earnedCount = chapterCities.filter(earned).length;
        return <div className="passport-chapter" data-region={id} key={id}>
          <div className="chapter-head"><TerrainIcon id={id} size={19}/><span>{meta.chapter}</span><small>{earnedCount}/{chapterCities.length}</small></div>
          {chapterCities.length ? <ul>{chapterCities.map(city => {
            const index = cities.indexOf(city);
            const has = earned(city);
            return <li key={city} className={has ? "earned" : ""}>
              <span className="postage" aria-hidden="true" style={{ backgroundPosition: `${index % 2 * 100}% ${Math.floor(index / 2) * 50}%` }}/>
              <span className="stamp-label">
                <span aria-label={has ? "Collected" : "Locked"} role="img">{has ? <Check size={15}/> : <Lock size={14}/>}</span>
                {city}
              </span>
            </li>;
          })}</ul> : <p className="chapter-empty">An unopened chapter — Shillong, Sikkim and the cloud hills are waiting.</p>}
        </div>;
      })}
    </div>
    <div className={`passport-visa ${count === cities.length ? "earned" : ""}`} data-region="open">
      <div className="visa-copy">
        <span className="visa-kicker">Special visa · collect all five city stamps</span>
        <strong>Republic of India</strong>
        <p>{count === cities.length ? "Issued — your India stamp is in the passport." : `${cities.length - count} city ${cities.length - count === 1 ? "stamp" : "stamps"} to go.`}</p>
      </div>
      <span className="postage visa-art" aria-hidden="true" style={{ backgroundPosition: "100% 100%" }}/>
      <span className="visa-state">{count === cities.length ? <><Check size={15}/> Issued</> : <><Lock size={14}/> Locked</>}</span>
    </div>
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

  return <main className="setup account passport-page" data-region="open">
    <header>
      <button className="back" disabled={busy} onClick={() => onExit()}><ArrowLeft size={18}/> Back</button>
      <div className="setup-title"><span className="eyebrow">Passport office</span><h1>My profile</h1></div>
    </header>
    {!user || !shown ? <p role="status">{error || "Loading profile…"}</p> :
      <div className="account-body">
        <section className={draft ? "account-info" : "account-info profile-card"}>
          {!draft && <span className="passport-doc-type" aria-hidden="true">Traveller passport · Type P</span>}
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
            <div className="passport-meta" aria-hidden="true">
              <span><small>Surname / given name</small><strong>{shown.name.trim() || "Traveller"}</strong></span>
              <span><small>Trips completed</small><strong>{String(user.completedTrips?.length ?? 0).padStart(2, "0")}</strong></span>
              <span><small>Status</small><strong>{user.completedTrips?.length ? "Chapter explorer" : "New traveller"}</strong></span>
            </div>
            <CurrentTrips trips={trips}/>
            <div className="passport-mrz" aria-hidden="true">{mrzFor(shown.name ?? "", user.completedTrips?.length ?? 0)}</div>
          </>}
          {error && <p role="alert">{error}</p>}
        </section>
        <StampBook trips={user.completedTrips} error={stampError}/>
      </div>}
  </main>;
}
