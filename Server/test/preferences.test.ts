import { describe, expect, test } from 'bun:test';
import { SAMPLE_ANSWERS, SAMPLE_MEMBERS } from '../../Data/sample';
import { call, confirmBestComparePlan, createRoom, getRoom, issueInvite, joinRoom, makeTestApp, savePreference, signIn, setupSampleRoom } from './helpers';

describe('05 save private preferences', () => {
  test('departure IDs remain private and clear when the city changes', async () => {
    const { app } = makeTestApp();
    const owner = await signIn(app, 'rahul');
    const { roomId } = await createRoom(app, owner);
    const saved = { ...SAMPLE_ANSWERS.rahul, originPlaceId: 'in:pune' };
    expect((await savePreference(app, owner, roomId, saved)).status).toBe(200);
    const read = async () => (await call(app, owner, 'GET', `/rooms/${roomId}/me`)).data.preference;
    expect((await read()).originPlaceId).toBe('in:pune');
    expect(JSON.stringify(await getRoom(app, owner, roomId))).not.toContain('in:pune');
    await savePreference(app, owner, roomId, SAMPLE_ANSWERS.rahul);
    expect((await read()).originPlaceId).toBe('in:pune');
    await savePreference(app, owner, roomId, { ...SAMPLE_ANSWERS.rahul, origin: 'Mumbai' });
    expect((await read()).originPlaceId).toBeUndefined();
  });

  test('place IDs distinguish namesakes and only a change in routing invalidates the agreement', async () => {
    const { app } = makeTestApp();
    const { roomId, tokens } = await setupSampleRoom(app);
    await confirmBestComparePlan(app, tokens, roomId);
    const path = `/rooms/${roomId}`;
    const save = async (originPlaceId: string | null) => {
      const { revision } = await getRoom(app, tokens.rahul, roomId);
      const result = await call(app, tokens.rahul, 'PUT', path + '/me', {
        ...SAMPLE_ANSWERS.rahul, originPlaceId, expectedRevision: revision,
      });
      expect(result.status).toBe(200);
      return result.data;
    };
    expect((await save('geonames:1259229')).status).toBe('confirmed');
    const namesake = await save('geonames:99999999');
    expect(namesake.status).toBe('review');
    const compare = async (expectedRevision: number) =>
      (await call(app, tokens.sneha, 'POST', path + '/preview', { expectedRevision, kind: 'compare' })).data;
    expect((await compare(namesake.revision)).candidates).toEqual([]);
    const manual = await save(null);
    expect((await compare(manual.revision)).candidates.length).toBeGreaterThan(0);
    expect((await call(app, tokens.rahul, 'GET', path + '/me')).data.preference.originPlaceId).toBeUndefined();
  });

  test('reply count advances 1..6, status flips collecting -> ready, and answers never appear in shared views', async () => {
    const app = makeTestApp().app;
    const rahul = await signIn(app, 'rahul');
    const { roomId } = await createRoom(app, rahul);
    const secret = await issueInvite(app, rahul, roomId);
    const tokens: Record<string, string> = { rahul };
    for (const id of SAMPLE_MEMBERS.filter((m) => m !== 'rahul')) {
      tokens[id] = await signIn(app, id);
      expect((await joinRoom(app, tokens[id], roomId, secret)).status).toBe(200);
    }

    // Save 5 of 6 answers one by one.
    for (let i = 0; i < 5; i += 1) {
      const id = SAMPLE_MEMBERS[i];
      const saved = await savePreference(app, tokens[id], roomId, SAMPLE_ANSWERS[id]);
      expect(saved.status).toBe(200);
      expect(saved.data.status).toBe('collecting');
    }
    const five = await getRoom(app, tokens.rahul, roomId);
    expect(five.replyCount).toBe(5);
    expect(five.memberCount).toBe(6);
    expect(five.status).toBe('collecting');
    expect(five.members.filter((m: any) => m.replied).map((m: any) => m.userId)).toEqual(SAMPLE_MEMBERS.slice(0, 5));

    // Rahul's response never contains Sneha's private budget or anyone's answers map.
    const rahulView = JSON.stringify(five);
    expect(rahulView).not.toContain('900000');
    expect(rahulView).not.toContain('answers');
    expect(rahulView).not.toContain('budgetPaise');

    // Preview is not allowed at 5/6.
    const early = await call(app, tokens.rahul, 'POST', `/rooms/${roomId}/preview`, {
      expectedRevision: five.revision,
      kind: 'compare',
    });
    expect(early.status).toBe(409);
    expect(early.data.error).toBe('replies_incomplete');

    // Sixth reply makes the room ready and preview allowed.
    const sixth = await savePreference(app, tokens.meera, roomId, SAMPLE_ANSWERS.meera);
    expect(sixth.status).toBe(200);
    expect(sixth.data.status).toBe('ready');
    const six = await getRoom(app, tokens.rahul, roomId);
    expect(six.replyCount).toBe(6);
    expect(six.status).toBe('ready');

    const snehaMe = await call(app, tokens.sneha, 'GET', `/rooms/${roomId}/me`);
    expect(snehaMe.status).toBe(200);
    expect(snehaMe.response.headers.get('Cache-Control')).toBe('no-store');
    expect(snehaMe.data.preference.origin).toBe('Mumbai');
    expect(snehaMe.data.preference.budgetPaise).toBe(900_000);
    expect(JSON.stringify(snehaMe.data)).not.toContain('1000000');

    const rahulMe = await call(app, tokens.rahul, 'GET', `/rooms/${roomId}/me`);
    expect(rahulMe.data.preference.origin).toBe('Pune');
    expect(JSON.stringify(rahulMe.data)).not.toContain('900000');

    // Editing an existing answer keeps the reply count unchanged and bumps revision.
    const before = await getRoom(app, tokens.rahul, roomId);
    const edited = {
      ...SAMPLE_ANSWERS.sneha,
      budgetPaise: 950_000,
      interests: [...SAMPLE_ANSWERS.sneha.interests, 'bonfire'],
    };
    const savedEdit = await savePreference(app, tokens.sneha, roomId, edited);
    expect(savedEdit.status).toBe(200);
    expect(savedEdit.data.revision).toBe(before.revision + 1);
    const after = await getRoom(app, tokens.rahul, roomId);
    expect(after.replyCount).toBe(6);
    expect(after.status).toBe('ready');
    expect(after.revision).toBe(before.revision + 1);
    expect(JSON.stringify(after)).not.toContain('950000');
  });

  test('rejects stale revisions with 409 and bad preference inputs with 400', async () => {
    const app = makeTestApp().app;
    const rahul = await signIn(app, 'rahul');
    const sneha = await signIn(app, 'sneha');
    const { roomId } = await createRoom(app, rahul);
    const secret = await issueInvite(app, rahul, roomId);
    await joinRoom(app, sneha, roomId, secret);
    const joinedRoom = await getRoom(app, rahul, roomId);
    expect(joinedRoom.revision).toBe(3); // create + invite replace + join each bump revision

    const first = await savePreference(app, rahul, roomId, SAMPLE_ANSWERS.rahul, joinedRoom.revision);
    expect(first.status).toBe(200);
    expect(first.data.revision).toBe(4);
    const stale = await savePreference(app, sneha, roomId, SAMPLE_ANSWERS.sneha, joinedRoom.revision);
    expect(stale.status).toBe(409);
    expect(stale.data.error).toBe('stale_revision');
    expect(stale.data.currentRevision).toBe(4);

    const base = { ...SAMPLE_ANSWERS.sneha, expectedRevision: 4 };
    const bads: Record<string, unknown>[] = [
      { ...base, origin: ' ' },
      { ...base, budgetPaise: 0 },
      { ...base, budgetPaise: 6500.5 },
      { ...base, budgetPaise: -100 },
      { ...base, budgetPaise: 200_000_000 },
      { ...base, interests: [] },
      { ...base, interests: ['not-a-real-interest'] },
      { ...base, firmNeeds: ['not-a-real-need'] },
      { ...base, earliestDeparture: '2026-12-23' },
      { ...base, latestReturn: '2026-12-29' },
      { ...base, earliestDeparture: '2026-12-27', latestReturn: '2026-12-26' },
      { ...base, latestReturn: '2027-01-05' },
    ];
    for (const body of bads) {
      const res = await call(app, sneha, 'PUT', `/rooms/${roomId}/me`, body);
      expect(res.status, JSON.stringify(body)).toBe(400);
      expect(res.data.error).toBe('validation_error');
    }
    // Nothing was written by failed requests.
    const room = await getRoom(app, rahul, roomId);
    expect(room.revision).toBe(4);
    expect(room.replyCount).toBe(1);
  });

  test('GET /rooms/:id/me allows saving exactly on the trip window boundaries', async () => {
    const { app } = makeTestApp();
    const { roomId, tokens } = await setupSampleRoom(app);
    const room = await getRoom(app, tokens.rahul, roomId);
    const me = await call(app, tokens.sneha, 'GET', `/rooms/${roomId}/me`);
    expect(me.data.preference.earliestDeparture).toBe(room.startDate);
    expect(me.data.preference.latestReturn).toBe(room.endDate);
  });

  test('travel style and flexibility survive private saves and legacy updates', async () => {
    const { app } = makeTestApp();
    const { roomId, tokens } = await setupSampleRoom(app);
    const fields = { travelStyle: 'comfort' as const, flexibleAspects: ['dates', 'stay'] };
    const room = await getRoom(app, tokens.rahul, roomId);
    const saved = await call(app, tokens.rahul, 'PUT', `/rooms/${roomId}/me`, {
      ...SAMPLE_ANSWERS.rahul, ...fields, expectedRevision: room.revision,
    });
    expect(saved.status).toBe(200);
    const current = await call(app, tokens.rahul, 'GET', `/rooms/${roomId}/me`);
    expect(current.data.preference).toMatchObject(fields);
    const legacy = await savePreference(app, tokens.rahul, roomId, SAMPLE_ANSWERS.rahul);
    expect(legacy.status).toBe(200);
    expect((await call(app, tokens.rahul, 'GET', `/rooms/${roomId}/me`)).data.preference).toMatchObject(fields);
    expect(JSON.stringify(await getRoom(app, tokens.sneha, roomId))).not.toContain('travelStyle');
    expect(JSON.stringify(await getRoom(app, tokens.sneha, roomId))).not.toContain('flexibleAspects');
  });

  test('accepts any departure city and reports missing routes without exposing the city', async () => {
    const { app } = makeTestApp();
    const { roomId, tokens } = await setupSampleRoom(app);
    const saved = await savePreference(app, tokens.rahul, roomId, { ...SAMPLE_ANSWERS.rahul, origin: 'Bengaluru' });
    expect(saved.status).toBe(200);
    expect((await call(app, tokens.rahul, 'GET', `/rooms/${roomId}/me`)).data.preference.origin).toBe('Bengaluru');
    const preview = await call(app, tokens.sneha, 'POST', `/rooms/${roomId}/preview`, { expectedRevision: saved.data.revision, kind: 'compare' });
    expect(preview.status).toBe(200);
    expect(preview.data.candidates).toEqual([]);
    expect(preview.data.noSolution.reasons.join(' ')).toContain('Sample routes are unavailable');
    expect(JSON.stringify(preview.data)).not.toContain('Bengaluru');
  });
});
