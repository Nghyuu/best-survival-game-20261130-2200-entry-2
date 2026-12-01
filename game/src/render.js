// render.js — every pixel of Castaway Cove is drawn in code: the sky
// that slides from dawn gold to night blue, the sun and moon on their
// arcs, the sea, the sand, the palms, the sailor, the crabs, the shark
// fin, the storm. No images anywhere.

import { clamp, lerp } from './rng.js';
import { SEA_Y, ISLAND_L, ISLAND_R } from './world.js';

const W = 1280, H = 720;

function skyColors(time) {
  // time 0..1 across the day: 0 dawn, 0.25 noon, 0.5 dusk, 0.75 midnight.
  const stops = [
    [0.00, '#ffb36b', '#7ec8e3'],
    [0.12, '#8fd0f0', '#bfe8f5'],
    [0.30, '#5db7e8', '#cfeefb'],
    [0.50, '#ff9a5c', '#7a6a9e'],
    [0.58, '#2c3a6e', '#1a2447'],
    [0.75, '#0d1730', '#060a18'],
    [0.92, '#3a2f5e', '#c96f4a'],
    [1.00, '#ffb36b', '#7ec8e3'],
  ];
  for (let i = 0; i < stops.length - 1; i++) {
    const [t0, top0, bot0] = stops[i];
    const [t1, top1, bot1] = stops[i + 1];
    if (time >= t0 && time <= t1) {
      const u = (time - t0) / (t1 - t0);
      return [mix(top0, top1, u), mix(bot0, bot1, u)];
    }
  }
  return [stops[0][1], stops[0][2]];
}

function mix(hexA, hexB, u) {
  const pa = [1, 3, 5].map((i) => parseInt(hexA.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(hexB.slice(i, i + 2), 16));
  return '#' + pa.map((v, i) => Math.round(lerp(v, pb[i], u)).toString(16).padStart(2, '0')).join('');
}

export function isDaytime(time) {
  return time < 0.52 || time > 0.94;
}

export function drawWorld(ctx, game, camX) {
  const { world, time, storm } = game;
  const day = isDaytime(time);
  const [top, bot] = skyColors(time);

  // Sky gradient.
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, top);
  sky.addColorStop(1, bot);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  // Stars at night.
  if (!day) {
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 70; i++) {
      const sx = (i * 173.3) % W;
      const sy = (i * 97.7) % 300;
      const tw = 0.4 + 0.6 * Math.abs(Math.sin(game.elapsed * 2 + i));
      ctx.globalAlpha = tw * 0.9;
      ctx.fillRect(sx, sy, 2, 2);
    }
    ctx.globalAlpha = 1;
  }

  // Sun by day, moon by night, on an arc across the sky.
  const arcT = day ? (time % 0.55) / 0.55 : ((time - 0.55) / 0.45);
  const cx = lerp(90, W - 90, clamp(arcT, 0, 1));
  const cy = 120 + Math.sin(clamp(arcT, 0, 1) * Math.PI) * -40 + 60;
  if (day) {
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath(); ctx.arc(cx, cy, 42, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255, 217, 77, 0.25)';
    ctx.beginPath(); ctx.arc(cx, cy, 62, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.fillStyle = '#f4f1de';
    ctx.beginPath(); ctx.arc(cx, cy, 34, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(180,190,210,0.5)';
    ctx.beginPath(); ctx.arc(cx - 10, cy - 6, 8, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(cx + 12, cy + 10, 6, 0, Math.PI * 2); ctx.fill();
  }

  // Clouds drift slowly.
  ctx.fillStyle = day ? 'rgba(255,255,255,0.85)' : 'rgba(200,205,230,0.25)';
  for (let i = 0; i < 5; i++) {
    const clx = ((i * 330 + game.elapsed * (6 + i * 2)) % (W + 260)) - 130;
    const cly = 70 + i * 36;
    cloud(ctx, clx, cly, 1 + (i % 3) * 0.3);
  }

  ctx.save();
  ctx.translate(-camX, 0);

  // Sea: two bands with animated wave crests, darker at night.
  const seaTop = day ? '#2f9fd8' : '#143a5e';
  const seaBot = day ? '#1b6ea8' : '#0a2438';
  const sea = ctx.createLinearGradient(0, SEA_Y, 0, H);
  sea.addColorStop(0, seaTop);
  sea.addColorStop(1, seaBot);
  ctx.fillStyle = sea;
  ctx.beginPath();
  ctx.moveTo(camX - 40, SEA_Y + waveY(0, game.elapsed));
  for (let x = camX - 40; x <= camX + W + 40; x += 16) {
    ctx.lineTo(x, SEA_Y + waveY(x, game.elapsed));
  }
  ctx.lineTo(camX + W + 40, H);
  ctx.lineTo(camX - 40, H);
  ctx.closePath();
  ctx.fill();
  // Foam line where waves meet the sand.
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let x = camX - 40; x <= camX + W + 40; x += 16) {
    const y = SEA_Y + waveY(x, game.elapsed);
    x === camX - 40 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  }
  ctx.stroke();

  drawTerrain(ctx, world, camX, day, game.elapsed);
  drawSpring(ctx, world);
  drawPalms(ctx, world, game.elapsed, day);
  drawResources(ctx, world);
  drawBuilt(ctx, world, game.elapsed, day);
  drawFish(ctx, world, day);
  drawShark(ctx, game);
  drawCrabs(ctx, game);
  drawPlayer(ctx, game);
  ctx.restore();

  // Storm rain and lightning wash over everything.
  if (storm) {
    ctx.strokeStyle = 'rgba(180,200,230,0.6)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (const d of world.rainDrops) {
      ctx.moveTo(d.x, d.y);
      ctx.lineTo(d.x - 8, d.y + 22);
    }
    ctx.stroke();
  }
  if (game.flash > 0) {
    ctx.fillStyle = `rgba(220,230,255,${game.flash * 0.55})`;
    ctx.fillRect(0, 0, W, H);
    game.flash = Math.max(0, game.flash - 0.06);
  }
  // Night darkens the world a little so the campfire reads.
  if (!day) {
    ctx.fillStyle = 'rgba(8,12,40,0.28)';
    ctx.fillRect(0, 0, W, H);
  }
}

