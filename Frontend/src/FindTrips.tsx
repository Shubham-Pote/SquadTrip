import { useEffect, useRef, useState, type FormEvent } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Compass, Globe2, MapPin, Route, UserPlus, Users } from "lucide-react";
import { TRAVEL_STYLES, TRAVEL_STYLE_LABELS, type JoinApplication, type PublicTripOverview, type TravelStyle } from "../../Shared/types";
import { DEPARTURE_SUGGESTIONS } from "../../Shared/locations";
import { LocationInput } from "./LocationInput";
import { ArrowLeft, ArrowRight, Calendar, Check, Close, Refresh, Search, Squad } from "./components/TripIcons";
import { Postmark, TerrainIcon } from "./components/TravelKit";
import { TripProgress, tripStatus } from "./components/TripProgress";
import { TERRAINS, regionForRoom, routeCode, type TerrainId } from "./regions";
import { useReveal, useSmoothScroll } from "./cinematic";
import { useAutoRefresh } from "./useAutoRefresh";
import { api, dates } from "./home";
import { Portrait } from "./Portrait";
import "./find-trips.css";

function dateRange(trip: PublicTripOverview) {
  return dates.formatRange(new Date(trip.startDate), new Date(trip.endDate));
}

function availability(trip: PublicTripOverview) {
  if (trip.joined) return "You're in";
  if (trip.requestStatus === "declined") return "Request declined";
  if (trip.requestStatus === "pending") return "Application pending";
  if (trip.acceptingRequests) return "Open to join";
  return trip.memberCount >= trip.size ? "Squad full" : "Not accepting requests";
}

function PublicTripCard({ trip, onOpen }: { trip: PublicTripOverview; onOpen: () => void }) {
  const seats = Math.max(0, trip.size - trip.memberCount);
  const region = regionForRoom(trip.roomId, trip.destination, trip.terrain);
  return <button className="discover-trip-card" data-region={region.id} data-reveal-item onClick={onOpen}>
    <div className="discover-card-art" data-destination={trip.destination?.toLowerCase()}>
      <Postmark region={region.id} label={trip.destination || "Open"} detail={region.stampWord} className="card-postmark"/>
      <span className="discover-availability" data-open={trip.acceptingRequests && !trip.joined && trip.requestStatus === "none"}>{availability(trip)}</span>
      <span className="discover-card-place"><MapPin size={15}/>{trip.destination || "Destination open"}</span>
    </div>
    <div className="discover-card-body">
      <div className="card-route"><span className="card-code" aria-hidden="true">{routeCode(trip.destination)}</span><small><TerrainIcon id={region.id} size={14}/>{region.chapter}</small></div>
      <h2>{trip.name}</h2>
      <span className="discover-card-dates"><Calendar size={17}/>{dateRange(trip)}</span>
      <div className="discover-card-host"><Portrait {...trip.organiser}/><span><small>Organiser</small><strong>{trip.organiser.name}</strong></span></div>
      <div className="discover-card-seats"><span><Squad size={18}/>{trip.memberCount} of {trip.size} joined</span><strong>{seats ? `${seats} ${seats === 1 ? "seat" : "seats"} left` : "Full"}</strong></div>
      <div className="room-meter" aria-hidden="true"><span style={{ width: `${Math.min(100, trip.memberCount * 100 / trip.size)}%` }}/></div>
      <div className="discover-card-footer"><span>{tripStatus(trip)}</span><span>View trip <ArrowRight size={17}/></span></div>
    </div>
  </button>;
}

