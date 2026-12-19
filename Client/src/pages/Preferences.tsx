import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useParams } from 'react-router-dom';
import { BusFront, Check, CheckCircle2, Clock, Info, Lock, Plane, type LucideIcon } from 'lucide-react';
import { PreferenceSchema } from '../../../Shared/schemas';
import type { Preference, RoomMeView, RoomView } from '../../../Shared/types';
import { ORIGINS } from '../../../Shared/types';
import { paiseToRupeeInput } from '../../../Shared/money';
import { CATALOGUE, FIRM_NEEDS, interestLabel } from '../../../Data/packages';
import { JourneyRail } from '../components/JourneyRail';
import { PageHeader } from '../components/PageHeader';
import { Button, Card, ErrorNote, Field, LoadingBlock, Note, SuccessNote } from '../components/ui';
import { api, ApiError, errorText, isNotFound } from '../lib/api';
import { formatDateRange, formatDayMonth, formatPaise, parseRupees } from '../lib/format';
import { fetchRoomAndMe } from '../lib/roomData';

type FieldErrors = Record<string, string>;

const FIRM_NEED_ICONS: Record<string, LucideIcon> = {
  'no-overnight-bus': BusFront,
  'no-late-arrival': Clock,
  'no-flight': Plane,
};

const PROGRESS_SECTIONS = [
  { id: 'travel', label: 'Travel' },
  { id: 'budget', label: 'Budget' },
  { id: 'interests', label: 'Interests' },
  { id: 'firm', label: 'Firm needs' },
];

