// SALTBOUND — the world. One file, one job: the raft, the drifting debris,
// the day-night clock, the weather and the castaway's stores. No drawing here.
import {
  DAY_SECONDS, FINAL_DAY, SHIP_DAYS, STORM_DAY, TILE, VIEW,
  DEBRIS, SHARK, STATS,
} from './config.js';
import { mulberry32, pick, range } from './random.js';

export const TILE_KEY = (cx, cy) => `${cx},${cy}`;

export function createWorld(seed) {
  const rand = mulberry32(seed);
  const world = {
    seed,
    rand,
    time: 0,
    day: 1,
    dayT: 0.12,
    storm: false,
    stormT: 0,
    lightning: 0,
    rainDrops: [],
    ship: null,
    shipDay: false,
    rescued: false,
    over: false,
    overReason: '',
    won: false,
    // Raft tiles: key "cx,cy" -> { hp, kind } ; kind null = plain plank.
    tiles: new Map(),
    // The raft's centre in world pixels; the ocean scrolls past it.
    raftX: VIEW.width / 2,
    raftY: VIEW.height / 2 + 40,
    drift: 0,
    current: { x: -14, y: 6 },
    debris: [],
    debrisTimer: 2,
    fishes: [],
    player: {
      x: VIEW.width / 2 + TILE, y: VIEW.height / 2 + 40 + TILE,
      vx: 0, vy: 0, facing: 1, walkPhase: 0, moving: false,
      hook: null, spearCooldown: 0, fishTimer: 0, fishing: null,
    },
    shark: {
      x: VIEW.width / 2 + 320, y: VIEW.height / 2 - 180,
      angle: 0, hp: SHARK.hp, mode: 'patrol', targetTile: null,
      biteTimer: 0, flash: 0, speed: SHARK.patrolSpeed,
    },
    stats: { health: STATS.max, hunger: STATS.max, thirst: STATS.max },
    inv: { wood: 2, rope: 1, cloth: 0, fish: 0, water: 1, scrap: 0 },
    hasRod: false,
    hasSail: false,
    hasMast: false,
    buildMode: null,
    toasts: [],
    messages: [],
    gulls: [],
    gullTimer: 8,
    stillTimer: 0,
    fireLit: false,
    objective: '',
    score: { gathered: 0, crafted: 0, bites: 0 },
  };
  // Starting raft: 5 wide, 3 deep, centred on the castaway.
  for (let cx = -2; cx <= 2; cx += 1) {
    for (let cy = -1; cy <= 1; cy += 1) {
      world.tiles.set(TILE_KEY(cx, cy), { hp: SHARK.tileHp, kind: null });
    }
  }
  world.tiles.get(TILE_KEY(0, 0)).kind = 'fire';
  world.fireLit = true;
  spawnDebris(world, 6);
  updateObjective(world);
  return world;
}

export function tileAt(world, cx, cy) {
  return world.tiles.get(TILE_KEY(cx, cy)) || null;
}

export function tileCenter(world, cx, cy) {
  return {
    x: world.raftX + cx * TILE,
    y: world.raftY + cy * TILE,
  };
}

export function worldToTile(world, x, y) {
  return {
    cx: Math.round((x - world.raftX) / TILE),
    cy: Math.round((y - world.raftY) / TILE),
  };
}

export function tileExists(world, cx, cy) {
  return world.tiles.has(TILE_KEY(cx, cy));
}

export function addTile(world, cx, cy) {
  if (world.tiles.has(TILE_KEY(cx, cy))) return false;
  world.tiles.set(TILE_KEY(cx, cy), { hp: SHARK.tileHp, kind: null });
  return true;
}

export function raftBounds(world) {
  let minX = 99; let maxX = -99; let minY = 99; let maxY = -99;
  for (const key of world.tiles.keys()) {
    const [cx, cy] = key.split(',').map(Number);
    minX = Math.min(minX, cx); maxX = Math.max(maxX, cx);
    minY = Math.min(minY, cy); maxY = Math.max(maxY, cy);
  }
  return { minX, maxX, minY, maxY };
}

export function addInv(world, item, n) {
  world.inv[item] = Math.min(99, (world.inv[item] || 0) + n);
}

export function takeInv(world, item, n) {
  if ((world.inv[item] || 0) < n) return false;
  world.inv[item] -= n;
  return true;
}

export function toast(world, text, kind) {
  const last = world.toasts[world.toasts.length - 1];
  if (last && last.text === text && last.t < 1.5) {
    last.t = 0;
    return;
  }
  world.toasts.push({ text, kind: kind || 'info', t: 0, life: 2.6 });
  if (world.toasts.length > 3) world.toasts.shift();
}

export function logMessage(world, text) {
  world.messages.push(text);
  if (world.messages.length > 5) world.messages.shift();
}

