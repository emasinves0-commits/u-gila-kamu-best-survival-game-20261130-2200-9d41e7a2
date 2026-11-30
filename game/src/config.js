// SALTBOUND — tuning, recipes and world constants.
// One file, one job: every number the game balances lives here so a reader
// can see the whole economy without opening another file.
export const VIEW = { width: 1280, height: 720 };
export const TILE = 64;
export const DAY_SECONDS = 75;
export const FINAL_DAY = 7;
export const SHIP_DAYS = [7, 10];
export const STORM_DAY = 4;

export const PLAYER = { speed: 175, radius: 16, hookRange: 280, collectRange: 78 };

export const STATS = {
  max: 100,
  hungerPerSecond: 100 / 240,
  thirstPerSecond: 100 / 180,
  starveHealthPerSecond: 2,
  dehydrateHealthPerSecond: 3,
  regenPerSecond: 1.5,
  sharkBiteDamage: 15,
  fishHunger: 25,
  cookedFishHunger: 42,
  cookedFishHealth: 6,
  waterThirst: 26,
};

// What drifts past the raft, and what it is worth when hooked or collected.
export const DEBRIS = {
  driftwood: { wood: 2, label: 'Driftwood', color: '#a9743f' },
  barrel: { wood: 1, rope: 1, label: 'Barrel', color: '#7a4a26' },
  ropeCoil: { rope: 2, label: 'Rope coil', color: '#d8c08a' },
  sailcloth: { cloth: 1, label: 'Sailcloth', color: '#f2e6c8' },
  crate: { cloth: 1, scrap: 1, label: 'Supply crate', color: '#8a6a3a' },
  bottle: { scrap: 1, label: 'Glass bottle', color: '#7fd4c0' },
};

// Building recipes. `tile` is the structure the recipe puts on a raft tile.
export const RECIPES = {
  plank: {
    name: 'Raft plank', cost: { wood: 1 }, key: '1',
    blurb: 'Patch or widen the raft. A raft with no planks is a swim.',
  },
  still: {
    name: 'Water still', cost: { wood: 2, cloth: 1 }, key: '2', tile: 'still',
    blurb: 'Sun and rain turn seawater into drinkable water. +1 water a day, more in rain.',
  },
  campfire: {
    name: 'Campfire', cost: { wood: 2 }, key: '3', tile: 'fire',
    blurb: 'Cook fish here and keep the dark at bay. Sharks keep their distance from firelight.',
  },
  rod: {
    name: 'Fishing rod', cost: { wood: 1, rope: 1 }, key: '4',
    blurb: 'Click open water to fish. A rod turns the whole ocean into a pantry.',
  },
  spikes: {
    name: 'Shark spikes', cost: { wood: 2 }, key: '5', tile: 'spikes',
    blurb: 'Nailed planks on a tile. A shark that bites here hurts itself and backs off.',
  },
  sail: {
    name: 'Sail', cost: { wood: 3, cloth: 2 }, key: '6', tile: 'sail',
    blurb: 'Catch the wind. The raft drifts toward the shipping lane twice as fast.',
  },
  mast: {
    name: 'Signal mast', cost: { wood: 3, rope: 1 }, key: '7', tile: 'mast',
    blurb: 'Raise a mast, then light the signal fire when a ship passes. That is how you go home.',
  },
};

export const SHARK = {
  hp: 100,
  patrolRadius: 330,
  patrolSpeed: 55,
  stalkSpeed: 95,
  nightSpeedBonus: 38,
  biteDamageTile: 22,
  tileHp: 120,
  spikeDamage: 26,
  spearDamage: 15,
  biteCooldown: 4.5,
};

export const INVENTORY_SLOTS = ['wood', 'rope', 'cloth', 'fish', 'water', 'scrap'];
export const ITEM_LABELS = {
  wood: 'Wood', rope: 'Rope', cloth: 'Cloth',
  fish: 'Fish', water: 'Water', scrap: 'Scrap',
};
