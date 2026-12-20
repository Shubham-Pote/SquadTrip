import { useState, type FormEvent, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, Calendar, Check, Chevron, Lock, Pencil } from "./components/TripIcons";
import { Backpack, BedDouble, Bus, Camera, Coffee, Compass, HeartPulse, IndianRupee, MapPin, Moon, Mountain, Music, Palmtree, Plane, ShoppingBag, TrainFront, Wallet, Waves } from "lucide-react";
import { DayPicker, type DateRange } from "react-day-picker";
import { FIRM_NEEDS, interestLabel } from "../../Data/packages";
import { FLEXIBLE_ASPECTS, type Preference, type RoomView } from "../../Shared/types";
import { LocationInput } from "./LocationInput";
import { catalogueOrigin, DEPARTURE_SUGGESTIONS } from "../../Shared/locations";
import { personaFor } from "../../Shared/personas";
import { formatPaise, parseRupeesToPaise, paiseToRupeeInput } from "../../Shared/money";
import { dates, isoDay } from "./home";
import "react-day-picker/style.css";

const questions = [
  ["Where are you starting from?", "Choose your departure city."],
  ["What's your comfortable budget?", "Set the maximum you want to spend on the whole trip."],
  ["What's your kind of adventure?", "Choose up to three favourites."],
  ["What's your travel style?", "Tell the squad planner what matters most to you."],
  ["How flexible are you?", "Choose what you could adjust to make the trip work for everyone."],
  ["When are you available?", "Select the dates you can travel within the squad's trip window."],
  ["Any travel restrictions?", "Choose only the requirements that are essential to you."],
] as const;

const activities = [
  { id: "adventure", label: "Adventure", icon: Waves },
  { id: "beach", label: "Beach escape", icon: Palmtree },
  { id: "nature", label: "Mountains & nature", icon: Mountain },
  { id: "culture", label: "Culture & history", icon: Camera },
  { id: "nightlife", label: "Nightlife", icon: Music },
  { id: "local-food", label: "Food & cafés", icon: Coffee },
  { id: "shopping", label: "Shopping & streets", icon: ShoppingBag },
  { id: "wellness", label: "Wellness & relaxation", icon: HeartPulse },
] as const;

const styles = [
  { id: "budget", label: "Budget explorer", detail: "Make the most of every rupee", icon: Wallet },
  { id: "balanced", label: "Balanced traveller", detail: "A little comfort, a little adventure", icon: Compass },
  { id: "comfort", label: "Comfort seeker", detail: "Convenient journeys and restful stays", icon: BedDouble },
  { id: "experience", label: "Experience first", detail: "Memorable moments above all", icon: Backpack },
] as const;

const flexibleLabels = { dates: "Dates", destination: "Destination", stay: "Accommodation", transport: "Transport", budget: "Budget", activities: "Activities" };
const flexibleIcons = { dates: Calendar, destination: MapPin, stay: BedDouble, transport: TrainFront, budget: Wallet, activities: Compass };
const needIcons = { "no-overnight-bus": Bus, "no-late-arrival": Moon, "no-flight": Plane };

