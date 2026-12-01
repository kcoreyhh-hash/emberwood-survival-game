# Emberwood — build log

> IMPORTANT: this is a hand-written log of the build steps, NOT a
> harness-recorded agent session. The make.fun transcript gate requires
> transcripts recorded by a supported harness (with the opening prompt
> word-for-word, provider/model/effort, system prompt, instruction files and
> MCP servers, and ≥30% of authored lines reproduced). This file does not
> satisfy that gate. An entry submitted with only this log would be ranked but
> take no paid place (`handed_over_places: none`). To enter for a paid place,
> rebuild or re-verify the entry inside a recorded harness session and bundle
> that session with the kit's `bundle` command.

## What was built

Emberwood — an original top-down 2D canvas survival game (no libraries, no
assets, no network requests). A forager with a lantern gathers wood, stone,
fibre and berries by day; crafts a campfire, torch, berry meal, cooked meat,
wood fence and wooden spear; and survives wolves at night. Health, hunger and
warmth are tracked; rain makes fires burn faster; a lit fire near the player
keeps wolves from biting; days survived score 500 each.

## Files (repo root `~/workspace/makefun-survival-game/`)

- `main.ts` — the hand-in program, authored in-session: copies `game/` and
  `screenshots/` to `/output` (or `$MAKEFUN_OUTPUT_DIR`) and writes
  `dossier.json` with the vendored `buildDossier`.
- `vendor/makefun-game.ts` — copied byte-for-byte from the kit starter
  (`sha256 dc67187521b24025ff952f8c231485a6eb92d6d71d29edd2a08154ffb4376129`).
- `game/index.html` + `game/src/config.js`, `random.js`, `world.js`,
  `craft.js`, `input.js`, `render.js`, `audio.js`, `shots.js`, `main.js` —
  the game, ES modules, no external references.
- `screenshots/` — 4 real renders (JPEG, 1280x800): `1-night.jpg` (cover),
  `2-day.jpg`, `3-craft.jpg`, `4-over.jpg`, taken in headless Chromium from
  the `?shot=` scenes in `shots.json` (seed 7).
- `shots.json` — the four staged scenes and their URLs.
- `LICENSE` — MIT. `README.md` — badges, how to run, how to play, layout.
  The `{owner}` / `{repo}` placeholders in the rank/reward badge URLs must be
  replaced with the real GitHub owner/repo before submitting.
- `.gitignore` — `out/`, `out1/`, `out2/`, `node_modules/`.

## Build steps (in order)

1. Read the bounty page and the requirements API
   (`https://make.fun/api/competitions/best-survival-game-20261130-2200/requirements`)
   and the kit (`RULES.txt`, `competition.yaml`, starter). Verified: $100
   USDC, 50 places, entries close 2026-12-01 22:00 UTC (2026-12-02 06:00
   Beijing), Round 3 cutoff 2026-12-01 16:00 UTC (2026-12-02 00:00 Beijing);
   game/ ≤993 entries / 48 MiB; screenshots 3–4, each ≤256 KiB, long side
   ≤1280, short side ≥480; dossier.json from `buildDossier`; public repo
   created after 2026-11-30 22:00 UTC with MIT licence, README badges,
   GitHub About website + `makefun` topic; entry signed by a Solana wallet.
2. Wrote the game in nine modules (see above), plus `main.ts`.
3. Installed Playwright + Chromium headless shell in `/tmp/pwtest`
   (`npm install playwright-core`, `npx playwright-core install chromium`).
4. Screenshot/playtest driver `/tmp/pwtest/shots.mjs` (kept outside the
   repo): serves `game/` on localhost:8080, loads each `?shot=` scene, waits
   for `window.__shotReady`, saves a JPEG; then starts the real game,
   walks with WASD, gathers with Space, tries crafting with Digit1, and
   records console/page errors and every network request.

## Bugs found by testing, and fixed

1. `render.js` imported the node-kind constants from `config.js`; they live
   in `world.js` — all four shots timed out with a module error. Fixed the
   import.
2. `render.js` used `DAY_FRACTION` without importing it — the HUD threw on
   every play frame. Fixed the import.
