import type { Hono } from 'hono';
import { z } from 'zod';
import { DEV_USERS } from '../../../Data/users';
import { DevSignInSchema } from '../../../Shared/schemas';
import { TRAVELLER_PORTRAITS, type ProfileAvatar, type SignInResponse } from '../../../Shared/types';
import type { CognitoAuthResult } from '../auth/cognitoAuth';
import type { AppDeps, AppEnv } from '../context';
import { AppError } from '../lib/errors';
import { parseBody } from './helpers';

const EmailSchema = z.string().trim().email('Enter a valid email address.').max(254);
const CognitoRegisterSchema = z.object({
  name: z.string().trim().min(1, 'Enter your name').max(60, 'Keep the name under 60 characters'),
  username: EmailSchema,
  password: z.string().min(8, 'Use at least 8 characters').max(100),
}).strict();
const CognitoSignInSchema = z.object({
  username: EmailSchema,
  password: z.string().min(1, 'Enter your password').max(100),
}).strict();

function avatarFor(userId: string): ProfileAvatar {
  let hash = 0;
  for (const char of userId) hash = (hash * 31 + char.charCodeAt(0)) % 100000;
  return TRAVELLER_PORTRAITS[hash % TRAVELLER_PORTRAITS.length]!;
}

function authError(error: unknown): never {
  const name = typeof error === 'object' && error !== null ? (error as { name?: unknown }).name : '';
  if (name === 'UsernameExistsException') throw new AppError(409, 'username_taken', 'That email is already registered. Sign in instead.');
  if (name === 'NotAuthorizedException' || name === 'UserNotFoundException') throw new AppError(401, 'invalid_credentials', 'Wrong email or password.');
  if (name === 'InvalidPasswordException' || name === 'InvalidParameterException') throw new AppError(400, 'validation_error', 'Check the submitted fields.');
  throw error;
}

async function completeSignIn(deps: AppDeps, result: CognitoAuthResult, preferredName?: string): Promise<SignInResponse> {
  let profile = await deps.store.getProfile(result.sub);
  if (!profile) {
    const name = (preferredName ?? result.name).trim() || 'Traveller';
    profile = await deps.store.updateProfile(result.sub, name, (draft) => {
      draft.name = name;
      draft.avatarId = avatarFor(result.sub);
    });
  }
  return {
    token: result.token,
    user: { userId: result.sub, name: profile.name, avatarId: profile.avatarId },
    expiresAt: result.expiresAt,
  };
}

/** Cognito-backed equivalents of the local account and demo routes, so the deployed SPA keeps its sign-in UI. */
export function registerCognitoAccountRoutes(app: Hono<AppEnv>, deps: AppDeps): void {
  const auth = deps.cognitoAuth;
  if (!auth) throw new Error('Cognito auth service is not configured.');

  app.post('/api/auth/register', async (c) => {
    c.set('operation', 'registerAccount');
    const body = await parseBody(c, CognitoRegisterSchema);
    try {
      const result = await auth.register({ name: body.name, email: body.username, password: body.password });
      const response = await completeSignIn(deps, result, body.name);
      c.header('Cache-Control', 'no-store');
      return c.json(response, 201);
    } catch (error) {
      authError(error);
    }
  });

  app.post('/api/auth/sign-in', async (c) => {
    c.set('operation', 'signInAccount');
    const body = await parseBody(c, CognitoSignInSchema);
    try {
      const result = await auth.signIn({ email: body.username, password: body.password });
      const response = await completeSignIn(deps, result);
      c.header('Cache-Control', 'no-store');
      return c.json(response);
    } catch (error) {
      authError(error);
    }
  });

  app.get('/api/dev/users', (c) => {
    c.set('operation', 'devUsers');
    return c.json({ users: DEV_USERS });
  });

  app.post('/api/dev/sign-in', async (c) => {
    c.set('operation', 'devSignIn');
    const body = await parseBody(c, DevSignInSchema);
    const devUser = DEV_USERS.find((user) => user.userId === body.userId);
    if (!devUser) throw new AppError(401, 'unknown_user', 'Choose one of the demo accounts.');
    try {
      const result = await auth.demoSignIn(body.userId);
      const response = await completeSignIn(deps, result, devUser.name);
      c.header('Cache-Control', 'no-store');
      return c.json(response);
    } catch (error) {
      authError(error);
    }
  });
}
