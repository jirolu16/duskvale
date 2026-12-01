// Duskvale's game loop: it owns the state, reads the input, advances the
// clock, the survivor, the wolves and the vale, and hands each frame to
// the renderer. Everything else lives in the module that owns it.

import {
  AXES,
  BUILD_ORDER,
  DAY_SECONDS,
  FEATS,
  START_PHASE,
  SWING_COOLDOWN,
  SWING_RANGE,
  TILE,
  WORLD_H,
  WORLD_W,
  WOLF,
} from './config.js';
import { craftStoneAxe, placeBuilding, placementProblem, solidAt } from './crafting.js';
import { createInput } from './input.js';
import { createPlayer, eatFood, movePlayer, updatePlayer } from './player.js';
import {
  computeCamera,
  daylightAt,
  drawGameOverOverlay,
  drawScene,
  drawTitleOverlay,
  isNightAt,
  phaseOf,
} from './render.js';
import { stageShot } from './shots.js';
import { createSound } from './sound.js';
import { createWorld, damageNode, nodeNear, TILE_WATER, tileAt, updateWorld } from './world.js';
import { createWolf, damageWolf, updateWolves } from './wolves.js';

const SWING_ANIM = 0.22;

export function createGame(seed) {
  const world = createWorld(seed);
  return {
    mode: 'title', // 'title' | 'playing' | 'over'
    seed,
    world,
    player: createPlayer(world.spawn.x, world.spawn.y),
    inventory: { wood: 0, stone: 0, berry: 0, meat: 0 },
    buildings: [],
    wolves: [],
    drops: [],
    floaters: [],
    day: 1,
    dayTime: START_PHASE * DAY_SECONDS,
    time: 0,
    buildMode: null,
    aim: { x: world.spawn.x + 40, y: world.spawn.y },
    aimAngle: 0,
    aimTile: null,
    stats: { kills: 0, alphaKills: 0, gathered: 0, placed: 0, cookedMeals: 0 },
    feats: {},
    nightSeen: false,
    howledTonight: false,
    alphaSpawnedTonight: false,
    spawnT: 2.5,
  };
}

export function addFloater(state, x, y, text, color = '#f0e8d5', life = 1.25) {
  state.floaters.push({ x, y, text, color, t: 0, life });
}

/** Award a feat the first time its condition holds. Returns true if new. */
export function earnFeat(state, id) {
  if (state.feats[id]) return false;
  state.feats[id] = true;
  const feat = FEATS.find((f) => f.id === id);
  addFloater(state, state.player.x, state.player.y - 34, `Feat: ${feat ? feat.name : id}`, '#ffd75e', 2);
  return true;
}

function checkFeats(state) {
  const s = state.stats;
  let any = false;
  if (s.kills >= 3) any = earnFeat(state, 'wolfSlayer') || any;
  if (s.alphaKills >= 1) any = earnFeat(state, 'alphaDown') || any;
  if (s.placed >= 10) any = earnFeat(state, 'masterBuilder') || any;
  if (s.gathered >= 60) any = earnFeat(state, 'gatherer') || any;
  if (s.cookedMeals >= 3) any = earnFeat(state, 'cook') || any;
  if (state.buildings.length >= 6) any = earnFeat(state, 'fortified') || any;
  if (state.day >= 7) any = earnFeat(state, 'weekWarden') || any;
  return any;
}

function onWolfKilled(state, res, sound) {
  state.stats.kills++;
  if (res.alpha) state.stats.alphaKills++;
  sound.play('wolfDie');
  if (checkFeats(state)) sound.play('feat');
}

/** One axe swing toward the aim: a wolf if one is close, else a node. */
export function performSwing(state, sound) {
  const p = state.player;
  if (p.swingCd > 0) return;
  p.swingCd = SWING_COOLDOWN;
  p.swingT = SWING_ANIM;
  sound.play('swing');
  const axe = AXES[p.axe];
  const tx = p.x + Math.cos(state.aimAngle) * 30;
  const ty = p.y + Math.sin(state.aimAngle) * 30;

  let wolf = null;
  let wolfScore = Infinity;
  for (const w of state.wolves) {
    if (w.dead) continue;
    const score = Math.hypot(w.x - tx, w.y - ty) - w.radius;
    if (score < wolfScore) {
      wolfScore = score;
      wolf = w;
    }
  }
  const node = nodeNear(state.world, tx, ty, SWING_RANGE * 0.85);
  const nodeScore = node ? Math.hypot(node.x - tx, node.y - ty) : Infinity;

  if (wolf && wolfScore < 34 && wolfScore <= nodeScore) {
    const res = damageWolf(state, wolf, axe.wolfDamage);
    sound.play('wolfHit');
    if (res.killed) onWolfKilled(state, res, sound);
    return;
  }
  if (node) {
    const item = damageNode(state.world, node, axe.power);
    if (item) {
      state.inventory[item]++;
      state.stats.gathered++;
      addFloater(state, node.x, node.y - 16, `+1 ${item}`, '#ffe9a8');
      sound.play('chop');
      if (checkFeats(state)) sound.play('feat');
    }
  }
}

