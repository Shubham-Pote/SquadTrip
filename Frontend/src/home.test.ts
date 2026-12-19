import { expect, test } from "bun:test";
import { isoDay, readInvite } from "./home";

test("calendar dates keep the local day at both ends of a year", () => {
  expect(isoDay(new Date(2027, 0, 1))).toBe("2027-01-01");
  expect(isoDay(new Date(2027, 11, 31, 23, 59))).toBe("2027-12-31");
});

test("only accept complete local invitation links with a fragment secret", () => {
  const origin = "http://localhost:5174";
  const secret = "aRepeatableSecret_123";
  const link = origin + "/join/rm_abc#invite=" + secret;
  expect(readInvite(link, origin)).toEqual({ roomId: "rm_abc", secret });
  for (const bad of [link.replace("#", "?"), link + "/extra", link.replace(origin, "https://example.org"), "abc"])
    expect(() => readInvite(bad, origin)).toThrow();
});
