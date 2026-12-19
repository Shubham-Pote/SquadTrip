import { useEffect, useState } from "react";
import { Compass, Globe2, MapPin, Route, UserPlus, Users } from "lucide-react";
import type { PublicTripOverview } from "../../Shared/types";
import { ArrowLeft, ArrowRight, Calendar, Check, Refresh, Search, Squad } from "./components/TripIcons";
import { TripProgress, tripStatusLabels } from "./components/TripProgress";
import { api, dates } from "./home";
import { Portrait } from "./Portrait";
import "./find-trips.css";

function dateRange(trip: PublicTripOverview) {
  return dates.formatRange(new Date(trip.startDate), new Date(trip.endDate));
}

function availability(trip: PublicTripOverview) {
  if (trip.joined) return "You're in";
  if (trip.requestStatus === "declined") return "Request declined";
  if (trip.requestStatus === "pending") return "Request pending";
  if (trip.acceptingRequests) return "Open to join";
  return trip.memberCount >= trip.size ? "Squad full" : "Not accepting requests";
}

function PublicTripCard({ trip, onOpen }: { trip: PublicTripOverview; onOpen: () => void }) {
  const seats = Math.max(0, trip.size - trip.memberCount);
  return <button className="discover-trip-card" onClick={onOpen}>
    <div className="discover-card-art" data-destination={trip.destination?.toLowerCase()}>
      <span className="discover-availability" data-open={trip.acceptingRequests && !trip.joined && trip.requestStatus === "none"}>{availability(trip)}</span>
      <span className="discover-card-place"><MapPin size={15}/>{trip.destination || "Destination open"}</span>
    </div>
    <div className="discover-card-body">
      <h2>{trip.name}</h2>
      <span className="discover-card-dates"><Calendar size={17}/>{dateRange(trip)}</span>
      <div className="discover-card-host"><Portrait {...trip.organiser}/><span><small>Organiser</small><strong>{trip.organiser.name}</strong></span></div>
      <div className="discover-card-seats"><span><Squad size={18}/>{trip.memberCount} of {trip.size} joined</span><strong>{seats ? `${seats} ${seats === 1 ? "seat" : "seats"} left` : "Full"}</strong></div>
      <div className="room-meter" aria-hidden="true"><span style={{ width: `${Math.min(100, trip.memberCount * 100 / trip.size)}%` }}/></div>
      <div className="discover-card-footer"><span>{tripStatusLabels[trip.status]}</span><span>View trip <ArrowRight size={17}/></span></div>
    </div>
  </button>;
}

function PublicTripDetails({ trip, busy, onAsk, onRefresh, onMemberRoom }: { trip: PublicTripOverview; busy: boolean; onAsk: () => void; onRefresh: () => void; onMemberRoom: () => void }) {
  const canAsk = trip.acceptingRequests && trip.requestStatus === "none" && !trip.joined;
  const progress = Math.round(100 * trip.replyCount / Math.max(1, trip.memberCount));
  const remaining = Math.max(0, trip.size - trip.memberCount);
  return <>
    <section className="room-hero discover-detail-hero" aria-label="Trip overview">
      <div className="room-hero-copy"><span className="room-destination"><MapPin size={17}/>{trip.destination || "Destination to be decided"}</span><h1>{trip.name}</h1>
        <div className="room-meta"><span><Calendar size={18}/>{dateRange(trip)}</span><span><Squad size={19}/>{trip.memberCount} of {trip.size} travellers</span><span className="room-state" data-status={trip.status}>{tripStatusLabels[trip.status]}</span></div>
      </div>
      <div className="room-hero-actions"><button className="room-primary" disabled={busy || (!trip.joined && !canAsk)} onClick={trip.joined ? onMemberRoom : onAsk}>
        {trip.joined ? <ArrowRight size={18}/> : trip.requestStatus === "pending" ? <Check size={19}/> : <UserPlus size={18}/>}{trip.joined ? "Open trip" : trip.requestStatus !== "none" ? availability(trip) : canAsk ? "Ask to join" : "Joining unavailable"}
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
    <section className="room-action discover-join-action"><div><h2>{trip.joined ? "You're part of this squad" : trip.requestStatus === "pending" ? "Your request has been sent" : trip.requestStatus === "declined" ? "The organiser declined your request" : canAsk ? "Want to join this adventure?" : "This squad is no longer taking requests"}</h2>
      <p>{trip.joined ? "Open your trip to submit preferences and plan together." : trip.requestStatus === "pending" ? "The organiser can review your request. Refresh this page to check its status." : trip.requestStatus === "declined" ? "You can browse other public trips." : canAsk ? "Send a request to the organiser. Once accepted, the trip will appear in My Trips." : "Explore other trips to find a squad with available seats."}</p></div>
    </section>
  </>;
}

