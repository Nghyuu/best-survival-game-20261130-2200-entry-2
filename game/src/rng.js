// rng.js — deterministic seeded random numbers for Castaway Cove.
// Every island is generated from one seed, so a screenshot scene can be
// reproduced exactly by reusing the same seed.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Smooth 1-D value noise built from a seeded rng: returns a function f(x)
// that varies gently between 0 and 1.
export function makeNoise1d(rng) {
  const grid = [];
  for (let i = 0; i < 64; i++) grid.push(rng());
  function at(i) {
    const n = grid.length;
    return grid[((i % n) + n) % n];
  }
  return function noise1(x) {
    const i = Math.floor(x);
    const f = x - i;
    const u = f * f * (3 - 2 * f); // smoothstep
    return at(i) * (1 - u) + at(i + 1) * u;
  };
}

export function pick(rng, arr) {
  return arr[Math.floor(rng() * arr.length)];
}

export function range(rng, lo, hi) {
  return lo + rng() * (hi - lo);
}

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}
