// The screenshot scenes behind ?shot=camp|gather|build|night&seed=n. Each
// scene is arranged through the game's own rules: buildings go through
// placeBuilding, the wolf is a real wolf, the pack is filled by hand, and
// the clock is set to the hour the scene wants.

import { DAY_SECONDS, TILE } from './config.js';
import { placeBuilding, placementProblem } from './crafting.js';
import { isWaterPx } from './world.js';
import { createWolf } from './wolves.js';

function setPhase(state, phase) {
  state.dayTime = phase * DAY_SECONDS;
}

function spawnTile(state) {
  return {
    tx: Math.floor(state.world.spawn.x / TILE),
    ty: Math.floor(state.world.spawn.y / TILE),
  };
}

/** Place the first of the candidate tiles that the rules allow. */
function placeFirst(state, kind, candidates) {
  for (const [tx, ty] of candidates) {
    const b = placeBuilding(state, kind, tx, ty);
    if (b) return b;
  }
  return null;
}

/** Morning: a campfire with a little wall fence, and a pack with a bit of everything. */
function stageCamp(state) {
  setPhase(state, 0.14);
  const { tx, ty } = spawnTile(state);
  state.inventory = { wood: 40, stone: 30, berry: 0, meat: 0 };
  placeFirst(state, 'campfire', [[tx + 1, ty], [tx, ty + 1], [tx - 1, ty]]);
  placeFirst(state, 'wall', [[tx, ty - 2], [tx, ty + 2]]);
  placeFirst(state, 'wall', [[tx + 1, ty - 2], [tx + 1, ty + 2]]);
  placeFirst(state, 'wall', [[tx + 2, ty - 2], [tx + 2, ty + 2]]);
  state.inventory = { wood: 6, stone: 4, berry: 3, meat: 1 };
  state.aim = { x: state.player.x + 60, y: state.player.y };
}

/** Midday: caught mid-swing beside a fruited bush, a berry just shaken loose. */
function stageGather(state) {
  setPhase(state, 0.3);
  let bush = null;
  let best = Infinity;
  for (const node of state.world.nodes) {
    if (node.kind !== 'bush' || node.state !== 'full') continue;
    const d = Math.hypot(node.x - state.player.x, node.y - state.player.y);
    if (d < best) {
      best = d;
      bush = node;
    }
  }
  if (bush) {
    const offsets = [[-36, 10], [36, 10], [10, 36], [10, -36], [-30, -22]];
    for (const [ox, oy] of offsets) {
      const x = bush.x + ox;
      const y = bush.y + oy;
      if (!isWaterPx(state.world, x, y)) {
        state.player.x = x;
        state.player.y = y;
        break;
      }
    }
    state.player.swingT = 0.11;
    state.player.swingCd = 0.3;
    state.aim = { x: bush.x, y: bush.y };
    state.floaters.push({
      x: bush.x,
      y: bush.y - 20,
      text: '+1 berry',
      color: '#ffd75e',
      t: 0.2,
      life: 1.6,
    });
  }
  state.inventory = { wood: 7, stone: 2, berry: 4, meat: 0 };
}

/** Afternoon: a wall row going up, the ghost already on the next tile. */
function stageBuild(state) {
  setPhase(state, 0.44);
  const { tx, ty } = spawnTile(state);
  state.inventory = { wood: 40, stone: 30, berry: 0, meat: 0 };
  const row = [
    [tx, ty - 2],
    [tx + 1, ty - 2],
    [tx + 2, ty - 2],
  ];
  let lastTx = tx - 1;
  for (const [wx, wy] of row) {
    if (placeBuilding(state, 'wall', wx, wy)) lastTx = wx;
  }
  placeFirst(state, 'campfire', [[tx + 1, ty], [tx, ty + 1]]);
  state.buildMode = 'wall';
  // The ghost waits on the next free tile of the row.
  for (const gx of [lastTx + 1, lastTx + 2, tx + 3, tx + 4]) {
    if (placementProblem(state, 'wall', gx, ty - 2) === null) {
      state.aimTile = { tx: gx, ty: ty - 2 };
      state.aim = { x: gx * TILE + TILE / 2, y: (ty - 2) * TILE + TILE / 2 };
      break;
    }
  }
  state.inventory = { wood: 5, stone: 3, berry: 2, meat: 1 };
}

/** Night of day 2: the survivor in the firelight, a wolf at its edge. */
function stageNight(state) {
  setPhase(state, 0.7);
  state.day = 2;
  const { tx, ty } = spawnTile(state);
  state.inventory = { wood: 40, stone: 30, berry: 0, meat: 0 };
  const fire = placeFirst(state, 'campfire', [[tx + 1, ty], [tx, ty + 1], [tx - 1, ty]]);
  if (fire) {
    state.player.x = fire.x - 42;
    state.player.y = fire.y + 16;
    const wolf = createWolf(state, false);
    const angles = [0.35, 1.15, 2.2, -0.75, -1.8, 2.9];
    for (const a of angles) {
      const wx = fire.x + Math.cos(a) * 140;
      const wy = fire.y + Math.sin(a) * 140;
      if (!isWaterPx(state.world, wx, wy)) {
        wolf.x = wx;
        wolf.y = wy;
        break;
      }
    }
    state.wolves.push(wolf);
    state.aim = { x: wolf.x, y: wolf.y };
  }
  state.player.hp = 62;
  state.player.hunger = 48;
  state.inventory = { wood: 3, stone: 2, berry: 1, meat: 2 };
}

const SCENES = {
  camp: stageCamp,
  gather: stageGather,
  build: stageBuild,
  night: stageNight,
};

/** Arrange `state` as the named scene; unknown names leave the vale as-is. */
export function stageShot(state, name) {
  const scene = SCENES[name];
  if (!scene) return;
  state.mode = 'playing';
  scene(state);
  state.aimAngle = Math.atan2(
    state.aim.y - state.player.y,
    state.aim.x - state.player.x,
  );
  if (!state.aimTile) {
    state.aimTile = {
      tx: Math.floor(state.aim.x / TILE),
      ty: Math.floor(state.aim.y / TILE),
    };
  }
}
