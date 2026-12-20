import { expect, test } from "bun:test";
import { catalogueOrigin, DEPARTURE_SUGGESTIONS } from "../../Shared/locations";
import { ORIGINS } from "../../Shared/types";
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

  for (const query of ["Lonavla", "Lonavala"]) {
    const lonavla = await call(app, token, "GET", `/locations?q=${query}`);
    expect(lonavla.data.locations).toMatchObject([{
      id: "geonames:1264793", name: "Lonavla", state: "Maharashtra", latitude: 18.75275, longitude: 73.40575,
    }]);
  }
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

test("all suggested departure cities match the index without extending sample routes", async () => {
  const { app } = makeTestApp();
  const token = await signIn(app, "rahul");
  const covered = [];
  for (const [name, id] of Object.entries(DEPARTURE_SUGGESTIONS)) {
    const search = await call(app, token, "GET", `/locations?q=${encodeURIComponent(name)}&kind=departure`);
    expect(search.data.locations[0]).toMatchObject({ name, id });
    if (catalogueOrigin(name, id)) covered.push(name);
  }
  expect(covered).toEqual([...ORIGINS]);
});
