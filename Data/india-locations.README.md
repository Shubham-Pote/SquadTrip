# India location index

Source: [GeoNames](https://www.geonames.org/), country dump and administration-code files, retrieved on 20 December 2026. GeoNames data is licensed under [Creative Commons Attribution 4.0](https://creativecommons.org/licenses/by/4.0/).

The bundled snapshot contains 7,801 Indian settlements and administrative areas. The import includes settlements with recorded population, administrative seats, and selected well-known travel destinations. Names, alternate names, state and district names, and coordinates come from GeoNames. Familiar display spellings and the destination ranking list are SquadTrip adaptations.

The search API reads this snapshot locally. It applies SquadTrip's terrain rules at query time. The index provides location suggestions and coordinates. Route, stay, activity, and price coverage is determined by the existing planning catalogue.

To refresh, download the following files into one directory, then run `python scripts/import-india-locations.py <directory>` from the repository root.

- [IN.zip](https://download.geonames.org/export/dump/IN.zip)
- [admin1CodesASCII.txt](https://download.geonames.org/export/dump/admin1CodesASCII.txt)
- [admin2Codes.txt](https://download.geonames.org/export/dump/admin2Codes.txt)

The importer validates the resulting record count and supported route-city IDs before replacing the bundled index. Run the location API tests before publishing an updated snapshot.
