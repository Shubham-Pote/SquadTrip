import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, Chevron, Calendar, Search, Close, Globe, Lock, Minus, Plus, Squad } from "./components/TripIcons";
import { useCombobox } from "downshift";
import { motion, useReducedMotion } from "motion/react";
import NumberFlow from "@number-flow/react";
import * as Dialog from "@radix-ui/react-dialog";
import { DayPicker, type DateRange } from "react-day-picker";
import type { CreateRoomResponse } from "../../Shared/types";
import { api, isoDay } from "./home";
import "react-day-picker/style.css";
import "./create.css";

// Artwork order in destinations.png
const posters = ["", "mussoorie", "rishikesh", "jaipur", "manali", "goa"];
const indiaDate = new Intl.DateTimeFormat("sv-SE", {timeZone: "Asia/Kolkata"});
const dateLabel = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" });
const artwork = (index: number) => ({
  backgroundPosition: `${index % 3 * 50}% ${index < 3 ? 0 : 100}%`,
});

export function CreateTrip({onExit}: {onExit: (roomId?: string) => void}) {
  const [name, setName] = useState("");
  const [destination, setDestination] = useState("");
  const [places, setPlaces] = useState<string[]>([]);
  const [catalogueError, setCatalogueError] = useState(false);
  const query = destination.trim().toLowerCase();
  const choice = Math.max(0, posters.indexOf(query));
  const items = places.filter(place => place.toLowerCase().includes(query));
  const search = useCombobox({
    items, inputValue: destination,
    onInputValueChange: ({inputValue}) => setDestination(inputValue),
  });
  const today = new Date(indiaDate.format(new Date()) + "T00:00:00");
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
      .catch(() => setCatalogueError(true));
  }, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (!from || !to || isoDay(from) < indiaDate.format(new Date())) {
      dateButton.current?.focus();
      setCalendar(true);
      return;
    }
    setBusy(true);
    setError("");
    try {
      const result = await api<CreateRoomResponse>("/rooms", {
        name: name.trim(), startDate: isoDay(from), endDate: isoDay(to),
        size: count, visibility, destination: places.find(place => place.toLowerCase() === query) ?? (destination.trim() || undefined),
        creationRequestId: requestId,
      });
      onExit(result.roomId);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  return <main className="setup">
    <header>
      <button className="back" disabled={busy} onClick={() => onExit()}><ArrowLeft size={18}/> Back</button>
      <h1>Create a Trip</h1>
    </header>
    <div className="setup-body">
      <div className="poster">
        <div className="poster-window">
          <motion.div className="painting" key={choice} style={choice ? artwork(choice) : undefined}
            data-default={choice === 0}
            initial={reduced ? false : {opacity: .5, scale: 1.03}}
            animate={{opacity: 1, scale: 1}} transition={{duration: .32}}/>
        </div>
        <div className="poster-title">
          <strong title={name}>{name.trim() || "Your next trip"}</strong>
          <span>{dates || (destination.trim() || "Destination open")}</span>
          <span><Squad size={16}/> {size || "–"} {visibility === "private" ? <Lock size={15}/> : <Globe size={15}/>}</span>
        </div>
      </div>
      <form onSubmit={submit}>
        <fieldset disabled={busy} className="setup-fields">
          <label>Trip name
            <input autoFocus required name="tripName" autoComplete="off" pattern=".*\S.*" maxLength={80} placeholder="e.g. Winter Escape"
              value={name} onChange={event => setName(event.target.value)}/>
          </label>
          <div className="places">
            <label {...search.getLabelProps()}>Destination <span>optional</span></label>
            <div className="search-box">
              <Search size={18}/>
              <input {...search.getInputProps({
                name: "destination", maxLength: 60, placeholder: "Search destinations", "aria-describedby": "destination-help",
                onFocus: () => search.openMenu(),
              })}/>
              {destination && <button type="button" aria-label="Clear destination" onClick={() => {
                setDestination("");
                search.reset();
              }}><Close size={18}/></button>}
              <ul {...search.getMenuProps()} hidden={!search.isOpen || !items.length}>
                {search.isOpen && items.map((place, index) =>
                  <li key={place} {...search.getItemProps({item: place, index})}
                    className={search.highlightedIndex === index ? "highlight" : ""}>
                    <span className="place-art" style={artwork(Math.max(0, posters.indexOf(place.toLowerCase())))}/>
                    {place}
                  </li>)}
              </ul>
            </div>
            <p id="destination-help">{catalogueError ? "Suggestions unavailable. You can still enter a place." :
              !query ? "Leave blank to decide together." :
              !items.length ? "No match. You can still suggest this place." :
              "Your group can still choose another destination."}</p>
          </div>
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
                <input type="radio" name="visibility" checked={visibility === value} onChange={() => setVisibility(value)}/>
                {value === "private" ? <Lock size={17}/> : <Globe size={17}/>}{value}
              </label>)}
            </div>
            <p>{visibility === "private" ? "Only people with your invitation link can see and join this trip." :
              "Signed-in travellers can discover this trip and request to join. You'll decide who joins."}</p>
          </fieldset>
          {error && <p role="alert">{error}</p>}
          <button className="confirm"><span role="status">{busy ? "Creating trip…" : "Confirm Trip"}</span> <ArrowRight size={20}/></button>
        </fieldset>
      </form>
    </div>
  </main>;
}
