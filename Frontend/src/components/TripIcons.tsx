import type { ReactNode, SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement> & { size?: number };

// Decorative by default. The enclosing control supplies the accessible name.
function icon(drawing: ReactNode) {
  return function TripIcon({ size = 24, ...props }: IconProps) {
    return <svg viewBox="0 0 24 24" width={size} height={size} fill="none"
      stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round"
      aria-hidden="true" focusable="false" {...props}>{drawing}</svg>;
  };
}

export const Luggage = icon(<>
  <rect x="3" y="7" width="18" height="14" rx="3.5" fill="currentColor" fillOpacity=".14"/>
  <path d="M9 7V5q0-2 2-2h2q2 0 2 2v2M7.5 7v14M16.5 7v14M10.8 12l2.4-1"/>
</>);
export const Calendar = icon(<>
  <rect x="2.5" y="4.5" width="19" height="17" rx="4"/>
  <path d="M3 10h18V8q0-3-3-3H6Q3 5 3 8Z" fill="currentColor" fillOpacity=".25" stroke="none"/>
  <path d="M7.5 2.5V7m9-4.5V7M3 10h18m-12.5 5.5 2.3 2.2 4.7-4.4"/>
</>);
export const Squad = icon(<>
  <circle cx="9" cy="7.5" r="4" fill="currentColor" fillOpacity=".2"/>
  <path d="M2 20c0-4 3-6 7-6s7 2 7 6Z" fill="currentColor" fillOpacity=".16"/>
  <path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14.5q4 1 4 5H20"/>
</>);
export const Lock = icon(<>
  <path d="M7 10V7a5 5 0 0 1 10 0v3"/>
  <rect x="4" y="10" width="16" height="12" rx="3.5" fill="currentColor" fillOpacity=".18"/>
  <path d="M12 15v2.5" strokeWidth="2.6"/>
</>);
export const Globe = icon(<>
  <circle cx="12" cy="12" r="9.5"/>
  <g transform="rotate(24 12 12)">
    <ellipse cx="12" cy="12" rx="4" ry="9.5" fill="currentColor" fillOpacity=".15"/>
    <path d="M3 12q9 3 18 0"/>
  </g>
</>);
export const Search = icon(<>
  <circle cx="10" cy="10" r="7.5" fill="currentColor" fillOpacity=".12"/>
  <path d="M6.5 10a3.5 3.5 0 0 1 3-3.5" opacity=".7"/>
  <path d="m16 16 5.5 5.5" strokeWidth="2.7"/>
</>);
export const Refresh = icon(<>
  <path d="M3 11a9 9 0 0 1 16.8-3.5M21 13a9 9 0 0 1-16.8 3.5"/>
  <path d="m20 3 .3 5.5-5.5-.3M4 21l-.3-5.5 5.5.3"/>
</>);
export const SignOut = icon(<>
  <path d="M11 3H6Q3 3 3 6v12q0 3 3 3h5M10 12h12m-5-5 5 5-5 5"/>
</>);
export const Link = icon(<path d="m9 15 6-6m-4-2 2.5-2.5a4.25 4.25 0 0 1 6 6L17 13m-4 4-2.5 2.5a4.25 4.25 0 0 1-6-6L7 11"/>);

const arrow = <path d="M3 12h17M13 5l8 7-8 7" strokeWidth="2.3"/>;
export const ArrowRight = icon(arrow);
export const ArrowLeft = icon(<g transform="rotate(180 12 12)">{arrow}</g>);
export const Plus = icon(<path d="M4 12h16M12 4v16" strokeWidth="2.5"/>);
export const Minus = icon(<path d="M4 12h16" strokeWidth="2.5"/>);
export const Close = icon(<path d="m5.5 5.5 13 13m0-13-13 13" strokeWidth="2.3"/>);
export const Check = icon(<path d="m3.5 12 5.5 5.5L20.5 6" strokeWidth="2.5"/>);
export const Pencil = icon(<path d="m4 15 12-12q1-1 2 0l3 3q1 1 0 2L9 20l-6 1Zm9-9 5 5"/>);

const Caret = icon(<path d="m9 5 7.5 7L9 19" strokeWidth="2.5"/>);
export function Chevron({ orientation = "right", disabled, ...props }: IconProps & {
  orientation?: "left" | "right" | "up" | "down"; disabled?: boolean;
}) {
  const angle = { right: 0, down: 90, left: 180, up: 270 }[orientation];
  return <Caret {...props} style={{ rotate: angle + "deg", ...props.style }}/>;
}
