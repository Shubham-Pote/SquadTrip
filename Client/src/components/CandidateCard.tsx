import { useId, useState } from 'react';
import { ChevronDown, Lock } from 'lucide-react';
import type { CandidateView } from '../../../Shared/types';
import { getPackage } from '../../../Data/packages';
import {
  formatDateRange,
  formatPaise,
  modeLabel,
  nightsLabel,
} from '../lib/format';
import { DestinationCover } from './DestinationCover';
import { EstimatePanel, ModeIcon, ReturnBy, TravelLegs } from './EstimatePanel';
import { Button, ToneBadge } from './ui';

type Props = {
  candidate: CandidateView;
  badge?: string;
  badgeTone?: 'best' | 'cheaper' | 'repair' | 'whatif';
  onPropose?: () => void;
  proposeLabel?: string;
  proposing?: boolean;
  proposeDisabledReason?: string;
  compact?: boolean;
};

function PrivateTag() {
  return (
    <span className="private-tag">
      <Lock size={12} strokeWidth={1.75} aria-hidden="true" />
      Private to you
    </span>
  );
}

export function CandidateCard({
  candidate,
  badge,
  badgeTone = 'best',
  onPropose,
  proposeLabel = 'Propose this trip',
  proposing = false,
  proposeDisabledReason,
  compact = false,
}: Props) {
  const [open, setOpen] = useState(false);
  const detailsId = useId();
  const pkg = getPackage(candidate.destinationId);
  const estimate = candidate.callerEstimate;

  return (
    <article className={`candidate-card card candidate-tone-${badgeTone} ${compact ? 'candidate-compact' : ''}`}>
      <div className="candidate-cover-row">
        <DestinationCover
          destinationId={candidate.destinationId}
          name={candidate.destinationName}
          region={pkg?.region}
          size={compact ? 'sm' : 'md'}
          badge={badge ? <ToneBadge tone={badgeTone}>{badge}</ToneBadge> : undefined}
        />
        <div className="price-block">
          <span className="fact-label">Group total</span>
          <strong className="price price-md">{formatPaise(candidate.totalGroupPaise)}</strong>
          <span className="fine-print">fictional sample rates</span>
        </div>
      </div>

      <p className="candidate-tradeoff">{candidate.tradeOff}</p>

      {compact ? (
        <>
          <p className="small muted candidate-compact-facts">
            {formatDateRange(candidate.startDate, candidate.endDate)} · {nightsLabel(candidate.nights)} · {candidate.stayName}
          </p>
          {estimate ? (
            <EstimatePanel
              estimate={estimate}
              heading="Your share"
              headingMeta={<PrivateTag />}
              tone="pine"
              caption="Only you can see this estimate."
            />
          ) : (
            <p className="muted small">Personal estimate appears once you are part of the remaining group.</p>
          )}
        </>
      ) : (
        <>
          <div className="candidate-facts">
            <div>
              <span className="fact-label">Dates</span>
              <strong>{formatDateRange(candidate.startDate, candidate.endDate)}</strong>
              <span className="muted small">{nightsLabel(candidate.nights)}</span>
            </div>
            <div>
              <span className="fact-label">Stay</span>
              <strong>{candidate.stayName}</strong>
            </div>
            <div>
              <span className="fact-label">Shared stay &amp; local travel</span>
              <strong>{formatPaise(candidate.sharedPaise)}</strong>
              <span className="muted small">{formatPaise(candidate.sharedPerPersonPaise)} each</span>
            </div>
            <div>
              <span className="fact-label">Travel by origin</span>
              <div className="travel-list">
                {candidate.travelByOrigin.map((route) => (
                  <span key={route.origin} className="travel-item">
                    <ModeIcon mode={route.mode} />
                    <span>
                      <strong>{route.origin}:</strong> {route.label} <em>{modeLabel(route.mode)}</em>
                    </span>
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

          {estimate ? (
            <EstimatePanel
              estimate={estimate}
              heading="Your share"
              headingMeta={<PrivateTag />}
              tone="pine"
              caption="Only you can see this estimate."
            />
          ) : (
            <p className="muted small">Personal estimate appears once you are part of the remaining group.</p>
          )}

          <div className="candidate-actions">
            <div className="button-row">
              <Button
                variant="secondary"
                size="sm"
                icon={ChevronDown}
                className={open ? 'details-open' : undefined}
                onClick={() => setOpen((value) => !value)}
                aria-expanded={open}
                aria-label={open ? 'Hide details' : 'Show details'}
              >
                {open ? 'Hide details' : 'Details'}
              </Button>
              {onPropose ? (
                <Button
                  variant="primary"
                  onClick={onPropose}
                  loading={proposing}
                  loadingLabel="Proposing…"
                  disabled={Boolean(proposeDisabledReason)}
                  title={proposeDisabledReason}
                >
                  {proposeLabel}
                </Button>
              ) : null}
            </div>
            {proposeDisabledReason ? <p className="fine-print">{proposeDisabledReason}</p> : null}
          </div>

          {open ? (
            <div className="candidate-details" id={detailsId}>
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
                      <span key={`${activity.id}-${tag}`} className="chip chip-subtle">
                        {tag}
                      </span>
                    )),
                  )}
                </div>
              </div>
              {estimate ? (
                <div>
                  <h4>Your journey</h4>
                  <TravelLegs personal={estimate.personal} />
                  <ReturnBy deadline={estimate.personal.returnDeadline} />
                </div>
              ) : null}
            </div>
          ) : null}
        </>
      )}
    </article>
  );
}
