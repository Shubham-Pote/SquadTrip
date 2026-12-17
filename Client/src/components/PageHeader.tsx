import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

export function PageHeader({
  back,
  eyebrow,
  title,
  badge,
  meta,
  actions,
}: {
  back?: { to: string; label: string };
  eyebrow?: ReactNode;
  title: string;
  badge?: ReactNode;
  meta?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="page-header">
      <div className="page-header-main">
        {back ? (
          <Link className="back-link" to={back.to}>
            <ArrowLeft size={16} strokeWidth={1.75} aria-hidden="true" />
            <span>{back.label}</span>
          </Link>
        ) : null}
        {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
        <div className="page-title-row">
          <h1>{title}</h1>
          {badge}
        </div>
        {meta ? <p className="page-meta">{meta}</p> : null}
      </div>
      {actions ? <div className="page-actions">{actions}</div> : null}
    </header>
  );
}
