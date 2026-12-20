import { expect, test } from "bun:test";
import type { LocationResult } from "../../Shared/locations";
import { artworkPosition, destinationArtwork } from "./destinationArtwork";

function place(name: string, state: string, id = "geonames:0", terrain: LocationResult["terrain"] = "open", latitude = NaN, longitude = NaN): LocationResult {
  return { name, state, id, terrain, latitude, longitude };
}

test("keeps exact illustrations while distinguishing namesakes", () => {
  expect(destinationArtwork("Manali", place("Manali", "Himachal Pradesh", "geonames:1263967", "snow", 32.2574, 77.17481))).toEqual({
    atlas: "destinations", cell: 4,
  });
  expect(destinationArtwork("Manali", place("Manali", "Tamil Nadu", "geonames:1263968", "backwater", 13.16667, 80.26667))).toEqual({
    atlas: "south", cell: 2, inspiration: "Madurai, Tamil Nadu",
  });
  expect(destinationArtwork("Goa")).toEqual({ atlas: "destinations", cell: 5 });
});

test("every indexed state or territory has a fallback without coordinates", () => {
  const states = [
    "Andaman and Nicobar", "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chandigarh",
    "Chhattisgarh", "Dadra and Nagar Haveli and Daman and Diu", "Delhi", "Goa", "Gujarat", "Haryana",
    "Himachal Pradesh", "Jammu and Kashmir", "Jharkhand", "Karnataka", "Kerala", "Ladakh", "Lakshadweep",
    "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya", "Mizoram", "Nagaland", "Odisha", "Puducherry",
    "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura", "Uttar Pradesh", "Uttarakhand", "West Bengal",
  ];
  for (const state of states) {
    const art = destinationArtwork("Example", place("Example", state));
    expect(art.atlas).not.toBe("default");
    expect(art.inspiration).toBeTruthy();
  }
});

test("selected scenery stays geographic and manual entries use terrain or open artwork", () => {
  expect(destinationArtwork("Pune", place("Pune", "Maharashtra", "geonames:1259229", "open", 18.51957, 73.85535), "dune")).toMatchObject({
    atlas: "north", cell: 5,
  });
  expect(destinationArtwork("Darjeeling", place("Darjeeling", "West Bengal", "geonames:1273467", "cloud", 27.03333, 88.26667))).toMatchObject({
    atlas: "south", cell: 8,
  });
  expect(artworkPosition(destinationArtwork("Unknown hill", undefined, "snow"))).toEqual({ backgroundPosition: "50% 100%" });
  expect(artworkPosition(destinationArtwork("Hampi", place("Hampi", "Karnataka")))).toEqual({ backgroundPosition: "0% 0%" });
  expect(destinationArtwork("Unknown place").atlas).toBe("default");
  expect(destinationArtwork("")).toEqual({ atlas: "default", cell: 0 });
});

test("selects the closest illustrated place for Lonavla, the Himalayan foothills and nearby states", () => {
  const lonavla = place("Lonavla", "Maharashtra", "geonames:1264793", "open", 18.75275, 73.40575);
  expect(destinationArtwork("Lonavla", lonavla)).toEqual({ atlas: "north", cell: 5, inspiration: "Sahyadri, Maharashtra" });
  expect(destinationArtwork("Lonavala", lonavla)).toEqual(destinationArtwork("Lonavla", lonavla));
  expect(destinationArtwork("Dehradun", place("Dehradun", "Uttarakhand", "geonames:1273313", "snow", 30.32443, 78.03392)).inspiration).toBe("Mussoorie, Uttarakhand");
  expect(destinationArtwork("Haridwar", place("Haridwar", "Uttarakhand", "geonames:1270351", "snow", 29.94791, 78.16025)).inspiration).toBe("Rishikesh, Uttarakhand");
  expect(destinationArtwork("Delhi", place("Delhi", "Delhi", "geonames:1273294", "open", 28.65195, 77.23149)).inspiration).toBe("Agra, Uttar Pradesh");
});
