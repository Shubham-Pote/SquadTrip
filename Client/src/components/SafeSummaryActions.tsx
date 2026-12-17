import { Copy, Share2, Users } from 'lucide-react';
import { Button, Card } from './ui';

export function SafeSummaryActions({
  onCopy,
  onShare,
  disabled = false,
}: {
  onCopy: () => void;
  onShare: () => void;
  disabled?: boolean;
}) {
  return (
    <Card tone="sunk" className="safe-summary-card">
      <div className="shared-label">
        <Users size={14} strokeWidth={1.75} aria-hidden="true" />
        <span>Shared with everyone in the room</span>
      </div>
      <h3>Safe summary</h3>
      <p className="muted small">
        Includes only the shared plan — destination, dates, meeting point, activities and schedule. Never personal
        journeys or costs.
      </p>
      <div className="button-row">
        <Button variant="primary" size="sm" icon={Copy} onClick={onCopy} disabled={disabled}>
          Copy safe summary
        </Button>
        <Button variant="secondary" size="sm" icon={Share2} onClick={onShare} disabled={disabled}>
          Share safe summary
        </Button>
      </div>
    </Card>
  );
}
