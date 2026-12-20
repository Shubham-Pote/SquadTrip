import { useEffect, useRef, useState } from "react";
import { Compass, Flag, MapPin, Wallet } from "lucide-react";
import { ArrowRight, Calendar, Check, Lock } from "./components/TripIcons";
import { InkCircle } from "./components/TravelKit";
import { regionForDestination } from "./regions";
import { api, dates, travelTime } from "./home";
import { PACKAGES } from "../../Data/packages";
import { formatPaise, parseRupeesToPaise, paiseToRupeeInput } from "../../Shared/money";
import type { CandidateView, Decision, PreviewKind, PreviewOverrides, PreviewResponse, RoomMeView, RoomView, TravelMode } from "../../Shared/types";

function planDates(start: string, end: string) { return dates.formatRange(new Date(start), new Date(end)); }
function planTimes(depart: string, arrive: string) { return travelTime(depart) + " – " + travelTime(arrive); }

const packingRules: { match: RegExp; item: string }[] = [
  { match: /raft|kayak|water/i, item: "Quick-dry clothes & waterproof pouch" },
  { match: /yoga|meditat/i, item: "Comfortable clothes for yoga" },
  { match: /aarti|temple|heritage|history/i, item: "Modest outfit for temple visits" },
  { match: /trek|hike|walk|sunrise/i, item: "Grippy walking shoes" },
  { match: /bonfire|stargaz|night/i, item: "Torch & an extra warm layer" },
  { match: /beach|swim/i, item: "Swimwear & sunscreen" },
  { match: /shopping|market|street/i, item: "Foldable tote for finds" },
];
const travelPacking: Record<TravelMode, string> = {
  bus: "Neck pillow, eye mask & earplugs",
  train: "Snacks & a book for the ride",
  flight: "Cabin-bag liquids in a clear pouch",
  cab: "Motion-sickness tablets just in case",
};

function packingFor(activities: string[], startDate: string, modes: TravelMode[], destination?: string) {
  const month = Number(startDate.slice(5, 7)) - 1;
  const season = [11, 0, 1].includes(month) ? ["Warm layers, gloves & beanie", "Lip balm & moisturiser"] :
    [5, 6, 7, 8].includes(month) ? ["Rain jacket & dry bag", "Mosquito repellent"] :
    [2, 3, 4].includes(month) ? ["Sunscreen & cap", "Light cotton clothes"] : ["Light jacket for evenings", "Comfortable layers"];
  const region = regionForDestination(destination);
  return [...new Set([
    "ID proof & trip tickets", "Phone charger & power bank", "Reusable water bottle", "Personal medicines",
    ...region.packing,
    ...season,
    ...packingRules.filter(rule => activities.some(activity => rule.match.test(activity))).map(rule => rule.item),
    ...[...new Set(modes)].map(mode => travelPacking[mode]),
  ])];
}

function PackingList({ userId, roomId, agreementId, items }: { userId: string; roomId: string; agreementId: string; items: string[] }) {
  const storageKey = `squadtrip.packing.${userId}.${roomId}.${agreementId}`;
  const [checked, setChecked] = useState<string[]>(() => {
    try { const saved: unknown = JSON.parse(localStorage.getItem(storageKey) ?? "[]"); return Array.isArray(saved) ? saved.filter(item => typeof item === "string") : []; }
    catch { return []; }
  });
  function toggle(item: string) {
    const next = checked.includes(item) ? checked.filter(value => value !== item) : [...checked, item];
    setChecked(next);
    try { localStorage.setItem(storageKey, JSON.stringify(next)); } catch { /* storage full or blocked: the list still works for this visit */ }
  }
  return <section className="room-card room-packing">
    <div className="room-card-heading"><h2>Before you go</h2><span>{checked.length} of {items.length} packed</span></div>
    <p>Packed from your agreed plan, the season and how you're travelling. Saved on this device for this traveller only.</p>
    <ul className="packing-list">{items.map(item => <li key={item}>
      <label><input type="checkbox" checked={checked.includes(item)} onChange={() => toggle(item)}/><span>{item}</span></label>
    </li>)}</ul>
  </section>;
}

