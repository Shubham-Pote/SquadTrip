import { handle } from '@hono/aws-lambda';
import { createApp } from './app';
import { DynamoStore } from './store/DynamoStore';

const authMode = process.env.AUTH_MODE === 'cognito' ? 'cognito' : 'dev';
if (process.env.AWS_LAMBDA_FUNCTION_NAME && authMode !== 'cognito') {
  throw new Error('AUTH_MODE must be cognito when running on Lambda (dev sign-in shim must not be exposed).');
}

export const app = createApp({
  store: new DynamoStore({ tableName: process.env.TABLE_NAME ?? 'squadtrip' }),
  authMode,
});
export const handler = handle(app);
