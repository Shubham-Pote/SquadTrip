import { useEffect, useState } from "react";
import { CheckCircle2, ClipboardList, Clock3, Compass, Flag, MapPin, Route, ShieldCheck, Trash2, UserMinus, UserPlus, Users } from "lucide-react";
import * as Dialog from "@radix-ui/react-dialog";
import { ArrowLeft, ArrowRight, Calendar, Check, Close, Link, Lock, Refresh, Squad } from "./components/TripIcons";
import type { DevUserView, InviteResponse, MemberView, Preference, RoomMeView, RoomView } from "../../Shared/types";
import { api, dates } from "./home";
import { Portrait } from "./Portrait";
import { PreferenceSummary, TripPreferences } from "./TripPreferences";
import { TripPlans, TripItinerary } from "./TripPlans";
import { TripProgress, tripStatusLabels } from "./components/TripProgress";
import "./trip-room.css";

const tabs = [
  { id: "overview", label: "Overview", icon: Compass },
  { id: "squad", label: "Squad", icon: Users },
  { id: "preferences", label: "My Preferences", icon: ClipboardList },
  { id: "plans", label: "Trip Plans", icon: Route },
  { id: "itinerary", label: "Itinerary", icon: Flag },
] as const;
type Tab = (typeof tabs)[number]["id"];
function availableTabs(room?: RoomView, me?: RoomMeView) {
  const canPlan = Boolean(me?.preference && room && room.status !== "collecting" && room.replyCount === room.memberCount);
  const canItinerary = room?.status === "confirmed" && Boolean(room.agreement);
  return tabs.filter(item => item.id === "plans" ? canPlan : item.id === "itinerary" ? canItinerary : true);
}

function MemberCard({ member, user, onRemove }: { member: MemberView; user: DevUserView; onRemove?: () => void }) {
  return <div className="room-member">
    <Portrait {...member}/><div className="member-copy"><strong>{member.name}{member.userId === user.userId && <span> (you)</span>}</strong>{member.isOrganiser && <small>Organiser</small>}</div>
    <span className="member-status" data-ready={member.replied}>{member.replied ? <><Check size={14}/> Ready</> : <><Clock3 size={14}/> Pending</>}</span>
    {onRemove && <button className="room-remove" aria-label={"Remove " + member.name} onClick={onRemove}><UserMinus size={17}/> Remove</button>}
  </div>;
}


