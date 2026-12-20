import { useState } from "react";
import { Bookmark, CalendarDays, ChevronRight, Compass, LockKeyhole, MapPin, Navigation, Wallet } from "lucide-react";
import { DayPicker } from "react-day-picker";
import type { RoomMeView, RoomView } from "../../Shared/types";
import { formatPaise } from "../../Shared/money";
import { ArrowLeft, ArrowRight, Chevron } from "./components/TripIcons";
import { Postmark } from "./components/TravelKit";
import { regionForRoom, routeCode } from "./regions";
import { dates, indiaDay, travelTime } from "./home";
import { Portrait } from "./Portrait";
import { Wishlist } from "./Wishlist";
import "./trip-pages.css";

const pages = [
  { id: "availability", title: "Availability", hint: "Dates & replies", icon: CalendarDays },
  { id: "budget", title: "My budget", hint: "Private estimate", icon: Wallet },
  { id: "wishlist", title: "Wishlist", hint: "Places & ideas", icon: Bookmark },
  { id: "travel", title: "Travel Mode", hint: "Day by day", icon: Compass },
];

export type RoomSection = "overview" | "squad" | "preferences" | "plans" | "itinerary";

function pageTitle(page: string) {
  return pages.find(item => item.id === page)?.title ?? "Trip room";
}

export function TripPageLinks({ confirmed, onOpen }: { confirmed: boolean; onOpen: (page: string) => void }) {
  return <nav className="trip-page-links" aria-label="Trip tools">
    {pages.filter(page => confirmed || page.id !== "travel").map(({ id, title, hint, icon: Icon }) =>
      <button key={id} data-page={id} onClick={() => onOpen(id)}>
        <span className="tool-icon"><Icon size={22}/></span>
        <span>{title}<small>{hint}</small></span><ChevronRight size={16}/>
      </button>)}
  </nav>;
}

type PageProps = {
  page: string;
  userId: string;
  room: RoomView;
  me: RoomMeView;
  onBack: () => void;
  onEditPreferences: (sourcePage: string, step?: number) => void;
  onSection: (section: RoomSection) => void;
  warning?: string;
  error?: string;
  notice?: string;
  busy?: boolean;
  onRetry?: () => void;
};

export function TripPage({ page, userId, room, me, onBack, onEditPreferences, onSection, warning, error, notice, busy, onRetry }: PageProps) {
  const title = pageTitle(page);
  const destination = room.agreement?.destinationName ?? room.proposal?.destinationName ?? room.destination;
  const region = regionForRoom(room.roomId, destination, room.terrain);
  return <main className="trip-room trip-page" data-page={page} data-region={region.id}>
    <header className="room-header">
      <button className="room-back" onClick={onBack}><ArrowLeft size={18}/> Trip room</button>
      <span title={room.name}>{room.name}</span>
    </header>
    <div className="trip-page-cover">
      <Postmark region={region.id} label={destination || "Open Ticket"} detail={routeCode(destination)} className="cover-postmark"/>
      <span className="kicker"><MapPin size={15}/>{destination || "Destination open"} · {routeCode(destination)}</span>
      <span className="hero-chapter">{region.chapter}</span>
      <h1>{title}</h1>
    </div>
    {notice && <p className="trip-page-notice" role="status">{notice}</p>}
    {warning && <div className="trip-page-warning" role="status">
      <span>{warning}</span>
      {onRetry && <button className="room-text-button" disabled={busy} onClick={onRetry}>Retry now</button>}
    </div>}
    {error && <div className="room-error" role="alert">
      <span>{error}</span>
      {onRetry && <button disabled={busy} onClick={onRetry}>Refresh trip</button>}
    </div>}
    {page === "availability" && <Availability room={room} me={me} userId={userId} onEditPreferences={onEditPreferences} onSection={onSection}/>}
    {page === "budget" && <Budget me={me} onEditPreferences={onEditPreferences}/>}
    {page === "wishlist" && <Wishlist destination={destination} storageKey={`squadtrip.ideas.${userId}.${room.roomId}`}/>}
    {page === "travel" && <TravelDay key={room.agreement?.agreementId} room={room} me={me} onSection={onSection}/>}
    <div className="trip-page-footer">
      <button className="room-secondary" onClick={onBack}><ArrowLeft size={17}/> Back to trip room</button>
      {page === "availability" && <button className="room-secondary" onClick={() => onSection("squad")}>Open squad <ArrowRight size={16}/></button>}
    </div>
  </main>;
}

