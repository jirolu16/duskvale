// The wolves: what comes out of the dark at Duskvale. They hunt the
// survivor, keep out of firelight, worry at walls that block them, and
// leave meat behind when they fall.

import {
  ALPHA_WOLF,
  BUILD_DEFS,
  PLAYER_RADIUS,
  TILE,
  WORLD_H,
  WORLD_W,
  WOLF,
} from './config.js';
import { inLight, lightSources, solidAt } from './crafting.js';
import { isWaterPx } from './world.js';

let nextWolfId = 1;

/**
 * A new wolf at the edge of sight: on a ring around the player, on dry
 * land, inside the vale. From night 3 the pack may be led by an alpha:
 * bigger, darker, faster and much harder to kill.
 */
export function createWolf(state, alpha) {
  const p = state.player;
  let x = p.x + 620;
  let y = p.y;
  for (let i = 0; i < 10; i++) {
    const angle = Math.random() * Math.PI * 2;
    const dist = 560 + Math.random() * 140;
    const cx = Math.max(28, Math.min(WORLD_W * TILE - 28, p.x + Math.cos(angle) * dist));
    const cy = Math.max(28, Math.min(WORLD_H * TILE - 28, p.y + Math.sin(angle) * dist));
    x = cx;
    y = cy;
    if (!isWaterPx(state.world, cx, cy)) break;
  }
  const base = alpha ? ALPHA_WOLF : WOLF;
  return {
    id: nextWolfId++,
    x,
    y,
    alpha,
    hp: base.hp,
    maxHp: base.hp,
    speed: base.speed,
    radius: base.radius,
    biteCd: 0,
    trapCd: 0,
    flash: 0,
    dead: false,
    gone: false,
    seed: Math.random() * Math.PI * 2,
  };
}

/**
 * Hurt a wolf. A kill drops meat where the wolf fell. Returns
 * { killed, alpha } so the game loop can count the kill.
 */
export function damageWolf(state, wolf, damage) {
  if (wolf.dead) return { killed: false, alpha: wolf.alpha };
  wolf.hp -= damage;
  wolf.flash = 0.12;
  if (wolf.hp <= 0) {
    wolf.dead = true;
    state.drops.push({ x: wolf.x, y: wolf.y, kind: 'meat', seed: Math.random() * Math.PI * 2 });
    return { killed: true, alpha: wolf.alpha };
  }
  return { killed: false, alpha: wolf.alpha };
}

// How a wolf moves: toward the player, around the light, through whatever
// building stands in the way if it must.

function slideAlongWater(state, wolf, nx, ny) {
  // Try the full step, then each axis alone, so a wolf runs along a bank
  // instead of stopping dead at the water's edge.
  if (!isWaterPx(state.world, nx, ny)) return [nx, ny];
  if (!isWaterPx(state.world, nx, wolf.y)) return [nx, wolf.y];
  if (!isWaterPx(state.world, wolf.x, ny)) return [wolf.x, ny];
  return [wolf.x, wolf.y];
}

function huntStep(state, wolf, dt, lights) {
  const p = state.player;
  const dx = p.x - wolf.x;
  const dy = p.y - wolf.y;
  const dist = Math.hypot(dx, dy) || 1;
  const dirX = dx / dist;
  const dirY = dy / dist;
  let nx = wolf.x + dirX * wolf.speed * dt;
  let ny = wolf.y + dirY * wolf.speed * dt;

  // Firelight is a wall to a wolf: slide around its edge, or run out of it
  // when a new fire was lit on top of the wolf.
  for (const s of lights) {
    const ahead = Math.hypot(nx - s.x, ny - s.y);
    if (ahead >= s.r * 0.94) continue;
    const cur = Math.hypot(wolf.x - s.x, wolf.y - s.y) || 1;
    if (cur < s.r * 0.8) {
      nx = wolf.x + ((wolf.x - s.x) / cur) * wolf.speed * dt;
      ny = wolf.y + ((wolf.y - s.y) / cur) * wolf.speed * dt;
    } else {
      const rx = (wolf.x - s.x) / cur;
      const ry = (wolf.y - s.y) / cur;
      let tx = -ry;
      let ty = rx;
      if (tx * dirX + ty * dirY < 0) {
        tx = -tx;
        ty = -ty;
      }
      nx = wolf.x + tx * wolf.speed * dt;
      ny = wolf.y + ty * wolf.speed * dt;
    }
    break;
  }

  const blocker = solidAt(state, nx, ny, wolf.radius);
  if (blocker) {
    // A wall or a campfire in the way gets bitten instead of walked through.
    if (wolf.biteCd <= 0) {
      wolf.biteCd = WOLF.biteCooldown;
      blocker.hp -= WOLF.buildingDamage;
      if (blocker.hp <= 0) blocker.ruined = true;
      return { type: 'buildingHit', building: blocker };
    }
    return null;
  }
  [nx, ny] = slideAlongWater(state, wolf, nx, ny);
  wolf.x = nx;
  wolf.y = ny;
  return null;
}

/**
 * Advance every wolf one step and report what happened, as a list of
 * events: { type: 'bite' }, { type: 'buildingHit', building } and
 * { type: 'trap', wolf, killed, alpha }. When `fleeing` is set (daylight)
 * the pack runs from the player and slips away.
 */
export function updateWolves(state, dt, fleeing) {
  const events = [];
  const p = state.player;
  const lights = lightSources(state);
  for (const wolf of state.wolves) {
    if (wolf.dead) continue;
    wolf.flash = Math.max(0, wolf.flash - dt);
    wolf.biteCd = Math.max(0, wolf.biteCd - dt);
    wolf.trapCd = Math.max(0, wolf.trapCd - dt);

    if (fleeing) {
      const dx = wolf.x - p.x;
      const dy = wolf.y - p.y;
      const dist = Math.hypot(dx, dy) || 1;
      const [nx, ny] = slideAlongWater(
        state,
        wolf,
        wolf.x + (dx / dist) * wolf.speed * 1.05 * dt,
        wolf.y + (dy / dist) * wolf.speed * 1.05 * dt,
      );
      wolf.x = nx;
      wolf.y = ny;
      if (dist > 720) wolf.gone = true;
      continue;
    }

    const hit = huntStep(state, wolf, dt, lights);
    if (hit) events.push(hit);

    // Teeth, when close enough and the player is not standing in the light.
    const distP = Math.hypot(p.x - wolf.x, p.y - wolf.y);
    if (
      distP <= wolf.radius + PLAYER_RADIUS + 4 &&
      wolf.biteCd <= 0 &&
      !inLight(state, p.x, p.y)
    ) {
      wolf.biteCd = WOLF.biteCooldown;
      p.hp -= WOLF.bite;
      events.push({ type: 'bite', wolf });
    }

    // Spike traps bite back, once per charge.
    for (const b of state.buildings) {
      if (b.kind !== 'trap' || b.charges <= 0 || wolf.trapCd > 0) continue;
      if (Math.hypot(wolf.x - b.x, wolf.y - b.y) < 20) {
        wolf.trapCd = 0.9;
        b.charges--;
        const res = damageWolf(state, wolf, BUILD_DEFS.trap.damage);
        events.push({ type: 'trap', wolf, killed: res.killed, alpha: wolf.alpha });
        if (wolf.dead) break;
      }
    }
  }
  return events;
}
