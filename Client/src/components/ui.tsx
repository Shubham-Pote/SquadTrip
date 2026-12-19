import {
  cloneElement,
  useEffect,
  useId,
  useRef,
  type CSSProperties,
  type ElementType,
  type HTMLAttributes,
  type ReactElement,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  CircleAlert,
  Info,
  TriangleAlert,
  X,
  type LucideIcon,
} from 'lucide-react';
import type { ProfileAvatar, RoomStatus } from '../../../Shared/types';
import { characterImage } from '../lib/profileArtwork';

/* ---------- Button ---------- */

export type ButtonVariant = 'primary' | 'secondary' | 'subtle' | 'ghost' | 'danger';
export type ButtonSize = 'md' | 'sm';

export type ButtonProps = {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: LucideIcon;
  loading?: boolean;
  loadingLabel?: string;
  children: ReactNode;
  className?: string;
  fullWidth?: boolean;
  to?: string;
  href?: string;
  onClick?: () => void;
  type?: 'button' | 'submit';
  disabled?: boolean;
  title?: string;
  'aria-label'?: string;
  'aria-expanded'?: boolean;
};

function buttonClass(variant: ButtonVariant, size: ButtonSize, className?: string, fullWidth?: boolean) {
  return ['btn', `btn-${variant}`, `btn-${size}`, fullWidth ? 'btn-full' : '', className ?? ''].filter(Boolean).join(' ');
}

export function Button({
  variant = 'secondary',
  size = 'md',
  icon: Icon,
  loading = false,
  loadingLabel,
  children,
  className,
  fullWidth,
  to,
  href,
  onClick,
  type,
  disabled,
  title,
  'aria-label': ariaLabel,
  'aria-expanded': ariaExpanded,
}: ButtonProps) {
  const classes = buttonClass(variant, size, className, fullWidth);
  const content = (
    <>
      {Icon ? <Icon className="btn-icon" size={size === 'sm' ? 16 : 18} strokeWidth={1.75} aria-hidden="true" /> : null}
      <span className="btn-label">{children}</span>
      {loading ? (
        <span className="btn-busy">
          <span className="spinner spinner-sm" aria-hidden="true" />
          <span>{loadingLabel ?? children}</span>
        </span>
      ) : null}
    </>
  );
  if (to !== undefined) {
    return (
      <Link to={to} className={classes} onClick={onClick} title={title} aria-label={ariaLabel}>
        {content}
      </Link>
    );
  }
  if (href !== undefined) {
    return (
      <a href={href} className={classes} onClick={onClick} title={title} aria-label={ariaLabel}>
        {content}
      </a>
    );
  }
  return (
    <button
      type={type ?? 'button'}
      className={classes}
      onClick={onClick}
      disabled={disabled || loading}
      title={title}
      aria-label={ariaLabel}
      aria-expanded={ariaExpanded}
      aria-busy={loading || undefined}
    >
      {content}
    </button>
  );
}

export function IconButton({
  icon: Icon,
  label,
  onClick,
  variant = 'subtle',
  disabled,
  loading,
  title,
  type = 'button',
}: {
  icon: LucideIcon;
  label: string;
  onClick?: () => void;
  variant?: 'subtle' | 'ghost' | 'danger';
  disabled?: boolean;
  loading?: boolean;
  title?: string;
  type?: 'button' | 'submit';
}) {
  return (
    <button
      type={type}
      className={`icon-btn icon-btn-${variant}`}
      aria-label={label}
      title={title ?? label}
      onClick={onClick}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
    >
      {loading ? <span className="spinner spinner-sm" aria-hidden="true" /> : <Icon size={18} strokeWidth={1.75} aria-hidden="true" />}
    </button>
  );
}

/* ---------- Card ---------- */

export type CardTone = 'default' | 'sunk' | 'private' | 'historical' | 'repair' | 'simulation';

