import { useState } from 'react';
import type { CandidateView } from '../../../Shared/types';
import { getPackage } from '../../../Data/packages';
import {
  formatDateRange,
  formatDayMonth,
  formatLegDateTime,
  formatPaise,
  modeLabel,
  nightsLabel,
} from '../lib/format';

type Props = {
  candidate: CandidateView;
  badge?: string;
  badgeTone?: 'best' | 'cheaper' | 'repair' | 'whatif';
  onPropose?: () => void;
  proposeLabel?: string;
  proposing?: boolean;
  proposeDisabledReason?: string;
};

export function CandidateCard({
  candidate,
  badge,
  badgeTone = 'best',
  onPropose,
  proposeLabel = 'Propose this trip',
  proposing = false,
  proposeDisabledReason,
}: Props) {
  const [open, setOpen] = useState(false);
  const pkg = getPackage(candidate.destinationId);
  const estimate = candidate.callerEstimate;

  return (
    <article className="candidate-card card">
      <div className="candidate-head">
        <div>
          {badge ? <span className={`badge tone-${badgeTone}`}>{badge}</span> : null}
          <h3 className="candidate-title">{candidate.destinationName}</h3>
          <p className="muted small">{candidate.tradeOff}</p>
        </div>
        <div className="price-block">
          <span className="muted small">Group total</span>
          <strong className="price">{formatPaise(candidate.totalGroupPaise)}</strong>
          <span className="fine-print">fictional sample rates</span>
        </div>
      </div>

      <div className="candidate-facts">
        <div>
          <span className="fact-label">Dates</span>
          <strong>{formatDateRange(candidate.startDate, candidate.endDate)}</strong>
          <span className="muted small"> · {nightsLabel(candidate.nights)}</span>
        </div>
        <div>
          <span className="fact-label">Stay</span>
          <strong>{candidate.stayName}</strong>
        </div>
        <div>
          <span className="fact-label">Shared stay &amp; local travel</span>
          <strong>{formatPaise(candidate.sharedPaise)}</strong>
          <span className="muted small"> · {formatPaise(candidate.sharedPerPersonPaise)} each</span>
        </div>
        <div>
          <span className="fact-label">Travel</span>
          <div className="travel-list">
            {candidate.travelByOrigin.map((route) => (
              <span key={route.origin} className="travel-item">
                <strong>{route.origin}:</strong> {route.label} <em>{modeLabel(route.mode)}</em>
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="activity-block">
        <span className="fact-label">Shared activities</span>
        <div className="chips">
          {candidate.activities.map((activity) => (
            <span key={activity.id} className="chip">
              {activity.name}
            </span>
          ))}
        </div>
      </div>

      <div className="candidate-bottom">
        {estimate ? (
          <div className="estimate-box">
            <div className="estimate-top">
              <span>Your estimate</span>
              <strong>{formatPaise(estimate.totalPaise)}</strong>
            </div>
            <ul className="breakdown">
              {estimate.breakdown.map((item) => (
                <li key={item.label}>
                  <span>{item.label}</span>
                  <span>{formatPaise(item.paise)}</span>
                </li>
              ))}
            </ul>
            <p className="fine-print">
              Your budget: {formatPaise(estimate.budgetPaise)}
              {estimate.shortfallPaise > 0 ? ` · ${formatPaise(estimate.shortfallPaise)} over` : ''}. Only you can see
              this estimate.
            </p>
          </div>
        ) : (
          <p className="muted small">Personal estimate appears once you are part of the remaining group.</p>
        )}

        <div className="candidate-actions">
          <div className="button-row">
            <button type="button" className="btn subtle small" onClick={() => setOpen((value) => !value)}>
              {open ? 'Hide details' : 'Details'}
            </button>
            {onPropose ? (
              <button
                type="button"
                className="btn primary"
                onClick={onPropose}
                disabled={proposing || Boolean(proposeDisabledReason)}
                title={proposeDisabledReason}
              >
                {proposing ? 'Proposing…' : proposeLabel}
              </button>
            ) : null}
          </div>
          {proposeDisabledReason ? <p className="fine-print">{proposeDisabledReason}</p> : null}
        </div>
      </div>

      {open ? (
        <div className="candidate-details">
          {pkg ? (
            <div>
              <h4>
                {pkg.name} <span className="muted small">· {pkg.region}</span>
              </h4>
              <p className="muted small">{pkg.tagline}</p>
              <p className="small">{pkg.description}</p>
            </div>
          ) : null}
          <div>
            <h4>Activity tags</h4>
            <div className="chips">
              {candidate.activities.flatMap((activity) =>
                activity.tags.map((tag) => (
                  <span key={`${activity.id}-${tag}`} className="chip subtle">
                    {tag}
                  </span>
                )),
              )}
            </div>
          </div>
          {estimate ? (
            <div>
              <h4>Your journey</h4>
              <ul className="leg-list">
                {estimate.personal.travelLegs.map((leg, index) => (
                  <li key={index}>
                    <strong>
                      {leg.from} → {leg.to}
                    </strong>{' '}
                    <span className="muted small">
                      {modeLabel(leg.mode)} · {formatLegDateTime(leg.depart)} to {formatLegDateTime(leg.arrive)}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="fine-print">Return by {formatDayMonth(estimate.personal.returnDeadline)}.</p>
            </div>
          ) : null}
        </div>
      ) : null}
    </article>
  );
}
