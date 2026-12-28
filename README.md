# Hammer & House — Aurora Ice Club Curling

[![make.fun bounty](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)
[![entry rank](https://make.fun/badge/best-curling-game-20261228-2125/mytlyy0745/curling-20261229/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)
[![entry reward](https://make.fun/badge/best-curling-game-20261228-2125/mytlyy0745/curling-20261229/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)

A complete curling match in the browser: eight ends, eight stones a side, hammer
advantage, guards, draws, take-outs, real curl and brooms that bend the line.
You skip the Aurora Reds against the Golds' AI skip on a top-down club sheet —
house, hog line, brush trails, per-end scoreboard and all. Every sound is
synthesised with WebAudio; the game is plain static files with no network use.

## Play

```sh
node serve.ts
# open http://localhost:8080
```

- **Mouse** aims, **A/D** fine-tunes the line, **Q/E** chooses the turn (curl).
- **Hold SPACE** (or mouse) to set the weight — Guard, Draw, Hack, Hit, Peel —
  and release to throw. The dotted preview bends the way the stone will.
- **Hold SPACE while it slides** to sweep: sweeping straightens the curl and
  carries the stone metres farther, leaving a polished brush trail.
- Closest stone to the button scores; count every stone closer than the
  opponent's best. Blank ends keep the hammer. **F** fast-forwards, **M** mutes,
  **R** restarts. `?demo=1` runs an AI-vs-AI exhibition.

## Layout

- `game/` — the playable game (`index.html`, `style.css`, `src/` modules split
  by job: `config`, `match`, `physics`, `ai`, `render`, `audio`, `scenarios`,
  `main`)
- `screenshots/` — renders of the game itself, cover first
- `main.ts` — hand-in program: copies `game/` and `screenshots/` to `/output`
  and writes `dossier.json` via the vendored kit library
- `vendor/makefun-game.ts` — the make.fun kit library, unchanged

Entered in [Make the best curling game](https://make.fun/bounty/best-curling-game-20261228-2125)
on make.fun. MIT licensed — see `LICENSE`.
