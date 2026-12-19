import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, CalendarDays, Check, ChevronDown, Compass, Globe, LockKeyhole, MapPin, Minus, Plus, Search } from 'lucide-react';
import NumberFlow from '@number-flow/react';
import { CreateRoomSchema } from '../../../Shared/schemas';
import { addDaysIso } from '../../../Shared/dates';
import type { CreateRoomResponse, TripVisibility } from '../../../Shared/types';
import { PACKAGES } from '../../../Data/packages';
import { Button, Dialog, ErrorNote, Field } from '../components/ui';
import { TripDateDialog } from '../components/TripDateDialog';
import { api, ApiError, errorText } from '../lib/api';
import { formatLongDate } from '../lib/format';
import traveller from './atlas-traveller.webp';
import '../styles/create-trip.css';

function newRequestId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return `req-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function DestinationDialog({ value, onSelect, onClose }: { value: string; onSelect: (value: string) => void; onClose: () => void }) {
  const [query, setQuery] = useState('');
  const search = query.trim().toLowerCase();
  const options = [
    { name: '', label: 'Any destination', region: 'Let your squad decide together' },
    ...PACKAGES.map(place => ({ name: place.name, label: place.name, region: place.region })),
  ].filter(place => `${place.label} ${place.region}`.toLowerCase().includes(search));

  return (
    <Dialog title="Choose a destination" onClose={onClose} appearance="travel">
      <div className="trip-destinations">
        <label className="destination-search">
          <Search aria-hidden="true" size={19} />
          <input type="search" placeholder="Search destinations" aria-label="Search destinations" value={query} data-dialog-autofocus=""
            onChange={event => setQuery(event.target.value)} />
        </label>
        <div className="destination-options" aria-label="Destinations">
          {options.map(place => (
            <button type="button" key={place.name} aria-pressed={value === place.name} onClick={() => onSelect(place.name)}>
              <MapPin size={20} aria-hidden="true" />
              <span><strong>{place.label}</strong><small>{place.region}</small></span>
              {value === place.name && <Check className="destination-check" size={20} aria-hidden="true" />}
            </button>
          ))}
          {!options.length && <p className="destination-empty" role="status">No destinations found. Try another place or region.</p>}
        </div>
        <p className="destination-note">Your destination is a starting point. The group can still compare other options.</p>
      </div>
    </Dialog>
  );
}

export default function CreateRoom() {
  const navigate = useNavigate();
  const [requestId] = useState(newRequestId);
  const [name, setName] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [size, setSize] = useState(6);
  const [destination, setDestination] = useState('');
  const [visibility, setVisibility] = useState<TripVisibility>('private');
  const [picker, setPicker] = useState<'destination' | 'startDate' | 'endDate' | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [createdId, setCreatedId] = useState('');
  const submitting = useRef(false);
  const formRef = useRef<HTMLFormElement>(null);
  const focusInvalid = useRef(false);
  const busy = saving || !!createdId;

  useEffect(() => {
    if (!createdId) return;
    const timer = window.setTimeout(() => navigate(`/rooms/${createdId}`, { replace: true }),
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 430);
    return () => window.clearTimeout(timer);
  }, [createdId, navigate]);

  useEffect(() => {
    if (!focusInvalid.current || busy) return;
    focusInvalid.current = false;
    formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [fieldErrors, busy]);

  function clearError(...keys: string[]) {
    setFieldErrors(previous => {
      const next = { ...previous };
      keys.forEach(key => delete next[key]);
      return next;
    });
  }

  function setDate(iso: string) {
    if (picker === 'startDate') {
      setStartDate(iso);
      if (endDate && (endDate <= iso || endDate > addDaysIso(iso, 14))) setEndDate('');
    } else {
      setEndDate(iso);
      if (startDate && (iso <= startDate || iso > addDaysIso(startDate, 14))) setStartDate('');
    }
    clearError('startDate', 'endDate');
    setPicker(null);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (submitting.current) return;
    setFormError('');
    setFieldErrors({});
    const parsed = CreateRoomSchema.safeParse({
      name, startDate, endDate, size, destination: destination || undefined, visibility, creationRequestId: requestId,
    });
    if (!parsed.success) {
      const errors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        if (!errors[key]) errors[key] = issue.message;
      }
      if (!startDate) errors.startDate = 'Choose a start date';
      if (!endDate) errors.endDate = 'Choose an end date';
      focusInvalid.current = true;
      setFieldErrors(errors);
      return;
    }
    submitting.current = true;
    setSaving(true);
    try {
      const data = await api.post<CreateRoomResponse>('/rooms', parsed.data);
      setCreatedId(data.roomId);
    } catch (err) {
      if (err instanceof ApiError && err.code === 'validation_error' && err.issues) {
        const errors: Record<string, string> = {};
        for (const issue of err.issues) {
          const [key, ...rest] = issue.split(':');
          if (!errors[key]) errors[key] = rest.join(':').trim();
        }
        focusInvalid.current = true;
        setFieldErrors(errors);
      }
      setFormError(errorText(err));
      submitting.current = false;
      setSaving(false);
    }
  }

  return (
    <section className="trip-creation travel-theme" aria-labelledby="create-trip-title">
      <div className="creation-wrap wrap">
        <a className="skip-link" href="#create-trip-title">Skip to trip details</a>
        <header className="trip-creation-header">
          <Link to="/" className="creation-back" aria-disabled={busy} onClick={event => { if (busy) event.preventDefault(); }}>
            <ArrowLeft size={20} aria-hidden="true" /> Back
          </Link>
        </header>
        <form ref={formRef} className="creation-form" onSubmit={submit} noValidate aria-busy={busy}>
          <h1 id="create-trip-title" tabIndex={-1}>Create Trip</h1>
          <fieldset disabled={busy}>
            <Field label="Trip title" className="creation-title" error={fieldErrors.name}>
              <input type="text" placeholder="Name your adventure" value={name} maxLength={80}
                onChange={event => { setName(event.target.value); clearError('name'); }} />
            </Field>
            <Field label="Destination" className="creation-destination" error={fieldErrors.destination}>
              <button type="button" className="creation-select" aria-haspopup="dialog"
                aria-label={`Destination: ${destination || 'Any destination'}`}
                onClick={() => setPicker('destination')}>
                <MapPin className={destination ? 'atlas-pin-chosen' : ''} key={destination} size={22} aria-hidden="true" />
                <span>{destination || 'Any destination'}</span>
                <ChevronDown size={19} aria-hidden="true" />
              </button>
            </Field>
            <div className="creation-row creation-when">
              <div className="creation-row-heading">
                <span className="creation-label" id="when-label">When</span>
                <span className="creation-hint" id="date-hint">Up to 14 nights</span>
              </div>
              <div className="creation-dates" role="group" aria-labelledby="when-label" aria-describedby="date-hint" data-complete={!!startDate && !!endDate}>
                {(['startDate', 'endDate'] as const).map(field => {
                  const date = field === 'startDate' ? startDate : endDate;
                  const label = field === 'startDate' ? 'Start date' : 'End date';
                  return (
                    <div className="creation-date" key={field}>
                      <button type="button" className="creation-select" aria-label={date ? `${label}: ${formatLongDate(date)}` : `Pick ${label.toLowerCase()}`}
                        aria-haspopup="dialog" aria-invalid={!!fieldErrors[field]} aria-describedby={fieldErrors[field] ? `${field}-error` : undefined}
                        onClick={() => setPicker(field)}>
                        <CalendarDays size={19} aria-hidden="true" />
                        <span>{date ? formatLongDate(date) : `Pick ${label.toLowerCase()}`}</span>
                      </button>
                      {fieldErrors[field] && <small role="alert" id={`${field}-error`} className="creation-error">{fieldErrors[field]}</small>}
                    </div>
                  );
                })}
                <svg className="atlas-date-route" viewBox="0 0 64 32" fill="none" aria-hidden="true">
                  <path d="M1 15 C13 15 15 1 26 10 S39 28 52 17 L63 13" pathLength="1" />
                </svg>
              </div>
            </div>
            <div className="creation-row creation-travellers">
              <div className="creation-row-heading">
                <span className="creation-label" id="traveller-label">Travellers</span>
                <span className="creation-hint" id="traveller-hint">2–12 travellers</span>
              </div>
              <div className="creation-count" role="group" aria-labelledby="traveller-label" aria-invalid={!!fieldErrors.size} tabIndex={-1}
                aria-describedby={fieldErrors.size ? 'traveller-hint size-error' : 'traveller-hint'}>
                <button type="button" aria-label="Remove traveller" disabled={size <= 2} onClick={() => { setSize(value => Math.max(2, value - 1)); clearError('size'); }}><Minus size={21} /></button>
                <div className="traveller-ticket" aria-live="polite" aria-atomic="true">
                  <img className="traveller-avatar" src={traveller} key={size} alt="" aria-hidden="true" />
                  <strong><NumberFlow value={size} /></strong>
                </div>
                <button type="button" aria-label="Add traveller" disabled={size >= 12} onClick={() => { setSize(value => Math.min(12, value + 1)); clearError('size'); }}><Plus size={21} /></button>
                {fieldErrors.size && <small id="size-error" className="creation-error" role="alert">{fieldErrors.size}</small>}
              </div>
            </div>
            <div className="creation-row creation-privacy">
              <span className="creation-label" id="visibility-label">Trip visibility</span>
              <div className="creation-privacy-controls">
                <div className="creation-visibility" role="radiogroup" aria-labelledby="visibility-label"
                  aria-describedby={fieldErrors.visibility ? 'visibility-note visibility-error' : 'visibility-note'} data-value={visibility}>
                  <span className="visibility-indicator" aria-hidden="true" />
                  {(['public', 'private'] as const).map(value => {
                    const Icon = value === 'public' ? Globe : LockKeyhole;
                    return (
                      <label key={value}>
                        <input type="radio" name="visibility" value={value} checked={visibility === value}
                          aria-invalid={!!fieldErrors.visibility && visibility === value}
                          onChange={() => { setVisibility(value); clearError('visibility'); }} />
                        <Icon size={18} aria-hidden="true" />
                        {value === 'public' ? 'Public' : 'Private'}
                      </label>
                    );
                  })}
                </div>
                <p className="visibility-note" id="visibility-note">{visibility === 'public' ? 'Listed in Find Trips. Joining still requires an invitation.' : 'Visible to trip members. Joining requires an invitation.'}</p>
                {fieldErrors.visibility && <small id="visibility-error" className="creation-error" role="alert">{fieldErrors.visibility}</small>}
              </div>
            </div>
          </fieldset>
          <div className="creation-submit">
            <div className="creation-submit-feedback"><ErrorNote>{formError}</ErrorNote></div>
            <Button type="submit" variant="primary" className={`creation-cta${createdId ? ' is-created' : ''}`} icon={createdId ? Check : Compass}
              loading={saving && !createdId} loadingLabel="Creating trip…" disabled={busy}>
              {createdId ? 'Trip created' : 'Create Trip'}
            </Button>
          </div>
        </form>
      </div>
      {destination && <span className="atlas-location-stamp" key={destination} aria-hidden="true"><MapPin size={22} /></span>}
      {picker === 'destination' && <DestinationDialog value={destination}
        onSelect={value => { setDestination(value); clearError('destination'); setPicker(null); }} onClose={() => setPicker(null)} />}
      {(picker === 'startDate' || picker === 'endDate') && <TripDateDialog field={picker} startDate={startDate} endDate={endDate}
        onSelect={setDate} onClose={() => setPicker(null)} />}
    </section>
  );
}