function JoinApplicationDialog({ trip, busy, open, onOpenChange, onAsk }: {
  trip: PublicTripOverview; busy: boolean; open: boolean; onOpenChange: (open: boolean) => void;
  onAsk: (application: JoinApplication) => Promise<string | null>;
}) {
  const [message, setMessage] = useState("");
  const [origin, setOrigin] = useState("");
  const [originPlaceId, setOriginPlaceId] = useState<string>();
  const [style, setStyle] = useState<TravelStyle | "">("");
  const [formError, setFormError] = useState("");
  const [sending, setSending] = useState(false);
  const trimmed = message.trim();

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (sending || busy || trimmed.length < 10) return;
    setSending(true);
    setFormError("");
    const error = await onAsk({ message: trimmed, ...(style ? { travelStyle: style } : {}), ...(origin.trim() ? { origin: origin.trim(), originPlaceId } : {}) });
    setSending(false);
    if (error) setFormError(error);
    else { setMessage(""); setOrigin(""); setOriginPlaceId(undefined); setStyle(""); onOpenChange(false); }
  }

  return <Dialog.Root open={open} onOpenChange={next => { if (!sending) { setFormError(""); onOpenChange(next); } }}>
    <Dialog.Portal>
      <Dialog.Overlay className="veil"/>
      <Dialog.Content className="paper modal apply-modal" aria-describedby={undefined}>
        <Dialog.Title>Apply to join {trip.name}</Dialog.Title>
        <Dialog.Close aria-label="Close application"><Close size={18}/></Dialog.Close>
        <p className="apply-intro">The organiser reviews every application before deciding who joins the squad.</p>
        <form className="apply-form" onSubmit={submit}>
          <label>Why do you want to join?
            <textarea rows={4} value={message} onChange={e => setMessage(e.target.value)} maxLength={300} required minLength={10}
              placeholder="Share a line about why this trip suits you and what you'd bring to the squad…"/>
            <small>{trimmed.length} / 300 · at least 10 characters</small>
          </label>
          <div className="apply-row">
            <label>Travel style
              <select value={style} onChange={e => setStyle(e.target.value as TravelStyle | "")}>
                <option value="">No preference</option>
                {TRAVEL_STYLES.map(value => <option key={value} value={value}>{TRAVEL_STYLE_LABELS[value]}</option>)}
              </select>
            </label>
            <div><label htmlFor="application-origin">Leaving from</label>
              <LocationInput id="application-origin" value={origin} fallback={Object.keys(DEPARTURE_SUGGESTIONS)} maxLength={60} placeholder="e.g. Pune"
                onChange={(name, place) => { setOrigin(name); setOriginPlaceId(place?.id); }}/>
            </div>
          </div>
          {formError && <p role="alert">{formError}</p>}
          <div className="room-button-row">
            <button type="button" className="room-secondary" disabled={sending} onClick={() => onOpenChange(false)}>Cancel</button>
            <button className="room-primary" disabled={sending || busy || trimmed.length < 10}>{sending ? "Sending…" : "Send application"}</button>
          </div>
        </form>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}

