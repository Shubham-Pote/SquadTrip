import { describe, expect, test } from 'bun:test';
import { call, createRoom, getRoom, issueInvite, joinRoom, makeTestApp, signIn } from './helpers';

const application = (message = 'I love mountains and would enjoy this trip with you all.') => ({
  application: { message, travelStyle: 'balanced' as const, origin: 'Mumbai' },
});

describe('public trip discovery and join requests', () => {
  test('public visitors get overview details only and requests are visible only to the organiser', async () => {
    const { app } = makeTestApp();
    const host = await signIn(app, 'rahul');
    const applicant = await signIn(app, 'sneha');
    const member = await signIn(app, 'rohan');
    const { roomId } = await createRoom(app, host, { visibility: 'public' });
    const privateRoom = await createRoom(app, host, { creationRequestId: 'private-discovery-test' });
    const invite = await issueInvite(app, host, roomId);
    await joinRoom(app, member, roomId, invite);

    const listing = await call(app, applicant, 'GET', '/rooms/public?details=true');
    expect(listing.data.trips).toHaveLength(1);
    expect(listing.data.trips[0]).toMatchObject({ roomId, organiser: { name: 'Rahul' }, requestStatus: 'none', acceptingRequests: true });
    const publicPath = `/rooms/public/${roomId}`;
    const overview = await call(app, applicant, 'GET', publicPath);
    expect(overview.status).toBe(200);
    for (const field of ['members', 'answers', 'invite', 'events', 'proposal', 'agreement', 'history', 'joinRequests']) expect(overview.data).not.toHaveProperty(field);
    expect((await call(app, applicant, 'GET', `/rooms/public/${privateRoom.roomId}`)).status).toBe(404);
    expect((await call(app, applicant, 'POST', `/rooms/${privateRoom.roomId}/join-requests`, application())).status).toBe(404);

    const path = `/rooms/${roomId}/join-requests`;
    // An application is required before the organiser can review the request.
    const empty = await call(app, applicant, 'POST', path, {});
    expect(empty.status).toBe(400);
    expect(empty.data.error).toBe('validation_error');
    expect((await call(app, applicant, 'POST', path, { application: { message: 'too short' } })).status).toBe(400);
    expect((await call(app, applicant, 'POST', path, { application: { message: 'A proper application message here', travelStyle: 'invalid' } })).status).toBe(400);

    const sent = await call(app, applicant, 'POST', path, application());
    expect(sent.data.status).toBe('pending');
    const requested = await getRoom(app, host, roomId);
    expect(requested.joinRequests).toEqual([{
      userId: 'sneha',
      name: 'Sneha',
      requestedAt: expect.any(String),
      application: { message: 'I love mountains and would enjoy this trip with you all.', travelStyle: 'balanced', origin: 'Mumbai' },
    }]);
    expect((await call(app, applicant, 'POST', path, application('A different message should not replace the first one.'))).data.status).toBe('pending');
    expect((await getRoom(app, host, roomId)).revision).toBe(requested.revision);
    expect((await getRoom(app, member, roomId)).joinRequests).toBeUndefined();
    expect((await call(app, member, 'GET', publicPath)).data.requestStatus).toBe('none');
    expect((await call(app, applicant, 'GET', publicPath)).data.requestStatus).toBe('pending');
    expect(JSON.stringify((await call(app, applicant, 'GET', publicPath)).data)).not.toContain('I love mountains');
    expect((await call(app, applicant, 'GET', `/rooms/${roomId}`)).status).toBe(404);
    expect((await call(app, member, 'POST', `${path}/sneha`, { decision: 'approve' })).status).toBe(403);
    expect((await call(app, host, 'POST', `${path}/sneha`, { decision: 'approve' })).status).toBe(200);
    const joined = await getRoom(app, applicant, roomId);
    expect(joined.members.some((person: { userId: string; replied: boolean }) => person.userId === 'sneha' && !person.replied)).toBe(true);
    expect((await call(app, applicant, 'GET', publicPath)).data.joined).toBe(true);
    expect((await getRoom(app, host, roomId)).joinRequests).toEqual([]);
  });

  test('declines remain private, invite joining clears requests, and concurrent approvals respect capacity', async () => {
    const { app } = makeTestApp();
    const host = await signIn(app, 'rahul');
    const sneha = await signIn(app, 'sneha');
    const rohan = await signIn(app, 'rohan');
    const aditi = await signIn(app, 'aditi');
    const { roomId } = await createRoom(app, host, { visibility: 'public', size: 3 });
    const path = `/rooms/${roomId}/join-requests`;
    await call(app, sneha, 'POST', path, application());
    expect((await call(app, host, 'POST', `${path}/sneha`, { decision: 'decline' })).status).toBe(200);
    expect((await call(app, sneha, 'GET', `/rooms/public/${roomId}`)).data.requestStatus).toBe('declined');
    expect((await call(app, sneha, 'GET', `/rooms/${roomId}`)).status).toBe(404);

    await call(app, rohan, 'POST', path, application());
    const invite = await issueInvite(app, host, roomId);
    expect((await joinRoom(app, rohan, roomId, invite)).status).toBe(200);
    expect((await getRoom(app, host, roomId)).joinRequests).toEqual([]);

    await call(app, aditi, 'POST', path, application());
    const meera = await signIn(app, 'meera');
    await call(app, meera, 'POST', path, application());
    const decisions = await Promise.all([
      call(app, host, 'POST', `${path}/aditi`, { decision: 'approve' }),
      call(app, host, 'POST', `${path}/meera`, { decision: 'approve' }),
    ]);
    expect(decisions.map(result => result.status).sort()).toEqual([200, 409]);
    expect((await getRoom(app, host, roomId)).memberCount).toBe(3);
    expect((await call(app, sneha, 'GET', `/rooms/public/${roomId}`)).data.acceptingRequests).toBe(false);
  });
});
