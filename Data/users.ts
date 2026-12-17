import type { DevUserView } from '../Shared/types';

// Six dev-shim accounts for local sign-in. Real Cognito users replace these at deploy.
export const DEV_USERS: DevUserView[] = [
  { userId: 'rahul', name: 'Rahul' },
  { userId: 'sneha', name: 'Sneha' },
  { userId: 'rohan', name: 'Rohan' },
  { userId: 'aditi', name: 'Aditi' },
  { userId: 'karan', name: 'Karan' },
  { userId: 'meera', name: 'Meera' },
];
