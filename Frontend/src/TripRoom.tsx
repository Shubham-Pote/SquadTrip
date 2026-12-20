import { useEffect, useRef, useState } from "react";
import { Bell, CheckCircle2, ClipboardList, Clock3, Compass, Flag, MapPin, MessageCircle, QrCode, Route, ShieldCheck, Trash2, UserMinus, UserPlus, Users } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import * as Dialog from "@radix-ui/react-dialog";
import confetti from "canvas-confetti";
import { ArrowLeft, ArrowRight, Calendar, Check, Close, Link, Lock, Refresh, Squad } from "./components/TripIcons";
import { Postmark, RegionAmbient } from "./components/TravelKit";
import { regionForRoom, routeCode } from "./regions";
import { TRAVEL_STYLE_LABELS, type DevUserView, type InviteResponse, type MemberView, type Preference, type RoomMeView, type RoomView } from "../../Shared/types";
import { api, countdownLabel, dates, gathering, isOngoing } from "./home";
import { useAutoRefresh } from "./useAutoRefresh";
import { Portrait } from "./Portrait";
import { PreferenceSummary, TripPreferences } from "./TripPreferences";
import { TripPlans, TripItinerary } from "./TripPlans";
import { TripPage, TripPageLinks, TripPageLoading, TripPageUnavailable } from "./TripPages";
import { TripProgress, tripStatus } from "./components/TripProgress";
import "./trip-room.css";

const eventTime = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

function accessLostError(error: unknown) {
  return error instanceof Error && "status" in error && (error.status === 404 || error.status === 403);
}

const tabs = [
  { id: "overview", label: "Overview", icon: Compass },
  { id: "squad", label: "Squad", icon: Users },
  { id: "preferences", label: "Preferences", icon: ClipboardList },
  { id: "plans", label: "Plans", icon: Route },
  { id: "itinerary", label: "Itinerary", icon: Flag },
] as const;
type Tab = (typeof tabs)[number]["id"];
function availableTabs(room?: RoomView, me?: RoomMeView) {
  const canPlan = Boolean(me?.preference && room && !gathering(room) && room.status !== "collecting" && room.replyCount === room.memberCount);
  const canItinerary = room?.status === "confirmed" && Boolean(room.agreement);
  return tabs.filter(item => item.id === "plans" ? canPlan : item.id === "itinerary" ? canItinerary : true);
}

function overviewAction(room: RoomView, me: RoomMeView): { title: string; label: string; target: Tab | "travel" } {
  if (room.isOrganiser && gathering(room)) {
    if (room.joinRequests?.length) return { title: "New travellers want to join", label: "Review applications", target: "squad" };
    if (!room.inviteActive && room.memberCount === 1) return { title: "Bring your friends along", label: "Invite friends", target: "squad" };
  }
  if (!me.preference) return { title: "What works for you?", label: "Add my preferences", target: "preferences" };
  if (gathering(room)) return { title: "Gathering your squad", label: room.isOrganiser ? "Manage squad" : "View squad", target: "squad" };
  switch (room.status) {
    case "confirmed":
      if (room.agreement && isOngoing(room.agreement.startDate, room.agreement.endDate))
        return { title: "Your trip is underway", label: "Open Travel Mode", target: "travel" };
      return { title: "Your adventure is confirmed!", label: "View itinerary", target: "itinerary" };
    case "voting": return { title: "Your squad has a plan", label: room.myVote ? "View vote" : "Review and vote", target: "plans" };
    case "review": return { title: "Your plans need another look", label: "Explore revised plans", target: "plans" };
    case "ready": return { title: "Everyone is ready to plan", label: "Explore trip plans", target: "plans" };
    case "collecting": return { title: "Waiting for the squad", label: "View squad", target: "squad" };
  }
}

function MemberCard({ member, user, onRemove }: { member: MemberView; user: DevUserView; onRemove?: () => void }) {
  return <div className="room-member">
    <Portrait {...member}/><div className="member-copy"><strong>{member.name}{member.userId === user.userId && <span> (you)</span>}</strong>
      {(member.isOrganiser || member.persona) && <small>{member.isOrganiser && "Organiser"}{member.isOrganiser && member.persona && " · "}{member.persona && <span className="member-persona">{member.persona}</span>}</small>}
    </div>
    <span className="member-status" data-ready={member.replied}>{member.replied ? <><Check size={14}/> Ready</> : <><Clock3 size={14}/> Pending</>}</span>
    {onRemove && <button className="room-remove" aria-label={"Remove " + member.name} onClick={onRemove}><UserMinus size={17}/> Remove</button>}
  </div>;
}