export function TripPanel({ roomId, onClose, user }: { roomId: string; onClose: () => void; user: DevUserView }) {
  const [room, setRoom] = useState<RoomView>();
  const [me, setMe] = useState<RoomMeView>();
  const [tab, setTab] = useState<Tab>("overview");
  const [intro, setIntro] = useState(false);
  const [editStep, setEditStep] = useState<number>();
  const [invite, setInvite] = useState("");
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmation, setConfirmation] = useState<{ title: string; description: string; label: string; destructive?: boolean; action: () => Promise<void> }>();
  const path = "/rooms/" + encodeURIComponent(roomId);

  async function load(initial = false) {
    let [shared, personal] = await Promise.all([api<RoomView>(path), api<RoomMeView>(path + "/me")]);
    if (shared.revision !== personal.revision) [shared, personal] = await Promise.all([api<RoomView>(path), api<RoomMeView>(path + "/me")]);
    if (shared.revision !== personal.revision) throw new Error("The room is changing. Please refresh.");
    setRoom(shared);
    setMe(personal);
    if (!shared.inviteActive) setInvite("");
    if (initial && !personal.preference) setIntro(true);
    setTab(current => availableTabs(shared, personal).some(item => item.id === current) ? current : "overview");
  }

  async function run(task: () => Promise<void>) {
    setBusy(true);
    setError("");
    try { await task(); }
    catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }

  useEffect(() => { void run(() => load(true)); }, [roomId]);
  useEffect(() => { window.scrollTo(0, 0); }, [tab, intro, editStep]);
  async function save(preference: Preference) {
    if (!room) return;
    await run(async () => {
      await api(path + "/me", { ...preference, expectedRevision: room.revision }, "PUT");
      await load();
      setIntro(false);
      setEditStep(undefined);
      setTab(intro ? "overview" : "preferences");
    });
  }

  const canInvite = !!room?.isOrganiser && room.memberCount < room.size && (room.status === "collecting" || room.status === "ready");
  const pendingRequests = room?.joinRequests ?? [];
  async function decideRequest(userId: string, decision: "approve" | "decline") {
    await run(async () => {
      await api(path + "/join-requests/" + encodeURIComponent(userId), { decision });
      await load();
    });
  }
  async function generateInvite() {
    await run(async () => {
      const result = await api<InviteResponse>(path + "/invites", {});
      setInvite(location.origin + "/join/" + roomId + "#invite=" + result.secret);
      setCopied(false);
      await load();
    });
  }
  const progress = room ? Math.round(100 * room.replyCount / Math.max(1, room.memberCount)) : 0;
  const action = !me?.preference ? { title: "Let's plan your adventure!", label: "Complete My Preferences", target: "preferences" as const } : room?.status === "confirmed" ?
    { title: "Your adventure is confirmed!", label: "View itinerary", target: "itinerary" as const } : room?.status === "voting" ?
      { title: "Your squad has a plan", label: "Review and vote", target: "plans" as const } : room?.status === "review" ?
        { title: "Your plans need another look", label: "Explore revised plans", target: "plans" as const } : room?.status === "ready" ?
          { title: "Everyone is ready to plan", label: "Explore trip plans", target: "plans" as const } : canInvite ?
            { title: "Gather your travel crew", label: "Invite friends", target: "squad" as const } :
            { title: "Waiting for the squad", label: "View squad", target: "squad" as const };
  const place = room?.agreement?.destinationName || room?.proposal?.destinationName || room?.destination || "Destination to be decided";
  const visibleTabs = availableTabs(room, me);

  function deleteTrip() {
    if (!room) return;
    setConfirmation({ title: `Delete ${room.name}?`, description: "This permanently removes the trip, its plans and member preferences for everyone.", label: "Delete trip", destructive: true, action: async () => { await api(path, { expectedRevision: room.revision }, "DELETE"); onClose(); } });
  }

  if (intro && room && me) return <main className="trip-room room-quiz-screen">
    <header className="room-header"><button className="room-back" onClick={() => { setIntro(false); setTab("overview"); }}><ArrowLeft size={18}/> Back</button><span>{room.name}</span></header>
    <div className="quiz-screen-inner">
      {error && <p role="alert" className="room-error">{error} <button onClick={() => run(() => load())}>Refresh trip</button></p>}
      <TripPreferences room={room} saved={me.preference} busy={busy} onSave={save} onCancel={() => { setIntro(false); setTab("overview"); }}/>
    </div>
  </main>;

  return <main className="trip-room">
    <header className="room-header"><button className="room-back" onClick={onClose}><ArrowLeft size={18}/> Back</button><span>TRIP ROOM</span></header>
    {!room || !me ? <div className="room-loading" aria-live="polite">{error ? <><p role="alert">{error}</p><button className="room-primary" onClick={() => run(() => load(true))}>Retry</button></> : "Opening your trip…"}</div> : <>
      <section className="room-hero" aria-label="Trip overview">
        <div className="room-hero-copy"><span className="room-destination"><MapPin size={17}/>{place}</span><h1>{room.name}</h1>
          <div className="room-meta"><span><Calendar size={18}/>{dates.formatRange(new Date(room.startDate), new Date(room.endDate))}</span><span><Squad size={19}/>{room.memberCount} of {room.size} travellers</span><span className="room-state" data-status={room.status}>{tripStatusLabels[room.status]}</span></div>
        </div>
        <div className="room-hero-actions">
          {canInvite && <button className="room-primary" onClick={() => setTab("squad")}><UserPlus size={18}/> Invite friends</button>}
          {room.isOrganiser && <button className="room-delete" disabled={busy} onClick={deleteTrip}><Trash2 size={17}/> Delete trip</button>}
          <button className="room-icon-button" aria-label="Refresh trip" title="Refresh trip" disabled={busy} onClick={() => run(() => load())}><Refresh size={21}/></button>
        </div>
      </section>
      <div className="room-tabs" role="tablist" aria-label="Trip sections" onKeyDown={event => {
        const current = visibleTabs.findIndex(item => item.id === tab);
        const next = event.key === "ArrowRight" ? (current + 1) % visibleTabs.length : event.key === "ArrowLeft" ? (current + visibleTabs.length - 1) % visibleTabs.length : event.key === "Home" ? 0 : event.key === "End" ? visibleTabs.length - 1 : -1;
        if (next >= 0) { event.preventDefault(); setEditStep(undefined); setTab(visibleTabs[next]!.id); event.currentTarget.querySelectorAll<HTMLButtonElement>("button")[next]?.focus(); }
      }}>{visibleTabs.map(({ id, label, icon: Icon }) => <button key={id} id={"room-tab-" + id} role="tab" type="button" aria-controls="room-tab-content" aria-selected={tab === id} tabIndex={tab === id ? 0 : -1} onClick={() => { setEditStep(undefined); setTab(id); }}><Icon size={19}/>{label}{id === "squad" && pendingRequests.length > 0 && <span className="room-request-count" aria-label={`${pendingRequests.length} pending join requests`}>{pendingRequests.length}</span>}</button>)}</div>
      {error && <p className="room-error" role="alert">{error} <button onClick={() => run(() => load())}>Refresh trip</button></p>}
      <section key={tab} id="room-tab-content" role="tabpanel" aria-labelledby={"room-tab-" + tab} className="room-tab-content" aria-busy={busy}>
        {tab === "overview" && <>
          <div className="room-overview-grid">
            <section className="room-card room-squad-summary"><div className="room-card-heading"><h2><Users size={21}/> Your squad</h2><button className="room-text-button" onClick={() => setTab("squad")}>View squad <ArrowRight size={14}/></button></div>
              <div className="room-members">{room.members.map(member => <MemberCard key={member.userId} member={member} user={user}/>)}
                {Array.from({ length: Math.max(0, room.size - room.memberCount) }, (_, i) => <button className="room-empty-slot" key={i} onClick={() => setTab("squad")} aria-label={`Open seat ${i + 1}, view squad`}><UserPlus size={21}/><span>Open seat</span>{canInvite && <ArrowRight size={15}/>}</button>)}</div>
            </section>
            <section className="room-card room-progress"><div className="room-card-heading"><h2><Route size={21}/> Trip progress</h2></div><TripProgress room={room}/></section>
          </div>
          <section className="room-action"><div><h2>{action.title}</h2><p>{room.status === "confirmed" ? "Your squad has agreed on the itinerary." : room.status === "voting" ? room.approvalCount + " of " + room.memberCount + " travellers approved the proposal." : room.replyCount + " of " + room.memberCount + " squad members have submitted their preferences."}</p>
            <div className="room-action-progress"><div className="room-meter" role="progressbar" aria-label={room.status === "voting" ? "Approvals" : "Preferences submitted"} aria-valuemin={0} aria-valuemax={100} aria-valuenow={room.status === "voting" ? Math.round(room.approvalCount * 100 / room.memberCount) : progress}><span style={{ width: (room.status === "voting" ? Math.round(room.approvalCount * 100 / room.memberCount) : progress) + "%" }}/></div><span>{room.status === "voting" ? Math.round(room.approvalCount * 100 / room.memberCount) : progress}%</span></div></div>
            <button className="room-primary" onClick={() => me.preference ? setTab(action.target) : setIntro(true)}>{action.label}<ArrowRight size={19}/></button>
          </section>
          <section className="room-activity"><h2>Recent activity</h2>{room.events.length ? <ul>{room.events.slice(-3).reverse().map((event, i) => <li key={event.at + "-" + i}><span><CheckCircle2 size={16}/></span><div title={event.summary}>{event.summary}</div><time dateTime={event.at}>{dates.format(new Date(event.at))}</time></li>)}</ul> : <p>No activity yet.</p>}</section>
        </>}
        {tab === "squad" && <div className="room-squad-grid"><section className="room-card"><div className="room-card-heading"><h2>Travellers <span>{room.memberCount}/{room.size}</span></h2></div><div className="room-full-members">{room.members.map(member => <MemberCard key={member.userId} member={member} user={user} onRemove={room.isOrganiser && !member.isOrganiser ? () => {
          setConfirmation({ title: "Remove " + member.name + "?", description: "Their seat will close, the old invitation will be revoked, and the squad may need to review its plan.", label: "Remove member", destructive: true, action: async () => { await api(path + "/members/" + encodeURIComponent(member.userId) + "/remove", {}); await load(); } });
        } : undefined}/>)}</div></section><section className="room-card room-invite-card"><h2>{room.isOrganiser ? <ShieldCheck size={22}/> : <UserPlus size={22}/>} {room.isOrganiser ? "Organiser controls" : "Invite your squad"}</h2><p>{room.memberCount} travellers · {Math.max(0, room.size - room.memberCount)} seats available.</p>
          {room.isOrganiser && <h3>Invitation link</h3>}
          {canInvite ? <>{invite && <><label>Share this invitation link<input readOnly value={invite} onFocus={e => e.target.select()}/></label><button className="room-primary" onClick={() => run(async () => { await navigator.clipboard.writeText(invite); setCopied(true); })}><Link size={18}/>{copied ? "Copied!" : "Copy link"}</button></>}
            <button className={room.inviteActive ? "room-secondary" : "room-primary"} disabled={busy} onClick={generateInvite}><Refresh size={17}/>{room.inviteActive ? "Revoke & create new link" : "Create invitation link"}</button>
            {room.inviteActive && <p>Revoking the link immediately invalidates it and generates a fresh link.</p>}
          </> : <p><Lock size={16}/> {room.memberCount >= room.size ? "Your squad is full." : "Invitations are managed by the organiser during gathering."}</p>}
          {!room.isOrganiser && <button className="room-secondary room-leave" disabled={busy} onClick={() => { if (window.confirm("Leave this trip? Your seat will close and the plan may need to change.")) void run(async () => { await api(path + "/leave", {}); onClose(); }); }}>Leave trip</button>}
        </section>
          {room.isOrganiser && room.visibility === "public" && <section className="room-card room-join-requests"><div className="room-card-heading"><h2><UserPlus size={21}/> Join requests</h2><span>{pendingRequests.length} pending</span></div>
            {pendingRequests.length ? <div className="room-request-list">{pendingRequests.map(request => <div className="room-request" key={request.userId}><Portrait {...request}/><div><strong>{request.name}</strong><small>Requested {dates.format(new Date(request.requestedAt))}</small></div><div className="room-request-actions"><button className="room-secondary" disabled={busy} onClick={() => decideRequest(request.userId, "decline")} aria-label={`Decline ${request.name}`}>Decline</button><button className="room-primary" disabled={busy || !canInvite} onClick={() => decideRequest(request.userId, "approve")} aria-label={`Accept ${request.name}`}><Check size={17}/> Accept</button></div></div>)}</div> : <p>New requests from Find Trips will appear here.</p>}
          </section>}
        </div>}
        {tab === "preferences" && (me.preference ? editStep === undefined ? <PreferenceSummary saved={me.preference} onEdit={setEditStep}/> : <TripPreferences key={editStep} room={room} saved={me.preference} busy={busy} onSave={save} editStep={editStep} onCancel={() => setEditStep(undefined)}/> : <section className="room-card room-locked"><h2>Discover your travel style</h2><p>Answer a few quick questions to help your squad plan.</p><button className="room-primary" onClick={() => setIntro(true)}>Complete my preferences <ArrowRight size={18}/></button></section>)}
        {tab === "plans" && <TripPlans room={room} me={me} busy={busy} run={run} reload={load} onPreferences={() => setTab("preferences")} onItinerary={() => setTab("itinerary")}/>}
        {tab === "itinerary" && <TripItinerary room={room} me={me} onPlans={() => setTab("plans")}/>}
      </section>
      <Dialog.Root open={!!confirmation} onOpenChange={open => { if (!open && !busy) setConfirmation(undefined); }}><Dialog.Portal><Dialog.Overlay className="veil"/><Dialog.Content className="paper modal room-confirmation">
        <Dialog.Title>{confirmation?.title}</Dialog.Title><Dialog.Description>{confirmation?.description}</Dialog.Description>
        <div className="room-button-row"><button className="room-secondary" disabled={busy} onClick={() => setConfirmation(undefined)}>Cancel</button><button className={confirmation?.destructive ? "room-delete" : "room-primary"} disabled={busy} onClick={() => { const action = confirmation?.action; setConfirmation(undefined); if (action) void run(action); }}>{confirmation?.label}</button></div>
      </Dialog.Content></Dialog.Portal></Dialog.Root>
    </>}
  </main>;
}
