import { useEffect, useState } from 'react';
import { api, useBoard } from './api';
import { useApplyTheme, type ThemeChoice } from './theme';
import { TV_SIZES, TV_THEMES } from '../shared/types';
import { Wall } from './components/Wall';
import { PhoneAgenda } from './components/Phone';
import { KidsView } from './components/KidsView';
import { ListsView } from './components/Lists';
import { MealsView } from './components/Meals';
import { SettingsPage } from './components/Settings';
import { ActivityEditor, ActivityList } from './components/Activities';

function useHash(): string {
  const [hash, setHash] = useState(() => window.location.hash);
  useEffect(() => {
    const on = () => { setHash(window.location.hash); window.scrollTo(0, 0); };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return hash.replace(/^#\/?/, '');
}

/** TV mode's look and text size: from Settings, or from the address for one TV
 *  (e.g. #/tv?theme=dark&size=115). */
function tvOptions(query: string, board: { settings: { tvTheme: ThemeChoice; tvSize: number } } | null) {
  const q = new URLSearchParams(query);
  const theme = q.get('theme') as ThemeChoice | null;
  const size = Number(q.get('size'));
  return {
    theme: theme && TV_THEMES.includes(theme) ? theme : board?.settings.tvTheme,
    size: (TV_SIZES as readonly number[]).includes(size) ? size : board?.settings.tvSize ?? 100,
  };
}

function useIsWide(): boolean {
  const query = '(min-width: 900px) and (min-height: 560px)';
  const [wide, setWide] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const on = () => setWide(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return wide;
}

const TABS = [
  ['', 'Today'], ['lists', 'Lists'], ['meals', 'Meals'], ['kids', 'Kids'], ['settings', 'Settings'],
] as const;

/** If Google redirected straight back here (only when the browser runs on the box itself),
 *  finish the sign-in without the copy-and-paste step. */
function useGoogleReturn() {
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    if (!q.get('state') || !(q.get('code') || q.get('error'))) return;
    const pasted = window.location.href;
    window.history.replaceState(null, '', '/#/settings');
    api('POST', '/api/google/finish', { response: pasted }).catch(() => { /* Settings shows account status */ });
  }, []);
}

export function App() {
  useGoogleReturn();
  const [route, query = ''] = useHash().split('?');
  const wide = useIsWide();
  const { board, error, loadedAt } = useBoard();
  const tv = route === 'tv' ? tvOptions(query, board) : null;
  useApplyTheme(board, tv?.theme);

  if (!board) {
    return (
      <div className="loading">
        {error ? <><h1>Can’t reach the Family Board server</h1><p>{error}</p><p>It will keep trying.</p></> : <p>Loading…</p>}
      </div>
    );
  }

  // TV mode: the wall for a television, alternating Today and the clock.
  if (tv) return <Wall board={board} stale={!!error} loadedAt={loadedAt} tv tvSize={tv.size} />;

  // The wall layout: on wide screens at the home route, or anywhere at #/wall.
  if (route === 'wall' || (route === '' && wide)) {
    return <Wall board={board} stale={!!error} loadedAt={loadedAt} />;
  }

  const [section, sub, extra] = route.split('/');
  let page: React.ReactNode;
  if (section === 'kids') page = <div className="phone-page"><h1>Kids</h1><KidsView board={board} /></div>;
  else if (section === 'lists') page = <div className="phone-page"><h1>Lists</h1><ListsView board={board} /></div>;
  else if (section === 'meals') page = <div className="phone-page"><h1>Meals</h1><MealsView board={board} /></div>;
  else if (section === 'activities' && sub) page = <ActivityEditor key={route} board={board} id={sub === 'new' ? null : sub} personId={sub === 'new' ? extra : undefined} />;
  else if (section === 'activities') page = <ActivityList board={board} />;
  else if (section === 'settings') page = <SettingsPage board={board} />;
  else page = <PhoneAgenda today={board.today} />;

  return (
    <div className="phone">
      {error && <div className="notice warn">Can’t reach the server. Changes won’t save until it’s back.</div>}
      {board.syncProblems.map(p => (
        <a key={p.name} className="notice warn" href="#/settings">Calendar sync paused for {p.name}: {p.message} Fix it in Settings.</a>
      ))}
      <main>{page}</main>
      <nav className="tabbar" aria-label="Sections">
        {TABS.map(([path, label]) => (
          <a key={label} href={`#/${path}`}
            aria-current={(section || '') === path || (path === 'kids' && section === 'activities') ? 'page' : undefined}>{label}</a>
        ))}
        {wide && <a href="#/wall">Wall</a>}
      </nav>
    </div>
  );
}
