/** SQLite storage using Node's built-in node:sqlite. Column names match the shared
 *  TypeScript field names; arrays are stored as JSON and booleans as 0/1. */

import type { DatabaseSync as DatabaseSyncType } from 'node:sqlite';
import { createRequire } from 'node:module';
import { randomUUID } from 'node:crypto';
import type {
  Activity, ActivityException, CalendarAccount, CalendarEvent, CalendarSource, Dinner, FamilyList,
  EventSeries, ListItem, Meal, Person, SchoolDay, SchoolYear, Settings, Trip,
} from '../shared/types';

const SCHEMA = `
CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS person (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, color TEXT NOT NULL, emoji TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL, sortOrder INTEGER NOT NULL, keywords TEXT NOT NULL DEFAULT '[]');
CREATE TABLE IF NOT EXISTS activity (
  id TEXT PRIMARY KEY, personId TEXT NOT NULL, name TEXT NOT NULL, icon TEXT NOT NULL DEFAULT '',
  rrule TEXT NOT NULL, startTime TEXT NOT NULL, endTime TEXT NOT NULL, location TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '', skipOn TEXT NOT NULL DEFAULT '[]', startsOn TEXT NOT NULL,
  endsOn TEXT, demo INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS activityException (
  id TEXT PRIMARY KEY, activityId TEXT NOT NULL, date TEXT NOT NULL, kind TEXT NOT NULL,
  newDate TEXT, newStartTime TEXT, newEndTime TEXT, newLocation TEXT, note TEXT);
CREATE TABLE IF NOT EXISTS schoolDay (
  date TEXT NOT NULL, kind TEXT NOT NULL, label TEXT NOT NULL, source TEXT NOT NULL,
  PRIMARY KEY (date, label));
CREATE TABLE IF NOT EXISTS event (
  id TEXT PRIMARY KEY, calendarId TEXT NOT NULL, title TEXT NOT NULL, allDay INTEGER NOT NULL,
  start TEXT NOT NULL, "end" TEXT NOT NULL, location TEXT NOT NULL DEFAULT '', notes TEXT NOT NULL DEFAULT '',
  personIds TEXT NOT NULL DEFAULT '[]', demo INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS trip (
  id TEXT PRIMARY KEY, personId TEXT NOT NULL, city TEXT NOT NULL, tz TEXT NOT NULL,
  startsOn TEXT NOT NULL, endsOn TEXT NOT NULL, returnNote TEXT NOT NULL DEFAULT '',
  demo INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS setting (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS event_start ON event (start);
`;

