import { classifyTerrain, type TerrainId } from "../../Shared/terrain";

export type { TerrainId };
export type RegionId = TerrainId | "open";

export type RegionMeta = {
  id: RegionId;
  index: string;
  label: string;
  short: string;
  sub: string;
  chapter: string;
  stampWord: string;
  fieldNote: string;
  packing: string[];
  sampleDestination: string;
};

export const REGIONS: Record<RegionId, RegionMeta> = {
  snow: {
    id: "snow", index: "01", label: "Snowline", short: "Snowline",
    sub: "Snow & pine ridges", chapter: "Chapter 01 · Snowline", stampWord: "RIDGE",
    fieldNote: "Layers, grip and an early start — the ridge wakes cold and the light leaves early.",
    packing: ["Thermals and a warm mid-layer", "Grippy shoes for snow trails", "Lip balm & moisturiser"],
    sampleDestination: "Manali",
  },
  dune: {
    id: "dune", index: "02", label: "The Dunes", short: "Dunes",
    sub: "Desert forts & bazaars", chapter: "Chapter 02 · The Dunes", stampWord: "CARAVAN",
    fieldNote: "Start early, carry water, and keep your evenings for bazaars and rooftop chai.",
    packing: ["Sunscreen, cap & sunglasses", "Light cotton layers", "A scarf for dusty drives"],
    sampleDestination: "Jaipur",
  },
  backwater: {
    id: "backwater", index: "03", label: "Backwater", short: "Backwater",
    sub: "Coast, canals & ghat roads", chapter: "Chapter 03 · Backwater", stampWord: "MONSOON",
    fieldNote: "Ferries beat traffic, rain arrives fast, and the road bends more than the map says.",
    packing: ["Rain jacket or compact umbrella", "Dry bag for the ferry", "Mosquito repellent for evenings"],
    sampleDestination: "Goa",
  },
  cloud: {
    id: "cloud", index: "04", label: "Cloud Hills", short: "Cloud Hills",
    sub: "Mist, tea & handloom", chapter: "Chapter 04 · Cloud Hills", stampWord: "SEVEN SISTERS",
    fieldNote: "Carry permit copies, expect drizzle, and leave room for an unhurried cup of tea.",
    packing: ["Umbrella & quick-dry shoes", "Permit copies & photo ID", "A light wool layer for misty evenings"],
    sampleDestination: "Shillong",
  },
  open: {
    id: "open", index: "00", label: "Open Ticket", short: "Open ticket",
    sub: "Destination to be decided", chapter: "Open Ticket", stampWord: "ANYWHERE",
    fieldNote: "No destination yet — your squad's answers will choose the next chapter.",
    packing: ["ID proof & trip tickets", "Phone charger & power bank", "Reusable water bottle"],
    sampleDestination: "",
  },
};

export type TerrainMeta = RegionMeta & { id: TerrainId };
export const TERRAINS: TerrainMeta[] = [REGIONS.snow, REGIONS.dune, REGIONS.backwater, REGIONS.cloud] as TerrainMeta[];

function normalise(value: string) {
  return value.toLowerCase().replace(/[^a-z\s]/g, " ").replace(/\s+/g, " ").trim();
}

export function regionForDestination(destination?: string): RegionMeta {
  return REGIONS[classifyTerrain(destination ?? "")];
}

const storageKey = (roomId: string) => `squadtrip.terrain.${roomId}`;

export function rememberTerrain(roomId: string, region: RegionId) {
  if (!roomId) return;
  try {
    if (region === "open") localStorage.removeItem(storageKey(roomId));
    else localStorage.setItem(storageKey(roomId), region);
  } catch { /* storage blocked: rooms fall back to destination matching */ }
}

export function savedTerrain(roomId?: string): RegionMeta | undefined {
  if (!roomId) return undefined;
  try {
    const value = localStorage.getItem(storageKey(roomId));
    if (value && isTerrain(value)) return REGIONS[value];
  } catch { /* ignore */ }
  return undefined;
}

export function regionForRoom(roomId: string | undefined, destination?: string, terrain?: RegionId): RegionMeta {
  if (terrain) return REGIONS[terrain];
  return savedTerrain(roomId) ?? regionForDestination(destination);
}

export function routeCode(place?: string) {
  const words = normalise(place ?? "").split(" ").filter(Boolean);
  if (!words.length) return "TBD";
  if (words.length > 1) return words.slice(0, 3).map(word => word[0]!.toUpperCase()).join("").padEnd(2, "X");
  return words[0]!.slice(0, 3).toUpperCase();
}

export const isTerrain = (value: string): value is TerrainId => Object.hasOwn(REGIONS, value) && value !== "open";
