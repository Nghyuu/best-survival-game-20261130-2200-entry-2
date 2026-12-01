// player.js — the stranded sailor: walking, jumping, wading, attacking,
// and the three survival meters (health, hunger, thirst).

import { clamp } from './rng.js';
import { SEA_Y, ISLAND_L, ISLAND_R } from './world.js';

export const PLAYER_W = 26;
export const PLAYER_H = 46;

export function createPlayer(x, y) {
  return {
    x, y, vx: 0, vy: 0, facing: 1,
    onGround: false, inWater: false,
    hp: 100, hunger: 100, thirst: 100,
    wood: 0, stone: 0, coconut: 0, fish: 0,
    hasSpear: false,
    swing: 0,        // attack swing timer (seconds left)
    swingX: 0,       // world x the swing is aimed at
    hurt: 0,         // hurt flash timer
    walkPhase: 0,
    moving: false,
  };
}

// Step the player one frame. `input` carries the held keys; `world` the
// island; `dt` seconds. Returns events the main loop should react to.
export function stepPlayer(p, input, world, dt) {
  const speed = p.inWater ? 120 : 230;
  const accel = p.onGround ? 1800 : 900;
  let target = 0;
  if (input.left) target -= speed;
  if (input.right) target += speed;
  p.vx += clamp(target - p.vx, -accel * dt, accel * dt);
  if (target !== 0) p.facing = target > 0 ? 1 : -1;
  p.moving = target !== 0;

  // Jump only from solid ground (never out of deep water).
  if (input.jumpPressed && p.onGround) {
    p.vy = -430;
    p.onGround = false;
  }

  // Gravity, then integrate.
  p.vy += 1150 * dt;
  if (p.vy > 620) p.vy = 620;
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.x = clamp(p.x, 30, 2370);

  // Land on the terrain.
  const gy = world.groundY(p.x);
  if (p.y + PLAYER_H >= gy) {
    p.y = gy - PLAYER_H;
    p.vy = 0;
    p.onGround = true;
  } else {
    p.onGround = false;
  }

  // Water: waist-deep near the beaches, deeper past the island edge.
  p.inWater = p.y + PLAYER_H > SEA_Y + 2;
  if (p.inWater && p.y + PLAYER_H > SEA_Y + 78) {
    // Too deep to stand: the sailor flounders and is pushed back ashore.
    p.vy = Math.min(p.vy, 40);
    p.x += (p.x < 1200 ? 1 : -1) * 60 * dt;
  }
  // The island ends: turn back at the world edges (no invisible wall text).
  if (p.x < ISLAND_L - 130) p.x = ISLAND_L - 130;
  if (p.x > ISLAND_R + 130) p.x = ISLAND_R + 130;

  if (p.moving) p.walkPhase += dt * 11;
  if (p.swing > 0) p.swing -= dt;
  if (p.hurt > 0) p.hurt -= dt;

  // Survival meters tick down; an empty belly or dry throat costs health.
  p.hunger = Math.max(0, p.hunger - dt * 0.34);
  p.thirst = Math.max(0, p.thirst - dt * 0.5);
  if (p.hunger <= 0) p.hp -= dt * 1.6;
  if (p.thirst <= 0) p.hp -= dt * 2.2;
  p.hp = clamp(p.hp, 0, 100);
  return p.hp <= 0 ? 'died' : null;
}

export function eatCoconut(p) {
  if (p.coconut <= 0) return false;
  p.coconut--;
  p.hunger = clamp(p.hunger + 30, 0, 100);
  p.thirst = clamp(p.thirst + 12, 0, 100);
  return true;
}

export function eatFish(p) {
  if (p.fish <= 0) return false;
  p.fish--;
  p.hunger = clamp(p.hunger + 38, 0, 100);
  return true;
}

export function drinkSpring(p) {
  p.thirst = clamp(p.thirst + 45, 0, 100);
}
