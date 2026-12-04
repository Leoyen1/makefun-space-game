# Kestrel Reach

[![make.fun bounty](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/Leoyen1/makefun-space-game/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/Leoyen1/makefun-space-game/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

Pilot the survey ship **SS Wayfinder** across a 3600 × 2200 sector, scan all six
keystone worlds — the ice of Veyra, the lava of Keth Prime, the jungles of Ilara,
the deserts of Tarnok, the rings of Sable-9 and the oceans of Mirell — then bring
the survey home to Meridian Station before the ten-minute clock runs out.

## Play

```sh
node serve.ts --port 8901
# open http://localhost:8901/
```

Or serve `game/` with any static HTTP server and open `game/index.html`.

## Controls

- **WASD / arrow keys** — thrust (burns fuel)
- **Click** empty space — autopilot to that point
- **Click** a planet or anomaly — select it and fly to it
- **Space** — scan the selected world (1.2 s channel, reveals resources and hazard)
- **E** — harvest the selected world (2.6 s channel)
- **P** — pause · **M** — mute · **R** — fly again after the survey ends

## The survey

- **Fuel is a decision.** Thrust burns it; gas giants can be skimmed for +45 fuel,
  and Meridian Station refuels you for free while docked.
- **A solar flare** sweeps the sector from T+150 — keep clear or take hull damage.
- **Score** comes from scans (keystones are worth 40), harvested cargo
  (He-3, titanium, xenoculture, relics), the derelict SS Halcyon, the Voss Artifact,
  and a time bonus for finishing early.
- **Win** by charting all six keystones and docking at Meridian Station.
  **Lose** by losing your hull, running dry and drifting to a stop, or letting
  the clock run out.

All art is drawn on canvas and all sound is synthesized with WebAudio — no
external files, no network requests. The game runs entirely from static files
under `game/`.

## Layout

- `game/index.html` — canvas + HUD
- `game/src/config.js` — sector, bodies and balance
- `game/src/world.js` — sector state, scan / harvest / scoring, flare
- `game/src/ship.js` — thrust physics and autopilot
- `game/src/render.js` — canvas drawing and minimap
- `game/src/ui.js` — HUD, log, objectives, banners, overlays
- `game/src/input.js` — keyboard and mouse
- `game/src/audio.js` — synthesized WebAudio effects
- `game/src/shots.js` — staged screenshot scenes (`?shot=cover|scan|discovery|victory&seed=1`)
- `game/src/main.js` — game loop and states
- `main.ts` — hand-in entrypoint: copies `game/` + `screenshots/` to `/output` and writes `dossier.json`
- `serve.ts` — local static server

Built for the [make.fun bounty "Make the best space exploration game"](https://make.fun/bounty/best-space-exploration-game-20261204-1200).
