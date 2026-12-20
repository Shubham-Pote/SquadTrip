import { describe, expect, test } from 'bun:test';
import { SAMPLE_ROOM } from '../../Data/sample';
import { call, createRoom, getRoom, issueInvite, joinRoom, makeTestApp, signIn } from './helpers';

describe('03 share an invitation and 04 join the room', () => {
  test('tentative and declined replies are organiser-only and never claim seats', async () => {
    const { app } = makeTestApp();
    const host = await signIn(app, 'rahul');
    const guest = await signIn(app, 'sneha');
    const member = await signIn(app, 'rohan');
    const { roomId } = await createRoom(app, host);
    const secret = await issueInvite(app, host, roomId);
    const path = `/rooms/${roomId}`;
    await joinRoom(app, member, roomId, secret);
    const reply = (response: string) => call(app, guest, 'POST', `${path}/rsvp`, { secret, response });
    expect((await reply('approved')).status).toBe(400);
    expect((await reply('maybe')).status).toBe(200);
    expect(await getRoom(app, host, roomId)).toMatchObject({ memberCount: 2, replyCount: 0, inviteReplies: [{ name: 'Sneha', response: 'maybe' }] });
    expect((await getRoom(app, member, roomId)).inviteReplies).toBeUndefined();
    expect((await call(app, guest, 'GET', path)).status).toBe(404);
    expect((await reply('declined')).status).toBe(200);
    expect((await call(app, guest, 'POST', `${path}/invite-preview`, { secret, details: true })).data.response).toBe('declined');
    const fresh = await issueInvite(app, host, roomId);
    expect((await reply('maybe')).status).toBe(403);
    await joinRoom(app, guest, roomId, fresh);
    expect(await getRoom(app, host, roomId)).toMatchObject({ memberCount: 3, inviteReplies: [] });
  });
  test('only the organiser can issue an invite; the secret is returned once and stored hashed', async () => {
    const { app, store } = makeTestApp();
    const rahul = await signIn(app, 'rahul');
    const sneha = await signIn(app, 'sneha');
    const { roomId } = await createRoom(app, rahul);
    const issued = await call(app, rahul, 'POST', `/rooms/${roomId}/invites`);
    expect(issued.status).toBe(201);
    expect(issued.data.secret.length).toBeGreaterThanOrEqual(32);
    expect(issued.data.expiresAt).toBe('2026-12-19T10:00:00.000Z');
    const stored = await store.getRoom(roomId);
    expect(stored?.invite?.hash).not.toBe(issued.data.secret);
    expect(stored?.invite?.hash).toMatch(/^[0-9a-f]{64}$/);

    const joined = await joinRoom(app, sneha, roomId, issued.data.secret);
    expect(joined.status).toBe(200);
    const forbidden = await call(app, sneha, 'POST', `/rooms/${roomId}/invites`);
    expect(forbidden.status).toBe(403);
    expect(forbidden.data.error).toBe('forbidden');
  });

  test('replacing an invite revokes the old secret and preview returns only the room name', async () => {
    const { app } = makeTestApp();
    const rahul = await signIn(app, 'rahul');
    const sneha = await signIn(app, 'sneha');
    const { roomId } = await createRoom(app, rahul);
    const oldSecret = await issueInvite(app, rahul, roomId);
    const oldPreview = await call(app, sneha, 'POST', `/rooms/${roomId}/invite-preview`, { secret: oldSecret });
    expect(oldPreview.status).toBe(200);
    expect(oldPreview.data).toEqual({ name: 'Winter Escape' });
    const details = await call(app, sneha, 'POST', `/rooms/${roomId}/invite-preview`, { secret: oldSecret, details: true });
    expect(details.data).toEqual({ ...SAMPLE_ROOM, host: 'Rahul', memberCount: 1, alreadyMember: false });

    const newSecret = await issueInvite(app, rahul, roomId);
    expect(newSecret).not.toBe(oldSecret);
    const oldAfterReplace = await call(app, sneha, 'POST', `/rooms/${roomId}/invite-preview`, { secret: oldSecret, details: true });
    expect(oldAfterReplace.status).toBe(403);
    expect(oldAfterReplace.data.error).toBe('invite_invalid');
    const oldJoin = await joinRoom(app, sneha, roomId, oldSecret);
    expect(oldJoin.status).toBe(403);
    const newPreview = await call(app, sneha, 'POST', `/rooms/${roomId}/invite-preview`, { secret: newSecret });
    expect(newPreview.status).toBe(200);
    expect(newPreview.data).toEqual({ name: 'Winter Escape' });
    const newJoin = await joinRoom(app, sneha, roomId, newSecret);
    expect(newJoin.status).toBe(200);
    expect(newJoin.data.joined).toBe(true);
  });

  test('unknown room and bad secret produce the same invite_invalid error without leaking room names', async () => {
    const { app } = makeTestApp();
    const rahul = await signIn(app, 'rahul');
    const sneha = await signIn(app, 'sneha');
    const { roomId } = await createRoom(app, rahul);
    await issueInvite(app, rahul, roomId);
    const badSecret = 'x'.repeat(43);
    const wrongSecret = await call(app, sneha, 'POST', `/rooms/${roomId}/invite-preview`, { secret: badSecret });
    expect(wrongSecret.status).toBe(403);
    expect(wrongSecret.data.error).toBe('invite_invalid');
    const unknownRoom = await call(app, sneha, 'POST', '/rooms/rm_0000000000000000/invite-preview', { secret: badSecret });
    expect(unknownRoom.status).toBe(403);
    expect(unknownRoom.data.error).toBe('invite_invalid');
    const unknownJoin = await joinRoom(app, sneha, 'rm_0000000000000000', badSecret);
    expect(unknownJoin.status).toBe(403);
    expect(unknownJoin.data.error).toBe('invite_invalid');
    expect(JSON.stringify(unknownRoom.data)).not.toContain('Winter Escape');
  });

  test('expired invite is rejected on preview and join, and clear errors are returned', async () => {
    const { app, clock } = makeTestApp();
    const rahul = await signIn(app, 'rahul');
    const sneha = await signIn(app, 'sneha');
    const { roomId } = await createRoom(app, rahul);
    const secret = await issueInvite(app, rahul, roomId);
    clock.advance(24 * 60 * 60 * 1000);
    const freshRahul = await signIn(app, 'rahul');
    const freshSneha = await signIn(app, 'sneha');
    const preview = await call(app, freshSneha, 'POST', `/rooms/${roomId}/invite-preview`, { secret });
    expect(preview.status).toBe(403);
    expect(preview.data.error).toBe('invite_expired');
    const join = await joinRoom(app, freshSneha, roomId, secret);
    expect(join.status).toBe(403);
    expect(join.data.error).toBe('invite_expired');
    const room = await getRoom(app, freshRahul, roomId);
    expect(room.inviteActive).toBe(false);
  });

  test('joining twice as the same user keeps one seat and is idempotent even when the room fills', async () => {
    const { app } = makeTestApp();
    const rahul = await signIn(app, 'rahul');
    const sneha = await signIn(app, 'sneha');
    const rohan = await signIn(app, 'rohan');
    const { roomId } = await createRoom(app, rahul, { size: 2 });
    const secret = await issueInvite(app, rahul, roomId);
    const first = await joinRoom(app, sneha, roomId, secret);
    expect(first.status).toBe(200);
    expect(first.data.joined).toBe(true);
    const second = await joinRoom(app, sneha, roomId, secret);
    expect(second.status).toBe(200);
    expect(second.data.joined).toBe(false);
    const room = await getRoom(app, rahul, roomId);
    expect(room.memberCount).toBe(2);
    expect(room.members.map((m: any) => m.userId)).toEqual(['rahul', 'sneha']);
    const full = await joinRoom(app, rohan, roomId, secret);
    expect(full.status).toBe(409);
    expect(full.data.error).toBe('room_full');
    const fullPreview = await call(app, rohan, 'POST', `/rooms/${roomId}/invite-preview`, { secret });
    expect(fullPreview.status).toBe(409);
    expect(fullPreview.data.error).toBe('room_full');
  });

  test('invite closes when the room fills and cannot be issued for a full room', async () => {
    const { app, store } = makeTestApp();
    const rahul = await signIn(app, 'rahul');
    const sneha = await signIn(app, 'sneha');
    const { roomId } = await createRoom(app, rahul, { size: 2 });
    const secret = await issueInvite(app, rahul, roomId);
    await joinRoom(app, sneha, roomId, secret);
    const stored = await store.getRoom(roomId);
    expect(stored?.invite?.closed).toBe(true);
    const room = await getRoom(app, rahul, roomId);
    expect(room.inviteActive).toBe(false);
    expect(room.status).toBe('collecting');
    const reissue = await call(app, rahul, 'POST', `/rooms/${roomId}/invites`);
    expect(reissue.status).toBe(409);
    expect(reissue.data.error).toBe('room_full');
  });

  test('two accounts racing for the last seat: exactly one joins', async () => {
    const { app, store } = makeTestApp();
    const rahul = await signIn(app, 'rahul');
    const sneha = await signIn(app, 'sneha');
    const aditi = await signIn(app, 'aditi');
    const karan = await signIn(app, 'karan');
    const { roomId } = await createRoom(app, rahul, { size: 3 });
    const secret = await issueInvite(app, rahul, roomId);
    await joinRoom(app, sneha, roomId, secret);

    const [a, b] = await Promise.all([joinRoom(app, aditi, roomId, secret), joinRoom(app, karan, roomId, secret)]);
    const statuses = [a.status, b.status].sort();
    expect(statuses).toEqual([200, 409]);
    const winner = a.status === 200 ? a : b;
    const loser = a.status === 200 ? b : a;
    expect(winner.data.joined).toBe(true);
    expect(loser.data.error).toBe('room_full');
    const stored = await store.getRoom(roomId);
    expect(stored?.members.length).toBe(3);
    const members = stored?.members ?? [];
    expect(members.filter((id) => id === 'aditi').length + members.filter((id) => id === 'karan').length).toBe(1);
  });

  test('a join with bad input is rejected with 400 validation_error', async () => {
    const { app } = makeTestApp();
    const rahul = await signIn(app, 'rahul');
    const sneha = await signIn(app, 'sneha');
    const { roomId } = await createRoom(app, rahul);
    await issueInvite(app, rahul, roomId);
    const res = await call(app, sneha, 'POST', `/rooms/${roomId}/join`, { secret: 'short' });
    expect(res.status).toBe(400);
    const preview = await call(app, sneha, 'POST', `/rooms/${roomId}/invite-preview`, { secret: '' });
    expect(preview.status).toBe(400);
  });
});
