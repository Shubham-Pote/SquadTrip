import { describe, expect, test } from 'bun:test';
import { CATALOGUE_VERSION, PACKAGES, buildCatalogue } from '../../Data/packages';
import { SAMPLE_ANSWERS, SAMPLE_MEMBERS } from '../../Data/sample';
import { call, getRoom, makeTestApp, savePreference, setupSampleRoom } from './helpers';

describe('06 compare feasible trips (preview)', () => {
  test('sample compare returns best fit Mussoorie ₹49,600 and cheaper Rishikesh ₹41,000 with caller-only estimates', async () => {
    const { app, store } = makeTestApp();
    const { roomId, tokens } = await setupSampleRoom(app);
    const room = await getRoom(app, tokens.rahul, roomId);
    const snapshot = await store.getRoom(roomId);

    const snehaPreview = await call(app, tokens.sneha, 'POST', `/rooms/${roomId}/preview`, {
      expectedRevision: room.revision,
      kind: 'compare',
    });
    expect(snehaPreview.status).toBe(200);
    expect(snehaPreview.response.headers.get('Cache-Control')).toBe('no-store');
    const data = snehaPreview.data;
    expect(data.kind).toBe('compare');
    expect(data.revision).toBe(room.revision);
    expect(data.catalogueVersion).toBe(CATALOGUE_VERSION);
    expect(data.candidates).toHaveLength(2);
    expect(data.candidates[0].destinationId).toBe('mussoorie');
    expect(data.candidates[0].totalGroupPaise).toBe(4_960_000);
    expect(data.candidates[0].tradeOff).toMatch(/Best overall fit/);
    expect(data.candidates[0].callerEstimate.totalPaise).toBe(880_000);
    expect(data.candidates[0].callerEstimate.breakdown.reduce((sum: number, item: any) => sum + item.paise, 0)).toBe(880_000);
    expect(data.candidates[0].callerEstimate.personal.travelLegs[0].from).toBe('Mumbai');
    expect(data.candidates[0].callerEstimate.personal.userId).toBe('sneha');
    expect(data.candidates[0].activities.map((a: any) => a.name)).toContain('Mountain walk to Gun Hill');
    expect(data.candidates[0].travelByOrigin.map((r: any) => r.origin).sort()).toEqual(['Delhi', 'Mumbai', 'Pune']);
    expect(data.candidates[1].destinationId).toBe('rishikesh');
    expect(data.candidates[1].totalGroupPaise).toBe(4_100_000);
    expect(data.candidates[1].tradeOff).toMatch(/Cheaper alternative/);
    expect(data.candidates[1].callerEstimate.totalPaise).toBe(720_000);
    expect(data.repair).toBeUndefined();
    expect(data.noSolution).toBeUndefined();

    // Caller-only privacy: Sneha's response carries her budget, not Rahul's.
    const text = JSON.stringify(data);
    expect(text).toContain('900000');
    expect(text).not.toContain('1000000');
    expect(text).not.toContain('"quotes"');

    // Rahul gets his own estimate, not Sneha's.
    const rahulPreview = await call(app, tokens.rahul, 'POST', `/rooms/${roomId}/preview`, {
      expectedRevision: room.revision,
      kind: 'compare',
    });
    expect(rahulPreview.data.candidates[0].callerEstimate.totalPaise).toBe(720_000);
    expect(JSON.stringify(rahulPreview.data)).not.toContain('"totalPaise":880000');
    expect(JSON.stringify(rahulPreview.data)).not.toContain('900000');

    // Preview is a pure read: nothing in the store changed.
    expect(await store.getRoom(roomId)).toEqual(snapshot);
    expect(await getRoom(app, tokens.rahul, roomId)).toEqual(room);
  });

  test('stale expectedRevision is 409 and a not-yet-complete room cannot preview', async () => {
    const { app } = makeTestApp();
    const { roomId, tokens } = await setupSampleRoom(app);
    const room = await getRoom(app, tokens.rahul, roomId);
    const stale = await call(app, tokens.rahul, 'POST', `/rooms/${roomId}/preview`, {
      expectedRevision: room.revision - 1,
      kind: 'compare',
    });
    expect(stale.status).toBe(409);
    expect(stale.data.error).toBe('stale_revision');
    expect(stale.data.currentRevision).toBe(room.revision);

    const invalid = await call(app, tokens.rahul, 'POST', `/rooms/${roomId}/preview`, {
      expectedRevision: room.revision,
      kind: 'not-a-kind',
    });
    expect(invalid.status).toBe(400);
  });

  test('identical best-fit and cheapest recommendations show one card', async () => {
    const onlyMussoorie = buildCatalogue([PACKAGES.find((p) => p.id === 'mussoorie')!], CATALOGUE_VERSION);
    const { app } = makeTestApp({ catalogue: onlyMussoorie });
    const { roomId, tokens } = await setupSampleRoom(app);
    const room = await getRoom(app, tokens.rahul, roomId);
    const res = await call(app, tokens.rahul, 'POST', `/rooms/${roomId}/preview`, {
      expectedRevision: room.revision,
      kind: 'compare',
    });
    expect(res.status).toBe(200);
    expect(res.data.candidates).toHaveLength(1);
    expect(res.data.candidates[0].destinationId).toBe('mussoorie');
    expect(res.data.candidates[0].totalGroupPaise).toBe(4_960_000);
  });

  test('nothing fits: generic no-solution reasons never identify a traveller', async () => {
    const { app, store } = makeTestApp();
    const { roomId, tokens } = await setupSampleRoom(app);
    for (const id of SAMPLE_MEMBERS) {
      const saved = await savePreference(app, tokens[id], roomId, { ...SAMPLE_ANSWERS[id], budgetPaise: 100_000 });
      expect(saved.status).toBe(200);
    }
    const room = await getRoom(app, tokens.rahul, roomId);
    const snapshot = await store.getRoom(roomId);
    const res = await call(app, tokens.rahul, 'POST', `/rooms/${roomId}/preview`, {
      expectedRevision: room.revision,
      kind: 'compare',
    });
    expect(res.status).toBe(200);
    expect(res.data.candidates).toEqual([]);
    expect(res.data.noSolution.reasons.length).toBeGreaterThan(0);
    const reasons = res.data.noSolution.reasons.join(' ');
    expect(reasons).not.toMatch(/rahul|sneha|rohan|aditi|karan|meera/i);
    expect(reasons).not.toMatch(/100000|1000/i);
    expect(await store.getRoom(roomId)).toEqual(snapshot);
  });

  test('what-if simulator returns previews only and never writes', async () => {
    const { app, store } = makeTestApp();
    const { roomId, tokens } = await setupSampleRoom(app);
    const room = await getRoom(app, tokens.rahul, roomId);
    const snapshot = await store.getRoom(roomId);

    const lowerBudget = await call(app, tokens.sneha, 'POST', `/rooms/${roomId}/preview`, {
      expectedRevision: room.revision,
      kind: 'what-if',
      overrides: { budgetPaise: 400_000 },
    });
    expect(lowerBudget.status).toBe(200);
    expect(lowerBudget.data.kind).toBe('what-if');
    expect(lowerBudget.data.candidates).toEqual([]);
    expect(lowerBudget.data.noSolution.reasons.length).toBeGreaterThan(0);

    const earlierWindow = await call(app, tokens.sneha, 'POST', `/rooms/${roomId}/preview`, {
      expectedRevision: room.revision,
      kind: 'what-if',
      overrides: { dateWindow: { start: '2026-12-24', end: '2026-12-27' } },
    });
    expect(earlierWindow.status).toBe(200);
    expect(earlierWindow.data.candidates).toHaveLength(1);
    expect(earlierWindow.data.candidates[0].destinationId).toBe('mussoorie');
    expect(earlierWindow.data.candidates[0].startDate).toBe('2026-12-24');
    expect(earlierWindow.data.candidates[0].endDate).toBe('2026-12-27');
    expect(earlierWindow.data.candidates[0].stayId).toBe('pinewood-lodge');
    expect(earlierWindow.data.candidates[0].totalGroupPaise).toBe(4_380_000);
    expect(earlierWindow.data.candidates[0].callerEstimate.totalPaise).toBe(650_000); // Sneha budget still 9,000, saver route chosen by score
    expect(earlierWindow.data.repair).toBeUndefined();

    expect(await store.getRoom(roomId)).toEqual(snapshot);
  });
});