// --- day, night, weather -------------------------------------------------

export function lightLevel(world) {
  // 1 = noon, 0 = deep night. Dawn 0.0, noon 0.3, dusk 0.62, night 0.7-1.0.
  const t = world.dayT;
  if (t < 0.55) return 0.92 + 0.08 * Math.sin((t / 0.55) * Math.PI);
  if (t < 0.7) return 0.92 - ((t - 0.55) / 0.15) * 0.62;
  return 0.3 - 0.08 * Math.sin(((t - 0.7) / 0.3) * Math.PI);
}

export function isNight(world) {
  return world.dayT >= 0.68;
}

export function isDusk(world) {
  return world.dayT >= 0.55 && world.dayT < 0.7;
}

export function sunPosition(world) {
  // Arc across the sky strip: rises left, sets right.
  const t = world.dayT;
  const arc = Math.min(1, Math.max(0, t / 0.7));
  return {
    x: 90 + arc * (VIEW.width - 180),
    y: 58 - Math.sin(arc * Math.PI) * 34,
    up: t < 0.7,
  };
}

function startStorm(world, silent) {
  if (world.storm) return;
  world.storm = true;
  world.stormT = 0;
  world.lightning = 0;
  if (!silent) {
    toast(world, 'A storm is coming in off the horizon!', 'danger');
    logMessage(world, 'Storm: the sea turns grey and the rain starts.');
  }
}

function endStorm(world) {
  world.storm = false;
  world.stormT = 0;
  toast(world, 'The storm passes. The sea calms.', 'info');
}

function maybeShip(world) {
  // A rescue ship crosses the lane on the ship days, at dusk.
  if (!SHIP_DAYS.includes(world.day) || world.shipDay) return;
  if (world.dayT >= 0.55 && world.dayT < 0.6) {
    world.shipDay = true;
    world.ship = { x: -120, y: 150, speed: 26, seen: false };
    toast(world, 'A ship on the horizon! Light the signal fire!', 'good');
    logMessage(world, `Day ${world.day}: a ship crosses the lane. Signal now or wait for the next one.`);
  }
}

// --- debris ---------------------------------------------------------------

const DEBRIS_KINDS = Object.keys(DEBRIS);

export function spawnDebris(world, count) {
  for (let i = 0; i < count; i += 1) {
    const side = pick(world.rand, ['left', 'right', 'top', 'bottom']);
    let x; let y;
    if (side === 'left') { x = -40; y = range(world.rand, 120, VIEW.height - 60); }
    else if (side === 'right') { x = VIEW.width + 40; y = range(world.rand, 120, VIEW.height - 60); }
    else if (side === 'top') { x = range(world.rand, 60, VIEW.width - 60); y = 90; }
    else { x = range(world.rand, 60, VIEW.width - 60); y = VIEW.height + 40; }
    const kind = pick(world.rand, DEBRIS_KINDS);
    world.debris.push({
      kind, x, y, vx: 0, vy: 0,
      bob: world.rand() * Math.PI * 2,
      spin: range(world.rand, -0.4, 0.4),
      angle: range(world.rand, 0, Math.PI * 2),
      hooked: false,
    });
  }
}

export function stepDebris(world, dt) {
  const drift = world.current;
  const speed = world.storm ? 1.8 : 1;
  for (const d of world.debris) {
    if (d.hooked) continue;
    d.x += (drift.x + world.drift) * speed * dt;
    d.y += drift.y * speed * dt;
    d.bob += dt * 1.6;
    d.angle += d.spin * dt;
  }
  world.debris = world.debris.filter(
    (d) => d.x > -90 && d.x < VIEW.width + 90 && d.y > 60 && d.y < VIEW.height + 90,
  );
  world.debrisTimer -= dt;
  if (world.debrisTimer <= 0) {
    world.debrisTimer = world.storm ? 1.1 : 2.4;
    spawnDebris(world, 1);
  }
  // Fish flicker past in small schools.
  if (world.rand() < dt * 0.5) {
    world.fishes.push({
      x: pick(world.rand, [-30, VIEW.width + 30]),
      y: range(world.rand, 200, VIEW.height - 40),
      dir: world.rand() < 0.5 ? 1 : -1,
      t: 0, life: range(world.rand, 6, 10),
    });
  }
  for (const f of world.fishes) {
    f.x += f.dir * 46 * dt;
    f.t += dt;
    f.life -= dt;
  }
  world.fishes = world.fishes.filter((f) => f.life > 0 && f.x > -60 && f.x < VIEW.width + 60);
}

// --- objectives -----------------------------------------------------------

