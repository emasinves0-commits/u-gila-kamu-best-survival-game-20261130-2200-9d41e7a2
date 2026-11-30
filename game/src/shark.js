// SALTBOUND — the shark. One file, one job: the grey shape under the water.
// It patrols, stalks, bites raft tiles, and learns to fear spikes and spears.
import { SHARK, TILE, VIEW } from './config.js';
import { tileCenter, toast, logMessage, endGame, tileExists } from './world.js';
import { damageShark } from './player.js';

function raftEdgeTiles(world) {
  const edges = [];
  for (const key of world.tiles.keys()) {
    const [cx, cy] = key.split(',').map(Number);
    const neighbours = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    const exposed = neighbours.some(([dx, dy]) => !tileExists(world, cx + dx, cy + dy));
    if (exposed) edges.push({ cx, cy });
  }
  return edges;
}

export function stepShark(world, dt, sounds) {
  const shark = world.shark;
  if (world.over) return;
  if (shark.flash > 0) shark.flash -= dt;
  if (shark.biteTimer > 0) shark.biteTimer -= dt;
  const night = world.dayT >= 0.68;
  const speedBonus = night ? SHARK.nightSpeedBonus : 0;
  const stormBonus = world.storm ? 18 : 0;
  const cx = world.raftX;
  const cy = world.raftY;
  const distToRaft = Math.hypot(shark.x - cx, shark.y - cy);

  if (shark.mode === 'retreat') {
    shark.angle = Math.atan2(shark.y - cy, shark.x - cx);
    shark.x += Math.cos(shark.angle) * (SHARK.patrolSpeed + 60) * dt;
    shark.y += Math.sin(shark.angle) * (SHARK.patrolSpeed + 60) * dt;
    if (distToRaft > 460) {
      shark.mode = 'patrol';
      shark.hp = Math.min(SHARK.hp, shark.hp + 20);
    }
    return;
  }

  if (shark.mode === 'patrol') {
    shark.angle += dt * 0.45;
    const r = SHARK.patrolRadius + Math.sin(world.time * 0.4) * 40;
    const tx = cx + Math.cos(shark.angle) * r;
    const ty = cy + Math.sin(shark.angle) * r * 0.7;
    shark.x += (tx - shark.x) * dt * 0.8;
    shark.y += (ty - shark.y) * dt * 0.8;
    // Hunger grows with the night and the storm: the shark closes in.
    const aggression = (night ? 0.3 : 0.05) + (world.storm ? 0.15 : 0) + (world.day - 1) * 0.02;
    if (world.rand() < dt * aggression) {
      shark.mode = 'stalk';
      const edges = raftEdgeTiles(world);
      if (edges.length > 0) {
        shark.targetTile = edges[Math.floor(world.rand() * edges.length)];
      }
    }
    return;
  }

  if (shark.mode === 'stalk') {
    const target = shark.targetTile;
    if (!target || !tileExists(world, target.cx, target.cy)) {
      shark.mode = 'patrol';
      shark.targetTile = null;
      return;
    }
    const c = tileCenter(world, target.cx, target.cy);
    const d = Math.hypot(c.x - shark.x, c.y - shark.y);
    const speed = SHARK.stalkSpeed + speedBonus + stormBonus;
    shark.x += ((c.x - shark.x) / d) * speed * dt;
    shark.y += ((c.y - shark.y) / d) * speed * dt;
    // The bite cooldown from the last bite still runs while stalking: the
    // shark circles back before it can tear again.
    if (d < TILE * 0.9 && shark.biteTimer <= 0) {
      shark.mode = 'bite';
      shark.biteTimer = 0.4;
    }
    return;
  }

  if (shark.mode === 'bite') {
    const target = shark.targetTile;
    if (!target || !tileExists(world, target.cx, target.cy)) {
      shark.mode = 'patrol';
      shark.targetTile = null;
      return;
    }
    if (shark.biteTimer <= 0) {
      shark.biteTimer = SHARK.biteCooldown;
      const tile = world.tiles.get(`${target.cx},${target.cy}`);
      if (tile.kind === 'spikes') {
        damageShark(world, SHARK.spikeDamage, 'The shark bites spikes — and thinks better of it!');
        logMessage(world, 'Spikes drew blood. The shark backs off.');
      } else {
        tile.hp -= SHARK.biteDamageTile;
        world.score.bites += 1;
        sounds.bite();
        toast(world, 'The shark tears at the raft!', 'danger');
        logMessage(world, `Shark bite on the ${tile.kind || 'plank'} — the raft shudders.`);
        if (tile.hp <= 0) {
          world.tiles.delete(`${target.cx},${target.cy}`);
          toast(world, 'A plank is gone — the sea takes its cut.', 'danger');
          // One plank is a meal: the shark circles off, sated for a while.
          shark.mode = 'patrol';
          shark.targetTile = null;
          shark.biteTimer = 8;
          if (world.player) {
            const px = world.player.x;
            const py = world.player.y;
            const c = tileCenter(world, target.cx, target.cy);
            if (Math.hypot(px - c.x, py - c.y) < TILE) {
              world.stats.health -= SHARK.sharkBiteDamage;
              toast(world, 'You were standing on that plank!', 'danger');
              sounds.hurt();
            }
          }
        }
      }
      // A plain bite leaves the shark stalking; a spike bite or a destroyed
      // plank already set its mode above, and must not be overwritten.
      if (shark.mode === 'bite') shark.mode = 'stalk';
    }
  }
}

export function sharkThreatText(world) {
  const shark = world.shark;
  if (shark.mode === 'bite' || shark.mode === 'stalk') return 'SHARK ATTACK';
  if (world.dayT >= 0.68) return 'Something circles in the dark…';
  return '';
}