/** Changes after the first release. Each runs once, in order, tracked by user_version. */
const MIGRATIONS: string[] = [
  // 1: the original schema above.
  SCHEMA,
  // 2: calendar sync.
  `ALTER TABLE event ADD COLUMN externalUid TEXT NOT NULL DEFAULT '';
   CREATE INDEX IF NOT EXISTS event_calendar ON event (calendarId);
   CREATE TABLE IF NOT EXISTS calendarAccount (
     id TEXT PRIMARY KEY, kind TEXT NOT NULL, personId TEXT NOT NULL, username TEXT NOT NULL,
     passwordEnc TEXT NOT NULL, lastSyncedAt TEXT, lastError TEXT);
   CREATE TABLE IF NOT EXISTS calendarSource (
     id TEXT PRIMARY KEY, accountId TEXT NOT NULL, url TEXT NOT NULL, name TEXT NOT NULL,
     color TEXT NOT NULL DEFAULT '', enabled INTEGER NOT NULL DEFAULT 1, personId TEXT,
     ctag TEXT, syncedFrom TEXT, lastSyncedAt TEXT, lastError TEXT);`,
  // 3: lists and dinners.
  `CREATE TABLE IF NOT EXISTS familyList (
     id TEXT PRIMARY KEY, name TEXT NOT NULL, icon TEXT NOT NULL DEFAULT '', kind TEXT NOT NULL, sortOrder INTEGER NOT NULL);
   INSERT OR IGNORE INTO familyList VALUES ('groceries', 'Groceries', '🛒', 'grocery', 0), ('family', 'Family to-do', '✅', 'todo', 1);
   CREATE TABLE IF NOT EXISTS listItem (
     id TEXT PRIMARY KEY, listId TEXT NOT NULL, text TEXT NOT NULL, done INTEGER NOT NULL DEFAULT 0,
     personId TEXT, dueOn TEXT, createdAt TEXT NOT NULL, doneAt TEXT);
   CREATE INDEX IF NOT EXISTS listItem_list ON listItem (listId);
   CREATE TABLE IF NOT EXISTS meal (
     id TEXT PRIMARY KEY, name TEXT NOT NULL, url TEXT NOT NULL DEFAULT '', notes TEXT NOT NULL DEFAULT '',
     ingredients TEXT NOT NULL DEFAULT '[]');
   CREATE TABLE IF NOT EXISTS dinner (
     date TEXT PRIMARY KEY, mealId TEXT, title TEXT NOT NULL, cookId TEXT, note TEXT NOT NULL DEFAULT '');`,
  // 4: repeating events added in Settings.
  `CREATE TABLE IF NOT EXISTS eventSeries (
     id TEXT PRIMARY KEY, personIds TEXT NOT NULL DEFAULT '[]', title TEXT NOT NULL, rrule TEXT NOT NULL,
     startsOn TEXT NOT NULL, endsOn TEXT, startTime TEXT, endTime TEXT, location TEXT NOT NULL DEFAULT '',
     skipNoSchool INTEGER NOT NULL DEFAULT 0, skipDates TEXT NOT NULL DEFAULT '[]');`,
  // 5: repeating to-dos (chores).
  `ALTER TABLE listItem ADD COLUMN rrule TEXT;
   ALTER TABLE listItem ADD COLUMN repeatFrom TEXT;
   ALTER TABLE listItem ADD COLUMN nextId TEXT;`,
];

// Loaded through require because Vite and Vitest don't recognize node:sqlite yet.
const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite') as typeof import('node:sqlite');

type Row = Record<string, unknown>;
type SqlValue = string | number | null;

const JSON_FIELDS = new Set(['keywords', 'skipOn', 'personIds', 'ingredients', 'skipDates']);
const BOOL_FIELDS = new Set(['allDay', 'demo', 'enabled', 'done', 'skipNoSchool']);

function encode(obj: object): Record<string, SqlValue> {
  const out: Record<string, SqlValue> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined || v === null) out[k] = null;
    else if (Array.isArray(v)) out[k] = JSON.stringify(v);
    else if (typeof v === 'boolean') out[k] = v ? 1 : 0;
    else out[k] = v as SqlValue;
  }
  return out;
}

function decode<T>(row: Row): T {
  const out: Row = {};
  for (const [k, v] of Object.entries(row)) {
    if (JSON_FIELDS.has(k)) out[k] = JSON.parse(String(v ?? '[]'));
    else if (BOOL_FIELDS.has(k)) out[k] = v === 1;
    else out[k] = v;
  }
  return out as T;
}

export const DEFAULT_SETTINGS: Settings = {
  timezone: 'America/New_York',
  latitude: 40.9459,
  longitude: -81.4834,
  placeName: 'Green, OH',
  dimStart: '21:00',
  dimEnd: '06:30',
  idleMinutes: 3,
  tvScreens: [{ screen: 'today', seconds: 45 }, { screen: 'clock', seconds: 20 }],
  tvTheme: 'auto',
  tvSize: 100,
};

export class Store {
  readonly db: DatabaseSyncType;

  constructor(path: string) {
    this.db = new DatabaseSync(path);
    this.db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
    this.migrate();
  }

  private migrate(): void {
    const version = Number((this.db.prepare('PRAGMA user_version').get() as Row).user_version);
    for (let v = version; v < MIGRATIONS.length; v++) {
      this.transaction(() => {
        this.db.exec(MIGRATIONS[v]);
        this.db.exec(`PRAGMA user_version = ${v + 1}`);
      });
    }
  }

  private all<T>(sql: string, params: Record<string, SqlValue> = {}): T[] {
    return (this.db.prepare(sql).all(params) as Row[]).map(r => decode<T>(r));
  }