function PublicTripDetails({ trip, busy, onAsk, onRefresh, onMemberRoom }: {
  trip: PublicTripOverview; busy: boolean; onRefresh: () => void; onMemberRoom: () => void;
  onAsk: (application: JoinApplication) => Promise<string | null>;
}) {
  const [applying, setApplying] = useState(false);
  const canAsk = trip.acceptingRequests && trip.requestStatus === "none" && !trip.joined;
  const progress = Math.round(100 * trip.replyCount / Math.max(1, trip.memberCount));
  const remaining = Math.max(0, trip.size - trip.memberCount);
  const region = regionForRoom(trip.roomId, trip.destination, trip.terrain);
  return <>
    <section className="room-hero discover-detail-hero" aria-label="Trip overview">
      <Postmark region={region.id} label={trip.destination || "Open"} detail={region.stampWord} className="detail-postmark"/>
      <div className="room-hero-copy"><span className="room-destination"><MapPin size={17}/>{trip.destination || "Destination to be decided"} · {routeCode(trip.destination)}</span><span className="hero-chapter">{region.chapter}</span><h1>{trip.name}</h1>
        {trip.description && <p className="trip-description">{trip.description}</p>}
        <div className="room-meta"><span><Calendar size={18}/>{dateRange(trip)}</span><span><Squad size={19}/>{trip.memberCount} of {trip.size} travellers</span><span className="room-state" data-status={trip.status}>{tripStatus(trip)}</span></div>
      </div>
      <div className="room-hero-actions"><button className="room-primary" disabled={busy || (!trip.joined && !canAsk)} onClick={trip.joined ? onMemberRoom : () => setApplying(true)}>
        {trip.joined ? <ArrowRight size={18}/> : trip.requestStatus === "pending" ? <Check size={19}/> : <UserPlus size={18}/>}{trip.joined ? "Open trip" : trip.requestStatus !== "none" ? availability(trip) : canAsk ? "Apply to join" : "Joining unavailable"}
      </button><button className="room-icon-button" disabled={busy} aria-label="Refresh trip" onClick={onRefresh}><Refresh size={21}/></button></div>
    </section>
    <div className="discover-overview-label"><h2>Overview</h2><span><Globe2 size={15}/> Public trip</span></div>
    <div className="discover-overview-grid">
      <section className="room-card discover-details"><div className="room-card-heading"><h2><Compass size={21}/> Trip details</h2></div>
        <dl className="discover-detail-list"><div><MapPin size={20}/><dt>Destination</dt><dd>{trip.destination || "To be decided"}</dd></div><div><Calendar size={20}/><dt>Travel dates</dt><dd>{dateRange(trip)}</dd></div><div><Users size={20}/><dt>Squad size</dt><dd>{trip.memberCount} of {trip.size} travellers</dd></div><div><UserPlus size={20}/><dt>Available seats</dt><dd>{remaining} {remaining === 1 ? "seat" : "seats"}</dd></div></dl>
        <div className="discover-host-overview"><Portrait {...trip.organiser}/><div><small>Trip organiser</small><strong>{trip.organiser.name}</strong></div></div>
      </section>
      <section className="room-card room-progress"><div className="room-card-heading"><h2><Route size={21}/> Trip progress</h2></div><TripProgress room={trip}/>
        <div className="discover-progress-summary"><span>{trip.status === "voting" || trip.status === "confirmed" ? `${trip.approvalCount} of ${trip.memberCount} travellers approved` : `${trip.replyCount} of ${trip.memberCount} travellers ready`}</span><div className="room-meter" role="progressbar" aria-label={trip.status === "voting" || trip.status === "confirmed" ? "Approvals" : "Preferences received"} aria-valuemin={0} aria-valuemax={100} aria-valuenow={trip.status === "voting" || trip.status === "confirmed" ? Math.round(100 * trip.approvalCount / Math.max(1, trip.memberCount)) : progress}><span style={{ width: `${trip.status === "voting" || trip.status === "confirmed" ? Math.round(100 * trip.approvalCount / Math.max(1, trip.memberCount)) : progress}%` }}/></div></div>
      </section>
    </div>
    <section className="room-action discover-join-action"><div><h2>{trip.joined ? "You're part of this squad" : trip.requestStatus === "pending" ? "Your application is with the organiser" : trip.requestStatus === "declined" ? "The organiser declined your request" : canAsk ? "Want to join this adventure?" : "This squad is no longer taking requests"}</h2>
      <p>{trip.joined ? "Open your trip to submit preferences and plan together." : trip.requestStatus === "pending" ? "This page updates automatically when the organiser decides." : trip.requestStatus === "declined" ? "You can browse other public trips." : canAsk ? "Send a short application. The organiser reviews every request and decides who joins." : "Explore other trips to find a squad with available seats."}</p></div>
    </section>
    {canAsk && <JoinApplicationDialog trip={trip} busy={busy} open={applying} onOpenChange={setApplying} onAsk={onAsk}/>}
  </>;
}

