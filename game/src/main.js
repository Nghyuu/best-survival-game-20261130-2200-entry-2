// main.js — Castaway Cove: the game loop, input, day/night clock, and the
// state machine (title → play → pause → win / dead). Wires together the
// world, the sailor, the creatures, crafting, rendering and the HUD.

import { createWorld, nearestGatherable, DAY_LENGTH, SEA_Y } from './world.js';
import { createPlayer, stepPlayer, eatCoconut, eatFish, drinkSpring } from './player.js';
import { spawnCrab, stepCrabs, stepFish, createShark, stepShark, stepStorm } from './creatures.js';
import { RECIPES, craft, gather, nearCampfire, insideShelter } from './craft.js';
import { drawWorld, isDaytime } from './render.js';
import { drawHUD, drawTitle, drawPause, drawWin, drawDead } from './hud.js';
import { sfx, toggleMute } from './audio.js';
import { applyShot, freshShotGame } from './shots.js';
import { mulberry32, clamp } from './rng.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const SEED = 20261130;

const game = {
  mode: 'title',
  world: null,
  player: null,
  shark: null,
  crabs: [],
  rng: null,
  day: 1,
  time: 0.06,          // 0 dawn, 0.25 noon, 0.5 dusk, 0.75 midnight
  elapsed: 0,
  camX: 560,
  storm: false,
  flash: 0,
  toast: '',
  toastTimer: 0,
  nearTarget: null,
  score: 0,
  crafted: 0,
  gathered: 0,
  fishCaught: 0,
  deathCause: '',
  winTimer: 0,
};

const input = {
  left: false, right: false,
  jumpPressed: false,
};

function newGame() {
  game.world = createWorld(SEED); // fixed seed: the same cove every run
  game.player = createPlayer(1200, game.world.groundY(1200) - 46);
  game.shark = createShark();
  game.crabs = [];
  game.rng = mulberry32(SEED);
  // Two crabs patrol the beaches from the first morning.
  game.crabs.push(spawnCrab(game.world, game.rng, 1));
  game.crabs.push(spawnCrab(game.world, game.rng, 1));
  game.day = 1;
  game.time = 0.06;
  game.elapsed = 0;
  game.camX = 560;
  game.storm = false;
  game.flash = 0;
  game.toast = 'Washed ashore… gather driftwood and stone. Survive 5 days!';
  game.toastTimer = 6;
  game.nearTarget = null;
  game.score = 0;
  game.crafted = 0;
  game.gathered = 0;
  game.fishCaught = 0;
  game.deathCause = '';
  game.winTimer = 0;
  game.mode = 'play';
}

function say(text, secs) {
  game.toast = text;
  game.toastTimer = secs || 4;
}

function setStatus(text) {
  if (statusEl) statusEl.textContent = text;
}

// --- Input ---------------------------------------------------------------
const KEYMAP = {
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
};

window.addEventListener('keydown', (e) => {
  if (e.code in KEYMAP) {
    input[KEYMAP[e.code]] = true;
    e.preventDefault();
  }
  if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'Space') {
    input.jumpPressed = true;
    e.preventDefault();
  }
  if (e.repeat) return;

  if (e.code === 'Enter' && game.mode === 'title') { newGame(); return; }
  if (e.code === 'KeyR' && (game.mode === 'win' || game.mode === 'dead')) { newGame(); return; }
  if ((e.code === 'KeyP' || e.code === 'Escape')) {
    if (game.mode === 'play') { game.mode = 'pause'; setStatus('Paused'); }
    else if (game.mode === 'pause') { game.mode = 'play'; }
    return;
  }
  if (e.code === 'KeyM') { say(toggleMute() ? 'Sound off' : 'Sound on', 2); return; }
  if (game.mode !== 'play') return;

  if (e.code === 'KeyE') interact();
  if (e.code === 'KeyQ') {
    if (eatCoconut(game.player)) { sfx.eat(); say('Ate a coconut. Sweet and filling.'); }
    else say('No coconuts — shake a palm (E) first.');
  }
  if (e.code === 'KeyF') {
    if (eatFish(game.player)) { sfx.eat(); say('Ate a fish. Protein for the road.'); }
    else say('No fish — spear one in the shallows.');
  }
  const recipe = RECIPES.find((r) => r.key === e.code.replace('Digit', ''));
  if (recipe) tryCraft(recipe);
});

