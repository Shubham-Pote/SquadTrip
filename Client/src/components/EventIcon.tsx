import {
  BadgeCheck,
  CheckCircle2,
  Compass,
  FileText,
  History,
  MailPlus,
  MessageSquareWarning,
  SlidersHorizontal,
  TriangleAlert,
  UserMinus,
  UserPlus,
  type LucideIcon,
} from 'lucide-react';

type EventTone = 'pine' | 'sky' | 'ochre' | 'plum' | 'success' | 'ember' | 'danger' | 'historical';

const EVENT_MAP: Record<string, { icon: LucideIcon; tone: EventTone }> = {
  room_created: { icon: Compass, tone: 'pine' },
  member_joined: { icon: UserPlus, tone: 'sky' },
  invite_created: { icon: MailPlus, tone: 'sky' },
  preferences_updated: { icon: SlidersHorizontal, tone: 'pine' },
  proposal_created: { icon: FileText, tone: 'plum' },
  vote_approved: { icon: CheckCircle2, tone: 'success' },
  vote_changes_requested: { icon: MessageSquareWarning, tone: 'ember' },
  agreement_accepted: { icon: BadgeCheck, tone: 'success' },
  review_started: { icon: TriangleAlert, tone: 'danger' },
  member_left: { icon: UserMinus, tone: 'historical' },
  member_removed: { icon: UserMinus, tone: 'ember' },
};

export function EventIcon({ type }: { type: string }) {
  const entry = EVENT_MAP[type] ?? { icon: History, tone: 'historical' as EventTone };
  const Icon = entry.icon;
  return (
    <span className={`event-icon event-icon-${entry.tone}`} aria-hidden="true">
      <Icon size={16} strokeWidth={1.75} />
    </span>
  );
}

export function eventTone(type: string): EventTone {
  return EVENT_MAP[type]?.tone ?? 'historical';
}
