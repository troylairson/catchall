import { useState } from 'react';
import { EVERYONE, type Board } from '../../shared/types';
import { addDays, dayOfMonth, monthName, startOfWeek, weekdayName } from '../../shared/dates';
import { useBoard, useNow } from '../api';
import { awayOn, colorVar, dinnerOn, itemsOn, nowMinutes, personById, type DayItem } from '../lib';
import { AwayMark, Avatar } from './Avatar';
import { TodoCheck } from './TodoCheck';
import { QuickAdd, type QuickAddTarget } from './QuickAdd';
import { EventDetails, detailsProps } from './EventDetails';

export function PhoneAgenda({ today }: { today: string }) {
  const [day, setDay] = useState(today);
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [adding, setAdding] = useState<QuickAddTarget | null>(null);
  const [detail, setDetail] = useState<{ item: DayItem; board: Board } | null>(null);
  const week = startOfWeek(day);
  const { board, error } = useBoard({ from: week, to: addDays(week, 6) });
  const now = useNow();

  if (!board) return <div className="phone-page"><p className="empty">{error ?? 'Loading…'}</p></div>;

  const { minutes, date: nowDate } = nowMinutes(board, now);
  const items = itemsOn(board, day).filter(i =>
    i.personIds.length === 0 ? !hidden.has('family') : i.personIds.some(id => !hidden.has(id)));
  const away = awayOn(board, day);
  const noSchool = board.schoolDays.find(d => d.date === day && d.kind === 'no_school');
  const toggle = (id: string) => setHidden(h => {
    const n = new Set(h);
    if (n.has(id)) n.delete(id); else n.add(id);
    return n;
  });

  return (
    <div className="phone-page">
      <header className="phone-head">
        <button className="icon-btn" onClick={() => setDay(addDays(day, -1))} aria-label="Previous day">‹</button>
        <div className="phone-title">
          <h1>{day === today ? 'Today' : weekdayName(day)}</h1>
          <div className="muted">{weekdayName(day)}, {monthName(day)} {dayOfMonth(day)}</div>
        </div>
        <button className="icon-btn" onClick={() => setDay(addDays(day, 1))} aria-label="Next day">›</button>
      </header>
      {day !== today && <button className="link-btn" onClick={() => setDay(today)}>Back to today</button>}

      {away.map(entry => (
        <div key={entry.trip.id} className="phone-away" style={colorVar(entry.person ?? undefined)}>
          <AwayMark entry={entry} />
          <span><b>{entry.label}</b>{entry.trip.returnNote && ` · ${entry.trip.returnNote}`}</span>
        </div>
      ))}
      {noSchool && <div className="phone-school">🏫 No school · {noSchool.label}</div>}
      {dinnerOn(board, day) && <a className="phone-dinner" href="#/meals">🍽 Dinner: <b>{dinnerOn(board, day)!.title}</b></a>}

      <div className="filters" role="group" aria-label="Show people">
        {board.people.map(p => (
          <button key={p.id} aria-pressed={!hidden.has(p.id)} onClick={() => toggle(p.id)} style={colorVar(p)}>
            <span className="dot" />{p.name}
          </button>
        ))}
        <button aria-pressed={!hidden.has('family')} onClick={() => toggle('family')}>
          <span className="dot family" />Family
        </button>
      </div>

      <button className="primary phone-add" onClick={() => setAdding({ personId: EVERYONE, date: day })}>+ Add event</button>
      {adding && <QuickAdd board={board} target={adding} onClose={() => setAdding(null)} />}
      {detail && <EventDetails board={detail.board} item={detail.item} onClose={() => setDetail(null)} />}

      <div className="agenda">
        {items.length === 0 && <p className="empty">Nothing on the calendar.</p>}
        {items.map(i => {
          const people = i.personIds.map(id => personById(board, id)).filter(Boolean) as Board['people'];
          const past = day < nowDate || (day === nowDate && !i.allDay && i.endMinutes < minutes);
          const off = i.status !== 'on';
          if (i.kind === 'todo') {
            return (
              <div key={i.key} className="agenda-item agenda-todo" style={colorVar(people[0])}>
                <TodoCheck itemId={i.itemId!} done={!!i.done} title={i.title} detail={i.timeLabel} />
                <span className="agenda-people">{people.map(p => <Avatar key={p.id} person={p} size="sm" />)}</span>
              </div>
            );
          }
          return (
            <div key={i.key} className={`agenda-item tappable${past ? ' past' : ''}${off ? ' off' : ''}`} style={colorVar(people[0])}
              {...detailsProps((item, from) => setDetail({ item, board: from }), i, board)}>
              <span className="agenda-time">{i.allDay ? 'All day' : i.timeLabel.split('–')[0]}</span>
              <div className="agenda-body">
                <div className="agenda-title">{i.icon} {i.title}</div>
                <div className="agenda-detail">
                  {off ? `Not today · ${i.reason}` : [i.awayTimeLabel && `${i.awayTimeLabel} there`, i.location, i.note].filter(Boolean).join(' · ')}
                </div>
              </div>
              <span className="agenda-people">{people.map(p => <Avatar key={p.id} person={p} size="sm" />)}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
