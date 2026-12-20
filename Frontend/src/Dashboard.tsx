import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Bell, CircleCheck, Compass, MapPin, Plus, Ticket } from "lucide-react";
import { ArrowRight, Calendar, Chevron, Luggage, Refresh, Squad } from "./components/TripIcons";
import { Postmark, SplitFlap, TerrainAtlas } from "./components/TravelKit";
import { tripStatus } from "./components/TripProgress";
import { regionForDestination, regionForRoom, routeCode } from "./regions";
import { useReveal, useSmoothScroll } from "./cinematic";
import type { DevUserView, PublicTripOverview, RoomSummary } from "../../Shared/types";
import { api, countdownLabel, dates, isOngoing } from "./home";
import { useAutoRefresh } from "./useAutoRefresh";
import "./dashboard.css";

type Props = {
  user: DevUserView;
  path: string;
  upcoming: RoomSummary[];
  past: RoomSummary[];
  actions: { label: string; section: string; trip: RoomSummary }[];
  enter: (route: string, section?: string) => void;
  refresh: () => void;
  busy: boolean;
  error: string;
};

const shortDay = new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", timeZone: "UTC" });

function tripDates(trip: RoomSummary) {
  const { startDate, endDate } = trip.confirmedTrip ?? trip;
  return dates.formatRange(new Date(startDate), new Date(endDate));
}

function place(trip: RoomSummary) {
  return trip.confirmedTrip?.destinationId ?? trip.destination ?? "Destination open";
}

const shortcuts = [
  { title: "Create a trip", kind: "create", path: "/create", icon: Plus, platform: "01", sub: "Issue a fresh ticket" },
  { title: "Join a trip", kind: "join", path: "/join", icon: Ticket, platform: "02", sub: "Redeem an invite" },
  { title: "Find trips", kind: "find", path: "/find", icon: Compass, platform: "03", sub: "Read the public board" },
];

