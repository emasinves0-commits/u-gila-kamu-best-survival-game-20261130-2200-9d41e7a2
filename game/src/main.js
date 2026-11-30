// SALTBOUND — the game loop. One file, one job: own the screens (title,
// play, game over), wire input to the rules, and paint one frame per tick.
import { VIEW, RECIPES } from './config.js';
import { createWorld, stepWorld, hasStructure, structureTile, tileCenter } from './world.js';
import { movePlayer, throwHook, collectNearby, eatFish, drinkWater, spearJab } from './player.js';
import { stepShark } from './shark.js';
import { tryCraft, placeBuild, cancelBuild, lightSignalFire } from './crafting.js';
import { drawGame } from './render.js';
import { createInput, consumeClick, consumeRightClick, consumeKey } from './input.js';
import { SoundBank } from './audio.js';
import { stageShot } from './shots.js';
import { hashSeed } from './random.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = hashSeed(params.get('seed') || 'saltbound-1');

const sounds = new SoundBank();
let world = createWorld(seed);
world.sounds = sounds;
let screen = 'title';

function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  canvas.style.width = `${Math.floor(VIEW.width * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW.height * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

if (shotName) {
  screen = stageShot(shotName, world);
  statusEl.textContent = `SALTBOUND screenshot: ${shotName}. Day ${world.day}.`;
}

const input = createInput(canvas);

function restart() {
  world = createWorld((seed + Math.floor(Math.random() * 100000)) >>> 0);
  world.sounds = sounds;
  screen = 'play';
}

function fireTileNearPlayer() {
  const fire = structureTile(world, 'fire');
  if (!fire) return false;
  const c = tileCenter(world, fire.cx, fire.cy);
  return Math.hypot(world.player.x - c.x, world.player.y - c.y) < 110;
}

function handleKeys() {
  if (consumeKey(input, 'Enter')) {
    if (screen === 'title') { sounds.unlock(); screen = 'play'; }
    else if (screen === 'over') restart();
    return;
  }
  if (screen !== 'play' || world.over) return;
  if (consumeKey(input, 'KeyM')) {
    sounds.muted = !sounds.muted;
    return;
  }
  if (consumeKey(input, 'KeyB')) {
    world.buildOpen = !world.buildOpen;
    if (!world.buildOpen) cancelBuild(world);
    return;
  }
  if (consumeKey(input, 'KeyE')) collectNearby(world);
  if (consumeKey(input, 'KeyQ')) eatFish(world, fireTileNearPlayer());
  if (consumeKey(input, 'KeyR')) drinkWater(world);
  if (consumeKey(input, 'Space')) spearJab(world);
  if (consumeKey(input, 'KeyF')) {
    if (lightSignalFire(world)) {
      world.won = true;
      world.over = true;
      world.overReason = 'The ship turns toward your fire. You are going home.';
      screen = 'over';
    }
  }
  for (const [key, recipe] of Object.entries(RECIPES)) {
    if (consumeKey(input, `Digit${recipe.key}`)) {
      if (!world.buildOpen) world.buildOpen = true;
      tryCraft(world, key);
    }
  }
}

function buildMenuHit(x, y) {
  if (!world.buildOpen) return null;
  const mx = 972; const my = 150; const mw = 296;
  if (x < mx || x > mx + mw || y < my || y > my + 34 + Object.keys(RECIPES).length * 46) return null;
  const index = Math.floor((y - my - 38) / 46);
  const keys = Object.keys(RECIPES);
  if (index < 0 || index >= keys.length) return null;
  return keys[index];
}

function handleClicks() {
  const click = consumeClick(input);
  if (click) {
    sounds.unlock();
    if (screen === 'title') { screen = 'play'; return; }
    if (screen === 'over') { restart(); return; }
    if (world.over) return;
    const recipeKey = buildMenuHit(click.x, click.y);
    if (recipeKey) {
      tryCraft(world, recipeKey);
      return;
    }
    if (world.buildMode) {
      const cx = Math.round((click.x - world.raftX) / 64);
      const cy = Math.round((click.y - world.raftY) / 64);
      placeBuild(world, cx, cy);
      return;
    }
    throwHook(world, click.x, click.y);
  }
  if (consumeRightClick(input)) {
    cancelBuild(world);
    world.buildOpen = false;
  }
}

let last = performance.now();
let frames = 0;

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  handleKeys();
  handleClicks();
  if (screen === 'play' && !world.over) {
    movePlayer(world, input, dt);
    stepWorld(world, dt);
    stepShark(world, dt, sounds);
    if (world.over) screen = 'over';
  }
  if (screen === 'over' && world.won) {
    // The win screen keeps the sea moving behind it.
    stepWorld(world, 0);
  }
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  drawGame(ctx, world, screen);
  frames += 1;
  if (frames === 2) window.__shotReady = true;
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
