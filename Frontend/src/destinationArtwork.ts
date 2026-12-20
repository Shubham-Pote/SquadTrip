import type { LocationResult } from "../../Shared/locations";
import { classifyTerrain } from "../../Shared/terrain";
import type { RegionId } from "./regions";

type Artwork = {
  atlas: "default" | "destinations" | "north" | "south";
  cell: number;
  inspiration?: string;
};

// Match the original illustrated destinations by ID when geographic data is available.
const exact = [
  { name: "mussoorie", id: "geonames:1262374", cell: 1 },
  { name: "rishikesh", id: "geonames:1258128", cell: 2 },
  { name: "jaipur", id: "geonames:1269515", cell: 3 },
  { name: "manali", id: "geonames:1263967", cell: 4 },
  { name: "goa", id: "geonames:1271157", cell: 5 },
];

const scenes = {
  kashmir: { atlas: "north", cell: 0, inspiration: "Dal Lake, Kashmir" },
  ladakh: { atlas: "north", cell: 1, inspiration: "Pangong, Ladakh" },
  punjab: { atlas: "north", cell: 2, inspiration: "Amritsar, Punjab" },
  plains: { atlas: "north", cell: 3, inspiration: "Agra, Uttar Pradesh" },
  gujarat: { atlas: "north", cell: 4, inspiration: "Kutch, Gujarat" },
  maharashtra: { atlas: "north", cell: 5, inspiration: "Sahyadri, Maharashtra" },
  madhyaPradesh: { atlas: "north", cell: 6, inspiration: "Khajuraho, Madhya Pradesh" },
  bihar: { atlas: "north", cell: 7, inspiration: "Bodh Gaya, Bihar" },
  forest: { atlas: "north", cell: 8, inspiration: "Chitrakote Falls, Chhattisgarh" },
  karnataka: { atlas: "south", cell: 0, inspiration: "Hampi, Karnataka" },
  kerala: { atlas: "south", cell: 1, inspiration: "Alappuzha, Kerala" },
  tamilNadu: { atlas: "south", cell: 2, inspiration: "Madurai, Tamil Nadu" },
  andhraPradesh: { atlas: "south", cell: 3, inspiration: "Visakhapatnam, Andhra Pradesh" },
  odisha: { atlas: "south", cell: 4, inspiration: "Konark, Odisha" },
  telangana: { atlas: "south", cell: 5, inspiration: "Hyderabad, Telangana" },
  bengal: { atlas: "south", cell: 6, inspiration: "Kolkata, West Bengal" },
  northeast: { atlas: "south", cell: 7, inspiration: "Meghalaya" },
  easternHimalayas: { atlas: "south", cell: 8, inspiration: "Sikkim" },
  uttarakhand: { atlas: "destinations", cell: 1, inspiration: "Mussoorie, Uttarakhand" },
  rishikesh: { atlas: "destinations", cell: 2, inspiration: "Rishikesh, Uttarakhand" },
  rajasthan: { atlas: "destinations", cell: 3, inspiration: "Jaipur, Rajasthan" },
  himachal: { atlas: "destinations", cell: 4, inspiration: "Manali, Himachal Pradesh" },
  goa: { atlas: "destinations", cell: 5, inspiration: "Goa" },
} satisfies Record<string, Artwork>;

// GeoNames coordinates for each illustrated place or a representative gateway when the landmark is not indexed.
const anchors = {
  kashmir: [34.08565, 74.80555], // Srinagar
  ladakh: [34.16504, 77.58402], // Leh
  punjab: [31.62234, 74.87534],
  plains: [27.18333, 78.01667],
  gujarat: [23.58333, 70],
  maharashtra: [18.75275, 73.40575], // Lonavla in the Sahyadri hills
  madhyaPradesh: [24.84809, 79.93351],
  bihar: [24.69808, 84.9869],
  forest: [19.08136, 82.02131], // Jagdalpur
  karnataka: [15.3352, 76.4603],
  kerala: [9.49004, 76.3264],
  tamilNadu: [9.919, 78.11953],
  andhraPradesh: [17.68009, 83.20161],
  odisha: [19.89021, 86.09761],
  telangana: [17.38405, 78.45636],
  bengal: [22.56263, 88.36304],
  northeast: [25.30089, 91.69619], // Cherrapunji
  easternHimalayas: [27.32574, 88.61216], // Gangtok
  uttarakhand: [30.45498, 78.07068],
  rishikesh: [30.10778, 78.29255],
  rajasthan: [26.91962, 75.78781],
  himachal: [32.2574, 77.17481],
  goa: [15.33333, 74.08333],
} satisfies Record<keyof typeof scenes, [number, number]>;

