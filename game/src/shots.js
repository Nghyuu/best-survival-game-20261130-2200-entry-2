// shots.js — deterministic scenes for the entry's screenshots.
// ?shot=start  → the title screen over the cove at dawn
// ?shot=day    → midday on day 2: campfire built, a crab closing in
// ?shot=night  → a storm night on day 3: shelter built, shark fin circling
// ?shot=raft   → day 5 afternoon: the raft ready at the waterline
// Each scene sets the same world every time, so the screenshots are
// reproducible renders of the real game, never composites.

import { createWorld } from './world.js';
import { createPlayer } from './player.js';
import { createShark, spawnCrab } from './creatures.js';
import { mulberry32 } from './rng.js';

export function applyShot(game, shot) {
  const rng = mulberry32(20261130);
  if (shot === 'start') {
    game.mode = 'title';
    game.time = 0.22; // bright morning behind the title
    game.camX = 560;
    return;
  }
  if (shot === 'day') {
    game.mode = 'play';
    game.day = 2;
    game.time = 0.3; // midday
    game.player.wood = 4; game.player.stone = 3; game.player.coconut = 2; game.player.fish = 1;
    game.player.x = 1180;
    game.player.y = game.world.groundY(1180) - 46;
    game.player.hp = 82; game.player.hunger = 64; game.player.thirst = 71;
    game.world.campfires.push({ x: 1080, y: game.world.groundY(1080), fuel: 100 });
    game.world.logs[0].taken = true;
    game.world.stones[0].taken = true;
    game.crabs.push({ x: 1290, y: game.world.groundY(1290), hp: 3, dir: -1, speed: 40, pinchCd: 0, walkPhase: 2, dead: false });
    game.toast = 'Day 2 — the campfire is lit, but a crab is coming';
    game.toastTimer = 99;
    game.score = 120; game.crafted = 1; game.gathered = 6;
    game.camX = 620;
    return;
  }
  if (shot === 'night') {
    game.mode = 'play';
    game.day = 3;
    game.time = 0.78; // deep night
    game.storm = true;
    game.player.wood = 6; game.player.stone = 4; game.player.coconut = 1; game.player.fish = 2;
    game.player.hasSpear = true;
    game.player.x = 1250;
    game.player.y = game.world.groundY(1250) - 46;
    game.player.hp = 74; game.player.hunger = 52; game.player.thirst = 48;
    game.world.shelters.push({ x: 1150, y: game.world.groundY(1150) });
    game.world.campfires.push({ x: 1330, y: game.world.groundY(1330), fuel: 100 });
    game.shark.x = 2240; // fin circling in the open water at the right edge
    game.shark.finUp = 1;
    game.crabs.push({ x: 1080, y: game.world.groundY(1080), hp: 3, dir: 1, speed: 44, pinchCd: 0, walkPhase: 1, dead: false });
    game.toast = 'Night 3 — a storm! Shelter from the rain, mind the shark';
    game.toastTimer = 99;
    game.flash = 0.7;
    game.score = 285; game.crafted = 3; game.gathered = 14; game.fishCaught = 1;
    // Pre-fill the rain so the still screenshot shows the storm.
    for (let i = 0; i < 90; i++) {
      game.world.rainDrops.push({ x: rng() * 2400, y: rng() * 700, v: 520 + rng() * 180 });
    }
    game.camX = 1000; // right edge: open sea with the shark fin in frame
    return;
  }
  if (shot === 'raft') {
    game.mode = 'play';
    game.day = 5;
    game.time = 0.38; // bright afternoon
    game.player.wood = 2; game.player.stone = 1; game.player.coconut = 3; game.player.fish = 1;
    game.player.hasSpear = true;
    game.player.x = 330;
    game.player.y = game.world.groundY(330) - 46;
    game.player.hp = 91; game.player.hunger = 78; game.player.thirst = 83;
    game.world.shelters.push({ x: 520, y: game.world.groundY(520) });
    game.world.campfires.push({ x: 430, y: game.world.groundY(430), fuel: 100 });
    game.world.raft = { x: 160, y: game.world.groundY(160) };
    game.shark.x = 100; // fin circling in the open water by the raft
    game.crabs.push({ x: 620, y: game.world.groundY(620), hp: 3, dir: -1, speed: 48, pinchCd: 0, walkPhase: 4, dead: false });
    game.toast = 'Day 5 — the raft is ready. Sail home!';
    game.toastTimer = 99;
    game.score = 640; game.crafted = 4; game.gathered = 23; game.fishCaught = 2;
    game.camX = 0;
    return;
  }
}

// A fresh game pre-seeded for a shot: same seed as a normal new game.
export function freshShotGame() {
  const world = createWorld(20261130);
  const player = createPlayer(1200, world.groundY(1200) - 46);
  return { world, player, shark: createShark(), rng: mulberry32(20261130) };
}
