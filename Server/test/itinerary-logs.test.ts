import { describe, expect, test } from 'bun:test';
import { SAMPLE_ANSWERS } from '../../Data/sample';
import {
  approveAll,
  call,
  confirmBestComparePlan,
  createRoom,
  getRoom,
  issueInvite,
  joinRoom,
  makeTestApp,
  previewCall,
  savePreference,
  setupSampleRoom,
  signIn,
} from './helpers';

describe('10 final itinerary privacy and log hygiene', () => {
  test('same room URL returns matching shared content; personal journeys differ and stay caller-only', async () => {
    const { app, clock } = makeTestApp();
    const { roomId, tokens } = await setupSampleRoom(app);
    await confirmBestComparePlan(app, tokens, roomId);

    const rahulRoomRes = await call(app, tokens.rahul, 'GET', `/rooms/${roomId}`);
    const snehaRoomRes = await call(app, tokens.sneha, 'GET', `/rooms/${roomId}`);
    expect(rahulRoomRes.status).toBe(200);
    expect(snehaRoomRes.status).toBe(200);
    expect(rahulRoomRes.response.headers.get('Cache-Control')).toBe('no-store');
    expect(snehaRoomRes.response.headers.get('Cache-Control')).toBe('no-store');
    const rahulRoom = rahulRoomRes.data;
    const snehaRoom = snehaRoomRes.data;
    expect(rahulRoom.status).toBe('confirmed');
    expect(rahulRoom.agreement).toEqual(snehaRoom.agreement);
    expect(rahulRoom.agreement.destinationName).toBe('Mussoorie');
    expect(rahulRoom.agreement.startDate).toBe('2026-12-24');
    expect(rahulRoom.agreement.endDate).toBe('2026-12-28');
    expect(rahulRoom.agreement.shared.approvals).toBe(6);
    expect(rahulRoom.agreement.shared.activities).toEqual([
      'Mountain walk to Gun Hill',
      'Sunrise at George Everest',
      'Bonfire & stargazing night',
      'Mall Road cafe crawl',
    ]);
    expect(rahulRoom.agreement.shared.meetingPoint).toBe('Dehradun railway station, main exit');
    expect(rahulRoom.agreement.shared.schedule.length).toBe(5);
    expect(rahulRoom.events).toEqual(snehaRoom.events);
    expect(rahulRoom.myVote).toMatchObject({ decision: 'approve' });
    expect(snehaRoom.myVote).toMatchObject({ decision: 'approve' });
    expect(rahulRoom.approvalCount).toBe(6);

    for (const room of [rahulRoom, snehaRoom]) {
      const text = JSON.stringify(room);
      for (const forbidden of ['answers', 'perPersonPaise', 'personal', '"plan"', 'budgetPaise', '900000', '1000000', '880000', '720000', 'hash']) {
        expect(text).not.toContain(forbidden);
      }
      expect(room.invite).toBeUndefined();
    }

    const rahulMeRes = await call(app, tokens.rahul, 'GET', `/rooms/${roomId}/me`);
    const snehaMeRes = await call(app, tokens.sneha, 'GET', `/rooms/${roomId}/me`);
    expect(rahulMeRes.status).toBe(200);
    expect(snehaMeRes.status).toBe(200);
    expect(rahulMeRes.response.headers.get('Cache-Control')).toBe('no-store');
    expect(snehaMeRes.response.headers.get('Cache-Control')).toBe('no-store');
    const rahulMe = rahulMeRes.data;
    const snehaMe = snehaMeRes.data;

    expect(rahulMe.agreement.totalPaise).toBe(720_000);
    expect(snehaMe.agreement.totalPaise).toBe(880_000);
    expect(rahulMe.agreement.personal.userId).toBe('rahul');
    expect(snehaMe.agreement.personal.userId).toBe('sneha');
    expect(rahulMe.agreement.personal.travelLegs).toHaveLength(2);
    expect(snehaMe.agreement.personal.travelLegs).toHaveLength(2);
    expect(rahulMe.agreement.personal.travelLegs[0]).toMatchObject({
      from: 'Pune',
      to: 'Dehradun',
      depart: '2026-12-24T08:00',
      arrive: '2026-12-24T10:30',
      mode: 'flight',
    });
    expect(snehaMe.agreement.personal.travelLegs[0]).toMatchObject({
      from: 'Mumbai',
      to: 'Dehradun',
      depart: '2026-12-24T16:00',
      arrive: '2026-12-25T09:00',
      mode: 'train',
    });
    expect(rahulMe.agreement.personal.travelLegs[1]).toMatchObject({
      from: 'Dehradun',
      to: 'Pune',
      depart: '2026-12-28T13:00',
      arrive: '2026-12-28T15:30',
      mode: 'flight',
    });
    expect(snehaMe.agreement.personal.travelLegs[1]).toMatchObject({
      from: 'Dehradun',
      to: 'Mumbai',
      depart: '2026-12-28T12:00',
      arrive: '2026-12-28T21:00',
      mode: 'train',
    });
    expect(rahulMe.agreement.personal.returnDeadline).toBe('2026-12-28');
    expect(snehaMe.agreement.personal.returnDeadline).toBe('2026-12-28');
    expect(rahulMe.agreement.breakdown.map((b: any) => b.paise)).toEqual([260_000, 340_000, 120_000]);
    expect(snehaMe.agreement.breakdown.map((b: any) => b.paise)).toEqual([260_000, 500_000, 120_000]);
    expect(JSON.stringify(rahulMe.agreement.personal)).not.toContain('Mumbai');
    expect(JSON.stringify(snehaMe.agreement.personal)).not.toContain('Pune');
    expect(rahulMe.preference.origin).toBe('Pune');
    expect(rahulMe.preference.budgetPaise).toBe(1_000_000);
    expect(snehaMe.preference.origin).toBe('Mumbai');
    expect(snehaMe.preference.budgetPaise).toBe(900_000);

    // Neither personal response leaks the other's budget or journey.
    const rahulText = JSON.stringify(rahulMe);
    const snehaText = JSON.stringify(snehaMe);
    expect(rahulText).not.toContain('"budgetPaise":900000');
    expect(rahulText).not.toContain('880000');
    expect(rahulText).not.toContain('Mumbai');
    expect(snehaText).not.toContain('"budgetPaise":1000000');
    expect(snehaText).not.toContain('720000');
    expect(snehaText).not.toContain('Pune');
    expect(rahulMe).not.toHaveProperty('answers');
    expect(rahulMe).not.toHaveProperty('perPersonPaise');

    // Token expiry is checked on every read.
    clock.advance(13 * 60 * 60 * 1000);
    expect((await call(app, tokens.rahul, 'GET', `/rooms/${roomId}`)).status).toBe(401);
    expect((await call(app, tokens.rahul, 'GET', `/rooms/${roomId}/me`)).status).toBe(401);
  });

  test('structured logs carry only requestId, operation, timing, revision and outcome', async () => {
    const { app, logs } = makeTestApp();
    const rahul = await signIn(app, 'rahul');
    const sneha = await signIn(app, 'sneha');
    const rohan = await signIn(app, 'rohan');
    const { roomId } = await createRoom(app, rahul);
    const secret = await issueInvite(app, rahul, roomId);
    const secret2 = await issueInvite(app, rahul, roomId);
    expect(await joinRoom(app, sneha, roomId, secret2)).toMatchObject({ status: 200 });
    expect(await joinRoom(app, rohan, roomId, secret2)).toMatchObject({ status: 200 });
    expect((await savePreference(app, rahul, roomId, SAMPLE_ANSWERS.rahul)).status).toBe(200);
    expect((await savePreference(app, sneha, roomId, SAMPLE_ANSWERS.sneha)).status).toBe(200);
    expect((await savePreference(app, rohan, roomId, SAMPLE_ANSWERS.rohan)).status).toBe(200);

    // Make a few error outcomes: unauthorized, forbidden, stale revision.
    const unauthorized = await call(app, null, 'GET', `/rooms/${roomId}`);
    expect(unauthorized.status).toBe(401);
    const forbidden = await call(app, sneha, 'POST', `/rooms/${roomId}/invites`);
    expect(forbidden.status).toBe(403);
    const room = await getRoom(app, rahul, roomId);
    const stale = await previewCall(app, rahul, roomId, { expectedRevision: room.revision - 1, kind: 'compare' });
    expect(stale.status).toBe(409);
    const validPreview = await previewCall(app, rahul, roomId, { expectedRevision: room.revision, kind: 'compare' });
    expect(validPreview.status).toBe(200);

    for (const entry of logs) {
      expect(Object.keys(entry).sort()).toEqual(
        expect.arrayContaining(['durationMs', 'operation', 'outcome', 'requestId']),
      );
      for (const key of Object.keys(entry)) {
        expect(['requestId', 'operation', 'outcome', 'durationMs', 'revision']).toContain(key);
      }
      expect(typeof entry.requestId).toBe('string');
      expect(entry.requestId.length).toBeGreaterThan(10);
      expect(typeof entry.operation).toBe('string');
      expect(entry.operation).not.toBe('unknown');
      expect(typeof entry.outcome).toBe('string');
      expect(typeof entry.durationMs).toBe('number');
      expect(entry.durationMs).toBeGreaterThanOrEqual(0);
      if (entry.revision !== undefined) expect(typeof entry.revision).toBe('number');
    }
    const serialized = JSON.stringify(logs);
    for (const forbiddenText of [
      rahul,
      sneha,
      rohan,
      secret,
      secret2,
      'Bearer',
      'Winter Escape',
      'Rahul',
      'Sneha',
      'Rohan',
      'Mussoorie',
      '900000',
      '1000000',
      '49600',
      'Authorization',
    ]) {
      expect(serialized).not.toContain(forbiddenText);
    }
    const outcomes = new Set(logs.map((entry) => entry.outcome));
    expect(outcomes.has('ok')).toBe(true);
    expect(outcomes.has('unauthorized')).toBe(true);
    expect(outcomes.has('forbidden')).toBe(true);
    expect(outcomes.has('stale_revision')).toBe(true);
    const operations = new Set(logs.map((entry) => entry.operation));
    for (const op of ['devSignIn', 'createRoom', 'createInvite', 'joinRoom', 'preview']) {
      expect(operations.has(op)).toBe(true);
    }
    expect(operations.has('unknown')).toBe(false);
    expect(logs.find((entry) => entry.operation === 'createRoom')?.revision).toBe(1);
    expect(logs.find((entry) => entry.operation === 'preview' && entry.outcome === 'ok')?.revision).toBe(room.revision);
  });

  test('a request ID in the response header matches the log entry', async () => {
    const { app, logs } = makeTestApp();
    const res = await app.request('/api/dev/users');
    const requestId = res.headers.get('X-Request-Id') ?? '';
    expect(requestId.length).toBeGreaterThan(10);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(logs).toHaveLength(1);
    expect(logs[0].requestId).toBe(requestId);
    expect(logs[0].operation).toBe('devUsers');
    expect(logs[0].outcome).toBe('ok');
  });
});
