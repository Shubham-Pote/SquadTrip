import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CreateRoomSchema } from '../../../Shared/schemas';
import type { CreateRoomResponse } from '../../../Shared/types';
import { PACKAGES } from '../../../Data/packages';
import { ErrorNote } from '../components/ui';
import { api, ApiError, errorText } from '../lib/api';

function newRequestId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return `req-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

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
    <div className="narrow stack-lg">
      <div>
        <Link className="back-link" to="/">
          ← My trips
        </Link>
        <h1>Create a trip room</h1>
        <p className="muted">Set the trip window and group size. You'll be the organiser and can invite friends next.</p>
      </div>

      <form className="card form-card" onSubmit={submit} noValidate>
        <ErrorNote>{formError}</ErrorNote>

        <label className="field">
          <span>Trip name</span>
          <input
            type="text"
            placeholder="Winter Escape"
            value={name}
            maxLength={80}
            onChange={(event) => setName(event.target.value)}
          />
          {fieldErrors.name ? <small className="field-error">{fieldErrors.name}</small> : null}
        </label>

        <div className="field-row">
          <label className="field">
            <span>Start date</span>
            <input type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} />
            {fieldErrors.startDate ? <small className="field-error">{fieldErrors.startDate}</small> : null}
          </label>
          <label className="field">
            <span>End date</span>
            <input type="date" value={endDate} onChange={(event) => setEndDate(event.target.value)} />
            {fieldErrors.endDate ? <small className="field-error">{fieldErrors.endDate}</small> : null}
          </label>
        </div>

        <div className="field-row">
          <label className="field">
            <span>Travellers (including you)</span>
            <input type="number" min={2} max={12} value={size} onChange={(event) => setSize(event.target.value)} />
            {fieldErrors.size ? <small className="field-error">{fieldErrors.size}</small> : null}
          </label>
          <label className="field">
            <span>Destination hint (optional)</span>
            <select value={destination} onChange={(event) => setDestination(event.target.value)}>
              <option value="">No preference</option>
              {PACKAGES.map((pkg) => (
                <option key={pkg.id} value={pkg.name}>
                  {pkg.name}, {pkg.region}
                </option>
              ))}
            </select>
          </label>
        </div>

        <p className="fine-print">
          Trips can be up to 14 nights. The destination hint is only a note for the group; the planner checks every
          destination that fits.
        </p>

        <div className="button-row">
          <button type="submit" className="btn primary" disabled={saving}>
            {saving ? 'Creating…' : 'Create trip'}
          </button>
          <Link className="btn subtle" to="/">
            Cancel
          </Link>
        </div>
      </form>
    </div>
  );
}