3. HUD bars overlapped their labels and the day/score text. Reworked the top
   bar (84 px, values inside the bars, day/score in their own column).
4. Gathering had no cooldown: holding the action key harvested 60x/second
   (Wood 123 in 34 s). Added a 0.4 s swing cooldown — then found
   `doAttack()` set `player.swing` before calling `doGather()`, which
   permanently blocked gathering (Wood 0). Moved the swing set to the wolf
   attack path only.
5. `world.js` `craft()` had its own hardcoded recipe costs, which disagreed
   with the HUD's `RECIPES` table (campfire 4 wood/2 stone in the world vs
   6/3 on the panel). `craft()` now reads costs from the single `RECIPES`
   table in `config.js`; the HUD reads the same table.
6. Campfires/fences could spawn inside a tree canopy (fire 21 px from a
   trunk, hidden in the craft screenshot). Added `buildSpot()`, which tries
   the facing side, then the other three sides, avoiding trees, rocks, fires
   and fences within 55 px.
7. Economy rebalance: yields cut (tree/rock 1 per hit, bush 2 berries,
   grass 1 fibre), swing 0.4 s, costs raised (campfire 6 wood + 3 stone,
   torch 3 + 2, fence 5, spear 4 + 2). Verified by simulation: 30 s of
   perfect gathering gives ~48 wood, 8 stone, 7 fibre, 12 berries.
8. Wolves could bite a player standing by a lit fire once it burned out in
   the rain during the night shot (player HP 0 in frame). Two fixes: a lit
   fire within 200 px of the player is a safe zone (wolves circle, do not
   bite), and the night shot feeds the fire while staging.

## Verification (all run 2026-12-01, before midnight Beijing)

- Syntax: every `game/src/*.js` parsed as an ES module with
  `node --experimental-vm-modules` — all OK.
- Headless Chromium (Playwright, 1280x800): all 4 `?shot=` scenes reached
  `__shotReady`; 0 console errors, 0 page errors; 50 requests, 0 external
  (all `http://localhost:8080`).
- Screenshots inspected visually: night (lit campfire, wolf at the edge of
  the light, rain, HUD clean), day (gathering, floaters, pond, dense
  forest), craft (campfire + fence + spear, recipe panel), game over
  ("The forest keeps you", stats, wolves behind the panel). All 1280x800
  JPEG, 45–69 KiB each (cap 256 KiB).
- Live playtest in the same browser run: started with Space, walked with
  WASD, gathered (+1 wood, Score 10), tried crafting with Digit1 ("Not
  enough wood — need 6"), no errors.
- `main.ts` run twice into two empty output dirs:
  `MAKEFUN_OUTPUT_DIR=out1 node main.ts` and `...=out2` — `diff -r out1
  out2` empty (byte-identical). Output: `dossier.json` (379,249 bytes,
  schema `makefun/dossier/v1`, cover 0, 4 images), `game/` 10 files,
  61,158 bytes (cap 993 files / 48 MiB), `screenshots/` 236,269 bytes.
- World simulation in Node (no browser): 40 s of scripted gathering and
  the staged `craft`/`night` scenes run to completion with sane inventory
  and a lit fire clear of trees.

## Still missing for submission (do NOT invent)

- A GitHub account and a public repo created after 2026-11-30T22:00:00Z,
  under the user's own account, with the README `{owner}`/`{repo}`
  placeholders filled in, GitHub About website = the bounty page and topic
  `makefun`.
- A make.fun account with a linked Solana wallet (to sign the entry; the
  prize is escrowed in USDC) and, if GitHub is not linked,
  `.makefun/owner.json` naming a wallet on the account.
- A harness-recorded transcript bundle (see the note at the top) — this log
  alone does not pass the transcript gate.
- The submission itself: nothing has been registered or submitted; there is
  no submission ID.

## Environment

Node v24.22.1, Python 3.12.3, Playwright Chromium Headless Shell
159.0.8154.6, Linux VM. Kit at `/tmp/makefun-kit`, requirements at
`/tmp/requirements.json` (both outside the repo so the repo contains no kit
files).
