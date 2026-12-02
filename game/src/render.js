// Moondew Garden: everything the player sees, drawn on one canvas.
// Night palette: deep indigo sky, a big glowing moon, beds of dark soil,
// and herbs that glow brighter the riper they are. Thirsty beds flash a
// warm amber rim so the nearest need is always the loudest thing on screen.

import { CROPS, GOAL_COINS, MOON_PHASES, NIGHTS_PER_SEASON, WATER_PER_NIGHT, cropById } from './crops.js';
import { growthStage, isRipe, isThirsty, phaseOf, seasonStars, STAGE_GROWING, STAGE_READY, STAGE_SEED, STAGE_SPROUT, STAGE_WILTED } from './world.js';

export const VIEW_W = 1280;
export const VIEW_H = 720;

const SKY_TOP = '#0b1030';
const SKY_BOT = '#1b2a52';
const PANEL = '#141c3d';
const PANEL_EDGE = '#33407a';
const INK = '#f2f4ff';
const MUTED = '#aab3d6';
const GOLD = '#ffd166';
const AMBER = '#ff9f43';
const RED = '#ff6b6b';

export const LAYOUT = {
  garden: { x: 228, y: 96, w: 824, h: 504, gap: 16 },
  sidebar: { x: 12, y: 88, w: 200 },
  rightbar: { x: 1068, y: 88, w: 200 },
  calendar: { x: 228, y: 620, w: 824, h: 88 },
};

export function plotRect(index) {
  const g = LAYOUT.garden;
  const cols = 4;
  const rows = 3;
  const w = (g.w - (cols - 1) * g.gap) / cols;
  const h = (g.h - (rows - 1) * g.gap) / rows;
  const col = index % cols;
  const row = Math.floor(index / cols);
  return { x: g.x + col * (w + g.gap), y: g.y + row * (h + g.gap), w, h };
}

export function seedRowRect(i) {
  return { x: LAYOUT.sidebar.x + 8, y: 152 + i * 54, w: LAYOUT.sidebar.w - 16, h: 48 };
}

export function canRect() {
  return { x: LAYOUT.sidebar.x + 8, y: 152 + CROPS.length * 54 + 14, w: LAYOUT.sidebar.w - 16, h: 62 };
}

