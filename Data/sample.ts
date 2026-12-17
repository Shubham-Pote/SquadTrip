import type { Preference } from '../Shared/types';

// Sample scenario used by tests and the demo: six friends from Pune, Mumbai and Delhi, 24-28 Dec.
export const SAMPLE_ROOM = {
  name: 'Winter Escape',
  startDate: '2026-12-24',
  endDate: '2026-12-28',
  size: 6,
  destination: 'Mussoorie',
};

export const SAMPLE_MEMBERS = ['rahul', 'sneha', 'rohan', 'aditi', 'karan', 'meera'];

export const SAMPLE_ANSWERS: Record<string, Preference> = {
  rahul: {
    origin: 'Pune',
    earliestDeparture: '2026-12-24',
    latestReturn: '2026-12-28',
    budgetPaise: 1_000_000, // ₹10,000
    interests: ['mountain-walk', 'bonfire', 'cafe-hopping'],
    firmNeeds: ['no-overnight-bus'],
  },
  sneha: {
    origin: 'Mumbai',
    earliestDeparture: '2026-12-24',
    latestReturn: '2026-12-28',
    budgetPaise: 900_000, // ₹9,000
    interests: ['mountain-walk', 'cafe-hopping', 'local-food'],
    firmNeeds: [],
  },
  rohan: {
    origin: 'Delhi',
    earliestDeparture: '2026-12-24',
    latestReturn: '2026-12-28',
    budgetPaise: 1_000_000, // ₹10,000
    interests: ['mountain-walk', 'sunrise-point', 'stargazing'],
    firmNeeds: ['no-overnight-bus'],
  },
  aditi: {
    origin: 'Pune',
    earliestDeparture: '2026-12-24',
    latestReturn: '2026-12-28',
    budgetPaise: 800_000, // ₹8,000
    interests: ['mountain-walk', 'bonfire', 'stargazing'],
    firmNeeds: [],
  },
  karan: {
    origin: 'Mumbai',
    earliestDeparture: '2026-12-24',
    latestReturn: '2026-12-28',
    budgetPaise: 950_000, // ₹9,500
    interests: ['mountain-walk', 'cafe-hopping', 'local-food'],
    firmNeeds: ['no-late-arrival'],
  },
  meera: {
    origin: 'Delhi',
    earliestDeparture: '2026-12-24',
    latestReturn: '2026-12-28',
    budgetPaise: 950_000, // ₹9,500
    interests: ['mountain-walk', 'sunrise-point', 'local-food'],
    firmNeeds: [],
  },
};
