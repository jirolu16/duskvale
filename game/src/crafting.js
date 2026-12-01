// Building and crafting: what things cost, where they may stand, and the
// moment wood and stone become a campfire, a wall, a torch or a trap.

import { BUILD_DEFS, BUILD_RANGE, STONE_AXE_COST, TILE, WORLD_H, WORLD_W } from './config.js';
import { isWaterPx } from './world.js';

let nextBuildingId = 1;

/** True when the inventory can pay a cost like { wood: 2, stone: 1 }. */
export function canAfford(inventory, cost) {
  return Object.entries(cost).every(([item, n]) => (inventory[item] ?? 0) >= n);
}

function payCost(inventory, cost) {
  for (const [item, n] of Object.entries(cost)) inventory[item] -= n;
}

/** The building standing on a tile, if any. */
export function buildingAtTile(state, tx, ty) {
  return state.buildings.find((b) => b.tx === tx && b.ty === ty) ?? null;
}

/**
 * Why a building of `kind` may not stand on tile (tx, ty), or null when the
 * spot is good: inside the vale, on dry land, clear of nodes, buildings and
 * the player's own feet, and within reach.
 */
export function placementProblem(state, kind, tx, ty) {
  if (tx < 0 || ty < 0 || tx >= WORLD_W || ty >= WORLD_H) return 'out of reach';
  const cx = tx * TILE + TILE / 2;
  const cy = ty * TILE + TILE / 2;
  if (Math.hypot(cx - state.player.x, cy - state.player.y) > BUILD_RANGE) return 'too far';
  if (isWaterPx(state.world, cx, cy)) return 'in the pond';
  if (buildingAtTile(state, tx, ty)) return 'occupied';
  for (const node of state.world.nodes) {
    if (Math.floor(node.x / TILE) === tx && Math.floor(node.y / TILE) === ty) return 'occupied';
  }
  if (Math.hypot(cx - state.player.x, cy - state.player.y) < 26) return 'too close';
  return null;
}

/**
 * Pay for and raise a building of `kind` on tile (tx, ty). Returns the new
 * building, or null when the spot or the purse refuses.
 */
export function placeBuilding(state, kind, tx, ty) {
  const def = BUILD_DEFS[kind];
  if (!def) return null;
  if (!canAfford(state.inventory, def.cost)) return null;
  if (placementProblem(state, kind, tx, ty)) return null;
  payCost(state.inventory, def.cost);
  const building = {
    id: nextBuildingId++,
    kind,
    tx,
    ty,
    x: tx * TILE + TILE / 2,
    y: ty * TILE + TILE / 2,
    hp: def.hp,
    maxHp: def.hp,
    charges: def.charges ?? 0,
    flicker: Math.random() * Math.PI * 2,
  };
  state.buildings.push(building);
  state.stats.placed++;
  return building;
}

// The stone axe and the questions movement and wolves ask about buildings.

/**
 * Craft the stone axe once, for wood and stone. Returns 'crafted', 'already'
 * (the player already holds it) or null when the pack cannot pay.
 */
export function craftStoneAxe(state) {
  if (state.player.axe === 'stone') return 'already';
  if (!canAfford(state.inventory, STONE_AXE_COST)) return null;
  payCost(state.inventory, STONE_AXE_COST);
  state.player.axe = 'stone';
  return 'crafted';
}

/**
 * True when a circle at (x, y) with radius `r` would touch a solid building
 * (a campfire or a wall). Torches and traps never block a path.
 */
export function solidAt(state, x, y, r) {
  for (const b of state.buildings) {
    if (!BUILD_DEFS[b.kind].solid) continue;
    const nearestX = Math.max(b.tx * TILE, Math.min(x, b.tx * TILE + TILE));
    const nearestY = Math.max(b.ty * TILE, Math.min(y, b.ty * TILE + TILE));
    if (Math.hypot(x - nearestX, y - nearestY) < r) return b;
  }
  return null;
}

/**
 * Every light the night must respect: standing campfires and torches, each
 * as { x, y, r, kind }. Wolves keep out of these circles, and the renderer
 * cuts them out of the dark.
 */
export function lightSources(state) {
  const out = [];
  for (const b of state.buildings) {
    const r = BUILD_DEFS[b.kind].light;
    if (r > 0) out.push({ x: b.x, y: b.y, r, kind: b.kind });
  }
  return out;
}

/** True when the point stands inside any light source's glow. */
export function inLight(state, x, y) {
  return lightSources(state).some((s) => Math.hypot(x - s.x, y - s.y) < s.r);
}
