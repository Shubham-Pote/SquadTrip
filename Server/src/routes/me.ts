import type { Hono } from 'hono';
import { ProfilePatchSchema } from '../../../Shared/schemas';
import type { CompletedTrip } from '../../../Shared/types';
import type { AppDeps, AppEnv } from '../context';
import { AppError } from '../lib/errors';
import { parseBody, requireMemberRoom } from './helpers';

export function registerMeRoutes(api: Hono<AppEnv>, deps: AppDeps): void {
  api.get('/me', async (c) => {
    c.set('operation', 'getMe');
    const claims = c.get('claims');
    const profile = await deps.store.getProfile(claims.sub);
    c.header('Cache-Control', 'no-store');
    return c.json({ ...(profile ?? { userId: claims.sub, name: claims.name }), scope: claims.scope });
  });

  api.patch('/profile', async (c) => {
    c.set('operation', 'patchProfile');
    const userId = c.get('userId');
    const body = await parseBody(c, ProfilePatchSchema);
    const { completeTripId, ...changes } = body;
    let completedTrip: CompletedTrip | undefined;
    if (completeTripId) {
      const room = await requireMemberRoom(deps.store, completeTripId, userId);
      const agreement = room.agreement;
      if (room.status !== 'confirmed' || !agreement || agreement.endDate >= deps.now().toISOString().slice(0, 10)) {
        throw new AppError(400, 'trip_not_complete', 'Record your adventure after the confirmed trip has ended.');
      }
      completedTrip = {
        roomId: room.roomId, name: room.name, destinationId: agreement.destinationId,
        destinationName: deps.catalogue.packages.find(place => place.id === agreement.destinationId)?.name ?? agreement.destinationId,
        startDate: agreement.startDate, endDate: agreement.endDate,
      };
    }
    const updated = await deps.store.updateProfile(userId, c.get('claims').name, profile => {
      Object.assign(profile, changes);
      if (completedTrip && !profile.completedTrips?.some(trip => trip.roomId === completedTrip.roomId)) {
        profile.completedTrips = [...(profile.completedTrips ?? []), completedTrip];
      }
    });
    c.header('Cache-Control', 'no-store');
    return c.json(updated);
  });
}
