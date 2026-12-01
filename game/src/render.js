// Everything the player sees: the vale under a moving sky, its trees and
// stones, what has been built on it, the wolves, the dark and the
// firelight that holds the dark back, and the panels of the HUD.

import {
  BUILD_DEFS,
  BUILD_ORDER,
  COLORS,
  DAY_SECONDS,
  FEATS,
  TILE,
  VIEW_H,
  VIEW_W,
  WORLD_H,
  WORLD_W,
} from './config.js';
import { canAfford, placementProblem } from './crafting.js';
import { TILE_WATER } from './world.js';

/** Where in the day the clock stands, 0 at dawn to 1 at the next dawn. */
export function phaseOf(state) {
  return state.dayTime / DAY_SECONDS;
}

/** Daylight strength for a phase: 1 in full day, 0 in full night. */
export function daylightAt(phase) {
  if (phase < 0.06) return 0.55 + (phase / 0.06) * 0.45;
  if (phase < 0.5) return 1;
  if (phase < 0.62) return 1 - (phase - 0.5) / 0.12;
  if (phase < 0.9) return 0;
  return ((phase - 0.9) / 0.1) * 0.55;
}

export function isNightAt(phase) {
  return daylightAt(phase) < 0.35;
}

export function phaseName(phase) {
  if (phase < 0.06) return 'Dawn';
  if (phase < 0.24) return 'Morning';
  if (phase < 0.38) return 'Midday';
  if (phase < 0.5) return 'Afternoon';
  if (phase < 0.58) return 'Dusk';
  if (phase < 0.78) return 'Night';
  if (phase < 0.93) return 'Deep night';
  return 'First light';
}

/** The camera's top-left corner in world pixels, following the survivor. */
export function computeCamera(state) {
  const maxX = WORLD_W * TILE - VIEW_W;
  const maxY = WORLD_H * TILE - VIEW_H;
  return {
    x: Math.max(0, Math.min(maxX, state.player.x - VIEW_W / 2)),
    y: Math.max(0, Math.min(maxY, state.player.y - VIEW_H / 2)),
  };
}

function hash2(a, b) {
  let h = (a * 374761393 + b * 668265263) ^ 0x5bf03635;
  h = (h ^ (h >> 13)) * 1274126177;
  return ((h ^ (h >> 16)) >>> 0) / 4294967295;
}

function drawTiles(ctx, state, cam) {
  const { tiles } = state.world;
  const tx0 = Math.max(0, Math.floor(cam.x / TILE));
  const ty0 = Math.max(0, Math.floor(cam.y / TILE));
  const tx1 = Math.min(WORLD_W - 1, Math.ceil((cam.x + VIEW_W) / TILE));
  const ty1 = Math.min(WORLD_H - 1, Math.ceil((cam.y + VIEW_H) / TILE));
  for (let ty = ty0; ty <= ty1; ty++) {
    for (let tx = tx0; tx <= tx1; tx++) {
      const v = tiles[ty * WORLD_W + tx];
      const sx = tx * TILE - cam.x;
      const sy = ty * TILE - cam.y;
      if (v === TILE_WATER) {
        ctx.fillStyle = COLORS.water;
        ctx.fillRect(sx, sy, TILE, TILE);
        ctx.strokeStyle = COLORS.waterLine;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        const wob = Math.sin(state.time * 1.6 + tx * 1.3 + ty * 2.1) * 2.4;
        ctx.moveTo(sx + 6, sy + 11 + wob);
        ctx.lineTo(sx + 26, sy + 11 - wob);
        ctx.moveTo(sx + 4, sy + 23 - wob);
        ctx.lineTo(sx + 22, sy + 23 + wob);
        ctx.stroke();
      } else {
        ctx.fillStyle = COLORS.grass[v];
        ctx.fillRect(sx, sy, TILE, TILE);
        if (hash2(tx, ty) < 0.14) {
          ctx.fillStyle = 'rgba(0,0,0,0.10)';
          ctx.fillRect(sx + 6 + hash2(ty, tx) * 18, sy + 8 + hash2(tx * 3, ty) * 16, 3, 2);
        }
      }
    }
  }
}