export default function Preferences() {
  const { roomId = '' } = useParams();
  const [room, setRoom] = useState<RoomView | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [loadError, setLoadError] = useState('');

  const [origin, setOrigin] = useState('');
  const [earliestDeparture, setEarliestDeparture] = useState('');
  const [latestReturn, setLatestReturn] = useState('');
  const [budgetInput, setBudgetInput] = useState('');
  const [interests, setInterests] = useState<string[]>([]);
  const [firmNeeds, setFirmNeeds] = useState<string[]>([]);

  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState('');
  const [savedMessage, setSavedMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const [activeSection, setActiveSection] = useState('travel');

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

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    const elements = PROGRESS_SECTIONS.map((section) => document.getElementById(`prefs-${section.id}`)).filter(
      (element): element is HTMLElement => Boolean(element),
    );
    if (elements.length === 0) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        const id = visible[0]?.target.id;
        if (id) setActiveSection(id.replace('prefs-', ''));
      },
      { rootMargin: '-96px 0px -55% 0px', threshold: 0 },
    );
    elements.forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, [room?.roomId, loading]);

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

  if (loading && !room) {
    return (
      <div className="page-center">
        <LoadingBlock label="Loading your preferences…" />
      </div>
    );
  }
  if (notFound) {
    return (
      <div className="narrow">
        <Card>
          <h2>Trip unavailable</h2>
          <p className="muted">You are not a member of this trip, or the room no longer exists.</p>
          <Button variant="subtle" to="/trips">
            Back to My trips
          </Button>
        </Card>
      </div>
    );
  }
  if (!room) {
    return (
      <div className="narrow">
        <Card>
          <ErrorNote>{loadError || 'Could not load this room.'}</ErrorNote>
          <Button variant="subtle" to="/trips">
            Back to My trips
          </Button>
        </Card>
      </div>
    );
  }

  const needsReviewWarning = ['voting', 'confirmed', 'review'].includes(room.status);
  const interestOptions = CATALOGUE.interests
    .map((tag) => ({ id: tag, label: interestLabel(tag) }))
    .sort((a, b) => a.label.localeCompare(b.label));
  const budgetPreview = parseRupees(budgetInput);

  return (
    <div className="stack-lg prefs-page">
      <PageHeader
        back={{ to: `/rooms/${room.roomId}`, label: room.name }}
        title="Your private preferences"
        meta={
          <>
            Trip window {formatDateRange(room.startDate, room.endDate)}. Only you can see these answers — the group
            only sees that you replied.
          </>
        }
      />

      <JourneyRail status={room.status} hasHistory={room.history.length > 0} />

      <div className="prefs-layout">
        <aside className="prefs-context sticky-rail">
          <Card tone="private" className="private-context">
            <div className="private-label">
              <Lock size={14} strokeWidth={1.75} aria-hidden="true" />
              <span>Private to you</span>
            </div>
            <h2>Only you see these answers</h2>
            <ul className="check-list">
              <li>
                <CheckCircle2 size={16} strokeWidth={1.75} aria-hidden="true" />
                <span>Only you see these answers</span>
              </li>
              <li>
                <CheckCircle2 size={16} strokeWidth={1.75} aria-hidden="true" />
                <span>The group sees only that you replied</span>
              </li>
              <li>
                <CheckCircle2 size={16} strokeWidth={1.75} aria-hidden="true" />
                <span>You can update them at any time</span>
              </li>
            </ul>
            <div className="context-window">
              <span className="eyebrow">Trip window</span>
              <strong>{formatDateRange(room.startDate, room.endDate)}</strong>
            </div>
            <nav className="prefs-progress" aria-label="Preference sections">
              <p className="fact-label">Your answers</p>
              <ol>
                {PROGRESS_SECTIONS.map((section, index) => (
                  <li key={section.id} className={activeSection === section.id ? 'active' : undefined}>
                    <a href={`#prefs-${section.id}`} aria-current={activeSection === section.id ? 'location' : undefined}>
                      <span className="pref-step-num" aria-hidden="true">
                        {index + 1}
                      </span>
                      <span>{section.label}</span>
                    </a>
                  </li>
                ))}
              </ol>
            </nav>
          </Card>
        </aside>

        <div className="prefs-main">
          {needsReviewWarning ? (
            <Note variant="warning" className="prefs-warning">
              Changing a saved answer while voting or after an agreement clears active votes and moves the trip to
              review.
              {room.history.length > 0 ? ' The previous agreement stays in history until a new plan is approved.' : ''}
            </Note>
          ) : null}

          <form className="prefs-form" onSubmit={submit} noValidate>
            <Card className="form-card prefs-section">
              <div className="form-section-head">
                <h2>Travel and budget</h2>
                <p className="muted small">
                  When you can leave, when you must be back, and what you can spend. Everything here stays private.
                </p>
              </div>
              <div className="field-row">
                <div id="prefs-travel" className="anchor-group">
                  <Field label="Departure city" error={fieldErrors.origin}>
                    <select
                      value={origin}
                      onChange={(event) => {
                        clearStatus();
                        setOrigin(event.target.value);
                      }}
                    >
                      <option value="">Choose city</option>
                      {origin && !ORIGINS.some(city => city === origin) && <option value={origin}>{origin}</option>}
                      {ORIGINS.map((city) => (
                        <option key={city} value={city}>
                          {city}
                        </option>
                      ))}
                    </select>
                  </Field>
                </div>
                <div id="prefs-budget" className="anchor-group">
                  <Field
                    label="Budget per person (₹)"
                    prefix="₹"
                    error={fieldErrors.budgetPaise}
                    hint={
                      budgetPreview !== null
                        ? `Stored as ${formatPaise(budgetPreview)}.`
                        : 'Rupees and paise only, like 6500 or 6500.50.'
                    }
                  >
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
                  </Field>
                </div>
              </div>
              <div className="field-row">
                <Field label="Earliest departure" error={fieldErrors.earliestDeparture}>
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
                </Field>
                <Field label="Latest return" error={fieldErrors.latestReturn}>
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
                </Field>
              </div>
              <p className="fine-print">
                Dates stay inside the trip window {formatDateRange(room.startDate, room.endDate)}.
              </p>
            </Card>

            <Card className="prefs-section">
              <fieldset id="prefs-interests" className="interest-fieldset anchor-group">
                <legend className="sr-only">What you enjoy</legend>
                <div className="form-section-head">
                  <h2>What you enjoy</h2>
                  <span className="selected-count" aria-live="polite">
                    {interests.length} selected
                  </span>
                </div>
                <p className="muted small">Pick what you'd enjoy. This shapes the interest match for the group.</p>
                <div className="interest-grid">
                  {interestOptions.map((option) => {
                    const selected = interests.includes(option.id);
                    return (
                      <label key={option.id} className={`interest-chip ${selected ? 'selected' : ''}`}>
                        <input
                          type="checkbox"
                          className="sr-only"
                          checked={selected}
                          onChange={() => toggle(interests, setInterests, option.id)}
                        />
                        <span className="chip-check" aria-hidden="true">
                          {selected ? <Check size={14} strokeWidth={2.2} /> : null}
                        </span>
                        <span>{option.label}</span>
                      </label>
                    );
                  })}
                </div>
                {fieldErrors.interests ? (
                  <p className="field-error" role="alert">
                    {fieldErrors.interests}
                  </p>
                ) : null}
              </fieldset>
            </Card>

            <Card className="prefs-section">
              <fieldset id="prefs-firm" className="firm-fieldset anchor-group">
                <legend className="sr-only">Firm needs</legend>
                <div className="form-section-head">
                  <h2>Firm needs</h2>
                  <span className="selected-count" aria-live="polite">
                    {firmNeeds.length} selected
                  </span>
                </div>
                <p className="muted small">
                  These exclude travel options that don't work for you. Leave empty if none.
                </p>
                <div className="firm-grid">
                  {FIRM_NEEDS.map((need) => {
                    const selected = firmNeeds.includes(need.id);
                    const Icon = FIRM_NEED_ICONS[need.id] ?? Info;
                    return (
                      <label key={need.id} className={`firm-card ${selected ? 'selected' : ''}`}>
                        <input
                          type="checkbox"
                          className="sr-only"
                          checked={selected}
                          onChange={() => toggle(firmNeeds, setFirmNeeds, need.id)}
                        />
                        <span className="firm-icon" aria-hidden="true">
                          <Icon size={20} strokeWidth={1.75} />
                        </span>
                        <span className="firm-text">
                          <strong>{need.label}</strong>
                          <small>{need.description}</small>
                        </span>
                        <span className="chip-check" aria-hidden="true">
                          {selected ? <Check size={14} strokeWidth={2.2} /> : null}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>
            </Card>

            <div className="save-bar">
              <div className="save-status" aria-live="polite">
                <SuccessNote>{savedMessage}</SuccessNote>
                <ErrorNote>{formError}</ErrorNote>
              </div>
              <div className="save-actions">
                <Button type="submit" variant="primary" loading={saving} loadingLabel="Saving…">
                  Save preferences
                </Button>
                <Button to={`/rooms/${room.roomId}`} variant="subtle">
                  Back to room
                </Button>
              </div>
            </div>
            <p className="fine-print">Saved only after the server confirms. Your answers are never sent to other members.</p>
          </form>
        </div>
      </div>
    </div>
  );
}
