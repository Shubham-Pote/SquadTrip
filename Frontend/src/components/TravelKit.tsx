import { useEffect, useId, useRef, type CSSProperties, type ReactNode } from "react";
import { annotate } from "rough-notation";
import { motion, useReducedMotion } from "motion/react";
import { REGIONS, TERRAINS, type RegionId, type TerrainId } from "../regions";

/* ── Split-flap departure tiles ─────────────────────────────────────────── */

export function SplitFlap({ text, label, className = "" }: { text: string; label?: string; className?: string }) {
  const chars = [...text];
  return <span className={`split-flap ${className}`} role="img" aria-label={label ?? text}>
    {chars.map((char, i) => char === " "
      ? <span key={`${i}-gap`} className="flap-gap" aria-hidden="true"/>
      : <span key={`${i}-${char}`} className="flap-tile" aria-hidden="true" style={{ "--i": i } as CSSProperties}>{char}</span>)}
  </span>;
}

/* ── Terrain glyphs ─────────────────────────────────────────────────────── */

function Glyph({ id }: { id: RegionId }) {
  if (id === "snow") return <>
    <path d="M-17 10 -6 -9 0 0 6 -11 17 10Z"/>
    <path d="M-10 5 -6 1 -2 5M3 3 7 -1 11 5"/>
  </>;
  if (id === "dune") return <>
    <circle cx="10" cy="-8" r="4"/>
    <path d="M-18 10Q-8 0 0 8 7 1 18 9M-13 13H12"/>
  </>;
  if (id === "backwater") return <>
    <path d="M-17 -4q4-5 8 0t8 0 8 0 8 0M-17 4q4-5 8 0t8 0 8 0 8 0"/>
    <path d="M-5 -9h6l3 5h-12z"/>
  </>;
  if (id === "cloud") return <>
    <path d="M-13 -2a5 5 0 0 1 2-9 7 7 0 0 1 13-1 5 5 0 0 1 6 10Z"/>
    <path d="M-17 9Q-8 2 0 8 8 2 17 9"/>
  </>;
  return <path d="M-16 -8H16v6a3 3 0 0 0 0 6v6H-16v-6a3 3 0 0 0 0-6Z"/>;
}

export function TerrainIcon({ id, size = 22, className = "" }: { id: RegionId; size?: number; className?: string }) {
  return <svg className={`terrain-icon ${className}`} width={size} height={size} viewBox="-22 -18 44 36" fill="none"
    stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <Glyph id={id}/>
  </svg>;
}

/* ── Postmark stamp ─────────────────────────────────────────────────────── */

export function Postmark({ region, label, detail, className = "" }: {
  region: RegionId; label?: string; detail?: string; className?: string;
}) {
  const meta = REGIONS[region] ?? REGIONS.open;
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const top = `${(label || meta.label).toUpperCase()} · ${meta.stampWord}`.slice(0, 26);
  const bottom = (detail || "SQUADTRIP · INDIA").toUpperCase().slice(0, 26);
  return <span className={`postmark ${className}`} data-region={region} aria-hidden="true">
    <svg viewBox="0 0 120 120">
      <defs>
        <path id={`pm-top-${uid}`} d="M16 61A44 44 0 0 1 104 61"/>
        <path id={`pm-bot-${uid}`} d="M107 66A47 47 0 0 1 13 66"/>
      </defs>
      <circle cx="60" cy="60" r="56" className="pm-ring"/>
      <circle cx="60" cy="60" r="51" className="pm-ring thin"/>
      <circle cx="60" cy="60" r="34" className="pm-ring"/>
      <text className="pm-text"><textPath href={`#pm-top-${uid}`} startOffset="50%" textAnchor="middle">{top}</textPath></text>
      <text className="pm-text small"><textPath href={`#pm-bot-${uid}`} startOffset="50%" textAnchor="middle">{bottom}</textPath></text>
      <g transform="translate(60 60)" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <Glyph id={region}/>
      </g>
    </svg>
  </span>;
}

/* ── Paper-cut terrain art ──────────────────────────────────────────────── */