export function TripPlans({ room, me, busy, run, reload, onPreferences, onItinerary }: { room: RoomView; me: RoomMeView; busy: boolean; run: (task: () => Promise<unknown>) => Promise<void>; reload: () => Promise<unknown>; onPreferences: () => void; onItinerary: () => void }) {
  const [preview, setPreview] = useState<PreviewResponse>();
  const [simulated, setSimulated] = useState(false);
  const [kind, setKind] = useState<PreviewKind>("budget");
  const [budget, setBudget] = useState(me.preference ? paiseToRupeeInput(me.preference.budgetPaise) : "");
  const [memberId, setMemberId] = useState("");
  const [weather, setWeather] = useState("");
  const [from, setFrom] = useState(room.startDate);
  const [to, setTo] = useState(room.endDate);
  const [comment, setComment] = useState("");
  const results = useRef<HTMLDivElement>(null);
  const path = `/rooms/${encodeURIComponent(room.roomId)}`;
  const current = preview?.revision === room.revision ? preview : undefined;
  const ready = room.replyCount === room.memberCount && room.memberCount > 0;
  const simulationValid = kind === "budget" ? parseRupeesToPaise(budget) !== null : kind === "cancellation" ? !!memberId : kind === "weather" ? !!weather : from < to;
  useEffect(() => { if (simulated && current) results.current?.scrollIntoView({ block: "start" }); }, [simulated, current]);

  async function explore(mode: PreviewKind, overrides?: PreviewOverrides) {
    await run(async () => {
      setPreview(await api<PreviewResponse>(`${path}/preview`, { kind: mode, expectedRevision: room.revision, overrides }));
      setSimulated(!!overrides);
    });
  }
  async function propose(candidate: CandidateView) {
    await run(async () => { await api(`${path}/proposals`, { candidateId: candidate.candidateId, expectedRevision: room.revision, catalogueVersion: room.catalogueVersion }); setPreview(undefined); await reload(); });
  }
  async function vote(decision: Decision) {
    await run(async () => { await api(`${path}/vote`, { proposalId: room.proposal?.proposalId, decision, comment: comment.trim() || undefined, expectedRevision: room.revision }, "PUT"); await reload(); });
  }

  if (!ready || !me.preference) return <section className="room-card room-locked"><span><Lock size={32}/></span><h2>Trip plans unlock when everyone is ready</h2><p>{room.replyCount} of {room.memberCount} travellers have submitted preferences.</p>{!me.preference && <button className="room-primary" onClick={onPreferences}>Complete my preferences <ArrowRight size={17}/></button>}</section>;

  return <div className="room-plan-page">
    {room.status === "voting" && room.proposal && <section className="room-card room-vote" data-region={regionForDestination(room.proposal.destinationName).id}>
      <span className="vote-seal" aria-hidden="true">{room.myVote ? (room.myVote.decision === "approve" ? "SEALED" : "REVISE") : "YOUR VOTE"}</span>
      <div><h2>Group decision</h2><h3>{room.proposal.destinationName}</h3><p>{planDates(room.proposal.terms.startDate, room.proposal.terms.endDate)}</p><p>{room.proposal.terms.activities.join(" · ")}</p><p>{room.approvalCount} of {room.memberCount} approved</p>{me.proposal && <p><Wallet size={17}/> Your estimated cost: <strong>{formatPaise(me.proposal.totalPaise)}</strong></p>}</div><div><p>{room.myVote ? `Your vote: ${room.myVote.decision === "approve" ? "Approved" : "Changes requested"}` : "Ready to make it official?"}</p><label>Optional feedback<input value={comment} maxLength={500} onChange={e => setComment(e.target.value)}/></label><div className="room-button-row"><button className="room-primary" disabled={busy} onClick={() => vote("approve")}><Check size={17}/> Approve plan</button><button className="room-secondary" disabled={busy} onClick={() => vote("changes_requested")}>Request changes</button></div></div></section>}
    {room.status === "confirmed" && <section className="room-action confirmed-pass"><div><h2>Your squad agreed on <InkCircle color="var(--accent)">{room.agreement?.destinationName}</InkCircle></h2><p>Explore changes below or head to your confirmed itinerary.</p></div><button className="room-primary" onClick={onItinerary}>View itinerary <ArrowRight size={17}/></button></section>}
    <section className="room-card"><div className="room-card-heading"><div><h2><Compass size={22}/> Explore plans</h2><p>Recommendations use your squad's saved answers and sample travel prices.</p></div><button className="room-primary" disabled={busy} onClick={() => explore("compare")}>{busy ? "Checking…" : "Compare plans"}</button></div>
      {room.status === "review" && <button className="room-secondary" disabled={busy} onClick={() => explore("budget")}>Explore revised plans</button>}
      <div ref={results} className="plan-results" data-simulated={simulated}>{simulated && current && <p role="status">Preview only — nothing is saved or sent to your squad. <button type="button" className="room-text-button" onClick={() => { setPreview(undefined); setSimulated(false); }}>Reset preview</button></p>}{current?.noSolution && <p role="status">{current.noSolution.reasons.join(" · ")}</p>}
      {current?.note && <p>{current.note}</p>}
      {current?.repair && <div className="room-repair"><h3>Changes from {current.repair.baseline.destinationName}</h3>{current.repair.changes.map(change => <p key={change.label}>{change.label}: {change.before} → {change.after}</p>)}</div>}
      {current && <div className="room-candidates">{current.candidates.map((candidate, index) => <article className="room-candidate" key={candidate.candidateId} data-region={regionForDestination(candidate.destinationName).id}>
        <span className="candidate-stamp" aria-hidden="true">OPTION 0{index + 1}{index === 0 ? " · BEST FIT" : ""}</span>
        <span className="candidate-art" data-destination={candidate.destinationId}/><div><h3>{candidate.destinationName}</h3><p><Calendar size={16}/>{planDates(candidate.startDate, candidate.endDate)} · {candidate.nights} nights</p><p>{candidate.stayName} · {candidate.travelByOrigin.map(route => route.label).join(" / ")}</p><p>{candidate.activities.map(activity => activity.name).join(" · ")}</p><p>{candidate.tradeOff}</p>{candidate.callerEstimate && <div className="candidate-cost"><span><Lock size={14}/> Your estimated cost</span><strong>{formatPaise(candidate.callerEstimate.totalPaise)}</strong></div>}
        {room.isOrganiser && !simulated && <button className="room-primary" disabled={busy} onClick={() => propose(candidate)}>Propose plan <ArrowRight size={17}/></button>}</div>
      </article>)}</div>}</div>
    </section>
    <section className="room-card room-what-if"><div><h2>What if?</h2><p>Preview how a change could affect the trip using fictional sample prices.</p></div><form onSubmit={event => { event.preventDefault(); const overrides: PreviewOverrides = kind === "budget" ? { budgetPaise: parseRupeesToPaise(budget)! } : kind === "cancellation" ? { memberId } : kind === "weather" ? { weather: { destinationId: weather, severity: "disruption" } } : { dateWindow: { start: from, end: to } }; void explore(kind, overrides); }}>
      <label>Try a scenario<select value={kind} onChange={e => setKind(e.target.value as PreviewKind)}><option value="budget">My budget changes</option><option value="cancellation">A traveller cancels</option><option value="dates">Different trip dates</option><option value="weather">Simulated weather disruption</option></select></label>
      {kind === "budget" && <label>New budget (₹)<input inputMode="decimal" value={budget} onChange={e => setBudget(e.target.value)}/></label>}
      {kind === "cancellation" && <label>Traveller<select value={memberId} onChange={e => setMemberId(e.target.value)}><option value="">Choose a traveller</option>{room.members.map(member => <option key={member.userId} value={member.userId}>{member.name}</option>)}</select></label>}
      {kind === "weather" && <label>Destination<select value={weather} onChange={e => setWeather(e.target.value)}><option value="">Choose a destination</option>{PACKAGES.map(destination => <option value={destination.id} key={destination.id}>{destination.name}</option>)}</select></label>}
      {kind === "dates" && <div className="quiz-date-row"><label>From<input type="date" value={from} onChange={e => setFrom(e.target.value)}/></label><label>To<input type="date" value={to} onChange={e => setTo(e.target.value)}/></label></div>}
      <button className="room-secondary" disabled={busy || !simulationValid}>Preview scenario</button>
    </form></section>
    {room.history.length > 0 && <section className="room-card"><h2>Previous agreements</h2>{room.history.map(item => <details key={item.agreementId} className="room-previous-agreement"><summary>{item.destinationName} · {planDates(item.startDate, item.endDate)}</summary><p>{item.shared.meetingPoint}</p><ol>{item.shared.schedule.map((entry, i) => <li key={i}>{entry}</li>)}</ol></details>)}</section>}
  </div>;
}

