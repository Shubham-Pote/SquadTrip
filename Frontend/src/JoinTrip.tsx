import { useEffect, useState } from "react";
import { ArrowLeft, Close, Link } from "./components/TripIcons";
import type { InviteDetails } from "../../Shared/types";
import { api, dates, readInvite } from "./home";
import "./join.css";

export function JoinTrip({ onExit }: { onExit: (roomId?: string) => void }) {
  const [link, setLink] = useState(location.pathname.startsWith("/join/") ? location.href : "");
  const [preview, setPreview] = useState<InviteDetails>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  function change(value: string) {
    setLink(value);
    setPreview(undefined);
    setError("");
  }

  useEffect(() => {
    if (!link) return;
    let active = true;
    const timer = setTimeout(async () => {
      try {
        const { roomId, secret } = readInvite(link, location.origin);
        const details = await api<InviteDetails>(`/rooms/${roomId}/invite-preview`, { secret, details: true });
        if (active) setPreview(details);
      } catch (e) {
        if (active) setError((e as Error).message);
      }
    }, 200);
    return () => { active = false; clearTimeout(timer); };
  }, [link]);

  async function join() {
    if (!preview || busy) return;
    setBusy(true);
    setError("");
    try {
      const { roomId, secret } = readInvite(link, location.origin);
      if (!preview.alreadyMember) await api(`/rooms/${roomId}/join`, { secret });
      onExit(roomId);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  const rows = [
    ["Trip", preview?.name],
    ["Destination", preview && (preview.destination || "To be decided")],
    ["Dates", preview && dates.formatRange(new Date(preview.startDate), new Date(preview.endDate))],
    ["Host", preview?.host],
    ["Spots left", preview && `${preview.size - preview.memberCount} of ${preview.size}`],
  ] as const;

  return <div className="join-screen">
    <main className="setup">
      <header>
        <button className="back" disabled={busy} onClick={() => onExit()}><ArrowLeft size={18}/> Back</button>
        <h1>Join a Trip</h1>
      </header>
      <div className="invite-stage">
        <form onSubmit={e => { e.preventDefault(); void join(); }}>
          <label htmlFor="invite-link"><Link size={18}/>Invitation link</label>
          <div className="invite-input">
            <input id="invite-link" value={link} disabled={busy} autoComplete="off" spellCheck={false}
              placeholder="Paste your link here" aria-describedby="invite-status" aria-invalid={!!error && !preview}
              onChange={e => change(e.target.value)}/>
            {link && <button type="button" aria-label="Clear invitation" disabled={busy}
              onClick={() => { change(""); document.getElementById("invite-link")?.focus(); }}><Close size={18}/></button>}
          </div>
          <div id="invite-status" role="status" className={error ? "invite-error" : ""}>
            {error || (preview ? (preview.alreadyMember ? "You’re already on this trip." : "Invitation verified") :
              link ? "Checking invitation…" : "Trip details will appear here before you join.")}
          </div>
          <dl>{rows.map(([label, value]) => <div key={label}>
            <dt>{label}</dt><dd>{value}</dd>
          </div>)}</dl>
          <button className="confirm" disabled={!preview || busy}>
            {busy ? "Joining…" : preview?.alreadyMember ? "Open trip" : "Join trip"}
          </button>
        </form>
      </div>
    </main>
  </div>;
}
