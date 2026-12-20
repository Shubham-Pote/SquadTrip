import { ORIGINS, type Origin } from "./types";
import type { TerrainId } from "./terrain";

export type LocationResult = {
  id: string;
  name: string;
  state: string;
  district?: string;
  latitude: number;
  longitude: number;
  terrain: TerrainId | "open";
};

const routePlaceIds: Record<Origin, string> = {
  Pune: "geonames:1259229",
  Mumbai: "geonames:1275339",
  Delhi: "geonames:1273294",
};

export const DEPARTURE_SUGGESTIONS = {
  ...routePlaceIds,
  Bengaluru: "geonames:1277333",
  Hyderabad: "geonames:1269843",
  Chennai: "geonames:1264527",
  Kolkata: "geonames:1275004",
  Ahmedabad: "geonames:1279233",
  Kochi: "geonames:1273874",
  Lucknow: "geonames:1264733",
  Jaipur: "geonames:1269515",
  Nagpur: "geonames:1262180",
} as const;

export function catalogueOrigin(name: string, placeId?: string | null): Origin | undefined {
  return ORIGINS.find(origin => origin.toLowerCase() === name.trim().toLowerCase()
    && (!placeId || routePlaceIds[origin] === placeId));
}
