// SALTBOUND — rendering. One file, one job: everything the eye sees. The
// ocean, the raft, the castaway, the shark, the weather and the HUD are all
// drawn here from the world state, in the same wood-and-parchment art.
import { VIEW, TILE, RECIPES, INVENTORY_SLOTS, ITEM_LABELS } from './config.js';
import {
  lightLevel, isNight, isDusk, sunPosition, tileCenter, structureTile,
} from './world.js';
import { sharkThreatText } from './shark.js';

const SKY_H = 64;
const WOOD = '#8a5a33';
const WOOD_LIGHT = '#b07a45';
const WOOD_DARK = '#5f3c1e';
const PARCHMENT = '#f2e6c8';
const INK = '#241a10';

function panel(ctx, x, y, w, h, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha === undefined ? 0.88 : alpha;
  ctx.fillStyle = '#1d2b26';
  ctx.strokeStyle = '#8a6a3a';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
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

function bar(ctx, x, y, w, h, frac, fill, label, value) {
  ctx.save();
  ctx.fillStyle = '#0c1a16';
  roundRect(ctx, x, y, w, h, 4);
  ctx.fill();
  ctx.fillStyle = fill;
  if (frac > 0.01) {
    roundRect(ctx, x + 1, y + 1, (w - 2) * Math.min(1, frac), h - 2, 3);
    ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${label} ${value}`, x + 8, y + h / 2 + 0.5);
  ctx.restore();
}

export function drawGame(ctx, world, screen) {
  drawSky(ctx, world);
  drawOcean(ctx, world);
  drawShip(ctx, world);
  drawDebris(ctx, world);
  drawFishes(ctx, world);
  drawRaft(ctx, world);
  drawShark(ctx, world);
  drawPlayer(ctx, world);
  drawHook(ctx, world);
  drawWeather(ctx, world);
  drawLight(ctx, world);
  if (screen === 'title') drawTitle(ctx, world);
  else if (screen === 'over') drawEndScreen(ctx, world);
  else drawHUD(ctx, world);
}

function drawSky(ctx, world) {
  const t = world.dayT;
  const night = isNight(world);
  const dusk = isDusk(world);
  let top = '#7ec8e3'; let bottom = '#cfeef2';
  if (dusk) { top = '#e8863a'; bottom = '#f7c873'; }
  if (night) { top = '#060d24'; bottom = '#16264d'; }
  if (world.storm) { top = '#3a4552'; bottom = '#6b7a86'; }
  const g = ctx.createLinearGradient(0, 0, 0, SKY_H);
  g.addColorStop(0, top);
  g.addColorStop(1, bottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.width, SKY_H);
  // Stars at night.
  if (night || dusk) {
    ctx.save();
    ctx.fillStyle = '#ffffff';
    const n = night ? 60 : 12;
    for (let i = 0; i < n; i += 1) {
      const sx = ((i * 197.3) % VIEW.width);
      const sy = ((i * 89.7) % 46) + 4;
      ctx.globalAlpha = 0.4 + 0.5 * Math.abs(Math.sin(world.time * 0.7 + i));
      ctx.fillRect(sx, sy, 2, 2);
    }
    ctx.restore();
  }
  // Sun or moon on its arc.
  const sun = sunPosition(world);
  ctx.save();
  if (sun.up) {
    const sg = ctx.createRadialGradient(sun.x, sun.y, 4, sun.x, sun.y, 30);
    sg.addColorStop(0, dusk ? '#ffdf8a' : '#fff6c8');
    sg.addColorStop(1, 'rgba(255, 220, 120, 0)');
    ctx.fillStyle = sg;
    ctx.fillRect(sun.x - 32, sun.y - 32, 64, 64);
    ctx.fillStyle = dusk ? '#ff9d2e' : '#ffe98a';
    ctx.beginPath();
    ctx.arc(sun.x, sun.y, 15, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = '#e8ecf5';
    ctx.beginPath();
    ctx.arc(sun.x, sun.y, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = bottom;
    ctx.beginPath();
    ctx.arc(sun.x + 5, sun.y - 3, 11, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  // Drifting clouds.
  ctx.save();
  ctx.fillStyle = world.storm ? 'rgba(30, 38, 48, 0.85)' : 'rgba(255, 255, 255, 0.75)';
  for (let i = 0; i < 5; i += 1) {
    const cx = ((i * 271 + world.time * (6 + i * 2)) % (VIEW.width + 220)) - 110;
    const cy = 12 + (i % 3) * 14;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 46, 10, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 26, cy + 4, 30, 8, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  // Gulls.
  ctx.save();
  ctx.strokeStyle = '#2c3a3a';
  ctx.lineWidth = 2;
  for (const gull of world.gulls) {
    const flap = Math.sin(gull.t * 9) * 4;
    ctx.beginPath();
    ctx.moveTo(gull.x - 8, gull.y + flap);
    ctx.quadraticCurveTo(gull.x, gull.y - 4, gull.x + 8, gull.y + flap);
    ctx.stroke();
  }
  ctx.restore();
}

function drawOcean(ctx, world) {
  const light = lightLevel(world);
  const deep = world.storm ? '#0a2e38' : '#0a3542';
  const mid = world.storm ? '#0f4250' : '#0f4d5c';
  const lite = world.storm ? '#14606e' : '#17707f';
  const g = ctx.createLinearGradient(0, SKY_H, 0, VIEW.height);
  g.addColorStop(0, lite);
  g.addColorStop(0.45, mid);
  g.addColorStop(1, deep);
  ctx.fillStyle = g;
  ctx.fillRect(0, SKY_H, VIEW.width, VIEW.height - SKY_H);
  // Swell lines.
  ctx.save();
  ctx.strokeStyle = 'rgba(207, 238, 230, 0.20)';
  ctx.lineWidth = 2;
  for (let row = 0; row < 9; row += 1) {
    const y = 110 + row * 68;
    ctx.beginPath();
    for (let x = 0; x <= VIEW.width; x += 16) {
      const yy = y + Math.sin(x * 0.012 + world.time * (0.9 + row * 0.07) + row * 2.1) * 7;
      if (x === 0) ctx.moveTo(x, yy);
      else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
  ctx.restore();
  // Foam flecks and, at night, glowing plankton near the raft.
  ctx.save();
  for (let i = 0; i < 72; i += 1) {
    const fx = ((i * 173.7 + world.time * (10 + (i % 5) * 3)) % (VIEW.width + 40)) - 20;
    const fy = 90 + ((i * 97.3) % (VIEW.height - 120));
    if (isNight(world) && Math.hypot(fx - world.raftX, fy - world.raftY) < 240) {
      ctx.fillStyle = `rgba(120, 240, 220, ${0.25 + 0.3 * Math.abs(Math.sin(world.time * 2 + i))})`;
      ctx.beginPath();
      ctx.arc(fx, fy, 2.2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(207, 238, 230, 0.16)';
      ctx.beginPath();
      ctx.ellipse(fx, fy, 5, 2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawShip(ctx, world) {
  if (!world.ship) return;
  const s = world.ship;
  const y = 52;
  ctx.save();
  ctx.fillStyle = '#1c2733';
  ctx.beginPath();
  ctx.moveTo(s.x - 70, y);
  ctx.lineTo(s.x + 70, y);
  ctx.lineTo(s.x + 48, y + 14);
  ctx.lineTo(s.x - 48, y + 14);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(s.x - 4, y - 34, 8, 36);
  ctx.fillRect(s.x - 26, y - 22, 52, 10);
  ctx.fillStyle = '#ffd76a';
  ctx.fillRect(s.x - 22, y - 20, 6, 6);
  ctx.fillRect(s.x - 6, y - 20, 6, 6);
  ctx.fillRect(s.x + 10, y - 20, 6, 6);
  if (!s.seen) {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 15px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('A SHIP!', s.x, y + 34);
  }
  ctx.restore();
}

function drawDebris(ctx, world) {
  for (const d of world.debris) {
    const bob = Math.sin(d.bob) * 3;
    ctx.save();
    ctx.translate(d.x, d.y + bob);
    ctx.rotate(d.angle * 0.12);
    if (d.kind === 'driftwood') {
      ctx.fillStyle = '#a9743f';
      roundRect(ctx, -22, -6, 44, 12, 6);
      ctx.fill();
      ctx.strokeStyle = '#5f3c1e';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-14, -3); ctx.lineTo(10, 3);
      ctx.stroke();
    } else if (d.kind === 'barrel') {
      ctx.fillStyle = '#7a4a26';
      ctx.beginPath();
      ctx.arc(0, 0, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#3a2412';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 9, 0, Math.PI * 2);
      ctx.stroke();
    } else if (d.kind === 'ropeCoil') {
      ctx.strokeStyle = '#d8c08a';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(0, 0, 11, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 5, 0, Math.PI * 2);
      ctx.stroke();
    } else if (d.kind === 'sailcloth') {
      ctx.fillStyle = '#f2e6c8';
      ctx.beginPath();
      ctx.moveTo(-16, 10); ctx.lineTo(14, -12); ctx.lineTo(18, 8); ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#b09a6a';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    } else if (d.kind === 'crate') {
      ctx.fillStyle = '#8a6a3a';
      ctx.fillRect(-13, -13, 26, 26);
      ctx.strokeStyle = '#5f3c1e';
      ctx.lineWidth = 2;
      ctx.strokeRect(-13, -13, 26, 26);
      ctx.beginPath();
      ctx.moveTo(-13, -13); ctx.lineTo(13, 13);
      ctx.moveTo(13, -13); ctx.lineTo(-13, 13);
      ctx.stroke();
    } else {
      ctx.fillStyle = 'rgba(127, 212, 192, 0.85)';
      roundRect(ctx, -5, -13, 10, 26, 4);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.fillRect(-3, -9, 2, 12);
    }
    ctx.restore();
  }
}

function drawFishes(ctx, world) {
  ctx.save();
  ctx.fillStyle = 'rgba(10, 40, 50, 0.55)';
  for (const f of world.fishes) {
    const wiggle = Math.sin(f.t * 8) * 3;
    ctx.beginPath();
    ctx.ellipse(f.x, f.y + wiggle, 12, 4, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawShark(ctx, world) {
  const shark = world.shark;
  ctx.save();
  // Underwater shadow, always readable: the danger shows before it arrives.
  ctx.fillStyle = 'rgba(8, 30, 40, 0.5)';
  ctx.beginPath();
  ctx.ellipse(shark.x, shark.y, 46, 14, 0, 0, Math.PI * 2);
  ctx.fill();
  const heading = Math.atan2(world.raftY - shark.y, world.raftX - shark.x);
  ctx.translate(shark.x, shark.y);
  ctx.rotate(heading);
  // White wake trailing behind the shark: the danger reads at a glance.
  ctx.fillStyle = 'rgba(207, 238, 230, 0.35)';
  ctx.beginPath();
  ctx.ellipse(-58, 0, 26, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(207, 238, 230, 0.22)';
  ctx.beginPath();
  ctx.ellipse(-84, 0, 16, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();
  if (shark.flash > 0) ctx.fillStyle = '#c94f4f';
  else ctx.fillStyle = '#5a6b7a';
  // Dorsal fin breaking the surface.
  ctx.beginPath();
  ctx.moveTo(-8, -8);
  ctx.lineTo(8, -8);
  ctx.lineTo(2, -38);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#7d8ea0';
  ctx.beginPath();
  ctx.moveTo(-34, 0);
  ctx.lineTo(-46, -12);
  ctx.lineTo(-46, 10);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // Attack splash + warning.
  if (shark.mode === 'bite' || shark.mode === 'stalk') {
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 5; i += 1) {
      const a = -Math.PI / 2 + (i - 2) * 0.35;
      const r = 26 + Math.sin(world.time * 9 + i) * 6;
      ctx.beginPath();
      ctx.moveTo(shark.x + Math.cos(a) * 18, shark.y + Math.sin(a) * 12);
      ctx.lineTo(shark.x + Math.cos(a) * r, shark.y + Math.sin(a) * r * 0.7);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawRaft(ctx, world) {
  // Soft shadow under the whole raft.
  ctx.save();
  ctx.fillStyle = 'rgba(6, 25, 32, 0.35)';
  ctx.beginPath();
  const b = { minX: 99, maxX: -99, minY: 99, maxY: -99 };
  for (const key of world.tiles.keys()) {
    const [cx, cy] = key.split(',').map(Number);
    b.minX = Math.min(b.minX, cx); b.maxX = Math.max(b.maxX, cx);
    b.minY = Math.min(b.minY, cy); b.maxY = Math.max(b.maxY, cy);
  }
  ctx.ellipse(
    world.raftX + ((b.minX + b.maxX) / 2) * TILE,
    world.raftY + ((b.minY + b.maxY) / 2) * TILE + 10,
    (b.maxX - b.minX + 1) * TILE * 0.55,
    (b.maxY - b.minY + 1) * TILE * 0.55,
    0, 0, Math.PI * 2,
  );
  ctx.fill();
  ctx.restore();
  // Build-mode ghost: where the next plank would land.
  for (const [key, tile] of world.tiles.entries()) {
    const [cx, cy] = key.split(',').map(Number);
    const c = tileCenter(world, cx, cy);
    ctx.save();
    ctx.translate(c.x, c.y);
    // Plank body.
    const damaged = tile.hp < 40;
    ctx.fillStyle = damaged ? '#7a4a26' : WOOD;
    roundRect(ctx, -TILE / 2 + 2, -TILE / 2 + 2, TILE - 4, TILE - 4, 5);
    ctx.fill();
    ctx.strokeStyle = WOOD_DARK;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(95, 60, 30, 0.7)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-TILE / 2 + 8, -8);
    ctx.lineTo(TILE / 2 - 8, -8);
    ctx.moveTo(-TILE / 2 + 8, 8);
    ctx.lineTo(TILE / 2 - 8, 8);
    ctx.stroke();
    // Rope lashings at the corners.
    ctx.fillStyle = '#d8c08a';
    ctx.fillRect(-TILE / 2 + 4, -TILE / 2 + 4, 6, 6);
    ctx.fillRect(TILE / 2 - 10, -TILE / 2 + 4, 6, 6);
    ctx.fillRect(-TILE / 2 + 4, TILE / 2 - 10, 6, 6);
    ctx.fillRect(TILE / 2 - 10, TILE / 2 - 10, 6, 6);
    if (tile.kind === 'spikes') {
      ctx.fillStyle = '#e8dcc0';
      for (let i = -1; i <= 1; i += 1) {
        ctx.beginPath();
        ctx.moveTo(i * 16 - 7, 14);
        ctx.lineTo(i * 16, -16);
        ctx.lineTo(i * 16 + 7, 14);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#8a6a3a';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    } else if (tile.kind === 'still') {
      ctx.fillStyle = '#bfe8e0';
      ctx.beginPath();
      ctx.moveTo(-18, 16); ctx.lineTo(0, -18); ctx.lineTo(18, 16); ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#3a6a62';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#3f8ea8';
      ctx.fillRect(-12, 8, 24, 8);
    } else if (tile.kind === 'fire') {
      const flick = Math.sin(world.time * 11 + cx * 3 + cy) * 3;
      const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 46);
      glow.addColorStop(0, 'rgba(255, 170, 60, 0.55)');
      glow.addColorStop(1, 'rgba(255, 170, 60, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(-46, -46, 92, 92);
      ctx.fillStyle = '#3a3a3a';
      ctx.beginPath();
      ctx.arc(-10, 10, 5, 0, Math.PI * 2);
      ctx.arc(10, 12, 5, 0, Math.PI * 2);
      ctx.arc(0, 16, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ff7a1a';
      ctx.beginPath();
      ctx.moveTo(-10, 12);
      ctx.quadraticCurveTo(-12 + flick, -12, 0, -22 + flick);
      ctx.quadraticCurveTo(12 - flick, -12, 10, 12);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffd76a';
      ctx.beginPath();
      ctx.moveTo(-5, 12);
      ctx.quadraticCurveTo(-6, -4, 0, -10);
      ctx.quadraticCurveTo(6, -4, 5, 12);
      ctx.closePath();
      ctx.fill();
    } else if (tile.kind === 'sail') {
      ctx.fillStyle = '#5f3c1e';
      ctx.fillRect(-2, -28, 4, 56);
      ctx.fillStyle = PARCHMENT;
      ctx.beginPath();
      ctx.moveTo(2, -26);
      ctx.lineTo(30, 6);
      ctx.lineTo(2, 10);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#b09a6a';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#c94f4f';
      ctx.beginPath();
      ctx.moveTo(14, -12); ctx.lineTo(22, -8); ctx.lineTo(14, -4);
      ctx.closePath();
      ctx.fill();
    } else if (tile.kind === 'mast') {
      ctx.fillStyle = '#5f3c1e';
      ctx.fillRect(-3, -30, 6, 60);
      ctx.fillStyle = '#8a6a3a';
      ctx.fillRect(-12, -24, 24, 5);
      ctx.fillStyle = '#c94f4f';
      ctx.beginPath();
      ctx.moveTo(3, -30); ctx.lineTo(26, -24); ctx.lineTo(3, -18);
      ctx.closePath();
      ctx.fill();
      if (world.rescued) {
        ctx.fillStyle = '#ff7a1a';
        ctx.beginPath();
        ctx.moveTo(-8, -30);
        ctx.quadraticCurveTo(0, -48, 8, -30);
        ctx.closePath();
        ctx.fill();
      }
    }
    ctx.restore();
  }
}

function drawPlayer(ctx, world) {
  const p = world.player;
  const bob = p.moving ? Math.sin(p.walkPhase) * 2 : Math.sin(world.time * 2) * 0.8;
  ctx.save();
  ctx.translate(p.x, p.y + bob * 0.4);
  // Shadow.
  ctx.fillStyle = 'rgba(20, 20, 20, 0.35)';
  ctx.beginPath();
  ctx.ellipse(0, 12, 15, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  // Legs.
  const step = p.moving ? Math.sin(p.walkPhase) * 5 : 0;
  ctx.fillStyle = '#3a2c1c';
  ctx.beginPath();
  ctx.arc(-6, 8 + step * 0.4, 4, 0, Math.PI * 2);
  ctx.arc(6, 8 - step * 0.4, 4, 0, Math.PI * 2);
  ctx.fill();
  // Body: teal shirt.
  ctx.fillStyle = '#2e7f6f';
  ctx.beginPath();
  ctx.arc(0, 0, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1d4d43';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Arms.
  ctx.fillStyle = '#d9a066';
  ctx.beginPath();
  ctx.arc(-13, -2, 4, 0, Math.PI * 2);
  ctx.arc(13, -2, 4, 0, Math.PI * 2);
  ctx.fill();
  // Spear in hand when jabbing.
  if (p.spearCooldown > 0.6) {
    ctx.strokeStyle = '#8a6a3a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(13 * p.facing, -6);
    ctx.lineTo(34 * p.facing, -14);
    ctx.stroke();
    ctx.fillStyle = '#c8c8c8';
    ctx.beginPath();
    ctx.moveTo(34 * p.facing, -14);
    ctx.lineTo(40 * p.facing, -18);
    ctx.lineTo(40 * p.facing, -10);
    ctx.closePath();
    ctx.fill();
  }
  // Head + red bandana.
  ctx.fillStyle = '#d9a066';
  ctx.beginPath();
  ctx.arc(0, -13, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#c94f4f';
  ctx.beginPath();
  ctx.arc(0, -14, 9, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(-9, -16, 18, 4);
  ctx.restore();
  // Fishing line.
  if (p.fishing) {
    ctx.save();
    ctx.strokeStyle = 'rgba(240, 230, 200, 0.8)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - 8);
    ctx.lineTo(p.fishing.x, p.fishing.y);
    ctx.stroke();
    ctx.fillStyle = '#f2e6c8';
    ctx.beginPath();
    ctx.arc(p.fishing.x, p.fishing.y, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawHook(ctx, world) {
  const hook = world.player.hook;
  if (!hook) return;
  const p = world.player;
  const t = hook.phase === 'out' ? hook.t : 1 - hook.t * 0.4;
  const hx = p.x + (hook.tx - p.x) * t;
  const hy = p.y + (hook.ty - p.y) * t;
  ctx.save();
  ctx.strokeStyle = '#d8c08a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y - 6);
  ctx.lineTo(hx, hy);
  ctx.stroke();
  ctx.fillStyle = '#c8c8c8';
  ctx.beginPath();
  ctx.arc(hx, hy, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawWeather(ctx, world) {
  if (world.storm) {
    ctx.save();
    ctx.strokeStyle = 'rgba(200, 220, 235, 0.5)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 90; i += 1) {
      const rx = ((i * 151.3 + world.time * 260) % (VIEW.width + 60)) - 30;
      const ry = ((i * 83.7 + world.time * 520) % (VIEW.height - SKY_H)) + SKY_H;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 6, ry + 16);
      ctx.stroke();
    }
    ctx.restore();
  }
  if (world.lightning > 0) {
    ctx.save();
    ctx.fillStyle = `rgba(255, 255, 240, ${world.lightning * 0.5})`;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.restore();
  }
}

function drawLight(ctx, world) {
  const light = lightLevel(world);
  const nightAlpha = Math.max(0, (0.92 - light) / 0.62) * 0.5;
  if (nightAlpha > 0.01) {
    ctx.save();
    ctx.fillStyle = `rgba(6, 13, 36, ${nightAlpha})`;
    ctx.fillRect(0, SKY_H, VIEW.width, VIEW.height - SKY_H);
    ctx.restore();
  }
}

function drawHUD(ctx, world) {
  const s = world.stats;
  // Stats panel.
  panel(ctx, 12, 76, 296, 96, 0.88);
  bar(ctx, 24, 88, 272, 20, s.health / 100, '#c94f4f', '♥ Health', Math.ceil(s.health));
  bar(ctx, 24, 114, 272, 20, s.hunger / 100, '#e8a33d', '🍖 Hunger', Math.ceil(s.hunger));
  bar(ctx, 24, 140, 272, 20, s.thirst / 100, '#3fa8c9', '💧 Thirst', Math.ceil(s.thirst));
  // Day dial.
  panel(ctx, 490, 76, 300, 60, 0.88);
  ctx.save();
  ctx.fillStyle = PARCHMENT;
  ctx.font = 'bold 20px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`DAY ${world.day}`, 640, 96);
  ctx.font = '14px Georgia, serif';
  const phase = world.storm ? '⛈ Storm' : isNight(world) ? '☾ Night — the shark hunts' : isDusk(world) ? '🌇 Dusk — light the fire' : '☀ Day — gather while it lasts';
  ctx.fillText(phase, 640, 120);
  ctx.restore();
  // Objective panel.
  panel(ctx, 972, 76, 296, 60, 0.88);
  ctx.save();
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 13px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  wrapText(ctx, world.objective, 984, 86, 272, 17);
  ctx.restore();
  // Threat banner.
  const threat = sharkThreatText(world);
  if (threat) {
    ctx.save();
    ctx.fillStyle = '#c94f4f';
    ctx.font = 'bold 22px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.globalAlpha = 0.75 + 0.25 * Math.sin(world.time * 6);
    ctx.fillText(`⚠ ${threat} ⚠`, VIEW.width / 2, 262);
    ctx.restore();
  }
  // Toasts.
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = 'bold 15px Georgia, serif';
  world.toasts.forEach((t, i) => {
    const alpha = t.t > t.life - 0.6 ? (t.life - t.t) / 0.6 : 1;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = t.kind === 'danger' ? '#ff9d8a' : t.kind === 'good' ? '#a8e6a1' : PARCHMENT;
    ctx.fillText(t.text, VIEW.width / 2, 160 + i * 22);
  });
  ctx.restore();
  // Hotbar.
  const slotW = 58;
  const barW = INVENTORY_SLOTS.length * slotW + 10;
  const barX = (VIEW.width - barW) / 2;
  const barY = VIEW.height - 66;
  panel(ctx, barX, barY, barW, 56, 0.9);
  INVENTORY_SLOTS.forEach((item, i) => {
    const x = barX + 5 + i * slotW;
    ctx.save();
    ctx.fillStyle = 'rgba(242, 230, 200, 0.12)';
    ctx.fillRect(x, barY + 5, 52, 46);
    ctx.strokeStyle = '#8a6a3a';
    ctx.lineWidth = 1;
    ctx.strokeRect(x, barY + 5, 52, 46);
    ctx.fillStyle = PARCHMENT;
    ctx.font = '11px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(ITEM_LABELS[item], x + 26, barY + 18);
    ctx.font = 'bold 18px Georgia, serif';
    ctx.fillText(String(world.inv[item] || 0), x + 26, barY + 40);
    ctx.restore();
  });
  // Hints.
  ctx.save();
  ctx.fillStyle = 'rgba(242, 230, 200, 0.85)';
  ctx.font = '13px Georgia, serif';
  ctx.textAlign = 'right';
  ctx.fillText('WASD move · Click hook / fish · E collect · Space spear · B build · Q eat fish · R drink', VIEW.width - 14, VIEW.height - 12);
  ctx.textAlign = 'left';
  ctx.fillText('M mute', 14, VIEW.height - 12);
  ctx.restore();
  // Build menu.
  if (world.buildOpen) drawBuildMenu(ctx, world);
  // Build-mode hint.
  if (world.buildMode) {
    ctx.save();
    ctx.fillStyle = '#ffd76a';
    ctx.font = 'bold 16px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(`Placing: ${RECIPES[world.buildMode].name} — click a tile (right-click cancels)`, VIEW.width / 2, 250);
    ctx.restore();
  }
}

function drawBuildMenu(ctx, world) {
  const x = 972; const y = 150; const w = 296;
  const keys = Object.keys(RECIPES);
  const h = 34 + keys.length * 46;
  panel(ctx, x, y, w, h, 0.94);
  ctx.save();
  ctx.fillStyle = PARCHMENT;
  ctx.font = 'bold 15px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText('Build — spend to survive', x + 12, y + 22);
  keys.forEach((key, i) => {
    const r = RECIPES[key];
    const ry = y + 38 + i * 46;
    const afford = Object.entries(r.cost).every(([item, n]) => (world.inv[item] || 0) >= n);
    ctx.fillStyle = afford ? PARCHMENT : '#8a7a5a';
    ctx.font = 'bold 14px Georgia, serif';
    ctx.fillText(`[${r.key}] ${r.name}`, x + 12, ry);
    ctx.font = '12px Georgia, serif';
    const cost = Object.entries(r.cost).map(([item, n]) => `${n} ${item}`).join(' + ');
    ctx.fillText(cost, x + 12, ry + 16);
    ctx.fillText(afford ? '✓' : '✗', x + w - 26, ry + 6);
  });
  ctx.font = '12px Georgia, serif';
  ctx.fillStyle = '#c8b88a';
  ctx.fillText('Press 1–7 or click a recipe.', x + 12, y + h - 10);
  ctx.restore();
}

function wrapText(ctx, text, x, y, maxW, lineH) {
  const words = text.split(' ');
  let line = '';
  let yy = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, x, yy);
      line = word;
      yy += lineH;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, x, yy);
}

function drawTitle(ctx, world) {
  ctx.save();
  ctx.fillStyle = 'rgba(6, 20, 28, 0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = PARCHMENT;
  ctx.font = 'bold 64px Georgia, serif';
  ctx.fillText('SALTBOUND', VIEW.width / 2, 250);
  ctx.font = 'italic 26px Georgia, serif';
  ctx.fillStyle = '#ffd76a';
  ctx.fillText('Seven Days Adrift', VIEW.width / 2, 292);
  ctx.font = '16px Georgia, serif';
  ctx.fillStyle = PARCHMENT;
  ctx.fillText('You woke on a raft in the open Pacific with two planks, a hook and a rumour of ships.', VIEW.width / 2, 340);
  ctx.fillText('Gather driftwood. Build a still, a fire, a sail and a mast. Keep the shark off the raft.', VIEW.width / 2, 366);
  ctx.fillText('When a ship passes at dusk, light the signal fire — and go home.', VIEW.width / 2, 392);
  ctx.font = 'bold 20px Georgia, serif';
  ctx.globalAlpha = 0.7 + 0.3 * Math.sin(world.time * 3);
  ctx.fillText('— Press ENTER or click to set sail —', VIEW.width / 2, 452);
  ctx.globalAlpha = 1;
  ctx.font = '14px Georgia, serif';
  ctx.fillText('WASD move · Click hook & fish · E collect · Space spear · B build · Q eat · R drink', VIEW.width / 2, 500);
  ctx.restore();
}

function drawEndScreen(ctx, world) {
  ctx.save();
  ctx.fillStyle = world.won ? 'rgba(10, 40, 30, 0.72)' : 'rgba(10, 16, 28, 0.78)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = PARCHMENT;
  ctx.font = 'bold 52px Georgia, serif';
  ctx.fillText(world.won ? 'RESCUED' : 'LOST AT SEA', VIEW.width / 2, 280);
  ctx.font = 'italic 22px Georgia, serif';
  ctx.fillStyle = '#ffd76a';
  ctx.fillText(world.overReason, VIEW.width / 2, 326);
  ctx.font = '16px Georgia, serif';
  ctx.fillStyle = PARCHMENT;
  ctx.fillText(`Days survived: ${world.day}  ·  Gathered: ${world.score.gathered}  ·  Built: ${world.score.crafted}  ·  Shark bites: ${world.score.bites}`, VIEW.width / 2, 372);
  ctx.font = 'bold 19px Georgia, serif';
  ctx.globalAlpha = 0.7 + 0.3 * Math.sin(world.time * 3);
  ctx.fillText('— Press ENTER to drift again —', VIEW.width / 2, 430);
  ctx.restore();
}