export function TripPageLoading({ page, error, busy, onRetry, onBack }: {
  page: string; error?: string; busy?: boolean; onRetry: () => void; onBack: () => void;
}) {
  const title = pageTitle(page);
  return <main className="trip-room trip-page" data-page={page} data-region="open">
    <header className="room-header">
      <button className="room-back" onClick={onBack}><ArrowLeft size={18}/> Back</button>
      <span>TRIP ROOM</span>
    </header>
    <div className="trip-page-cover">
      <span className="kicker"><MapPin size={15}/>Trip room</span>
      <h1>{title}</h1>
    </div>
    {error ? <section className="room-card room-page-state" role="alert">
      <h2>Couldn’t open {title}</h2>
      <p>{error}</p>
      <div className="room-button-row">
        <button className="room-primary" disabled={busy} onClick={onRetry}>{busy ? "Trying…" : "Try again"}</button>
        <button className="room-secondary" onClick={onBack}>Go back</button>
      </div>
    </section> : <section className="room-card room-page-state" role="status" aria-live="polite">
      <div className="page-skeleton" aria-hidden="true"><span/><span/><span/></div>
      <p>Opening {title.toLowerCase()}…</p>
    </section>}
  </main>;
}

export function TripPageUnavailable({ onHome, onExplore }: { onHome: () => void; onExplore: () => void }) {
  return <main className="trip-room" data-region="open">
    <header className="room-header">
      <button className="room-back" onClick={onHome}><ArrowLeft size={18}/> Home</button>
      <span>TRIP ROOM</span>
    </header>
    <section className="room-card room-unavailable">
      <span className="unavailable-badge"><LockKeyhole size={30}/></span>
      <h1>This trip isn’t available</h1>
      <p>It may have been removed, or you may no longer have access. Private trip details are no longer shown.</p>
      <div className="room-button-row">
        <button className="room-primary" onClick={onHome}>Go to Home</button>
        <button className="room-secondary" onClick={onExplore}>Explore trips</button>
      </div>
    </section>
  </main>;
}

function Availability({ room, me, userId, onEditPreferences, onSection }: {
  room: RoomView; me: RoomMeView; userId: string;
  onEditPreferences: (sourcePage: string, step?: number) => void;
  onSection: (section: RoomSection) => void;
}) {
  const first = new Date(room.startDate + "T00:00:00");
  const last = new Date(room.endDate + "T00:00:00");
  const today = new Date(indiaDay.format(new Date()) + "T00:00:00");
  const preference = me.preference;
  const range = preference ? {
    from: new Date(preference.earliestDeparture + "T00:00:00"),
    to: new Date(preference.latestReturn + "T00:00:00"),
  } : undefined;
  const agreed = room.agreement ? {
    from: new Date(room.agreement.startDate + "T00:00:00"),
    to: new Date(room.agreement.endDate + "T00:00:00"),
  } : undefined;
  const modifiers = {
    available: range ? [range.from, range.to] : [],
    agreed: agreed ? [agreed.from, agreed.to] : [],
    outsideTrip: [{ before: first }, { after: last }],
  };
  return <div className="trip-spread availability-layout">
    <section className="room-card availability-calendar">
      <h2><CalendarDays size={22}/> Trip window</h2>
      <p>{dates.formatRange(new Date(room.startDate), new Date(room.endDate))}</p>
      <div className="calendar date-sheet">
        <DayPicker components={{ Chevron }} defaultMonth={range?.from ?? agreed?.from ?? first} startMonth={first} endMonth={last}
          today={today} modifiers={modifiers}
          modifiersClassNames={{ available: "date-free", agreed: "date-agreed", outsideTrip: "date-outside" }}/>
      </div>
      <div className="date-legend" aria-label="Calendar legend">
        {range && <span className="legend-item"><i className="legend-swatch legend-available" aria-hidden="true"/>Your dates</span>}
        {agreed && <span className="legend-item"><i className="legend-swatch legend-agreed" aria-hidden="true"/>Agreed plan dates</span>}
        <span className="legend-item"><i className="legend-swatch legend-today" aria-hidden="true"/>Today</span>
        <span className="legend-item"><i className="legend-swatch legend-window" aria-hidden="true"/>Trip window</span>
        <span className="legend-item"><i className="legend-swatch legend-outside" aria-hidden="true"/>Outside window</span>
      </div>
      <p className="date-calendar-note">{range ? "Your saved dates are highlighted. Dates outside the trip window are dimmed." : "This shows the squad’s trip window. Add your preferences to mark the dates you can travel."}</p>
    </section>
    <div className="trip-stack">
      <section className="room-card private-sheet availability-private">
        <span className="kicker"><LockKeyhole size={15}/> Only you</span>
        <h2>{preference ? dates.formatRange(new Date(preference.earliestDeparture), new Date(preference.latestReturn)) : "When can you travel?"}</h2>
        {preference ? <>
          <p>Your squad sees that you replied. Your personal dates stay private.</p>
          <ul className="sheet-rows date-summary-rows">
            <li>Earliest departure<strong>{dates.format(new Date(preference.earliestDeparture))}</strong></li>
            <li>Latest return<strong>{dates.format(new Date(preference.latestReturn))}</strong></li>
          </ul>
        </> : <p>Add your preferences to mark the dates you can travel. Your exact dates stay private from your squad.</p>}
        <button className="room-primary" onClick={() => onEditPreferences("availability", preference ? 5 : undefined)}>
          {preference ? "Edit dates" : "Add preferences"} <ArrowRight size={17}/>
        </button>
      </section>
      <section className="room-card availability-replies">
        <h2>Squad replies · {room.replyCount}/{room.memberCount}</h2>
        <p>Replies show who has answered, not their personal dates.</p>
        {room.members.length ? <ul className="sheet-rows">{room.members.map(member => <li key={member.userId}>
          <Portrait {...member}/><strong>{member.name}{member.userId === userId && <span> (you)</span>}</strong>
          <span data-ready={member.replied}>{member.replied ? "Replied" : "Pending"}</span>
        </li>)}</ul> : <p>No travellers have joined this trip yet.</p>}
        <button className="room-text-button availability-squad-link" onClick={() => onSection("squad")}>Open squad <ArrowRight size={15}/></button>
      </section>
    </div>
  </div>;
}

