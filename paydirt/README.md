# Paydirt

A scrolling football running game. Steer the ball carrier up the field to the
end zone at the top without getting tackled. About half the field shows at once
and the view follows you. You get four
downs per level; score on 1st down for a 2-point bonus.

| Defender | From level | What he does |
| --- | --- | --- |
| Navy | 1 | Stands still |
| White | 1 | Slides side to side at a constant speed |
| Purple | 4 | Mirrors you left and right while you're in front of him |
| Orange | 7 | Dives at you once you enter his ring, then lies there for a moment |

Drag anywhere to steer, or use the arrow keys or WASD. M mutes.

Deploys to https://troylairson.github.io/catchall/paydirt/ from `main`.

## How it's built

Plain HTML/CSS/JS modules, no build step.

- `src/engine.js` — the rules, plus a solver that plays those same rules to
  find a winning run.
- `src/levels.js` — builds level N from a seed, and redraws it until the solver
  can beat it with room to spare and running straight up rarely works. Rows,
  speeds and defender types ramp up here.
- `src/draw.js` — the field and players, drawn on canvas.
- `src/main.js` — controls, downs, scoring, screens.
- `src/audio.js` — synthesized sounds.
- `sw.js` + `manifest.webmanifest` — offline play and home-screen install.

The current level, score and best are stored in `localStorage` on the device.

## Develop

```bash
npm test                  # rules, and levels 1-60 beatable
python3 -m http.server    # then open http://localhost:8000
```
