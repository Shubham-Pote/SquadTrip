import { formatDateRange, formatDayMonth, formatLongDate } from '../../../Shared/dates';
import { formatPaise, parseRupeesToPaise } from '../../../Shared/money';

export { formatDateRange, formatDayMonth, formatLongDate, formatPaise, parseRupeesToPaise as parseRupees };

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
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
