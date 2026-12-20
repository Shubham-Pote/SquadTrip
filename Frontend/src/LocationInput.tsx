import { useEffect, useState, type ReactNode } from "react";
import { useCombobox } from "downshift";
import type { LocationResult } from "../../Shared/locations";
import { api } from "./home";
import { Close, Search } from "./components/TripIcons";
import "./location-input.css";

type Props = {
  id: string;
  value: string;
  onChange: (name: string, place?: LocationResult) => void;
  onPreview?: (place: LocationResult | undefined) => void;
  placeholder: string;
  fallback: readonly string[];
  maxLength: number;
  describedBy?: string;
  artwork?: (name: string, place?: LocationResult) => ReactNode;
};

export function LocationInput({ id, value, onChange, onPreview, placeholder, fallback, maxLength, describedBy, artwork }: Props) {
  const [result, setResult] = useState<{ query: string; locations: LocationResult[]; failed?: boolean }>();
  const query = value.trim().toLowerCase();
  const matches = result?.query === query ? result.locations : [];
  const items: (LocationResult | string)[] = matches.length ? matches : fallback.filter(name => name.toLowerCase().includes(query));
  const destination = id === "destination";
  const nameOf = (item: LocationResult | string | null) => typeof item === "string" ? item : item?.name ?? "";
  const search = useCombobox({
    items, inputId: id, inputValue: value, selectedItem: null, itemToString: nameOf,
    // Focusing opens the menu before Downshift handles the first click.
    stateReducer: (_state, { type, changes }) => type === useCombobox.stateChangeTypes.InputClick
      ? { ...changes, isOpen: true }
      : changes,
    onInputValueChange: ({ inputValue, type }) => {
      if (type === useCombobox.stateChangeTypes.InputChange) onChange(inputValue);
    },
    onSelectedItemChange: ({ selectedItem }) => {
      if (selectedItem) onChange(nameOf(selectedItem), typeof selectedItem === "string" ? undefined : selectedItem);
    },
  });

  useEffect(() => {
    if (!search.isOpen || query.length < 2) return;
    let current = true;
    const timer = setTimeout(async () => {
      try {
        const params = new URLSearchParams({ q: query });
        if (!destination) params.set("kind", "departure");
        const { locations } = await api<{ locations: LocationResult[] }>("/locations?" + params);
        if (current) {
          const visible = locations.filter(place => place.name.length <= maxLength);
          setResult({ query, locations: visible });
          const exact = visible.filter(place => place.name.toLowerCase() === query);
          onPreview?.(exact.length === 1 ? exact[0] : visible.length === 1 ? visible[0] : undefined);
        }
      } catch {
        if (current) setResult({ query, locations: [], failed: true });
      }
    }, 200);
    return () => { current = false; clearTimeout(timer); };
  }, [query, search.isOpen, maxLength, destination, onPreview]);

  const empty = search.isOpen && query.length >= 2 && !items.length;
  return <div className={destination ? "location-input search-box" : "location-input"}>
    {destination && <Search size={18}/>}
    <input {...search.getInputProps({
      name: id, maxLength, placeholder, "aria-describedby": describedBy,
      "aria-labelledby": undefined, onFocus: () => search.openMenu(),
    })}/>
    {destination && value && <button type="button" aria-label="Clear destination" onClick={() => onChange("")}><Close size={18}/></button>}
    <ul {...search.getMenuProps({ "aria-label": "Location suggestions", "aria-labelledby": undefined })} hidden={!search.isOpen || !items.length}>
      {search.isOpen && items.map((item, index) => <li key={typeof item === "string" ? item : item.id}
        {...search.getItemProps({ item, index })} className={search.highlightedIndex === index ? "highlight" : ""}>
        {artwork?.(nameOf(item), typeof item === "string" ? undefined : item)}
        <span>{nameOf(item)}
          {typeof item !== "string" && <small>{[item.district !== item.name && item.district, item.state].filter(Boolean).join(", ")}</small>}
        </span>
      </li>)}
    </ul>
    {empty && <span className="location-status" role="status">{result?.query !== query ? "Searching…" :
      result.failed ? "Suggestions unavailable. You can still use this place." : "No matches. You can still use this place."}</span>}
  </div>;
}
