"""Build the bundled India search index from the GeoNames country dump."""
import json
import re
import sys
import unicodedata
import zipfile
from pathlib import Path


def normalize(text):
    return unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode().lower().strip()


# Include popular destinations even where GeoNames has no population recorded.
tourist_names = {
    "11": "manali shimla dharamshala mcleodganj kasol spiti dalhousie khajjiar kufri chail jibhi solang lahaul",
    "39": "mussoorie rishikesh auli nainital ranikhet almora kausani chopta tungnath kedarnath badrinath haridwar dehradun",
    "12": "srinagar gulmarg pahalgam",
    "41": "leh ladakh kargil",
    "24": "jaipur jaisalmer jodhpur udaipur bikaner pushkar ajmer ranthambore mandawa bundi barmer pali chittorgarh alwar bharatpur",
    "09": "kutch rann bhuj",
    "33": "goa palolem anjuna calangute vagator",
    "13": "kochi cochin alleppey alappuzha munnar varkala kovalam kollam kumarakom thekkady wayanad",
    "19": "coorg gokarna udupi mangalore mangaluru",
    "22": "pondicherry puducherry",
    "25": "kanyakumari",
    "18": "shillong cherrapunji sohra dawki",
    "03": "kaziranga majuli guwahati tezpur",
    "30": "tawang ziro pasighat itanagar bomdila",
    "20": "kohima",
    "17": "imphal",
    "31": "aizawl",
    "26": "agartala",
    "29": "gangtok mangan pelling lachung lachen",
    "28": "darjeeling kalimpong",
}
tourist_names = {state: set(names.split()) for state, names in tourist_names.items()}

# Familiar display names for cities whose GeoNames primary spellings differ.
display_names = {"1273467": "Darjeeling", "1274406": "Cherrapunji"}


def admin_names(path):
    with path.open(encoding="utf-8") as stream:
        return {fields[0]: fields[2] for line in stream if (fields := line.rstrip("\n").split("\t"))[0].startswith("IN.")}


def build(source):
    states = admin_names(source / "admin1CodesASCII.txt")
    districts = admin_names(source / "admin2Codes.txt")
    records = {}
    with zipfile.ZipFile(source / "IN.zip") as archive, archive.open("IN.txt") as stream:
        for line in stream:
            fields = line.decode("utf-8").rstrip("\n").split("\t")
            geo_id, primary, ascii_name, alternates, lat, lon, category, feature = fields[:8]
            state_code, district_code = fields[10:12]
            state_key = f"IN.{state_code}"
            state = states.get(state_key)
            if not state:
                continue
            district = districts.get(f"{state_key}.{district_code}", "")
            population = int(fields[14] or 0)
            settlement = category == "P" and feature not in {"PPLQ", "PPLH", "PPLW"}
            administrative = feature in {"ADM1", "ADM2"}
            if not settlement and not administrative:
                continue
            name = display_names.get(geo_id, ascii_name or primary)
            names = {normalize(name), normalize(primary), normalize(ascii_name)}
            aliases = {alias.strip() for alias in alternates.split(",") if re.fullmatch(r"[A-Za-z][A-Za-z .'-]{1,59}", alias.strip())}
            names.update(normalize(alias) for alias in aliases)
            tourist = bool(names & tourist_names.get(state_code, set()))
            if settlement and not (population or feature.startswith("PPLA") or tourist):
                continue
            if len(name) > 100:
                continue
            aliases.update([primary, ascii_name])
            aliases = sorted({alias for alias in aliases if alias and normalize(alias) != normalize(name)})
            record = {
                "id": f"geonames:{geo_id}",
                "name": name,
                "state": state,
                "district": district,
                "latitude": round(float(lat), 5),
                "longitude": round(float(lon), 5),
                "population": population,
                "kind": "settlement" if settlement else "region",
                "tourist": tourist,
                "aliases": aliases,
            }
            # A district and its main city can have the same display label. Prefer the city.
            key = (normalize(name), state, district)
            existing = records.get(key)
            if not existing or (settlement, population) > (existing["kind"] == "settlement", existing["population"]):
                records[key] = record
    return sorted(records.values(), key=lambda record: (record["name"], record["state"], record["district"]))


if __name__ == "__main__":
    source = Path(sys.argv[1])
    records = build(source)
    # Guard against accidentally publishing a partial/empty import.
    ids = {record["id"] for record in records}
    assert len(records) > 7000 and len(ids) == len(records)
    assert {"geonames:1259229", "geonames:1275339", "geonames:1273294"} <= ids
    assert all(record["name"] and -90 <= record["latitude"] <= 90 and -180 <= record["longitude"] <= 180 for record in records)
    output = Path(__file__).resolve().parents[1] / "Data" / "india-locations.json"
    temporary = output.with_suffix(".tmp")
    temporary.write_text("[\n" + ",\n".join(json.dumps(record, ensure_ascii=False, allow_nan=False, separators=(",", ":")) for record in records) + "\n]\n", encoding="utf-8")
    temporary.replace(output)
    print(f"Imported {len(records)} places into {output}")