function waveY(x, t) {
  return Math.sin(x * 0.02 + t * 1.6) * 3 + Math.sin(x * 0.045 - t * 2.3) * 2;
}

function cloud(ctx, x, y, s) {
  ctx.beginPath();
  ctx.arc(x, y, 26 * s, 0, Math.PI * 2);
  ctx.arc(x + 28 * s, y + 4, 20 * s, 0, Math.PI * 2);
  ctx.arc(x - 28 * s, y + 5, 18 * s, 0, Math.PI * 2);
  ctx.fill();
}

function drawTerrain(ctx, world, camX, day, t) {
  // Sand body.
  ctx.fillStyle = day ? '#e8c87e' : '#8a7448';
  ctx.beginPath();
  ctx.moveTo(camX - 40, H);
  ctx.lineTo(camX - 40, world.groundY(camX - 40));
  for (let x = camX - 40; x <= camX + W + 40; x += 12) {
    ctx.lineTo(x, world.groundY(x));
  }
  ctx.lineTo(camX + W + 40, H);
  ctx.closePath();
  ctx.fill();
  // Grassy top strip on the high ground.
  ctx.fillStyle = day ? '#69a84f' : '#3c5a2e';
  ctx.beginPath();
  ctx.moveTo(camX - 40, world.groundY(camX - 40));
  for (let x = camX - 40; x <= camX + W + 40; x += 12) {
    ctx.lineTo(x, world.groundY(x));
  }
  for (let x = camX + W + 40; x >= camX - 40; x -= 12) {
    ctx.lineTo(x, world.groundY(x) + 10);
  }
  ctx.closePath();
  ctx.fill();
  // Grass tufts and shells.
  for (const tuft of world.tufts) {
    if (tuft.x < camX - 20 || tuft.x > camX + W + 20) continue;
    ctx.strokeStyle = day ? '#4c7a35' : '#2c4423';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(tuft.x, tuft.y);
    ctx.lineTo(tuft.x - 4 * tuft.s, tuft.y - 9 * tuft.s);
    ctx.moveTo(tuft.x + 2, tuft.y);
    ctx.lineTo(tuft.x + 3 * tuft.s, tuft.y - 11 * tuft.s);
    ctx.stroke();
  }
  for (const sh of world.shells) {
    if (sh.x < camX - 20 || sh.x > camX + W + 20) continue;
    ctx.fillStyle = sh.c;
    ctx.beginPath(); ctx.arc(sh.x, sh.y - 2, 4, 0, Math.PI * 2); ctx.fill();
  }
}

