import type { Hono } from "hono";
import places from "../../../Data/india-locations.json";
import type { LocationResult } from "../../../Shared/locations";
import { classifyTerrain } from "../../../Shared/terrain";
import type { AppEnv } from "../context";

const normalise = (text: string) => text.normalize("NFKD").replace(/\p{M}/gu, "")
  .toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

const searchIndex = places.map(place => ({
  place,
  name: normalise(place.name),
  aliases: place.aliases.map(normalise),
  area: normalise(place.state + " " + place.district),
}));

function rank(entry: (typeof searchIndex)[number], query: string, tokens: string[]): number {
  if (entry.name === query) return 0;
  if (entry.aliases.includes(query)) return 1;
  if (entry.name.startsWith(query)) return 2;
  if (entry.aliases.some(alias => alias.startsWith(query))) return 3;
  if (entry.name.includes(query)) return 4;
  if (entry.aliases.some(alias => alias.includes(query))) return 5;
  const text = [entry.name, ...entry.aliases, entry.area].join(" ");
  return tokens.every(token => text.includes(token)) ? 6 : Infinity;
}

export function registerLocationRoutes(api: Hono<AppEnv>) {
  api.get("/locations", c => {
    c.set("operation", "searchLocations");
    const rawQuery = c.req.query("q") ?? "";
    const query = normalise(rawQuery.slice(0, 100));
    if (query.length < 2) return c.json({ locations: [] });
    const departure = c.req.query("kind") === "departure";
    const tokens = query.split(" ");
    const locations: LocationResult[] = searchIndex
      .filter(({ place }) => !departure || place.kind === "settlement")
      .map(entry => ({ place: entry.place, rank: rank(entry, query, tokens) }))
      .filter(entry => Number.isFinite(entry.rank))
      .sort((a, b) => a.rank - b.rank
        || (departure ? 0 : Number(b.place.tourist) - Number(a.place.tourist))
        || b.place.population - a.place.population)
      .slice(0, 12)
      .map(({ place }) => ({
        id: place.id,
        name: place.name,
        state: place.state,
        district: place.district || undefined,
        latitude: place.latitude,
        longitude: place.longitude,
        terrain: classifyTerrain(place.name, place.state, place.district),
      }));
    return c.json({ locations });
  });
}
