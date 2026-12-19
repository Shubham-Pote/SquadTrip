import type { RoomView } from "../../../Shared/types";
import { Check } from "./TripIcons";

export const tripStatusLabels = { collecting: "Gathering the squad", ready: "Ready to plan", voting: "Voting in progress", confirmed: "Trip confirmed", review: "Needs review" };
const journey = ["Trip created", "Squad gathering", "Preferences", "Explore plans", "Group decision", "Trip confirmed"];

export function TripProgress({ room }: { room: Pick<RoomView, "status" | "memberCount" | "replyCount"> }) {
  const active = room.status === "confirmed" ? 5 : room.status === "voting" ? 4 : room.status === "ready" || room.status === "review" ? 3 : room.memberCount === 1 && room.replyCount === 0 ? 1 : 2;
  return <ol className="room-journey">{journey.map((label, i) => <li key={label} data-done={i < active || room.status === "confirmed"} data-active={i === active}>
    <span>{i < active || room.status === "confirmed" ? <Check size={13}/> : i === active ? <span/> : null}</span>{label}
    {i === active && room.status !== "confirmed" && <small>Now</small>}
  </li>)}</ol>;
}
