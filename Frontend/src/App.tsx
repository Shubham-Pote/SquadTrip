import { useEffect, useState, type FormEvent } from "react";
import { Bell, Compass, House, Luggage, Plus, Send, UserRound } from "lucide-react";
import { ArrowLeft, SignOut } from "./components/TripIcons";
import { MotionConfig } from "motion/react";
import { TRAVELLER_PORTRAITS, type DevUserView, type MeView, type RoomSummary, type SignInResponse } from "../../Shared/types";
import { api, indiaDay, nextAction } from "./home";
import { cognitoEnabled, completeCognitoSignIn, getToken, setToken, signOut, startCognitoSignIn } from "./auth";
import { Dashboard } from "./Dashboard";
import { useAutoRefresh } from "./useAutoRefresh";
import { TripPanel } from "./TripRoom";
import { Portrait } from "./Portrait";
import "./index.css";
import { CreateTrip } from "./CreateTrip";
import { JoinTrip } from "./JoinTrip";
import { Profile } from "./Profile";
import { FindTrips } from "./FindTrips";
import "./design/kit.css";
import "./design/pages.css";

const navigation = [
  { path: "/", label: "Home", icon: House, platform: "01" },
  { path: "/find", label: "Explore", icon: Compass, platform: "02" },
  { path: "/create", label: "Create", icon: Plus, platform: "03" },
  { path: "/trips", label: "My Trips", icon: Luggage, platform: "04" },
  { path: "/profile", label: "Profile", icon: UserRound, platform: "05" },
];

const roomTools = ["availability", "budget", "wishlist", "travel"] as const;
const pageTitles: Record<string, string> = {
  availability: "Availability",
  budget: "My budget",
  wishlist: "Wishlist",
  travel: "Travel Mode",
};

function UnknownPage({ roomId, onHome, onExplore, onRoom }: {
  roomId?: string; onHome: () => void; onExplore: () => void; onRoom: (roomId: string) => void;
}) {
  return <main className="recovery">
    <section className="room-card room-unavailable recovery-ticket">
      <span className="kicker">Wrong platform</span>
      <span className="unavailable-badge"><Compass size={30}/></span>
      <h1>We couldn’t find that page</h1>
      <p>{roomId ? "That link doesn’t match a page in SquadTrip. You can open the trip room instead." : "The address may be mistyped, or the page may have moved."}</p>
      <div className="room-button-row">
        {roomId && <button className="room-primary" onClick={() => onRoom(roomId)}><ArrowLeft size={17}/> Open trip room</button>}
        <button className={roomId ? "room-secondary" : "room-primary"} onClick={onHome}>Go to Home</button>
        <button className="room-secondary" onClick={onExplore}>Explore trips</button>
      </div>
    </section>
  </main>;
}

function Brand() {
  return <div className="brand"><Send fill="currentColor"/>Squad<span>Trip</span></div>;
}

