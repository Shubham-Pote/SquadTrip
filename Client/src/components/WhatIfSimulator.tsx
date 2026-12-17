import { useState } from 'react';
import type { PreviewOverrides, PreviewResponse, RoomView } from '../../../Shared/types';
import { PACKAGES } from '../../../Data/packages';
import { api, ApiError, errorText } from '../lib/api';
import { parseRupees } from '../lib/format';
import { CandidateCard } from './CandidateCard';
import { ErrorNote, InfoNote } from './ui';

export function WhatIfSimulator({ room, onStale }: { room: RoomView; onStale: () => void }) {
  const [budgetInput, setBudgetInput] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [weatherDest, setWeatherDest] = useState('');
  const [result, setResult] = useState<PreviewResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const run = async () => {
    setError('');
    const overrides: PreviewOverrides = {};
    if (budgetInput.trim()) {
      const parsed = parseRupees(budgetInput);
      if (parsed === null) {
        setError('Enter a valid rupee budget like 6500 or 6500.50 (up to ₹10,00,000).');
        return;
      }
      overrides.budgetPaise = parsed;
    }
    if (startDate || endDate) {
      if (!startDate || !endDate) {
        setError('Enter both a start date and an end date, or leave both empty.');
        return;
      }
      if (endDate <= startDate) {
        setError('The end date must be after the start date.');
        return;
      }
      overrides.dateWindow = { start: startDate, end: endDate };
    }
    if (weatherDest) overrides.weather = { destinationId: weatherDest, severity: 'disruption' };
    if (!overrides.budgetPaise && !overrides.dateWindow && !overrides.weather) {
      setError('Change at least one field to simulate a what-if.');
      return;
    }
    const kind = weatherDest && !overrides.budgetPaise && !overrides.dateWindow ? 'weather' : 'what-if';
    setLoading(true);
    try {
      const data = await api.post<PreviewResponse>(`/rooms/${room.roomId}/preview`, {
        expectedRevision: room.revision,
        kind,
        overrides,
      });
      setResult(data);
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setError('The room changed. Refreshing — run the simulation again.');
        onStale();
      } else {
        setError(errorText(err));
      }
    } finally {
      setLoading(false);
    }
  };

  const clear = () => {
    setBudgetInput('');
    setStartDate('');
    setEndDate('');
    setWeatherDest('');
    setResult(null);
    setError('');
  };

  return (
    <section className="card simulator">
      <div className="card-head">
        <div>
          <h3>What-if simulator</h3>
          <p className="muted small">Try a hypothetical budget, dates or weather disruption. Nothing is saved.</p>
        </div>
      </div>
      <ErrorNote>{error}</ErrorNote>
      <div className="sim-grid">
        <label className="field">
          <span>My budget (₹)</span>
          <input
            type="text"
            inputMode="decimal"
            placeholder="Keep my saved budget"
            value={budgetInput}
            onChange={(event) => setBudgetInput(event.target.value)}
          />
        </label>
        <label className="field">
          <span>Start date</span>
          <input type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} />
        </label>
        <label className="field">
          <span>End date</span>
          <input type="date" value={endDate} onChange={(event) => setEndDate(event.target.value)} />
        </label>
        <label className="field">
          <span>Weather disruption</span>
          <select value={weatherDest} onChange={(event) => setWeatherDest(event.target.value)}>
            <option value="">None</option>
            {PACKAGES.map((pkg) => (
              <option key={pkg.id} value={pkg.id}>
                {pkg.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="button-row">
        <button type="button" className="btn primary" onClick={run} disabled={loading}>
          {loading ? 'Simulating…' : 'Simulate what-if'}
        </button>
        <button type="button" className="btn subtle" onClick={clear} disabled={loading}>
          Clear
        </button>
      </div>

      {result ? (
        <div className="sim-result">
          {result.note ? <InfoNote>{result.note}</InfoNote> : null}
          {result.noSolution ? (
            <div className="note note-warn">
              <strong>No trip fits that what-if.</strong>
              <ul>
                {result.noSolution.reasons.map((reason) => (
                  <li key={reason}>{reason}</li>
                ))}
              </ul>
            </div>
          ) : (
            <div className="stack">
              {result.candidates.map((candidate, index) => (
                <CandidateCard
                  key={candidate.candidateId}
                  candidate={candidate}
                  badge={index === 0 ? 'What-if option' : 'What-if alternative'}
                  badgeTone="whatif"
                />
              ))}
            </div>
          )}
          <p className="fine-print">
            Preview only — nothing was written. Room revision {result.revision} · catalogue {result.catalogueVersion}.
          </p>
        </div>
      ) : null}
    </section>
  );
}
