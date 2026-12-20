import { handle } from '@hono/aws-lambda';
import { createApp } from './app';
import { CognitoAuth } from './auth/cognitoAuth';
import { DynamoStore } from './store/DynamoStore';

const authMode = process.env.AUTH_MODE === 'cognito' ? 'cognito' : 'dev';
if (process.env.AWS_LAMBDA_FUNCTION_NAME && authMode !== 'cognito') {
  throw new Error('AUTH_MODE must be cognito when running on Lambda (dev sign-in shim must not be exposed).');
}

const cognitoAuth = authMode === 'cognito'
  ? new CognitoAuth({
      region: process.env.COGNITO_REGION ?? process.env.AWS_REGION ?? 'ap-south-1',
      userPoolId: process.env.COGNITO_USER_POOL_ID ?? '',
      clientId: process.env.COGNITO_CLIENT_ID ?? '',
      demoPassword: process.env.COGNITO_DEMO_PASSWORD ?? '',
    })
  : undefined;

export const app = createApp({
  store: new DynamoStore({ tableName: process.env.TABLE_NAME ?? 'squadtrip' }),
  authMode,
  cognitoAuth,
});
export const handler = handle(app);
