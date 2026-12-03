import { createContext, useContext, useEffect, useState } from 'react';
import type { Board, CalendarAccount, CalendarEvent, CalendarSource, EventSeries } from '../../shared/types';
import { dayOfMonth, formatTime, monthName, toZoned, weekdayName } from '../../shared/dates';
import { describeActivity, describeRule } from '../../shared/recurrence';
import { api } from '../api';
import { personById, type DayItem } from '../lib';
import { Avatar } from './Avatar';
import { QuickAdd } from './QuickAdd';

/** Opens the details card for a tapped item. `board` is the data the item came from
 *  (the Week view can be showing a different week from the rest of the wall). */
export type OpenDetails = (item: DayItem, board: Board) => void;

export const DetailsContext = createContext<OpenDetails | null>(null);
export const useOpenDetails = () => useContext(DetailsContext);

/** Props that make an element open the details card on tap or Enter, when it can. */
export function detailsProps(open: OpenDetails | null, item: DayItem, board: Board) {
  if (!open || item.kind === 'todo') return {};
  return {
    role: 'button',
    tabIndex: 0,
    'aria-label': `Details for ${item.title}`,
    onClick: (e: React.MouseEvent) => { e.stopPropagation(); open(item, board); },
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); open(item, board); }
    },
  } as const;
}

/** Calendar descriptions from Google can contain HTML; show them as plain text. */
function plainText(s: string): string {
  return s.replace(/<br\s*\/?>/gi, '\n').replace(/<\/p>/gi, '\n').replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').trim();
}

function useCalendarName(calendarId: string | undefined) {
  const [name, setName] = useState<string | null>(null);
  useEffect(() => {
    if (!calendarId || ['manual', 'sample'].includes(calendarId)) return;
    api<{ accounts: CalendarAccount[]; calendars: CalendarSource[] }>('GET', '/api/calendars').then(r => {
      const cal = r.calendars.find(c => c.id === calendarId);
      const acct = r.accounts.find(a => a.id === cal?.accountId);
      if (cal) setName(`${cal.name} · ${acct?.kind === 'google' ? 'Google' : 'iCloud'}${acct ? ` (${acct.username})` : ''}`);
    }).catch(() => {});
  }, [calendarId]);
  return name;
}