function stepFloaters(state, dt) {
  for (const f of state.floaters) f.t += dt;
  state.floaters = state.floaters.filter((f) => f.t < f.life);
}

/** True when a circle would touch the world's edge, the pond or a solid building. */
function collides(state, x, y, r) {
  if (x - r < 0 || y - r < 0 || x + r > WORLD_W * TILE || y + r > WORLD_H * TILE) return true;
  const tx0 = Math.floor((x - r) / TILE);
  const tx1 = Math.floor((x + r) / TILE);
  const ty0 = Math.floor((y - r) / TILE);
  const ty1 = Math.floor((y + r) / TILE);
  for (let ty = ty0; ty <= ty1; ty++) {
    for (let tx = tx0; tx <= tx1; tx++) {
      if (tileAt(state.world, tx, ty) !== TILE_WATER) continue;
      const nx = Math.max(tx * TILE, Math.min(x, tx * TILE + TILE));
      const ny = Math.max(ty * TILE, Math.min(y, ty * TILE + TILE));
      if (Math.hypot(x - nx, y - ny) < r) return true;
    }
  }
  return solidAt(state, x, y, r) !== null;
}

function handleKeys(state, input, sound) {
  BUILD_ORDER.forEach((kind, i) => {
    if (input.consumePress(`Digit${i + 1}`)) {
      state.buildMode = state.buildMode === kind ? null : kind;
    }
  });
  if (input.consumePress('Escape')) state.buildMode = null;

  if (input.consumePress('KeyC')) {
    const res = craftStoneAxe(state);
    if (res === 'crafted') {
      addFloater(state, state.player.x, state.player.y - 26, 'Stone Axe crafted!', '#ffd75e', 1.6);
      sound.play('craft');
    } else if (res === null) {
      addFloater(state, state.player.x, state.player.y - 26, 'Stone axe: 6 wood, 8 stone', '#e06a5a', 1.2);
      sound.play('denied');
    }
  }

  if (input.consumePress('KeyF')) {
    const res = eatFood(state);
    if (res && res.kind === 'cooked') {
      addFloater(state, state.player.x, state.player.y - 26, `Cooked meat +${res.amount}`, '#ffd75e', 1.5);
      sound.play('cooked');
      if (checkFeats(state)) sound.play('feat');
    } else if (res) {
      addFloater(state, state.player.x, state.player.y - 26, `+${res.amount} food`, '#f0e8d5');
      sound.play('eat');
    } else {
      addFloater(state, state.player.x, state.player.y - 26, 'Nothing to eat', '#e06a5a', 1);
      sound.play('denied');
    }
  }
}

function handleClick(state, input, sound) {
  if (!input.consumeClick()) return;
  if (state.buildMode) {
    const { tx, ty } = state.aimTile;
    const built = placeBuilding(state, state.buildMode, tx, ty);
    if (built) {
      sound.play('place');
      if (checkFeats(state)) sound.play('feat');
    } else {
      const problem = placementProblem(state, state.buildMode, tx, ty);
      addFloater(state, state.aim.x, state.aim.y - 14, problem ?? 'cannot afford', '#e06a5a', 0.9);
      sound.play('denied');
    }
    return;
  }
  performSwing(state, sound);
}