window.addEventListener('keyup', (e) => {
  if (e.code in KEYMAP) input[KEYMAP[e.code]] = false;
});

canvas.addEventListener('mousedown', (e) => {
  if (game.mode !== 'play') return;
  const rect = canvas.getBoundingClientRect();
  const mx = (e.clientX - rect.left) * (canvas.width / rect.width);
  attack(mx);
});

function interact() {
  const p = game.player;
  const target = nearestGatherable(game.world, p.x, p.y + 20);
  if (target && target.kind === 'spring') {
    drinkSpring(p);
    sfx.drink();
    say('Drank from the spring. Thirst quenched.');
    return;
  }
  if (target) {
    const got = gather(p, game.world, target);
    if (got) {
      game.gathered++;
      game.score += 5;
      sfx.pickup();
      say(got.label + '.');
    }
    return;
  }
  say('Nothing to gather here — look for logs, stones and palms.');
}

function tryCraft(recipe) {
  const res = craft(game.player, game.world, recipe, game.day);
  if (!res.ok) { say(`Cannot build ${recipe.name}: ${res.reason}.`, 3); return; }
  game.crafted++;
  game.score += 25;
  sfx.craft();
  if (res.win) {
    say('The raft is ready! Sailing home…', 3);
    game.winTimer = 2.5;
    return;
  }
  say(`Built a ${recipe.name}! ${recipe.desc}.`);
}

function attack(mouseX) {
  const p = game.player;
  if (p.swing > 0) return;
  p.swing = 0.28;
  p.swingX = game.camX + mouseX;
  p.facing = p.swingX >= p.x ? 1 : -1;
  sfx.swing();
  const rangePx = p.hasSpear ? 78 : 46;
  const dmg = p.hasSpear ? 2 : 1;
  // Crabs in the arc.
  for (const c of game.crabs) {
    if (c.dead) continue;
    if (Math.abs(c.x - p.x) < rangePx && Math.abs(c.y - (p.y + 30)) < 56) {
      c.hp -= dmg;
      sfx.hit();
      if (c.hp <= 0) {
        c.dead = true;
        game.score += 15;
        say('Crab defeated! +15');
      }
    }
  }
  // Fish in the shallows in the arc.
  for (const f of game.world.fish) {
    if (f.caught) continue;
    if (Math.abs(f.x - p.x) < rangePx + 20 && f.y > SEA_Y) {
      f.caught = true;
      game.player.fish += 1;
      game.fishCaught++;
      game.score += 10;
      sfx.splash();
      say('Caught a fish! +1 fish.');
    }
  }
}

// --- Day / night ---------------------------------------------------------
function advanceClock(dt) {
  game.time += dt / DAY_LENGTH;
  if (game.time >= 1) {
    game.time -= 1;
    game.day++;
    // New day: palms regrow coconuts, a few fresh logs wash up.
    for (const palm of game.world.palms) palm.coconuts = 3;
    let washed = 0;
    for (const log of game.world.logs) {
      if (log.taken && washed < 3) { log.taken = false; washed++; }
    }
    // Storm nights on days 2 and 4, and a chance on other nights.
    game.storm = game.day === 2 || game.day === 4 || game.rng() < 0.3;
    if (game.storm) say(`Night ${game.day} — a storm is coming. Find shelter!`, 5);
    else say(`Day ${game.day} dawns. ${5 - game.day + 1} days to the raft.`, 4);
    // More crabs as the days pass.
    const n = 2 + Math.min(3, game.day);
    while (game.crabs.filter((c) => !c.dead).length < n) {
      game.crabs.push(spawnCrab(game.world, game.rng, game.day));
    }
  }
}

