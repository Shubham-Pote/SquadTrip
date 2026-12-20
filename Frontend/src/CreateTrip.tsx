import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, Chevron, Calendar, Close, Globe, Lock, Minus, Plus, Squad } from "./components/TripIcons";
import { Postmark, TerrainIcon } from "./components/TravelKit";
import { LocationInput } from "./LocationInput";
import { artworkPosition, destinationArtwork } from "./destinationArtwork";
import type { LocationResult } from "../../Shared/locations";
import { motion, useReducedMotion } from "motion/react";
import NumberFlow from "@number-flow/react";
import * as Dialog from "@radix-ui/react-dialog";
import { DayPicker, type DateRange } from "react-day-picker";
import type { CreateRoomResponse } from "../../Shared/types";
import { REGIONS, TERRAINS, regionForDestination, rememberTerrain, routeCode, type TerrainId } from "./regions";
import { api, indiaDay, isoDay, nextWeekend } from "./home";
import "react-day-picker/style.css";
import "./create.css";

const dateLabel = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" });

export function CreateTrip({onExit, initialDestination}: {onExit: (roomId?: string) => void; initialDestination?: string}) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [destination, setDestination] = useState(initialDestination ?? "");
  const [place, setPlace] = useState<LocationResult>();
  const [previewPlace, setPreviewPlace] = useState<LocationResult>();
  const [terrainOverride, setTerrainOverride] = useState<TerrainId>();
  const [places, setPlaces] = useState<string[]>([]);
  const query = destination.trim().toLowerCase();
  const autoRegion = place ? REGIONS[place.terrain ?? "open"] : regionForDestination(destination);
  const activeRegion = terrainOverride ? REGIONS[terrainOverride] : autoRegion;
  const artwork = destinationArtwork(destination, place ?? previewPlace, activeRegion.id);
  function changeDestination(name: string, selected?: LocationResult) {
    setDestination(name);
    setPlace(selected);
    setPreviewPlace(undefined);
    setTerrainOverride(undefined);
  }
  const today = new Date(indiaDay.format(new Date()) + "T00:00:00");
  const [month, setMonth] = useState(today);
  const [size, setSize] = useState("6");
  const [visibility, setVisibility] = useState<"private" | "public">("private");
  const [range, setRange] = useState<DateRange>();
  const [calendar, setCalendar] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [requestId] = useState(() => crypto.randomUUID());
  const dateButton = useRef<HTMLButtonElement>(null);
  const reduced = useReducedMotion();
  const {from, to} = range ?? {};
  const dates = from && to ? dateLabel.formatRange(from, to) : "";
  const count = Number(size);

  useEffect(() => {
    api<{destinations: string[]}>("/destinations")
      .then(data => setPlaces(data.destinations))
      .catch(() => setPlaces([]));
  }, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (!from || !to || isoDay(from) < indiaDay.format(new Date())) {
      dateButton.current?.focus();
      setCalendar(true);
      return;
    }
    setBusy(true);
    setError("");
    try {
      const result = await api<CreateRoomResponse>("/rooms", {
        name: name.trim(), startDate: isoDay(from), endDate: isoDay(to),
        description: description.trim() || undefined,
        size: count, visibility, destination: place?.name ?? places.find(item => item.toLowerCase() === query) ?? (destination.trim() || undefined),
        destinationPlaceId: place?.id, terrain: activeRegion.id,
        creationRequestId: requestId,
      });
      rememberTerrain(result.roomId, activeRegion.id);
      onExit(result.roomId);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  return <main className="setup create-trip" data-region={activeRegion.id}>
    <header>
      <button className="back" disabled={busy} onClick={() => onExit()}><ArrowLeft size={18}/> Back</button>
      <div className="setup-title"><span className="eyebrow">Ticket office</span><h1>Create a Trip</h1></div>
    </header>
    <div className="setup-body">
      <div className="poster" data-region={activeRegion.id}>
        <div className="poster-window">
          <motion.div className="painting" key={`${artwork.atlas}-${artwork.cell}`} style={artworkPosition(artwork)}
            data-atlas={artwork.atlas} aria-hidden="true"
            initial={reduced ? false : {opacity: .5, scale: 1.03}}
            animate={{opacity: 1, scale: 1}} transition={{duration: .32}}/>
          <Postmark region={activeRegion.id} label={destination.trim() || "Next stop"} detail={routeCode(destination)} className="poster-postmark"/>
          <span className="poster-chapter">{activeRegion.chapter}</span>
        </div>
        <div className="poster-title">
          <strong title={name}>{name.trim() || "Your next trip"}</strong>
          <span><Calendar size={15}/>{dates || (destination.trim() || "Destination open")}</span>
          <span><Squad size={16}/> {size || "–"} {visibility === "private" ? <Lock size={15}/> : <Globe size={15}/>}</span>
          {artwork.inspiration && <small className="poster-artwork-caption">Inspired by {artwork.inspiration}</small>}
        </div>
        <div className="poster-stub" aria-hidden="true">
          <span>ROUTE · {routeCode(destination)}</span>
          <span>SQUADTRIP · NOT A BOOKING</span>
        </div>
      </div>
      <form onSubmit={submit}>
        <fieldset disabled={busy} className="setup-fields">
          <div className="trip-shortcuts" role="group" aria-label="Quick start">
            <button type="button" onClick={() => changeDestination("")}>Decide together</button>
            <button type="button" onClick={() => setRange(nextWeekend(today))}>Weekend getaway</button>
            <button type="button" aria-pressed={visibility === "public"} onClick={() => setVisibility("public")}>Find companions</button>
          </div>
          <label>Trip name
            <input autoFocus required name="tripName" autoComplete="off" pattern=".*\S.*" maxLength={80} placeholder="e.g. Winter Escape"
              value={name} onChange={event => setName(event.target.value)}/>
          </label>
          <div className="places">
            <label htmlFor="destination">Destination <span>optional</span></label>
            <LocationInput id="destination" value={destination} onChange={changeDestination} onPreview={setPreviewPlace} maxLength={60}
              placeholder="Search destinations" fallback={places} describedBy="destination-help"
              artwork={(name, location) => {
                const art = destinationArtwork(name, location);
                return <span className="place-art" data-atlas={art.atlas} style={artworkPosition(art)} aria-hidden="true"/>;
              }}/>
            <p id="destination-help">{place ? [place.district, place.state].filter(Boolean).join(", ") :
              query ? "Your group can still choose another destination." : "Leave blank to decide together."}</p>
          </div>
          <fieldset className="terrain-picker" data-region={activeRegion.id}>
            <legend>Terrain &amp; room paper <span>{terrainOverride ? "selected" : activeRegion.id === "open" ? "optional" : "auto"}</span></legend>
            <div className="terrain-options">
              {TERRAINS.map(meta => <button type="button" key={meta.id} data-region={meta.id} aria-pressed={activeRegion.id === meta.id}
                onClick={() => setTerrainOverride(current => current === meta.id ? undefined : meta.id)}>
                <TerrainIcon id={meta.id} size={20}/>
                <span><strong>{meta.label}</strong><small>{meta.sub}</small></span>
              </button>)}
            </div>
            <p>{activeRegion.id === "open" ? "Pick a terrain and your trip room prints its own paper, postmark and field notes." : activeRegion.fieldNote}</p>
          </fieldset>
          <div className="when">
            <div>
              <label id="dates-label" htmlFor="travel-dates">Travel dates</label>
              <Dialog.Root open={calendar} onOpenChange={open => {
                if (open) setMonth(from ?? today);
                setCalendar(open);
              }}>
                <Dialog.Trigger id="travel-dates" ref={dateButton} className="date-button" aria-labelledby="dates-label travel-dates">
                  <Calendar size={18}/>{dates || (from ? dateLabel.format(from) + " – End date" : "Choose dates")}
                </Dialog.Trigger>
                <Dialog.Portal>
                  <Dialog.Overlay className="veil"/>
                  <Dialog.Content className="modal calendar" aria-describedby={undefined}>
                    <Dialog.Title>Travel dates</Dialog.Title>
                    <Dialog.Close aria-label="Close calendar"><Close size={18}/></Dialog.Close>
                    <DayPicker components={{ Chevron }} mode="range" selected={range} min={1} resetOnSelect
                      today={today} startMonth={today} disabled={{before: today}}
                      month={month} onMonthChange={setMonth} numberOfMonths={window.innerWidth < 680 ? 1 : 2} autoFocus
                      onSelect={next => {
                        setRange(next);
                        if (next?.to) setCalendar(false);
                      }}
                      footer={<>
                        {from && !to ? "Choose an end date." : "Choose a start date."}
                        <div className="year-jump">
                          <button type="button" disabled={month.getFullYear() <= today.getFullYear()} onClick={() => {
                            const prev = new Date(month.getFullYear() - 1, month.getMonth(), 1);
                            setMonth(prev < today ? today : prev);
                          }}>−1 year</button>
                          <button type="button" onClick={() => setMonth(new Date(month.getFullYear() + 1, month.getMonth(), 1))}>+1 year</button>
                        </div>
                        <button type="button" className="reset-range" disabled={!from} onClick={() => setRange(undefined)}>Clear dates</button>
                      </>}/>
                  </Dialog.Content>
                </Dialog.Portal>
              </Dialog.Root>
            </div>
            <div>
              <label htmlFor="travellers">Travellers <span>including you</span></label>
              <div className="counter">
                <button type="button" aria-label="Remove traveller" disabled={count <= 2} onClick={() => setSize(String(Math.min(count-1,12)))}><Minus/></button>
                <input id="travellers" type="number" min={2} max={12} required value={size} onChange={e => setSize(e.target.value)}/>
                <span className="rolling" aria-hidden="true"><NumberFlow value={count} animated={!reduced}/></span>
                <button type="button" aria-label="Add traveller" disabled={count >= 12} onClick={() => setSize(String(Math.max(count+1,2)))}><Plus/></button>
              </div>
            </div>
          </div>
          <fieldset className="access">
            <legend>Visibility</legend>
            <div className="options">
              {(["private", "public"] as const).map(value => <label key={value}>
                <input type="radio" name="visibility" value={value} checked={visibility === value} onChange={() => setVisibility(value)}/>
                {value === "private" ? <Lock size={17}/> : <Globe size={17}/>}{value}
              </label>)}
            </div>
            <p>{visibility === "private" ? "Only people with your invitation link can see and join this trip." :
              "Signed-in travellers can find this trip in Explore. Review their applications in Squad."}</p>
          </fieldset>
          <details className="trip-note">
            <summary>Add a trip description (optional)</summary>
            <label>{visibility === "private" ? "For invited travellers" : "Visible to everyone browsing trips"}
              <textarea maxLength={300} rows={3} value={description} placeholder="Slow mornings, local cafés and a day in the mountains…" onChange={e => setDescription(e.target.value)}/>
            </label>
          </details>
          {error && <p role="alert">{error}</p>}
          <button className="confirm" aria-live="polite"><span>{busy ? "Printing ticket…" : visibility === "public" ? "Create public trip" : "Create trip & invite friends"}</span> <ArrowRight size={20}/></button>
        </fieldset>
      </form>
    </div>
  </main>;
}
