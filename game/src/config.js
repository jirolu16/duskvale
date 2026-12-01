// Duskvale tuning: every number the rest of the game reads lives here, so
// the feel of the vale can be adjusted in one place.

export const TILE = 32;
export const WORLD_W = 64;
export const WORLD_H = 44;
export const VIEW_W = 960;
export const VIEW_H = 600;

export const DAY_SECONDS = 200;
export const START_PHASE = 0.03; // just after dawn on day 1

export const PLAYER_RADIUS = 12;
export const PLAYER_SPEED = 156;
export const PLAYER_MAX_HP = 100;
export const PLAYER_MAX_HUNGER = 100;
export const HUNGER_DRAIN = 0.3; // hunger points lost per second
export const STARVE_DPS = 0.9; // hp lost per second while hunger is empty
export const FIRE_HEAL_RADIUS = 104;
export const FIRE_HEAL_DPS = 2.6;
export const FIRE_HEAL_MIN_HUNGER = 25;

export const SWING_COOLDOWN = 0.38;
export const SWING_RANGE = 58;

export const NODE_DEFS = {
  tree: { hp: 3, item: 'wood', label: 'Tree' },
  bush: { hp: 2, item: 'berry', label: 'Berry bush', regrowSeconds: 50 },
  rock: { hp: 3, item: 'stone', label: 'Rock' },
};
export const NODE_COUNTS = { tree: 90, bush: 42, rock: 34 };

export const FOODS = {
  berry: { hunger: 16 },
  meat: { hunger: 38, cookedHunger: 55 },
};
export const COOK_RADIUS = 118; // stand this close to a campfire and meat cooks

export const AXES = {
  wood: { id: 'wood', name: 'Wood Axe', power: 1, wolfDamage: 12 },
  stone: { id: 'stone', name: 'Stone Axe', power: 2, wolfDamage: 20 },
};
export const STONE_AXE_COST = { wood: 6, stone: 8 };

// What can be built, on which key, at what price. A building with light > 0
// is a light source: wolves keep out of its glow, and a campfire also cooks
// and heals. A trap is not solid; it spends charges hurting what steps in.
export const BUILD_DEFS = {
  campfire: { id: 'campfire', name: 'Campfire', key: '1', cost: { wood: 5, stone: 3 }, hp: 46, solid: true, light: 126 },
  wall: { id: 'wall', name: 'Wall', key: '2', cost: { wood: 2 }, hp: 42, solid: true, light: 0 },
  torch: { id: 'torch', name: 'Torch', key: '3', cost: { wood: 2 }, hp: 16, solid: false, light: 76 },
  trap: { id: 'trap', name: 'Spike Trap', key: '4', cost: { wood: 3, stone: 2 }, hp: 9999, solid: false, light: 0, charges: 3, damage: 12 },
};
export const BUILD_ORDER = ['campfire', 'wall', 'torch', 'trap'];
export const BUILD_RANGE = 176; // px from the player to the ghost tile's centre

export const WOLF = {
  hp: 34,
  speed: 118,
  radius: 12,
  bite: 8,
  biteCooldown: 1.0,
  buildingDamage: 7,
  spawnEvery: 4.5, // seconds between night spawn checks
};
export const ALPHA_WOLF = { hp: 70, speed: 129, radius: 16 };

export const FEATS = [
  { id: 'firstNight', name: 'First Night', desc: 'Survive a whole night' },
  { id: 'wolfSlayer', name: 'Wolf Slayer', desc: 'Kill 3 wolves' },
  { id: 'alphaDown', name: 'Alpha Down', desc: 'Kill an alpha wolf' },
  { id: 'masterBuilder', name: 'Master Builder', desc: 'Place 10 buildings' },
  { id: 'gatherer', name: 'Gatherer', desc: 'Collect 60 items' },
  { id: 'cook', name: 'Cook', desc: 'Eat cooked meat 3 times' },
  { id: 'fortified', name: 'Fortified', desc: 'Have 6 buildings standing at once' },
  { id: 'weekWarden', name: 'Week Warden', desc: 'Reach day 7' },
];

export const COLORS = {
  grass: ['#4d7c43', '#547f47', '#486f3e'],
  water: '#2e5d8a',
  waterLine: '#3f74a8',
  trunk: '#5d422a',
  canopy: '#2f5d33',
  canopyLight: '#3a7040',
  rock: '#8b8f94',
  rockDark: '#6d7076',
  berry: '#c93a54',
  bush: '#38663a',
  panel: 'rgba(18, 22, 16, 0.82)',
  panelEdge: '#c9b458',
  text: '#f0e8d5',
  gold: '#ffd75e',
  hp: '#c93a3a',
  hunger: '#e08a2e',
};