  private put(table: string, obj: object): void {
    const row = encode(obj);
    const cols = Object.keys(row);
    const sql = `INSERT OR REPLACE INTO ${table} (${cols.map(c => `"${c}"`).join(', ')}) VALUES (${cols.map(c => `:${c}`).join(', ')})`;
    this.db.prepare(sql).run(row);
  }

  private remove(table: string, id: string): boolean {
    return Number(this.db.prepare(`DELETE FROM ${table} WHERE id = :id`).run({ id }).changes) > 0;
  }

  transaction(fn: () => void): void {
    this.db.exec('BEGIN');
    try { fn(); this.db.exec('COMMIT'); } catch (e) { this.db.exec('ROLLBACK'); throw e; }
  }

  // meta
  getMeta(key: string): string | null {
    const row = this.db.prepare('SELECT value FROM meta WHERE key = :key').get({ key }) as Row | undefined;
    return row ? String(row.value) : null;
  }
  setMeta(key: string, value: string): void { this.put('meta', { key, value }); }

  // people
  people(): Person[] { return this.all<Person>('SELECT * FROM person ORDER BY sortOrder'); }
  person(id: string): Person | undefined { return this.people().find(p => p.id === id); }
  savePerson(p: Person): void { this.put('person', p); }

  // activities
  activities(): Activity[] { return this.all<Activity>('SELECT * FROM activity ORDER BY personId, name'); }
  activity(id: string): Activity | undefined {
    return this.all<Activity>('SELECT * FROM activity WHERE id = :id', { id })[0];
  }
  saveActivity(a: Omit<Activity, 'id'> & { id?: string }): Activity {
    const full = { ...a, id: a.id ?? randomUUID(), demo: a.demo ?? false } as Activity;
    this.put('activity', full);
    return full;
  }
  deleteActivity(id: string): boolean {
    this.db.prepare('DELETE FROM activityException WHERE activityId = :id').run({ id });
    return this.remove('activity', id);
  }

  // exceptions
  exceptions(): ActivityException[] { return this.all<ActivityException>('SELECT * FROM activityException ORDER BY date'); }
  saveException(e: Omit<ActivityException, 'id'> & { id?: string }): ActivityException {
    // One exception of each kind per activity and date; a new one replaces the old.
    this.db.prepare('DELETE FROM activityException WHERE activityId = :a AND date = :d AND kind = :k')
      .run({ a: e.activityId, d: e.date, k: e.kind });
    const full = { ...e, id: e.id ?? randomUUID() } as ActivityException;
    this.put('activityException', full);
    return full;
  }
  deleteException(id: string): boolean { return this.remove('activityException', id); }

  // school calendar
  schoolDays(): SchoolDay[] { return this.all<SchoolDay>('SELECT * FROM schoolDay ORDER BY date'); }
  saveSchoolDay(d: SchoolDay): void { this.put('schoolDay', d); }
  deleteManualSchoolDays(date: string): boolean {
    return Number(this.db.prepare("DELETE FROM schoolDay WHERE date = :date AND source = 'manual'").run({ date }).changes) > 0;
  }
  replaceDistrictCalendar(days: SchoolDay[], year: SchoolYear): void {
    this.transaction(() => {
      this.db.exec("DELETE FROM schoolDay WHERE source = 'district'");
      for (const d of days) this.saveSchoolDay(d);
      this.setMeta('schoolYear', JSON.stringify(year));
    });
  }
  schoolYear(): SchoolYear | null {
    const v = this.getMeta('schoolYear');
    return v ? JSON.parse(v) : null;
  }

  // events
  /** Events that might touch the range. Instants are UTC, so pad a day each side. */
  events(from: string, to: string): CalendarEvent[] {
    return this.all<CalendarEvent>(
      'SELECT * FROM event WHERE substr(start, 1, 10) <= :to AND substr("end", 1, 10) >= :from ORDER BY start',
      { from: padDate(from, -1), to: padDate(to, 1) });
  }
  // repeating events added in Settings
  eventSeries(): EventSeries[] { return this.all<EventSeries>('SELECT * FROM eventSeries ORDER BY title'); }
  oneSeries(id: string): EventSeries | undefined { return this.eventSeries().find(s => s.id === id); }
  saveSeries(s: Omit<EventSeries, 'id'> & { id?: string }): EventSeries {
    const full = { ...s, id: s.id ?? randomUUID() } as EventSeries;
    this.put('eventSeries', full);
    return full;
  }
  deleteSeries(id: string): boolean { return this.remove('eventSeries', id); }

