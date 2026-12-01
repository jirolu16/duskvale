// The survivor: one person, an axe, and two bars that only ever go down.
// This module owns the player's body: walking, swinging, hunger and eating.

import {
  COOK_RADIUS,
  FIRE_HEAL_DPS,
  FIRE_HEAL_MIN_HUNGER,
  FIRE_HEAL_RADIUS,
  FOODS,
  HUNGER_DRAIN,
  PLAYER_MAX_HP,
  PLAYER_MAX_HUNGER,
  PLAYER_RADIUS,
  PLAYER_SPEED,
  STARVE_DPS,
} from './config.js';

export function createPlayer(x, y) {
  return {
    x,
    y,
    hp: PLAYER_MAX_HP,
    hunger: PLAYER_MAX_HUNGER,
    axe: 'wood', // becomes 'stone' once crafted
    face: 1, // 1 looks right, -1 looks left
    swingT: 0, // seconds left in the current axe swing
    swingCd: 0, // seconds until the next swing may start
    walkPhase: 0, // drives the walking bob
    dead: false,
  };
}

const MOVE_KEYS = {
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  up: ['KeyW', 'ArrowUp'],
  down: ['KeyS', 'ArrowDown'],
};

function held(input, codes) {
  return codes.some((c) => input.keys.has(c));
}

/**
 * Walk for one step. `collides(x, y, r)` is supplied by the game loop, which
 * knows about water and buildings; movement is tried one axis at a time so
 * the survivor slides along banks and walls instead of sticking to them.
 */
export function movePlayer(state, dt, input, collides) {
  const p = state.player;
  let dx = 0;
  let dy = 0;
  if (held(input, MOVE_KEYS.left)) dx -= 1;
  if (held(input, MOVE_KEYS.right)) dx += 1;
  if (held(input, MOVE_KEYS.up)) dy -= 1;
  if (held(input, MOVE_KEYS.down)) dy += 1;
  if (dx === 0 && dy === 0) return;
  const len = Math.hypot(dx, dy);
  const stepX = (dx / len) * PLAYER_SPEED * dt;
  const stepY = (dy / len) * PLAYER_SPEED * dt;
  if (!collides(p.x + stepX, p.y, PLAYER_RADIUS)) p.x += stepX;
  if (!collides(p.x, p.y + stepY, PLAYER_RADIUS)) p.y += stepY;
  p.walkPhase += dt * 9;
}

// Hunger, warmth and the eating itself.

/** True when the player stands close enough to a campfire to cook and heal. */
export function nearCampfire(state, radius) {
  const p = state.player;
  return state.buildings.some(
    (b) => b.kind === 'campfire' && Math.hypot(b.x - p.x, b.y - p.y) <= radius,
  );
}

/** The slow arithmetic of staying alive: hunger, starvation, firelight. */
export function updatePlayer(state, dt) {
  const p = state.player;
  p.swingT = Math.max(0, p.swingT - dt);
  p.swingCd = Math.max(0, p.swingCd - dt);

  p.hunger = Math.max(0, p.hunger - HUNGER_DRAIN * dt);
  if (p.hunger <= 0) {
    p.hp -= STARVE_DPS * dt;
  } else if (p.hunger > FIRE_HEAL_MIN_HUNGER && nearCampfire(state, FIRE_HEAL_RADIUS)) {
    p.hp = Math.min(PLAYER_MAX_HP, p.hp + FIRE_HEAL_DPS * dt);
  }
  p.hp = Math.min(PLAYER_MAX_HP, p.hp);
  if (p.hp <= 0) {
    p.hp = 0;
    p.dead = true;
  }
}

/**
 * Eat one thing from the pack: meat when there is meat (cooked, and worth
 * more, when eaten beside a campfire), otherwise a berry. Returns what was
 * eaten as { kind, amount } where kind is 'cooked' for fireside meat, or
 * null when the pack holds no food.
 */
export function eatFood(state) {
  const p = state.player;
  const inv = state.inventory;
  if (p.hunger >= PLAYER_MAX_HUNGER) return null;
  if ((inv.meat ?? 0) > 0) {
    inv.meat--;
    if (nearCampfire(state, COOK_RADIUS)) {
      state.stats.cookedMeals++;
      p.hunger = Math.min(PLAYER_MAX_HUNGER, p.hunger + FOODS.meat.cookedHunger);
      return { kind: 'cooked', amount: FOODS.meat.cookedHunger };
    }
    p.hunger = Math.min(PLAYER_MAX_HUNGER, p.hunger + FOODS.meat.hunger);
    return { kind: 'meat', amount: FOODS.meat.hunger };
  }
  if ((inv.berry ?? 0) > 0) {
    inv.berry--;
    p.hunger = Math.min(PLAYER_MAX_HUNGER, p.hunger + FOODS.berry.hunger);
    return { kind: 'berry', amount: FOODS.berry.hunger };
  }
  return null;
}