function SnowScene() {
  return <svg viewBox="0 0 240 140" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs>
      <linearGradient id="snow-sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#0d1b2a"/><stop offset=".58" stopColor="#284764"/><stop offset="1" stopColor="#7195ab"/>
      </linearGradient>
    </defs>
    <rect width="240" height="140" fill="url(#snow-sky)"/>
    <circle cx="187" cy="35" r="24" fill="#f7eddb" opacity=".12"/>
    <circle cx="187" cy="35" r="15" fill="#f7eddb" opacity=".92"/>
    <g fill="#f7eddb" opacity=".75">
      <circle cx="28" cy="24" r="1.3"/><circle cx="62" cy="14" r="1"/><circle cx="96" cy="30" r="1.4"/>
      <circle cx="138" cy="18" r="1"/><circle cx="218" cy="20" r="1.2"/><circle cx="44" cy="42" r=".9"/>
    </g>
    <path d="M0 98 38 58 68 82 104 42 140 80 172 56 208 86 240 66V140H0Z" fill="#31516a"/>
    <path d="M104 42 116 58 125 53 140 80 128 80 113 63 104 61ZM172 56 183 68 190 66 202 80 189 80 179 69Z" fill="#edf3f6" opacity=".9"/>
    <path d="M0 114 34 86 62 103 92 73 124 104 156 84 190 108 222 92 240 104V140H0Z" fill="#4b738d"/>
    <path d="M92 73 104 86 113 82 124 104 110 103 98 88 92 86ZM190 108 199 98 213 107 222 92 232 101 240 104 240 108Z" fill="#f0f5f7" opacity=".82"/>
    <path d="M0 123Q40 101 78 119T160 117T240 113V140H0Z" fill="#dbe7ed"/>
    <g fill="#102532">
      <path d="M18 126 26 104 34 126ZM27 126 32 112 38 126Z"/>
      <path d="M50 128 58 108 66 128ZM198 128 207 104 216 128ZM207 128 213 113 220 128Z"/>
      <rect x="58" y="124" width="2" height="8"/><rect x="207" y="124" width="2" height="9"/>
    </g>
    <path d="M0 133Q60 121 120 131T240 127V140H0Z" fill="#f4f8f9"/>
  </svg>;
}

function DuneScene() {
  return <svg viewBox="0 0 240 140" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs>
      <linearGradient id="dune-sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#241733"/><stop offset=".5" stopColor="#69364a"/><stop offset="1" stopColor="#e39a5f"/>
      </linearGradient>
    </defs>
    <rect width="240" height="140" fill="url(#dune-sky)"/>
    <circle cx="172" cy="54" r="34" fill="#ffe2b0" opacity=".14"/>
    <circle cx="172" cy="54" r="22" fill="#ffe0a8" opacity=".95"/>
    <g fill="#ffe8c2" opacity=".7">
      <circle cx="34" cy="22" r="1.2"/><circle cx="76" cy="14" r=".9"/><circle cx="118" cy="28" r="1.3"/>
      <circle cx="208" cy="22" r="1"/><circle cx="146" cy="12" r=".8"/>
    </g>
    <path d="M0 86Q48 66 108 82T240 76V140H0Z" fill="#7a4250"/>
    <g fill="#28182d">
      <rect x="22" y="64" width="34" height="26"/>
      <rect x="14" y="56" width="12" height="34"/><path d="M12 56 20 47 28 56Z"/>
      <rect x="54" y="58" width="11" height="32"/><path d="M52 58 59 48 67 58Z"/>
      <path d="M34 90V78q5-8 10 0V90Z" fill="#7a4250"/>
      <path d="M34 70h2v3h-2ZM41 70h2v3h-2Z" fill="#ffe0a8" opacity=".7"/>
    </g>
    <path d="M0 106Q56 82 128 100T240 92V140H0Z" fill="#c57a4f"/>
    <path d="M0 106Q56 82 128 100" fill="none" stroke="#ffdca8" strokeWidth="1.6" opacity=".55"/>
    <path d="M0 126Q70 104 150 122T240 116V140H0Z" fill="#f1d2a0"/>
    <g stroke="#3a211f" strokeWidth="1.6" fill="none" strokeLinecap="round" opacity=".8">
      <path d="M132 114q3-6 8-6 4 0 5 4 2-5 6-4 4 1 4 6M136 114v4M146 114v4M141 108l1-4"/>
      <path d="M96 26q4-4 8 0M108 20q4-4 8 0M82 34q3-3 6 0"/>
    </g>
  </svg>;
}

