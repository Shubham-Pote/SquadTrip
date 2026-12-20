import { useEffect, useRef, useState, type FormEvent } from "react";
import { Bookmark, Check, ExternalLink, Heart, Plus, Trash2 } from "lucide-react";
import { PACKAGES } from "../../Data/packages";

type Idea = { name: string; link: string; favourite: boolean };

function safeLink(input: string) {
  try {
    const url = new URL(input);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : "";
  } catch { return ""; }
}

function loadIdeas(key: string): Idea[] {
  const value: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
  if (!Array.isArray(value)) return [];
  return value.flatMap((item: unknown) => {
    if (!item || typeof item !== "object" || !("name" in item) || typeof item.name !== "string") return [];
    const link = "link" in item && typeof item.link === "string" ? safeLink(item.link) : "";
    return [{ name: item.name, link, favourite: "favourite" in item && item.favourite === true }];
  });
}

export function Wishlist({ storageKey, destination }: { storageKey: string; destination?: string }) {
  const [initial] = useState(() => {
    try { return { ideas: loadIdeas(storageKey), available: true }; }
    catch { return { ideas: [], available: false }; }
  });
  const [ideas, setIdeas] = useState<Idea[]>(initial.ideas);
  const [available, setAvailable] = useState(initial.available);
  const [removed, setRemoved] = useState<{ idea: Idea; index: number }>();
  const [name, setName] = useState("");
  const [link, setLink] = useState("");
  const [error, setError] = useState("");
  const [favourites, setFavourites] = useState(false);
  const nameInput = useRef<HTMLInputElement>(null);
  const place = PACKAGES.find(pkg => pkg.name.toLowerCase() === destination?.toLowerCase());
  const suggestions = place ? place.activities.slice(0, 5) : PACKAGES.flatMap(pkg => pkg.activities.slice(0, 1));
  const shown = ideas.filter(idea => !favourites || idea.favourite);

  useEffect(() => {
    if (!removed) return;
    const timer = window.setTimeout(() => setRemoved(undefined), 8000);
    return () => clearTimeout(timer);
  }, [removed]);

  function update(next: Idea[]) {
    setIdeas(next);
    setError("");
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
      setAvailable(true);
    } catch { setAvailable(false); }
  }

  function add(event: FormEvent) {
    event.preventDefault();
    const title = name.trim();
    const url = safeLink(link.trim());
    if (!title) return setError("Give your idea a name.");
    if (link.trim() && !url) return setError("Use a full link starting with https:// or http://.");
    if (ideas.some(idea => idea.name.toLowerCase() === title.toLowerCase())) return setError("That idea is already on your list.");
    update([{ name: title, link: url, favourite: false }, ...ideas]);
    setRemoved(undefined);
    setName("");
    setLink("");
    setFavourites(false);
  }

  function remove(idea: Idea) {
    const index = ideas.findIndex(item => item === idea);
    if (index < 0) return;
    setRemoved({ idea, index });
    update(ideas.filter(item => item !== idea));
  }

  function undoRemove() {
    if (!removed) return;
    const { idea, index } = removed;
    setRemoved(undefined);
    if (ideas.some(item => item.name.toLowerCase() === idea.name.toLowerCase())) return;
    const next = [...ideas];
    next.splice(Math.min(index, next.length), 0, idea);
    update(next);
  }

  return <div className="trip-spread wishlist-layout">
    <div className="trip-stack">
      <section className="room-card wishlist-ideas">
        <h2><Bookmark size={21}/> My ideas · {ideas.length}</h2>
        <p role="status">{available ? "Saved in this browser for this trip. Your squad can’t see this list." : "Storage unavailable. Changes will last only while this page stays open."}</p>
        <div className="day-picker-row">
          <button aria-pressed={!favourites} onClick={() => setFavourites(false)}>All ideas</button>
          <button aria-pressed={favourites} onClick={() => setFavourites(true)}><Heart size={15}/> Must-do</button>
        </div>
        {shown.length ? <ul className="sheet-rows wishlist-rows">{shown.map(idea => <li key={idea.name}>
          <button aria-label={`Mark ${idea.name} as a must-do`} aria-pressed={idea.favourite} onClick={() =>
            update(ideas.map(item => item === idea ? { ...item, favourite: !item.favourite } : item))}>
            <Heart size={19} fill={idea.favourite ? "currentColor" : "none"}/>
          </button>
          {idea.link ? <a href={idea.link} target="_blank" rel="noopener noreferrer">{idea.name} <ExternalLink size={14}/></a> : <strong>{idea.name}</strong>}
          <button aria-label={`Remove ${idea.name}`} onClick={() => remove(idea)}><Trash2 size={17}/></button>
        </li>)}</ul> : <>
          <div className="sheet-art" aria-hidden="true"/>
          <h3>{favourites ? "No must-dos yet" : "What would make this trip yours?"}</h3>
          <p>{favourites ? "Tap the heart beside a saved idea to keep it here." : "Save a café, a trail or a spot you want to remember."}</p>
          <button type="button" className="room-secondary wishlist-empty-action" onClick={() => favourites ? setFavourites(false) : nameInput.current?.focus()}>
            {favourites ? "Show all ideas" : "Add an idea"}
          </button>
        </>}
        {removed && <div className="wishlist-status" role="status">
          <span>Removed “{removed.idea.name}”.</span>
          <button type="button" onClick={undoRemove}>Undo</button>
        </div>}
      </section>
    </div>
    <div className="trip-stack">
      <form className="room-card idea-form" onSubmit={add} noValidate>
        <h2>Add an idea</h2>
        <label>Place or activity<input ref={nameInput} value={name} maxLength={100} onChange={e => { setName(e.target.value); if (error) setError(""); }} placeholder="Sunrise at the lake"/></label>
        <label>Link (optional)<input type="url" value={link} maxLength={2000} onChange={e => { setLink(e.target.value); if (error) setError(""); }} placeholder="https://…" /></label>
        {error && <div role="alert">{error}</div>}
        <button className="room-primary"><Plus size={18}/> Save idea</button>
      </form>
      <section className="room-card wishlist-suggestions">
        <h2>{place ? `Around ${place.name}` : "Ideas to explore"}</h2>
        {suggestions.map(item => {
          const saved = ideas.some(idea => idea.name.toLowerCase() === item.name.toLowerCase());
          return <button className="idea-suggestion" key={item.id} disabled={saved} onClick={() => {
            update([{ name: item.name, link: "", favourite: false }, ...ideas]);
            setRemoved(undefined);
            setFavourites(false);
          }}>{item.name}{saved ? <Check size={17}/> : <Plus size={17}/>}</button>;
        })}
      </section>
    </div>
  </div>;
}
