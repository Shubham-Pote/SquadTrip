import { ArrowRight, Check, Minus, Plus } from 'lucide-react';
import type { BaselineSummaryView, CandidateView, ChangeView } from '../../../Shared/types';
import { formatDateRange, formatPaise, travellersLabel } from '../lib/format';
import { Card, ToneBadge } from './ui';

const HIGHLIGHT_CHANGE = /earlier return|later return|cheaper route|different stay/i;

export function BaselineVsRepair({
  baseline,
  proposed,
  travellers,
}: {
  baseline: BaselineSummaryView;
  proposed: CandidateView;
  travellers: number;
}) {
  return (
    <div className="baseline-grid">
      <Card tone="historical" className="baseline-card">
        <ToneBadge tone="historical">Previous agreement · historical</ToneBadge>
        <h3>{baseline.destinationName}</h3>
        <p className="small baseline-sub">
          {formatDateRange(baseline.startDate, baseline.endDate)} · {baseline.stayName}
        </p>
        <dl className="baseline-facts">
          <div>
            <dt>Travellers</dt>
            <dd>{travellersLabel(travellers)}</dd>
          </div>
          <div>
            <dt>Shared stay &amp; local travel</dt>
            <dd>
              {formatPaise(baseline.sharedPaise)}
              <span className="muted"> · {formatPaise(baseline.sharedPerPersonPaise)} each</span>
            </dd>
          </div>
          <div>
            <dt>Group total</dt>
            <dd className="tabular">{formatPaise(baseline.totalGroupPaise)}</dd>
          </div>
        </dl>
        <div className="chips">
          {baseline.activities.map((activity) => (
            <span key={activity} className="chip chip-subtle">
              {activity}
            </span>
          ))}
        </div>
      </Card>

      <Card tone="repair" className="baseline-card">
        <ToneBadge tone="repair">Proposed repair</ToneBadge>
        <h3>{proposed.destinationName}</h3>
        <p className="small baseline-sub">
          {formatDateRange(proposed.startDate, proposed.endDate)} · {proposed.stayName}
        </p>
        <dl className="baseline-facts">
          <div>
            <dt>Travellers</dt>
            <dd>{travellersLabel(travellers)}</dd>
          </div>
          <div>
            <dt>Shared stay &amp; local travel</dt>
            <dd>
              {formatPaise(proposed.sharedPaise)}
              <span className="muted"> · {formatPaise(proposed.sharedPerPersonPaise)} each</span>
            </dd>
          </div>
          <div>
            <dt>Group total</dt>
            <dd className="tabular">{formatPaise(proposed.totalGroupPaise)}</dd>
          </div>
        </dl>
        <div className="chips">
          {proposed.activities.map((activity) => (
            <span key={activity.id} className="chip">
              {activity.name}
            </span>
          ))}
        </div>
      </Card>
    </div>
  );
}

export function ChangeDiff({
  changes,
  retained,
  removed,
  added,
}: {
  changes: ChangeView[];
  retained: string[];
  removed: string[];
  added: string[];
}) {
  return (
    <div className="change-diff">
      {changes.length === 0 ? (
        <p className="muted small">No changes to dates, stay, routes or shared costs.</p>
      ) : (
        <ul className="change-list">
          {changes.map((change) => {
            const highlight = HIGHLIGHT_CHANGE.test(change.label);
            return (
              <li key={change.label} className={`change-row ${highlight ? 'highlight' : ''}`}>
                <strong className="change-label">{change.label}</strong>
                <span className="change-before">
                  <span className="change-mobile-label">Before</span>
                  {change.before}
                </span>
                <ArrowRight className="change-arrow" size={16} strokeWidth={1.75} aria-hidden="true" />
                <span className="change-after">
                  <span className="change-mobile-label">After</span>
                  {change.after}
                </span>
              </li>
            );
          })}
        </ul>
      )}

      {retained.length > 0 ? (
        <div className="activity-block">
          <span className="fact-label">Kept from the previous plan</span>
          <div className="chips">
            {retained.map((activity) => (
              <span key={activity} className="chip chip-kept">
                <Check size={13} strokeWidth={2} aria-hidden="true" />
                {activity}
              </span>
            ))}
          </div>
        </div>
      ) : null}

      {removed.length > 0 ? (
        <div className="activity-block">
          <span className="fact-label">No longer included</span>
          <div className="chips">
            {removed.map((activity) => (
              <span key={activity} className="chip chip-removed">
                <Minus size={13} strokeWidth={2} aria-hidden="true" />
                {activity}
              </span>
            ))}
          </div>
        </div>
      ) : null}

      {added.length > 0 ? (
        <div className="activity-block">
          <span className="fact-label">New activities</span>
          <div className="chips">
            {added.map((activity) => (
              <span key={activity} className="chip chip-added">
                <Plus size={13} strokeWidth={2} aria-hidden="true" />
                {activity}
              </span>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