function AvailabilityCalendar({ room, from, to, onChange }: { room: RoomView; from: string; to: string; onChange: (from: string, to: string) => void }) {
  const first = new Date(room.startDate + "T00:00:00");
  const last = new Date(room.endDate + "T00:00:00");
  const selected: DateRange | undefined = from ? { from: new Date(from + "T00:00:00"), to: to ? new Date(to + "T00:00:00") : undefined } : undefined;
  return <div className="quiz-availability">
    <div className="calendar quiz-calendar">
      <DayPicker components={{ Chevron }} mode="range" resetOnSelect selected={selected}
        defaultMonth={selected?.from ?? first} startMonth={first} endMonth={last}
        disabled={[{ before: first }, { after: last }]}
        onSelect={range => onChange(range?.from ? isoDay(range.from) : "", range?.to ? isoDay(range.to) : "")}/>
    </div>
    <div className="quiz-availability-summary">
      <div className="quiz-date-window"><Calendar size={21}/><div><small>Squad's trip window</small><strong>{dates.formatRange(new Date(room.startDate), new Date(room.endDate))}</strong></div></div>
      <div className="quiz-date-selection" aria-live="polite">
        <div><span>Earliest departure</span><strong>{from ? dates.format(new Date(from)) : "Choose a date"}</strong></div>
        <div><span>Latest return</span><strong>{to ? dates.format(new Date(to)) : "Choose a date"}</strong></div>
      </div>
      <button className="room-secondary quiz-full-window" type="button" onClick={() => onChange(room.startDate, room.endDate)}><Check size={17}/> I'm available for the full trip</button>
      <p className="quiz-caption">{from && !to ? "Choose your latest return date." : "Select a start and end date to change your availability."}</p>
    </div>
  </div>;
}

function Answer({ selected, onClick, children, compact = false }: { selected: boolean; onClick: () => void; children: ReactNode; compact?: boolean }) {
  return <button type="button" className={`room-answer${compact ? " compact" : ""}`} aria-pressed={selected} onClick={onClick}>
    <span className="answer-marker">{selected && <Check size={15}/>}</span>{children}
  </button>;
}

function toggle<T>(items: T[], item: T): T[] {
  return items.includes(item) ? items.filter(value => value !== item) : [...items, item];
}

