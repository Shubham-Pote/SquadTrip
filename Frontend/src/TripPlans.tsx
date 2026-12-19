import { useEffect, useRef, useState } from "react";
import { Compass, Flag, MapPin, Wallet } from "lucide-react";
import { ArrowRight, Calendar, Check, Lock } from "./components/TripIcons";
import { api, dates } from "./home";
import { PACKAGES } from "../../Data/packages";
import { formatPaise, parseRupeesToPaise, paiseToRupeeInput } from "../../Shared/money";
import type { CandidateView, Decision, PreviewKind, PreviewOverrides, PreviewResponse, RoomMeView, RoomView } from "../../Shared/types";

function planDates(start: string, end: string) { return dates.formatRange(new Date(start), new Date(end)); }

export function TripPlans({ room, me, busy, run, reload, onPreferences, onItinerary }: { room: RoomView; me: RoomMeView; busy: boolean; run: (task: () => Promise<void>) => Promise<void>; reload: () => Promise<void>; onPreferences: () => void; onItinerary: () => void }) {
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
    {room.status === "voting" && room.proposal && <section className="room-card room-vote"><div><h2>Group decision</h2><h3>{room.proposal.destinationName}</h3><p>{planDates(room.proposal.terms.startDate, room.proposal.terms.endDate)}</p><p>{room.proposal.terms.activities.join(" · ")}</p><p>{room.approvalCount} of {room.memberCount} approved</p>{me.proposal && <p><Wallet size={17}/> Your estimated cost: <strong>{formatPaise(me.proposal.totalPaise)}</strong></p>}</div><div><p>{room.myVote ? `Your vote: ${room.myVote.decision === "approve" ? "Approved" : "Changes requested"}` : "Ready to make it official?"}</p><label>Optional feedback<input value={comment} maxLength={500} onChange={e => setComment(e.target.value)}/></label><div className="room-button-row"><button className="room-primary" disabled={busy} onClick={() => vote("approve")}><Check size={17}/> Approve plan</button><button className="room-secondary" disabled={busy} onClick={() => vote("changes_requested")}>Request changes</button></div></div></section>}
    {room.status === "confirmed" && <section className="room-action"><div><h2>Your squad agreed on {room.agreement?.destinationName}</h2><p>Explore changes below or head to your confirmed itinerary.</p></div><button className="room-primary" onClick={onItinerary}>View itinerary <ArrowRight size={17}/></button></section>}
    <section className="room-card"><div className="room-card-heading"><div><h2><Compass size={22}/> Explore plans</h2><p>Recommendations use your squad's saved answers and sample travel prices.</p></div><button className="room-primary" disabled={busy} onClick={() => explore("compare")}>{busy ? "Checking…" : "Compare plans"}</button></div>
      {room.status === "review" && <button className="room-secondary" disabled={busy} onClick={() => explore("budget")}>Explore revised plans</button>}
      <div ref={results}>{current?.noSolution && <p role="status">{current.noSolution.reasons.join(" · ")}</p>}
      {current?.note && <p>{current.note}</p>}
      {current?.repair && <div className="room-repair"><h3>Changes from {current.repair.baseline.destinationName}</h3>{current.repair.changes.map(change => <p key={change.label}>{change.label}: {change.before} → {change.after}</p>)}</div>}
      {current && <div className="room-candidates">{current.candidates.map(candidate => <article className="room-candidate" key={candidate.candidateId}>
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

export function TripItinerary({ room, me, onPlans }: { room: RoomView; me: RoomMeView; onPlans: () => void }) {
  const agreement = room.agreement;
  if (!agreement) return <section className="room-card room-locked"><span><Flag size={35}/></span><h2>Your adventure is still being planned</h2><p>The itinerary becomes available when every squad member approves the same plan.</p><button className="room-primary" onClick={onPlans}>Go to trip plans <ArrowRight size={17}/></button>{room.history.length > 0 && <details><summary>Previous agreements ({room.history.length})</summary>{room.history.map(item => <p key={item.agreementId}>{item.destinationName} · {planDates(item.startDate, item.endDate)}</p>)}</details>}</section>;
  return <div className="room-itinerary"><section className="room-card"><h2>{agreement.destinationName}</h2><p><Calendar size={17}/>{planDates(agreement.startDate, agreement.endDate)} · {agreement.shared.approvals} approved</p><h3><MapPin size={20}/> Meeting point</h3><p>{agreement.shared.meetingPoint}</p><h3>Shared schedule</h3><ol>{agreement.shared.schedule.map((entry, i) => <li key={i}>{entry}</li>)}</ol></section><section className="room-card"><h2><Lock size={19}/> My journey</h2>{me.agreement && <><strong className="itinerary-total">{formatPaise(me.agreement.totalPaise)}</strong><p>Your estimated trip cost</p><ul>{me.agreement.breakdown.map((item, i) => <li key={i}>{item.label}<strong>{formatPaise(item.paise)}</strong></li>)}</ul><h3>Travel legs</h3>{me.agreement.personal.travelLegs.map((leg, i) => <p key={i}>{leg.from} → {leg.to} · {leg.mode}<br/>{leg.depart} – {leg.arrive}</p>)}</>}</section></div>;
}
