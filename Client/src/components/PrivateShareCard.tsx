import { Lock } from 'lucide-react';
import type { TripperEstimateView } from '../../../Shared/types';
import { formatPaise } from '../lib/format';
import { BreakdownList } from './EstimatePanel';
import { Card } from './ui';

function CostLine({
  label,
  estimate,
  emphasis = false,
}: {
  label: string;
  estimate: TripperEstimateView;
  emphasis?: boolean;
}) {
  const over = estimate.shortfallPaise > 0;
  return (
    <div className={`share-line ${emphasis ? 'share-repaired' : ''}`}>
      <span className="fact-label">{label}</span>
      <div className="share-row">
        <span>Your share</span>
        <strong className={emphasis ? 'price price-md' : 'tabular'}>{formatPaise(estimate.totalPaise)}</strong>
      </div>
      <p className={`small ${over ? 'over-text' : 'ok-text'}`}>
        {over ? `${formatPaise(estimate.shortfallPaise)} over your budget` : 'Within your budget'}
      </p>
    </div>
  );
}

export function PrivateShareCard({
  budgetPaise,
  repricedPrevious,
  previousEstimate,
  proposedEstimate,
}: {
  budgetPaise?: number;
  repricedPrevious?: TripperEstimateView;
  previousEstimate?: TripperEstimateView | null;
  proposedEstimate?: TripperEstimateView | null;
}) {
  return (
    <Card tone="private" className="private-share-card">
      <div className="private-label">
        <Lock size={14} strokeWidth={1.75} aria-hidden="true" />
        <span>Private to you</span>
      </div>
      <h2>Your share</h2>

      {budgetPaise !== undefined ? (
        <div className="share-budget">
          <span className="fact-label">Saved budget</span>
          <strong className="price price-md">{formatPaise(budgetPaise)}</strong>
        </div>
      ) : (
        <p className="muted small">Save your preferences to see your private share.</p>
      )}

      {repricedPrevious ? (
        <CostLine label="If the plan stayed as it was" estimate={repricedPrevious} />
      ) : previousEstimate ? (
        <CostLine label="Previous plan cost you" estimate={previousEstimate} />
      ) : null}

      {proposedEstimate ? (
        <>
          <CostLine label="Repaired estimate" estimate={proposedEstimate} emphasis />
          <BreakdownList items={proposedEstimate.breakdown} />
        </>
      ) : null}

      <p className="fine-print">Only you can see this. No other member's budget or share is shown here.</p>
    </Card>
  );
}
