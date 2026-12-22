// Field layouts. World units are feet: x runs end to end, y runs sideline to
// sideline, and the near sideline is y = 0.
export const YD = 3;

export const JOBS = [
  { id: 'peewee', name: 'Pee-wee practice', blurb: 'A 40-yard grid for Saturday flag football.', goal: 40, ez: 0, width: 25, every: 10, logo: 'star' },
  { id: 'middle', name: 'Middle school', blurb: 'Eighty yards with end zones, lines every 10.', goal: 80, ez: 10, width: 40, every: 10, logo: 'paw' },
  { id: 'friday', name: 'Friday night', blurb: 'The full field, lines every 5 yards.', goal: 100, ez: 10, width: 160 / 3, every: 5, logo: 'bolt' },
];

export function buildField(job) {
  const L = (job.goal + 2 * job.ez) * YD;
  const W = Math.round(job.width * YD * 100) / 100;
  const segs = [];
  const add = (x0, y0, x1, y1, kind, label) => segs.push({ x0, y0, x1, y1, kind, label });
  add(0, 0, L, 0, 'sideline', 'Near sideline');
  add(0, W, L, W, 'sideline', 'Far sideline');
  if (job.ez) {
    add(0, 0, 0, W, 'end', 'End line');
    add(L, 0, L, W, 'end', 'End line');
  }
  for (let yd = 0; yd <= job.goal; yd += job.every) {
    const x = (job.ez + yd) * YD;
    const goal = yd === 0 || yd === job.goal;
    add(x, 0, x, W, goal ? 'goal' : 'yard', goal ? 'Goal line' : `${Math.min(yd, job.goal - yd)}-yard line`);
  }
  return { L, W, segs, ez: job.ez * YD };
}

export const lineFeet = (segs) => segs.reduce((n, s) => n + Math.hypot(s.x1 - s.x0, s.y1 - s.y0), 0);