  /** Events added by hand that end on or after a date, soonest first. */
  manualEvents(fromDate: string): CalendarEvent[] {
    return this.all<CalendarEvent>(
      `SELECT * FROM event WHERE calendarId = 'manual' AND substr("end", 1, 10) >= :fromDate ORDER BY start`, { fromDate });
  }
  manualEvent(id: string): CalendarEvent | undefined {
    return this.all<CalendarEvent>(`SELECT * FROM event WHERE id = :id AND calendarId = 'manual'`, { id })[0];
  }
  deleteManualEvent(id: string): boolean {
    return Number(this.db.prepare(`DELETE FROM event WHERE id = :id AND calendarId = 'manual'`).run({ id }).changes) > 0;
  }
  saveEvent(e: Omit<CalendarEvent, 'id'> & { id?: string }): CalendarEvent {
    const full = { ...e, id: e.id ?? randomUUID(), demo: e.demo ?? false } as CalendarEvent;
    this.put('event', full);
    return full;
  }

  /** Replaces one calendar's events with a fresh copy from the server. */
  replaceCalendarEvents(calendarId: string, events: Array<Omit<CalendarEvent, 'id'>>): void {
    this.transaction(() => {
      this.db.prepare('DELETE FROM event WHERE calendarId = :calendarId').run({ calendarId });
      for (const e of events) this.saveEvent({ ...e, calendarId });
    });
  }
  eventsForCalendar(calendarId: string): CalendarEvent[] {
    return this.all<CalendarEvent>('SELECT * FROM event WHERE calendarId = :calendarId', { calendarId });
  }
  deleteCalendarEvents(calendarId: string): void {
    this.db.prepare('DELETE FROM event WHERE calendarId = :calendarId').run({ calendarId });
  }

  // calendar accounts and their calendars
  accounts(): CalendarAccount[] {
    return this.all<CalendarAccount>('SELECT id, kind, personId, username, lastSyncedAt, lastError FROM calendarAccount ORDER BY personId, username');
  }
  account(id: string): (CalendarAccount & { passwordEnc: string }) | undefined {
    return this.all<CalendarAccount & { passwordEnc: string }>('SELECT * FROM calendarAccount WHERE id = :id', { id })[0];
  }
  saveAccount(a: CalendarAccount & { passwordEnc: string }): void { this.put('calendarAccount', a); }
  updateAccountStatus(id: string, status: { lastSyncedAt?: string | null; lastError: string | null }): void {
    const a = this.account(id);
    if (a) this.saveAccount({ ...a, ...status, lastSyncedAt: status.lastSyncedAt ?? a.lastSyncedAt });
  }
  deleteAccount(id: string): boolean {
    let found = false;
    this.transaction(() => {
      for (const c of this.calendarSources(id)) this.deleteSource(c.id);
      found = this.remove('calendarAccount', id);
    });
    return found;
  }
  calendarSources(accountId?: string): Array<CalendarSource & { ctag: string | null; syncedFrom: string | null }> {
    return accountId
      ? this.all('SELECT * FROM calendarSource WHERE accountId = :accountId ORDER BY name', { accountId })
      : this.all('SELECT * FROM calendarSource ORDER BY name');
  }
  calendarSource(id: string) { return this.calendarSources().find(c => c.id === id); }
  saveSource(c: CalendarSource & { ctag?: string | null; syncedFrom?: string | null }): void { this.put('calendarSource', c); }
  deleteSource(id: string): void {
    this.deleteCalendarEvents(id);
    this.remove('calendarSource', id);
  }