function drawSpring(ctx, world) {
  const x = world.springX;
  const y = world.groundY(x);
  ctx.fillStyle = '#7fd4f0';
  ctx.beginPath();
  ctx.ellipse(x, y - 2, 42, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#b8e8fa';
  ctx.beginPath();
  ctx.ellipse(x - 8, y - 4, 22, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5d7d4a';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('💧 spring', x, y - 18);
}

function drawPalms(ctx, world, t, day) {
  for (const palm of world.palms) {
    const baseY = world.groundY(palm.x);
    const sway = Math.sin(t * 0.9 + palm.sway) * 4 + palm.lean * 60;
    const topX = palm.x + sway;
    const topY = baseY - 110;
    // Trunk: a curved brown stroke.
    ctx.strokeStyle = day ? '#8a5a2b' : '#5d3c1c';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(palm.x, baseY);
    ctx.quadraticCurveTo(palm.x + palm.lean * 30, baseY - 55, topX, topY);
    ctx.stroke();
    // Fronds.
    ctx.strokeStyle = day ? '#3f8f3a' : '#26501f';
    ctx.lineWidth = 5;
    for (let i = 0; i < 6; i++) {
      const a = -Math.PI / 6 - i * 0.42;
      const fx = topX + Math.cos(a) * 52;
      const fy = topY + Math.sin(a) * 26 + 14;
      ctx.beginPath();
      ctx.moveTo(topX, topY);
      ctx.quadraticCurveTo(topX + Math.cos(a) * 30, topY - 12, fx, fy);
      ctx.stroke();
    }
    // Coconuts under the crown.
    ctx.fillStyle = '#6b4a1f';
    for (let i = 0; i < palm.coconuts; i++) {
      ctx.beginPath();
      ctx.arc(topX - 10 + i * 11, topY + 8, 7, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawResources(ctx, world) {
  for (const log of world.logs) {
    if (log.taken) continue;
    ctx.save();
    ctx.translate(log.x, log.y - 6);
    ctx.rotate(log.rot);
    ctx.fillStyle = '#a8763e';
    ctx.fillRect(-26, -6, 52, 12);
    ctx.fillStyle = '#7d5527';
    ctx.fillRect(-26, -6, 52, 4);
    ctx.restore();
  }
  for (const st of world.stones) {
    if (st.taken) continue;
    ctx.fillStyle = '#8d9299';
    ctx.beginPath();
    ctx.arc(st.x, st.y - st.r * 0.5, st.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#b9bec4';
    ctx.beginPath();
    ctx.arc(st.x - 3, st.y - st.r * 0.7, st.r * 0.45, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBuilt(ctx, world, t, day) {
  // Campfires with a flickering flame and a warm glow at night.
  for (const f of world.campfires) {
    ctx.fillStyle = '#7d7d7d';
    ctx.beginPath();
    ctx.arc(f.x - 12, f.y - 3, 7, 0, Math.PI * 2);
    ctx.arc(f.x + 12, f.y - 3, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5a3a1a';
    ctx.fillRect(f.x - 18, f.y - 8, 36, 6);
    const fl = 16 + Math.sin(t * 11) * 4 + Math.sin(t * 23) * 2;
    ctx.fillStyle = '#ff7a1a';
    ctx.beginPath();
    ctx.moveTo(f.x - 10, f.y - 6);
    ctx.quadraticCurveTo(f.x - 12, f.y - fl, f.x, f.y - fl - 8);
    ctx.quadraticCurveTo(f.x + 12, f.y - fl, f.x + 10, f.y - 6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath();
    ctx.moveTo(f.x - 5, f.y - 6);
    ctx.quadraticCurveTo(f.x, f.y - fl * 0.6, f.x + 5, f.y - 6);
    ctx.closePath();
    ctx.fill();
    if (!day) {
      const glow = ctx.createRadialGradient(f.x, f.y - 14, 6, f.x, f.y - 14, 130);
      glow.addColorStop(0, 'rgba(255,170,60,0.35)');
      glow.addColorStop(1, 'rgba(255,170,60,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(f.x - 130, f.y - 144, 260, 260);
    }
  }
  // Shelters: a palm-frond lean-to.
  for (const s of world.shelters) {
    ctx.fillStyle = '#8a5a2b';
    ctx.fillRect(s.x - 46, s.y - 34, 7, 34);
    ctx.fillRect(s.x + 39, s.y - 34, 7, 34);
    ctx.strokeStyle = '#3f8f3a';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(s.x - 52, s.y - 30);
    ctx.lineTo(s.x + 20, s.y - 66);
    ctx.lineTo(s.x + 52, s.y - 30);
    ctx.stroke();
    ctx.fillStyle = '#5da24e';
    ctx.beginPath();
    ctx.moveTo(s.x - 52, s.y - 30);
    ctx.lineTo(s.x + 20, s.y - 66);
    ctx.lineTo(s.x + 52, s.y - 30);
    ctx.closePath();
    ctx.globalAlpha = 0.45;
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  // The raft: lashed logs with a little sail, waiting at the waterline.
  if (world.raft) {
    const r = world.raft;
    ctx.fillStyle = '#a8763e';
    for (let i = 0; i < 4; i++) ctx.fillRect(r.x - 44, r.y - 14 + i * 8, 88, 6);
    ctx.fillStyle = '#7d5527';
    ctx.fillRect(r.x - 4, r.y - 62, 6, 52);
    ctx.fillStyle = '#f4ead2';
    ctx.beginPath();
    ctx.moveTo(r.x + 2, r.y - 60);
    ctx.lineTo(r.x + 2, r.y - 18);
    ctx.lineTo(r.x + 34, r.y - 18);
    ctx.closePath();
    ctx.fill();
  }
}

function drawFish(ctx, world, day) {
  for (const f of world.fish) {
    if (f.caught) continue;
    const dir = f.vx > 0 ? 1 : -1;
    ctx.fillStyle = day ? '#ff9f43' : '#c07a2e';
    ctx.beginPath();
    ctx.ellipse(f.x, f.y, f.size, f.size * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(f.x - dir * f.size, f.y);
    ctx.lineTo(f.x - dir * (f.size + 8), f.y - 6);
    ctx.lineTo(f.x - dir * (f.size + 8), f.y + 6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#222';
    ctx.beginPath();
    ctx.arc(f.x + dir * f.size * 0.5, f.y - 1, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawShark(ctx, game) {
  const s = game.shark;
  // The fin breaks the surface as it circles — the warning before a bite.
  ctx.fillStyle = '#5a6d80';
  ctx.beginPath();
  ctx.moveTo(s.x - 16, SEA_Y + 4);
  ctx.quadraticCurveTo(s.x, SEA_Y - 26 - s.finUp * 8, s.x + 16, SEA_Y + 4);
  ctx.closePath();
  ctx.fill();
  // A shadow under the water shows the body.
  ctx.fillStyle = 'rgba(40,60,80,0.5)';
  ctx.beginPath();
  ctx.ellipse(s.x, SEA_Y + 34, 52, 10, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawCrabs(ctx, game) {
  for (const c of game.crabs) {
    if (c.dead) continue;
    const bob = Math.sin(c.walkPhase) * 2;
    ctx.fillStyle = '#e04a2f';
    ctx.beginPath();
    ctx.ellipse(c.x, c.y - 8 + bob, 16, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    // Legs.
    ctx.strokeStyle = '#b03320';
    ctx.lineWidth = 2;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(c.x + i * 8, c.y - 4);
      ctx.lineTo(c.x + i * 10 + c.dir * 4, c.y + 2);
      ctx.stroke();
    }
    // Claws, raised toward the sailor.
    ctx.fillStyle = '#c23a22';
    ctx.beginPath();
    ctx.arc(c.x + c.dir * 18, c.y - 12 + bob, 6, 0, Math.PI * 2);
    ctx.arc(c.x - c.dir * 14, c.y - 10 + bob, 5, 0, Math.PI * 2);
    ctx.fill();
    // Eyes on stalks.
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(c.x - 5, c.y - 18 + bob, 3, 0, Math.PI * 2);
    ctx.arc(c.x + 5, c.y - 18 + bob, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#111';
    ctx.beginPath();
    ctx.arc(c.x - 5, c.y - 18 + bob, 1.4, 0, Math.PI * 2);
    ctx.arc(c.x + 5, c.y - 18 + bob, 1.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPlayer(ctx, game) {
  const p = game.player;
  const legSwing = p.moving && p.onGround ? Math.sin(p.walkPhase) * 7 : 0;
  const hurtFlash = p.hurt > 0 && Math.floor(p.hurt * 12) % 2 === 0;
  ctx.save();
  ctx.translate(p.x, p.y);
  if (hurtFlash) ctx.globalAlpha = 0.45;
  // Legs.
  ctx.strokeStyle = '#3a4a6b';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(0, 26);
  ctx.lineTo(legSwing, 44);
  ctx.moveTo(0, 26);
  ctx.lineTo(-legSwing, 44);
  ctx.stroke();
  // Striped sailor shirt.
  ctx.fillStyle = '#f2f2f2';
  ctx.fillRect(-11, 4, 22, 24);
  ctx.fillStyle = '#2b5ea7';
  ctx.fillRect(-11, 9, 22, 4);
  ctx.fillRect(-11, 17, 22, 4);
  ctx.fillRect(-11, 25, 22, 3);
  // Arms; the front arm holds the spear or reaches out.
  ctx.strokeStyle = '#e8b98a';
  ctx.lineWidth = 5;
  const armSwing = p.moving ? Math.sin(p.walkPhase) * 5 : 0;
  ctx.beginPath();
  ctx.moveTo(-8, 10);
  ctx.lineTo(-12 - armSwing, 24);
  ctx.moveTo(8, 10);
  ctx.lineTo(12 + armSwing, 24);
  ctx.stroke();
  // Head, beard and straw hat.
  ctx.fillStyle = '#e8b98a';
  ctx.beginPath();
  ctx.arc(0, -4, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#6b4a1f';
  ctx.beginPath();
  ctx.arc(0, 1, 8, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.fill();
  ctx.fillStyle = '#e8c85a';
  ctx.beginPath();
  ctx.ellipse(0, -11, 15, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(-8, -20, 16, 9);
  // Spear in hand, or a fist when unarmed.
  if (p.hasSpear) {
    ctx.strokeStyle = '#8a5a2b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(p.facing * 10, 22);
    ctx.lineTo(p.facing * 34, -14);
    ctx.stroke();
    ctx.fillStyle = '#c8ccd2';
    ctx.beginPath();
    ctx.moveTo(p.facing * 34, -14);
    ctx.lineTo(p.facing * 40, -26);
    ctx.lineTo(p.facing * 28, -22);
    ctx.closePath();
    ctx.fill();
  }
  // Attack swing arc.
  if (p.swing > 0) {
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 8, 44, p.facing > 0 ? -1.1 : Math.PI - 1.1, p.facing > 0 ? 0.9 : Math.PI + 0.9);
    ctx.stroke();
  }
  ctx.restore();
}