// --- Update --------------------------------------------------------------
function update(dt) {
  game.elapsed += dt;
  if (game.toastTimer > 0) game.toastTimer -= dt;
  if (game.mode !== 'play') return;

  advanceClock(dt);
  const day = isDaytime(game.time);

  // Lightning flash decays in the renderer; the storm steps here.
  const flashNow = stepStorm(game.world, game.rng, dt, game.storm && !day);
  if (flashNow > 0) {
    game.flash = 1;
    sfx.thunder();
  }

  const died = stepPlayer(game.player, input, game.world, dt);
  input.jumpPressed = false;
  stepFish(game.world, dt);

  const crabDmg = stepCrabs(game.crabs, game.player, game.world, dt, day);
  const sharkDmg = stepShark(game.shark, game.player, dt);
  const dmg = crabDmg + sharkDmg;
  if (dmg > 0) {
    game.player.hp -= dmg;
    game.player.hurt = 0.5;
    sfx.hurt();
    say(dmg >= 20 ? 'The shark bit you! Get out of the water!' : 'A crab pinched you!');
  }

  // Night cold: drain unless warm by a campfire or safe in a shelter.
  if (!day) {
    const warm = nearCampfire(game.world, game.player.x, 190);
    const safe = insideShelter(game.world, game.player.x);
    if (!warm && !safe) {
      game.player.hp -= dt * (game.storm ? 2.4 : 1.1);
      if (game.storm && Math.floor(game.elapsed * 2) % 60 === 0) {
        say('The storm chills you — find fire or shelter!');
      }
    } else if (warm) {
      // A campfire heals a little through the night.
      game.player.hp = Math.min(100, game.player.hp + dt * 1.5);
    }
  }

  // Campfire fuel burns down through the night.
  for (const f of game.world.campfires) {
    if (!day) f.fuel -= dt * 2;
  }
  game.world.campfires = game.world.campfires.filter((f) => f.fuel > 0);

  // Raft built: sail off after a short beat.
  if (game.winTimer > 0) {
    game.winTimer -= dt;
    game.player.x += (game.world.raft.x - game.player.x) * dt * 0.5;
    if (game.winTimer <= 0) {
      game.mode = 'win';
      game.score += game.day * 100;
      sfx.win();
      setStatus('You sailed home. You win.');
      return;
    }
  }

  if (died || game.player.hp <= 0) {
    game.mode = 'dead';
    game.deathCause = game.player.hunger <= 0 ? 'Hunger hollowed you out.'
      : game.player.thirst <= 0 ? 'Thirst got you in the end.'
      : game.player.inWater ? 'The shark found you in the shallows.'
      : 'The island was too much — cold, crabs and hunger.';
    sfx.lose();
    setStatus('You did not survive the cove.');
    return;
  }

  // Camera follows the sailor, clamped to the world.
  game.camX = clamp(game.player.x - 560, 0, 2400 - 1280);
  game.nearTarget = nearestGatherable(game.world, game.player.x, game.player.y + 20);
}

// --- Render --------------------------------------------------------------
function render() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (game.mode === 'title') {
    drawWorld(ctx, game, game.camX);
    drawTitle(ctx, game);
    return;
  }
  drawWorld(ctx, game, game.camX);
  drawHUD(ctx, game);
  if (game.mode === 'pause') drawPause(ctx);
  if (game.mode === 'win') drawWin(ctx, game);
  if (game.mode === 'dead') drawDead(ctx, game);
}

// --- Boot ----------------------------------------------------------------
function boot() {
  const params = new URLSearchParams(location.search);
  const shot = params.get('shot');
  if (shot) {
    // Deterministic screenshot scene: a fixed world, fixed state.
    const seed = freshShotGame();
    game.world = seed.world;
    game.player = seed.player;
    game.shark = seed.shark;
    game.rng = seed.rng;
    game.day = 1;
    game.time = 0.06;
    game.elapsed = 0;
    applyShot(game, shot);
    render();
    return;
  }
  newGame();
  game.mode = 'title';
  // A slow scenic pan behind the title screen.
  game.camX = 560;
  let last = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (game.mode === 'title') {
      game.elapsed += dt;
      game.camX = 560 + Math.sin(game.elapsed * 0.08) * 220;
      game.time = 0.22 + (Math.sin(game.elapsed * 0.05) * 0.5 + 0.5) * 0.08;
    }
    update(dt);
    render();
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
}

// Exposed for debugging and automated playtests (read-only handle).
window.__castaway = game;

boot();
