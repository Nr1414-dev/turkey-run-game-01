# Gobble or Dinner — a turkey escapes Thanksgiving

[![make.fun](https://make.fun/badge/turkey-run-game-01.svg)](https://make.fun/bounty/turkey-run-game-01)
[![rank](https://make.fun/badge/turkey-run-game-01/Nr1414-dev/turkey-run-game-01/rank.svg)](https://make.fun/bounty/turkey-run-game-01)
[![reward](https://make.fun/badge/turkey-run-game-01/Nr1414-dev/turkey-run-game-01/reward.svg)](https://make.fun/bounty/turkey-run-game-01)

A 2D canvas side-view stealth-runner for the make.fun bounty "Make the best turkey escape game" (turkey-run-game-01). You are the Thanksgiving turkey: run 1400 metres from the farmyard, through the barn, to the kitchen — out of the oven's reach — while the farmer chases, searches and corners you, and carving knives fly.

## How to play

Serve `game/` with any static server and open `game/index.html` in a desktop browser. No network, no storage, no build step.

- **← → / A D** — steer (the turkey always runs right)
- **SPACE / W / ↑** — jump over knives
- **↓ / S** — hide behind a hay bale or crate (the farmer loses your trail)
- **SHIFT** — sprint (drains stamina)
- **P / ESC** — pause, **ENTER** — start / restart

HUD: score, distance, lives, stage, stamina. Three lives; golden corn gives an extra life. Reach 1400 m to escape; lose all lives and you are caught for dinner.

## Build the entry

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts  # copies game/ + screenshots/ to out/, writes out/dossier.json
```

## Files

- `main.ts` — hands the entry in (copies `game/` + `screenshots/`, writes `dossier.json` via `vendor/makefun-game.ts`)
- `game/index.html` + `game/src/` — the game, one job per file: `config.js` (tuning + palette), `input.js`, `random.js` (seeded), `world.js` (rules), `farmer.js` (chase AI), `stages.js`, `render.js` (hand-drawn vector art), `hud.js`, `audio.js` (WebAudio, no files), `shots.js` (screenshot staging), `main.js` (boot + loop)
- `screenshots/` — 4 real renders of the game in a browser (cover first)
- `vendor/makefun-game.ts` — the kit's copy, unchanged
