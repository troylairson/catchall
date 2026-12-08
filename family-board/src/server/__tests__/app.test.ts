import { beforeEach, describe, expect, it } from 'vitest';
import { Store } from '../store';
import { seedIfEmpty } from '../seed';
import { createApp } from '../app';
import type { Board } from '../../shared/types';

// Friday, Nov 13 2026, 2:40 PM Eastern.
const NOW = new Date('2026-11-13T19:40:00Z');

let store: Store;
let app: ReturnType<typeof createApp>;

const call = (method: string, path: string, body?: unknown) =>
  app.request(path, {
    method, headers: { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

const board = async (q = '') => (await (await call('GET', `/api/board${q}`)).json()) as Board;

beforeEach(() => {
  store = new Store(':memory:');
  seedIfEmpty(store, NOW);
  app = createApp({ store, now: () => NOW, weather: false });
});

describe('first run', () => {
  it('creates the family, the school calendar and sample data', async () => {
    const b = await board();
    expect(b.today).toBe('2026-11-13');
    expect(b.from).toBe('2026-11-09');
    expect(b.people.map(p => p.name)).toEqual(['Troy', 'Alexia', 'Lincoln', 'Everly']);
    expect(b.schoolYear?.lastStudentDay).toBe('2027-05-27');
    expect(b.hasDemoData).toBe(true);
    expect(b.trips[0]).toMatchObject({ city: 'Denver', startsOn: '2026-11-12', endsOn: '2026-11-15' });
  });

  it('answers the Kids view question for today', async () => {
    const b = await board();
    const chess = b.activities.find(a => a.name === 'Chess club')!;
    const answer = b.answers.find(a => a.activityId === chess.id)!;
    expect(answer.happening).toBe(false);
    expect(answer.next?.date).toBe('2026-11-17');
  });

  it('removes sample data but keeps the family and school calendar', async () => {
    await call('POST', '/api/demo/clear');
    const b = await board();
    expect(b.hasDemoData).toBe(false);
    expect(b.activities).toHaveLength(0);
    expect(b.people).toHaveLength(4);
    expect(store.schoolDays().length).toBeGreaterThan(20);
  });
});

describe('editing', () => {
  it('changes a person’s color and rejects a bad one', async () => {
    expect((await call('PUT', '/api/people/everly', { color: '#6B53C7' })).status).toBe(200);
    expect(store.person('everly')?.color).toBe('#6B53C7');
    const bad = await call('PUT', '/api/people/everly', { color: 'purple' });
    expect(bad.status).toBe(400);
    expect((await bad.json()).error).toMatch(/#2F6FB5/);
  });

  it('adds an activity and answers for it', async () => {
    const res = await call('POST', '/api/activities', {
      personId: 'everly', name: 'Piano', icon: '🎹', rrule: 'FREQ=WEEKLY;BYDAY=FR',
      startTime: '17:00', endTime: '17:30', skipOn: [], startsOn: '2026-09-01',
    });
    expect(res.status).toBe(201);
    const b = await board();
    const piano = b.activities.find(a => a.name === 'Piano')!;
    expect(b.answers.find(a => a.activityId === piano.id)?.happening).toBe(true);
  });

  it('explains what is wrong with an activity', async () => {
    const res = await call('POST', '/api/activities', {
      personId: 'everly', name: 'Piano', rrule: 'FREQ=WEEKLY;BYDAY=FR',
      startTime: '17:30', endTime: '17:00', startsOn: '2026-09-01',
    });
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe('The end time must be after the start time.');
  });

  it('marks a snow day, which skips school activities, and removes it', async () => {
    await call('POST', '/api/school-days', { date: '2026-11-17' });
    let b = await board('?from=2026-11-16&to=2026-11-22');
    const chess = b.activities.find(a => a.name === 'Chess club')!;
    expect(b.occurrences.find(o => o.activityId === chess.id && o.date === '2026-11-17'))
      .toMatchObject({ status: 'skipped', reason: 'Snow day' });
    await call('DELETE', '/api/school-days/2026-11-17');
    b = await board('?from=2026-11-16&to=2026-11-22');
    expect(b.occurrences.find(o => o.activityId === chess.id && o.date === '2026-11-17')?.status).toBe('on');
  });

  it('won’t delete a district school day', async () => {
    expect((await call('DELETE', '/api/school-days/2026-11-25')).status).toBe(404);
  });

  it('adds a trip with a valid time zone only', async () => {
    const trip = { personId: 'troy', city: 'Chicago', tz: 'America/Chicago', startsOn: '2026-12-01', endsOn: '2026-12-03' };
    expect((await call('POST', '/api/trips', trip)).status).toBe(201);
    expect((await call('POST', '/api/trips', { ...trip, tz: 'Mars/Base' })).status).toBe(400);
  });
});

describe('family trips', () => {
  it('accepts a trip for everyone and skips the kids’ activities', async () => {
    await call('POST', '/api/demo/clear');
    expect((await call('POST', '/api/trips', {
      personId: 'everyone', city: 'Orlando', tz: 'America/New_York', startsOn: '2026-11-12', endsOn: '2026-11-15',
    })).status).toBe(201);
    await call('POST', '/api/activities', {
      personId: 'everly', name: 'Piano', rrule: 'FREQ=WEEKLY;BYDAY=FR', startTime: '17:00', endTime: '17:30', startsOn: '2026-09-01',
    });
    const b = await board();
    expect(b.trips[0].personId).toBe('everyone');
    expect(b.answers[0]).toMatchObject({ happening: false, today: { reason: 'Away in Orlando' } });
  });
});

describe('kids’ trips and tomorrow', () => {
  it('accepts a trip for the kids', async () => {
    const res = await call('POST', '/api/trips', { personId: 'kids', city: 'Columbus', tz: 'America/New_York', startsOn: '2026-11-13', endsOn: '2026-11-15' });
    expect(res.status).toBe(201);
    expect((await board()).trips.some(t => t.personId === 'kids')).toBe(true);
  });

  it('includes Monday when today is Sunday, so tomorrow can be shown', async () => {
    const sunday = createApp({ store, now: () => new Date('2026-11-15T15:00:00Z'), weather: false });
    const b = (await (await sunday.request('/api/board')).json()) as Board;
    expect([b.today, b.from, b.to]).toEqual(['2026-11-15', '2026-11-09', '2026-11-16']);
  });
});

describe('TV mode settings', () => {
  it('defaults to Today for 45 s and the clock for 20 s, in the matching look, at normal size', async () => {
    expect((await board()).settings).toMatchObject({
      tvScreens: [{ screen: 'today', seconds: 45 }, { screen: 'clock', seconds: 20 }], tvTheme: 'auto', tvSize: 100,
    });
  });

  it('saves the screens, the look and the text size', async () => {
    const tvScreens = [{ screen: 'today', seconds: 40 }, { screen: 'week', seconds: 30 }, { screen: 'clock', seconds: 15 }];
    expect((await call('PUT', '/api/settings', { tvScreens, tvTheme: 'dark', tvSize: 115 })).status).toBe(200);
    expect((await board()).settings).toMatchObject({ tvScreens, tvTheme: 'dark', tvSize: 115 });
  });

  it('rejects bad screens, times, looks and sizes', async () => {
    for (const bad of [
      { tvScreens: [] },
      { tvScreens: [{ screen: 'settings', seconds: 30 }] },
      { tvScreens: [{ screen: 'today', seconds: 2 }] },
      { tvScreens: [{ screen: 'today', seconds: 7.5 }] },
      { tvScreens: Array(9).fill({ screen: 'today', seconds: 30 }) },
      { tvTheme: 'purple' },
      { tvSize: 120 },
    ]) expect((await call('PUT', '/api/settings', bad)).status, JSON.stringify(bad)).toBe(400);
    expect((await board()).settings.tvScreens).toHaveLength(2);
  });

  it('carries over times saved by the first TV mode', async () => {
    store.db.prepare("INSERT INTO setting (key, value) VALUES ('tvTodaySeconds', '60'), ('tvClockSeconds', '30')").run();
    const s = (await board()).settings;
    expect(s.tvScreens).toEqual([{ screen: 'today', seconds: 60 }, { screen: 'clock', seconds: 30 }]);
    expect(s).not.toHaveProperty('tvTodaySeconds');
  });
});
