import { formatDateRange, formatDayMonth, formatLongDate } from '../../../Shared/dates';
import { formatPaise, parseRupeesToPaise } from '../../../Shared/money';

export { formatDateRange, formatDayMonth, formatLongDate, formatPaise, parseRupeesToPaise as parseRupees };

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

/** "2026-12-24" -> "Dec" (for trip date stubs). */
export function monthLabel(iso: string): string {
  const month = Number(iso.slice(5, 7));
  return MONTHS[month - 1] ?? '';
}

/** "2026-12-24".."2026-12-28" -> "24–28" (or "24" for a single day). */
export function dayRangeLabel(start: string, end: string): string {
  const startDay = Number(start.slice(8, 10));
  const endDay = Number(end.slice(8, 10));
  if (!startDay || !endDay) return '';
  return startDay === endDay ? String(startDay) : `${startDay}–${endDay}`;
}

/** "2026-12-24T08:00".."2026-12-24T10:30" -> "2h 30m". */
export function formatLegDuration(depart: string, arrive: string): string {
  const parse = (value: string): number | null => {
    const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(value);
    if (!match) return null;
    return Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]), Number(match[4]), Number(match[5]));
  };
  const from = parse(depart);
  const to = parse(arrive);
  if (from === null || to === null || to <= from) return '';
  const minutes = Math.round((to - from) / 60_000);
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  const mins = minutes % 60;
  const parts: string[] = [];
  if (days) parts.push(`${days}d`);
  if (hours) parts.push(`${hours}h`);
  if (mins) parts.push(`${mins}m`);
  return parts.join(' ');
}

/** "2026-12-27T20:00" -> "27 Dec, 20:00" */
export function formatLegDateTime(value: string): string {
  const [datePart, timePart = ''] = value.split('T');
  return `${formatDayMonth(datePart)}${timePart ? `, ${timePart.slice(0, 5)}` : ''}`;
}

export function modeLabel(mode: string): string {
  const labels: Record<string, string> = { flight: 'Flight', train: 'Train', bus: 'Bus', cab: 'Cab' };
  return labels[mode] ?? mode;
}

export function nightsLabel(nights: number): string {
  return nights === 1 ? '1 night' : `${nights} nights`;
}

export function travellersLabel(count: number): string {
  return count === 1 ? '1 traveller' : `${count} travellers`;
}