function drawTree(ctx, node, sx, sy, time) {
  const sway = Math.sin(time * 0.8 + node.seed * 7) * 1.4;
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.ellipse(sx, sy + 11, 14, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  if (node.state === 'stump') {
    ctx.fillStyle = COLORS.trunk;
    ctx.fillRect(sx - 4, sy + 1, 8, 10);
    ctx.fillStyle = '#c9a06a';
    ctx.beginPath();
    ctx.ellipse(sx, sy + 1, 5, 2.2, 0, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  ctx.fillStyle = COLORS.trunk;
  ctx.fillRect(sx - 3, sy - 4, 6, 15);
  ctx.fillStyle = COLORS.canopy;
  ctx.beginPath();
  ctx.arc(sx + sway, sy - 13, 15, 0, Math.PI * 2);
  ctx.arc(sx - 11 + sway, sy - 6, 10, 0, Math.PI * 2);
  ctx.arc(sx + 11 + sway, sy - 6, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.canopyLight;
  ctx.beginPath();
  ctx.arc(sx - 4 + sway, sy - 16, 7, 0, Math.PI * 2);
  ctx.fill();
}

function drawBush(ctx, node, sx, sy) {
  if (node.state === 'bare') {
    ctx.strokeStyle = '#6b5136';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sx - 8, sy + 9);
    ctx.lineTo(sx + 2, sy - 5);
    ctx.moveTo(sx + 8, sy + 9);
    ctx.lineTo(sx - 3, sy - 4);
    ctx.moveTo(sx, sy + 10);
    ctx.lineTo(sx, sy - 7);
    ctx.stroke();
    return;
  }
  ctx.fillStyle = 'rgba(0,0,0,0.15)';
  ctx.beginPath();
  ctx.ellipse(sx, sy + 9, 13, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.bush;
  ctx.beginPath();
  ctx.arc(sx, sy, 11, 0, Math.PI * 2);
  ctx.arc(sx - 9, sy + 4, 8, 0, Math.PI * 2);
  ctx.arc(sx + 9, sy + 4, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.berry;
  for (let i = 0; i < 5; i++) {
    const a = node.seed * 9 + i * 1.9;
    ctx.beginPath();
    ctx.arc(sx + Math.cos(a) * 8, sy + Math.sin(a) * 6, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawRock(ctx, node, sx, sy) {
  if (node.state === 'rubble') {
    ctx.fillStyle = COLORS.rockDark;
    for (const [ox, oy, r] of [[-7, 7, 4], [4, 8, 3.2], [9, 5, 2.4]]) {
      ctx.beginPath();
      ctx.arc(sx + ox, sy + oy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  ctx.beginPath();
  ctx.ellipse(sx, sy + 9, 13, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.rock;
  ctx.beginPath();
  ctx.moveTo(sx - 13, sy + 9);
  ctx.lineTo(sx - 6, sy - 6);
  ctx.lineTo(sx + 3, sy - 10);
  ctx.lineTo(sx + 13, sy + 9);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#a7abb0';
  ctx.beginPath();
  ctx.moveTo(sx - 6, sy - 6);
  ctx.lineTo(sx + 3, sy - 10);
  ctx.lineTo(sx + 5, sy + 9);
  ctx.lineTo(sx - 2, sy + 9);
  ctx.closePath();
  ctx.fill();
}

function drawNode(ctx, state, node, cam) {
  const sx = node.x - cam.x;
  const sy = node.y - cam.y;
  if (sx < -48 || sy < -48 || sx > VIEW_W + 48 || sy > VIEW_H + 48) return;
  if (node.kind === 'tree') drawTree(ctx, node, sx, sy, state.time);
  else if (node.kind === 'bush') drawBush(ctx, node, sx, sy);
  else drawRock(ctx, node, sx, sy);
}

function drawFlame(ctx, sx, sy, size, time, seed) {
  const flick = 1 + Math.sin(time * 11 + seed) * 0.16 + Math.sin(time * 23 + seed * 2) * 0.07;
  ctx.fillStyle = '#e06a1d';
  ctx.beginPath();
  ctx.moveTo(sx - size * 0.55, sy);
  ctx.quadraticCurveTo(sx, sy - size * 2.1 * flick, sx + size * 0.55, sy);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f7b733';
  ctx.beginPath();
  ctx.moveTo(sx - size * 0.3, sy);
  ctx.quadraticCurveTo(sx, sy - size * 1.35 * flick, sx + size * 0.3, sy);
  ctx.closePath();
  ctx.fill();
}

function drawBuilding(ctx, state, b, cam) {
  const sx = b.x - cam.x;
  const sy = b.y - cam.y;
  if (sx < -48 || sy < -48 || sx > VIEW_W + 48 || sy > VIEW_H + 48) return;
  if (b.kind === 'campfire') {
    ctx.fillStyle = COLORS.rockDark;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + b.flicker;
      ctx.beginPath();
      ctx.arc(sx + Math.cos(a) * 11, sy + Math.sin(a) * 7 + 3, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = COLORS.trunk;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(sx - 8, sy + 6);
    ctx.lineTo(sx + 8, sy + 1);
    ctx.moveTo(sx - 8, sy + 1);
    ctx.lineTo(sx + 8, sy + 6);
    ctx.stroke();
    drawFlame(ctx, sx, sy + 2, 8, state.time, b.flicker);
  } else if (b.kind === 'wall') {
    ctx.fillStyle = '#77572f';
    ctx.fillRect(sx - 15, sy - 12, 30, 24);
    ctx.fillStyle = '#8a683c';
    ctx.fillRect(sx - 15, sy - 12, 30, 7);
    ctx.fillRect(sx - 15, sy - 1, 30, 7);
    ctx.strokeStyle = 'rgba(40,26,12,0.55)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(sx - 5, sy - 12);
    ctx.lineTo(sx - 5, sy + 12);
    ctx.moveTo(sx + 5, sy - 12);
    ctx.lineTo(sx + 5, sy + 12);
    ctx.stroke();
    if (b.hp < b.maxHp) {
      ctx.strokeStyle = 'rgba(20,12,6,0.7)';
      ctx.beginPath();
      ctx.moveTo(sx - 9, sy - 8);
      ctx.lineTo(sx - 2, sy + 1);
      ctx.lineTo(sx - 7, sy + 9);
      ctx.stroke();
    }
  } else if (b.kind === 'torch') {
    ctx.strokeStyle = '#5d422a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(sx, sy + 12);
    ctx.lineTo(sx, sy - 6);
    ctx.stroke();
    ctx.fillStyle = '#3d2c1a';
    ctx.fillRect(sx - 4, sy - 9, 8, 5);
    drawFlame(ctx, sx, sy - 8, 5.5, state.time, b.flicker);
  } else if (b.kind === 'trap') {
    ctx.fillStyle = '#3c3f45';
    ctx.fillRect(sx - 13, sy - 13, 26, 26);
    ctx.fillStyle = '#2c2e33';
    ctx.fillRect(sx - 10, sy - 10, 20, 20);
    if (b.charges > 0) {
      ctx.fillStyle = '#c8ccd2';
      const spots = [[-6, 6], [6, 6], [0, -5], [-6, -6], [6, -6], [0, 7]];
      for (let i = 0; i < b.charges * 2 && i < spots.length; i++) {
        const [ox, oy] = spots[i];
        ctx.beginPath();
        ctx.moveTo(sx + ox - 2.6, sy + oy + 3);
        ctx.lineTo(sx + ox, sy + oy - 5);
        ctx.lineTo(sx + ox + 2.6, sy + oy + 3);
        ctx.closePath();
        ctx.fill();
      }
    } else {
      ctx.strokeStyle = '#83878e';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sx - 6, sy - 6);
      ctx.lineTo(sx + 6, sy + 6);
      ctx.moveTo(sx + 6, sy - 6);
      ctx.lineTo(sx - 6, sy + 6);
      ctx.stroke();
    }
  }
}

function drawDrop(ctx, drop, cam, time) {
  const sx = drop.x - cam.x;
  const sy = drop.y - cam.y + Math.sin(time * 2.4 + drop.seed) * 1.6;
  ctx.fillStyle = '#a8433c';
  ctx.beginPath();
  ctx.ellipse(sx - 2, sy, 8, 5.6, 0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8e0cc';
  ctx.beginPath();
  ctx.arc(sx + 6, sy - 3, 2.8, 0, Math.PI * 2);
  ctx.arc(sx + 8.5, sy - 0.5, 2.2, 0, Math.PI * 2);
  ctx.fill();
}

function drawWolf(ctx, state, wolf, cam) {
  const sx = wolf.x - cam.x;
  const sy = wolf.y - cam.y;
  if (sx < -60 || sy < -60 || sx > VIEW_W + 60 || sy > VIEW_H + 60) return;
  const scale = wolf.alpha ? 1.35 : 1;
  const face = state.player.x >= wolf.x ? 1 : -1;
  const legSwing = Math.sin(state.time * 11 + wolf.seed * 5) * 3;
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.ellipse(sx, sy + 10 * scale, 16 * scale, 4.5 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = wolf.alpha ? '#1d1d24' : '#3f3f47';
  ctx.lineWidth = 3 * scale;
  ctx.beginPath();
  ctx.moveTo(sx - 9 * scale, sy + 4 * scale);
  ctx.lineTo(sx - 9 * scale, sy + 10 * scale + legSwing * 0.4);
  ctx.moveTo(sx + 9 * scale, sy + 4 * scale);
  ctx.lineTo(sx + 9 * scale, sy + 10 * scale - legSwing * 0.4);
  ctx.stroke();
  ctx.strokeStyle = wolf.alpha ? '#26262e' : '#4a4a54';
  ctx.lineWidth = 3.4 * scale;
  ctx.beginPath();
  ctx.moveTo(sx - face * 15 * scale, sy - 2 * scale);
  ctx.quadraticCurveTo(
    sx - face * 24 * scale,
    sy - 8 * scale + legSwing,
    sx - face * 21 * scale,
    sy + 3 * scale,
  );
  ctx.stroke();
  ctx.fillStyle = wolf.alpha ? '#26262e' : '#55555f';
  ctx.beginPath();
  ctx.ellipse(sx, sy, 16 * scale, 9.5 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(sx + face * 15 * scale, sy - 3 * scale, 7.5 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(sx + face * 10 * scale, sy - 8 * scale);
  ctx.lineTo(sx + face * 12 * scale, sy - 14 * scale);
  ctx.lineTo(sx + face * 15 * scale, sy - 8 * scale);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = wolf.alpha ? '#1a1a20' : '#45454e';
  ctx.beginPath();
  ctx.ellipse(sx + face * 21 * scale, sy - 1 * scale, 4 * scale, 3 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
  // Eyes: pale and steady on an alpha, dimmer on the rest of the pack.
  ctx.fillStyle = wolf.alpha ? '#ffe9a8' : '#cfd0d4';
  ctx.beginPath();
  ctx.arc(sx + face * 17 * scale, sy - 4.5 * scale, wolf.alpha ? 1.9 : 1.4, 0, Math.PI * 2);
  ctx.fill();
  if (wolf.flash > 0) {
    ctx.fillStyle = `rgba(255,255,255,${(wolf.flash / 0.12) * 0.65})`;
    ctx.beginPath();
    ctx.ellipse(sx, sy, 17 * scale, 10 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  if (wolf.hp < wolf.maxHp) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(sx - 14, sy - 24 * scale, 28, 4);
    ctx.fillStyle = wolf.alpha ? '#b03a8c' : '#c93a3a';
    ctx.fillRect(sx - 14, sy - 24 * scale, 28 * (wolf.hp / wolf.maxHp), 4);
  }
}

const SWING_ANIM = 0.22;

function drawPlayer(ctx, state, cam) {
  const p = state.player;
  const sx = p.x - cam.x;
  const sy = p.y - cam.y + Math.sin(p.walkPhase) * 1.3;
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath();
  ctx.ellipse(p.x - cam.x, p.y - cam.y + 10, 11, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  // The axe, swung toward the aim or resting at the survivor's side.
  const aim = state.aimAngle;
  let axeAngle = aim + 0.85;
  if (p.swingT > 0) {
    const progress = 1 - p.swingT / SWING_ANIM;
    axeAngle = aim - 1.9 + progress * 2.9;
  }
  const handX = sx + Math.cos(aim) * 9;
  const handY = sy + Math.sin(aim) * 6;
  const axeX = handX + Math.cos(axeAngle) * 15;
  const axeY = handY + Math.sin(axeAngle) * 15;
  ctx.strokeStyle = '#6e4f2c';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(handX, handY);
  ctx.lineTo(axeX, axeY);
  ctx.stroke();
  ctx.fillStyle = p.axe === 'stone' ? '#9aa0a6' : '#7d7f85';
  ctx.beginPath();
  ctx.arc(axeX, axeY, 4.6, 0, Math.PI * 2);
  ctx.fill();
  // Coat, head and hair, drawn over the axe's shoulder.
  ctx.fillStyle = '#a5502c';
  ctx.beginPath();
  ctx.arc(sx, sy + 2, 10.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8b98a';
  ctx.beginPath();
  ctx.arc(sx, sy - 7, 6.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#4a3220';
  ctx.beginPath();
  ctx.arc(sx, sy - 8.6, 6.2, Math.PI, Math.PI * 2);
  ctx.fill();
}

function drawGhost(ctx, state, cam) {
  if (!state.buildMode || !state.aimTile) return;
  const { tx, ty } = state.aimTile;
  const sx = tx * TILE - cam.x;
  const sy = ty * TILE - cam.y;
  const def = BUILD_DEFS[state.buildMode];
  const ok =
    placementProblem(state, state.buildMode, tx, ty) === null &&
    canAfford(state.inventory, def.cost);
  ctx.fillStyle = ok ? 'rgba(110, 230, 120, 0.30)' : 'rgba(230, 70, 60, 0.30)';
  ctx.fillRect(sx, sy, TILE, TILE);
  ctx.strokeStyle = ok ? '#6ee678' : '#e6463c';
  ctx.lineWidth = 2;
  ctx.strokeRect(sx + 1, sy + 1, TILE - 2, TILE - 2);
  ctx.globalAlpha = 0.55;
  drawBuilding(ctx, state, {
    kind: state.buildMode,
    x: tx * TILE + TILE / 2,
    y: ty * TILE + TILE / 2,
    hp: def.hp,
    maxHp: def.hp,
    charges: def.charges ?? 0,
    flicker: 0,
  }, cam);
  ctx.globalAlpha = 1;
}

let darkCanvas = null;

function drawDarkness(ctx, state, cam) {
  const alpha = (1 - daylightAt(phaseOf(state))) * 0.84;
  if (alpha <= 0.01) return;
  if (!darkCanvas) {
    darkCanvas = document.createElement('canvas');
    darkCanvas.width = VIEW_W;
    darkCanvas.height = VIEW_H;
  }
  const dctx = darkCanvas.getContext('2d');
  dctx.globalCompositeOperation = 'source-over';
  dctx.clearRect(0, 0, VIEW_W, VIEW_H);
  dctx.fillStyle = `rgba(9, 11, 30, ${alpha})`;
  dctx.fillRect(0, 0, VIEW_W, VIEW_H);
  dctx.globalCompositeOperation = 'destination-out';
  const cut = (x, y, r, strength) => {
    const g = dctx.createRadialGradient(x, y, r * 0.4, x, y, r);
    g.addColorStop(0, `rgba(0,0,0,${strength})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    dctx.fillStyle = g;
    dctx.beginPath();
    dctx.arc(x, y, r, 0, Math.PI * 2);
    dctx.fill();
  };
  cut(state.player.x - cam.x, state.player.y - cam.y, 94, 0.92);
  const lights = [];
  for (const b of state.buildings) {
    const r = BUILD_DEFS[b.kind].light;
    if (r > 0) lights.push({ b, r });
  }
  for (const { b, r } of lights) {
    const flick = 1 + Math.sin(state.time * 9 + b.flicker) * 0.05;
    cut(b.x - cam.x, b.y - cam.y, r * flick, 0.98);
  }
  ctx.drawImage(darkCanvas, 0, 0);
  // A warm pool over each flame, laid on top of the dark.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const { b, r } of lights) {
    const x = b.x - cam.x;
    const y = b.y - cam.y;
    const g = ctx.createRadialGradient(x, y, 4, x, y, r * 0.8);
    g.addColorStop(0, 'rgba(255, 138, 42, 0.15)');
    g.addColorStop(1, 'rgba(255, 138, 42, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r * 0.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawFloaters(ctx, state, cam) {
  ctx.textAlign = 'center';
  ctx.font = '600 13px system-ui, sans-serif';
  for (const f of state.floaters) {
    const k = f.t / f.life;
    ctx.globalAlpha = Math.max(0, 1 - k);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x - cam.x, f.y - cam.y - k * 26);
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = COLORS.panel;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 1;
  ctx.stroke();
}

function drawItemIcon(ctx, item, x, y, s) {
  if (item === 'wood') {
    ctx.fillStyle = '#8a683c';
    ctx.fillRect(x - s / 2, y - s / 5, s, s / 2.5);
    ctx.fillStyle = '#c9a06a';
    ctx.beginPath();
    ctx.arc(x + s / 2 - 1, y, s / 5, 0, Math.PI * 2);
    ctx.fill();
  } else if (item === 'stone') {
    ctx.fillStyle = COLORS.rock;
    ctx.beginPath();
    ctx.moveTo(x - s / 2, y + s / 3);
    ctx.lineTo(x - s / 4, y - s / 3);
    ctx.lineTo(x + s / 3, y - s / 2.4);
    ctx.lineTo(x + s / 2, y + s / 3);
    ctx.closePath();
    ctx.fill();
  } else if (item === 'berry') {
    ctx.fillStyle = COLORS.berry;
    for (const [ox, oy] of [[-3, 2], [3, 1], [0, -3.4]]) {
      ctx.beginPath();
      ctx.arc(x + ox * (s / 12), y + oy * (s / 12), s / 4.6, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (item === 'meat') {
    ctx.fillStyle = '#a8433c';
    ctx.beginPath();
    ctx.ellipse(x - 1, y, s / 2.2, s / 3.4, 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e8e0cc';
    ctx.beginPath();
    ctx.arc(x + s / 3, y - s / 4, s / 6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawHud(ctx, state) {
  const p = state.player;
  // Health and hunger, top left.
  panel(ctx, 12, 12, 186, 66);
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.fillStyle = COLORS.text;
  ctx.fillText('HP', 22, 34);
  ctx.fillText('Food', 22, 60);
  const bar = (y, frac, color) => {
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(58, y - 8, 104, 10);
    ctx.fillStyle = color;
    ctx.fillRect(58, y - 8, 104 * Math.max(0, Math.min(1, frac)), 10);
  };
  bar(34, p.hp / 100, COLORS.hp);
  bar(60, p.hunger / 100, COLORS.hunger);
  ctx.fillStyle = COLORS.text;
  ctx.fillText(String(Math.ceil(p.hp)), 168, 34);
  ctx.fillText(String(Math.ceil(p.hunger)), 168, 60);

  // The day badge, top centre, with its little sun-and-moon dial.
  const bx = VIEW_W / 2 - 99;
  panel(ctx, bx, 10, 198, 46);
  const dialX = bx + 26;
  const dialY = 33;
  ctx.strokeStyle = 'rgba(240,232,213,0.5)';
  ctx.beginPath();
  ctx.arc(dialX, dialY, 13, 0, Math.PI * 2);
  ctx.stroke();
  const phase = phaseOf(state);
  const a = phase * Math.PI * 2 - Math.PI / 2;
  const night = isNightAt(phase);
  ctx.fillStyle = night ? '#dfe6ff' : COLORS.gold;
  ctx.beginPath();
  ctx.arc(dialX + Math.cos(a) * 13, dialY + Math.sin(a) * 13, 4.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.text;
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillText(`Day ${state.day}`, bx + 50, 29);
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText(phaseName(phase), bx + 50, 47);

  // The pack, bottom centre.
  const items = ['wood', 'stone', 'berry', 'meat'];
  const invW = items.length * 48 + (items.length - 1) * 6 + 16;
  const invX = VIEW_W / 2 - invW / 2;
  const invY = VIEW_H - 74;
  panel(ctx, invX, invY, invW, 62);
  items.forEach((item, i) => {
    const sx = invX + 8 + i * 54;
    ctx.fillStyle = 'rgba(255,255,255,0.07)';
    ctx.beginPath();
    ctx.roundRect(sx, invY + 7, 48, 48, 6);
    ctx.fill();
    drawItemIcon(ctx, item, sx + 24, invY + 26, 17);
    ctx.fillStyle = COLORS.text;
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(state.inventory[item] ?? 0), sx + 24, invY + 50);
    ctx.textAlign = 'left';
  });

  // Build cards, bottom right.
  const cardW = 76;
  const cardY = VIEW_H - 74;
  let cardX = VIEW_W - 12 - BUILD_ORDER.length * cardW - (BUILD_ORDER.length - 1) * 6;
  for (const kind of BUILD_ORDER) {
    const def = BUILD_DEFS[kind];
    const selected = state.buildMode === kind;
    const afford = canAfford(state.inventory, def.cost);
    panel(ctx, cardX, cardY, cardW, 62);
    if (selected) {
      ctx.strokeStyle = COLORS.gold;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(cardX, cardY, cardW, 62, 8);
      ctx.stroke();
    }
    ctx.fillStyle = COLORS.gold;
    ctx.font = '700 11px system-ui, sans-serif';
    ctx.fillText(def.key, cardX + 7, cardY + 15);
    ctx.fillStyle = COLORS.text;
    ctx.font = '600 10.5px system-ui, sans-serif';
    ctx.fillText(def.name, cardX + 20, cardY + 15);
    let costX = cardX + 8;
    ctx.font = '600 11px system-ui, sans-serif';
    for (const [item, n] of Object.entries(def.cost)) {
      drawItemIcon(ctx, item, costX + 6, cardY + 34, 11);
      ctx.fillStyle = afford ? COLORS.text : '#e06a5a';
      ctx.fillText(String(n), costX + 15, cardY + 38);
      costX += 32;
    }
    ctx.fillStyle = 'rgba(240,232,213,0.55)';
    ctx.font = '9.5px system-ui, sans-serif';
    ctx.fillText(kind === 'trap' ? `${state.buildings.filter((b) => b.kind === 'trap').length} placed` : def.solid ? 'solid' : 'walk-through', cardX + 8, cardY + 54);
    cardX += cardW + 6;
  }

  // The axe in hand, bottom left.
  panel(ctx, 12, cardY, 168, 62);
  ctx.strokeStyle = '#6e4f2c';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(26, cardY + 40);
  ctx.lineTo(40, cardY + 18);
  ctx.stroke();
  ctx.fillStyle = p.axe === 'stone' ? '#9aa0a6' : '#7d7f85';
  ctx.beginPath();
  ctx.arc(42, cardY + 16, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = p.axe === 'stone' ? COLORS.gold : COLORS.text;
  ctx.font = '700 12.5px system-ui, sans-serif';
  ctx.fillText(p.axe === 'stone' ? 'Stone Axe' : 'Wood Axe', 54, cardY + 22);
  ctx.fillStyle = 'rgba(240,232,213,0.6)';
  ctx.font = '10.5px system-ui, sans-serif';
  if (p.axe === 'stone') {
    ctx.fillText('fells in fewer hits, bites harder', 54, cardY + 40);
  } else {
    ctx.fillText('C: craft stone axe (6 wood, 8 stone)', 54, cardY + 40);
  }
}

/** Draw one whole frame of the vale, its creatures and its panels. */
export function drawScene(ctx, state) {
  const cam = computeCamera(state);
  drawTiles(ctx, state, cam);
  for (const drop of state.drops) drawDrop(ctx, drop, cam, state.time);
  for (const b of state.buildings) if (b.kind === 'trap') drawBuilding(ctx, state, b, cam);
  const things = [];
  for (const node of state.world.nodes) things.push({ y: node.y, draw: () => drawNode(ctx, state, node, cam) });
  for (const b of state.buildings) if (b.kind !== 'trap') things.push({ y: b.y + 6, draw: () => drawBuilding(ctx, state, b, cam) });
  for (const wolf of state.wolves) things.push({ y: wolf.y + 8, draw: () => drawWolf(ctx, state, wolf, cam) });
  things.push({ y: state.player.y + 8, draw: () => drawPlayer(ctx, state, cam) });
  things.sort((a, b) => a.y - b.y);
  for (const t of things) t.draw();
  drawGhost(ctx, state, cam);
  drawDarkness(ctx, state, cam);
  drawFloaters(ctx, state, cam);
  if (state.mode === 'playing') drawHud(ctx, state);
}

// The two screens that bookend a run.

export function drawTitleOverlay(ctx, state) {
  ctx.fillStyle = 'rgba(6, 9, 14, 0.66)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.gold;
  ctx.font = '700 66px Georgia, serif';
  ctx.fillText('D U S K V A L E', VIEW_W / 2, 168);
  ctx.fillStyle = COLORS.text;
  ctx.font = '17px Georgia, serif';
  ctx.fillText('Gather by day. Build before dark. Do not let the vale go dark on you.', VIEW_W / 2, 208);
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(240,232,213,0.85)';
  const lines = [
    'WASD or arrows to walk · mouse to aim · click to swing the axe, or to build',
    'Keys 1-4 choose a campfire, wall, torch or spike trap · Esc puts the hammer away',
    'F eats (meat beside a campfire is cooked, and worth more) · C crafts the stone axe',
    'Wolves hunt at night, and they will not cross firelight.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW_W / 2, 268 + i * 25));
  ctx.fillStyle = 'rgba(240,232,213,0.55)';
  ctx.font = '12.5px system-ui, sans-serif';
  ctx.fillText('One vale · a 200-second day · 4 buildings · 2 axes · alpha wolves from night 3 · 8 feats', VIEW_W / 2, 268 + lines.length * 25 + 14);
  const pulse = 0.72 + Math.sin(state.time * 3) * 0.28;
  ctx.fillStyle = `rgba(255, 215, 94, ${pulse})`;
  ctx.font = '700 19px system-ui, sans-serif';
  ctx.fillText('Click to begin', VIEW_W / 2, 268 + lines.length * 25 + 58);
  ctx.textAlign = 'left';
}

export function drawGameOverOverlay(ctx, state) {
  ctx.fillStyle = 'rgba(12, 5, 5, 0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const w = 580;
  const h = 408;
  const x = (VIEW_W - w) / 2;
  const y = (VIEW_H - h) / 2;
  panel(ctx, x, y, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e06a5a';
  ctx.font = '700 32px Georgia, serif';
  ctx.fillText('THE VALE CLAIMS YOU', VIEW_W / 2, y + 48);
  ctx.fillStyle = COLORS.text;
  ctx.font = '14px system-ui, sans-serif';
  const stats = [
    ['Days survived', state.day],
    ['Wolves killed', state.stats.kills],
    ['Items gathered', state.stats.gathered],
    ['Buildings placed', state.stats.placed],
  ];
  stats.forEach(([label, value], i) => {
    const colX = x + 70 + (i % 2) * 250;
    const rowY = y + 88 + Math.floor(i / 2) * 26;
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(240,232,213,0.65)';
    ctx.fillText(label, colX, rowY);
    ctx.fillStyle = COLORS.text;
    ctx.font = '700 15px system-ui, sans-serif';
    ctx.fillText(String(value), colX + 150, rowY);
    ctx.font = '14px system-ui, sans-serif';
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.gold;
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillText('Feats', VIEW_W / 2, y + 168);
  ctx.textAlign = 'left';
  FEATS.forEach((feat, i) => {
    const colX = x + 46 + (i % 2) * 272;
    const rowY = y + 196 + Math.floor(i / 2) * 34;
    const earned = !!state.feats[feat.id];
    ctx.font = '700 14px system-ui, sans-serif';
    ctx.fillStyle = earned ? COLORS.gold : 'rgba(240,232,213,0.35)';
    ctx.fillText(earned ? '✓' : '·', colX, rowY);
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.fillStyle = earned ? COLORS.text : 'rgba(240,232,213,0.45)';
    ctx.fillText(feat.name, colX + 20, rowY);
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(240,232,213,0.45)';
    ctx.fillText(feat.desc, colX + 20, rowY + 15);
  });
  const pulse = 0.72 + Math.sin(state.time * 3) * 0.28;
  ctx.textAlign = 'center';
  ctx.fillStyle = `rgba(255, 215, 94, ${pulse})`;
  ctx.font = '700 16px system-ui, sans-serif';
  ctx.fillText('Click to try again', VIEW_W / 2, y + h - 24);
  ctx.textAlign = 'left';
}
