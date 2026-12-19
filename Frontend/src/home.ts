export const dates = new Intl.DateTimeFormat("en-GB", {day: "numeric", month: "short", year: "numeric", timeZone: "UTC"});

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
  if (!response.ok) throw new Error(data.issues?.[0] ?? data.message ?? "Please try again.");
  return data;
}
