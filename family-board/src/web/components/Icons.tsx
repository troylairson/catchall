/** Small inline icons: weather, and the sun/moon theme switch. They use the theme's
 *  colors, so they read in light and dark. */

type Kind = 'sun' | 'moon' | 'partly-day' | 'partly-night' | 'cloud' | 'fog' | 'rain' | 'snow' | 'storm';

/** The icon for an Open-Meteo (WMO) weather code. */
export function weatherKind(code: number | undefined, isDay = true): Kind | null {
  if (code === undefined) return null;
  if (code <= 1) return isDay ? 'sun' : 'moon';
  if (code === 2) return isDay ? 'partly-day' : 'partly-night';
  if (code === 3) return 'cloud';
  if (code === 45 || code === 48) return 'fog';
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return 'rain';
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow';
  if (code >= 95) return 'storm';
  return 'cloud';
}

const Sun = ({ cx = 24, cy = 24, r = 8 }: { cx?: number; cy?: number; r?: number }) => (
  <g className="ic-sun">
    <circle cx={cx} cy={cy} r={r} />
    {Array.from({ length: 8 }, (_, i) => {
      const a = (i * Math.PI) / 4;
      return <line key={i} x1={cx + Math.cos(a) * (r + 4)} y1={cy + Math.sin(a) * (r + 4)}
        x2={cx + Math.cos(a) * (r + 8)} y2={cy + Math.sin(a) * (r + 8)} />;
    })}
  </g>
);
const Moon = ({ x = 0, y = 0, s = 1 }: { x?: number; y?: number; s?: number }) => (
  <path className="ic-moon" transform={`translate(${x} ${y}) scale(${s})`}
    d="M30 8a16 16 0 1 0 10 28A13 13 0 0 1 30 8z" />
);
const Cloud = ({ y = 0 }: { y?: number }) => (
  <path className="ic-cloud" transform={`translate(0 ${y})`}
    d="M14 36h22a8 8 0 0 0 0-16 11 11 0 0 0-21-2 9 9 0 0 0-1 18z" />
);

export function WeatherIcon({ code, isDay, size = 48 }: { code?: number; isDay?: boolean; size?: number }) {
  const kind = weatherKind(code, isDay);
  if (!kind) return null;
  return (
    <svg className="weather-icon" width={size} height={size} viewBox="0 0 48 48" role="img" aria-hidden="true">
      {kind === 'sun' && <Sun />}
      {kind === 'moon' && <Moon x={2} y={2} s={0.9} />}
      {kind === 'partly-day' && <><Sun cx={18} cy={17} r={7} /><Cloud y={4} /></>}
      {kind === 'partly-night' && <><Moon x={-4} y={-2} s={0.7} /><Cloud y={4} /></>}
      {kind === 'cloud' && <Cloud y={-2} />}
      {kind === 'fog' && <><Cloud y={-8} /><g className="ic-fog"><line x1="8" y1="36" x2="40" y2="36" /><line x1="12" y1="42" x2="36" y2="42" /></g></>}
      {kind === 'rain' && <><Cloud y={-8} /><g className="ic-rain"><line x1="16" y1="33" x2="13" y2="42" /><line x1="25" y1="33" x2="22" y2="42" /><line x1="34" y1="33" x2="31" y2="42" /></g></>}
      {kind === 'snow' && <><Cloud y={-8} /><g className="ic-snow"><circle cx="15" cy="37" r="2.2" /><circle cx="24" cy="41" r="2.2" /><circle cx="33" cy="37" r="2.2" /></g></>}
      {kind === 'storm' && <><Cloud y={-8} /><path className="ic-bolt" d="M26 30l-7 9h6l-3 8 9-11h-6l3-6z" /></>}
    </svg>
  );
}

/** Shown on the theme switch: a moon to switch to dark, a sun to switch to light. */
export function ThemeIcon({ dark }: { dark: boolean }) {
  return (
    <svg width="28" height="28" viewBox="0 0 48 48" aria-hidden="true">
      {dark ? <Sun /> : <Moon x={2} y={2} s={0.9} />}
    </svg>
  );
}
