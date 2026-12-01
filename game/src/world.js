// world.js — the island of Castaway Cove: terrain, palms, driftwood,
// stones, the freshwater spring and the shallows where fish swim.
// Everything is placed from the world seed, so the same seed always
// builds the same cove.

import { mulberry32, makeNoise1d, range } from './rng.js';

export const WORLD_W = 2400;      // island + sea, in world pixels
export const SEA_Y = 560;         // waterline
export const ISLAND_L = 200;      // left beach edge
export const ISLAND_R = 2200;     // right beach edge
export const DAY_LENGTH = 100;    // seconds per full day

export function createWorld(seed) {
  const rng = mulberry32(seed);
  const noise = makeNoise1d(rng);
  const noise2 = makeNoise1d(rng);

  // Ground height: a big smooth island bump with gentle seeded lumps.
  // Outside the island the ground falls away into the seabed.
  function groundY(x) {
    if (x < ISLAND_L - 40 || x > ISLAND_R + 40) return SEA_Y + 70;
    const u = (x - ISLAND_L) / (ISLAND_R - ISLAND_L);
    const bump = Math.sin(u * Math.PI);
    const lumps = (noise(x * 0.004) - 0.5) * 36 + (noise2(x * 0.013) - 0.5) * 16;
    // Flatten the middle a little so the camp area is easy to walk on.
    const flat = Math.sin(u * Math.PI * 2) * 0;
    return SEA_Y - 26 - bump * 96 - lumps + flat;
  }

  // Coconut palms: five, spread across the island, each with coconuts.
  const palms = [];
  for (let i = 0; i < 5; i++) {
    const x = ISLAND_L + 220 + i * 360 + range(rng, -70, 70);
    palms.push({ x, lean: range(rng, -0.12, 0.12), coconuts: 3, sway: rng() * Math.PI * 2 });
  }

  // Driftwood logs washed up on the beaches.
  const logs = [];
  for (let i = 0; i < 9; i++) {
    const edge = i % 2 === 0;
    const x = edge
      ? range(rng, ISLAND_L + 10, ISLAND_L + 260)
      : range(rng, ISLAND_R - 260, ISLAND_R - 10);
    logs.push({ x, y: groundY(x), taken: false, rot: range(rng, -0.15, 0.15) });
  }

  // Stones scattered inland.
  const stones = [];
  for (let i = 0; i < 9; i++) {
    const x = range(rng, ISLAND_L + 150, ISLAND_R - 150);
    stones.push({ x, y: groundY(x), taken: false, r: range(rng, 7, 12) });
  }

  // The freshwater spring: a sheltered pool in a dip near the middle.
  const springX = 1200 + range(rng, -160, 160);

  // Fish drifting in the shallows on both sides.
  const fish = [];
  for (let i = 0; i < 7; i++) {
    const left = i % 2 === 0;
    fish.push({
      x: left ? range(rng, 60, 300) : range(rng, 2100, 2340),
      y: SEA_Y + range(rng, 26, 70),
      vx: range(rng, 8, 22) * (left ? 1 : -1),
      size: range(rng, 9, 15),
      caught: false,
    });
  }

  // Decorative details that never move: grass tufts, shells, pebbles.
  const tufts = [];
  for (let i = 0; i < 60; i++) {
    const x = range(rng, ISLAND_L + 20, ISLAND_R - 20);
    tufts.push({ x, y: groundY(x), s: range(rng, 0.7, 1.4) });
  }
  const shells = [];
  for (let i = 0; i < 14; i++) {
    const x = range(rng, ISLAND_L + 5, ISLAND_R - 5);
    shells.push({ x, y: groundY(x), c: ['#ffd9e8', '#fff3c4', '#cfe8ff'][i % 3] });
  }

  return {
    seed, groundY, palms, logs, stones, springX, fish, tufts, shells,
    campfires: [],   // {x, y, fuel}
    shelters: [],    // {x, y}
    raft: null,      // {x, y} once built
    stormTonight: false,
    rainDrops: [],
  };
}

// The island is passable only on foot; the sea is waist-deep at the edges
// and deep beyond the island. Returns true when x is dry land.
export function onLand(world, x) {
  return x > ISLAND_L && x < ISLAND_R && world.groundY(x) < SEA_Y - 4;
}

// Nearest gatherable thing within reach of (x, y), or null.
export function nearestGatherable(world, x, y) {
  let best = null;
  let bestD = 70;
  const consider = (kind, gx, gy, ref) => {
    const d = Math.hypot(gx - x, gy - y);
    if (d < bestD) { bestD = d; best = { kind, ref, x: gx, y: gy }; }
  };
  for (const log of world.logs) if (!log.taken) consider('driftwood', log.x, log.y - 8, log);
  for (const st of world.stones) if (!st.taken) consider('stone', st.x, st.y - 6, st);
  for (const palm of world.palms) {
    if (palm.coconuts > 0) consider('coconut', palm.x, world.groundY(palm.x) - 10, palm);
  }
  // The spring is always drinkable when close.
  const sy = world.groundY(world.springX);
  consider('spring', world.springX, sy - 6, null);
  return best;
}
