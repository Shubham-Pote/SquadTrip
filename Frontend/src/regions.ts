export type TerrainId = "snow" | "dune" | "backwater" | "cloud";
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

const KEYWORDS: Record<TerrainId, string[]> = {
  snow: [
    "manali", "mussoorie", "rishikesh", "shimla", "dharamshala", "mcleodganj", "auli", "spiti", "kasol",
    "leh", "ladakh", "kashmir", "srinagar", "gulmarg", "pahalgam", "nainital", "ranikhet", "almora",
    "kausani", "chopta", "tungnath", "kedarnath", "badrinath", "haridwar", "dehradun", "dalhousie",
    "khajjiar", "kufri", "chail", "jibhi", "tirthan", "solang", "lahaul", "kargil", "uttarakhand",
    "himachal", "himalaya", "himalayas", "kumaon", "garhwal", "mountain", "snow", "snowline",
  ],
  dune: [
    "jaipur", "jaisalmer", "jodhpur", "udaipur", "bikaner", "pushkar", "ajmer", "ranthambore",
    "kutch", "rann", "bhuj", "mandawa", "bundi", "mount abu", "barmer", "pali", "rajasthan", "thar",
    "desert", "dunes", "dune", "marwar", "mewar", "shekhawati", "chittorgarh", "alwar", "bharatpur",
  ],
  backwater: [
    "goa", "kerala", "kochi", "cochin", "alleppey", "alappuzha", "munnar", "varkala", "kovalam",
    "kollam", "kumarakom", "thekkady", "wayanad", "coorg", "gokarna", "udupi", "mangalore",
    "pondicherry", "puducherry", "kanyakumari", "palolem", "anjuna", "calangute", "vagator",
    "backwater", "backwaters", "coast", "coastal", "ghat", "ghats", "monsoon", "beach",
  ],
  cloud: [
    "shillong", "cherrapunji", "sohra", "dawki", "meghalaya", "kaziranga", "majuli", "assam",
    "guwahati", "tezpur", "tawang", "arunachal", "ziro", "pasighat", "itanagar", "kohima",
    "nagaland", "manipur", "imphal", "mizoram", "aizawl", "tripura", "agartala", "gangtok",
    "sikkim", "darjeeling", "kalimpong", "pelling", "lachung", "lachen", "north east", "northeast",
    "seven sisters", "cloud hills", "cloud", "tea garden", "tea estate", "tawang", "bomdila",
  ],
};

function normalise(value: string) {
  return value.toLowerCase().replace(/[^a-z\s]/g, " ").replace(/\s+/g, " ").trim();
}

export function regionForDestination(destination?: string): RegionMeta {
  const text = normalise(destination ?? "");
  if (!text) return REGIONS.open;
  for (const id of ["cloud", "backwater", "dune", "snow"] as TerrainId[]) {
    if (KEYWORDS[id].some(word => text.includes(word))) return REGIONS[id];
  }
  return REGIONS.open;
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
    if (value && value !== "open" && value in REGIONS) return REGIONS[value as RegionId];
  } catch { /* ignore */ }
  return undefined;
}

export function regionForRoom(roomId: string | undefined, destination?: string): RegionMeta {
  const resolved = regionForDestination(destination);
  if (resolved.id !== "open") return resolved;
  return savedTerrain(roomId) ?? REGIONS.open;
}

export function routeCode(place?: string) {
  const words = normalise(place ?? "").split(" ").filter(Boolean);
  if (!words.length) return "TBD";
  if (words.length > 1) return words.slice(0, 3).map(word => word[0]!.toUpperCase()).join("").padEnd(2, "X");
  return words[0]!.slice(0, 3).toUpperCase();
}

export const isTerrain = (value: string): value is TerrainId => value in REGIONS && value !== "open";