function Budget({ me, onEditPreferences }: { me: RoomMeView; onEditPreferences: (sourcePage: string, step?: number) => void }) {
  const [reserve, setReserve] = useState(10);
  const estimate = me.agreement ?? me.proposal;
  const limit = me.preference?.budgetPaise;
  const buffer = limit ? Math.round(limit * reserve / 100) : 0;
  const remaining = (limit ?? 0) - buffer - (estimate?.totalPaise ?? 0);
  const previous = me.previous;
  return <div className="trip-spread">
    <section className="room-card private-sheet">
      <span className="kicker"><LockKeyhole size={15}/> Your private limit</span>
      <strong className="sheet-amount">{limit ? formatPaise(limit) : "Set a budget"}</strong>
      {limit ? <>
        <div className="budget-bar" role="img" aria-label={estimate
          ? `Planned cost ${formatPaise(estimate.totalPaise)}, emergency reserve ${formatPaise(buffer)}, out of a private limit of ${formatPaise(limit)}`
          : `Emergency reserve ${formatPaise(buffer)} out of a private limit of ${formatPaise(limit)}`}>
          {estimate && <span style={{width: `${Math.min(100, 100 * estimate.totalPaise / limit)}%`}}/>}
          <i style={{width: `${reserve}%`}} aria-hidden="true"/>
        </div>
        <label className="budget-slider">Emergency reserve · {reserve}%
          <input type="range" min="0" max="30" step="5" value={reserve} onChange={e => setReserve(Number(e.target.value))}/>
        </label>
        <ul className="sheet-rows">
          <li>Current estimate<strong>{estimate ? formatPaise(estimate.totalPaise) : "Estimate unavailable"}</strong></li>
          <li>Set aside for emergencies<strong>{formatPaise(buffer)}</strong></li>
          <li>{remaining < 0 ? "Over your target" : estimate ? "Left after planned costs" : "Available to spend"}
            <strong data-ready={remaining >= 0}>{formatPaise(Math.abs(remaining))}</strong></li>
        </ul>
        <p>Try different reserves here. This preview leaves your saved limit and the plan unchanged.</p>
      </> : <p>Choose the most you want to spend on the whole trip. Your limit stays private and covers travel, stays and activities.</p>}
      <button className="room-primary" onClick={() => onEditPreferences("budget", me.preference ? 1 : undefined)}>
        {limit ? "Edit budget" : "Add preferences"} <ArrowRight size={16}/>
      </button>
    </section>
    <section className="room-card budget-estimate">
      <h2><Wallet size={21}/> {me.agreement ? "Agreed estimate" : "Proposed estimate"}</h2>
      {estimate ? <>
        <strong className="sheet-amount">{formatPaise(estimate.totalPaise)}</strong>
        <p>{estimate.destinationName} · {dates.formatRange(new Date(estimate.startDate), new Date(estimate.endDate))}</p>
        <ul className="sheet-rows">{estimate.breakdown.map(item =>
          <li key={item.label}>{item.label}<strong>{formatPaise(item.paise)}</strong></li>)}</ul>
        <p>{me.agreement ? "Agreed plan estimate" : "Proposed plan estimate"} using sample prices for your own journey. No reservations have been made.</p>
      </> : <>
        <div className="sheet-art" aria-hidden="true"/>
        <h3>Waiting for a proposal</h3>
        <p>Once your organiser proposes a plan, your estimated fares, accommodation and other costs will appear here.</p>
      </>}
      {previous && <details className="budget-previous">
        <summary>Previous plan estimate (historical)</summary>
        <p className="historical-label">Historical · not included in your current totals</p>
        <p>{previous.destinationName} · {dates.formatRange(new Date(previous.startDate), new Date(previous.endDate))}</p>
        <strong>{formatPaise(previous.totalPaise)}</strong>
      </details>}
    </section>
  </div>;
}