function BackwaterScene() {
  return <svg viewBox="0 0 240 140" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs>
      <linearGradient id="water-sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#0f2c2d"/><stop offset=".58" stopColor="#1e514d"/><stop offset="1" stopColor="#4f8b7a"/>
      </linearGradient>
    </defs>
    <rect width="240" height="140" fill="url(#water-sky)"/>
    <circle cx="182" cy="34" r="22" fill="#f7eddb" opacity=".12"/>
    <circle cx="182" cy="34" r="13" fill="#f4ead4" opacity=".9"/>
    <g stroke="#dcebe4" strokeWidth="1" opacity=".18" strokeLinecap="round">
      <path d="M26 12 12 44M62 8 46 46M102 6 84 48M142 8 124 48M214 12 200 40"/>
    </g>
    <path d="M0 84Q44 66 82 78T164 76T240 70V104H0Z" fill="#123633"/>
    <path d="M0 96Q50 84 104 94T200 90T240 90V140H0Z" fill="#1d5a55"/>
    <path d="M0 108Q44 98 88 108T176 104T240 105V140H0Z" fill="#2c7b72"/>
    <g stroke="#9bc9b8" strokeWidth="1.5" fill="none" strokeLinecap="round" opacity=".55">
      <path d="M22 114q10-5 20 0t20 0M118 120q10-5 20 0t20 0M166 112q8-4 16 0M62 128q10-5 20 0t20 0M178 130q8-4 16 0"/>
    </g>
    <g fill="#0c2724">
      <path d="M20 118q7-22 12-44 2-9 6-8t1 9q-2 8 5-2 6-9 10-6t-4 10q-5 8 4 2 8-5 10-1t-8 6q-8 4-1 6 7 1 2 5-12 8-16 24Z"/>
      <rect x="35" y="62" width="2.2" height="56" rx="1"/>
      <path d="M206 120q6-18 9-36 1-7 5-7t1 8q-1 6 4-2 5-7 8-4t-3 8q-4 6 3 2 7-4 8 0t-6 5q-6 3-1 5 6 1 1 4-9 6-12 19Z"/>
      <rect x="217" y="75" width="2" height="45" rx="1"/>
    </g>
    <g>
      <path d="M96 118q26 10 50 0l-5-7H102Z" fill="#f1e5cd"/>
      <path d="M120 111V88" stroke="#f1e5cd" strokeWidth="2"/>
      <path d="M121 90 140 106H121Z" fill="#f7eddb" opacity=".86"/>
      <path d="M96 122q26 6 50 0" stroke="#c9ded2" strokeWidth="1.4" fill="none" opacity=".6"/>
    </g>
    <g fill="#f4ead4" opacity=".7">
      <circle cx="42" cy="24" r="1.1"/><circle cx="86" cy="18" r=".9"/><circle cx="128" cy="26" r="1.2"/><circle cx="150" cy="14" r=".8"/>
    </g>
  </svg>;
}

function CloudScene() {
  return <svg viewBox="0 0 240 140" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs>
      <linearGradient id="cloud-sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#1a2a24"/><stop offset=".55" stopColor="#3d5749"/><stop offset="1" stopColor="#94a391"/>
      </linearGradient>
    </defs>
    <rect width="240" height="140" fill="url(#cloud-sky)"/>
    <circle cx="60" cy="32" r="17" fill="#f4ead4" opacity=".22"/>
    <g fill="#e8ebe2">
      <path d="M20 42a11 11 0 0 1 4-21 15 15 0 0 1 28-2 11 11 0 0 1 12 23Z" opacity=".22"/>
      <path d="M150 36a10 10 0 0 1 4-19 14 14 0 0 1 26-2 10 10 0 0 1 11 21Z" opacity=".16"/>
    </g>
    <path d="M0 86 40 58 74 78 114 46 152 76 190 54 240 82V140H0Z" fill="#2c4639"/>
    <g fill="#e8ebe2" opacity=".28">
      <rect x="0" y="82" width="240" height="8" rx="4"/>
      <rect x="96" y="72" width="150" height="5" rx="2.5" opacity=".7"/>
    </g>
    <path d="M0 102Q40 82 92 98T186 94T240 96V140H0Z" fill="#456652"/>
    <g fill="none" stroke="#203a2e" strokeWidth="5" strokeLinecap="round" opacity=".92">
      <path d="M104 108Q128 78 164 104"/>
      <path d="M104 113Q128 86 164 109"/>
    </g>
    <path d="M0 116Q52 102 112 114T240 110V140H0Z" fill="#6f8d72"/>
    <g fill="#2a4437">
      <path d="M24 116q5-20 8-38 2-8 5-7t1 8q-2 6 4-2 4-7 7-4t-3 8q-4 6 2 2 6-4 7 0t-5 5q-5 3 0 5 4 1-1 4-7 5-9 19Z"/>
      <rect x="34" y="74" width="2" height="43" rx="1"/>
      <path d="M196 118q4-16 7-30 1-6 4-5t1 6q-1 5 3-1 4-6 6-3t-3 6q-3 5 2 2 5-3 6 0t-4 4q-4 2 0 4 4 1-1 3-6 4-7 15Z"/>
      <rect x="204" y="85" width="1.8" height="34" rx="1"/>
    </g>
    <g fill="#f4ead4" opacity=".85">
      <path d="M148 108h18l-4-7h-10Z"/><rect x="154" y="108" width="2" height="5"/><rect x="160" y="108" width="2" height="5"/>
    </g>
    <path d="M0 127Q60 116 130 125T240 121V140H0Z" fill="#8ba488"/>
    <g stroke="#1c3329" strokeWidth="1.4" fill="none" opacity=".6">
      <path d="M178 24q4-4 8 0M190 18q4-4 8 0"/>
    </g>
  </svg>;
}

