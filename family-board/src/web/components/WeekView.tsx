import { useState } from 'react';
import { EVERYONE, type Board, type Person } from '../../shared/types';
import { tappedEmptySpace } from './QuickAdd';
import { detailsProps, useOpenDetails } from './EventDetails';
import type { AddFn } from './TodayView';
import { addDays, dateRange, dayOfMonth, monthName, shortDate, startOfWeek, weekdayName } from '../../shared/dates';
import { useBoard } from '../api';
import { activeTrip, colorVar, familyTrip, itemsFor, personalTrip, type DayItem } from '../lib';
import { Avatar } from './Avatar';

function Chip({ board, item, person }: { board: Board; item: DayItem; person?: Person }) {
  const open = useOpenDetails();
  if (item.status !== 'on') {
    return (
      <div className={`chip off${open ? ' tappable' : ''}`} style={colorVar(person)} title={item.reason} {...detailsProps(open, item, board)}>
        <b>No {item.title.toLowerCase()}</b>{item.reason}
      </div>
    );
  }
  return (
    <div className={`chip${item.note ? ' changed' : ''}${open && item.kind !== 'todo' ? ' tappable' : ''}`} style={colorVar(person)} {...detailsProps(open, item, board)}>
      <b>{item.allDay ? 'All day' : item.timeLabel.split('–')[0]}</b>
      {item.icon && `${item.icon} `}{item.title}
    </div>
  );
}

function weekLabel(offset: number): string {
  if (offset === 0) return 'This week';
  if (offset === 1) return 'Next week';
  if (offset === -1) return 'Last week';
  return offset > 0 ? `In ${offset} weeks` : `${-offset} weeks ago`;
}

function rangeLabel(from: string, to: string): string {
  const sameMonth = monthName(from) === monthName(to);
  return `${monthName(from, true)} ${dayOfMonth(from)} – ${sameMonth ? '' : `${monthName(to, true)} `}${dayOfMonth(to)}`;
}

/** The week grid with arrows to page through weeks. Starts on the current week. */
export function WeekView({ board, onAdd }: { board: Board; onAdd?: AddFn }) {
  const [offset, setOffset] = useState(0);
  const from = addDays(startOfWeek(board.today), offset * 7);
  const to = addDays(from, 6);
  const other = useBoard({ from, to });
  // The current week is already loaded; other weeks load on demand.
  const shown = offset === 0 ? board : other.board && other.board.from === from ? other.board : null;

  return (
    <div className="week-page">
      <div className="week-nav">
        <button className="icon-btn" onClick={() => setOffset(o => o - 1)} aria-label="Previous week">‹</button>
        <div className="week-nav-label">
          <b>{weekLabel(offset)}</b>
          <span className="muted">{rangeLabel(from, to)}</span>
        </div>
        <button className="icon-btn" onClick={() => setOffset(o => o + 1)} aria-label="Next week">›</button>
        {offset !== 0 && <button className="link-btn" onClick={() => setOffset(0)}>Back to this week</button>}
      </div>
      {shown ? <WeekGrid board={shown} onAdd={onAdd} /> : <p className="empty">{other.error ?? 'Loading…'}</p>}
    </div>
  );
}

function WeekGrid({ board, onAdd }: { board: Board; onAdd?: AddFn }) {
  // Always one week, even when the board also loaded the next day.
  const days = dateRange(board.from, addDays(board.from, 6));
  const hasFamily = days.some(d => itemsFor(board, d, null).length > 0 || familyTrip(board, d));
  const rows: Array<Person | null> = [...board.people, ...(hasFamily ? [null] : [])];

  return (
    <div className="week" style={{ '--days': days.length } as React.CSSProperties}>
      <div />
      {days.map(d => {
        const off = board.schoolDays.find(s => s.date === d && s.kind === 'no_school');
        return (
          <div key={d} className={`wk-head${d === board.today ? ' today' : ''}${onAdd ? ' can-add' : ''}`}
            role={onAdd ? 'button' : undefined} tabIndex={onAdd ? 0 : undefined}
            aria-label={onAdd ? `Add an event for everyone on ${shortDate(d)}` : undefined}
            onClick={() => onAdd?.(EVERYONE, d)}
            onKeyDown={e => { if (onAdd && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); onAdd(EVERYONE, d); } }}>
            <div className="wk-dow">{weekdayName(d, true)}</div>
            <div className="wk-num">{dayOfMonth(d)}</div>
            {off && <div className="wk-school" title={off.label}>No school</div>}
          </div>
        );
      })}
      {rows.map(person => {
        const cells: React.ReactNode[] = [];
        for (let i = 0; i < days.length; i++) {
          const d = days[i];
          // Individual trips span a person's row; the family's trip spans the Family row.
          const trip = person ? personalTrip(board, person.id, d) : familyTrip(board, d);
          if (trip) {
            // One block across the consecutive days of the trip.
            let span = 1;
            while (i + span < days.length && days[i + span] <= trip.endsOn) span++;
            cells.push(
              <div key={d} className="wk-trip" style={{ gridColumn: `span ${span}`, ...colorVar(person ?? undefined) }}>
                <div className="wk-trip-city">✈ {person ? trip.city : `Family trip to ${trip.city}`}</div>
                <div className="wk-trip-row">{shortDate(trip.startsOn)} – {shortDate(trip.endsOn)}{trip.returnNote && ` · ${trip.returnNote}`}</div>
              </div>,
            );
            i += span - 1;
            continue;
          }
          const items = itemsFor(board, d, person?.id ?? null);
          cells.push(
            <div key={d} className={`wk-cell${d === board.today ? ' today' : ''}${onAdd ? ' can-add' : ''}`}
              onClick={e => { if (onAdd && tappedEmptySpace(e.target)) onAdd(person?.id ?? EVERYONE, d); }}>
              {items.map(it => <Chip key={it.key} board={board} item={it} person={person ?? undefined} />)}
            </div>,
          );
        }
        return (
          <div key={person?.id ?? 'family'} className="wk-row">
            <div className="wk-person">
              {person ? <><Avatar person={person} size="sm" away={!!activeTrip(board, person.id, board.today)} />{person.name}</> : <span className="family-label">Family</span>}
            </div>
            {cells}
          </div>
        );
      })}
      {board.dinners.length > 0 && (
        <div className="wk-row">
          <div className="wk-person"><span className="family-label">🍽 Dinner</span></div>
          {days.map(d => {
            const dinner = board.dinners.find(x => x.date === d);
            return <div key={d} className={`wk-cell wk-dinner${d === board.today ? ' today' : ''}`}>{dinner?.title ?? ''}</div>;
          })}
        </div>
      )}
    </div>
  );
}
