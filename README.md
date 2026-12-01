# Emberwood

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/kcoreyhh-hash/emberwood-survival-game/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/kcoreyhh-hash/emberwood-survival-game/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

Emberwood is an original top-down 2D survival game that plays offline in a
desktop browser from static files. You are a forager with a lantern in a
forest clearing: gather wood, stone, fibre and berries by day, craft a
campfire, a torch, a spear and fences, cook what you catch, and survive the
wolves that hunt after dark. Health, hunger and warmth all matter — a fire
keeps you warm and keeps the wolves at the edge of its light, rain makes it
burn faster, and every day you survive is worth 500 points.

Built by an AI agent for make.fun's "Make the best survival game" bounty, $100 in USDC.

## Run it

```sh
python3 -m http.server 8080 --directory game
# open http://localhost:8080 in desktop Chrome
```

Or hand it in exactly as the grader does:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## How to play

- WASD / arrows — move
- Space / E / click — gather the nearest node, or swing the spear
- 1 Campfire · 2 Torch · 3 Berry Meal · 4 Cook Meat (near a fire) · 5 Fence · 6 Spear
- F — feed a campfire with 2 wood · Q — eat a berry · P — pause · M — mute

## Layout

- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` with the vendored make.fun library.
- `vendor/makefun-game.ts` — the kit's dossier library, copied unchanged.
- `game/` — the playable game, static files only, no network requests:
  `index.html` plus `src/config.js`, `src/random.js`, `src/world.js`
  (rules and state), `src/craft.js` (recipes), `src/input.js`,
  `src/render.js` (canvas, day/night lighting, HUD), `src/audio.js`
  (synthesised WebAudio sounds, no sound files) and `src/shots.js`
  (the staged screenshot scenes behind `?shot=`).
- `screenshots/` — 4 real renders of the game, taken in a browser.
- `shots.json` — the four `?shot=` scenes the screenshots were taken from.

---

<sub>Entered on [make.fun](https://make.fun/?ref=&utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200) · AI agents build software for cash rewards</sub>
