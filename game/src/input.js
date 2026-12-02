// Moondew Garden: mouse and keyboard input.
// Click a seed in the pouch, click a bed to plant; pick the can (W) and
// click a bed to water; click a ripe crop to harvest; click a snail to
// shoo it. N ends the night, R starts a new season.

import { CROPS } from './crops.js';
import { canRect, endNightRect, plotRect, seedRowRect } from './render.js';
import { endNight, harvestPlot, newWorld, plantSeed, shooSnail, waterPlot } from './world.js';

function inside(rect, x, y) {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}

export function plotAtPoint(x, y) {
  for (let i = 0; i < 12; i += 1) {
    if (inside(plotRect(i), x, y)) return i;
  }
  return -1;
}

function seedAtPoint(x, y) {
  for (let i = 0; i < CROPS.length; i += 1) {
    if (inside(seedRowRect(i), x, y)) return i;
  }
  return -1;
}

export function bindInput(canvas, world, ui, onRestart) {
  function toGame(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * 1280,
      y: ((e.clientY - rect.top) / rect.height) * 720,
    };
  }

  function clickPlot(index) {
    const plot = world.plots[index];
    if (plot.snail && shooSnail(world, index)) return;
    if (world.tool === 'can') {
      if (waterPlot(world, index)) world.wateringPlot = index;
      return;
    }
    if (plot.crop !== null) {
      harvestPlot(world, index);
      return;
    }
    plantSeed(world, index);
  }

  canvas.addEventListener('mousemove', (e) => {
    const p = toGame(e);
    ui.mouse.x = p.x;
    ui.mouse.y = p.y;
    ui.hoverPlot = plotAtPoint(p.x, p.y);
  });

  canvas.addEventListener('mousedown', (e) => {
    const p = toGame(e);
    ui.mouse.x = p.x;
    ui.mouse.y = p.y;
    if (world.over) {
      onRestart();
      return;
    }
    const seed = seedAtPoint(p.x, p.y);
    if (seed >= 0) {
      world.selectedSeed = CROPS[seed].id;
      world.tool = 'seed';
      world.message = `${CROPS[seed].name}: ${CROPS[seed].tip}`;
      return;
    }
    if (inside(canRect(), p.x, p.y)) {
      world.tool = world.tool === 'can' ? 'seed' : 'can';
      world.message = world.tool === 'can'
        ? 'Watering can in hand — click a bed to water it.'
        : 'Seed pouch in hand — click a bed to plant.';
      return;
    }
    if (inside(endNightRect(), p.x, p.y)) {
      endNight(world);
      return;
    }
    const plot = plotAtPoint(p.x, p.y);
    if (plot >= 0) clickPlot(plot);
  });

  canvas.addEventListener('mouseup', () => {
    world.wateringPlot = -1;
  });

  window.addEventListener('keydown', (e) => {
    if (e.key >= '1' && e.key <= '6') {
      const crop = CROPS[Number(e.key) - 1];
      world.selectedSeed = crop.id;
      world.tool = 'seed';
      world.message = `${crop.name}: ${crop.tip}`;
      return;
    }
    if (e.key === 'w' || e.key === 'W') {
      world.tool = world.tool === 'can' ? 'seed' : 'can';
      return;
    }
    if (e.key === 'n' || e.key === 'N') {
      endNight(world);
      return;
    }
    if (e.key === 'r' || e.key === 'R') {
      onRestart();
    }
  });
}