export function Card({
  tone = 'default',
  as: Tag = 'section',
  className,
  children,
  ...rest
}: {
  tone?: CardTone;
  as?: ElementType;
  className?: string;
  children: ReactNode;
} & Omit<HTMLAttributes<HTMLElement>, 'children'>) {
  return (
    <Tag className={['card', `card-${tone}`, className ?? ''].filter(Boolean).join(' ')} {...rest}>
      {children}
    </Tag>
  );
}

/* ---------- Badges ---------- */

const STATUS_LABEL: Record<RoomStatus, string> = {
  collecting: 'Collecting replies',
  ready: 'Ready to compare',
  voting: 'Voting',
  confirmed: 'Confirmed',
  review: 'Needs review',
};

export function StatusBadge({ status }: { status: RoomStatus }) {
  return (
    <span className={`badge status-${status}`}>
      <span className="badge-dot" aria-hidden="true" />
      {STATUS_LABEL[status]}
    </span>
  );
}

export type Tone = 'best' | 'cheaper' | 'repair' | 'whatif' | 'historical' | 'neutral';

export function ToneBadge({ tone, children, icon: Icon }: { tone: Tone; children: ReactNode; icon?: LucideIcon }) {
  return (
    <span className={`badge tone-${tone}`}>
      {Icon ? <Icon size={13} strokeWidth={1.75} aria-hidden="true" /> : null}
      {children}
    </span>
  );
}

/* ---------- Notes ---------- */

const NOTE_ICON: Record<'error' | 'success' | 'warning' | 'info', LucideIcon> = {
  error: CircleAlert,
  success: CheckCircle2,
  warning: TriangleAlert,
  info: Info,
};

export function Note({
  variant,
  title,
  items,
  children,
  icon,
  className,
}: {
  variant: 'error' | 'success' | 'warning' | 'info';
  title?: string;
  items?: string[];
  children?: ReactNode;
  icon?: LucideIcon;
  className?: string;
}) {
  const hasItems = Boolean(items && items.length > 0);
  if (!children && !hasItems && !title) return null;
  const Icon = icon ?? NOTE_ICON[variant];
  return (
    <div className={['note', `note-${variant}`, className ?? ''].filter(Boolean).join(' ')} role={variant === 'error' ? 'alert' : 'status'}>
      <Icon className="note-icon" size={18} strokeWidth={1.75} aria-hidden="true" />
      <div className="note-body">
        {title ? <strong className="note-title">{title}</strong> : null}
        {children ? <div className="note-content">{children}</div> : null}
        {hasItems ? (
          <ul className="note-list">
            {items!.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        ) : null}
      </div>
    </div>
  );
}

export function ErrorNote({ children, title }: { children?: ReactNode; title?: string }) {
  if (!children) return null;
  return (
    <Note variant="error" title={title}>
      {children}
    </Note>
  );
}

export function SuccessNote({ children, title }: { children?: ReactNode; title?: string }) {
  if (!children) return null;
  return (
    <Note variant="success" title={title}>
      {children}
    </Note>
  );
}

export function WarningNote({ children, title }: { children?: ReactNode; title?: string }) {
  if (!children) return null;
  return (
    <Note variant="warning" title={title}>
      {children}
    </Note>
  );
}

export function InfoNote({ children, title }: { children?: ReactNode; title?: string }) {
  if (!children) return null;
  return (
    <Note variant="info" title={title}>
      {children}
    </Note>
  );
}

/* ---------- Avatars ---------- */

const AVATAR_TINTS = ['pine', 'sky', 'ochre', 'plum', 'ember', 'teal'] as const;
export type AvatarSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

function avatarTint(name: string): (typeof AVATAR_TINTS)[number] {
  let sum = 0;
  for (let i = 0; i < name.length; i += 1) sum = (sum * 31 + name.charCodeAt(i)) % 9973;
  return AVATAR_TINTS[sum % AVATAR_TINTS.length];
}

export function Avatar({ name, avatarId, size = 'md', className }: { name: string; avatarId?: ProfileAvatar; size?: AvatarSize; className?: string }) {
  if (avatarId) return <img className={['avatar', 'avatar-character', `avatar-${size}`, className ?? ''].filter(Boolean).join(' ')} src={characterImage(avatarId)} alt="" />;
  const initial = name.trim().charAt(0).toUpperCase() || '?';
  return (
    <span className={['avatar', `avatar-${size}`, `avatar-tint-${avatarTint(name)}`, className ?? ''].filter(Boolean).join(' ')} aria-hidden="true">
      {initial}
    </span>
  );
}

export function AvatarStack({ names, max = 4, size = 'sm' }: { names: string[]; max?: number; size?: AvatarSize }) {
  const visible = names.slice(0, max);
  const extra = names.length - visible.length;
  return (
    <span className="avatar-stack" role="img" aria-label={`Travellers: ${names.join(', ')}`}>
      {visible.map((name, index) => (
        <Avatar key={`${name}-${index}`} name={name} size={size} />
      ))}
      {extra > 0 ? (
        <span className={`avatar avatar-${size} avatar-more`} aria-hidden="true">
          +{extra}
        </span>
      ) : null}
    </span>
  );
}

/* ---------- Progress ---------- */

export function ProgressBar({
  value,
  label,
  tone = 'pine',
  className,
}: {
  value: number;
  label: string;
  tone?: 'pine' | 'sky' | 'plum' | 'success' | 'danger' | 'ochre';
  className?: string;
}) {
  const clamped = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div
      className={['progress', `progress-${tone}`, className ?? ''].filter(Boolean).join(' ')}
      role="progressbar"
      aria-label={label}
      aria-valuenow={clamped}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <span style={{ width: `${clamped}%` }} />
    </div>
  );
}

