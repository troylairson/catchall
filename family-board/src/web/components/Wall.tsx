import { useEffect, useRef, useState } from 'react';
import { TV_SCREEN_NAMES, type Board, type ListItem, type TvScreen } from '../../shared/types';
import { addDays, dayOfMonth, formatTime, monthName, toZoned, weekdayName } from '../../shared/dates';
import { awayOn, dinnerOn, isDimTime, itemsOn, nowMinutes, personById, tripProgress, type DayItem } from '../lib';
import { api, useNow } from '../api';
import { ThemeIcon, WeatherIcon } from './Icons';
import { isDarkNow, toggleTheme, useThemeChoice } from '../theme';
import { AwayMark, Avatar, Sleeps } from './Avatar';
import { TodayView } from './TodayView';
import { WeekView } from './WeekView';
import { KidsView } from './KidsView';
import { QuickAdd, type QuickAddTarget } from './QuickAdd';
import { DetailsContext, EventDetails } from './EventDetails';
import { MealsView } from './Meals';
import { ListsView } from './Lists';

type View = 'today' | 'week' | 'kids' | 'meals' | 'lists';
const VIEW_LABELS: Record<View, string> = { today: 'Today', week: 'Week', kids: 'Kids', meals: 'Meals', lists: 'Lists' };
/** TV mode lays the board out on a 1280×720 canvas and scales it to fill the screen,
 *  since TVs report anything from 960×540 to 3840×2160 to web pages. A larger text
 *  size makes the canvas smaller, so everything is drawn bigger. */
const TV_W = 1280, TV_H = 720;
const TV_HOLD_MS = 2 * 60_000;
const TV_DOCK_MS = 8_000;

