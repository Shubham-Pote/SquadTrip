import { expect, test } from "bun:test";
import { countdownLabel, gathering, isoDay, nextAction, nextWeekend, readInvite, travelTime } from "./home";
import type { RoomSummary } from "../../Shared/types";

test("calendar dates keep the local day at both ends of a year", () => {
  expect(isoDay(new Date(2027, 0, 1))).toBe("2027-01-01");
  expect(isoDay(new Date(2027, 11, 31, 23, 59))).toBe("2027-12-31");
  const weekend = nextWeekend(new Date(2026, 11, 31));
  expect(isoDay(weekend.from)).toBe("2027-01-01");
  expect(isoDay(weekend.to)).toBe("2027-01-04");
});

test("travel times preserve the local clock and countdowns cross year boundaries", () => {
  expect(travelTime("2026-12-31T00:30")).toContain("00:30");
  expect(countdownLabel("2026-12-31", "2027-01-02", "2027-01-01")).toBe("Day 2 of 3");
  expect(countdownLabel("2026-12-31", "2027-01-02", "2027-01-03")).toBe("Trip ended");
});

test("a reply from the organiser alone never prompts a six-seat squad to plan", () => {
  const trip: RoomSummary = {
    roomId: "one", name: "Trip", startDate: "2026-12-26", endDate: "2026-12-30", visibility: "private",
    size: 6, memberCount: 1, replyCount: 1, role: "organiser", revision: 2, updatedAt: "2026-12-20",
    status: "ready", hasReplied: true, hasVoted: false, pendingApplications: 0,
  };
  expect(gathering(trip)).toBe(true);
  expect(nextAction(trip)?.section).toBe("squad");
  expect(nextAction({ ...trip, pendingApplications: 2 })?.label).toBe("Review 2 applications");
  expect(nextAction({ ...trip, memberCount: 6, replyCount: 6 })?.section).toBe("plans");
  expect(nextAction({ ...trip, status: "voting", hasVoted: true })).toBeNull();
});

test("only accept complete local invitation links with a fragment secret", () => {
  const origin = "http://localhost:5174";
  const secret = "aRepeatableSecret_123";
  const link = origin + "/join/rm_abc#invite=" + secret;
  expect(readInvite(link, origin)).toEqual({ roomId: "rm_abc", secret });
  for (const bad of [link.replace("#", "?"), link + "/extra", link.replace(origin, "https://example.org"), "abc"])
    expect(() => readInvite(bad, origin)).toThrow();
});