export function EventDetails({ board, item, onClose }: { board: Board; item: DayItem; onClose: () => void }) {
  const [editing, setEditing] = useState(false);
  const [confirm, setConfirm] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [series, setSeries] = useState<EventSeries | null>(null);

  const event: CalendarEvent | undefined = item.eventId ? board.events.find(e => e.id === item.eventId) : undefined;
  const activity = item.activityId ? board.activities.find(a => a.id === item.activityId) : undefined;
  const cancel = activity ? board.exceptions.find(x => x.activityId === activity.id && x.date === item.date && x.kind === 'cancel') : undefined;
  const seriesId = event?.id.startsWith('series:') ? event.id.split(':')[1] : null;
  const isOneOff = event?.calendarId === 'manual' && !seriesId;
  const calendarName = useCalendarName(event && !['manual', 'sample'].includes(event.calendarId) ? event.calendarId : undefined);

  useEffect(() => {
    if (!seriesId) return;
    api<{ series: EventSeries[] }>('GET', '/api/manual-events').then(r => setSeries(r.series.find(s => s.id === seriesId) ?? null)).catch(() => {});
  }, [seriesId]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !editing) onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, editing]);

  if (editing && event) return <QuickAdd board={board} target={{ personId: '', date: item.date }} edit={event} onClose={onClose} />;

  const run = async (fn: () => Promise<unknown>) => {
    setError(null);
    try { await fn(); onClose(); } catch (err) { setError((err as Error).message); }
  };

  const people = item.personIds.map(id => personById(board, id)).filter(Boolean) as Board['people'];
  const when = `${weekdayName(item.date)}, ${monthName(item.date)} ${dayOfMonth(item.date)}`;
  let time = item.allDay ? 'All day' : item.timeLabel;
  if (event && !event.allDay) {
    const s = toZoned(event.start, board.settings.timezone);
    const e = toZoned(event.end, board.settings.timezone);
    time = `${formatTime(s.time)}–${formatTime(e.time)}`;
  }
  const notes = plainText(event?.notes ?? activity?.notes ?? '');

  let source: string;
  if (activity) source = `Kid activity · ${describeActivity(activity)}`;
  else if (seriesId) source = series ? `Repeats · ${describeRule(series.rrule)} · added on the board` : 'Repeating event added on the board';
  else if (isOneOff) source = 'Added on the board';
  else if (event?.calendarId === 'sample') source = 'Sample event';
  else source = calendarName ? `From ${calendarName}` : 'From a synced calendar';

  return (
    <div className="sheet-backdrop" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="sheet details" role="dialog" aria-modal="true" aria-labelledby="details-title">
        <h2 id="details-title">{item.icon && `${item.icon} `}{item.title}</h2>
        {item.status !== 'on' && <p className="details-off">Not happening · {item.reason}</p>}
        <dl className="details-list">
          <div><dt>When</dt><dd>{when} · {time}{item.awayTimeLabel ? ` (${item.awayTimeLabel} there)` : ''}</dd></div>
          {people.length > 0 && (
            <div><dt>Who</dt><dd className="row wrap">{people.map(p => <span key={p.id} className="row"><Avatar person={p} size="sm" />{p.name}</span>)}</dd></div>
          )}
          {people.length === 0 && <div><dt>Who</dt><dd>Everyone</dd></div>}
          {(event?.location || activity?.location || item.location) && <div><dt>Where</dt><dd>{event?.location || item.location || activity?.location}</dd></div>}
          {item.note && <div><dt>Note</dt><dd>{item.note}</dd></div>}
          {notes && <div><dt>Notes</dt><dd className="details-notes">{notes}</dd></div>}
          <div><dt>Source</dt><dd className="muted">{source}</dd></div>
        </dl>

        {error && <p className="status error" role="alert">{error}</p>}

        {isOneOff && event && (confirm === 'delete'
          ? <div className="row wrap"><span>Delete “{event.title}”?</span>
              <button className="danger" onClick={() => run(() => api('DELETE', `/api/manual-events/${event.id}`))}>Delete</button>
              <button onClick={() => setConfirm(null)}>Keep it</button></div>
          : <div className="row wrap">
              <button className="primary" onClick={() => setEditing(true)}>Edit</button>
              <button className="danger" onClick={() => setConfirm('delete')}>Delete</button>
              <button onClick={onClose}>Close</button>
            </div>)}

        {seriesId && (confirm === 'delete-all'
          ? <div className="row wrap"><span>Delete every date of “{item.title}”?</span>
              <button className="danger" onClick={() => run(() => api('DELETE', `/api/event-series/${seriesId}`))}>Delete all</button>
              <button onClick={() => setConfirm(null)}>Keep them</button></div>
          : <div className="row wrap">
              <button className="primary" disabled={!series} onClick={() => run(() =>
                api('PUT', `/api/event-series/${seriesId}`, { skipDates: [...(series?.skipDates ?? []), item.date] }))}>
                Skip this date
              </button>
              <button className="danger" onClick={() => setConfirm('delete-all')}>Delete all dates</button>
              <a className="button" href="#/settings" onClick={onClose}>Edit in Settings</a>
            </div>)}

        {activity && (
          <div className="row wrap">
            {cancel
              ? <button className="primary" onClick={() => run(() => api('DELETE', `/api/exceptions/${cancel.id}`))}>Undo cancel</button>
              : item.status === 'on' && (
                <button className="primary" onClick={() => run(() =>
                  api('POST', '/api/exceptions', { activityId: activity.id, date: item.date, kind: 'cancel' }))}>
                  Cancel just this date
                </button>)}
            <a className="button" href={`#/activities/${activity.id}`} onClick={onClose}>Edit activity</a>
            <button onClick={onClose}>Close</button>
          </div>
        )}

        {event && !isOneOff && !seriesId && (
          <>
            <p className="hint">
              {event.calendarId === 'sample'
                ? 'Sample data. Remove all of it under Settings → Sample data.'
                : 'The board only reads this calendar. To change or delete this event, use the Calendar app; the board updates within 10 minutes.'}
            </p>
            <div className="row"><button onClick={onClose}>Close</button></div>
          </>
        )}
      </div>
    </div>
  );
}
