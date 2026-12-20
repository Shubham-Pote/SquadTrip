import { randomUUID } from 'node:crypto';
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import type { AppDeps, AppEnv } from './context';
import { requireAuth, resolveDeps } from './context';
import { AppError } from './lib/errors';
import type { LogEntry } from './lib/logging';
import { registerAccountRoutes } from './routes/accounts';
import { registerCognitoAccountRoutes } from './routes/cognitoAccounts';
import { registerDevRoutes } from './routes/dev';
import { registerInviteRoutes } from './routes/invites';
import { registerLeaveRoutes } from './routes/leave';
import { registerLocationRoutes } from './routes/locations';
import { registerMeRoutes } from './routes/me';
import { registerPreferenceRoutes } from './routes/preferences';
import { registerPreviewRoutes } from './routes/preview';
import { registerProposalRoutes } from './routes/proposals';
import { registerRoomRoutes } from './routes/rooms';
import { registerVoteRoutes } from './routes/votes';

/** Route-level operation name derived from method + path shape; never logs raw room IDs. */
function deriveOperation(method: string, path: string): string {
  const parts = path.split('?')[0].split('/').filter(Boolean);
  if (parts[0] !== 'api') return 'notFound';
  const rest = parts.slice(1);
  const m = method.toUpperCase();
  if (rest[0] === 'dev') {
    if (rest[1] === 'users' && m === 'GET' && rest.length === 2) return 'devUsers';
    if (rest[1] === 'sign-in' && m === 'POST' && rest.length === 2) return 'devSignIn';
  }
  if (rest[0] === 'auth' && rest.length === 2 && m === 'POST') {
    if (rest[1] === 'register') return 'registerAccount';
    if (rest[1] === 'sign-in') return 'signInAccount';
  }
  if (rest.length === 1 && rest[0] === 'me' && m === 'GET') return 'getMe';
  if (rest.length === 1 && rest[0] === 'destinations' && m === 'GET') return 'listDestinations';
  if (rest.length === 1 && rest[0] === 'profile' && m === 'PATCH') return 'patchProfile';
  if (rest.length === 1 && rest[0] === 'rooms') {
    if (m === 'GET') return 'listRooms';
    if (m === 'POST') return 'createRoom';
  }
  if (rest[0] === 'rooms' && rest.length >= 2) {
    if (rest[1] === 'public' && m === 'GET') return rest.length === 2 ? 'listPublicTrips' : 'getPublicTrip';
    if (rest.length === 2 && m === 'GET') return 'getRoom';
    if (rest.length === 2 && m === 'DELETE') return 'deleteRoom';
    if (rest.length === 3 && rest[2] === 'me') {
      if (m === 'GET') return 'getRoomMe';
      if (m === 'PUT') return 'saveRoomMe';
    }
    if (rest.length === 3 && rest[2] === 'invites' && m === 'POST') return 'createInvite';
    if (rest.length === 3 && rest[2] === 'close-seats' && m === 'POST') return 'closeSeats';
    if (rest.length === 3 && rest[2] === 'invite-preview' && m === 'POST') return 'invitePreview';
    if (rest.length === 3 && rest[2] === 'rsvp' && m === 'POST') return 'inviteReply';
    if (rest.length === 3 && rest[2] === 'join' && m === 'POST') return 'joinRoom';
    if (rest.length === 3 && rest[2] === 'join-requests' && m === 'POST') return 'requestToJoin';
    if (rest.length === 4 && rest[2] === 'join-requests' && m === 'POST') return 'decideJoinRequest';
    if (rest.length === 3 && rest[2] === 'preview' && m === 'POST') return 'preview';
    if (rest.length === 3 && rest[2] === 'proposals' && m === 'POST') return 'createProposal';
    if (rest.length === 3 && rest[2] === 'vote' && m === 'PUT') return 'castVote';
    if (rest.length === 3 && rest[2] === 'leave' && m === 'POST') return 'leaveRoom';
    if (rest.length === 5 && rest[2] === 'members' && rest[4] === 'remove' && m === 'POST') return 'removeMember';
  }
  return 'notFound';
}

function isAllowedOrigin(origin: string | undefined, allowedOrigins: string[]): string | undefined {
  if (!origin) return undefined;
  if (allowedOrigins.includes(origin)) return origin;
  try {
    const url = new URL(origin);
    return url.hostname === 'localhost' || url.hostname === '127.0.0.1' ? origin : undefined;
  } catch {
    return undefined;
  }
}

export function createApp(overrides: Partial<AppDeps> = {}): Hono<AppEnv> {
  const deps = resolveDeps(overrides);
  const app = new Hono<AppEnv>();

  // Error mapping runs inside Hono's dispatch, so the logging middleware below sees the final
  // response and the outcome set here.
  app.onError((error, c) => {
    if (error instanceof AppError) {
      c.set('outcome', error.code);
      return new Response(
        JSON.stringify({ error: error.code, message: error.message, ...(error.extra ?? {}) }),
        { status: error.status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } },
      );
    }
    c.set('outcome', 'internal_error');
    return new Response(
      JSON.stringify({ error: 'internal_error', message: 'Something went wrong. Try again.' }),
      { status: 500, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } },
    );
  });

  // Outermost middleware: request ID, structured log and no-store headers.
  app.use('*', async (c, next) => {
    const started = performance.now();
    const requestId = randomUUID();
    c.set('requestId', requestId);
    c.set('operation', deriveOperation(c.req.method, c.req.path));
    await next();
    const status = c.res?.status ?? 404;
    const outcome = c.get('outcome') ?? (status < 400 ? 'ok' : 'error');

    if (c.res) {
      c.res.headers.set('Cache-Control', 'no-store');
      c.res.headers.set('X-Request-Id', requestId);
    }

    const entry: LogEntry = {
      requestId,
      operation: c.get('operation'),
      outcome,
      durationMs: Math.round((performance.now() - started) * 10) / 10,
    };
    const revision = c.get('revision');
    if (typeof revision === 'number') entry.revision = revision;
    deps.logger(entry);
  });

  app.use(
    '/api/*',
    cors({
      origin: (origin) => isAllowedOrigin(origin, deps.allowedOrigins),
      allowHeaders: ['Authorization', 'Content-Type'],
      allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      exposeHeaders: ['X-Request-Id'],
    }),
  );

  if (deps.authMode === 'dev') {
    registerDevRoutes(app, deps);
    registerAccountRoutes(app, deps);
  } else {
    registerCognitoAccountRoutes(app, deps);
  }

  const api = new Hono<AppEnv>();
  api.use('*', requireAuth(deps));
  registerMeRoutes(api, deps);
  registerRoomRoutes(api, deps);
  registerLocationRoutes(api);
  registerInviteRoutes(api, deps);
  registerPreferenceRoutes(api, deps);
  registerPreviewRoutes(api, deps);
  registerProposalRoutes(api, deps);
  registerVoteRoutes(api, deps);
  registerLeaveRoutes(api, deps);
  app.route('/api', api);

  app.notFound((c) => c.json({ error: 'not_found', message: 'Route not found.' }, 404));
  return app;
}

export type { AppDeps, AppEnv };
