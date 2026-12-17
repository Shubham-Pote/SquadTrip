import { useState } from 'react';
import { Sparkles } from 'lucide-react';
import type { PreviewOverrides, PreviewResponse, RoomView } from '../../../Shared/types';
import { PACKAGES } from '../../../Data/packages';
import { api, ApiError, errorText } from '../lib/api';
import { parseRupees } from '../lib/format';
import { CandidateCard } from './CandidateCard';
import { Button, Card, ErrorNote, Field, InfoNote, Note, ToneBadge } from './ui';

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
    <Card className="sim-panel whatif-panel">
      <div className="card-head">
        <div>
          <h2>Explore a what-if</h2>
          <p className="muted small">Try a hypothetical budget, dates or weather disruption. Nothing is saved.</p>
        </div>
      </div>

      <ErrorNote>{error}</ErrorNote>

      <div className="sim-grid">
        <Field label="My budget (₹)">
          <input
            type="text"
            inputMode="decimal"
            placeholder="Keep my saved budget"
            value={budgetInput}
            onChange={(event) => setBudgetInput(event.target.value)}
          />
        </Field>
        <Field label="Start date">
          <input type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} />
        </Field>
        <Field label="End date">
          <input type="date" value={endDate} onChange={(event) => setEndDate(event.target.value)} />
        </Field>
        <Field label="Weather disruption">
          <select value={weatherDest} onChange={(event) => setWeatherDest(event.target.value)}>
            <option value="">None</option>
            {PACKAGES.map((pkg) => (
              <option key={pkg.id} value={pkg.id}>
                {pkg.name}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <div className="button-row">
        <Button variant="primary" icon={Sparkles} onClick={() => void run()} loading={loading} loadingLabel="Simulating…">
          Simulate what-if
        </Button>
        <Button variant="subtle" onClick={clear} disabled={loading}>
          Clear
        </Button>
      </div>

      {result ? (
        <div className="sim-result">
          <div className="preview-caption">
            <ToneBadge tone="whatif">Preview only</ToneBadge>
            <span className="muted small">
              Nothing was written · room revision {result.revision} · catalogue {result.catalogueVersion}
            </span>
          </div>
          {result.note ? <InfoNote>{result.note}</InfoNote> : null}
          {result.noSolution ? (
            <Note variant="warning" title="No trip fits that what-if" items={result.noSolution.reasons} />
          ) : (
            <div className="stack">
              {result.candidates.map((candidate, index) => (
                <CandidateCard
                  key={candidate.candidateId}
                  candidate={candidate}
                  badge={index === 0 ? 'What-if option' : 'What-if alternative'}
                  badgeTone="whatif"
                  compact
                />
              ))}
            </div>
          )}
        </div>
      ) : null}
    </Card>
  );
}