function Lobby({ user, onUser }: {user: DevUserView; onUser: (user: DevUserView) => void}) {
  const [path, setPath] = useState(location.pathname);
  const routePath = path.length > 1 ? path.replace(/\/+$/, "") : path;
  const roomRoute = /^\/rooms\/([\w-]+)(?:\/([\w-]+))?$/.exec(routePath);
  const validRoom = !!roomRoute && (!roomRoute[2] || (roomTools as readonly string[]).includes(roomRoute[2]));
  const roomId = validRoom ? roomRoute![1] : undefined;
  const tripPage = validRoom ? roomRoute![2] : undefined;
  const invalidRoomId = roomRoute && !validRoom ? roomRoute[1] : undefined;
  const findTripId = /^\/find\/([\w-]+)$/.exec(routePath)?.[1];
  const finding = routePath === "/find" || !!findTripId;
  const joining = routePath === "/join" || routePath.startsWith("/join/");
  const profile = routePath === "/profile";
  const create = routePath === "/create";
  const mainPage = routePath === "/" || routePath === "/trips" || routePath === "/notifications";
  const dashboard = mainPage && !roomId;
  const unknownPath = !joining && !profile && !finding && !create && !roomId && !dashboard;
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

  useEffect(() => { if (dashboard || finding || profile) void refresh(); }, [dashboard, finding, profile]);
  const warning = useAutoRefresh((dashboard || profile || finding) && !busy && !error, async current => {
    const result = await api<{ rooms: RoomSummary[] }>("/rooms");
    if (current()) setRooms(result.rooms);
  });
  useEffect(() => {
    const roomTitle = tripPage ? pageTitles[tripPage] ?? "Trip room" : "Trip room";
    const title = unknownPath ? "Page not found" : roomId ? roomTitle : finding ? findTripId ? "Trip details" : "Explore"
      : profile ? "My Profile" : joining ? "Join a Trip" : create ? "Create a Trip"
      : routePath === "/trips" ? "My Trips" : routePath === "/notifications" ? "Notifications" : "Home";
    document.title = `${title} | SquadTrip`;
  }, [routePath, unknownPath, roomId, tripPage, findTripId, finding, profile, joining, create]);

  function enter(route: string, section?: string) {
    if (route === path) return;
    history.pushState({fromHome: true, section}, "", route);
    setPath(route);
    window.scrollTo(0, 0);
  }

  function exit(roomId?: string) {
    if (!roomId && history.state?.fromHome) {
      history.back();
      return;
    }
    const route = roomId ? `/rooms/${roomId}` : "/";
    history.replaceState({fromHome: !!roomId && history.state?.fromHome, created: routePath === "/create"}, "", route);
    setPath(route);
    window.scrollTo(0, 0);
  }

  function recover(route: string) {
    history.replaceState(null, "", route);
    setPath(route);
    window.scrollTo(0, 0);
  }

  function openPage(tool: string) {
    if (!roomId) return;
    const route = `/rooms/${encodeURIComponent(roomId)}/${tool}`;
    history.pushState({fromRoom: true, fromHome: history.state?.fromHome === true}, "", route);
    setPath(route);
    window.scrollTo(0, 0);
  }

  function closePage() {
    if (!roomId) return;
    if (history.state?.fromRoom) history.back();
    else exit(roomId);
  }

  if (roomId) return <TripPanel key={roomId} roomId={roomId} user={user} onClose={() => exit()}
    onHome={() => recover("/")} onExplore={() => recover("/find")}
    page={tripPage} openPage={openPage} closePage={closePage}
    created={history.state?.created === true} section={history.state?.section}/>;
  if (joining) return <JoinTrip onExit={exit}/>;
  if (create) return <CreateTrip onExit={exit} initialDestination={history.state?.section}/>;

  const today = indiaDay.format(new Date());
  const upcoming = rooms.filter(trip => (trip.confirmedTrip ?? trip).endDate >= today)
    .sort((a, b) => (a.confirmedTrip ?? a).startDate.localeCompare((b.confirmedTrip ?? b).startDate));
  const actions = upcoming.flatMap(trip => {
    const action = nextAction(trip);
    return action ? [{ ...action, trip }] : [];
  });
  return <div className="app-shell">
    <a className="skip-link" href="#page">Skip to content</a>
    <header className="main-bar">
      <button className="brand-home" onClick={() => enter("/")} aria-label="SquadTrip home"><Brand/></button>
      <nav aria-label="Main">
        {navigation.map(({path: route, label, icon: Icon, platform}) =>
          <button key={route} data-route={route} data-platform={platform} aria-current={(route === "/find" ? finding : routePath === route) ? "page" : undefined}
            onClick={() => enter(route)}><Icon size={20}/><span className="nav-no" aria-hidden="true">{platform}</span>{label}</button>)}
      </nav>
      <button className="inbox" aria-label={`Notifications, ${actions.length} pending`} onClick={() => enter("/notifications")}>
        <Bell size={21}/>{actions.length > 0 && <span>{actions.length}</span>}
      </button>
      <button className="profile" aria-label={`${user.name}, open profile`} title="My profile" onClick={() => enter("/profile")}>
        <Portrait {...user}/><strong>{user.name}</strong>
      </button>
      <button className="signout" onClick={() => signOut()} aria-label="Sign out"><SignOut size={18}/><span>Sign out</span></button>
    </header>
    <div id="page" tabIndex={-1}>
      {unknownPath ? <UnknownPage roomId={invalidRoomId} onHome={() => recover("/")} onExplore={() => recover("/find")}
        onRoom={id => recover(`/rooms/${encodeURIComponent(id)}`)}/> :
        finding ? <FindTrips key={findTripId ?? "find"} tripId={findTripId} onBack={() => {
          if (findTripId && !history.state?.fromHome) recover("/find");
          else exit();
        }} onSelect={id => enter(`/find/${id}`)} onMemberRoom={id => enter(`/rooms/${id}`)}/> :
        profile ? <Profile onExit={exit} onUser={onUser}/> :
        <Dashboard user={user} path={routePath} enter={enter} upcoming={upcoming} actions={actions}
          past={rooms.filter(trip => (trip.confirmedTrip ?? trip).endDate < today)}
          busy={busy} refresh={refresh} error={error || warning}/>}
    </div>
  </div>;
}

