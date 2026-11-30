// SALTBOUND — crafting. One file, one job: turning gathered stores into the
// structures that answer the sea's dangers. Every recipe spends one thing to
// save another: wood for water, wood for safety, wood for the way home.
import { RECIPES } from './config.js';
import {
  addInv, takeInv, toast, logMessage, tileAt, addTile, tileExists,
  hasStructure, updateObjective,
} from './world.js';

export function canAfford(world, recipe) {
  for (const [item, n] of Object.entries(recipe.cost)) {
    if ((world.inv[item] || 0) < n) return false;
  }
  return true;
}

export function costText(recipe) {
  return Object.entries(recipe.cost).map(([item, n]) => `${n} ${item}`).join(' + ');
}

export function payCost(world, recipe) {
  for (const [item, n] of Object.entries(recipe.cost)) takeInv(world, item, n);
}

export function tryCraft(world, key) {
  const recipe = RECIPES[key];
  if (!recipe) return false;
  if (!canAfford(world, recipe)) {
    toast(world, `Need ${costText(recipe)} for ${recipe.name}.`, 'danger');
    world.sounds.denied();
    return false;
  }
  if (recipe.tile) {
    // Structure recipes need a build tile chosen first.
    world.buildMode = key;
    toast(world, `Click a raft tile to place the ${recipe.name}. Right-click to cancel.`, 'info');
    return true;
  }
  if (key === 'plank') {
    world.buildMode = 'plank';
    toast(world, 'Click the water beside the raft to add a plank.', 'info');
    return true;
  }
  if (key === 'rod') {
    payCost(world, recipe);
    world.hasRod = true;
    world.score.crafted += 1;
    toast(world, 'Fishing rod ready — click open water to fish.', 'good');
    logMessage(world, 'Crafted a fishing rod. The ocean is a pantry now.');
    world.sounds.craft();
    updateObjective(world);
    return true;
  }
  return false;
}

export function placeBuild(world, cx, cy) {
  const key = world.buildMode;
  if (!key) return false;
  const recipe = RECIPES[key];
  if (!recipe || !canAfford(world, recipe)) {
    world.buildMode = null;
    return false;
  }
  if (key === 'plank') {
    // A plank goes on empty water adjacent to the raft.
    if (tileExists(world, cx, cy)) {
      toast(world, 'That tile already has a plank.', 'danger');
      return false;
    }
    const neighbours = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    const attached = neighbours.some(([dx, dy]) => tileExists(world, cx + dx, cy + dy));
    if (!attached) {
      toast(world, 'Planks must touch the raft.', 'danger');
      return false;
    }
    payCost(world, recipe);
    addTile(world, cx, cy);
    world.score.crafted += 1;
    world.sounds.craft();
    toast(world, 'Raft widened. More room, more to defend.', 'good');
    world.buildMode = null;
    updateObjective(world);
    return true;
  }
  const tile = tileAt(world, cx, cy);
  if (!tile) {
    toast(world, 'Build on the raft, not on the water.', 'danger');
    return false;
  }
  if (tile.kind) {
    toast(world, 'Something is already built there.', 'danger');
    return false;
  }
  // One of each structure: a second sail or mast is clutter, not craft.
  if (recipe.tile !== 'spikes' && recipe.tile !== 'fire' && hasStructure(world, recipe.tile)) {
    toast(world, `You already have a ${recipe.name}.`, 'danger');
    return false;
  }
  payCost(world, recipe);
  tile.kind = recipe.tile;
  world.score.crafted += 1;
  world.sounds.craft();
  if (recipe.tile === 'sail') world.hasSail = true;
  if (recipe.tile === 'mast') world.hasMast = true;
  if (recipe.tile === 'fire') world.fireLit = true;
  toast(world, `${recipe.name} built. ${recipe.blurb}`, 'good');
  logMessage(world, `Built ${recipe.name.toLowerCase()}.`);
  world.buildMode = null;
  updateObjective(world);
  return true;
}

export function cancelBuild(world) {
  world.buildMode = null;
}

export function lightSignalFire(world) {
  if (!world.hasMast) {
    toast(world, 'No mast to light a fire on. Build the Signal Mast first.', 'danger');
    world.sounds.denied();
    return false;
  }
  if (!world.ship) {
    toast(world, 'No ship in sight. Wait for dusk on a ship day.', 'danger');
    world.sounds.denied();
    return false;
  }
  if (!takeInv(world, 'wood', 1)) {
    toast(world, 'Need 1 wood to light the signal fire.', 'danger');
    world.sounds.denied();
    return false;
  }
  world.rescued = true;
  world.ship.seen = true;
  world.sounds.chime();
  logMessage(world, 'The signal fire catches. The ship turns toward you.');
  return true;
}
