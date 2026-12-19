import { useEffect, useState } from "react";
import { Send } from "lucide-react";
import { Lock, Refresh, SignOut, Squad, Calendar, Chevron, Luggage } from "./components/TripIcons";
import { motion, MotionConfig, useReducedMotion, useSpring } from "motion/react";
import type { DevUserView, MeView, RoomSummary, SignInResponse } from "../../Shared/types";
import { api, dates } from "./home";
import { TripPanel } from "./TripRoom";
import { Portrait } from "./Portrait";
import * as Progress from "@radix-ui/react-progress";
import "./index.css";
import { CreateTrip } from "./CreateTrip";
import { JoinTrip } from "./JoinTrip";
import { Profile } from "./Profile";
import { FindTrips } from "./FindTrips";

function AdventureTile({ kind, title, onClick }: {
  kind: string; title: string; onClick?: () => void;
}) {
  const reduce = useReducedMotion();
  const rotateX = useSpring(0, { stiffness: 220, damping: 23 });
  const rotateY = useSpring(0, { stiffness: 220, damping: 23 });
  return (
    <motion.button className={"tile " + kind} disabled={!onClick} onClick={onClick}
      style={{ rotateX, rotateY, transformPerspective: 900 }}
      onPointerMove={event => {
        if (reduce || !onClick || event.pointerType !== "mouse") return;
        const rect = event.currentTarget.getBoundingClientRect();
        rotateX.set(1.8 * (.5 - (event.clientY - rect.top) / rect.height));
        rotateY.set(2 * ((event.clientX - rect.left) / rect.width - .5));
      }}
      onPointerLeave={() => { rotateX.set(0); rotateY.set(0); }}
      whileHover={onClick ? { y: -2 } : undefined}
      whileTap={onClick ? { scale: .975 } : undefined}>
      <span className="scene" aria-hidden="true" />
      <span className="caption">{title}
        {!onClick && <small><Lock size={14}/> Coming soon</small>}
      </span>
    </motion.button>
  );
}

function Brand() {
  return <div className="brand"><Send fill="currentColor"/>Squad<span>Trip</span></div>;
}

