import type { ReactNode } from 'react';
import { getPackage } from '../../../Data/packages';

function CoverMotif({ id }: { id: string }) {
  const common = {
    className: 'cover-art',
    viewBox: '0 0 480 160',
    preserveAspectRatio: 'xMidYMid slice',
    'aria-hidden': true,
    focusable: false,
  } as const;

  switch (id) {
    case 'mussoorie':
      return (
        <svg {...common}>
          <path
            d="M0 132 L54 92 L96 118 L152 64 L214 120 L268 88 L332 128 L398 84 L480 122 L480 160 L0 160 Z"
            fill="currentColor"
            fillOpacity="0.16"
          />
          <path
            d="M0 144 L70 112 L128 136 L196 96 L262 140 L338 106 L410 136 L480 108"
            fill="none"
            stroke="currentColor"
            strokeOpacity="0.55"
            strokeWidth="1.5"
          />
          <path
            d="M52 152 l8 -18 l8 18 M60 140 v14 M420 152 l8 -18 l8 18 M428 140 v14"
            fill="none"
            stroke="currentColor"
            strokeOpacity="0.4"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'rishikesh':
      return (
        <svg {...common}>
          <path
            d="M-20 36 C 90 92, 170 28, 270 78 S 420 132, 500 70"
            fill="none"
            stroke="currentColor"
            strokeOpacity="0.48"
            strokeWidth="2"
          />
          <path
            d="M-20 62 C 100 116, 180 52, 280 100 S 430 146, 500 96"
            fill="none"
            stroke="currentColor"
            strokeOpacity="0.36"
            strokeWidth="1.5"
          />
          <path
            d="M-20 92 C 110 140, 200 82, 296 124 S 430 152, 500 122"
            fill="none"
            stroke="currentColor"
            strokeOpacity="0.28"
            strokeWidth="1.5"
          />
        </svg>
      );
    case 'jaipur':
      return (
        <svg {...common}>
          <circle cx="386" cy="42" r="26" fill="currentColor" fillOpacity="0.18" />
          <circle cx="386" cy="42" r="40" fill="none" stroke="currentColor" strokeOpacity="0.32" />
          <path d="M0 108 H480" stroke="currentColor" strokeOpacity="0.3" />
          <path
            d="M24 160 V116 A26 26 0 0 1 76 116 V160 M92 160 V116 A26 26 0 0 1 144 116 V160 M160 160 V116 A26 26 0 0 1 212 116 V160 M228 160 V116 A26 26 0 0 1 280 116 V160 M296 160 V116 A26 26 0 0 1 348 116 V160"
            fill="none"
            stroke="currentColor"
            strokeOpacity="0.42"
            strokeWidth="2"
          />
        </svg>
      );
    case 'manali':
      return (
        <svg {...common}>
          <path
            d="M0 150 L70 92 L112 116 L186 44 L252 122 L316 80 L392 138 L480 96 L480 160 L0 160 Z"
            fill="currentColor"
            fillOpacity="0.14"
          />
          <path
            d="M0 150 L70 92 L112 116 L186 44 L252 122 L316 80 L392 138 L480 96"
            fill="none"
            stroke="currentColor"
            strokeOpacity="0.5"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path
            d="M164 66 L186 44 L208 66 M180 54 L188 64 L197 52 M298 94 L316 80 L334 94"
            fill="none"
            stroke="currentColor"
            strokeOpacity="0.5"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'goa':
      return (
        <svg {...common}>
          <circle cx="300" cy="92" r="34" fill="currentColor" fillOpacity="0.2" />
          <path d="M0 104 H480" stroke="currentColor" strokeWidth="1.5" strokeOpacity="0.4" />
          <path
            d="M0 124 C 60 108, 120 140, 180 124 S 300 108, 360 124 S 440 140, 480 124"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeOpacity="0.45"
          />
          <path
            d="M0 144 C 70 128, 130 156, 200 140 S 330 128, 400 144 S 460 152, 480 144"
            fill="none"
            stroke="currentColor"
            strokeOpacity="0.32"
            strokeWidth="1.5"
          />
        </svg>
      );
    default:
      return (
        <svg {...common}>
          <path
            d="M-20 60 C 90 20, 180 100, 280 60 S 430 20, 500 64 M-20 92 C 100 52, 190 130, 290 90 S 440 56, 500 100 M-20 124 C 110 84, 200 160, 300 120 S 450 88, 500 132"
            fill="none"
            stroke="currentColor"
            strokeOpacity="0.4"
            strokeWidth="1.5"
          />
        </svg>
      );
  }
}

export function DestinationCover({
  destinationId,
  name,
  region,
  badge,
  meta,
  children,
  size = 'md',
  titleAs = 'h3',
  className,
}: {
  destinationId: string;
  name: string;
  region?: string;
  badge?: ReactNode;
  meta?: ReactNode;
  children?: ReactNode;
  size?: 'sm' | 'md' | 'hero';
  titleAs?: 'h2' | 'h3';
  className?: string;
}) {
  const pkg = getPackage(destinationId);
  const id = pkg ? destinationId : 'default';
  const resolvedRegion = region ?? pkg?.region;
  const TitleTag = titleAs;
  return (
    <div className={['cover', `cover-${id}`, `cover-${size}`, className ?? ''].filter(Boolean).join(' ')}>
      <CoverMotif id={id} />
      <div className="cover-content">
        {badge ? <div className="cover-badge">{badge}</div> : null}
        {resolvedRegion ? <p className="eyebrow cover-overline">{resolvedRegion}</p> : null}
        <TitleTag className="cover-title">{name}</TitleTag>
        {meta ? <div className="cover-meta">{meta}</div> : null}
        {children}
      </div>
    </div>
  );
}
