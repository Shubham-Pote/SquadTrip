import type { RoomView } from "../../../Shared/types";
import { Check } from "./TripIcons";
import { gathering } from "../home";

const labels = { collecting: "Collecting preferences", ready: "Ready to plan", voting: "Voting in progress", confirmed: "Trip confirmed", review: "Needs review" };
type ProgressRoom = Pick<RoomView, "status" | "memberCount" | "size">;
export function tripStatus(room: ProgressRoom) {
  return gathering(room) ? "Gathering the squad" : labels[room.status];
}
const journey = ["Trip created", "Squad gathering", "Preferences", "Explore plans", "Group decision", "Trip confirmed"];

export function TripProgress({ room }: { room: ProgressRoom }) {
  const active = gathering(room) ? 1 : room.status === "confirmed" ? 5 : room.status === "voting" ? 4 : room.status === "collecting" ? 2 : 3;
  return <ol className="room-journey">{journey.map((label, i) => <li key={label} data-done={i < active || room.status === "confirmed"} data-active={i === active}>
    <span>{i < active || room.status === "confirmed" ? <Check size={13}/> : i === active ? <span/> : null}</span>{label}
    {i === active && room.status !== "confirmed" && <small>You are here</small>}
  </li>)}</ol>;
}