function Lobby({ user, onUser }: {user: DevUserView; onUser: (user: DevUserView) => void}) {
  const [path, setPath] = useState(location.pathname);
  const roomId = /^\/rooms\/([\w-]+)\/?$/.exec(path)?.[1];
  const findTripId = /^\/find\/([\w-]+)\/?$/.exec(path)?.[1];
  const finding = path === "/find" || !!findTripId;
  const joining = path === "/join" || path.startsWith("/join/");
  const profile = path === "/profile";
  const inSetup = joining || profile || finding || path === "/create" || !!roomId;
  const [rooms, setRooms] = useState<RoomSummary[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(true);

  async function refresh() {
    setBusy(true);
    setError("");
    try {
      setRooms((await api<{rooms: RoomSummary[]}>("/rooms")).rooms);
    } catch (e) {
      setError((e as Error).message);
    } finally { setBusy(false); }
  }

  useEffect(() => {
    const sync = () => setPath(location.pathname);
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, []);

  useEffect(() => { if (!inSetup) void refresh(); }, [inSetup]);
  useEffect(() => {
    document.title = roomId ? "Trip Room | SquadTrip" : finding ? "Find Trips | SquadTrip" : profile ? "My Profile | SquadTrip" : joining ? "Join a Trip | SquadTrip" : inSetup ? "Create a Trip | SquadTrip" : "My Trips | SquadTrip";
    if (inSetup) window.scrollTo(0, 0);
  }, [joining, inSetup, profile, roomId, finding, findTripId]);

  function enter(route: string) {
    history.pushState({fromHome: true}, "", route);
    setPath(route);
  }

  function exit(roomId?: string) {
    if (!roomId && history.state?.fromHome) {
      history.back();
      return;
    }
    const route = roomId ? `/rooms/${roomId}` : "/";
    history.replaceState(null, "", route);
    setPath(route);
  }

  if (roomId) return <TripPanel key={roomId} roomId={roomId} user={user} onClose={() => exit()}/>;
  if (finding) return <FindTrips key={findTripId ?? "find"} tripId={findTripId} onBack={() => {
    if (findTripId && !history.state?.fromHome) { history.replaceState(null, "", "/find"); setPath("/find"); }
    else exit();
  }} onSelect={id => enter(`/find/${id}`)} onMemberRoom={id => enter(`/rooms/${id}`)}/>;
  if (profile) return <Profile onExit={exit} onUser={onUser}/>;
  if (joining) return <JoinTrip onExit={exit}/>;
  if (inSetup) return <CreateTrip onExit={exit}/>;

  return <div className="lobby">
    <a className="skip-link" href="#trip-actions">Skip to trip actions</a>
    <header>
      <Brand/>
      <nav aria-label="Main">
        <a href="#trips" aria-current="page">My Trips</a>
      </nav>
      <button className="profile" aria-label={`${user.name}, open profile`} title="My profile" onClick={() => enter("/profile")}>
        <Portrait {...user}/><strong>{user.name}</strong>
      </button>
      <button className="signout" onClick={() => {
        sessionStorage.removeItem("squadtrip.demo");
        location.replace("/");
      }}><SignOut size={18}/>Sign out</button>
    </header>
    <main id="trip-actions" tabIndex={-1}>
      <div className="tiles">
        <AdventureTile title="Create a Trip" kind="create" onClick={() => enter("/create")}/>
        <AdventureTile title="Join a Trip" kind="join" onClick={() => enter("/join")}/>
        <AdventureTile title="Find Trips" kind="find" onClick={() => enter("/find")}/>
      </div>
      <section id="trips" tabIndex={-1} aria-labelledby="trip-heading" aria-busy={busy}>
        <div className="section-title">
          <h1 id="trip-heading">My Trips</h1>
          <button disabled={busy} onClick={refresh}><Refresh size={21}/> {busy ? "Refreshing…" : "Refresh"}</button>
        </div>
        {error && <p role="alert">{error}</p>}
        {!busy && !error && !rooms.length && <div className="empty"><Luggage size={32}/><div><strong>No trips yet</strong>
          <p>Start a trip or join one with an invitation link.</p></div></div>}
        {rooms.map(trip => <button className="trip" key={trip.roomId} onClick={() => enter(`/rooms/${trip.roomId}`)}>
          <span className="thumb" aria-hidden="true"/>
          <span className="identity">
            <strong>{trip.name}</strong>
            <span><Calendar size={15}/>{dates.formatRange(new Date(trip.startDate), new Date(trip.endDate))}</span>
          </span>
          <span className="joined"><Squad size={18}/>{trip.memberCount}/{trip.size} joined</span>
          <span className="replies">
            {trip.replyCount} of {trip.memberCount} replied
            <Progress.Root asChild value={trip.replyCount} max={trip.memberCount || 1} aria-label="Replies">
              <span className="track"><Progress.Indicator asChild>
                <span style={{width: 100 * trip.replyCount / (trip.memberCount || 1) + "%"}}/>
              </Progress.Indicator></span>
            </Progress.Root>
          </span>
          <b data-status={trip.status}>{trip.status}</b>
          <Chevron/>
        </button>)}
      </section>
    </main>
  </div>;
}

export function App() {
  const [user, setUser] = useState<DevUserView>();
  const [accounts, setAccounts] = useState<DevUserView[]>([]);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      if (sessionStorage.getItem("squadtrip.demo")) {
        const me = await api<MeView>("/me");
        if (active) setUser(me);
      } else {
        const { users } = await api<{users: DevUserView[]}>("/dev/users");
        if (active) setAccounts(users);
      }
    }
    load().catch(e => { if (active) setError(e.message); })
      .finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, []);

  async function signIn(userId: string) {
    setBusy(true);
    setError("");
    try {
      const result = await api<SignInResponse>("/dev/sign-in", { userId });
      sessionStorage.setItem("squadtrip.demo", result.token);
      setUser(result.user);
    } catch (e) {
      setError((e as Error).message);
    } finally { setBusy(false); }
  }

  return <MotionConfig reducedMotion="user">
    {user ? <Lobby user={user} onUser={setUser}/> :
      <div className="world">
        <Brand/>
        <main className="paper signin">
          <span className="kicker">Demo sign-in</span>
          <h1>Choose your traveller</h1>
          <div className="accounts">{accounts.map(({userId, name}) =>
            <button key={userId} disabled={busy} onClick={() => signIn(userId)}>
              <Portrait userId={userId} name={name}/>{name}
            </button>)}</div>
          {busy && <p role="status">Signing in…</p>}
          {error && <p role="alert">{error}</p>}
          {!busy && !accounts.length && <button onClick={() => location.reload()}>Try again</button>}
        </main>
      </div>}
  </MotionConfig>;
}