function TravelDay({ room, me, onSection }: { room: RoomView; me: RoomMeView; onSection: (section: RoomSection) => void }) {
  const [selected, setSelected] = useState<number>();
  const plan = room.agreement;
  if (!plan) return <section className="room-card room-locked">
    <span><Compass size={32}/></span>
    <h2>Travel Mode opens after approval</h2>
    <p>Travel Mode shows the day-by-day plan once every traveller approves the same itinerary.</p>
    <button className="room-secondary" onClick={() => onSection("overview")}><ArrowLeft size={17}/> Back to trip room</button>
  </section>;
  const today = indiaDay.format(new Date());
  const dayIndex = Math.floor((Date.parse(today) - Date.parse(plan.startDate)) / 86400000);
  const days = plan.shared.schedule;
  const lastDay = Math.max(0, days.length - 1);
  const current = Math.max(0, Math.min(lastDay, selected ?? Math.max(0, Math.min(lastDay, dayIndex))));
  const legs = me.agreement?.personal.travelLegs ?? [];
  const maps = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${plan.shared.meetingPoint}, ${plan.destinationName}, India`)}`;
  return <div className="trip-spread">
    <section className="room-card">
      <span className="kicker">{today < plan.startDate ? "Before departure" : today > plan.endDate ? "Trip recap" : "On the road"}</span>
      <h2>{plan.destinationName}</h2>
      <p>{dates.formatRange(new Date(plan.startDate), new Date(plan.endDate))} · {days.length} {days.length === 1 ? "day" : "days"}</p>
      {days.length ? <>
        <div className="day-picker-row" role="group" aria-label="Choose an itinerary day">{days.map((entry, index) =>
          <button key={entry + index} aria-pressed={current === index} onClick={() => setSelected(index)}>
            {index === dayIndex ? "Today" : `Day ${index + 1}`}
          </button>)}</div>
        <div className="day-entry" aria-live="polite">
          <Compass size={28}/>
          <div><small>Day {current + 1} of {days.length}{current === dayIndex ? " · Today" : ""}</small><h3>{days[current] ?? "Free time"}</h3></div>
        </div>
        {days[current + 1] && <p className="coming-up">Coming up: {days[current + 1]}</p>}
      </> : <div className="day-entry" role="status">
        <Compass size={28}/>
        <div><h3>No schedule entries yet</h3><p>The agreed plan doesn’t have day-by-day details yet. Check the full itinerary or ask your organiser.</p></div>
      </div>}
      <button className="room-secondary" onClick={() => onSection("itinerary")}>Full itinerary & packing <ArrowRight size={16}/></button>
    </section>
    <div className="trip-stack">
      <section className="room-card private-sheet">
        <h2><MapPin size={22}/> Meeting point</h2>
        <p>{plan.shared.meetingPoint}</p>
        <p className="sample-note">Sample meeting point · opens Google Maps</p>
        <a className="room-primary" href={maps} target="_blank" rel="noopener noreferrer"><Navigation size={17}/> Open directions</a>
      </section>
      <section className="room-card">
        <h2>My journey</h2><p>Sample schedule · India time</p>
        {legs.map(leg => <div className="travel-leg" key={leg.depart + leg.from + leg.to}>
          <strong>{leg.from} → {leg.to}</strong><small>{leg.mode} · {travelTime(leg.depart)} – {travelTime(leg.arrive)}</small>
        </div>)}
        {!legs.length && <p>Personal travel details are unavailable.</p>}
      </section>
    </div>
  </div>;
}