export function TripPanel({ roomId, onClose, onHome, onExplore, user, created, section, page, openPage, closePage }: {
  roomId: string; onClose: () => void; onHome: () => void; onExplore: () => void;
  user: DevUserView; created: boolean; section?: string;
  page?: string; openPage: (page: string) => void; closePage: () => void;
}) {
  const [room, setRoom] = useState<RoomView>();
  const [me, setMe] = useState<RoomMeView>();
  const [tab, setTab] = useState<Tab>(() => created ? "squad" : tabs.find(item => item.id === section)?.id ?? "overview");
  const [intro, setIntro] = useState(false);
  const [editStep, setEditStep] = useState<number>();
  const [toolFlow, setToolFlow] = useState<{ page: string; step?: number }>();
  const [notice, setNotice] = useState("");
  const [accessLost, setAccessLost] = useState(false);
  const [issued, setIssued] = useState<InviteResponse>();
  const [qr, setQr] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmation, setConfirmation] = useState<{ title: string; description: string; label: string; destructive?: boolean; action: () => Promise<void> }>();
  const roomReturn = useRef<{ tab: Tab; y: number } | undefined>(undefined);
  const pendingReturnTab = useRef<Tab | undefined>(undefined);
  const previousPage = useRef(page);
  const inviteCard = useRef<HTMLElement>(null);
  const path = "/rooms/" + encodeURIComponent(roomId);

  function loseAccess() {
    setRoom(undefined);
    setMe(undefined);
    setAccessLost(true);
    setToolFlow(undefined);
    setIntro(false);
    setEditStep(undefined);
    setConfirmation(undefined);
    setIssued(undefined);
    setQr(false);
    setCopied(false);
  }

  async function load(current = () => true) {
    try {
      let [shared, personal] = await Promise.all([api<RoomView>(path), api<RoomMeView>(path + "/me")]);
      if (shared.revision !== personal.revision) [shared, personal] = await Promise.all([api<RoomView>(path), api<RoomMeView>(path + "/me")]);
      if (shared.revision !== personal.revision) throw new Error("The room is changing. Please refresh.");
      if (!current()) return;
      setRoom(shared);
      setMe(personal);
      setAccessLost(false);
      setTab(current => availableTabs(shared, personal).some(item => item.id === current) ? current : "overview");
    } catch (error) {
      if (accessLostError(error) && current()) loseAccess();
      throw error;
    }
  }

  async function run(task: () => Promise<unknown>) {
    setBusy(true);
    setError("");
    try { await task(); }
    catch (e) {
      if (accessLostError(e)) { loseAccess(); setError(""); }
      else setError((e as Error).message);
    }
    finally { setBusy(false); }
  }

  useEffect(() => {
    if (created || section) history.replaceState({ fromHome: history.state?.fromHome }, "");
    void run(() => load());
  }, [roomId]);
  const editing = intro || editStep !== undefined || !!toolFlow;
  const warning = useAutoRefresh(!!room && !busy && !editing && !confirmation, async current => {
    try { await load(current); }
    catch (e) {
      if (accessLostError(e) && current()) loseAccess();
      throw e;
    }
  });
  useEffect(() => { window.scrollTo(0, 0); }, [tab, intro, editStep]);
  useEffect(() => {
    const previous = previousPage.current;
    previousPage.current = page;
    if (page && !previous) {
      window.scrollTo(0, 0);
      setToolFlow(undefined);
    } else if (!page && previous) {
      setToolFlow(undefined);
      if (pendingReturnTab.current) {
        const target = pendingReturnTab.current;
        pendingReturnTab.current = undefined;
        roomReturn.current = undefined;
        setTab(target);
        window.scrollTo(0, 0);
      } else if (roomReturn.current) {
        const { tab: savedTab, y } = roomReturn.current;
        roomReturn.current = undefined;
        setTab(savedTab);
        requestAnimationFrame(() => window.scrollTo(0, y));
      } else {
        window.scrollTo(0, 0);
      }
    }
    if (toolFlow && page && toolFlow.page !== page) setToolFlow(undefined);
  }, [page]);
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(""), 6000);
    return () => clearTimeout(timer);
  }, [notice]);

  function openToolPage(tool: string) {
    setNotice("");
    roomReturn.current = { tab, y: window.scrollY };
    pendingReturnTab.current = undefined;
    openPage(tool);
  }

  function openRoomSection(section: Tab) {
    pendingReturnTab.current = section;
    closePage();
  }

  function editPreferencesFromTool(sourcePage: string, step?: number) {
    setNotice("");
    setError("");
    setToolFlow({ page: sourcePage, step });
    window.scrollTo(0, 0);
  }

  function cancelToolFlow() {
    setToolFlow(undefined);
    setError("");
    window.scrollTo(0, 0);
  }

  async function save(preference: Preference) {
    if (!room || !me) return;
    const fromTool = !!toolFlow && toolFlow.page === page;
    const answers = { ...preference, originPlaceId: preference.originPlaceId ?? null };
    await run(async () => {
      try {
        await api(path + "/me", { ...answers, expectedRevision: room.revision }, "PUT");
      } catch (e) {
        if (!(e instanceof Error && "code" in e && e.code === "stale_revision")) throw e;
        const fresh = await api<RoomMeView>(path + "/me");
        if (JSON.stringify(me.preference) !== JSON.stringify(fresh.preference) ||
            me.agreement?.agreementId !== fresh.agreement?.agreementId || me.proposal?.proposalId !== fresh.proposal?.proposalId) {
          throw new Error("Your answers or the proposed plan changed elsewhere. Close this form and refresh before editing again.");
        }
        await api(path + "/me", { ...answers, expectedRevision: fresh.revision }, "PUT");
      }
      await load();
      setIntro(false);
      setEditStep(undefined);
      if (fromTool) {
        setToolFlow(undefined);
        setNotice("Preferences saved. Your trip pages are up to date.");
        window.scrollTo(0, 0);
      } else {
        setTab(intro ? "overview" : "preferences");
      }
    });
  }

  const canInvite = !!room?.isOrganiser && gathering(room);
  const invite = issued && room?.inviteActive && room.inviteExpiresAt === issued.expiresAt
    ? `${location.origin}/join/${roomId}#invite=${issued.secret}` : "";
  const pendingRequests = room?.joinRequests ?? [];
  async function decideRequest(userId: string, decision: "approve" | "decline") {
    await run(async () => {
      await api(path + "/join-requests/" + encodeURIComponent(userId), { decision });
      await load();
    });
  }
  function openInviteTools() {
    setTab("squad");
    requestAnimationFrame(() => {
      inviteCard.current?.focus({ preventScroll: true });
      inviteCard.current?.scrollIntoView({ block: "center" });
    });
  }

  async function generateInvite() {
    setIssued(await api<InviteResponse>(path + "/invites", {}));
    setCopied(false);
    setQr(false);
    await load();
  }
  const waiting = room && gathering(room);
  const progress = !room ? 0 : room.status === "confirmed" ? 100 : Math.round(100 * (waiting ? room.memberCount / room.size :
    (room.status === "voting" ? room.approvalCount : room.replyCount) / room.memberCount));
  const action = room && me && overviewAction(room, me);
  const reminder = room?.isOrganiser && (room.status === "voting" || room.members.some(member => !member.isOrganiser && !member.replied))
    ? `Please ${room.status === "voting" ? "review our plan and vote" : "add your travel preferences"} for ${room.name}.\n${location.origin}${path}` : "";
  const place = room?.agreement?.destinationName || room?.proposal?.destinationName || room?.destination || "Destination to be decided";
  const visibleTabs = availableTabs(room, me);
  const travel = room?.agreement ?? room;
  const region = regionForRoom(roomId, place, room?.terrain);
  const previousStatus = useRef<RoomView["status"] | undefined>(undefined);

  useEffect(() => {
    const status = room?.status;
    if (status === "confirmed" && previousStatus.current && previousStatus.current !== "confirmed") {
      const colors = ["#ffb38e", "#f4e8d6", "#d2b4ef", "#a5d8bc"];
      try {
        const mark = confetti.shapeFromText({ text: "✦", scalar: 2.2 });
        confetti({ particleCount: 44, spread: 72, startVelocity: 32, origin: { y: 0.3 }, scalar: 1.15, shapes: [mark, "circle"], colors, disableForReducedMotion: true });
      } catch {
        confetti({ particleCount: 38, spread: 70, origin: { y: 0.3 }, colors, disableForReducedMotion: true });
      }
    }
    previousStatus.current = status;
  }, [room?.status]);

  function deleteTrip() {
    if (!room?.isOrganiser) return;
    setConfirmation({
      title: `Delete ${room.name}?`,
      description: "This permanently removes the trip, its plans and member preferences for everyone.",
      label: "Delete trip",
      destructive: true,
      action: async () => {
        await api(path, { expectedRevision: room.revision }, "DELETE");
        onHome();
      },
    });
  }

  if (accessLost) return <TripPageUnavailable onHome={onHome} onExplore={onExplore}/>;

  if (toolFlow && page && toolFlow.page === page && room && me) return <main className="trip-room room-quiz-screen" data-region={region.id}>
    <header className="room-header"><button className="room-back" onClick={cancelToolFlow}><ArrowLeft size={18}/> Back</button><span>{room.name}</span></header>
    <div className="quiz-screen-inner">
      {error && <p role="alert" className="room-error">{error}</p>}
      <TripPreferences key={`${toolFlow.page}-${toolFlow.step ?? "new"}`} room={room} saved={me.preference} busy={busy}
        editStep={toolFlow.step} onSave={save} onCancel={cancelToolFlow} cancelLabel="Cancel"/>
    </div>
  </main>;

  if (page) {
    if (!room || !me) return <TripPageLoading page={page} error={error} busy={busy} onRetry={() => run(() => load())} onBack={onClose}/>;
    return <TripPage page={page} room={room} me={me} userId={user.userId}
      onBack={closePage} onEditPreferences={editPreferencesFromTool} onSection={openRoomSection}
      warning={warning} error={error} notice={notice} busy={busy} onRetry={() => run(() => load())}/>;
  }

  if (intro && room && me) return <main className="trip-room room-quiz-screen" data-region={region.id}>
    <header className="room-header"><button className="room-back" onClick={() => { setIntro(false); setTab("overview"); }}><ArrowLeft size={18}/> Back</button><span>{room.name}</span></header>
    <div className="quiz-screen-inner">
      {error && <p role="alert" className="room-error">{error}</p>}
      <TripPreferences room={room} saved={me.preference} busy={busy} onSave={save} onCancel={() => { setIntro(false); setTab("overview"); }}/>
    </div>
  </main>;

  return <main className="trip-room" data-region={region.id}>
    <RegionAmbient/>
    <header className="room-header"><button className="room-back" onClick={onClose}><ArrowLeft size={18}/> Back</button><span>{room?.visibility === "public" ? "PUBLIC TRIP" : "TRIP ROOM"} · {region.stampWord}</span></header>
    {!room || !me || !travel || !action ? <div className="room-loading" aria-live="polite">{error ? <><p role="alert">{error}</p><button className="room-primary" onClick={() => run(() => load())}>Retry</button></> : "Opening your trip…"}</div> : <>
      <section className="room-hero" aria-label="Trip overview">
        <Postmark region={region.id} label={place} detail={routeCode(place)} className="hero-postmark"/>
        <div className="room-hero-copy"><span className="room-destination"><MapPin size={17}/>{place} <i aria-hidden="true">·</i> <b>{routeCode(place)}</b></span><span className="hero-chapter">{region.chapter}</span><h1>{room.name}</h1>
          {room.description && <p className="trip-description">{room.description}</p>}
          <div className="room-meta"><span><Calendar size={18}/>{dates.formatRange(new Date(travel.startDate), new Date(travel.endDate))}</span><span><Clock3 size={18}/>{countdownLabel(travel.startDate, travel.endDate)}</span><span><Squad size={19}/>{room.memberCount} of {room.size} travellers</span><span className="room-state" data-status={room.status}>{tripStatus(room)}</span></div>
        </div>
        <div className="room-hero-actions">
          {canInvite && <button className="room-secondary" disabled={busy || editing} onClick={openInviteTools}><UserPlus size={18}/> Invite</button>}
          {room.isOrganiser && <button className="room-delete" disabled={busy || editing} onClick={deleteTrip}><Trash2 size={17}/> Delete trip</button>}
          <button className="room-icon-button" aria-label="Refresh trip" title="Refresh trip" disabled={busy || editing} onClick={() => run(() => load())}><Refresh size={21}/></button>
        </div>
      </section>
      <div className="room-tabs" role="tablist" aria-label="Trip sections" onKeyDown={event => {
        const current = visibleTabs.findIndex(item => item.id === tab);
        const next = event.key === "ArrowRight" ? (current + 1) % visibleTabs.length : event.key === "ArrowLeft" ? (current + visibleTabs.length - 1) % visibleTabs.length : event.key === "Home" ? 0 : event.key === "End" ? visibleTabs.length - 1 : -1;
        if (next >= 0) { event.preventDefault(); setEditStep(undefined); setTab(visibleTabs[next]!.id); event.currentTarget.querySelectorAll<HTMLButtonElement>("button")[next]?.focus(); }
      }}>{visibleTabs.map(({ id, label, icon: Icon }, index) => <button key={id} id={"room-tab-" + id} role="tab" type="button" aria-controls="room-tab-content" aria-selected={tab === id} tabIndex={tab === id ? 0 : -1} onClick={() => { setEditStep(undefined); setTab(id); }}><span className="tab-no" aria-hidden="true">0{index + 1}</span><Icon size={19}/>{label}{id === "squad" && pendingRequests.length > 0 && <span className="room-request-count" aria-label={`${pendingRequests.length} pending ${pendingRequests.length === 1 ? "application" : "applications"}`}>{pendingRequests.length}</span>}</button>)}</div>
      {warning && <p role="status">{warning}</p>}
      {error && <p className="room-error" role="alert">{error} {!editing && <button onClick={() => run(() => load())}>Refresh trip</button>}</p>}
      <section key={tab} id="room-tab-content" role="tabpanel" aria-labelledby={"room-tab-" + tab} className="room-tab-content" aria-busy={busy}>
        {tab === "overview" && <>
          <section className="room-action next-action"><div><h2>{action.title}</h2><p>{waiting ? `${room.memberCount} of ${room.size} joined · ${room.replyCount} preferences received` : room.status === "confirmed" && room.agreement ? `${countdownLabel(room.agreement.startDate, room.agreement.endDate)} · Your squad agreed on this plan.` : room.status === "voting" ? `${room.approvalCount} of ${room.memberCount} travellers approved the proposal.` : `${room.replyCount} of ${room.memberCount} travellers have submitted preferences.`}</p>
            <div className="room-action-progress"><div className="room-meter" role="progressbar" aria-label={waiting ? "Seats filled" : room.status === "confirmed" ? "Trip confirmed" : room.status === "voting" ? "Approvals" : "Preferences submitted"} aria-valuenow={progress}><span style={{ width: `${progress}%` }}/></div><span>{progress}%</span></div></div>
            <button className="room-primary" onClick={() => {
              const target = action.target;
              if (target === "travel") openToolPage("travel");
              else if (target === "preferences") setIntro(true);
              else setTab(target);
            }}>{action.label}<ArrowRight size={19}/></button>
          </section>
          <TripPageLinks onOpen={openToolPage} confirmed={!!room.agreement}/>
          <aside className="region-brief" data-region={region.id}>
            <span className="eyebrow">{region.chapter} · field notes</span>
            <p>{region.fieldNote}</p>
            <ul aria-label="Terrain packing hints">{region.packing.map(item => <li key={item}>{item}</li>)}</ul>
          </aside>
          <div className="room-overview-grid">
            <section className="room-card room-squad-summary"><div className="room-card-heading"><h2><Users size={21}/> Your squad</h2><button className="room-text-button" onClick={() => setTab("squad")}>View squad <ArrowRight size={14}/></button></div>
              <div className="room-members">{room.members.map(member => <MemberCard key={member.userId} member={member} user={user}/>)}
                {waiting && <button className="room-empty-slot" onClick={() => setTab("squad")}><UserPlus size={21}/><span>{room.size - room.memberCount} open {room.size - room.memberCount === 1 ? "seat" : "seats"}{canInvite && " · Invite friends"}</span><ArrowRight size={15}/></button>}</div>
            </section>
            <section className="room-card room-progress"><div className="room-card-heading"><h2><Route size={21}/> Trip progress</h2></div><TripProgress room={room}/></section>
          </div>
          <section className="room-activity"><h2>Recent activity</h2>{room.events.length ? <ul>{room.events.slice(-3).reverse().map((event, i) => <li key={event.at + "-" + i}><span><CheckCircle2 size={16}/></span><div title={event.summary}>{event.summary}</div><time dateTime={event.at}>{eventTime.format(new Date(event.at))}</time></li>)}</ul> : <p>No activity yet.</p>}</section>
        </>}
        {tab === "squad" && <div className="room-squad-grid"><section className="room-card"><div className="room-card-heading"><h2>Travellers <span>{room.memberCount}/{room.size}</span></h2></div><div className="room-full-members">{room.members.map(member => <MemberCard key={member.userId} member={member} user={user} onRemove={room.isOrganiser && !member.isOrganiser ? () => {
          setConfirmation({ title: "Remove " + member.name + "?", description: "Their seat will close, the old invitation will be revoked, and the squad may need to review its plan.", label: "Remove member", destructive: true, action: async () => { await api(path + "/members/" + encodeURIComponent(member.userId) + "/remove", {}); await load(); } });
        } : undefined}/>)}</div>
          {!!room.inviteReplies?.length && <section className="room-settings"><h3>Invitation replies</h3>
            {room.inviteReplies.map(reply => <p key={reply.userId}>{reply.name} · {reply.response === "maybe" ? "Maybe" : "Can't make it"}</p>)}
            <small>Visible only to you. No seats reserved.</small>
          </section>}
        </section>
        <section className="room-card room-invite-card" ref={inviteCard} tabIndex={-1} aria-label={canInvite ? "Invite your squad" : "Squad details"}>
          <h2><ShieldCheck size={22}/>{canInvite ? "Invite your squad" : "Squad details"}</h2>
          {canInvite ? <>
            <p>Anyone with the link can join directly. Only send it to people you trust.</p>
            {invite && <>
              <label>Invitation link<input readOnly value={invite} onFocus={e => e.target.select()}/></label>
              <div className="room-button-row">
                <button className="room-primary" onClick={() => run(async () => { await navigator.clipboard.writeText(invite); setCopied(true); })}><Link size={18}/>{copied ? "Copied!" : "Copy link"}</button>
                <a className="room-secondary" href={`https://wa.me/?text=${encodeURIComponent(`Join me on ${room.name}!\n${invite}`)}`} target="_blank" rel="noopener noreferrer"><MessageCircle size={17}/>WhatsApp</a>
                <button className="room-secondary" aria-expanded={qr} onClick={() => setQr(!qr)}><QrCode size={17}/>{qr ? "Hide QR" : "Show QR"}</button>
              </div>
              {qr && <QRCodeSVG value={invite} marginSize={4} size={184} title="Scan to join the trip"/>}
              <p>{location.hostname === "localhost" || location.hostname === "127.0.0.1" ? "Local preview: this link only works on this computer." : "Keep this link private."}</p>
            </>}
            {room.inviteActive ? <>
              <p>Link expires {room.inviteExpiresAt && eventTime.format(new Date(room.inviteExpiresAt))}.</p>
              <button className="room-text-button" disabled={busy} onClick={() => setConfirmation({
                title: "Replace invitation?", description: "The old link and QR code will stop working immediately.", label: "Replace link", action: generateInvite,
              })}><Refresh size={15}/> Replace invitation link</button>
            </> : <button className="room-primary" disabled={busy} onClick={() => run(generateInvite)}><Link size={17}/> Create invitation link</button>}
            {room.memberCount >= 2 && <button className="room-secondary" disabled={busy} onClick={() => setConfirmation({
              title: `Confirm ${room.memberCount} travellers?`,
              description: `This permanently closes all remaining seats and invitation links.${pendingRequests.length ? ` ${pendingRequests.length} pending application(s) will be declined.` : ""}`,
              label: "Confirm squad", action: async () => {
                await api(path + "/close-seats", { expectedRevision: room.revision });
                await load();
                setTab("overview");
              },
            })}><Check size={17}/> Confirm squad of {room.memberCount}</button>}
          </> : <p><Lock size={16}/> {room.memberCount >= room.size ? "Your squad is full." : "Invitations are managed by the organiser during gathering."}</p>}
          {!me.preference && <button className="room-text-button" onClick={() => setIntro(true)}>Add my preferences <ArrowRight size={17}/></button>}
          {reminder && <a className="room-secondary" href={`https://wa.me/?text=${encodeURIComponent(reminder)}`} target="_blank" rel="noopener noreferrer"><Bell size={16}/>Remind via WhatsApp</a>}
          <button className="room-text-button" onClick={() => setTab("overview")}>Go to overview <ArrowRight size={17}/></button>
          {!room.isOrganiser && <button className="room-secondary room-leave" disabled={busy} onClick={() => setConfirmation({ title: "Leave this trip?", description: "Your seat will close, the old invitation will be revoked, and the squad may need to review its plan.", label: "Leave trip", destructive: true, action: async () => { await api(path + "/leave", {}); onClose(); } })}>Leave trip</button>}
        </section>
          {room.isOrganiser && room.visibility === "public" && <section className="room-card room-join-requests"><div className="room-card-heading"><h2><UserPlus size={21}/> Join applications</h2><span>{pendingRequests.length} pending</span></div>
            <a className="room-text-button" href={`/find/${encodeURIComponent(roomId)}`}>View public listing <ArrowRight size={17}/></a>
            {pendingRequests.length ? <div className="room-request-list">{pendingRequests.map(request => <div className="room-request" key={request.userId}><Portrait {...request}/><div><strong>{request.name}</strong><small>Applied {dates.format(new Date(request.requestedAt))}</small>
              {request.application && <div className="room-request-application"><p>“{request.application.message}”</p>{(request.application.travelStyle || request.application.origin) && <span>{[request.application.travelStyle && TRAVEL_STYLE_LABELS[request.application.travelStyle], request.application.origin && `Leaving from ${request.application.origin}`].filter(Boolean).join(" · ")}</span>}</div>}
            </div><div className="room-request-actions"><button className="room-secondary" disabled={busy} onClick={() => decideRequest(request.userId, "decline")} aria-label={`Decline ${request.name}`}>Decline</button><button className="room-primary" disabled={busy || !canInvite} onClick={() => decideRequest(request.userId, "approve")} aria-label={`Accept ${request.name}`}><Check size={17}/> Accept</button></div></div>)}</div> : <p>Applications from Find Trips will appear here for you to review.</p>}
          </section>}
        </div>}
        {tab === "preferences" && (me.preference ? editStep === undefined ? <PreferenceSummary saved={me.preference} onEdit={setEditStep}/> : <TripPreferences key={editStep} room={room} saved={me.preference} busy={busy} onSave={save} editStep={editStep} onCancel={() => setEditStep(undefined)}/> : <section className="room-card room-locked"><h2>Discover your travel style</h2><p>Answer a few quick questions to help your squad plan.</p><button className="room-primary" onClick={() => setIntro(true)}>Complete my preferences <ArrowRight size={18}/></button></section>)}
        {tab === "plans" && <TripPlans room={room} me={me} busy={busy} run={run} reload={load} onPreferences={() => setTab("preferences")} onItinerary={() => setTab("itinerary")}/>}
        {tab === "itinerary" && <>
          <button className="room-secondary travel-shortcut" onClick={() => openToolPage("travel")}><Compass size={18}/> Open Travel Mode <ArrowRight size={16}/></button>
          <TripItinerary room={room} me={me} userId={user.userId} onPlans={() => setTab("plans")}/>
        </>}
      </section>
      <Dialog.Root open={!!confirmation} onOpenChange={open => { if (!open && !busy) setConfirmation(undefined); }}><Dialog.Portal><Dialog.Overlay className="veil"/><Dialog.Content className="paper modal room-confirmation">
        <Dialog.Title>{confirmation?.title}</Dialog.Title><Dialog.Description>{confirmation?.description}</Dialog.Description>
        <div className="room-button-row"><button className="room-secondary" disabled={busy} onClick={() => setConfirmation(undefined)}>Cancel</button><button className={confirmation?.destructive ? "room-delete" : "room-primary"} disabled={busy} onClick={() => { const action = confirmation?.action; setConfirmation(undefined); if (action) void run(action); }}>{confirmation?.label}</button></div>
      </Dialog.Content></Dialog.Portal></Dialog.Root>
    </>}
  </main>;
}