export function TripItinerary({ room, me, userId, onPlans }: { room: RoomView; me: RoomMeView; userId: string; onPlans: () => void }) {
  const agreement = room.agreement;
  if (!agreement) return <section className="room-card room-locked"><span><Flag size={35}/></span><h2>Your adventure is still being planned</h2><p>The itinerary becomes available when every squad member approves the same plan.</p><button className="room-primary" onClick={onPlans}>Go to trip plans <ArrowRight size={17}/></button>{room.history.length > 0 && <details><summary>Previous agreements ({room.history.length})</summary>{room.history.map(item => <p key={item.agreementId}>{item.destinationName} · {planDates(item.startDate, item.endDate)}</p>)}</details>}</section>;
  return <div className="room-itinerary"><section className="room-card"><h2>{agreement.destinationName}</h2><p><Calendar size={17}/>{planDates(agreement.startDate, agreement.endDate)} · {agreement.shared.approvals} approved</p><h3><MapPin size={20}/> Meeting point</h3><p>{agreement.shared.meetingPoint}</p><h3>Shared schedule</h3><ol className="schedule-rail">{agreement.shared.schedule.map((entry, i) => <li key={i}><span className="station-no" aria-hidden="true">{String(i + 1).padStart(2, "0")}</span><span>{entry}</span></li>)}</ol></section><section className="room-card"><h2><Lock size={19}/> My journey</h2>{me.agreement && <><strong className="itinerary-total">{formatPaise(me.agreement.totalPaise)}</strong><p>Your estimated trip cost</p><ul>{me.agreement.breakdown.map((item, i) => <li key={i}>{item.label}<strong>{formatPaise(item.paise)}</strong></li>)}</ul><h3>Travel legs</h3>{me.agreement.personal.travelLegs.map((leg, i) => <p className="leg-ticket" key={i}><strong>{leg.from} → {leg.to}</strong> {leg.mode}<br/>{planTimes(leg.depart, leg.arrive)}</p>)}</>}</section>
    {me.agreement && <PackingList key={`${userId}-${agreement.agreementId}`} userId={userId} roomId={room.roomId} agreementId={agreement.agreementId}
      items={packingFor(agreement.shared.activities, agreement.startDate, me.agreement.personal.travelLegs.map(leg => leg.mode), agreement.destinationName)}/>}
  </div>;
}