function SignInScreen({ accounts, onSignedIn }: { accounts: DevUserView[]; onSignedIn: (user: DevUserView) => void }) {
  const [mode, setMode] = useState<"sign-in" | "register">("sign-in");
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  function finish(result: SignInResponse) {
    setToken(result.token);
    onSignedIn(result.user);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const result = mode === "register"
        ? await api<SignInResponse>("/auth/register", { name: name.trim(), username: username.trim(), password })
        : await api<SignInResponse>("/auth/sign-in", { username: username.trim(), password });
      finish(result);
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }

  async function demo(userId: string) {
    if (busy) return;
    setBusy(true);
    setError("");
    try { finish(await api<SignInResponse>("/dev/sign-in", { userId })); }
    catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }

  function switchMode() {
    setMode(mode === "register" ? "sign-in" : "register");
    setPassword("");
    setError("");
  }

  return <div className="world">
    <Brand/>
    <main className="paper signin passport-desk">
      <span className="signin-stamp" aria-hidden="true">ADMIT<br/>ONE</span>
      <span className="kicker">{mode === "register" ? "Passport control · new traveller" : "Passport control · welcome back"}</span>
      <h1>{mode === "register" ? "Create your account" : "Sign in to plan"}</h1>
      <form className="signin-form" onSubmit={submit}>
        {mode === "register" && <label>Your name
          <input name="name" value={name} onChange={e => setName(e.target.value)} autoComplete="name" required maxLength={60} placeholder="e.g. Priya Nair"/>
        </label>}
        <label>Username
          <input name="username" value={username} onChange={e => setUsername(e.target.value)} autoComplete="username" required
            minLength={3} maxLength={20} pattern="[a-zA-Z0-9_]+" autoCapitalize="none" spellCheck={false} placeholder="e.g. priya_n"/>
        </label>
        <label>Password
          <input type="password" name="password" value={password} onChange={e => setPassword(e.target.value)}
            autoComplete={mode === "register" ? "new-password" : "current-password"} required maxLength={100}
            minLength={mode === "register" ? 8 : 1} placeholder={mode === "register" ? "At least 8 characters" : "Your password"}/>
        </label>
        {error && <p role="alert">{error}</p>}
        <button className="confirm" disabled={busy}>
          {busy ? (mode === "register" ? "Creating account…" : "Signing in…") : mode === "register" ? "Create account" : "Sign in"}
        </button>
      </form>
      <p className="signin-switch">
        {mode === "register" ? "Already have an account?" : "New to SquadTrip?"}{" "}
        <button type="button" onClick={switchMode}>{mode === "register" ? "Sign in" : "Create an account"}</button>
      </p>
      <div className="signin-divider"><span>or try a demo traveller</span></div>
      <div className="accounts">{accounts.map(({userId, name}) =>
        <button key={userId} type="button" disabled={busy} onClick={() => demo(userId)}>
          <Portrait userId={userId} name={name}/>{name}
        </button>)}</div>
    </main>
  </div>;
}

function CognitoSignInScreen() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function begin() {
    if (busy) return;
    setBusy(true);
    setError("");
    try { await startCognitoSignIn(); }
    catch (e) { setError((e as Error).message); setBusy(false); }
  }

  return <div className="world">
    <Brand/>
    <main className="paper signin passport-desk">
      <span className="signin-stamp" aria-hidden="true">ADMIT<br/>ONE</span>
      <span className="kicker">Passport control · welcome back</span>
      <h1>Sign in to plan</h1>
      <p className="signin-switch">Use your SquadTrip account to continue.</p>
      <form className="signin-form" onSubmit={(event: FormEvent) => { event.preventDefault(); void begin(); }}>
        {error && <p role="alert">{error}</p>}
        <button className="confirm" disabled={busy}>{busy ? "Opening sign-in…" : "Sign in or create account"}</button>
      </form>
    </main>
  </div>;
}

let pendingCallbackUser: Promise<DevUserView> | null = null;

/** One exchange per StrictMode double-effect; new Cognito profiles get the name from the ID token. */
function loadCognitoCallback(): Promise<DevUserView> {
  pendingCallbackUser ??= (async () => {
    try {
      const result = await completeCognitoSignIn(location.search);
      history.replaceState(null, "", "/");
      setToken(result.token);
      let me = await api<MeView>("/me");
      if (!me.avatarId) {
        const name = result.name ?? me.name;
        const avatarId = TRAVELLER_PORTRAITS[[...me.userId].reduce((sum, char) => sum + char.charCodeAt(0), 0) % TRAVELLER_PORTRAITS.length];
        const profile = await api<DevUserView>("/profile", { name, avatarId }, "PATCH");
        me = { ...me, ...profile };
      }
      return me;
    } catch (error) {
      if (location.pathname === "/auth/callback") history.replaceState(null, "", "/");
      throw error;
    } finally {
      pendingCallbackUser = null;
    }
  })();
  return pendingCallbackUser;
}

export function App() {
  const [user, setUser] = useState<DevUserView>();
  const [accounts, setAccounts] = useState<DevUserView[]>([]);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      if (location.pathname === "/auth/callback" && cognitoEnabled) {
        const me = await loadCognitoCallback();
        if (active) setUser(me);
      } else if (getToken()) {
        const me = await api<MeView>("/me");
        if (active) setUser(me);
      } else if (!cognitoEnabled) {
        const { users } = await api<{users: DevUserView[]}>("/dev/users");
        if (active) setAccounts(users);
      }
    }
    load().catch(e => { if (active) setError(e.message); })
      .finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, []);

  return <MotionConfig reducedMotion="user">
    {user ? <Lobby user={user} onUser={setUser}/> :
      busy ? <div className="world"><Brand/><main className="paper signin"><p role="status">Opening SquadTrip…</p></main></div> :
      error ? <div className="world"><Brand/><main className="paper signin"><p role="alert">{error}</p><button className="confirm" onClick={() => location.reload()}>Try again</button></main></div> :
      cognitoEnabled ? <CognitoSignInScreen/> :
      <SignInScreen accounts={accounts} onSignedIn={setUser}/>}
  </MotionConfig>;
}
