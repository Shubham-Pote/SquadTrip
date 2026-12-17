import { Lock } from 'lucide-react';
import type { TripperEstimateView } from '../../../Shared/types';
import { formatPaise } from '../lib/format';
import { BreakdownList, ReturnBy, TravelLegs } from './EstimatePanel';
import { Card } from './ui';

type Journey = TripperEstimateView;

export function JourneyTicket({
  journey,
  personName,
  historical = false,
  emptyText = 'No personal journey is recorded for you on this agreement.',
}: {
  journey: Journey | null;
  personName?: string;
  historical?: boolean;
  emptyText?: string;
}) {
  const who = personName?.trim() || 'you';
  return (
    <Card tone="private" className={`journey-ticket ${historical ? 'ticket-historical' : ''}`}>
      <div className="private-label">
        <Lock size={14} strokeWidth={1.75} aria-hidden="true" />
        <span>
          Private to {who}
          {historical ? ' · historical' : ''}
        </span>
      </div>

      {journey ? (
        <>
          <p className="fact-label ticket-total-label">{historical ? 'Previous estimated spend' : 'Your estimated spend'}</p>
          <strong className="price price-lg ticket-total">{formatPaise(journey.totalPaise)}</strong>

          <div className="ticket-section">
            <h3>Travel legs</h3>
            <TravelLegs personal={journey.personal} />
          </div>

          <ReturnBy deadline={journey.personal.returnDeadline} />

          <div className="ticket-section">
            <h3>Cost breakdown</h3>
            <BreakdownList items={journey.breakdown} />
          </div>

          <div className="budget-block">
            <div className="budget-line">
              <span>Your budget</span>
              <strong className="tabular">{formatPaise(journey.budgetPaise)}</strong>
            </div>
            <p className={`small budget-status ${journey.shortfallPaise > 0 ? 'over-text' : 'ok-text'}`}>
              {journey.shortfallPaise > 0
                ? `${formatPaise(journey.shortfallPaise)} over`
                : `${formatPaise(journey.budgetLeftPaise)} left`}
            </p>
          </div>

          <p className="fine-print">Fictional sample estimate. No one else can see this section.</p>
        </>
      ) : (
        <p className="muted small">{emptyText}</p>
      )}
    </Card>
  );
}