export function endNightRect() {
  return { x: LAYOUT.rightbar.x + 8, y: 596, w: LAYOUT.rightbar.w - 16, h: 64 };
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, weight = 'bold', align = 'left') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px system-ui, -apple-system, "Segoe UI", sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function drawStars(ctx, count) {
  let state = 1234567;
  const rng = () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
  for (let i = 0; i < count; i += 1) {
    const x = rng() * VIEW_W;
    const y = rng() * 560;
    const r = 0.6 + rng() * 1.6;
    ctx.globalAlpha = 0.35 + rng() * 0.6;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// The moon, shaded by phase: 0 new, 1 full. Clouds dim it.
export function drawMoon(ctx, cx, cy, r, phase) {
  const lit = phase.cloudy ? phase.light * 0.45 : phase.light;
  const grad = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, r * 0.1, cx, cy, r * 1.7);
  grad.addColorStop(0, 'rgba(255, 244, 200, 0.55)');
  grad.addColorStop(1, 'rgba(255, 244, 200, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 1.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2a3358';
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  if (lit > 0.02) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = '#ffeec2';
    ctx.beginPath();
    ctx.arc(cx - r * (1 - lit) * 1.4, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(230, 200, 130, 0.5)';
    ctx.beginPath();
    ctx.arc(cx - r * 0.3, cy - r * 0.2, r * 0.16, 0, Math.PI * 2);
    ctx.arc(cx + r * 0.25, cy + r * 0.3, r * 0.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  if (phase.cloudy) {
    ctx.fillStyle = 'rgba(160, 175, 220, 0.35)';
    ctx.beginPath();
    ctx.ellipse(cx - r * 0.2, cy + r * 0.55, r * 1.1, r * 0.28, -0.15, 0, Math.PI * 2);
    ctx.ellipse(cx + r * 0.3, cy - r * 0.5, r * 0.9, r * 0.22, 0.1, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPlant(ctx, plot, rect, time) {
  const crop = cropById(plot.crop);
  const cx = rect.x + rect.w / 2;
  const base = rect.y + rect.h - 18;
  const stage = growthStage(plot);
  const glow = stage === STAGE_READY;
  const sway = Math.sin(time / 700 + rect.x) * 2;
  if (glow) {
    const g = ctx.createRadialGradient(cx, base - 34, 4, cx, base - 34, 62);
    g.addColorStop(0, crop.glow + 'aa');
    g.addColorStop(1, crop.glow + '00');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, base - 34, 62, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = crop.leaf;
  ctx.fillStyle = crop.leaf;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  if (stage === STAGE_SEED) {
    ctx.fillStyle = '#e8dcc0';
    for (const dx of [-14, 0, 14]) {
      ctx.beginPath();
      ctx.arc(cx + dx, base - 6, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }
  const h = stage === STAGE_SPROUT ? 26 : stage === STAGE_GROWING ? 52 : 72;
  ctx.beginPath();
  ctx.moveTo(cx, base);
  ctx.quadraticCurveTo(cx + sway, base - h * 0.6, cx + sway * 1.4, base - h);
  ctx.stroke();
  const leaf = (lx, ly, s, flip) => {
    ctx.beginPath();
    ctx.ellipse(lx, ly, 13 * s, 6.5 * s, flip ? -0.6 : 0.6, 0, Math.PI * 2);
    ctx.fill();
  };
  leaf(cx - 12, base - h * 0.45, stage === STAGE_SPROUT ? 0.7 : 1, true);
  leaf(cx + 12, base - h * 0.6, stage === STAGE_SPROUT ? 0.7 : 1, false);
  if (stage === STAGE_GROWING || stage === STAGE_READY) {
    leaf(cx - 11, base - h * 0.75, 0.85, true);
    leaf(cx + 11, base - h * 0.85, 0.85, false);
  }
  if (stage === STAGE_READY) {
    const pulse = 1 + Math.sin(time / 260) * 0.08;
    ctx.fillStyle = crop.glow;
    ctx.beginPath();
    ctx.arc(cx + sway * 1.4, base - h - 6, 11 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff8d6';
    ctx.beginPath();
    ctx.arc(cx + sway * 1.4 - 3, base - h - 9, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1b2a52';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('READY', cx, rect.y + 16);
  }
  if (stage === STAGE_WILTED) {
    ctx.strokeStyle = '#8a7a5a';
    ctx.beginPath();
    ctx.moveTo(cx - 12, base - 30);
    ctx.lineTo(cx + 4, base - 6);
    ctx.moveTo(cx + 10, base - 26);
    ctx.lineTo(cx - 2, base - 4);
    ctx.stroke();
    ctx.fillStyle = '#c9b48a';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('WILTED', cx, rect.y + 16);
  }
}

function drawSnail(ctx, x, y, time) {
  const bob = Math.sin(time / 500 + x) * 2;
  ctx.fillStyle = '#c98f5f';
  ctx.beginPath();
  ctx.ellipse(x, y + bob, 13, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8a5a34';
  ctx.beginPath();
  ctx.arc(x + 3, y + bob - 7, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#c98f5f';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x - 9, y + bob - 6);
  ctx.lineTo(x - 13, y + bob - 13);
  ctx.moveTo(x - 5, y + bob - 7);
  ctx.lineTo(x - 7, y + bob - 14);
  ctx.stroke();
}

function drawWateringCan(ctx, x, y, scale, tilt) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.scale(scale, scale);
  ctx.fillStyle = '#4fc3f7';
  rr(ctx, -16, -12, 34, 26, 7);
  ctx.fill();
  ctx.fillStyle = '#0288d1';
  ctx.beginPath();
  ctx.moveTo(18, -6);
  ctx.lineTo(38, -16);
  ctx.lineTo(38, -2);
  ctx.lineTo(18, 4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#0288d1';
  rr(ctx, 38, -20, 8, 12, 3);
  ctx.fill();
  ctx.strokeStyle = '#0288d1';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(-16, 2, 10, Math.PI * 0.5, Math.PI * 1.5);
  ctx.stroke();
  ctx.restore();
}

function drawDroplets(ctx, x, y, time) {
  ctx.fillStyle = '#7fd4ff';
  for (let i = 0; i < 7; i += 1) {
    const dx = ((i * 37) % 60) - 30;
    const fall = ((time / 14 + i * 23) % 70);
    ctx.globalAlpha = 1 - fall / 80;
    ctx.beginPath();
    ctx.arc(x + dx, y - 46 + fall, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawPlot(ctx, world, index, hover, time) {
  const rect = plotRect(index);
  const plot = world.plots[index];
  const thirsty = isThirsty(plot);
  const ripe = isRipe(plot);
  ctx.fillStyle = '#3a2a1c';
  rr(ctx, rect.x, rect.y, rect.w, rect.h, 14);
  ctx.fill();
  ctx.fillStyle = plot.moisture >= 2 ? '#4a3423' : '#5a4030';
  rr(ctx, rect.x + 6, rect.y + 6, rect.w - 12, rect.h - 12, 10);
  ctx.fill();
  ctx.strokeStyle = '#7a5c40';
  ctx.lineWidth = 1.5;
  for (let i = 1; i < 4; i += 1) {
    ctx.beginPath();
    ctx.moveTo(rect.x + 12, rect.y + (rect.h / 4) * i);
    ctx.lineTo(rect.x + rect.w - 12, rect.y + (rect.h / 4) * i);
    ctx.stroke();
  }
  if (thirsty) {
    ctx.strokeStyle = AMBER;
    ctx.lineWidth = 4;
    ctx.setLineDash([10, 6]);
    rr(ctx, rect.x + 2, rect.y + 2, rect.w - 4, rect.h - 4, 13);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = AMBER;
    ctx.beginPath();
    ctx.arc(rect.x + rect.w - 20, rect.y + 20, 13, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, '!', rect.x + rect.w - 20, rect.y + 21, 18, '#1b2a52', 'bold', 'center');
  }
  if (ripe) {
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 3;
    rr(ctx, rect.x + 2, rect.y + 2, rect.w - 4, rect.h - 4, 13);
    ctx.stroke();
  }
  if (hover === index) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    rr(ctx, rect.x + 5, rect.y + 5, rect.w - 10, rect.h - 10, 10);
    ctx.stroke();
  }
  if (plot.crop !== null) drawPlant(ctx, plot, rect, time);
  if (plot.moisture > 0 && plot.crop !== null) {
    ctx.fillStyle = '#7fd4ff';
    for (let i = 0; i < plot.moisture; i += 1) {
      ctx.beginPath();
      ctx.arc(rect.x + rect.w - 20 - i * 14, rect.y + rect.h - 12, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (plot.snail) drawSnail(ctx, rect.x + rect.w - 34, rect.y + 50, time);
  if (plot.crop !== null) {
    const crop = cropById(plot.crop);
    text(ctx, crop.name, rect.x + 12, rect.y + rect.h - 30, 13, MUTED, 'bold');
    text(ctx, `${plot.growth}/${crop.nights} nights`, rect.x + 12, rect.y + rect.h - 12, 12, MUTED, 'normal');
  } else {
    text(ctx, 'empty bed', rect.x + rect.w / 2, rect.y + rect.h / 2, 14, '#8a6a4a', 'bold', 'center');
  }
  if (world.wateringPlot === index) drawDroplets(ctx, rect.x + rect.w / 2, rect.y + 40, time);
}

function drawTopBar(ctx, world) {
  ctx.fillStyle = PANEL;
  ctx.fillRect(0, 0, VIEW_W, 76);
  ctx.fillStyle = PANEL_EDGE;
  ctx.fillRect(0, 76, VIEW_W, 2);
  text(ctx, 'MOONDEW GARDEN', 16, 26, 26, INK);
  text(ctx, 'a moonlit herb garden — plant by moonlight, harvest by dawn', 16, 54, 13, MUTED, 'normal');
  const phase = phaseOf(world);
  drawMoon(ctx, 560, 38, 24, phase);
  text(ctx, `Night ${world.night} of ${NIGHTS_PER_SEASON}`, 600, 28, 19, INK);
  text(ctx, `${phase.name}${phase.cloudy ? ' · cloudy' : ''}`, 600, 54, 13, MUTED, 'normal');
  text(ctx, `🪙 ${world.coins}`, 900, 30, 24, GOLD);
  const goalW = 190;
  const frac = Math.min(1, world.earned / GOAL_COINS);
  ctx.fillStyle = '#0a0f24';
  rr(ctx, 900, 50, goalW, 12, 6);
  ctx.fill();
  ctx.fillStyle = frac >= 1 ? '#7fe0a8' : GOLD;
  if (frac > 0) {
    rr(ctx, 900, 50, Math.max(12, goalW * frac), 12, 6);
    ctx.fill();
  }
  text(ctx, `Goal ${GOAL_COINS} · earned ${world.earned}`, 900, 70, 11, MUTED, 'normal');
}

function drawSidebar(ctx, world) {
  const s = LAYOUT.sidebar;
  ctx.fillStyle = PANEL;
  rr(ctx, s.x, s.y, s.w, 624, 12);
  ctx.fill();
  ctx.strokeStyle = PANEL_EDGE;
  ctx.lineWidth = 1.5;
  rr(ctx, s.x, s.y, s.w, 624, 12);
  ctx.stroke();
  text(ctx, 'SEED POUCH', s.x + 12, s.y + 20, 14, GOLD);
  text(ctx, 'click a seed, then a bed', s.x + 12, s.y + 40, 11, MUTED, 'normal');
  CROPS.forEach((crop, i) => {
    const r = seedRowRect(i);
    const selected = world.tool === 'seed' && world.selectedSeed === crop.id;
    ctx.fillStyle = selected ? '#2a3a6e' : '#1a2347';
    rr(ctx, r.x, r.y, r.w, r.h, 8);
    ctx.fill();
    if (selected) {
      ctx.strokeStyle = GOLD;
      ctx.lineWidth = 2;
      rr(ctx, r.x, r.y, r.w, r.h, 8);
      ctx.stroke();
    }
    ctx.fillStyle = crop.leaf;
    ctx.beginPath();
    ctx.arc(r.x + 18, r.y + 14, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = crop.glow;
    ctx.beginPath();
    ctx.arc(r.x + 18, r.y + 14, 2.5, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, crop.name, r.x + 32, r.y + 14, 14, INK);
    text(ctx, `${crop.cost}🪙 · ${crop.nights}n · sells ${crop.price}`, r.x + 32, r.y + 33, 11, MUTED, 'normal');
    text(ctx, `×${world.seeds[crop.id]}`, r.x + r.w - 10, r.y + 24, 16, world.seeds[crop.id] > 0 ? INK : RED, 'bold', 'right');
    text(ctx, `${i + 1}`, r.x + 4, r.y + 8, 9, MUTED, 'bold');
  });
  const can = canRect();
  const canOn = world.tool === 'can';
  ctx.fillStyle = canOn ? '#123a5c' : '#1a2347';
  rr(ctx, can.x, can.y, can.w, can.h, 8);
  ctx.fill();
  if (canOn) {
    ctx.strokeStyle = '#4fc3f7';
    ctx.lineWidth = 2;
    rr(ctx, can.x, can.y, can.w, can.h, 8);
    ctx.stroke();
  }
  drawWateringCan(ctx, can.x + 24, can.y + 34, 0.7, canOn ? -0.5 : 0);
  text(ctx, 'Watering Can  [W]', can.x + 56, can.y + 20, 14, INK);
  text(ctx, `water left: ${world.water}/${WATER_PER_NIGHT}`, can.x + 56, can.y + 42, 12, world.water > 0 ? '#7fd4ff' : RED, 'normal');
  const by = can.y + can.h + 18;
  text(ctx, 'HARVEST BASKET', s.x + 12, by, 14, GOLD);
  const got = CROPS.filter((c) => world.basket[c.id] > 0);
  if (got.length === 0) {
    text(ctx, 'Nothing harvested yet.', s.x + 12, by + 24, 12, MUTED, 'normal');
  } else {
    got.forEach((c, i) => {
      text(ctx, `${c.name} ×${world.basket[c.id]}`, s.x + 12, by + 24 + i * 20, 13, INK, 'normal');
    });
  }
}

function drawRightBar(ctx, world) {
  const r = LAYOUT.rightbar;
  ctx.fillStyle = PANEL;
  rr(ctx, r.x, r.y, r.w, 624, 12);
  ctx.fill();
  ctx.strokeStyle = PANEL_EDGE;
  ctx.lineWidth = 1.5;
  rr(ctx, r.x, r.y, r.w, 624, 12);
  ctx.stroke();
  text(ctx, 'THE MOON', r.x + 12, r.y + 20, 14, GOLD);
  const phase = phaseOf(world);
  drawMoon(ctx, r.x + r.w / 2, r.y + 92, 52, phase);
  text(ctx, phase.name, r.x + r.w / 2, r.y + 168, 16, INK, 'bold', 'center');
  text(ctx, phase.cloudy ? 'Clouds block the moon' : `Moonlight ${(phase.light * 100) | 0}%`, r.x + r.w / 2, r.y + 190, 12, MUTED, 'normal', 'center');
  text(ctx, 'MOON RULES', r.x + 12, r.y + 224, 13, GOLD);
  const rules = [
    'Watered beds grow each night.',
    'Soaked beds grow double.',
    'Full Moon nights grow +1.',
    'Glowcap needs moonlight.',
    'Dew waters 3 beds at dawn.',
    'Snails block a bed — click',
    'one to shoo it away!',
    'Harvest the night a crop',
    'ripens: +50% perfect bonus.',
  ];
  rules.forEach((line, i) => text(ctx, line, r.x + 12, r.y + 248 + i * 19, 12, MUTED, 'normal'));
  const end = endNightRect();
  ctx.fillStyle = world.over ? '#2a3358' : '#1d5c33';
  rr(ctx, end.x, end.y, end.w, end.h, 10);
  ctx.fill();
  ctx.strokeStyle = world.over ? PANEL_EDGE : '#7fe0a8';
  ctx.lineWidth = 2;
  rr(ctx, end.x, end.y, end.w, end.h, 10);
  ctx.stroke();
  text(ctx, world.over ? 'SEASON OVER' : 'END NIGHT  [N]', end.x + end.w / 2, end.y + end.h / 2, 17, world.over ? MUTED : '#d9ffe9', 'bold', 'center');
  text(ctx, 'Tip: Moonmint on night 1', r.x + 12, r.y + 560, 12, MUTED, 'normal');
  text(ctx, 'pays for itself by night 3.', r.x + 12, r.y + 578, 12, MUTED, 'normal');
}

function drawCalendar(ctx, world) {
  const c = LAYOUT.calendar;
  ctx.fillStyle = PANEL;
  rr(ctx, c.x, c.y, c.w, c.h, 12);
  ctx.fill();
  ctx.strokeStyle = PANEL_EDGE;
  ctx.lineWidth = 1.5;
  rr(ctx, c.x, c.y, c.w, c.h, 12);
  ctx.stroke();
  text(ctx, 'SEASON CALENDAR', c.x + 14, c.y + 18, 12, GOLD);
  const cellW = (c.w - 28) / NIGHTS_PER_SEASON;
  for (let n = 1; n <= NIGHTS_PER_SEASON; n += 1) {
    const x = c.x + 14 + (n - 1) * cellW;
    const current = n === world.night && !world.over;
    const past = n < world.night || world.over;
    ctx.fillStyle = current ? '#2a3a6e' : '#1a2347';
    rr(ctx, x + 3, c.y + 30, cellW - 6, 48, 8);
    ctx.fill();
    if (current) {
      ctx.strokeStyle = GOLD;
      ctx.lineWidth = 2;
      rr(ctx, x + 3, c.y + 30, cellW - 6, 48, 8);
      ctx.stroke();
    }
    drawMoon(ctx, x + cellW / 2, c.y + 48, 11, MOON_PHASES[n - 1]);
    text(ctx, `N${n}${past && !current ? ' ✓' : ''}`, x + cellW / 2, c.y + 70, 11, past ? MUTED : INK, 'bold', 'center');
  }
}

function drawMessage(ctx, world) {
  text(ctx, world.message, LAYOUT.garden.x, 608, 15, '#dfe6ff', 'normal');
}

function drawCursorCan(ctx, world, mouse, time) {
  if (world.tool !== 'can' || mouse.x < 0) return;
  drawWateringCan(ctx, mouse.x, mouse.y - 6, 1.1, -0.55 + Math.sin(time / 300) * 0.05);
}

function drawEndScreen(ctx, world) {
  ctx.fillStyle = 'rgba(6, 9, 24, 0.82)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const w = 640;
  const h = 420;
  const x = (VIEW_W - w) / 2;
  const y = (VIEW_H - h) / 2;
  ctx.fillStyle = PANEL;
  rr(ctx, x, y, w, h, 18);
  ctx.fill();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 2;
  rr(ctx, x, y, w, h, 18);
  ctx.stroke();
  text(ctx, 'SEASON COMPLETE', x + w / 2, y + 44, 30, GOLD, 'bold', 'center');
  text(ctx, world.message, x + w / 2, y + 84, 16, INK, 'normal', 'center');
  const stars = seasonStars(world);
  for (let i = 0; i < 3; i += 1) {
    const sx = x + w / 2 + (i - 1) * 64;
    ctx.fillStyle = i < stars ? GOLD : '#2a3358';
    ctx.beginPath();
    for (let p = 0; p < 10; p += 1) {
      const ang = -Math.PI / 2 + (p * Math.PI) / 5;
      const rad = p % 2 === 0 ? 26 : 11;
      const px = sx + Math.cos(ang) * rad;
      const py = y + 140 + Math.sin(ang) * rad;
      if (p === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  }
  const rows = [
    ['Coins earned', `${world.earned}  (goal ${GOAL_COINS})`],
    ['Crops harvested', `${world.harvested}`],
    ['Perfect harvests', `${world.perfects}`],
    ['Snails shooed', `${world.snailsShooed}`],
  ];
  rows.forEach(([label, value], i) => {
    text(ctx, label, x + 70, y + 210 + i * 32, 17, MUTED, 'normal');
    text(ctx, value, x + w - 70, y + 210 + i * 32, 17, INK, 'bold', 'right');
  });
  text(ctx, 'Press R or click to plant a new season', x + w / 2, y + h - 40, 15, GOLD, 'bold', 'center');
}

export function render(ctx, world, ui, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  sky.addColorStop(0, SKY_TOP);
  sky.addColorStop(1, SKY_BOT);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  drawStars(ctx, 90);
  drawTopBar(ctx, world);
  drawSidebar(ctx, world);
  drawRightBar(ctx, world);
  for (let i = 0; i < world.plots.length; i += 1) drawPlot(ctx, world, i, ui.hoverPlot, time);
  drawCalendar(ctx, world);
  drawMessage(ctx, world);
  drawCursorCan(ctx, world, ui.mouse, time);
  if (world.over) drawEndScreen(ctx, world);
}
