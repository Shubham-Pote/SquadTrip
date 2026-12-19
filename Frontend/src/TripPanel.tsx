import { useEffect, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Close, Link } from "./components/TripIcons";
import type { InviteResponse, RoomView } from "../../Shared/types";
import { api } from "./home";

export function TripPanel({ roomId, onClose }: { roomId: string; onClose: () => void }) {
  const [room, setRoom] = useState<RoomView>();
  const [invite, setInvite] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function run(task: () => Promise<void>) {
    setBusy(true);
    setError("");
    try { await task(); }
    catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }

  useEffect(() => {
    void run(async () => setRoom(await api<RoomView>("/rooms/" + encodeURIComponent(roomId))));
  }, [roomId]);

  return <Dialog.Root open onOpenChange={open => { if (!open && !busy) onClose(); }}>
    <Dialog.Portal>
      <Dialog.Overlay className="veil"/>
      <Dialog.Content className="paper modal" aria-describedby={undefined}>
        <Dialog.Close aria-label="Close" disabled={busy}><Close/></Dialog.Close>
        <Dialog.Title>Trip details</Dialog.Title>
        {room && <>
          <h3>{room.name}</h3>
          <p>{room.startDate} – {room.endDate}</p>
          <p>{room.memberCount} of {room.size} travellers · {room.replyCount} replied</p>
          <p>{room.members.map(member => member.name).join(", ")}</p>
          {room.isOrganiser && room.memberCount < room.size && ["collecting","ready"].includes(room.status) &&
            (invite ? <label>Copy and share this invitation<input value={invite} readOnly onFocus={e => e.target.select()}/></label> :
            <>
              {room.inviteActive && <p>A new link will replace your current invitation.</p>}
              <button className="primary" disabled={busy} onClick={() => run(async () => {
                const result = await api<InviteResponse>(`/rooms/${room.roomId}/invites`, {});
                setInvite(`${location.origin}/join/${room.roomId}#invite=${result.secret}`);
              })}><Link size={18}/>{room.inviteActive ? "Replace invitation link" : "Create invitation link"}</button>
            </>)}
        </>}
        {busy && <p role="status">Please wait…</p>}
        {error && <p role="alert">{error}</p>}
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}
