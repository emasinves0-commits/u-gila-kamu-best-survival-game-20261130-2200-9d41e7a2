// SALTBOUND — the castaway. One file, one job: moving on the raft, hooking
// driftwood, fishing, eating, drinking and jabbing the shark with a spear.
import { PLAYER, SHARK, STATS, DEBRIS, TILE } from './config.js';
import {
  addInv, takeInv, toast, logMessage, tileAt, worldToTile,
  tileCenter, raftBounds,
} from './world.js';

export function movePlayer(world, input, dt) {
  const p = world.player;
  if (world.over) return;
  let mx = 0; let my = 0;
  if (input.left) mx -= 1;
  if (input.right) mx += 1;
  if (input.up) my -= 1;
  if (input.down) my += 1;
  if (mx !== 0 && my !== 0) { mx *= 0.7071; my *= 0.7071; }
  p.moving = mx !== 0 || my !== 0;
  if (p.moving) {
    p.facing = mx !== 0 ? Math.sign(mx) : p.facing;
    p.walkPhase += dt * 10;
  }
  const speed = PLAYER.speed;
  const bounds = raftBounds(world);
  const minX = world.raftX + (bounds.minX - 0.42) * TILE;
  const maxX = world.raftX + (bounds.maxX + 0.42) * TILE;
  const minY = world.raftY + (bounds.minY - 0.42) * TILE;
  const maxY = world.raftY + (bounds.maxY + 0.42) * TILE;
  p.x = Math.min(maxX, Math.max(minX, p.x + mx * speed * dt));
  p.y = Math.min(maxY, Math.max(minY, p.y + my * speed * dt));
  if (p.spearCooldown > 0) p.spearCooldown -= dt;
  if (p.fishTimer > 0) {
    p.fishTimer -= dt;
    if (p.fishTimer <= 0 && p.fishing) {
      const caught = world.rand() < 0.3 ? 2 : 1;
      addInv(world, 'fish', caught);
      world.score.gathered += caught;
      toast(world, `+${caught} Fish — the line went tight!`, 'good');
      world.sounds.eat();
      p.fishing = null;
    }
  }
  updateHook(world, dt);
}

function updateHook(world, dt) {
  const p = world.player;
  const hook = p.hook;
  if (!hook) return;
  hook.t += dt * 2.2;
  if (hook.phase === 'out') {
    if (hook.t >= 1) {
      hook.phase = 'back';
      hook.t = 0;
      if (hook.target) hook.target.hooked = true;
    }
  } else if (hook.phase === 'back') {
    if (hook.target) {
      const dx = p.x - hook.target.x;
      const dy = p.y - hook.target.y;
      hook.target.x += dx * dt * 6;
      hook.target.y += dy * dt * 6;
    }
    if (hook.t >= 1 || (hook.target && dist(p, hook.target) < 46)) {
      collectDebris(world, hook.target);
      p.hook = null;
    }
  }
  if (hook.t > 2.5) p.hook = null;
}

function dist(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function throwHook(world, x, y) {
  const p = world.player;
  if (world.over || p.hook || p.fishing) return;
  // Nearest debris near the click, inside hook range.
  let best = null;
  let bestD = Infinity;
  for (const d of world.debris) {
    const clickD = Math.hypot(d.x - x, d.y - y);
    const reachD = dist(p, d);
    if (clickD < 70 && reachD < PLAYER.hookRange && clickD < bestD) {
      best = d; bestD = clickD;
    }
  }
  if (!best) {
    // Clicking open water with a rod fishes instead.
    if (world.hasRod && dist(p, { x, y }) < PLAYER.hookRange) {
      startFishing(world, x, y);
    }
    return;
  }
  p.hook = { tx: best.x, ty: best.y, t: 0, phase: 'out', target: best };
  world.sounds.splash();
}

export function startFishing(world, x, y) {
  const p = world.player;
  if (p.fishing) return;
  p.fishing = { x, y };
  p.fishTimer = 1.4;
  toast(world, 'Line cast… wait for the tug.', 'info');
}

export function collectNearby(world) {
  const p = world.player;
  if (world.over) return;
  let best = null;
  let bestD = Infinity;
  for (const d of world.debris) {
    const dd = dist(p, d);
    if (dd < PLAYER.collectRange && dd < bestD) { best = d; bestD = dd; }
  }
  if (best) {
    collectDebris(world, best);
    return;
  }
  toast(world, 'Nothing within reach — hook it with a click.', 'info');
}

export function collectDebris(world, d) {
  if (!d) return;
  const yields = DEBRIS[d.kind];
  const parts = [];
  for (const [item, n] of Object.entries(yields)) {
    if (item === 'label' || item === 'color') continue;
    addInv(world, item, n);
    parts.push(`+${n} ${item}`);
  }
  world.score.gathered += 1;
  world.debris = world.debris.filter((x) => x !== d);
  toast(world, `${yields.label}: ${parts.join(', ')}`, 'good');
  world.sounds.pickup();
  logMessage(world, `Gathered ${yields.label.toLowerCase()}.`);
}

export function eatFish(world, cooked) {
  const s = world.stats;
  if (!takeInv(world, 'fish', 1)) {
    toast(world, 'No fish in the pack.', 'danger');
    world.sounds.denied();
    return false;
  }
  if (cooked) {
    s.hunger = Math.min(STATS.max, s.hunger + STATS.cookedFishHunger);
    s.health = Math.min(STATS.max, s.health + STATS.cookedFishHealth);
    toast(world, 'Cooked fish — warm, salty, almost a meal.', 'good');
  } else {
    s.hunger = Math.min(STATS.max, s.hunger + STATS.fishHunger);
    s.health = Math.max(0, s.health - 4);
    toast(world, 'Raw fish. It stays down. Mostly.', 'info');
  }
  world.sounds.eat();
  return true;
}

export function drinkWater(world) {
  const s = world.stats;
  if (!takeInv(world, 'water', 1)) {
    toast(world, 'No fresh water. Build a still — or pray for rain.', 'danger');
    world.sounds.denied();
    return false;
  }
  s.thirst = Math.min(STATS.max, s.thirst + STATS.waterThirst);
  toast(world, 'Cool water. You can think again.', 'good');
  world.sounds.drink();
  return true;
}

export function spearJab(world) {
  const p = world.player;
  const shark = world.shark;
  if (p.spearCooldown > 0 || world.over) return;
  p.spearCooldown = 1.0;
  const d = dist(p, shark);
  if (d < 110) {
    damageShark(world, SHARK.spearDamage, 'Your spear finds shark hide!');
  } else {
    world.sounds.noise(0.12, 0.08, 900);
  }
}

export function damageShark(world, n, why) {
  const shark = world.shark;
  shark.hp -= n;
  shark.flash = 0.35;
  shark.mode = 'retreat';
  shark.biteTimer = 1.5;
  if (why) toast(world, why, 'good');
  world.sounds.bite();
  if (shark.hp <= 0) {
    shark.hp = SHARK.hp;
    shark.mode = 'patrol';
    shark.x = world.raftX + 420;
    shark.y = world.raftY - 260;
    toast(world, 'The shark turns tail and vanishes into the deep.', 'good');
    logMessage(world, 'The shark is driven off — for now. It will be back.');
  }
}

export function playerTile(world) {
  return worldToTile(world, world.player.x, world.player.y);
}

export function tileUnderPlayer(world) {
  const { cx, cy } = playerTile(world);
  return tileAt(world, cx, cy);
}
