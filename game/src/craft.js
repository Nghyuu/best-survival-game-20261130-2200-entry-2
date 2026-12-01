// craft.js — gathering, the inventory, and the four things a castaway
// can build: campfire, spear, shelter, and finally the raft home.
// Every recipe spends one resource to save another: wood for warmth,
// stone for a weapon, shelter for a stormy night.

export const RECIPES = [
  { key: '1', id: 'campfire', name: 'Campfire', wood: 3, stone: 2, desc: 'warmth at night, heals nearby' },
  { key: '2', id: 'spear', name: 'Spear', wood: 2, stone: 1, desc: 'catch fish, fight crabs' },
  { key: '3', id: 'shelter', name: 'Shelter', wood: 6, stone: 2, desc: 'sleep safe through storms' },
  { key: '4', id: 'raft', name: 'Raft', wood: 8, stone: 2, desc: 'sail home — needs shelter + day 5' },
];

export function canAfford(player, recipe) {
  return player.wood >= recipe.wood && player.stone >= recipe.stone;
}

// Extra rules beyond the cost: the raft needs a shelter first and five
// days survived; the spear is a one-time craft.
export function craftBlockReason(player, world, recipe, day) {
  if (!canAfford(player, recipe)) return 'not enough wood / stone';
  if (recipe.id === 'spear' && player.hasSpear) return 'you already have a spear';
  if (recipe.id === 'raft' && world.shelters.length === 0) return 'build a shelter first';
  if (recipe.id === 'raft' && day < 5) return `the raft needs day 5 (now day ${day})`;
  if (recipe.id === 'raft' && world.raft) return 'the raft is already built';
  return null;
}

export function craft(player, world, recipe, day) {
  const blocked = craftBlockReason(player, world, recipe, day);
  if (blocked) return { ok: false, reason: blocked };
  player.wood -= recipe.wood;
  player.stone -= recipe.stone;
  if (recipe.id === 'campfire') {
    world.campfires.push({ x: player.x + player.facing * 40, y: world.groundY(player.x + player.facing * 40), fuel: 100 });
  } else if (recipe.id === 'spear') {
    player.hasSpear = true;
  } else if (recipe.id === 'shelter') {
    world.shelters.push({ x: player.x + player.facing * 30, y: world.groundY(player.x + player.facing * 30) });
  } else if (recipe.id === 'raft') {
    const rx = player.x < 1200 ? 150 : 2250;
    world.raft = { x: rx, y: world.groundY(rx) };
    return { ok: true, reason: 'raft', win: true };
  }
  return { ok: true, reason: recipe.id };
}

// Gathering: turn the nearest gatherable into inventory.
export function gather(player, world, target) {
  if (!target) return null;
  if (target.kind === 'driftwood') {
    target.ref.taken = true;
    player.wood += 2;
    return { label: '+2 driftwood', kind: 'driftwood' };
  }
  if (target.kind === 'stone') {
    target.ref.taken = true;
    player.stone += 1;
    return { label: '+1 stone', kind: 'stone' };
  }
  if (target.kind === 'coconut') {
    target.ref.coconuts -= 1;
    player.coconut += 1;
    return { label: '+1 coconut', kind: 'coconut' };
  }
  return null;
}

// Is the player warm? Near a campfire, or under a shelter roof.
export function nearCampfire(world, x, rangePx) {
  return world.campfires.some((f) => Math.abs(f.x - x) < rangePx);
}
export function insideShelter(world, x) {
  return world.shelters.some((s) => Math.abs(s.x - x) < 70);
}