  // lists
  lists(): FamilyList[] { return this.all<FamilyList>('SELECT * FROM familyList ORDER BY sortOrder'); }
  /** Open items, plus items checked off in the last two days (shown faded until cleared). */
  listItems(now: Date): ListItem[] {
    const since = new Date(now.getTime() - 2 * 86_400_000).toISOString();
    return this.all<ListItem>('SELECT * FROM listItem WHERE done = 0 OR doneAt >= :since ORDER BY createdAt', { since });
  }
  listItem(id: string): ListItem | undefined {
    return this.all<ListItem>('SELECT * FROM listItem WHERE id = :id', { id })[0];
  }
  saveListItem(item: Omit<ListItem, 'id'> & { id?: string }): ListItem {
    const full = { ...item, id: item.id ?? randomUUID() } as ListItem;
    this.put('listItem', full);
    return full;
  }
  deleteListItem(id: string): boolean { return this.remove('listItem', id); }
  clearDone(listId: string): number {
    return Number(this.db.prepare('DELETE FROM listItem WHERE listId = :listId AND done = 1').run({ listId }).changes);
  }

  // meals and dinners
  meals(): Meal[] { return this.all<Meal>('SELECT * FROM meal ORDER BY name COLLATE NOCASE'); }
  meal(id: string): Meal | undefined { return this.meals().find(m => m.id === id); }
  mealByName(name: string): Meal | undefined {
    return this.all<Meal>('SELECT * FROM meal WHERE name = :name COLLATE NOCASE', { name: name.trim() })[0];
  }
  saveMeal(m: Omit<Meal, 'id'> & { id?: string }): Meal {
    const full = { ...m, id: m.id ?? randomUUID() } as Meal;
    this.put('meal', full);
    return full;
  }
  deleteMeal(id: string): boolean {
    // Planned dinners keep their title; they just lose the link to the saved meal.
    this.db.prepare('UPDATE dinner SET mealId = NULL WHERE mealId = :id').run({ id });
    return this.remove('meal', id);
  }
  dinners(from: string, to: string): Dinner[] {
    return this.all<Dinner>('SELECT * FROM dinner WHERE date >= :from AND date <= :to ORDER BY date', { from, to });
  }
  saveDinner(d: Dinner): void { this.put('dinner', d); }
  deleteDinner(date: string): void { this.db.prepare('DELETE FROM dinner WHERE date = :date').run({ date }); }

  // trips
  trips(): Trip[] { return this.all<Trip>('SELECT * FROM trip ORDER BY startsOn'); }
  saveTrip(t: Omit<Trip, 'id'> & { id?: string }): Trip {
    const full = { ...t, id: t.id ?? randomUUID(), demo: t.demo ?? false } as Trip;
    this.put('trip', full);
    return full;
  }
  deleteTrip(id: string): boolean { return this.remove('trip', id); }

  // settings
  settings(): Settings {
    const rows = this.all<{ key: string; value: string }>('SELECT * FROM setting');
    const stored = Object.fromEntries(rows.map(r => [r.key, JSON.parse(r.value)]));
    // The first TV mode kept two times instead of a list of screens.
    if (!stored.tvScreens && (stored.tvTodaySeconds || stored.tvClockSeconds)) {
      stored.tvScreens = [
        { screen: 'today', seconds: stored.tvTodaySeconds ?? 45 },
        { screen: 'clock', seconds: stored.tvClockSeconds ?? 20 },
      ];
    }
    const known = Object.entries(stored).filter(([k]) => k in DEFAULT_SETTINGS);
    return { ...DEFAULT_SETTINGS, ...Object.fromEntries(known) };
  }
  saveSettings(patch: Partial<Settings>): Settings {
    for (const [key, value] of Object.entries(patch)) {
      if (key in DEFAULT_SETTINGS && value !== undefined) this.put('setting', { key, value: JSON.stringify(value) });
    }
    return this.settings();
  }

  // sample data
  hasDemoData(): boolean {
    const row = this.db.prepare(
      'SELECT (SELECT count(*) FROM activity WHERE demo = 1) + (SELECT count(*) FROM event WHERE demo = 1) + (SELECT count(*) FROM trip WHERE demo = 1) AS n',
    ).get() as Row;
    return Number(row.n) > 0;
  }
  clearDemoData(): void {
    this.transaction(() => {
      this.db.exec('DELETE FROM activityException WHERE activityId IN (SELECT id FROM activity WHERE demo = 1)');
      this.db.exec('DELETE FROM activity WHERE demo = 1; DELETE FROM event WHERE demo = 1; DELETE FROM trip WHERE demo = 1;');
    });
  }
}

function padDate(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
