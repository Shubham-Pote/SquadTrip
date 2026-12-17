import type { ReactNode } from 'react';
import { ArrowRight, Bus, Car, Clock, Plane, TrainFront, type LucideIcon } from 'lucide-react';
import type { BreakdownItem, PersonalJourney, TravelMode, TripperEstimateView } from '../../../Shared/types';
import {
  formatLegDateTime,
  formatLegDuration,
  formatLongDate,
  formatPaise,
} from '../lib/format';

const MODE_ICON: Record<TravelMode, LucideIcon> = {
  flight: Plane,
  train: TrainFront,
  bus: Bus,
  cab: Car,
};

export function ModeIcon({ mode }: { mode: string }) {
  const Icon = MODE_ICON[mode as TravelMode] ?? Car;
  return <Icon size={16} strokeWidth={1.75} aria-hidden="true" />;
}

export function BreakdownList({ items }: { items: BreakdownItem[] }) {
  return (
    <ul className="breakdown">
      {items.map((item) => (
        <li key={item.label}>
          <span>{item.label}</span>
          <span className="tabular">{formatPaise(item.paise)}</span>
        </li>
      ))}
    </ul>
  );
}

export function TravelLegs({ personal }: { personal: Pick<PersonalJourney, 'travelLegs'> }) {
  return (
    <ul className="leg-list">
      {personal.travelLegs.map((leg, index) => {
        const duration = formatLegDuration(leg.depart, leg.arrive);
        return (
          <li key={`${leg.from}-${leg.to}-${index}`} className="leg-item">
            <span className="leg-mode" aria-hidden="true">
              <ModeIcon mode={leg.mode} />
            </span>
            <div className="leg-body">
              <div className="leg-route">
                <strong>{leg.from}</strong>
                <ArrowRight size={14} strokeWidth={1.75} aria-hidden="true" />
                <strong>{leg.to}</strong>
              </div>
              <p className="leg-times muted small">
                {formatLegDateTime(leg.depart)} to {formatLegDateTime(leg.arrive)}
                {duration ? ` · ${duration}` : ''}
              </p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export function ReturnBy({ deadline }: { deadline: string }) {
  return (
    <p className="return-callout">
      <Clock size={16} strokeWidth={1.75} aria-hidden="true" />
      <span>
        Return by <strong>{formatLongDate(deadline)}</strong>
      </span>
    </p>
  );
}

export function EstimatePanel({
  estimate,
  heading = 'Your share',
  headingMeta,
  totalLabel = 'Total for you',
  totalSize = 'md',
  caption,
  showBreakdown = true,
  showJourney = false,
  showReturnDeadline = false,
  showBudget = true,
  showSampleNote = false,
  tone = 'pine',
  className,
}: {
  estimate: TripperEstimateView;
  heading?: string;
  headingMeta?: ReactNode;
  totalLabel?: string;
  totalSize?: 'md' | 'lg';
  caption?: string;
  showBreakdown?: boolean;
  showJourney?: boolean;
  showReturnDeadline?: boolean;
  showBudget?: boolean;
  showSampleNote?: boolean;
  tone?: 'pine' | 'default' | 'plain';
  className?: string;
}) {
  const over = estimate.shortfallPaise > 0;
  return (
    <div className={['estimate-panel', `estimate-panel-${tone}`, className ?? ''].filter(Boolean).join(' ')}>
      {heading ? (
        <div className="estimate-head">
          <span className="estimate-heading">{heading}</span>
          {headingMeta}
        </div>
      ) : null}
      <div className={`estimate-total ${totalSize === 'lg' ? 'estimate-total-lg' : ''}`}>
        <span>{totalLabel}</span>
        <strong className={`price ${totalSize === 'lg' ? 'price-lg' : 'price-md'}`}>{formatPaise(estimate.totalPaise)}</strong>
      </div>
      {showBreakdown ? <BreakdownList items={estimate.breakdown} /> : null}
      {showJourney ? (
        <div className="estimate-journey">
          <h4>Travel legs</h4>
          <TravelLegs personal={estimate.personal} />
        </div>
      ) : null}
      {showReturnDeadline ? <ReturnBy deadline={estimate.personal.returnDeadline} /> : null}
      {showBudget ? (
        <div className="budget-block">
          <div className="budget-line">
            <span>Your budget</span>
            <strong className="tabular">{formatPaise(estimate.budgetPaise)}</strong>
          </div>
          <p className={`small budget-status ${over ? 'over-text' : 'ok-text'}`}>
            {over ? `${formatPaise(estimate.shortfallPaise)} over` : `${formatPaise(estimate.budgetLeftPaise)} left`}
          </p>
        </div>
      ) : null}
      {showSampleNote ? <p className="fine-print">Sample rate only. Every price here is fictional.</p> : null}
      {caption ? <p className="fine-print">{caption}</p> : null}
    </div>
  );
}
