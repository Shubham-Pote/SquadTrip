import { useEffect, useState } from "react";
import { ArrowLeft, Close, Link } from "./components/TripIcons";
import { Postmark } from "./components/TravelKit";
import type { InviteDetails, InviteReply } from "../../Shared/types";
import { regionForRoom } from "./regions";
import { api, dates, readInvite } from "./home";
import "./join.css";

export function JoinTrip({ onExit }: { onExit: (roomId?: string) => void }) {
  const [link, setLink] = useState(location.pathname.startsWith("/join/") ? location.href : "");
  const [preview, setPreview] = useState<InviteDetails>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (location.pathname.startsWith("/join/") && location.hash) history.replaceState(history.state, "", location.pathname);
  }, []);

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

  async function respond(response: InviteReply["response"] | "join") {
    if (!preview || busy) return;
    setBusy(true);
    setError("");
    try {
      const { roomId, secret } = readInvite(link, location.origin);
      if (response !== "join") {
        await api(`/rooms/${roomId}/rsvp`, { secret, response });
        setPreview({ ...preview, response });
        setBusy(false);
        return;
      }
      if (!preview.alreadyMember) await api(`/rooms/${roomId}/join`, { secret });
      onExit(roomId);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  const region = regionForRoom(undefined, preview?.destination, preview?.terrain);
  return <div className="join-screen">
    <main className="setup join-trip" data-region={region.id}>
      <header>
        <button className="back" disabled={busy} onClick={() => onExit()}><ArrowLeft size={18}/> Back</button>
        <div className="setup-title"><span className="eyebrow">Invitation desk</span><h1>Join a Trip</h1></div>
      </header>
      <div className="invite-stage">
        <form onSubmit={e => { e.preventDefault(); void respond("join"); }}>
          {!preview && <div className="envelope-intro">
            <span className="envelope-seal" aria-hidden="true">SQUAD<br/>TRIP<br/>POST</span>
            <p>Paste the invitation link printed on your ticket. We’ll unseal the postcard for you to inspect before you reply.</p>
          </div>}
          {!preview && <>
          <label htmlFor="invite-link"><Link size={18}/>Invitation link</label>
          <div className="invite-input">
            <input id="invite-link" value={link} disabled={busy} autoComplete="off" spellCheck={false}
              placeholder="Paste your link here" aria-describedby="invite-status" aria-invalid={!!error && !preview}
              onChange={e => change(e.target.value)}/>
            {link && <button type="button" aria-label="Clear invitation" disabled={busy}
              onClick={() => { change(""); document.getElementById("invite-link")?.focus(); }}><Close size={18}/></button>}
          </div>
          </>}
          {preview && <section className="invite-postcard" data-region={region.id}>
            <div className="invite-landscape">
              <Postmark region={region.id} label={preview.destination || "Open Ticket"} detail={region.stampWord} className="invite-postmark"/>
              <span className="invite-chapter">{region.chapter}</span>
            </div>
            <div className="invite-copy">
              <span className="kicker">{preview.alreadyMember ? "You're in the squad" : `${preview.host} invited you`}</span>
              <h2>{preview.name}</h2>
              {preview.description && <p>{preview.description}</p>}
              <dl>
                <div><dt>Destination</dt><dd>{preview.destination || "Decide together"}</dd></div>
                <div><dt>Dates</dt><dd>{dates.formatRange(new Date(preview.startDate), new Date(preview.endDate))}</dd></div>
                <div><dt>Squad</dt><dd>{preview.memberCount} of {preview.size} joined</dd></div>
              </dl>
              <button className="confirm" disabled={busy}>{preview.alreadyMember ? "Open trip" : "Join trip"}</button>
              {!preview.alreadyMember && <>
                <div className="rsvp-options">
                  <button type="button" disabled={busy} aria-pressed={preview.response === "maybe"} onClick={() => respond("maybe")}>Maybe</button>
                  <button type="button" disabled={busy} aria-pressed={preview.response === "declined"} onClick={() => respond("declined")}>Can't make it</button>
                </div>
                <p role="status">{preview.response ? `Sent “${preview.response === "maybe" ? "Maybe" : "Can't make it"}” to ${preview.host}. No seat reserved.` : "Only the organiser sees your tentative or declined reply."}</p>
              </>}
              <button type="button" className="room-text-button" disabled={busy} onClick={() => change("")}>Use another link</button>
            </div>
          </section>}
          <div id="invite-status" role="status" className={error ? "invite-error" : ""}>
            {error || (!preview && (link ? "Checking invitation…" : "Trip details will appear here before you join."))}
          </div>
        </form>
      </div>
    </main>
  </div>;
}