function nearestArtwork(place: LocationResult): Artwork | undefined {
  const { latitude, longitude } = place;
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return;
  const radians = Math.PI / 180;
  let nearest: Artwork | undefined;
  let minimum = Infinity;
  for (const key of Object.keys(anchors) as (keyof typeof anchors)[]) {
    const [lat, lon] = anchors[key];
    // The haversine term increases with great-circle distance, so no kilometre conversion is needed.
    const distance = Math.sin((latitude - lat) * radians / 2) ** 2
      + Math.cos(latitude * radians) * Math.cos(lat * radians) * Math.sin((longitude - lon) * radians / 2) ** 2;
    if (distance < minimum) {
      minimum = distance;
      nearest = scenes[key];
    }
  }
  return nearest;
}

const stateScenes: Record<string, keyof typeof scenes> = {
  "jammu and kashmir": "kashmir", ladakh: "ladakh",
  punjab: "punjab", chandigarh: "punjab",
  delhi: "plains", haryana: "plains", "uttar pradesh": "plains",
  gujarat: "gujarat", "dadra and nagar haveli and daman and diu": "gujarat",
  maharashtra: "maharashtra", "madhya pradesh": "madhyaPradesh", bihar: "bihar",
  chhattisgarh: "forest", jharkhand: "forest",
  karnataka: "karnataka", kerala: "kerala", "tamil nadu": "tamilNadu", puducherry: "tamilNadu",
  "andhra pradesh": "andhraPradesh", odisha: "odisha", telangana: "telangana", "west bengal": "bengal",
  assam: "northeast", meghalaya: "northeast", nagaland: "northeast", manipur: "northeast",
  mizoram: "northeast", tripura: "northeast", sikkim: "easternHimalayas", "arunachal pradesh": "easternHimalayas",
  "himachal pradesh": "himachal", uttarakhand: "uttarakhand", rajasthan: "rajasthan",
  goa: "goa", lakshadweep: "goa", "andaman and nicobar": "goa",
};

const terrainScenes: Record<RegionId, Artwork> = {
  snow: scenes.himachal, dune: scenes.rajasthan, backwater: scenes.goa, cloud: scenes.northeast,
  open: { atlas: "default", cell: 0, inspiration: "travel in India" },
};

export function destinationArtwork(name: string, place?: LocationResult, terrain = place?.terrain ?? classifyTerrain(name)): Artwork {
  const query = name.trim().toLowerCase();
  if (!query) return { atlas: "default", cell: 0 };

  const match = exact.find(item => place ? item.id === place.id : item.name === query);
  if (match) return { atlas: "destinations", cell: match.cell };

  const nearest = place && nearestArtwork(place);
  if (nearest) return nearest;

  const state = place?.state.trim().toLowerCase() ?? query;
  if (state === "west bengal" && place?.terrain === "cloud") return scenes.easternHimalayas;
  const scene = Object.hasOwn(stateScenes, state) ? stateScenes[state] : undefined;
  return scene ? scenes[scene] : terrainScenes[terrain];
}

export function artworkPosition(art: Artwork) {
  if (art.atlas === "default") return undefined;
  const rowSpacing = art.atlas === "destinations" ? 100 : 50;
  return { backgroundPosition: `${art.cell % 3 * 50}% ${Math.floor(art.cell / 3) * rowSpacing}%` };
}
