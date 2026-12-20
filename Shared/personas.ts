import type { Preference, TravelStyle } from './types';

// A fun, non-sensitive label derived from a traveller's travel style. The full answers stay private.
export type TravelPersona = { id: string; title: string; tagline: string };

const PERSONAS: Record<TravelStyle, TravelPersona> = {
  budget: { id: 'smart-spender', title: 'Smart Spender', tagline: 'Every rupee works a little harder.' },
  balanced: { id: 'easy-explorer', title: 'Easy Explorer', tagline: 'A little comfort, a little adventure.' },
  comfort: { id: 'cozy-cruiser', title: 'Cozy Cruiser', tagline: 'Restful stays and easy journeys.' },
  experience: { id: 'moment-chaser', title: 'Moment Chaser', tagline: 'Collecting memories over souvenirs.' },
};

export function personaFor(preference: Pick<Preference, 'travelStyle'>): TravelPersona | undefined {
  return preference.travelStyle ? PERSONAS[preference.travelStyle] : undefined;
}