export function TerrainScene({ id }: { id: TerrainId }) {
  if (id === "snow") return <SnowScene/>;
  if (id === "dune") return <DuneScene/>;
  if (id === "backwater") return <BackwaterScene/>;
  return <CloudScene/>;
}

/* ── Four-terrain paper atlas ───────────────────────────────────────────── */

export function TerrainAtlas({ onPick, active, className = "" }: {
  onPick: (destination: string) => void; active?: TerrainId; className?: string;
}) {
  const reduced = useReducedMotion();
  return <div className={`terrain-atlas ${className}`}>
    {TERRAINS.map(meta => <motion.button key={meta.id} type="button" className="atlas-card" data-region={meta.id}
      data-active={active === meta.id} onClick={() => onPick(meta.sampleDestination)}
      aria-label={`Plan a ${meta.label} trip to ${meta.sampleDestination}`}
      whileHover={reduced ? undefined : { y: -7 }} whileTap={reduced ? undefined : { y: -2, scale: 0.99 }}>
      <span className="atlas-art" aria-hidden="true"><TerrainScene id={meta.id}/></span>
      <span className="atlas-copy">
        <span className="atlas-index">{meta.index} · {meta.stampWord}</span>
        <strong>{meta.label}</strong>
        <small>{meta.sub}</small>
        <span className="atlas-go">{meta.sampleDestination} <span aria-hidden="true">→</span></span>
      </span>
    </motion.button>)}
  </div>;
}

/* ── Ambient weather layer (CSS driven per data-region) ─────────────────── */

export function RegionAmbient({ count = 16 }: { count?: number }) {
  return <div className="region-ambient" aria-hidden="true">
    {Array.from({ length: count }, (_, i) => <i key={i} style={{ "--n": i } as CSSProperties}/>)}
  </div>;
}

/* ── Hand-drawn ink circle for confirmed facts ──────────────────────────── */

export function InkCircle({ children, color = "var(--accent)", className = "" }: {
  children: ReactNode; color?: string; className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const reduced = useReducedMotion();
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let ink = color;
    if (color.startsWith("var(")) {
      const name = color.slice(4, -1).trim();
      ink = getComputedStyle(el).getPropertyValue(name).trim() || "#ffb38e";
    }
    const annotation = annotate(el, {
      type: "circle", color: ink, strokeWidth: 2, padding: 6, iterations: 1,
      animationDuration: reduced ? 0 : 750,
    });
    let shown = false;
    const observer = new IntersectionObserver(entries => {
      if (entries[0]?.isIntersecting && !shown) {
        shown = true;
        annotation.show();
        observer.disconnect();
      }
    }, { threshold: 0.35 });
    observer.observe(el);
    return () => { observer.disconnect(); annotation.remove(); };
  }, [color, reduced]);
  return <span ref={ref} className={`ink-circle ${className}`}>{children}</span>;
}

/* ── Region chapter tag ─────────────────────────────────────────────────── */

export function RegionTag({ region, className = "" }: { region: RegionId; className?: string }) {
  const meta = REGIONS[region] ?? REGIONS.open;
  return <span className={`region-tag ${className}`} data-region={region}>
    <TerrainIcon id={region} size={15}/>{meta.chapter}
  </span>;
}