/** One fixed step of the whole game, input first and consequences last. */
export function stepGame(state, dt, input, sound) {
  state.time += dt;
  stepFloaters(state, dt);
  state.dayTime += dt;
  if (state.dayTime >= DAY_SECONDS) {
    state.dayTime -= DAY_SECONDS;
    state.day++;
    if (state.nightSeen) {
      if (earnFeat(state, 'firstNight')) sound.play('feat');
      sound.play('dawn');
    }
    state.nightSeen = false;
    state.howledTonight = false;
    state.alphaSpawnedTonight = false;
    if (checkFeats(state)) sound.play('feat');
  }

  const phase = phaseOf(state);
  const night = isNightAt(phase);
  const fleeing = daylightAt(phase) > 0.45;
  if (night) {
    state.nightSeen = true;
    if (!state.howledTonight) {
      state.howledTonight = true;
      sound.play('howl');
    }
    state.spawnT -= dt;
    const cap = 2 + state.day;
    if (state.spawnT <= 0 && state.wolves.length < cap) {
      state.spawnT = WOLF.spawnEvery;
      const alpha = state.day >= 3 && !state.alphaSpawnedTonight;
      if (alpha) state.alphaSpawnedTonight = true;
      state.wolves.push(createWolf(state, alpha));
    }
  }

  const cam = computeCamera(state);
  state.aim = { x: input.mouse.x + cam.x, y: input.mouse.y + cam.y };
  state.aimAngle = Math.atan2(state.aim.y - state.player.y, state.aim.x - state.player.x);
  state.player.face = state.aim.x >= state.player.x ? 1 : -1;
  state.aimTile = {
    tx: Math.floor(state.aim.x / TILE),
    ty: Math.floor(state.aim.y / TILE),
  };

  handleKeys(state, input, sound);
  handleClick(state, input, sound);
  movePlayer(state, dt, input, (x, y, r) => collides(state, x, y, r));
  updatePlayer(state, dt);
  if (state.player.dead && state.mode === 'playing') {
    state.mode = 'over';
    sound.play('death');
  }
  updateWorld(state.world, dt);

  for (const ev of updateWolves(state, dt, fleeing)) {
    if (ev.type === 'bite') {
      sound.play('bite');
      addFloater(state, state.player.x, state.player.y - 24, `-${WOLF.bite}`, '#e06a5a', 0.9);
    } else if (ev.type === 'buildingHit') {
      sound.play('buildingHit');
    } else if (ev.type === 'trap') {
      sound.play('trap');
      addFloater(state, ev.wolf.x, ev.wolf.y - 20, 'Snap!', '#ffd75e', 0.9);
      if (ev.killed) onWolfKilled(state, { alpha: ev.alpha }, sound);
    }
  }

  for (const b of state.buildings) {
    if (b.ruined || b.hp <= 0) {
      addFloater(state, b.x, b.y - 16, 'Destroyed', '#e06a5a', 1.1);
      sound.play('buildingDown');
    }
  }
  state.buildings = state.buildings.filter((b) => !b.ruined && b.hp > 0);
  state.wolves = state.wolves.filter((w) => !w.dead && !w.gone);

  state.drops = state.drops.filter((drop) => {
    if (Math.hypot(drop.x - state.player.x, drop.y - state.player.y) < 22) {
      state.inventory.meat++;
      state.stats.gathered++;
      addFloater(state, drop.x, drop.y - 14, '+1 meat', '#ffe9a8');
      sound.play('pickup');
      if (checkFeats(state)) sound.play('feat');
      return false;
    }
    return true;
  });
}

function boot() {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const input = createInput(canvas);
  const sound = createSound();
  canvas.addEventListener('mousedown', () => sound.unlock());

  const params = new URLSearchParams(window.location.search);
  const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
  const seed = Number.isFinite(seedParam) ? seedParam : 20261130;
  let state = createGame(seed);
  const shotName = params.get('shot');
  if (shotName) stageShot(state, shotName);
  window.__duskvale = state;

  let last = performance.now();
  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (shotName) {
      // A staged scene: hold the moment, let only the flames move.
      state.time += dt;
      drawScene(ctx, state);
    } else {
      if (state.mode === 'title' && input.consumeClick()) {
        state.mode = 'playing';
      } else if (state.mode === 'over' && input.consumeClick()) {
        state = createGame((Math.random() * 1e9) | 0);
        state.mode = 'playing';
        window.__duskvale = state;
      }
      if (state.mode === 'playing') stepGame(state, dt, input, sound);
      else {
        state.time += dt;
        stepFloaters(state, dt);
      }
      drawScene(ctx, state);
      if (state.mode === 'title') drawTitleOverlay(ctx, state);
      if (state.mode === 'over') drawGameOverOverlay(ctx, state);
    }
    input.endFrame();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

boot();
