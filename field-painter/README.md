# Field Painter

A relaxing football-field painting game. You push a walk-behind line-marking
cart around a top-down field and paint the sidelines, end lines, goal lines
and yard lines. There's no clock. When every line is done the sun goes down,
the stadium lights come on, the crowd fills the bleachers and your work is
scored.

Once every line is down you pick a midfield logo (star, paw, bolt or
football) or skip it. A stencil goes down at the 50 for each colour and the
cart switches to a 3 ft wide nozzle: sweep it back and forth until the
shape is filled (96% per colour), and the next stencil goes down. The
stencil catches overspray, so nothing outside the shape counts against you.

Prototype. Three jobs: Pee-wee practice (about 2 minutes), Middle school
(about 6) and Friday night (about 15).

## Controls

- **Touch or mouse:** press and hold where you want to walk; the cart follows.
- **Keyboard:** arrows or WASD to push and steer, Shift to go slow.
- **Space** or the round button turns the spray on and off. Esc goes back to
  the job list; the job you left can be resumed.
- **Steady hands** (on by default): once the cart is close to a line and
  lined up with it, it settles onto it. Turn it off to own every wobble.

## Scoring

Each line is sampled every half foot. A sample counts as painted when the
sprayer passes within half a foot of it (the painted stripe is one foot
wide). A line is done at 97%.

- **Lines covered:** share of all samples painted.
- **Straightness:** average distance between your paint and the line it was
  meant for, where 1 ft off scores 0%.
- **Stray paint:** feet of paint more than 1 ft from any line.
- **Logo:** share of the logo's stencil openings filled, across all colours.
  It is shown on its own and doesn't change the stars.
- Stars: 1 for finishing, 2 with full coverage and 70%+ straightness, 3 with
  85%+ straightness and under 6% stray paint.

## How it's built

Plain HTML/CSS/JS modules, no build step.

- `src/fields.js`: field layouts (in feet) for each job.
- `src/coverage.js`: line sampling, coverage, straightness and stars, plus
  area coverage for the logo stencils.
- `src/logos.js`: the midfield logos, drawn as one shape per colour.
- `src/main.js`: cart physics, camera, canvas rendering, the dusk finale and the UI.
- `src/audio.js`: synthesized breeze, birds, spray hiss, cart roll, lights and crowd.

Best stars and settings are stored in `localStorage`.

## Develop

```bash
npm test                  # coverage and scoring checks
python3 -m http.server    # then open http://localhost:8000
```
