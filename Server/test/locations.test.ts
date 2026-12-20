import { expect, test } from "bun:test";
import { call, makeTestApp, signIn } from "./helpers";

test("searches Indian places by name, alternate spelling and geography", async () => {
  const { app } = makeTestApp();
  const token = await signIn(app, "rahul");
  const manali = await call(app, token, "GET", "/locations?q=Manali");
  expect(manali.status).toBe(200);
  expect(manali.data.locations[0]).toMatchObject({
    id: "geonames:1263967", name: "Manali", state: "Himachal Pradesh", terrain: "snow",
  });
  expect(manali.data.locations).toContainEqual(expect.objectContaining({
    name: "Manali", state: "Tamil Nadu", terrain: "backwater",
  }));

  const bangalore = await call(app, token, "GET", "/locations?q=Bangalore&kind=departure");
  expect(bangalore.data.locations[0]).toMatchObject({
    name: "Bengaluru", state: "Karnataka", terrain: "open",
  });
  const nashik = await call(app, token, "GET", "/locations?q=Nashik%20Maharashtra&kind=departure");
  expect(nashik.data.locations[0]).toMatchObject({ name: "Nashik", state: "Maharashtra" });
  expect(nashik.data.locations[0].latitude).toBeNumber();
});

test("keeps geographic search bounded, filters region-only departures, and requires authentication", async () => {
  const { app } = makeTestApp();
  const token = await signIn(app, "rahul");
  expect((await call(app, null, "GET", "/locations?q=Goa")).status).toBe(401);
  const search = await call(app, token, "GET", "/locations?q=Goa");
  expect(search.data.locations[0]).toMatchObject({ name: "Goa", terrain: "backwater" });
  const departures = await call(app, token, "GET", "/locations?q=Goa&kind=departure");
  expect(departures.data.locations.some((place: { id: string }) => place.id === "geonames:1271157")).toBe(false);
  expect(departures.data.locations.length).toBeLessThanOrEqual(12);
  expect((await call(app, token, "GET", "/locations?q=x")).data.locations).toEqual([]);
  expect((await call(app, token, "GET", "/locations?q=zzzxxyyzzx")).data.locations).toEqual([]);
});
