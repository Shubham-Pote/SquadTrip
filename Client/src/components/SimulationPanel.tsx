import { useState } from 'react';
import { ChevronDown, RotateCcw } from 'lucide-react';
import { PACKAGES } from '../../../Data/packages';
import { Button, ErrorNote, Field, InfoNote, ToneBadge } from './ui';

export function SimulationPanel({
  defaultOpen,
  simLabel,
  simError,
  simLoading,
  loading,
  previewNote,
  onRun,
  onReset,
}: {
  defaultOpen: boolean;
  simLabel: string;
  simError: string;
  simLoading: boolean;
  loading: boolean;
  previewNote?: string;
  onRun: (kind: 'weather' | 'dates', overrides: Record<string, unknown>) => void;
  onReset: () => void;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const [dateStart, setDateStart] = useState('');
  const [dateEnd, setDateEnd] = useState('');
  const [weatherDest, setWeatherDest] = useState('');
  const [localError, setLocalError] = useState('');

  const simulateDates = () => {
    setLocalError('');
    if (!dateStart || !dateEnd) {
      setLocalError('Enter both a start date and an end date.');
      return;
    }
    if (dateEnd <= dateStart) {
      setLocalError('The end date must be after the start date.');
      return;
    }
    onRun('dates', { dateWindow: { start: dateStart, end: dateEnd } });
  };

  const simulateWeather = () => {
    setLocalError('');
    if (!weatherDest) {
      setLocalError('Choose a destination to simulate a weather disruption.');
      return;
    }
    onRun('weather', { weather: { destinationId: weatherDest, severity: 'disruption' } });
  };

  const reset = () => {
    setLocalError('');
    setDateStart('');
    setDateEnd('');
    setWeatherDest('');
    onReset();
  };

  return (
    <details
      className="card sim-panel"
      open={open}
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary className="sim-summary">
        <div className="sim-summary-text">
          <h2>Explore dates or weather</h2>
          <p className="muted small">
            Preview-only simulations. Nothing is saved and no votes change.
          </p>
        </div>
        <div className="sim-summary-meta">
          {simLabel ? <ToneBadge tone="whatif">Showing {simLabel}</ToneBadge> : null}
          <ChevronDown className="sim-chevron" size={18} strokeWidth={1.75} aria-hidden="true" />
        </div>
      </summary>

      <div className="sim-body">
        <ErrorNote>{localError || simError}</ErrorNote>
        {previewNote ? <InfoNote>{previewNote}</InfoNote> : null}
        <div className="sim-groups">
          <div className="sim-group">
            <h3>Different dates</h3>
            <div className="field-row">
              <Field label="New start date">
                <input type="date" value={dateStart} onChange={(event) => setDateStart(event.target.value)} />
              </Field>
              <Field label="New end date">
                <input type="date" value={dateEnd} onChange={(event) => setDateEnd(event.target.value)} />
              </Field>
            </div>
            <Button variant="secondary" size="sm" onClick={simulateDates} disabled={simLoading} loading={simLoading} loadingLabel="Checking…">
              Preview new dates
            </Button>
          </div>

          <div className="sim-group">
            <h3>Weather disruption</h3>
            <Field label="Destination hit by disruption">
              <select value={weatherDest} onChange={(event) => setWeatherDest(event.target.value)}>
                <option value="">Choose destination</option>
                {PACKAGES.map((pkg) => (
                  <option key={pkg.id} value={pkg.id}>
                    {pkg.name}, {pkg.region}
                  </option>
                ))}
              </select>
            </Field>
            <Button variant="secondary" size="sm" onClick={simulateWeather} disabled={simLoading} loading={simLoading} loadingLabel="Checking…">
              Simulate weather disruption
            </Button>
          </div>
        </div>

        <div className="sim-footer">
          <Button variant="subtle" size="sm" icon={RotateCcw} onClick={reset} disabled={loading || simLoading}>
            Reset to room state
          </Button>
          <p className="fine-print">
            Preview only — nothing is saved and no votes change. To change a saved budget or date limit, edit your
            private preferences.
          </p>
        </div>
      </div>
    </details>
  );
}