/* ---------- Field ---------- */

type FieldControlProps = {
  id?: string;
  'aria-describedby'?: string;
  'aria-invalid'?: boolean;
};

export function Field({
  label,
  hint,
  error,
  children,
  prefix,
  className,
}: {
  label: string;
  hint?: ReactNode;
  error?: string;
  children: ReactElement;
  prefix?: ReactNode;
  className?: string;
}) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const generated = [hint ? hintId : null, error ? errorId : null].filter(Boolean).join(' ');
  const child = children as ReactElement<FieldControlProps>;
  const mergedDescribedBy = [child.props['aria-describedby'], generated].filter(Boolean).join(' ') || undefined;
  const control = cloneElement(child, {
    id,
    'aria-describedby': mergedDescribedBy,
    'aria-invalid': error ? true : child.props['aria-invalid'],
  });
  return (
    <div className={['field', error ? 'field-invalid' : '', className ?? ''].filter(Boolean).join(' ')}>
      <label htmlFor={id}>{label}</label>
      {prefix ? (
        <div className="input-prefix-wrap">
          <span className="input-prefix" aria-hidden="true">
            {prefix}
          </span>
          {control}
        </div>
      ) : (
        control
      )}
      {hint ? (
        <small id={hintId} className="field-hint">
          {hint}
        </small>
      ) : null}
      {error ? (
        <small id={errorId} className="field-error" role="alert">
          {error}
        </small>
      ) : null}
    </div>
  );
}

/* ---------- Dialog ---------- */

