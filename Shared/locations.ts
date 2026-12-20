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

export function catalogueOrigin(name: string, placeId?: string | null): Origin | undefined {
  return ORIGINS.find(origin => origin.toLowerCase() === name.trim().toLowerCase()
    && (!placeId || routePlaceIds[origin] === placeId));
}
