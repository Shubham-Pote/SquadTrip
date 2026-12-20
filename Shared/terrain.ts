import type { TRIP_TERRAINS } from "./types";

export type TerrainId = Exclude<(typeof TRIP_TERRAINS)[number], "open">;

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
    "kutch", "rann", "bhuj", "kachchh", "mandawa", "bundi", "mount abu", "barmer", "pali", "rajasthan", "thar",
    "desert", "dunes", "dune", "marwar", "mewar", "shekhawati", "chittorgarh", "alwar", "bharatpur",
  ],
  backwater: [
    "goa", "kerala", "kochi", "cochin", "alleppey", "alappuzha", "munnar", "varkala", "kovalam",
    "kollam", "kumarakom", "thekkady", "wayanad", "coorg", "gokarna", "udupi", "mangalore",
    "pondicherry", "puducherry", "kanyakumari", "palolem", "anjuna", "calangute", "vagator",
    "backwater", "backwaters", "coast", "coastal", "ghat", "ghats", "monsoon", "beach",
    "andaman", "nicobar", "lakshadweep", "konkan", "ratnagiri", "sindhudurg", "alibag", "puri",
    "visakhapatnam", "mumbai", "chennai", "mangaluru", "dakshina kannada", "uttara kannada",
  ],
  cloud: [
    "shillong", "cherrapunji", "sohra", "dawki", "meghalaya", "kaziranga", "majuli", "assam",
    "guwahati", "tezpur", "tawang", "arunachal", "ziro", "pasighat", "itanagar", "kohima",
    "nagaland", "manipur", "imphal", "mizoram", "aizawl", "tripura", "agartala", "gangtok",
    "sikkim", "darjeeling", "kalimpong", "pelling", "lachung", "lachen", "north east", "northeast",
    "seven sisters", "cloud hills", "cloud", "tea garden", "tea estate", "bomdila",
  ],
};

const states: Record<TerrainId, string[]> = {
  snow: ["himachal pradesh", "jammu and kashmir", "jammu kashmir", "ladakh", "uttarakhand"],
  cloud: ["arunachal pradesh", "assam", "manipur", "meghalaya", "mizoram", "nagaland", "sikkim", "tripura"],
  dune: ["rajasthan"],
  backwater: ["andaman and nicobar", "andaman and nicobar islands", "andaman nicobar islands", "goa", "kerala", "lakshadweep", "puducherry"],
};

const localAreas: Record<string, [TerrainId, string[]]> = {
  gujarat: ["dune", ["kachchh", "kutch", "bhuj", "rann of kutch"]],
  "west bengal": ["cloud", ["darjeeling", "kalimpong"]],
  maharashtra: ["backwater", ["ratnagiri", "sindhudurg", "alibag", "mumbai", "mumbai suburban", "konkan"]],
  karnataka: ["backwater", ["dakshina kannada", "uttara kannada", "udupi", "mangaluru", "mangalore", "gokarna", "coorg", "kodagu"]],
  "tamil nadu": ["backwater", ["chennai", "kanyakumari", "kanniyakumari"]],
  odisha: ["backwater", ["puri"]],
  "andhra pradesh": ["backwater", ["visakhapatnam"]],
};

const normalise = (text: string) => text.toLowerCase().replace(/[^a-z]+/g, " ").trim();

export function classifyTerrain(name: string, state?: string, district?: string): TerrainId | "open" {
  const stateName = normalise(state ?? "");
  if (stateName) {
    for (const id of ["cloud", "backwater", "dune", "snow"] as const) {
      if (states[id].includes(stateName)) return id;
    }
    if (!Object.hasOwn(localAreas, stateName)) return "open";
    const [terrain, areas] = localAreas[stateName]!;
    return areas.includes(normalise(district ?? "")) || areas.includes(normalise(name)) ? terrain : "open";
  }
  // Older rooms only have the organiser's free-text destination.
  const text = " " + normalise(name) + " ";
  for (const id of ["cloud", "backwater", "dune", "snow"] as const) {
    if (KEYWORDS[id].some(word => text.includes(" " + word + " "))) return id;
  }
  return "open";
}