export function Dialog({
  title,
  onClose,
  children,
  footer,
  size = 'md',
  appearance = 'default',
  initialFocus,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  size?: 'sm' | 'md';
  appearance?: 'default' | 'travel' | 'invitation';
  initialFocus?: string;
}) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const restoreRef = useRef<Element | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    restoreRef.current = document.activeElement;
    const panel = panelRef.current;
    if (!panel) return;
    const previousOverflow = document.body.style.overflow;
    const appRoot = document.getElementById('root');
    const previousInert = appRoot?.inert;
    document.body.style.overflow = 'hidden';
    if (appRoot) appRoot.inert = true;
    const tabbable = () => Array.from(panel.querySelectorAll<HTMLElement>(
      'a[href], button, input, select, textarea, [tabindex]',
    )).filter(node => node.tabIndex >= 0 && !node.matches(':disabled') && node.getClientRects().length > 0 &&
      getComputedStyle(node).visibility !== 'hidden');
    const first = panel.querySelector<HTMLElement>(initialFocus ?? '[data-dialog-autofocus]:not([disabled])');
    (first ?? tabbable()[0] ?? panel).focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.key !== 'Tab') return;
      const nodes = tabbable();
      if (nodes.length === 0) {
        event.preventDefault();
        panel.focus();
        return;
      }
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      if (!panel.contains(document.activeElement) || document.activeElement === panel) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      } else if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previousOverflow;
      if (appRoot) appRoot.inert = previousInert ?? false;
      const previous = restoreRef.current;
      if (previous instanceof HTMLElement && document.contains(previous)) previous.focus();
      else document.getElementById('main')?.focus();
    };
  }, [initialFocus]);

  const themed = appearance !== 'default';

  return createPortal(
    <div
      className={`modal-backdrop${themed ? ' travel-backdrop' : ''}${appearance === 'invitation' ? ' invitation-backdrop' : ''}`}
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onCloseRef.current();
      }}
    >
      <div ref={panelRef} className={`modal card dialog dialog-${size}${themed ? ' travel-theme travel-dialog' : ''}${appearance === 'invitation' ? ' invitation-dialog' : ''}`} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1}>
        <div className="dialog-head">
          <h2 id={titleId}>{title}</h2>
          <IconButton icon={X} label="Close dialog" variant="ghost" onClick={() => onCloseRef.current()} />
        </div>
        <div className="dialog-body">{children}</div>
        {footer ? <div className="dialog-footer">{footer}</div> : null}
      </div>
    </div>,
    document.body,
  );
}

/* ---------- Empty state, skeleton, headings, loading ---------- */

export function EmptyState({
  icon: Icon,
  title,
  children,
  actions,
  tone = 'pine',
}: {
  icon: LucideIcon;
  title: string;
  children?: ReactNode;
  actions?: ReactNode;
  tone?: 'pine' | 'sky' | 'ochre' | 'plum' | 'danger' | 'historical';
}) {
  return (
    <div className="empty-state">
      <span className={`empty-icon empty-icon-${tone}`} aria-hidden="true">
        <Icon size={26} strokeWidth={1.75} />
      </span>
      <h2 className="empty-title">{title}</h2>
      {children ? <div className="empty-copy muted">{children}</div> : null}
      {actions ? <div className="button-row empty-actions">{actions}</div> : null}
    </div>
  );
}

export function Skeleton({
  lines = 0,
  block = false,
  circle = false,
  width,
  height,
  className,
}: {
  lines?: number;
  block?: boolean;
  circle?: boolean;
  width?: string;
  height?: string;
  className?: string;
}) {
  if (lines > 0) {
    return (
      <div className={['skeleton-lines', className ?? ''].filter(Boolean).join(' ')} aria-hidden="true">
        {Array.from({ length: lines }).map((_, index) => (
          <span
            key={index}
            className="skeleton skeleton-text"
            style={{ width: index === lines - 1 && lines > 1 ? '62%' : '100%' }}
          />
        ))}
      </div>
    );
  }
  const style: CSSProperties = { width, height };
  return (
    <span
      className={['skeleton', block ? 'skeleton-block' : '', circle ? 'skeleton-circle' : '', className ?? '']
        .filter(Boolean)
        .join(' ')}
      style={style}
      aria-hidden="true"
    />
  );
}

export function SectionHeading({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="section-heading">
      <div>
        <h2>{title}</h2>
        {subtitle ? <p className="muted small">{subtitle}</p> : null}
      </div>
      {action}
    </div>
  );
}

export function LoadingBlock({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="loading-block" role="status">
      <span className="spinner" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}
