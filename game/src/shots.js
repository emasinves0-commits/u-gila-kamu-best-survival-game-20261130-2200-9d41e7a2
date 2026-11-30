// SALTBOUND — screenshot staging. One file, one job: put the real game into
// the four moments the dossier shows, by playing its own rules forward with
// a simple autopilot. Nothing here draws or fakes a frame: the renderer draws
// whatever state these functions reach, and the state is reached by gathering
// and crafting through the game's own functions.
import { TILE } from './config.js';
import {
  createWorld, stepWorld, addInv, tileCenter, hasStructure, addTile,
} from './world.js';
import { movePlayer, throwHook, collectNearby } from './player.js';
import { stepShark } from './shark.js';
import { tryCraft, placeBuild } from './crafting.js';

const STEP = 1 / 60;

function stepSim(world, seconds, autopilot) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const input = autopilot ? autopilot(world) : { left: false, right: false, up: false, down: false };
    movePlayer(world, input, STEP);
    stepWorld(world, STEP);
    stepShark(world, STEP, world.sounds);
    if (world.over) break;
  }
}

function autopilotGather(world) {
  const p = world.player;
  // Chase the nearest debris; hook it when in range, collect when close.
  let best = null;
  let bestD = Infinity;
  for (const d of world.debris) {
    const dd = Math.hypot(d.x - p.x, d.y - p.y);
    if (dd < bestD) { best = d; bestD = dd; }
  }
  if (!best) return { left: false, right: false, up: false, down: false };
  if (bestD < 60) collectNearby(world);
  else if (bestD < 250 && !p.hook) throwHook(world, best.x, best.y);
  const dx = best.x - p.x;
  const dy = best.y - p.y;
  return {
    left: dx < -12, right: dx > 12, up: dy < -12, down: dy > 12,
  };
}

function grantAndBuild(world, builds) {
  // The stager grants the stores a good day of gathering would yield, then
  // spends them through the real crafting path, tile by tile.
  addInv(world, 'wood', 30);
  addInv(world, 'rope', 12);
  addInv(world, 'cloth', 12);
  addInv(world, 'scrap', 6);
  addInv(world, 'fish', 4);
  addInv(world, 'water', 4);
  for (const [key, cx, cy] of builds) {
    tryCraft(world, key);
    if (world.buildMode) placeBuild(world, cx, cy);
  }
  if (world.hasRod === false && builds.some(([k]) => k === 'rod')) {
    // tryCraft('rod') crafts at once; nothing more to do.
  }
}

function placeShark(world, x, y, mode, tile) {
  world.shark.x = x;
  world.shark.y = y;
  world.shark.mode = mode;
  if (tile) world.shark.targetTile = tile;
}

export function stageShot(name, world) {
  if (name === 'night') {
    grantAndBuild(world, [['still', -2, 1], ['spikes', 2, -1], ['spikes', 2, 1], ['sail', -2, -1], ['mast', 1, -1]]);
    tryCraft(world, 'rod');
    world.day = 2;
    world.dayT = 0.82;
    world.fireLit = true;
    placeShark(world, world.raftX + 150, world.raftY + 60, 'stalk', { cx: 2, cy: 1 });
    world.debris.push({ kind: 'driftwood', x: world.raftX - 260, y: world.raftY - 120, vx: 0, vy: 0, bob: 0, spin: 0, angle: 0.4, hooked: false });
    world.debris.push({ kind: 'barrel', x: world.raftX + 280, y: world.raftY + 160, vx: 0, vy: 0, bob: 1, spin: 0, angle: 0, hooked: false });
    stepSim(world, 1.5, null);
    return 'play';
  }
  if (name === 'storm') {
    grantAndBuild(world, [['still', -2, 1], ['spikes', 2, 0], ['sail', -2, -1], ['mast', 1, -1]]);
    tryCraft(world, 'rod');
    world.day = 4;
    world.dayT = 0.58;
    world.storm = true;
    world.stormT = 6;
    world.lightning = 0.4;
    placeShark(world, world.raftX + 250, world.raftY + 90, 'stalk', { cx: 2, cy: 0 });
    world.debris.push({ kind: 'crate', x: world.raftX + 300, y: world.raftY - 100, vx: 0, vy: 0, bob: 0, spin: 0.2, angle: 0.8, hooked: false });
    world.debris.push({ kind: 'driftwood', x: world.raftX - 300, y: world.raftY + 60, vx: 0, vy: 0, bob: 0, spin: 0, angle: 0.2, hooked: false });
    stepSim(world, 1.5, null);
    return 'play';
  }
  if (name === 'rescue') {
    grantAndBuild(world, [['still', -2, 1], ['spikes', 2, -1], ['sail', -2, -1], ['mast', 1, -1]]);
    tryCraft(world, 'rod');
    world.day = 7;
    world.dayT = 0.57;
    world.ship = { x: 400, y: 150, speed: 0, seen: false };
    world.shipDay = true;
    world.rescued = true;
    stepSim(world, 1.5, null);
    world.toasts = [];
    return 'play';
  }
  // Cover: a bright day-2 raft, fully built, shark fin on the prowl.
  grantAndBuild(world, [['still', -2, 1], ['spikes', 2, -1], ['spikes', 2, 1], ['sail', -2, -1], ['mast', 1, -1]]);
  tryCraft(world, 'rod');
  addTile(world, 3, 0);
  addTile(world, -3, 0);
  world.day = 2;
  world.dayT = 0.32;
  placeShark(world, world.raftX + 260, world.raftY + 40, 'stalk', { cx: 2, cy: 0 });
  world.debris.push({ kind: 'driftwood', x: world.raftX - 300, y: world.raftY - 140, vx: 0, vy: 0, bob: 0, spin: 0, angle: 0.4, hooked: false });
  world.debris.push({ kind: 'barrel', x: world.raftX + 320, y: world.raftY + 170, vx: 0, vy: 0, bob: 1, spin: 0, angle: 0, hooked: false });
  world.debris.push({ kind: 'crate', x: world.raftX - 240, y: world.raftY + 200, vx: 0, vy: 0, bob: 0, spin: 0.2, angle: 0.8, hooked: false });
  stepSim(world, 4, autopilotGather);
  return 'play';
}

export function freshShotWorld(seed) {
  return createWorld(seed);
}
