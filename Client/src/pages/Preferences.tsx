import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { PreferenceSchema } from '../../../Shared/schemas';
import type { Origin, Preference, RoomMeView, RoomView } from '../../../Shared/types';
import { ORIGINS } from '../../../Shared/types';
import { paiseToRupeeInput } from '../../../Shared/money';
import { CATALOGUE, FIRM_NEEDS, interestLabel } from '../../../Data/packages';
import { ErrorNote, LoadingBlock, SuccessNote } from '../components/ui';
import { api, ApiError, errorText, isNotFound } from '../lib/api';
import { formatDateRange, formatDayMonth, formatPaise, parseRupees } from '../lib/format';
import { fetchRoomAndMe } from '../lib/roomData';

type FieldErrors = Record<string, string>;

export default function Preferences() {
  const { roomId = '' } = useParams();
  const [room, setRoom] = useState<RoomView | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [loadError, setLoadError] = useState('');

  const [origin, setOrigin] = useState<Origin | ''>('');
  const [earliestDeparture, setEarliestDeparture] = useState('');
  const [latestReturn, setLatestReturn] = useState('');
  const [budgetInput, setBudgetInput] = useState('');
  const [interests, setInterests] = useState<string[]>([]);
  const [firmNeeds, setFirmNeeds] = useState<string[]>([]);

  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState('');
  const [savedMessage, setSavedMessage] = useState('');
  const [saving, setSaving] = useState(false);

  const applyPreference = useCallback((preference: Preference | null, windowRoom: RoomView) => {
    if (preference) {
      setOrigin(preference.origin);
      setEarliestDeparture(preference.earliestDeparture);
      setLatestReturn(preference.latestReturn);
      setBudgetInput(paiseToRupeeInput(preference.budgetPaise));
      setInterests([...preference.interests]);
      setFirmNeeds([...preference.firmNeeds]);
    } else {
      setOrigin('');
      setEarliestDeparture(windowRoom.startDate);
      setLatestReturn(windowRoom.endDate);
      setBudgetInput('');
      setInterests([]);
      setFirmNeeds([]);
    }
  }, []);

  const load = useCallback(
    async (fillForm: boolean) => {
      try {
        const data = await fetchRoomAndMe(roomId);
        setRoom(data.room);
        setNotFound(false);
        setLoadError('');
        if (fillForm) applyPreference(data.me.preference, data.room);
      } catch (err) {
        if (isNotFound(err)) setNotFound(true);
        else setLoadError(errorText(err));
      } finally {
        setLoading(false);
      }
    },
    [roomId, applyPreference],
  );

  useEffect(() => {
    setLoading(true);
    void load(true);
  }, [load]);

  const clearStatus = () => {
    setSavedMessage('');
    setFormError('');
  };

  const toggle = (list: string[], setList: (next: string[]) => void, value: string) => {
    clearStatus();
    setList(list.includes(value) ? list.filter((item) => item !== value) : [...list, value]);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!room) return;
    setFieldErrors({});
    setFormError('');
    setSavedMessage('');

    const errors: FieldErrors = {};
    const budgetPaise = parseRupees(budgetInput);
    if (budgetPaise === null) {
      errors.budgetPaise = 'Enter a rupee amount like 6500 or 6500.50 (up to ₹10,00,000).';
    }
    if (!origin) errors.origin = 'Choose your departure city.';
    if (interests.length === 0) errors.interests = 'Pick at least one interest.';
    if (earliestDeparture && earliestDeparture < room.startDate) {
      errors.earliestDeparture = `Must be on or after ${formatDayMonth(room.startDate)}.`;
    }
    if (latestReturn && latestReturn > room.endDate) {
      errors.latestReturn = `Must be on or before ${formatDayMonth(room.endDate)}.`;
    }
    if (earliestDeparture && latestReturn && earliestDeparture > latestReturn && !errors.latestReturn) {
      errors.latestReturn = 'Latest return must be on or after earliest departure.';
    }

    const parsed = PreferenceSchema.safeParse({
      origin,
      earliestDeparture,
      latestReturn,
      budgetPaise: budgetPaise ?? 0,
      interests,
      firmNeeds,
    });
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        if (!errors[key]) errors[key] = issue.message;
      }
    }
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }
    if (!parsed.success) return;

    setSaving(true);
    try {
      const result = await api.put<{ revision: number; status: RoomView['status'] }>(`/rooms/${room.roomId}/me`, {
        expectedRevision: room.revision,
        ...parsed.data,
      });
      setSavedMessage(
        result.status === 'review'
          ? 'Saved. Your reply is recorded and the trip moved to review.'
          : 'Saved. Your reply is recorded — only you can see these answers.',
      );
      await load(false);
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setFormError('The room changed while you were editing. We refreshed the latest revision — review your answers and save again.');
        await load(false);
      } else if (err instanceof ApiError && err.code === 'validation_error' && err.issues) {
        const mapped: FieldErrors = {};
        for (const issue of err.issues) {
          const [key, ...rest] = issue.split(':');
          if (!mapped[key]) mapped[key] = rest.join(':').trim();
        }
        setFieldErrors(mapped);
        setFormError('Check the highlighted fields and try again.');
      } else {
        setFormError(errorText(err));
      }
    } finally {
      setSaving(false);
    }
  };

  if (loading && !room) return <LoadingBlock label="Loading your preferences…" />;
  if (notFound) {
    return (
      <div className="narrow">
        <div className="card">
          <h2>Trip unavailable</h2>
          <p className="muted">You are not a member of this trip, or the room no longer exists.</p>
          <Link className="btn subtle" to="/">
            Back to My trips
          </Link>
        </div>
      </div>
    );
  }
  if (!room) {
    return (
      <div className="narrow">
        <div className="card">
          <ErrorNote>{loadError || 'Could not load this room.'}</ErrorNote>
          <Link className="btn subtle" to="/">
            Back to My trips
          </Link>
        </div>
      </div>
    );
  }

  const needsReviewWarning = ['voting', 'confirmed', 'review'].includes(room.status);
  const interestOptions = CATALOGUE.interests.map((tag) => ({ id: tag, label: interestLabel(tag) }));

  return (
    <div className="narrow stack-lg">
      <div>
        <Link className="back-link" to={`/rooms/${room.roomId}`}>
          ← {room.name}
        </Link>
        <h1>Your private preferences</h1>
        <p className="muted">
          Trip window {formatDateRange(room.startDate, room.endDate)}. Only you can see these answers — the group
          only sees that you replied.
        </p>
      </div>

      {needsReviewWarning ? (
        <div className="note note-warn">
          Changing a saved answer while voting or after an agreement clears active votes and moves the trip to review.
          {room.history.length > 0 ? ' The previous agreement stays in history until a new plan is approved.' : ''}
        </div>
      ) : null}

      <form className="card form-card" onSubmit={submit} noValidate>
        <SuccessNote>{savedMessage}</SuccessNote>
        <ErrorNote>{formError}</ErrorNote>

        <div className="field-row">
          <label className="field">
            <span>Departure city</span>
            <select
              value={origin}
              onChange={(event) => {
                clearStatus();
                setOrigin(event.target.value as Origin | '');
              }}
            >
              <option value="">Choose city</option>
              {ORIGINS.map((city) => (
                <option key={city} value={city}>
                  {city}
                </option>
              ))}
            </select>
            {fieldErrors.origin ? <small className="field-error">{fieldErrors.origin}</small> : null}
          </label>
          <label className="field">
            <span>Budget per person (₹)</span>
            <input
              type="text"
              inputMode="decimal"
              placeholder="e.g. 9000"
              value={budgetInput}
              onChange={(event) => {
                clearStatus();
                setBudgetInput(event.target.value);
              }}
            />
            <small className="muted">
              {parseRupees(budgetInput) !== null ? `Stored as ${formatPaise(parseRupees(budgetInput) as number)}.` : 'Rupees and paise only, like 6500 or 6500.50.'}
            </small>
            {fieldErrors.budgetPaise ? <small className="field-error">{fieldErrors.budgetPaise}</small> : null}
          </label>
        </div>

        <div className="field-row">
          <label className="field">
            <span>Earliest departure</span>
            <input
              type="date"
              min={room.startDate}
              max={room.endDate}
              value={earliestDeparture}
              onChange={(event) => {
                clearStatus();
                setEarliestDeparture(event.target.value);
              }}
            />
            {fieldErrors.earliestDeparture ? <small className="field-error">{fieldErrors.earliestDeparture}</small> : null}
          </label>
          <label className="field">
            <span>Latest return</span>
            <input
              type="date"
              min={room.startDate}
              max={room.endDate}
              value={latestReturn}
              onChange={(event) => {
                clearStatus();
                setLatestReturn(event.target.value);
              }}
            />
            {fieldErrors.latestReturn ? <small className="field-error">{fieldErrors.latestReturn}</small> : null}
          </label>
        </div>

        <fieldset className="field-group">
          <legend>Interests</legend>
          <p className="muted small">Pick what you'd enjoy. This shapes the interest match for the group.</p>
          <div className="check-grid">
            {interestOptions.map((option) => (
              <label key={option.id} className={`check-pill ${interests.includes(option.id) ? 'checked' : ''}`}>
                <input
                  type="checkbox"
                  checked={interests.includes(option.id)}
                  onChange={() => toggle(interests, setInterests, option.id)}
                />
                <span>{option.label}</span>
              </label>
            ))}
          </div>
          {fieldErrors.interests ? <small className="field-error">{fieldErrors.interests}</small> : null}
        </fieldset>

        <fieldset className="field-group">
          <legend>Firm needs</legend>
          <p className="muted small">These exclude travel options that don't work for you. Leave empty if none.</p>
          <div className="check-stack">
            {FIRM_NEEDS.map((need) => (
              <label key={need.id} className={`check-pill wide ${firmNeeds.includes(need.id) ? 'checked' : ''}`}>
                <input
                  type="checkbox"
                  checked={firmNeeds.includes(need.id)}
                  onChange={() => toggle(firmNeeds, setFirmNeeds, need.id)}
                />
                <span>
                  <strong>{need.label}</strong>
                  <small>{need.description}</small>
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="button-row">
          <button type="submit" className="btn primary" disabled={saving}>
            {saving ? 'Saving…' : 'Save preferences'}
          </button>
          <Link className="btn subtle" to={`/rooms/${room.roomId}`}>
            Back to room
          </Link>
        </div>
        <p className="fine-print">Saved only after the server confirms. Your answers are never sent to other members.</p>
      </form>
    </div>
  );
}
