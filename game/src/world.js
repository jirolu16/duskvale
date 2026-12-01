// The vale itself: a tile grid of grass and pond water, with the trees,
// berry bushes and rocks a survivor gathers from scattered over it. A world
// is grown from a seed, so the same seed always grows the same vale.

import { NODE_COUNTS, NODE_DEFS, TILE, WORLD_H, WORLD_W } from './config.js';
import { mulberry32, pick, randInt, randRange } from './random.js';

export const TILE_GRASS = 0; // three grass shades share values 0..2
export const TILE_WATER = 3;

function growTiles(rng) {
  const tiles = new Uint8Array(WORLD_W * WORLD_H);
  for (let i = 0; i < tiles.length; i++) {
    const r = rng();
    tiles[i] = r < 0.55 ? 0 : r < 0.85 ? 1 : 2;
  }
  // One pond, an ellipse of water pushed into a corner quadrant so it
  // always sits well away from the spawn clearing at the vale's centre.
  const corners = [
    [11, 9],
    [52, 9],
    [11, 34],
    [52, 34],
  ];
  const [cx, cy] = pick(rng, corners);
  const pondCx = cx + randInt(rng, -2, 2);
  const pondCy = cy + randInt(rng, -2, 2);
  const rx = randRange(rng, 4.6, 6.4);
  const ry = randRange(rng, 3.6, 4.8);
  for (let ty = 0; ty < WORLD_H; ty++) {
    for (let tx = 0; tx < WORLD_W; tx++) {
      const dx = (tx - pondCx) / rx;
      const dy = (ty - pondCy) / ry;
      if (dx * dx + dy * dy <= 1) tiles[ty * WORLD_W + tx] = TILE_WATER;
    }
  }
  return tiles;
}

function scatterNodes(rng, tiles, spawn) {
  const nodes = [];
  let nextId = 1;
  for (const kind of Object.keys(NODE_COUNTS)) {
    const def = NODE_DEFS[kind];
    let placed = 0;
    let attempts = 0;
    while (placed < NODE_COUNTS[kind] && attempts < 4000) {
      attempts++;
      const x = randRange(rng, TILE, WORLD_W * TILE - TILE);
      const y = randRange(rng, TILE, WORLD_H * TILE - TILE);
      if (tiles[Math.floor(y / TILE) * WORLD_W + Math.floor(x / TILE)] === TILE_WATER) continue;
      if (Math.hypot(x - spawn.x, y - spawn.y) < 110) continue; // keep the clearing bare
      if (nodes.some((n) => Math.hypot(n.x - x, n.y - y) < 30)) continue;
      nodes.push({
        id: nextId++,
        kind,
        x,
        y,
        hp: def.hp,
        maxHp: def.hp,
        state: 'full', // tree -> stump, bush -> bare, rock -> rubble once spent
        regrowT: 0,
        seed: rng(),
      });
      placed++;
    }
  }
  return nodes;
}

/** Grow a fresh vale from a numeric seed. */
export function createWorld(seed) {
  const rng = mulberry32(seed);
  const tiles = growTiles(rng);
  const spawn = { x: (WORLD_W * TILE) / 2, y: (WORLD_H * TILE) / 2 };
  const nodes = scatterNodes(rng, tiles, spawn);
  return { seed, tiles, nodes, spawn };
}

// Tile and node queries the rest of the game builds on.

/** The tile value at tile coordinates, or water outside the vale. */
export function tileAt(world, tx, ty) {
  if (tx < 0 || ty < 0 || tx >= WORLD_W || ty >= WORLD_H) return TILE_WATER;
  return world.tiles[ty * WORLD_W + tx];
}

/** True when the pixel point sits on pond water. */
export function isWaterPx(world, x, y) {
  return tileAt(world, Math.floor(x / TILE), Math.floor(y / TILE)) === TILE_WATER;
}

/** The nearest gatherable node whose centre is within `radius` px, or null. */
export function nodeNear(world, x, y, radius) {
  let best = null;
  let bestDist = radius;
  for (const node of world.nodes) {
    if (node.state !== 'full') continue;
    const d = Math.hypot(node.x - x, node.y - y);
    if (d < bestDist) {
      bestDist = d;
      best = node;
    }
  }
  return best;
}

/**
 * Land one axe hit of `power` on a node. Every hit shakes one item loose;
 * when the node's hp runs out it is spent (a stump, a bare bush that will
 * regrow, or rubble). Returns the item gathered, or null for a spent node.
 */
export function damageNode(world, node, power) {
  if (node.state !== 'full') return null;
  const def = NODE_DEFS[node.kind];
  node.hp -= power;
  if (node.hp <= 0) {
    if (node.kind === 'tree') node.state = 'stump';
    else if (node.kind === 'rock') node.state = 'rubble';
    else {
      node.state = 'bare';
      node.regrowT = def.regrowSeconds ?? 50;
    }
  }
  return def.item;
}

/** Bushes quietly grow their berries back. */
export function updateWorld(world, dt) {
  for (const node of world.nodes) {
    if (node.state === 'bare') {
      node.regrowT -= dt;
      if (node.regrowT <= 0) {
        node.state = 'full';
        node.hp = node.maxHp;
      }
    }
  }
}
