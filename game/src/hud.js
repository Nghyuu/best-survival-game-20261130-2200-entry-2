// hud.js — the HUD in the same hand-drawn art as the world: survival
// bars, the day dial, the inventory bar, the craft panel, toasts, and
// the title / pause / win / game-over screens.

import { RECIPES, canAfford, craftBlockReason } from './craft.js';
import { isDaytime } from './render.js';

const W = 1280, H = 720;

function bar(ctx, x, y, w, h, frac, fill, label, icon) {
  ctx.fillStyle = 'rgba(10,20,30,0.55)';
  roundRect(ctx, x - 2, y - 2, w + 4, h + 4, 6);
  ctx.fill();
  ctx.fillStyle = '#26313d';
  roundRect(ctx, x, y, w, h, 5);
  ctx.fill();
  ctx.fillStyle = fill;
  if (frac > 0.01) {
    roundRect(ctx, x, y, Math.max(6, w * frac), h, 5);
    ctx.fill();
  }
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${icon} ${label} ${Math.ceil(frac * 100)}`, x + 8, y + h / 2 + 0.5);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(10,22,34,0.62)';
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

export function drawHUD(ctx, game) {
  const p = game.player;

  // Top-left: the three survival bars.
  panel(ctx, 14, 12, 268, 92);
  bar(ctx, 24, 22, 240, 18, p.hp / 100, '#e04a3a', 'Health', '♥');
  bar(ctx, 24, 48, 240, 18, p.hunger / 100, '#f08c1e', 'Hunger', '🍖');
  bar(ctx, 24, 74, 240, 18, p.thirst / 100, '#2f9fd8', 'Thirst', '💧');

  // Top-centre: day counter and the sun/moon dial.
  panel(ctx, W / 2 - 130, 12, 260, 74);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`DAY ${game.day} / 5`, W / 2, 30);
  // Dial: a dot travelling the same arc as the sun/moon, below the text.
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(W / 2, 78, 24, Math.PI, 0);
  ctx.stroke();
  const day = isDaytime(game.time);
  const arcT = day ? (game.time % 0.55) / 0.55 : (game.time - 0.55) / 0.45;
  const dx = W / 2 + Math.cos(Math.PI * (1 - arcT)) * 24;
  const dy = 78 - Math.sin(Math.PI * arcT) * 24;
  ctx.fillStyle = day ? '#ffd94d' : '#f4f1de';
  ctx.beginPath();
  ctx.arc(dx, dy, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#cfe3ef';
  ctx.font = '12px sans-serif';
  ctx.fillText(day ? '☀ day' : '☾ night', W / 2 + 62, 70);

  // Top-right: score.
  panel(ctx, W - 190, 12, 176, 56);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`Score ${game.score}`, W - 28, 32);
  ctx.font = '12px sans-serif';
  ctx.fillStyle = '#cfe3ef';
  ctx.fillText(`crafted ${game.crafted} · gathered ${game.gathered}`, W - 28, 52);

  // Bottom-left: inventory bar.
  panel(ctx, 14, H - 64, 330, 50);
  ctx.textAlign = 'left';
  ctx.font = 'bold 15px sans-serif';
  const inv = [
    ['🪵', 'wood', p.wood],
    ['🪨', 'stone', p.stone],
    ['🥥', 'coconut', p.coconut],
    ['🐟', 'fish', p.fish],
  ];
  inv.forEach(([icon, label, n], i) => {
    const x = 28 + i * 80;
    ctx.fillStyle = '#fff';
    ctx.fillText(`${icon} ${n}`, x, H - 39);
    ctx.fillStyle = '#9fb8c8';
    ctx.font = '11px sans-serif';
    ctx.fillText(label, x, H - 24);
    ctx.font = 'bold 15px sans-serif';
  });
  if (p.hasSpear) {
    ctx.fillStyle = '#ffd94d';
    ctx.fillText('🗡 spear', 28 + 4 * 80 - 14, H - 39);
  }

  // Bottom-right: craft panel — keys 1-4, costs, and what blocks a build.
  const cw = 300, ch = 34 + RECIPES.length * 24 + 12;
  panel(ctx, W - cw - 14, H - ch - 14, cw, ch);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 14px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Build  (keys 1–4)', W - cw + 2, H - ch + 20);
  RECIPES.forEach((r, i) => {
    const y = H - ch + 44 + i * 24;
    const blocked = craftBlockReason(p, game.world, r, game.day);
    const afford = canAfford(p, r);
    ctx.fillStyle = blocked ? '#8fa3b0' : '#fff';
    ctx.font = '13px sans-serif';
    ctx.fillText(`${r.key} ${r.name}`, W - cw + 12, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = afford ? '#9fe870' : '#ff9a8a';
    ctx.fillText(`${r.wood}🪵 ${r.stone}🪨`, W - 26, y);
    ctx.textAlign = 'left';
    if (blocked && blocked !== 'not enough wood / stone') {
      ctx.fillStyle = '#ffb36b';
      ctx.font = '11px sans-serif';
      ctx.fillText(blocked, W - cw + 12, y + 11);
    }
  });

  // Controls hint, small, bottom-centre.
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '12px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('A/D move · W jump · E gather / drink · click attack · Q eat coconut · F eat fish · P pause', W / 2, H - 18);

  // Toast message.
  if (game.toastTimer > 0) {
    ctx.globalAlpha = Math.min(1, game.toastTimer * 2);
    panel(ctx, W / 2 - 220, 96, 440, 34);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(game.toast, W / 2, 114);
    ctx.globalAlpha = 1;
  }

  // "Press E" prompt when something can be gathered or drunk.
  if (game.nearTarget && game.mode === 'play') {
    const label = game.nearTarget.kind === 'spring' ? 'E — drink from the spring'
      : game.nearTarget.kind === 'coconut' ? 'E — shake a coconut loose'
      : game.nearTarget.kind === 'driftwood' ? 'E — pick up driftwood'
      : 'E — pick up a stone';
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'center';
    const tx = game.nearTarget.x - game.camX;
    const ty = game.nearTarget.y - 46;
    ctx.fillText(label, tx, ty);
  }
}

function bigScreen(ctx, title, lines, accent) {
  ctx.fillStyle = 'rgba(6,16,28,0.55)';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = accent;
  ctx.font = 'bold 64px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, W / 2, H / 2 - 130);
  ctx.fillStyle = '#fff';
  ctx.font = '20px sans-serif';
  lines.forEach((line, i) => ctx.fillText(line, W / 2, H / 2 - 52 + i * 34));
}

export function drawTitle(ctx, game) {
  bigScreen(ctx, 'CASTAWAY COVE', [
    'Shipwrecked on a desert island. Survive 5 days, then sail home.',
    '',
    'A / D or ← → move · W / Space jump · E gather & drink',
    'Mouse click attacks · 1–4 build: campfire, spear, shelter, raft',
    'Q eat coconut · F eat fish · P pause · M mute',
    '',
    'Gather driftwood, stone and coconuts. Watch the crabs by day,',
    'the shark in the shallows, and the storm at night.',
    '',
    '— press ENTER to wash ashore —',
  ], '#ffd94d');
}

export function drawPause(ctx) {
  bigScreen(ctx, 'PAUSED', ['Take a breath, castaway.', 'P or Esc — keep surviving'], '#9fd8ff');
}

export function drawWin(ctx, game) {
  bigScreen(ctx, 'YOU SAILED HOME!', [
    `You survived ${game.day} days on the cove — score ${game.score}.`,
    `Crafted ${game.crafted} things · gathered ${game.gathered} items · caught ${game.fishCaught} fish.`,
    '',
    'The raft held. The sea gave you back.',
    '',
    '— press R to wash ashore again —',
  ], '#9fe870');
}

export function drawDead(ctx, game) {
  bigScreen(ctx, 'THE COVE KEEPS YOU', [
    `The island won on day ${game.day} — score ${game.score}.`,
    game.deathCause || 'Hunger and thirst did what the crabs could not.',
    '',
    '— press R to try again —',
  ], '#ff8a7a');
}
