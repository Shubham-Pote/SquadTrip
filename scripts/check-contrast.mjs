// WCAG contrast check over the Editorial Trail and travel token pairs used in the client.
// Reads Client/src/styles/tokens.css so the check stays in sync with the single token source.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const tokenPath = resolve(here, '../Client/src/styles/tokens.css');
const css = readFileSync(tokenPath, 'utf8');

const tokens = {};
const root = css.match(/:root\s*\{([^}]+)\}/)?.[1] ?? '';
for (const match of root.matchAll(/--([\w-]+):\s*([^;]+);/g)) {
  tokens[`--${match[1]}`] = match[2].trim();
}

function tokenColor(name) {
  if (!(name in tokens)) throw new Error(`Unknown token ${name}`);
  return parseColor(tokens[name], name);
}

function parseColor(value, label = value) {
  const text = value.trim();
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(text);
  if (hex) {
    const raw = hex[1].length === 3 ? hex[1].split('').map((c) => c + c).join('') : hex[1];
    return {
      r: parseInt(raw.slice(0, 2), 16),
      g: parseInt(raw.slice(2, 4), 16),
      b: parseInt(raw.slice(4, 6), 16),
      a: 1,
    };
  }
  const rgba = /^rgba?\(([^)]+)\)$/i.exec(text);
  if (rgba) {
    const parts = rgba[1].split(',').map((part) => Number(part.trim()));
    if (parts.length >= 3 && parts.every((n) => Number.isFinite(n))) {
      return { r: parts[0], g: parts[1], b: parts[2], a: parts.length > 3 ? parts[3] : 1 };
    }
  }
  throw new Error(`Could not parse colour for ${label}: ${text}`);
}

function over(fg, bg) {
  const a = fg.a ?? 1;
  return {
    r: fg.r * a + bg.r * (1 - a),
    g: fg.g * a + bg.g * (1 - a),
    b: fg.b * a + bg.b * (1 - a),
    a: 1,
  };
}

function channel(value) {
  const s = value / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

function luminance(color) {
  return 0.2126 * channel(color.r) + 0.7152 * channel(color.g) + 0.0722 * channel(color.b);
}

function contrast(fg, bg) {
  const front = fg.a < 1 ? over(fg, bg) : fg;
  const back = bg.a < 1 ? over(bg, { r: 255, g: 255, b: 255, a: 1 }) : bg;
  const l1 = luminance(front);
  const l2 = luminance(back);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

const results = [];
const failures = [];

function check(label, fgName, bgName, min = 4.5) {
  const ratio = contrast(tokenColor(fgName), tokenColor(bgName));
  const pass = ratio >= min;
  results.push({ label, ratio, min, pass });
  if (!pass) failures.push({ label, ratio, min });
}

/* Text on surfaces */
for (const surface of ['--canvas', '--surface', '--surface-sunk', '--surface-sunk-strong']) {
  check(`ink on ${surface}`, '--ink', surface);
  check(`ink-soft on ${surface}`, '--ink-soft', surface);
}
for (const surface of ['--canvas', '--surface', '--surface-sunk', '--pine-tint', '--historical-tint']) {
  check(`muted on ${surface}`, '--muted', surface);
}
check('ink-soft on pine-tint', '--ink-soft', '--pine-tint');
check('ink-soft on historical-tint', '--ink-soft', '--historical-tint');
check('pine on canvas', '--pine', '--canvas');
check('pine on surface', '--pine', '--surface');
check('pine on pine-tint', '--pine', '--pine-tint');

/* Primary, danger and ember buttons */
for (const bg of ['--pine', '--pine-hover', '--pine-active', '--ember', '--danger', '--danger-strong', '--success']) {
  check(`surface on ${bg}`, '--surface', bg);
}

/* Status badges and tinted labels */
check('ochre on ochre-tint', '--ochre', '--ochre-tint');
check('ochre on surface', '--ochre', '--surface');
check('sky on sky-tint', '--sky', '--sky-tint');
check('sky on surface', '--sky', '--surface');
check('plum on plum-tint', '--plum', '--plum-tint');
check('plum on surface', '--plum', '--surface');
check('success on success-tint', '--success', '--success-tint');
check('danger on danger-tint', '--danger', '--danger-tint');
check('danger on surface', '--danger', '--surface');
check('ember on ember-tint', '--ember', '--ember-tint');
check('ember on surface', '--ember', '--surface');
check('muted on pine-tint (private fine print)', '--muted', '--pine-tint');

/* Illustrated travel controls */
for (const surface of ['--travel-paper', '--travel-raised', '--travel-ticket', '--travel-sunk']) {
  check(`travel ink on ${surface}`, '--travel-ink', surface);
  check(`travel muted on ${surface}`, '--travel-muted', surface);
  check(`travel control border on ${surface}`, '--travel-border', surface, 3);
  check(`travel focus on ${surface}`, '--travel-rust', surface, 3);
}
for (const background of ['--travel-ink', '--travel-navy-hover', '--travel-navy-active', '--travel-rust-deep', '--travel-rust-hover']) {
  check(`travel paper label on ${background}`, '--travel-raised', background);
}

/* Sign-in hero */
check('on-dark on hero-start', '--on-dark', '--hero-start');
check('on-dark on hero-end', '--on-dark', '--hero-end');
check('on-dark-muted on hero-start', '--on-dark-muted', '--hero-start');
check('on-dark-muted on hero-end', '--on-dark-muted', '--hero-end');

/* Destination covers: white text over the scrim, on every gradient endpoint */
const scrim = tokenColor('--cover-scrim');
const coverToken = tokenColor('--on-cover');
for (const name of ['mussoorie', 'rishikesh', 'jaipur', 'manali', 'goa']) {
  const gradient = tokens[`--gradient-${name}`];
  if (!gradient) throw new Error(`Missing cover gradient --gradient-${name}`);
  for (const hex of gradient.match(/#[0-9a-f]{6}/gi) ?? []) {
    const endpoint = parseColor(hex, `--gradient-${name}`);
    const ratio = contrast(coverToken, over(scrim, endpoint));
    const pass = ratio >= 4.5;
    results.push({ label: `cover text on ${name} ${hex} under scrim`, ratio, min: 4.5, pass });
    if (!pass) failures.push({ label: `cover text on ${name} ${hex} under scrim`, ratio, min: 4.5 });
  }
}

const width = Math.max(...results.map((item) => item.label.length));
for (const item of results) {
  const ratio = item.ratio.toFixed(2).padStart(5);
  console.log(`${item.pass ? 'PASS' : 'FAIL'}  ${ratio}:1  ${item.label.padEnd(width)}  (min ${item.min}:1)`);
}

console.log(`\n${results.length - failures.length}/${results.length} pairs meet WCAG AA.`);
if (failures.length > 0) {
  console.error(`\n${failures.length} contrast failure(s):`);
  for (const item of failures) console.error(`- ${item.label}: ${item.ratio.toFixed(2)}:1 (needs ${item.min}:1)`);
  process.exit(1);
}