export function FindTrips({ tripId, onBack, onSelect, onMemberRoom }: { tripId?: string; onBack: () => void; onSelect: (id: string) => void; onMemberRoom: (id: string) => void }) {
  const [trips, setTrips] = useState<PublicTripOverview[]>([]);
  const [trip, setTrip] = useState<PublicTripOverview>();
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");

  async function load() {
    if (tripId) setTrip(await api<PublicTripOverview>(`/rooms/public/${encodeURIComponent(tripId)}`));
    else setTrips((await api<{ trips: PublicTripOverview[] }>("/rooms/public?details=true")).trips);
  }

  async function run(task: () => Promise<void>) {
    setBusy(true);
    setError("");
    try { await task(); }
    catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }

  useEffect(() => { void run(load); }, [tripId]);
  const filtered = trips.filter(item => [item.name, item.destination, item.organiser.name].some(value => value?.toLowerCase().includes(query.trim().toLowerCase())));

  return <main className="trip-room discover-page">
    <header className="room-header"><button className="room-back" onClick={onBack}><ArrowLeft size={18}/> Back</button><span>{tripId ? "TRIP OVERVIEW" : "FIND TRIPS"}</span></header>
    {error && <p className="room-error" role="alert">{error}<button disabled={busy} onClick={() => run(load)}>Try again</button></p>}
    {tripId ? trip ? <PublicTripDetails trip={trip} busy={busy} onAsk={() => run(async () => { await api(`/rooms/${encodeURIComponent(tripId)}/join-requests`, {}); await load(); })} onRefresh={() => run(load)} onMemberRoom={() => onMemberRoom(trip.roomId)}/> : !error && <div className="room-loading" role="status">Opening trip…</div> : <>
      <section className="room-hero discover-list-hero"><div className="room-hero-copy"><h1>Find your next adventure</h1><p>Discover public trips and meet travel companions for your next journey.</p></div></section>
      <div className="discover-toolbar"><div><h2>Public trips</h2><span>{trips.length} {trips.length === 1 ? "trip" : "trips"}</span></div><div className="discover-toolbar-actions"><label className="discover-search"><Search size={20}/><input aria-label="Search trips" value={query} onChange={e => setQuery(e.target.value)} placeholder="Search trips or destinations"/></label><button className="room-icon-button" aria-label="Refresh trips" disabled={busy} onClick={() => run(load)}><Refresh size={21}/></button></div></div>
      {busy && trips.length === 0 ? <p className="discover-empty" role="status">Finding public trips…</p> : filtered.length > 0 ? <div className="discover-grid">{filtered.map(item => <PublicTripCard key={item.roomId} trip={item} onOpen={() => onSelect(item.roomId)}/>)}</div> : !error && <div className="room-card discover-empty"><Compass size={38}/><h2>{query ? "No matching trips" : "No public trips yet"}</h2><p>{query ? "Try another destination or trip name." : "When a traveller creates a public trip, it will appear here."}</p>{query && <button className="room-secondary" onClick={() => setQuery("")}>Clear search</button>}</div>}
    </>}
  </main>;
}
