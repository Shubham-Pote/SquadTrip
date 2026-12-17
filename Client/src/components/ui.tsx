import type { ReactNode } from 'react';
import type { RoomStatus } from '../../../Shared/types';

const STATUS_LABEL: Record<RoomStatus, string> = {
  collecting: 'Collecting replies',
  ready: 'Ready to compare',
  voting: 'Voting',
  confirmed: 'Confirmed',
  review: 'Needs review',
};

export function StatusBadge({ status }: { status: RoomStatus }) {
  return <span className={`badge status-${status}`}>{STATUS_LABEL[status]}</span>;
}

export function LoadingBlock({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="loading-block" role="status">
      <span className="spinner" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}

export function ErrorNote({ children }: { children?: ReactNode }) {
  if (!children) return null;
  return (
    <div className="note note-error" role="alert">
      {children}
    </div>
  );
}

export function SuccessNote({ children }: { children?: ReactNode }) {
  if (!children) return null;
  return (
    <div className="note note-success" role="status">
      {children}
    </div>
  );
}

export function InfoNote({ children }: { children?: ReactNode }) {
  if (!children) return null;
  return <div className="note note-info">{children}</div>;
}

export function SectionHeading({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <div className="section-heading">
      <div>
        <h2>{title}</h2>
        {subtitle ? <p className="muted">{subtitle}</p> : null}
      </div>
      {action}
    </div>
  );
}