function Notifications({ trips, enter }: { trips: RoomSummary[]; enter: Props["enter"] }) {
  const [requests, setRequests] = useState<PublicTripOverview[]>([]);
  const [failed, setFailed] = useState(false);
  async function load(current: () => boolean) {
    try {
      const data = await api<{ trips: PublicTripOverview[] }>("/rooms/public?details=true");
      if (current()) {
        setRequests(data.trips.filter(trip => !trip.joined && trip.requestStatus !== "none"));
        setFailed(false);
      }
    } catch { if (current()) setFailed(true); }
  }
  useEffect(() => {
    let current = true;
    void load(() => current);
    return () => { current = false; };
  }, []);
  useAutoRefresh(true, load);
  const recent = trips.filter(trip => trip.latestEvent).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  return <>
    {failed && <p role="alert">Couldn't check applications. Retrying automatically…</p>}
    {!!requests.length && <section className="attention telegram"><span className="eyebrow">Posted to you</span><h2>My applications</h2>
      {requests.map(trip => <button key={trip.roomId} onClick={() => enter(`/find/${trip.roomId}`)}>
        <span><strong>{trip.name}</strong><small>{trip.requestStatus === "declined" ? "Declined" : "Awaiting review"}</small></span><Chevron/>
      </button>)}
    </section>}
    {!!recent.length && <section className="attention telegram"><span className="eyebrow">Latest dispatches</span><h2>Latest from your trips</h2>
      {recent.map(trip => <button key={trip.roomId} onClick={() => enter(`/rooms/${trip.roomId}`)}>
        <span><strong>{trip.latestEvent?.summary}</strong><small>{trip.name} · {trip.latestEvent && dates.format(new Date(trip.latestEvent.at))}</small></span><Chevron/>
      </button>)}
    </section>}
  </>;
}

export function Dashboard({ user, path, enter, upcoming, past, actions, busy, refresh, error }: Props) {
  const inbox = path === "/notifications";
  const all = path === "/trips";
  const mainRef = useRef<HTMLElement>(null);
  const featured = upcoming.find(trip => trip.confirmedTrip && isOngoing(trip.confirmedTrip.startDate, trip.confirmedTrip.endDate)) ?? upcoming[0];
  const travel = featured?.confirmedTrip ?? featured;
  const ongoing = !!featured && !!featured.confirmedTrip && !!travel && isOngoing(travel.startDate, travel.endDate);
  const featuredRegion = regionForRoom(featured?.roomId, featured && place(featured), featured?.terrain);
  const groups = all ? [
    { title: "Upcoming", trips: upcoming.filter(t => t.confirmedTrip) },
    { title: "Planning", trips: upcoming.filter(t => !t.confirmedTrip) },
    { title: "Past trips", trips: past },
  ] : [{ title: "My trips", trips: upcoming.slice(0, 3) }];

  useSmoothScroll(!all && !inbox);
  useReveal(mainRef, [path, featured?.roomId, upcoming.length, busy]);

  const attention = <section className="attention telegram" aria-label="Pending actions" data-reveal-item>
    <span className="eyebrow">Telegram tray</span>
    <h2><Bell size={19}/> Needs your attention</h2>
    {actions.slice(0, inbox ? actions.length : 3).map(({ label, section, trip }) =>
      <button key={trip.roomId} onClick={() => enter(`/rooms/${trip.roomId}`, section)}>
        <span><strong>{label}</strong><small>{trip.name}</small></span><Chevron/>
      </button>)}
    {!inbox && actions.length > 3 && <button onClick={() => enter("/notifications")}>View all {actions.length} actions <ArrowRight size={16}/></button>}
    {!actions.length && <p><CircleCheck size={21}/>{busy ? "Checking your trips…" : error ? "Couldn't check your trips." : "You're all caught up."}</p>}
  </section>;

  return <main className="lobby" ref={mainRef}>
    <div className="section-title lobby-title">
      <div>
        <span className="eyebrow">{inbox ? "Telegram tray" : all ? "Ticket wallet" : "Departure hall · SquadTrip"}</span>
        <h1>{inbox ? "Notifications" : all ? "My trips" : <>Hey, {user.name.split(" ")[0]}<span>!</span></>}</h1>
      </div>
      <button className="dashboard-refresh" disabled={busy} onClick={refresh} aria-label="Refresh trips" title="Refresh trips"><Refresh size={19}/></button>
    </div>
    {error && <p role="alert">{error}</p>}
    {inbox ? <>{attention}<Notifications trips={[...upcoming, ...past]} enter={enter}/></> : <>
      {!all && <>
        <div className="dashboard-lead">
          <section className="next-trip" data-destination={featured && place(featured).toLowerCase()} data-region={featuredRegion.id} data-reveal-hero>
            <Postmark region={featuredRegion.id} label={featured ? place(featured) : "Open Ticket"} detail="SQUADTRIP · INDIA" className="hero-postmark"/>
            {featured && travel ? <>
              <div className="departure-board" aria-hidden="true">
                <div className="board-col"><small>ROUTE</small><SplitFlap text={routeCode(place(featured))}/></div>
                <div className="board-sep" aria-hidden="true"/>
                <div className="board-col"><small>DEPARTS</small><SplitFlap text={shortDay.format(new Date(travel.startDate)).toUpperCase()}/></div>
                <div className="board-sep" aria-hidden="true"/>
                <div className="board-col"><small>SEATS</small><SplitFlap text={`${featured.memberCount}/${featured.size}`}/></div>
              </div>
              <span className="kicker"><MapPin size={15}/>{place(featured)} · {countdownLabel(travel.startDate, travel.endDate)}</span>
              <h2>{featured.name}</h2>
              <div className="next-meta"><Calendar size={17}/>{tripDates(featured)}<Squad size={17}/>{featured.memberCount}/{featured.size} joined</div>
              <button onClick={() => enter(ongoing ? `/rooms/${featured.roomId}/travel` : `/rooms/${featured.roomId}`, ongoing ? undefined : featured.confirmedTrip ? "itinerary" : "overview")}>
                {ongoing ? "Open Travel Mode" : featured.confirmedTrip ? "View itinerary" : "Continue planning"} <ArrowRight size={18}/>
              </button>
            </> : <>
              <div className="departure-board" aria-hidden="true">
                <div className="board-col"><small>ROUTE</small><SplitFlap text="TBD"/></div>
                <div className="board-sep" aria-hidden="true"/>
                <div className="board-col"><small>DEPARTS</small><SplitFlap text="SOON"/></div>
              </div>
              <span className="kicker">Your next adventure</span>
              <h2>{busy ? "Opening your trips…" : "Where are we heading next?"}</h2>
              <button onClick={() => enter("/create")}>Start planning <ArrowRight size={18}/></button>
            </>}
          </section>
          {attention}
        </div>
        <div className="tiles" data-reveal-item>
          {shortcuts.map(({ title, kind, path, icon: Icon, platform, sub }) =>
            <button className={`tile ${kind}`} key={kind} onClick={() => enter(path)} data-platform={platform}>
              <span className="scene" aria-hidden="true"/>
              <span className="caption">
                <span className="tile-no" aria-hidden="true">{platform}</span>
                <span className="tile-copy"><small>{sub}</small><strong>{title}</strong></span>
                <Icon size={18}/><ArrowUpRight size={17}/>
              </span>
            </button>)}
        </div>
        <section className="terrain-section" data-reveal-item>
          <div className="section-title">
            <div><span className="eyebrow">One suitcase, four terrains</span><h2>Pick your terrain</h2></div>
            <p className="section-aside">Every destination prints its own room — snow ridges, dunes, backwater ferries or cloud hills.</p>
          </div>
          <TerrainAtlas onPick={name => enter("/create", name)}/>
        </section>
      </>}
      {!busy && !error && !upcoming.length && (!all || !past.length) && <div className="empty">
        <Luggage size={32}/><div><strong>{all ? "No trips yet" : "No upcoming trips"}</strong>
          <p>{all ? "Create a trip or join one with an invitation link." : "Start a trip or join one with an invitation link."}</p></div>
        <div className="empty-actions">
          {all && <button onClick={() => enter("/create")}>Create a trip <ArrowRight size={16}/></button>}
          <button onClick={() => enter("/join")}>Join a trip <ArrowRight size={16}/></button>
        </div>
      </div>}
      {groups.map(({ title, trips }) => !trips.length ? null : <section className="trip-list" key={title} data-reveal-item>
        <div className="section-title"><h2>{title}</h2>{!all && <button onClick={() => enter("/trips")}>View all <ArrowRight size={17}/></button>}</div>
        {trips.map(trip => {
          const region = regionForRoom(trip.roomId, place(trip), trip.terrain);
          return <button className="trip" key={trip.roomId} data-region={region.id} onClick={() => enter(`/rooms/${trip.roomId}`)}>
            <span className="thumb" data-destination={place(trip).toLowerCase()} aria-hidden="true"/>
            <span className="identity"><strong>{trip.name}</strong><span><Calendar size={15}/>{tripDates(trip)}</span></span>
            <span className="joined"><Squad size={18}/>{trip.memberCount}/{trip.size} joined</span>
            <span className="replies">{trip.replyCount} of {trip.memberCount} replied
              <span className="track"><span style={{width: `${100 * trip.replyCount / trip.memberCount}%`}}/></span>
            </span>
            <b data-status={trip.status}>{tripStatus(trip)}</b>
            <span className="ticket-stub" aria-hidden="true"><small>ROUTE</small><strong>{routeCode(place(trip))}</strong><i>{region.short}</i></span>
            <Chevron/>
          </button>;
        })}
      </section>)}
      {!all && <section className="inspiration" data-reveal-item>
        <div className="section-title">
          <div><span className="eyebrow">Postcard rack</span><h2>Weekend inspiration</h2></div>
          <p className="section-aside">Four terrains, five postcards.</p>
        </div>
        <div>{["Manali", "Goa", "Jaipur", "Rishikesh", "Mussoorie"].map((name, i) => {
          const region = regionForDestination(name);
          return <button key={name} aria-label={`Plan a trip to ${name} — ${region.label}`} data-region={region.id} data-tilt={i % 2 ? "right" : "left"} onClick={() => enter("/create", name)}>
            <span className="thumb" data-destination={name.toLowerCase()} aria-hidden="true"/>
            <Postmark region={region.id} label={name} detail={region.stampWord} className="postcard-mark"/>
            <span className="insp-copy"><small>{region.chapter}</small><strong>{name}</strong><span>{region.sub}</span></span>
            <Plus size={16}/>
          </button>;
        })}</div>
      </section>}
    </>}
  </main>;
}