export function updateObjective(world) {
  const inv = world.inv;
  if (world.rescued || world.won) { world.objective = 'Rescued! You made it home.'; return; }
  if (world.ship && !world.ship.seen) {
    world.objective = 'SHIP ON THE HORIZON — light the signal fire at the mast! (F)';
    return;
  }
  if (!world.hasMast) {
    if (inv.wood < 3 || inv.rope < 1) world.objective = 'Gather wood and rope — build a Signal Mast (7)';
    else world.objective = 'Build the Signal Mast (7) on the raft';
    return;
  }
  if (!world.hasSail) {
    world.objective = 'Build a Sail (6) to ride the current toward the shipping lane';
    return;
  }
  if (inv.water < 1) {
    world.objective = 'Thirsty — build a Water Still (2) or wait for rain';
    return;
  }
  world.objective = `Hold on until Day ${FINAL_DAY} — the ship passes at dusk. Keep the fire lit.`;
}

// --- the big step ----------------------------------------------------------

export function stepWorld(world, dt) {
  if (world.over) return;
  world.time += dt;
  world.dayT += dt / DAY_SECONDS;
  if (world.dayT >= 1) {
    world.dayT -= 1;
    world.day += 1;
    world.shipDay = false;
    world.ship = null;
    toast(world, `Day ${world.day} — the sun rises over an empty sea.`, 'info');
    logMessage(world, `Day ${world.day} begins.`);
    if (world.day === STORM_DAY) startStorm(world);
    else if (world.day > STORM_DAY && world.rand() < 0.3) startStorm(world);
    if (world.day > FINAL_DAY + 3) {
      // The sea does not forgive forever: hunger bites harder past day 10.
      world.current.x -= 2;
    }
    updateObjective(world);
  }
  maybeShip(world);
  if (world.ship) {
    world.ship.x += world.ship.speed * dt * (world.hasSail ? 1.4 : 1);
    if (world.ship.x > VIEW.width + 160) {
      toast(world, 'The ship is gone. The next one comes in three days.', 'danger');
      world.ship = null;
    }
  }
  if (world.storm) {
    world.stormT += dt;
    if (world.rand() < dt * 0.25) {
      world.lightning = 0.5;
      world.rainDrops.push({ x: range(world.rand, 0, VIEW.width), y: -10 });
    }
    if (world.stormT > 22) endStorm(world);
  }
  if (world.lightning > 0) world.lightning -= dt;
  // Rain fills the still.
  if (world.storm) {
    world.stillTimer += dt;
    if (world.stillTimer > 9 && hasStructure(world, 'still')) {
      world.stillTimer = 0;
      addInv(world, 'water', 1);
      toast(world, '+1 Water — the still caught the rain.', 'good');
    }
  }
  // The still also drips once a day in the sun.
  if (!world.storm && hasStructure(world, 'still')) {
    world.stillTimer += dt;
    if (world.stillTimer > DAY_SECONDS) {
      world.stillTimer = 0;
      addInv(world, 'water', 1);
    }
  }
  // Hunger, thirst, health.
  const s = world.stats;
  s.hunger = Math.max(0, s.hunger - STATS.hungerPerSecond * dt);
  s.thirst = Math.max(0, s.thirst - STATS.thirstPerSecond * dt);
  if (s.hunger <= 0) s.health -= STATS.starveHealthPerSecond * dt;
  if (s.thirst <= 0) s.health -= STATS.dehydrateHealthPerSecond * dt;
  if (s.hunger > 40 && s.thirst > 40 && s.health < STATS.max) {
    s.health = Math.min(STATS.max, s.health + STATS.regenPerSecond * dt);
  }
  if (s.health <= 0) {
    s.health = 0;
    endGame(world, false, 'Hunger and thirst took you. The raft drifts on, empty.');
    return;
  }
  if (world.tiles.size === 0) {
    endGame(world, false, 'The last plank went under. The sea keeps what it takes.');
    return;
  }
  stepDebris(world, dt);
  // Gulls wheel overhead at dawn.
  world.gullTimer -= dt;
  if (world.gullTimer <= 0) {
    world.gullTimer = range(world.rand, 9, 18);
    world.gulls.push({ x: -40, y: range(world.rand, 90, 200), t: 0 });
  }
  for (const g of world.gulls) { g.x += 52 * dt; g.t += dt; }
  world.gulls = world.gulls.filter((g) => g.x < VIEW.width + 60);
  for (const t of world.toasts) t.t += dt;
  world.toasts = world.toasts.filter((t) => t.t < t.life);
}

export function hasStructure(world, kind) {
  for (const tile of world.tiles.values()) {
    if (tile.kind === kind) return true;
  }
  return false;
}

export function structureTile(world, kind) {
  for (const [key, tile] of world.tiles.entries()) {
    if (tile.kind === kind) {
      const [cx, cy] = key.split(',').map(Number);
      return { cx, cy, tile };
    }
  }
  return null;
}

export function endGame(world, won, reason) {
  world.over = true;
  world.won = won;
  world.overReason = reason;
}
