import { Check } from 'lucide-react';
import type { RoomStatus } from '../../../Shared/types';

const STAGES = [
  { id: 'invite', title: 'Invite and reply' },
  { id: 'compare', title: 'Compare trips' },
  { id: 'vote', title: 'Vote and agree' },
  { id: 'review', title: 'Review and repair' },
  { id: 'itinerary', title: 'Itinerary' },
] as const;

const CURRENT_STAGE: Record<RoomStatus, number> = {
  collecting: 0,
  ready: 1,
  voting: 2,
  review: 3,
  confirmed: 4,
};

export function JourneyRail({
  status,
  hasHistory = false,
  className,
}: {
  status: RoomStatus;
  hasHistory?: boolean;
  className?: string;
}) {
  const current = CURRENT_STAGE[status];
  const activeStage = STAGES[current];
  return (
    <nav className={['journey-rail', className ?? ''].filter(Boolean).join(' ')} aria-label="Trip journey">
      <p className="journey-mobile-text">
        Step {current + 1} of {STAGES.length} · {activeStage.title}
      </p>
      <ol className="journey-list">
        {STAGES.map((stage, index) => {
          const active = index === current;
          const done = index < current && (index !== 3 || hasHistory);
          const skipped = current === 4 && index === 3 && !hasHistory;
          const stateClass = active ? 'is-current' : done ? 'is-done' : skipped ? 'is-skipped' : 'is-future';
          return (
            <li key={stage.id} className={`journey-stage ${stateClass}`} aria-current={active ? 'step' : undefined}>
              <span className="journey-circle" aria-hidden="true">
                {done ? <Check size={15} strokeWidth={2} /> : index + 1}
              </span>
              <span className="journey-label">{stage.title}</span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
