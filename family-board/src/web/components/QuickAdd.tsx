import { useEffect, useRef, useState } from 'react';
import { EVERYONE, type Board } from '../../shared/types';
import { shortDate } from '../../shared/dates';
import { api } from '../api';

export interface QuickAddTarget {
  /** A person's id, or EVERYONE. */
  personId: string;
  date: string;
}

/** True when a tap landed on something that already does its own thing (an event card,
 *  a checkbox, a link), so tapping the empty space around it can add an event instead. */
export function tappedEmptySpace(target: EventTarget | null): boolean {
  return !(target instanceof Element && target.closest('button, a, input, select, textarea, label, .ev, .todo, .trip, .chip, .wk-trip'));
}

/** A small form for adding a one-off event for a person on a day. It saves as a manual
 *  event, so it can be edited later under Settings → Events. */
export function QuickAdd({ board, target, onClose }: { board: Board; target: QuickAddTarget; onClose: () => void }) {
  const [personId, setPersonId] = useState(target.personId);
  const [date, setDate] = useState(target.date);
  const [title, setTitle] = useState('');
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [location, setLocation] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const titleRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    titleRef.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const who = personId === EVERYONE ? 'Everyone' : board.people.find(p => p.id === personId)?.name ?? '';
  const when = date === board.today ? 'today' : shortDate(date);

  return (
    <div className="sheet-backdrop" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <form className="sheet" role="dialog" aria-modal="true" aria-labelledby="qa-heading" onSubmit={async e => {
        e.preventDefault();
        setSaving(true);
        setError(null);
        try {
          await api('POST', '/api/manual-events', {
            personId, title, dates: [date], startTime: startTime || undefined, endTime: endTime || undefined, location,
          });
          onClose();
        } catch (err) { setError((err as Error).message); setSaving(false); }
      }}>
        <h2 id="qa-heading">Add for {who}, {when}</h2>
        <div className="field"><label htmlFor="qa-title">What</label>
          <input id="qa-title" ref={titleRef} value={title} placeholder="Dentist, field trip, buys lunch…" onChange={e => setTitle(e.target.value)} /></div>
        <div className="sheet-row">
          <div className="field"><label htmlFor="qa-who">Who</label>
            <select id="qa-who" value={personId} onChange={e => setPersonId(e.target.value)}>
              {board.people.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
              <option value={EVERYONE}>Everyone</option>
            </select></div>
          <div className="field"><label htmlFor="qa-date">Date</label>
            <input id="qa-date" type="date" value={date} onChange={e => setDate(e.target.value)} /></div>
        </div>
        <div className="sheet-row">
          <div className="field"><label htmlFor="qa-start">Starts (optional)</label>
            <input id="qa-start" type="time" value={startTime} onChange={e => setStartTime(e.target.value)} /></div>
          <div className="field"><label htmlFor="qa-end">Ends (optional)</label>
            <input id="qa-end" type="time" value={endTime} disabled={!startTime} onChange={e => setEndTime(e.target.value)} /></div>
        </div>
        <div className="field"><label htmlFor="qa-where">Where (optional)</label>
          <input id="qa-where" value={location} onChange={e => setLocation(e.target.value)} /></div>
        {error && <p className="status error" role="alert">{error}</p>}
        <div className="row">
          <button className="primary" disabled={saving || !title.trim() || !date}>{saving ? 'Adding…' : 'Add event'}</button>
          <button type="button" onClick={onClose}>Cancel</button>
        </div>
        <p className="hint">Leave the time empty for an all-day item. To repeat it or edit it later, use Settings → Events.</p>
      </form>
    </div>
  );
}
