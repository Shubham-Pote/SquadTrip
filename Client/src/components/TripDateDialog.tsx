import { DayPicker } from 'react-day-picker';
import 'react-day-picker/style.css';
import { addDaysIso, formatLongDate } from '../../../Shared/dates';
import { Dialog } from './ui';

function localDate(iso: string) {
  const [year, month, day] = iso.split('-').map(Number);
  return new Date(year, month - 1, day);
}

function toIso(date: Date) {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
}

export function TripDateDialog({ field, startDate, endDate, onSelect, onClose }: {
  field: 'startDate' | 'endDate';
  startDate: string;
  endDate: string;
  onSelect: (iso: string) => void;
  onClose: () => void;
}) {
  const isEnd = field === 'endDate';
  const selected = isEnd ? endDate : startDate;
  const from = startDate ? localDate(startDate) : undefined;
  const to = endDate ? localDate(endDate) : undefined;
  const min = isEnd && startDate ? localDate(addDaysIso(startDate, 1)) : undefined;
  const max = isEnd && startDate ? localDate(addDaysIso(startDate, 14)) : undefined;
  const initial = selected ? localDate(selected) : min ?? new Date();

  return (
    <Dialog title={isEnd ? 'Choose end date' : 'Choose start date'} onClose={onClose} size="sm" appearance="travel" initialFocus='.rdp-day_button[tabindex="0"]'>
      <div className="trip-calendar">
        <p>{isEnd && startDate ? `From ${formatLongDate(startDate)} · up to 14 nights` : 'Choose a day for your adventure.'}</p>
        <DayPicker
          mode="single"
          selected={selected ? localDate(selected) : undefined}
          defaultMonth={initial}
          captionLayout="dropdown"
          startMonth={min ?? new Date(Math.min(initial.getFullYear(), new Date().getFullYear()) - 1, 0)}
          endMonth={max ?? new Date(Math.max(initial.getFullYear(), new Date().getFullYear()) + 10, 11)}
          disabled={min && max ? [{ before: min }, { after: max }] : undefined}
          modifiers={{ tripRange: from && to ? { from, to } : [], tripStart: from ?? [], tripEnd: to ?? [] }}
          modifiersClassNames={{ tripRange: 'trip-range', tripStart: 'trip-endpoint', tripEnd: 'trip-endpoint' }}
          animate
          onSelect={(date) => { if (date) onSelect(toIso(date)); }}
        />
      </div>
    </Dialog>
  );
}
