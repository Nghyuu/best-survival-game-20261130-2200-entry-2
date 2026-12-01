[![bounty](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/Nghyuu/best-survival-game-20261130-2200-entry-2/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/Nghyuu/best-survival-game-20261130-2200-entry-2/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)

# Castaway Cove

A stranded sailor on a small procedurally generated island. Survive **5 days** —
gather, craft, keep warm, stay fed and watered — then build a raft and sail home.

## How to play

Open `game/index.html` in a desktop browser (or run `node serve.ts` and open
http://localhost:8080). No build step, no network: plain canvas 2D, all art
drawn in code, all sounds synthesized with WebAudio.

| Key | Action |
| --- | --- |
| A / D or ← / → | Walk |
| W / Space | Jump |
| E | Gather driftwood, stone, coconuts — or drink at the spring |
| Mouse click | Attack (spear, once crafted, hits farther and harder) |
| 1 / 2 / 3 / 4 | Build campfire / spear / shelter / raft |
| Q | Eat a coconut (+hunger, +thirst) |
| F | Eat a fish (+hunger) |
| P / Esc | Pause · M mute · R restart after win/lose |

## Surviving

- **Meters:** health, hunger and thirst all tick down. An empty belly or a
  dry throat costs health. Coconuts come from shaking palms, fish from
  spearing the shallows, water from the freshwater spring.
- **Day / night:** a full day lasts 100 seconds. The sun and moon arc across
  the sky and the HUD dial tracks them.
- **Threats:** crabs pinch on the beach by day; a shark circles the shallows
  and bites anyone who wades out deep; on storm nights (days 2 and 4, and
  sometimes others) the cold drains health unless you are warm by a campfire
  or safe inside a shelter.
- **Crafting spends one resource to save another:** wood + stone become a
  campfire (warmth, slow healing), a spear (fish and defence), a shelter
  (storm-proof sleep), and finally — once you have a shelter and have
  survived to day 5 — a raft. Build the raft and you sail home: you win.
- **Lose** when health reaches zero.

## Layout

- `main.ts` — the hand-in program: copies `game/` + `screenshots/` to
  `$MAKEFUN_OUTPUT_DIR` and writes `dossier.json` with the vendored
  `vendor/makefun-game.ts` library. Requires `MAKEFUN_OUTPUT_DIR` (no
  fallback), resolves paths from its own location, never deletes the output
  directory.
- `refusal-report.ts` — lists every dossier refusal if the hand-in is refused.
- `game/index.html` — the page; `game/src/` holds one file per job:
  `main.js` (loop, input, state machine), `world.js` (seeded island, palms,
  spring, resources), `player.js` (movement, physics, meters), `creatures.js`
  (crabs, fish, shark, storm), `craft.js` (recipes, inventory, building),
  `render.js` (all canvas drawing), `hud.js` (bars, dial, inventory, craft
  panel, screens), `audio.js` (WebAudio effects), `rng.js` (seeded random),
  `shots.js` (deterministic screenshot scenes).
- `screenshots/` — 4 real renders of the game in a browser:
  `1-start.png` (title), `2-day.png` (midday, campfire + crab),
  `3-night.png` (storm night, shelter + shark), `4-raft.png` (day 5, raft).
  Capture a scene with `?shot=start|day|night|raft` on the page URL.
- `serve.ts` — a tiny static dev server. `LICENSE` — MIT.

## Screenshots

The cover is the title screen over the cove at dawn; the other three show
midday play with a lit campfire and an approaching crab, a storm night with
the shelter and the shark fin circling, and day 5 with the finished raft
waiting at the waterline.
