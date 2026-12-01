// creatures.js — the island's wildlife and weather: beach crabs by day,
// fish in the shallows, the shark circling the cove, and the night storm.

import { clamp, range } from './rng.js';
import { SEA_Y, ISLAND_L, ISLAND_R } from './world.js';

// --- Crabs ---------------------------------------------------------------
export function spawnCrab(world, rng, day) {
  const left = rng() < 0.5;
  const x = left ? range(rng, ISLAND_L + 30, ISLAND_L + 320) : range(rng, ISLAND_R - 320, ISLAND_R - 30);
  return {
    x, y: world.groundY(x), hp: 3, dir: left ? 1 : -1,
    speed: 34 + day * 4, pinchCd: 0, walkPhase: rng() * 6, dead: false,
  };
}

export function stepCrabs(crabs, player, world, dt, isDay) {
  let damage = 0;
  for (const c of crabs) {
    if (c.dead) continue;
    // Crabs hunt by day and scuttle home at night.
    const targetX = isDay ? player.x : (c.x < 1200 ? ISLAND_L + 40 : ISLAND_R - 40);
    const dx = targetX - c.x;
    c.dir = dx > 0 ? 1 : -1;
    c.x += clamp(dx, -c.speed * dt, c.speed * dt);
    c.y = world.groundY(c.x);
    c.walkPhase += dt * 9;
    if (c.pinchCd > 0) c.pinchCd -= dt;
    // A pinch when the crab reaches the sailor's feet.
    if (isDay && Math.abs(c.x - player.x) < 26 && Math.abs(c.y - (player.y + 40)) < 40 && c.pinchCd <= 0) {
      damage += 8;
      c.pinchCd = 1.4;
      c.x += c.dir * -30; // recoil after the pinch
    }
  }
  return damage;
}

// --- Fish ----------------------------------------------------------------
// Fish wander the shallows; a spear (or a brave bare hand) can catch one.
export function stepFish(world, dt) {
  for (const f of world.fish) {
    if (f.caught) continue;
    f.x += f.vx * dt;
    if (f.x < 50) { f.x = 50; f.vx = Math.abs(f.vx); }
    if (f.x > 2350) { f.x = 2350; f.vx = -Math.abs(f.vx); }
    f.y = SEA_Y + 34 + Math.sin(f.x * 0.02 + f.size) * 14;
  }
}

// --- Shark ---------------------------------------------------------------
export function createShark() {
  return { x: 400, y: SEA_Y + 26, dir: 1, speed: 55, biteCd: 0, finUp: 0 };
}

export function stepShark(shark, player, dt) {
  shark.x += shark.dir * shark.speed * dt;
  if (shark.x < 90) shark.dir = 1;
  if (shark.x > 2310) shark.dir = -1;
  shark.y = SEA_Y + 22 + Math.sin(shark.x * 0.01) * 6;
  shark.finUp = Math.max(0, shark.finUp - dt);
  if (shark.biteCd > 0) shark.biteCd -= dt;
  // A bite when the sailor wades out where the fin circles.
  let damage = 0;
  if (player.inWater && player.y + 46 > SEA_Y + 30 && Math.abs(player.x - shark.x) < 46 && shark.biteCd <= 0) {
    damage = 22;
    shark.biteCd = 2.5;
    shark.finUp = 1.2;
  }
  return damage;
}

// --- Storm ---------------------------------------------------------------
// A storm night: rain, gusts, lightning. Returns the lightning flash
// intensity (0..1) for the renderer, and sets the wind on the world.
export function stepStorm(world, rng, dt, stormActive) {
  if (!stormActive) {
    world.rainDrops = [];
    return 0;
  }
  // Keep ~90 drops falling, slanted by the wind.
  while (world.rainDrops.length < 90) {
    world.rainDrops.push({
      x: range(rng, -100, 2500), y: range(rng, -40, 700),
      v: range(rng, 520, 700),
    });
  }
  for (const d of world.rainDrops) {
    d.y += d.v * dt;
    d.x -= 160 * dt; // wind slant
    if (d.y > 740) { d.y = -20; d.x = range(rng, -100, 2500); }
  }
  // Lightning: rare, bright, brief.
  if (rng() < dt * 0.25) return 1;
  return 0;
}
