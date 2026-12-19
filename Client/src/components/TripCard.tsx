import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Globe, LockKeyhole, Users } from 'lucide-react';
import type { RoomSummary } from '../../../Shared/types';
import { PACKAGES } from '../../../Data/packages';
import { dayRangeLabel, formatDateRange, formatDateTime, monthLabel } from '../lib/format';
import { ProgressBar, StatusBadge } from './ui';

function destinationCoverClass(destination: string | undefined): string {
  if (!destination) return 'stub-pine';
  const pkg = PACKAGES.find((item) => item.name.toLowerCase() === destination.toLowerCase());
  return pkg ? `stub-${pkg.id}` : 'stub-pine';
}

export function TripCard({ room, featured = false }: { room: RoomSummary; featured?: boolean }) {
  const replyPercent = room.size > 0 ? (room.replyCount / room.size) * 100 : 0;
  const stubClass = featured ? destinationCoverClass(room.destination) : 'stub-pine';
  return (
    <Link to={`/rooms/${room.roomId}`} className="trip-card">
      <div className={`trip-stub ${stubClass}`} aria-hidden="true">
        <span className="trip-stub-month">{monthLabel(room.startDate)}</span>
        <span className="trip-stub-days">{dayRangeLabel(room.startDate, room.endDate)}</span>
      </div>
      <div className="trip-card-body">
        <div className="trip-card-top">
          <div className="trip-card-title">
            <h3>{room.name}</h3>
            <p className="muted small">
              {formatDateRange(room.startDate, room.endDate)}
              {room.destination ? ` · ${room.destination}` : ''}
            </p>
          </div>
          <StatusBadge status={room.status} />
        </div>
        <div className="trip-card-meta">
          <span className="meta-item">
            {room.visibility === 'public' ? <Globe size={14} aria-hidden="true" /> : <LockKeyhole size={14} aria-hidden="true" />}
            {room.visibility === 'public' ? 'Public' : 'Private'}
          </span>
          <span className={`role-chip ${room.role === 'organiser' ? 'role-chip-organiser' : ''}`}>
            {room.role === 'organiser' ? 'Organiser' : 'Member'}
          </span>
          <span className="meta-item">
            <Users size={14} strokeWidth={1.75} aria-hidden="true" />
            {room.memberCount} of {room.size} joined
          </span>
          <span className="meta-item">
            <CheckCircle2 size={14} strokeWidth={1.75} aria-hidden="true" />
            {room.replyCount} of {room.size} replied
          </span>
        </div>
        <ProgressBar value={replyPercent} label={`${room.replyCount} of ${room.size} replied`} tone="pine" />
        <div className="trip-card-bottom">
          <span className="muted small">Updated {formatDateTime(room.updatedAt)}</span>
          <span className="trip-card-go">
            Open trip
            <ArrowRight size={14} strokeWidth={1.75} aria-hidden="true" />
          </span>
        </div>
      </div>
    </Link>
  );
}