function useTvScale(on: boolean, sizePct: number): React.CSSProperties | undefined {
  const [size, setSize] = useState(() => ({ w: window.innerWidth, h: window.innerHeight }));
  useEffect(() => {
    if (!on) return;
    const onResize = () => setSize({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [on]);
  if (!on) return undefined;
  const z = Math.min(size.h / TV_H, size.w / TV_W) * sizePct / 100;
  const w = size.w / z, h = size.h / z;
  // --tvw and --tvh are 1% of the canvas, standing in for vw and vh, which don't follow the zoom.
  return { zoom: z, width: w, height: h, '--tvw': `${w / 100}px`, '--tvh': `${h / 100}px` } as React.CSSProperties;
}

function clock(board: Board, now: Date) {
  const { minutes } = nowMinutes(board, now);
  const t = formatTime(`${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`);
  return { time: t.replace(/ [AP]M$/, ''), ampm: t.slice(-2), full: t };
}

function AwayBanners({ board }: { board: Board }) {
  const away = awayOn(board, board.today);
  if (!away.length) return null;
  return (
    <div className="away-list">
      {away.map(entry => {
        const { person, trip } = entry;
        const prog = tripProgress(trip, board.today);
        const home = prog.left === 0 ? 'home tonight' : `home ${weekdayName(trip.endsOn)}`;
        return (
          <div key={trip.id} className="away-banner" style={{ '--c': person?.color ?? 'var(--family)' } as React.CSSProperties}>
            <AwayMark entry={entry} />
            <span><b>{entry.label}</b> · {home}</span>
            <Sleeps total={prog.total} done={prog.done} />
          </div>
        );
      })}
    </div>
  );
}

/** A sun/moon button in the corner of the clock screen: one tap switches light and dark. */
function ThemeSwitch({ board }: { board: Board }) {
  const choice = useThemeChoice();
  const dark = isDarkNow(choice, board);
  return (
    <button type="button" className="theme-switch" onClick={() => toggleTheme(board)}
      aria-label={dark ? 'Switch to light' : 'Switch to dark'} title={dark ? 'Switch to light' : 'Switch to dark'}>
      <ThemeIcon dark={dark} />
    </button>
  );
}

function IdleScreen({ board, now, onWake }: { board: Board; now: Date; onWake: () => void }) {
  // To-dos checked off on this screen, kept here so they stay visible and animate.
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const c = clock(board, now);
  const { minutes } = nowMinutes(board, now);
  const upcoming = itemsOn(board, board.today)
    .filter(i => !i.allDay && i.status === 'on' && i.minutes >= minutes)
    .slice(0, 3);
  const away = awayOn(board, board.today);
  const dinner = dinnerOn(board, board.today);
  const cook = dinner?.cookId ? personById(board, dinner.cookId) : undefined;
  // Family to-dos due by today (or with no date): open ones, plus ones checked off today,
  // which stay in place, checked, until tomorrow. Later ones (like tomorrow's chore) wait.
  const todoLists = new Set(board.lists.filter(l => l.kind === 'todo').map(l => l.id));
  const tz = board.settings.timezone;
  const isDone = (i: ListItem) => checked[i.id] ?? i.done;
  const todos = board.items
    .filter(i => todoLists.has(i.listId) && (!i.dueOn || i.dueOn <= board.today))
    .filter(i => !isDone(i) || i.id in checked || (i.doneAt && toZoned(i.doneAt, tz).date === board.today))
    .sort((a, b) => (a.dueOn ?? '9999').localeCompare(b.dueOn ?? '9999') || a.createdAt.localeCompare(b.createdAt));
  const openTodos = todos.filter(i => !isDone(i));
  // Three rows: open ones first, then checked ones, shown in their usual order.
  const picked = new Set([...openTodos, ...todos.filter(isDone)].slice(0, 3).map(i => i.id));
  const shownTodos = todos.filter(i => picked.has(i.id));
  const hiddenOpen = openTodos.filter(i => !picked.has(i.id)).length;
  const toggle = (item: ListItem) => {
    const done = !isDone(item);
    setChecked(c => ({ ...c, [item.id]: done }));
    api('PUT', `/api/items/${item.id}`, { done })
      .catch(() => setChecked(c => ({ ...c, [item.id]: !done })));
  };
  const tomorrow = addDays(board.today, 1);
  // To-dos already have their own section on this screen.
  const tomorrowItems = itemsOn(board, tomorrow).filter(i => i.status === 'on' && i.kind !== 'todo');
  const tomorrowDinner = dinnerOn(board, tomorrow);
  const noSchoolTomorrow = board.schoolDays.find(d => d.date === tomorrow && d.kind === 'no_school');
  return (
    <div className="idle" onClick={onWake}>
      <div className="idle-main">
        <div className="idle-clock">{c.time}<span>{c.ampm}</span></div>
        <div className="idle-date">{weekdayName(board.today)}, {monthName(board.today)} {dayOfMonth(board.today)}</div>
        {board.weather && (
          <div className="idle-wx">
            <WeatherIcon code={board.weather.code} isDay={board.weather.isDay} size={64} />
            <b>{board.weather.temperature}°</b>
            <span>{board.weather.description} · high {board.weather.high}°, low {board.weather.low}°</span>
          </div>
        )}
      </div>
      <div className="idle-side">
        <h2>Up next</h2>
        {upcoming.length === 0 && <div className="idle-up muted">Nothing else today</div>}
        {upcoming.map(i => {
          const p = personById(board, i.personIds[0]);
          return (
            <div key={i.key} className="idle-up">
              <span className="idle-time">{i.timeLabel.split('–')[0]}</span>
              {p && <Avatar person={p} size="sm" />}
              <span>{i.icon} {i.title}</span>
            </div>
          );
        })}
        {dinner && <>
          <h2>Dinner tonight</h2>
          <div className="idle-up" style={{ '--c': cook?.color ?? 'var(--warn)' } as React.CSSProperties}>
            <span className="idle-dinner">🍽 {dinner.title}</span>
            {cook && <><Avatar person={cook} size="sm" /><span className="idle-cook">{cook.name} cooking</span></>}
          </div>
        </>}
        {todos.length > 0 && <>
          <h2>To do</h2>
          {shownTodos.map(t => {
            const p = t.personId ? personById(board, t.personId) : undefined;
            const done = isDone(t);
            const overdue = !done && t.dueOn && t.dueOn < board.today;
            return (
              <button key={t.id} type="button" role="checkbox" aria-checked={done}
                className={`idle-up idle-todo${done ? ' checked' : ''}`} style={{ '--c': p?.color ?? 'var(--family)' } as React.CSSProperties}
                onClick={e => { e.stopPropagation(); toggle(t); }}>
                <span className="idle-box" aria-hidden="true">
                  <svg viewBox="0 0 20 20"><path d="M4.5 10.5l3.5 3.5 7.5-8" /></svg>
                </span>
                <span className="idle-todo-text">{t.text}</span>
                {p && <Avatar person={p} size="sm" />}
                {!done && t.dueOn && t.dueOn <= board.today && <span className={`idle-due${overdue ? ' overdue' : ''}`}>{overdue ? 'Overdue' : 'Today'}</span>}
              </button>
            );
          })}
          {hiddenOpen > 0 && <div className="idle-more">+ {hiddenOpen} more on Lists</div>}
        </>}
        {(tomorrowItems.length > 0 || tomorrowDinner || noSchoolTomorrow) && <>
          <h2>Tomorrow · {weekdayName(tomorrow)}</h2>
          {noSchoolTomorrow && <div className="idle-up idle-note">🏫 No school · {noSchoolTomorrow.label}</div>}
          {tomorrowItems.slice(0, 3).map(i => {
            const p = personById(board, i.personIds[0]);
            return (
              <div key={i.key} className="idle-up">
                <span className="idle-time">{i.allDay ? (i.kind === 'todo' ? 'To do' : 'All day') : i.timeLabel.split('–')[0]}</span>
                {p && <Avatar person={p} size="sm" />}
                <span>{i.icon} {i.title}</span>
              </div>
            );
          })}
          {tomorrowItems.length > 3 && <div className="idle-more">+ {tomorrowItems.length - 3} more tomorrow</div>}
          {tomorrowDinner && <div className="idle-up idle-note">🍽 Dinner: {tomorrowDinner.title}</div>}
        </>}
        {away.length > 0 && <>
          <h2>Away</h2>
          {away.map(entry => {
            const { person, trip } = entry;
            const prog = tripProgress(trip, board.today);
            return (
              <div key={trip.id} className="idle-up" style={{ '--c': person?.color ?? 'var(--family)' } as React.CSSProperties}>
                <AwayMark entry={entry} />
                <span>{entry.label}</span>
                <Sleeps total={prog.total} done={prog.done} />
              </div>
            );
          })}
        </>}
      </div>
      <button type="button" className="idle-hint" onClick={e => { e.stopPropagation(); onWake(); }}>Tap anywhere to open the board</button>
    </div>
  );
}

/** Keeps the screen on while the board is visible, where the browser allows it. */
function useWakeLock() {
  useEffect(() => {
    let lock: { release: () => Promise<void> } | null = null;
    const request = async () => {
      try {
        const nav = navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } };
        if (document.visibilityState === 'visible' && nav.wakeLock) lock = await nav.wakeLock.request('screen');
      } catch { /* not allowed; the device's own sleep settings apply */ }
    };
    void request();
    document.addEventListener('visibilitychange', request);
    return () => { document.removeEventListener('visibilitychange', request); void lock?.release(); };
  }, []);
}

export function Wall({ board, stale, loadedAt, tv = false, tvSize = 100 }: {
  board: Board; stale: boolean; loadedAt: Date | null; tv?: boolean; tvSize?: number;
}) {
  const now = useNow(15_000);
  const [view, setView] = useState<View>('today');
  const [adding, setAdding] = useState<QuickAddTarget | null>(null);
  const [detail, setDetail] = useState<{ item: DayItem; board: Board } | null>(null);
  const [idle, setIdle] = useState(false);
  const lastTouch = useRef(Date.now());
  // TV mode: when the remote was last used (0 = not recently), and whether the dock shows.
  const [heldAt, setHeldAt] = useState(0);
  const [remote, setRemote] = useState(false);
  const tvStyle = useTvScale(tv, tvSize);
  // TV mode: which step of the rotation is showing.
  const [step, setStep] = useState(0);
  useWakeLock();

  // TV mode: the screens from Settings, in turn. Using the remote pauses this for a while,
  // after which it starts again from the first screen.
  const steps = board.settings.tvScreens;
  const stepsKey = JSON.stringify(steps);
  const show = (s: TvScreen) => {
    if (s === 'clock') setIdle(true);
    else { setIdle(false); setView(s); }
  };
  useEffect(() => {
    if (!tv) return;
    setStep(0);
    setHeldAt(0);
    show(steps[0].screen);
    // Start over when the screens are changed in Settings.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tv, stepsKey]);
  useEffect(() => {
    if (!tv) return;
    const current = steps[step % steps.length];
    const wait = heldAt ? heldAt + TV_HOLD_MS - Date.now() : current.seconds * 1000;
    const id = window.setTimeout(() => {
      const next = heldAt ? 0 : (step + 1) % steps.length;
      setHeldAt(0);
      setStep(next);
      show(steps[next].screen);
    }, Math.max(1000, wait));
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tv, step, heldAt, stepsKey]);

  // TV mode: ◀ ▶ on the remote step through all the views and the clock.
  const screen: TvScreen = idle ? 'clock' : view;
  useEffect(() => {
    if (!tv) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      const all = TV_SCREEN_NAMES;
      const i = all.indexOf(screen);
      show(all[(i + (e.key === 'ArrowRight' ? 1 : all.length - 1)) % all.length]);
      setHeldAt(Date.now());
      setRemote(true);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [tv, screen]);
  useEffect(() => {
    if (!remote) return;
    const id = window.setTimeout(() => setRemote(false), TV_DOCK_MS);
    return () => window.clearTimeout(id);
  }, [remote, heldAt]);

  // Go idle after a few minutes without a touch (TV mode switches on its own instead).
  useEffect(() => {
    if (tv) return;
    const touch = () => { lastTouch.current = Date.now(); };
    window.addEventListener('pointerdown', touch);
    window.addEventListener('keydown', touch);
    const id = window.setInterval(() => {
      if (Date.now() - lastTouch.current > board.settings.idleMinutes * 60_000) { setIdle(true); setView('today'); }
    }, 10_000);
    return () => { window.removeEventListener('pointerdown', touch); window.removeEventListener('keydown', touch); window.clearInterval(id); };
  }, [tv, board.settings.idleMinutes]);

  // Reload once a night to clear any memory build-up on an always-on screen.
  useEffect(() => {
    const id = window.setInterval(() => {
      const { minutes } = nowMinutes(board, new Date());
      if (minutes === 3 * 60 + 30) window.location.reload();
    }, 60_000);
    return () => window.clearInterval(id);
  }, [board]);

  const dim = isDimTime(board, now);
  const c = clock(board, now);

  return (
    <div className={`wall${dim ? ' dim' : ''}${tv ? ' tv' : ''}${remote ? ' remote' : ''}`} style={tvStyle}>
      <header className="topbar">
        <div>
          <div className="date-big">{weekdayName(board.today)}, {monthName(board.today, true)} {dayOfMonth(board.today)}</div>
          <div className="date-sub">{c.full}</div>
        </div>
        <AwayBanners board={board} />
        <div className="topbar-right">
          {board.weather && (
            <div className="weather">
              <div className="wx-t"><WeatherIcon code={board.weather.code} isDay={board.weather.isDay} size={36} />{board.weather.temperature}°</div>
              <div className="wx-d">{board.weather.description} · high {board.weather.high}°</div>
            </div>
          )}
        </div>
      </header>

      {(stale || board.hasDemoData || board.syncProblems.length > 0) && (
        <div className="notices">
          {board.syncProblems.map(p => (
            <span key={p.name} className="notice warn">Calendar sync paused for {p.name}: {p.message}</span>
          ))}
          {stale && <span className="notice warn">Can’t reach the server. Showing what it had at {loadedAt ? loadedAt.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : 'last load'}.</span>}
          {board.hasDemoData && <span className="notice">Showing sample data. Remove it in Settings on your phone.</span>}
        </div>
      )}

      <DetailsContext.Provider value={(item, from) => setDetail({ item, board: from })}>
      <main className="wall-view">
        {view === 'today' && <TodayView board={board} now={now} onAdd={tv ? undefined : (personId, date) => setAdding({ personId, date })} />}
        {view === 'week' && <WeekView board={board} onAdd={tv ? undefined : (personId, date) => setAdding({ personId, date })} />}
        {view === 'kids' && <KidsView board={board} />}
        {view === 'meals' && <MealsView board={board} />}
        {view === 'lists' && <ListsView board={board} />}
      </main>
      </DetailsContext.Provider>
      {detail && <EventDetails board={detail.board} item={detail.item} onClose={() => setDetail(null)} />}

      <nav className="dock" aria-label="Board views">
        {(Object.keys(VIEW_LABELS) as View[]).map(v => (
          <button key={v} aria-pressed={screen === v} onClick={() => { setIdle(false); setView(v); if (tv) setHeldAt(Date.now()); }}>
            {VIEW_LABELS[v]}
          </button>
        ))}
        <span className="dock-sep" />
        <button aria-pressed={tv && idle} onClick={() => { setIdle(true); if (tv) setHeldAt(Date.now()); }}>Clock</button>
        {!tv && <a className="dock-link" href="#/settings">Settings</a>}
      </nav>

      {adding && <QuickAdd board={board} target={adding} onClose={() => setAdding(null)} />}
      {idle && <IdleScreen board={board} now={now} onWake={() => {
        lastTouch.current = Date.now();
        setIdle(false);
        if (tv) setHeldAt(Date.now());
      }} />}
      {idle && !tv && <ThemeSwitch board={board} />}
    </div>
  );
}
