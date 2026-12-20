import type { RoomSummary } from "../../Shared/types";

export const dates = new Intl.DateTimeFormat("en-GB", {day: "numeric", month: "short", year: "numeric", timeZone: "UTC"});

const dateTime = new Intl.DateTimeFormat("en-GB", {day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata"});
export function travelTime(local: string) {
  return dateTime.format(new Date(local + "+05:30"));
}

export const indiaDay = new Intl.DateTimeFormat("sv-SE", {timeZone: "Asia/Kolkata"});

export function isOngoing(startDate: string, endDate: string, today = indiaDay.format(new Date())) {
  return today >= startDate && today <= endDate;
}

export function nextWeekend(today: Date) {
  const from = new Date(today);
  from.setDate(from.getDate() + (6 - from.getDay()));
  const to = new Date(from);
  to.setDate(to.getDate() + 1);
  return { from, to };
}

export function countdownLabel(startDate: string, endDate: string, today = indiaDay.format(new Date())) {
  const days = (Date.parse(startDate) - Date.parse(today)) / 86400000;
  if (days > 1) return `Starts in ${days} days`;
  if (days === 1) return "Starts tomorrow";
  if (days === 0) return "Starts today";
  if (today > endDate) return "Trip ended";
  return `Day ${1 - days} of ${(Date.parse(endDate) - Date.parse(startDate)) / 86400000 + 1}`;
}

type Progress = Pick<RoomSummary, "status" | "size" | "memberCount">;
export function gathering(room: Progress) {
  return (room.status === "collecting" || room.status === "ready") && room.memberCount < room.size;
}

export function nextAction(trip: RoomSummary) {
  const host = trip.role === "organiser";
  if (host && trip.pendingApplications) return { section: "squad", label: `Review ${trip.pendingApplications} application${trip.pendingApplications === 1 ? "" : "s"}` };
  if (!trip.hasReplied) return { section: "preferences", label: "Add your preferences" };
  if (gathering(trip)) return host ? { section: "squad", label: trip.memberCount > 1 ? "Confirm your squad" : "Invite your friends" } : null;
  if (trip.status === "voting" && !trip.hasVoted) return { section: "plans", label: "Review and vote" };
  if (trip.status === "review") return { section: "plans", label: "Review changes" };
  if (host && trip.status === "ready") return { section: "plans", label: "Compare trip plans" };
  return null;
}

// Calendar selections are local dates. Converting to UTC can shift the day.
export function isoDay(date: Date) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map(part => String(part).padStart(2, "0")).join("-");
}

export function readInvite(link: string, origin: string) {
  let url: URL;
  try {
    url = new URL(link.trim());
  } catch {
    throw new Error("Paste the complete invitation link.");
  }
  const roomId = /^\/join\/([\w-]+)\/?$/.exec(url.pathname)?.[1];
  const secret = new URLSearchParams(url.hash.slice(1)).get("invite");
  if (url.origin !== origin || !roomId || !secret || !/^[\w-]{16,200}$/.test(secret))
    throw new Error("Use a valid invitation from this SquadTrip site.");
  return { roomId, secret };
}

export async function api<T>(path: string, body?: object, method = body ? "POST" : "GET"): Promise<T> {
  const headers = new Headers();
  const token = sessionStorage.getItem("squadtrip.demo");
  if (token && !path.startsWith("/dev/")) headers.set("Authorization", "Bearer " + token);
  if (body) headers.set("Content-Type", "application/json");
  const response = await fetch("/api" + path, {
    method, headers, body: JSON.stringify(body), cache: "no-store",
  });
  if (response.status === 401 && token && !path.startsWith("/dev/")) {
    sessionStorage.removeItem("squadtrip.demo");
    location.reload();
  }
  const data = await response.json().catch(() => null);
  if (!data) throw new Error("Cannot reach SquadTrip. Check the API server and retry.");
  if (!response.ok) {
    const error = new Error(data.issues?.[0] ?? data.message ?? "Please try again.") as Error & { status?: number; code?: string };
    error.status = response.status;
    error.code = data.error;
    throw error;
  }
  return data;
}
