import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarDays, MapPin, Users } from 'lucide-react';
import { CreateRoomSchema } from '../../../Shared/schemas';
import type { CreateRoomResponse } from '../../../Shared/types';
import { PACKAGES } from '../../../Data/packages';
import { PageHeader } from '../components/PageHeader';
import { Button, Card, ErrorNote, Field } from '../components/ui';
import { api, ApiError, errorText } from '../lib/api';
import { formatDateRange, formatLongDate, travellersLabel } from '../lib/format';

function newRequestId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return `req-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export default function CreateRoom() {
  const navigate = useNavigate();
  const [requestId] = useState(newRequestId); // reused on every retry so Create is idempotent
  const [name, setName] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [size, setSize] = useState('6');
  const [destination, setDestination] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const clearError = (key: string) => {
    setFieldErrors((previous) => {
      if (!(key in previous)) return previous;
      const next = { ...previous };
      delete next[key];
      return next;
    });
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setFormError('');
    setFieldErrors({});
    const parsed = CreateRoomSchema.safeParse({
      name,
      startDate,
      endDate,
      size: Number(size),
      destination: destination || undefined,
      creationRequestId: requestId,
    });
    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        if (!nextErrors[key]) nextErrors[key] = issue.message;
      }
      setFieldErrors(nextErrors);
      return;
    }
    setSaving(true);
    try {
      const data = await api.post<CreateRoomResponse>('/rooms', parsed.data);
      navigate(`/rooms/${data.roomId}`);
    } catch (err) {
      if (err instanceof ApiError && err.code === 'validation_error' && err.issues) {
        const nextErrors: Record<string, string> = {};
        for (const issue of err.issues) {
          const [key, ...rest] = issue.split(':');
          if (!nextErrors[key]) nextErrors[key] = rest.join(':').trim();
        }
        setFieldErrors(nextErrors);
      }
      setFormError(errorText(err));
      setSaving(false);
    }
  };

  return (
    <div className="stack-lg create-page">
      <PageHeader
        back={{ to: '/', label: 'My trips' }}
        title="Create a trip room"
        meta="Set the trip window and group size. You'll be the organiser and can invite friends next."
      />

      <div className="split-layout create-layout">
        <form className="card form-card create-form" onSubmit={submit} noValidate>
          <ErrorNote>{formError}</ErrorNote>

          <section className="form-section">
            <div className="form-section-head">
              <h2>The trip</h2>
              <p className="muted small">Give the room a name your friends will recognise.</p>
            </div>
            <Field label="Trip name" error={fieldErrors.name}>
              <input
                type="text"
                placeholder="Winter Escape"
                value={name}
                maxLength={80}
                onChange={(event) => {
                  setName(event.target.value);
                  clearError('name');
                }}
              />
            </Field>
            <Field
              label="Destination hint (optional)"
              error={fieldErrors.destination}
              hint="Only a note for the group. The planner checks every destination that fits."
            >
              <select
                value={destination}
                onChange={(event) => {
                  setDestination(event.target.value);
                  clearError('destination');
                }}
              >
                <option value="">Any destination</option>
                {PACKAGES.map((pkg) => (
                  <option key={pkg.id} value={pkg.name}>
                    {pkg.name}, {pkg.region}
                  </option>
                ))}
              </select>
            </Field>
          </section>

          <section className="form-section">
            <div className="form-section-head">
              <h2>When</h2>
              <p className="muted small">Trips can be up to 14 nights.</p>
            </div>
            <div className="field-row">
              <Field label="Start date" error={fieldErrors.startDate}>
                <input
                  type="date"
                  value={startDate}
                  onChange={(event) => {
                    setStartDate(event.target.value);
                    clearError('startDate');
                    clearError('endDate');
                  }}
                />
              </Field>
              <Field label="End date" error={fieldErrors.endDate}>
                <input
                  type="date"
                  value={endDate}
                  onChange={(event) => {
                    setEndDate(event.target.value);
                    clearError('endDate');
                  }}
                />
              </Field>
            </div>
          </section>

          <section className="form-section">
            <div className="form-section-head">
              <h2>Who</h2>
              <p className="muted small">Include yourself in the traveller count.</p>
            </div>
            <Field
              label="Travellers (including you)"
              error={fieldErrors.size}
              hint="Between 2 and 12 travellers. You'll be the organiser."
            >
              <input
                type="number"
                min={2}
                max={12}
                value={size}
                onChange={(event) => {
                  setSize(event.target.value);
                  clearError('size');
                }}
              />
            </Field>
          </section>

          <div className="form-footer">
            <Button type="submit" variant="primary" loading={saving} loadingLabel="Creating…">
              Create trip
            </Button>
            <Button to="/" variant="subtle">
              Cancel
            </Button>
          </div>
        </form>

        <aside className="sticky-rail">
          <Card tone="sunk" className="summary-ticket">
            <p className="eyebrow">Your room</p>
            <h2 className="summary-trip-name">{name.trim() || 'Untitled trip'}</h2>
            <ul className="summary-facts">
              <li>
                <span className="summary-fact-icon" aria-hidden="true">
                  <CalendarDays size={18} strokeWidth={1.75} />
                </span>
                <div>
                  <span className="fact-label">Dates</span>
                  <strong>
                    {ISO_DATE.test(startDate) && ISO_DATE.test(endDate)
                      ? formatDateRange(startDate, endDate)
                      : ISO_DATE.test(startDate)
                        ? formatLongDate(startDate)
                        : 'Choose dates'}
                  </strong>
                </div>
              </li>
              <li>
                <span className="summary-fact-icon" aria-hidden="true">
                  <Users size={18} strokeWidth={1.75} />
                </span>
                <div>
                  <span className="fact-label">Group</span>
                  <strong>
                    {Number.isFinite(Number(size)) && Number(size) > 0 ? travellersLabel(Number(size)) : 'Add travellers'}
                    <span className="summary-organiser"> · you organise</span>
                  </strong>
                </div>
              </li>
              <li>
                <span className="summary-fact-icon" aria-hidden="true">
                  <MapPin size={18} strokeWidth={1.75} />
                </span>
                <div>
                  <span className="fact-label">Destination</span>
                  <strong>{destination ? `${destination} hint` : 'Any destination'}</strong>
                </div>
              </li>
            </ul>
            <div className="summary-next">
              <h3>What happens next</h3>
              <ol>
                <li>
                  <span className="summary-step-num" aria-hidden="true">1</span>
                  <span>
                    <strong>Invite friends</strong> with a private link.
                  </span>
                </li>
                <li>
                  <span className="summary-step-num" aria-hidden="true">2</span>
                  <span>
                    <strong>Everyone replies privately</strong> with dates, budget and interests.
                  </span>
                </li>
                <li>
                  <span className="summary-step-num" aria-hidden="true">3</span>
                  <span>
                    <strong>Compare, vote and go</strong> once every traveller approves one plan.
                  </span>
                </li>
              </ol>
            </div>
          </Card>
        </aside>
      </div>
    </div>
  );
}