export function TripPreferences({ room, saved, onSave, busy, onCancel, editStep, cancelLabel = "Back to overview" }: { room: RoomView; saved: Preference | null; onSave: (preference: Preference) => Promise<void>; busy: boolean; onCancel: () => void; editStep?: number; cancelLabel?: string }) {
  const [step, setStep] = useState(editStep ?? 0);
  const editing = editStep !== undefined;
  const [origin, setOrigin] = useState(saved?.origin ?? "");
  const [originPlaceId, setOriginPlaceId] = useState(saved?.originPlaceId);
  const covered = catalogueOrigin(origin.trim(), originPlaceId);
  const [budget, setBudget] = useState(saved ? paiseToRupeeInput(saved.budgetPaise) : "");
  const [interests, setInterests] = useState(saved?.interests ?? []);
  const [style, setStyle] = useState<Preference["travelStyle"]>(saved?.travelStyle);
  const [sharePersona, setSharePersona] = useState(saved?.sharePersona ?? false);
  const [flexible, setFlexible] = useState<NonNullable<Preference["flexibleAspects"]>>(saved?.flexibleAspects ?? []);
  const [from, setFrom] = useState(saved?.earliestDeparture ?? room.startDate);
  const [to, setTo] = useState(saved?.latestReturn ?? room.endDate);
  const [needs, setNeeds] = useState(saved?.firmNeeds ?? []);
  const paise = parseRupeesToPaise(budget);
  const validDates = Boolean(from && to && from >= room.startDate && to <= room.endDate && from <= to);
  const valid = [!!origin.trim(), paise !== null, interests.length > 0, !!style, true, validDates, true][step];
  const oldInterests = interests.filter(id => !activities.some(activity => activity.id === id));
  const heading = questions[step]!;

  async function next(event: FormEvent) {
    event.preventDefault();
    if (busy || !valid) return;
    if (!editing && step < questions.length - 1) setStep(step + 1);
    else if (origin.trim() && paise !== null && interests.length && validDates) await onSave({ origin: origin.trim(), originPlaceId, budgetPaise: paise, interests, travelStyle: style, sharePersona, flexibleAspects: editing && step !== 4 ? saved?.flexibleAspects : flexible, earliestDeparture: from, latestReturn: to, firmNeeds: needs });
  }

  return <form className="room-quiz" onSubmit={next}>
    <div className="quiz-top"><span>{editing ? "EDIT PREFERENCE" : "YOUR TRAVEL PROFILE"}</span><span><Lock size={15}/> {sharePersona ? "Persona shared" : "Private to you"}</span></div>
    {!editing && <div className="quiz-steps" aria-label={`Question ${step + 1} of ${questions.length}`}>
      {questions.map((_, i) => <span key={i} data-current={i === step} data-complete={i < step}/>)}</div>}
    <div key={step} className="quiz-question" data-step={step}>
      {!editing && <p className="quiz-number">Question {step + 1} of {questions.length}</p>}
      <h2>{heading[0]}</h2><p>{heading[1]}</p>
      {step === 0 && <div className="quiz-city"><label htmlFor="departure-city">Your departure city</label><div className="quiz-city-input"><MapPin size={26}/>
        <LocationInput id="departure-city" placeholder="Type your departure city" maxLength={100} fallback={Object.keys(DEPARTURE_SUGGESTIONS)}
          value={origin} onChange={(name, place) => { setOrigin(name); setOriginPlaceId(place?.id); }} describedBy="route-coverage"/>
        </div>
        <div className="quiz-city-suggestions" role="group" aria-label="Suggested cities">{Object.entries(DEPARTURE_SUGGESTIONS).map(([city, id]) =>
          <Answer compact key={city} selected={origin.trim().toLowerCase() === city.toLowerCase() && (!originPlaceId || originPlaceId === id)} onClick={() => { setOrigin(city); setOriginPlaceId(id); }}>{city}</Answer>)}</div>
        <p id="route-coverage" className="quiz-caption" role="status">{origin.trim() && !covered ? "You can save this city, but sample routes are unavailable from here. " : ""}Sample routes currently depart from Pune, Mumbai and Delhi.</p>
      </div>}
      {step === 1 && <><div className="quiz-answers four">{[5000, 10000, 15000, 20000].map((amount, i) => <Answer key={amount} selected={budget === String(amount)} onClick={() => setBudget(String(amount))}>
        <span className="answer-icon" data-tone={i}><Wallet size={29}/></span><strong>₹{amount.toLocaleString("en-IN")}</strong>
      </Answer>)}</div><label className="quiz-budget">Your exact limit <span><IndianRupee size={19}/><input inputMode="decimal" value={budget} onChange={e => setBudget(e.target.value)} placeholder="Enter a budget"/></span></label></>}
      {step === 2 && <><div className="quiz-answers four">{activities.map(({ id, label, icon: Icon }, i) => <Answer key={id} selected={interests.includes(id)} onClick={() => {
        if (interests.includes(id) || interests.length < 3) setInterests(toggle(interests, id));
      }}><span className="answer-icon" data-tone={i % 4}><Icon size={30}/></span><strong>{label}</strong></Answer>)}</div>
        {oldInterests.length > 0 && <div className="quiz-chips">{oldInterests.map(id => <Answer compact key={id} selected onClick={() => setInterests(toggle(interests, id))}>{interestLabel(id)}</Answer>)}</div>}
        <p className="quiz-caption">{interests.length} selected</p></>}
      {step === 3 && <><div className="quiz-answers four">{styles.map(({ id, label, detail, icon: Icon }, i) => <Answer key={id} selected={style === id} onClick={() => setStyle(id)}>
        <span className="answer-icon" data-tone={i}><Icon size={31}/></span><strong>{label}</strong><small>{detail}</small>
      </Answer>)}</div>
        {style && <label className="persona-consent"><input type="checkbox" checked={sharePersona} onChange={e => setSharePersona(e.target.checked)}/>
          Show my travel style as “{personaFor({ travelStyle: style })?.title}” to this squad</label>}
      </>}
      {step === 4 && <><div className="quiz-answers three quiz-flex-options">{FLEXIBLE_ASPECTS.map((id, i) => {
        const Icon = flexibleIcons[id];
        return <Answer key={id} selected={flexible.includes(id)} onClick={() => setFlexible(toggle(flexible, id))}><span className="answer-icon" data-tone={i % 4}><Icon size={30}/></span><strong>{flexibleLabels[id]}</strong></Answer>;
      })}</div><p className="quiz-caption">Optional · {flexible.length} selected</p></>}
      {step === 5 && <AvailabilityCalendar room={room} from={from} to={to} onChange={(start, end) => { setFrom(start); setTo(end); }}/>}
      {step === 6 && <><div className="quiz-answers four quiz-need-options">{FIRM_NEEDS.map((need, i) => {
        const Icon = needIcons[need.id];
        return <Answer key={need.id} selected={needs.includes(need.id)} onClick={() => setNeeds(toggle(needs, need.id))}><span className="answer-icon" data-tone={i}><Icon size={31}/></span><strong>{need.label}</strong></Answer>;
      })}<Answer selected={needs.length === 0} onClick={() => setNeeds([])}><span className="answer-icon" data-tone={3}><Check size={31}/></span><strong>No restrictions</strong></Answer></div><p className="quiz-caption">Optional · Select all that apply.</p></>}
    </div>
    {saved && (room.proposal || room.agreement) && <p className="quiz-warning">Changing your answers can reopen the group's decision.</p>}
    <div className="quiz-footer"><button type="button" className="room-secondary" disabled={busy} onClick={() => !editing && step ? setStep(step - 1) : onCancel()}><ArrowLeft size={18}/>{editing ? "Cancel" : step ? "Previous" : cancelLabel}</button>
      <button className="room-primary" disabled={!valid || busy}>{busy ? "Saving…" : editing ? "Save changes" : step === questions.length - 1 ? "Save my preferences" : "Next question"}<ArrowRight size={18}/></button></div>
  </form>;
}

export function PreferenceSummary({ saved, onEdit }: { saved: Preference; onEdit: (step: number) => void }) {
  const style = styles.find(item => item.id === saved.travelStyle);
  const persona = personaFor(saved);
  const choices = [
    { label: "Departure city", value: saved.origin, icon: MapPin },
    { label: "My travel budget", value: formatPaise(saved.budgetPaise), icon: Wallet },
    { label: "Favourite experiences", value: saved.interests.map(id => activities.find(item => item.id === id)?.label ?? interestLabel(id)), icon: Compass },
    { label: "Travel style", value: style?.label ?? "Choose your style", icon: Backpack },
    { label: "Flexibility", value: saved.flexibleAspects?.length ? saved.flexibleAspects.map(id => flexibleLabels[id]) : "No compromises selected", icon: Compass },
    { label: "Available travel dates", value: dates.formatRange(new Date(saved.earliestDeparture), new Date(saved.latestReturn)), icon: Calendar },
    { label: "Essential travel requirements", value: saved.firmNeeds.length ? saved.firmNeeds.map(id => FIRM_NEEDS.find(need => need.id === id)?.label ?? interestLabel(id)) : "No restrictions", icon: TrainFront },
  ];
  return <section className="room-preference-summary">
    <div className="preference-summary-heading"><h2>My travel preferences</h2><span><Lock size={15}/> {saved.sharePersona ? "Only persona shared" : "Private to you"}</span></div>
    {persona && <div className="room-card persona-card" data-persona={persona.id}>
      <span className="persona-kicker">Your travel persona</span>
      <strong>{persona.title}</strong>
      <p>{persona.tagline}</p>
    </div>}
    <div className="preference-summary-grid">{choices.map(({ label, value, icon: Icon }, i) => <article className="room-card preference-summary-card" key={label}>
      <span className="answer-icon" data-tone={i % 4}><Icon size={25}/></span>
      <div><h3>{label}</h3>{Array.isArray(value) ? <div className="preference-values">{value.map(item => <span key={item}>{item}</span>)}</div> : <strong>{value}</strong>}</div>
      <button type="button" className="room-secondary preference-edit" onClick={() => onEdit(i)} aria-label={`Edit ${label}`}><Pencil size={15}/> Edit</button>
    </article>)}</div>
  </section>;
}