export function FindTrips({ tripId, onBack, onSelect, onMemberRoom }: { tripId?: string; onBack: () => void; onSelect: (id: string) => void; onMemberRoom: (id: string) => void }) {
  const [trips, setTrips] = useState<PublicTripOverview[]>([]);
  const [trip, setTrip] = useState<PublicTripOverview>();
  const [query, setQuery] = useState("");
  const [terrain, setTerrain] = useState<TerrainId | "all">("all");
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");

  async function load(current = () => true) {
    if (tripId) {
      const detail = await api<PublicTripOverview>(`/rooms/public/${encodeURIComponent(tripId)}`);
      if (current()) setTrip(detail);
    } else {
      const result = await api<{ trips: PublicTripOverview[] }>("/rooms/public?details=true");
      if (current()) setTrips(result.trips);
    }
  }

  async function run(task: () => Promise<void>) {
    setBusy(true);
    setError("");
    try { await task(); }
    catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }

  async function ask(application: JoinApplication): Promise<string | null> {
    if (!tripId) return "This trip is unavailable.";
    setBusy(true);
    try {
      await api(`/rooms/${encodeURIComponent(tripId)}/join-requests`, { application });
      await load();
      return null;
    } catch (e) {
      return (e as Error).message;
    } finally { setBusy(false); }
  }

  const mainRef = useRef<HTMLElement>(null);
  useEffect(() => { void run(load); }, [tripId]);
  const warning = useAutoRefresh(!busy && !error, load);
  const filtered = trips.filter(item =>
    (terrain === "all" || regionForRoom(item.roomId, item.destination, item.terrain).id === terrain) &&
    [item.name, item.destination, item.organiser.name].some(value => value?.toLowerCase().includes(query.trim().toLowerCase())));
  const activeRegion = trip ? regionForRoom(trip.roomId, trip.destination, trip.terrain).id : terrain === "all" ? "open" : terrain;
  const hasFilters = !!query.trim() || terrain !== "all";

  useSmoothScroll(!tripId);
  useReveal(mainRef, [tripId, trips.length, busy, terrain, query]);

  return <main className="trip-room discover-page" ref={mainRef} data-region={activeRegion}>
    {warning && <p role="status">{warning}</p>}
    <header className="room-header"><button className="room-back" onClick={onBack}><ArrowLeft size={18}/> Back</button><span>{tripId ? "TRIP OVERVIEW" : "FIND TRIPS"}</span></header>
    {error && <p className="room-error" role="alert">{error}<button disabled={busy} onClick={() => run(load)}>Try again</button></p>}
    {tripId ? trip ? <PublicTripDetails trip={trip} busy={busy} onAsk={ask} onRefresh={() => run(load)} onMemberRoom={() => onMemberRoom(trip.roomId)}/> : !error && <div className="room-loading" role="status">Opening trip…</div> : <>
      <section className="room-hero discover-list-hero" data-reveal-hero>
        <Postmark region="open" label="Public departures" detail="SQUADTRIP · INDIA" className="detail-postmark"/>
        <div className="room-hero-copy"><span className="kicker">Public departures · India</span><h1>Find your next adventure</h1><p>Discover public trips and meet travel companions for your next journey.</p></div>
      </section>
      <div className="terrain-filter" role="group" aria-label="Filter trips by terrain">
        <button className="terrain-chip" data-region="open" aria-pressed={terrain === "all"} onClick={() => setTerrain("all")}>
          <span><Compass size={16}/><span><strong>All terrains</strong><small>Every public departure</small></span></span>
        </button>
        {TERRAINS.map(meta => <button key={meta.id} className="terrain-chip" data-region={meta.id} aria-pressed={terrain === meta.id} onClick={() => setTerrain(meta.id)}>
          <span><TerrainIcon id={meta.id} size={19}/><span><strong>{meta.label}</strong><small>{meta.sub}</small></span></span>
        </button>)}
      </div>
      <div className="discover-toolbar"><div><h2>Public trips</h2><span>{hasFilters ? `${filtered.length} of ${trips.length}` : trips.length} {trips.length === 1 ? "trip" : "trips"}</span></div><div className="discover-toolbar-actions"><label className="discover-search"><Search size={20}/><input aria-label="Search trips" value={query} onChange={e => setQuery(e.target.value)} placeholder="Search trips or destinations"/></label><button className="room-icon-button" aria-label="Refresh trips" disabled={busy} onClick={() => run(load)}><Refresh size={21}/></button></div></div>
      {busy && trips.length === 0 ? <p className="discover-empty" role="status">Finding public trips…</p> : filtered.length > 0 ? <div className="discover-grid">{filtered.map(item => <PublicTripCard key={item.roomId} trip={item} onOpen={() => onSelect(item.roomId)}/>)}</div> : !error && <div className="room-card discover-empty"><Compass size={38}/><h2>{hasFilters ? "No trips on this route" : "No public trips yet"}</h2><p>{hasFilters ? "Try another terrain, or clear the filters to read the whole board." : "When a traveller creates a public trip, it will appear here."}</p>{hasFilters && <button className="room-secondary" onClick={() => { setQuery(""); setTerrain("all"); }}>Clear filters</button>}</div>}
    </>}
  </main>;
}
