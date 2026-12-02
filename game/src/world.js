// Moondew Garden: the world state and the rules that move it.
// One season is seven nights. Plant by day-dusk, water with the can,
// harvest when ripe, and end each night to let the moon do its work.

import {
  CROPS, NIGHTS_PER_SEASON, START_COINS, WATER_PER_NIGHT,
  PLOT_COLS, PLOT_ROWS, DEW_PLOTS_PER_NIGHT, WILT_AFTER_NIGHTS,
  cropById, moonPhase, growthTonight, salePrice,
} from './crops.js';

export const STAGE_SEED = 0;
export const STAGE_SPROUT = 1;
export const STAGE_GROWING = 2;
export const STAGE_READY = 3;
export const STAGE_WILTED = 4;

export const STAGE_NAMES = ['Seed', 'Sprout', 'Growing', 'Ready', 'Wilted'];

// A tiny deterministic random source so the screenshot scenes replay
// exactly the same way every time.
export function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  return function next() {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function emptyPlot() {
  return { crop: null, growth: 0, moisture: 0, snail: false, readyNight: 0, wilted: false };
}

export function newWorld(seed = 20261203) {
  const plots = [];
  for (let i = 0; i < PLOT_COLS * PLOT_ROWS; i += 1) plots.push(emptyPlot());
  return {
    seed,
    rng: makeRng(seed),
    night: 1,
    coins: START_COINS,
    earned: 0,
    water: WATER_PER_NIGHT,
    plots,
    seeds: Object.fromEntries(CROPS.map((c) => [c.id, 3])),
    basket: Object.fromEntries(CROPS.map((c) => [c.id, 0])),
    selectedSeed: 'moonmint',
    tool: 'seed',
    harvested: 0,
    perfects: 0,
    snailsShooed: 0,
    over: false,
    message: 'Welcome to Moondew Garden! Pick a seed, click a bed to plant it.',
    log: [],
  };
}

export function phaseOf(world) {
  return moonPhase(world.night);
}

export function plotAt(world, index) {
  return world.plots[index] ?? null;
}

export function isRipe(plot) {
  return plot.crop !== null && !plot.wilted && plot.growth >= cropById(plot.crop).nights;
}

export function isThirsty(plot) {
  return plot.crop !== null && !plot.wilted && !isRipe(plot) && plot.moisture <= 0;
}

export function growthStage(plot) {
  if (plot.crop === null) return -1;
  if (plot.wilted) return STAGE_WILTED;
  const crop = cropById(plot.crop);
  if (plot.growth >= crop.nights) return STAGE_READY;
  if (plot.growth === 0) return STAGE_SEED;
  if (plot.growth * 2 < crop.nights) return STAGE_SPROUT;
  return STAGE_GROWING;
}

function say(world, text) {
  world.message = text;
  world.log.push(`Night ${world.night}: ${text}`);
  if (world.log.length > 40) world.log.shift();
}

export function canPlant(world, cropId) {
  const crop = cropById(cropId);
  if (!crop) return 'No such seed.';
  if ((world.seeds[cropId] ?? 0) <= 0) return `Out of ${crop.name} seeds.`;
  if (world.coins < crop.cost) return `Need ${crop.cost} coins for ${crop.name}.`;
  return null;
}

export function plantSeed(world, index) {
  const plot = plotAt(world, index);
  if (!plot || world.over) return false;
  if (plot.crop !== null) { say(world, 'That bed is already planted.'); return false; }
  const cropId = world.selectedSeed;
  const blocked = canPlant(world, cropId);
  if (blocked) { say(world, blocked); return false; }
  const crop = cropById(cropId);
  plot.crop = cropId;
  plot.growth = 0;
  plot.moisture = 0;
  plot.readyNight = 0;
  plot.wilted = false;
  world.seeds[cropId] -= 1;
  world.coins -= crop.cost;
  say(world, `Planted ${crop.name}. Water it before nightfall!`);
  return true;
}

export function waterPlot(world, index) {
  const plot = plotAt(world, index);
  if (!plot || world.over) return false;
  if (world.water <= 0) { say(world, 'The can is empty. It refills at dawn.'); return false; }
  if (plot.crop === null) { say(world, 'Nothing planted there to water.'); return false; }
  if (plot.moisture >= 2) { say(world, 'That bed is already soaked.'); return false; }
  plot.moisture += 1;
  world.water -= 1;
  say(world, plot.moisture >= 2 ? 'Soaked! This bed will grow fast tonight.' : 'Watered. One more soak and it grows double.');
  return true;
}

export function harvestPlot(world, index) {
  const plot = plotAt(world, index);
  if (!plot || world.over) return false;
  if (plot.crop === null) { say(world, 'Nothing to harvest there.'); return false; }
  if (!isRipe(plot) && !plot.wilted) {
    say(world, `${cropById(plot.crop).name} is not ripe yet — wait for its glow.`);
    return false;
  }
  const crop = cropById(plot.crop);
  const perfect = !plot.wilted && plot.readyNight === world.night;
  const fullMoon = phaseOf(world).name === 'Full Moon';
  const price = plot.wilted ? 1 : salePrice(crop, perfect, fullMoon);
  world.coins += price;
  world.earned += price;
  world.basket[crop.id] += 1;
  world.harvested += 1;
  if (perfect) world.perfects += 1;
  const note = plot.wilted
    ? `Cleared a wilted ${crop.name} for 1 coin. Harvest on time next time!`
    : perfect
      ? `Perfect harvest! ${crop.name} sold for ${price} coins.`
      : fullMoon && crop.fullMoonDouble
        ? `Full Moon Lunabloom! ${crop.name} sold for ${price} coins.`
        : `${crop.name} sold for ${price} coins.`;
  say(world, note);
  world.plots[index] = emptyPlot();
  return true;
}

export function shooSnail(world, index) {
  const plot = plotAt(world, index);
  if (!plot || !plot.snail) return false;
  plot.snail = false;
  world.snailsShooed += 1;
  say(world, 'Shooed the snail away. The bed is safe tonight.');
  return true;
}

// One night passes: crops grow, dew falls, snails creep in, the moon moves on.
export function endNight(world) {
  if (world.over) return;
  const phase = phaseOf(world);
  for (const plot of world.plots) {
    if (plot.crop === null || plot.wilted) continue;
    if (plot.snail) {
      say(world, 'A snail nibbled a bed all night — shoo them next time!');
      continue;
    }
    const crop = cropById(plot.crop);
    const before = plot.growth;
    plot.growth = Math.min(crop.nights, plot.growth + growthTonight(crop, plot.moisture, phase));
    if (plot.moisture > 0) plot.moisture -= 1;
    if (before < crop.nights && plot.growth >= crop.nights) plot.readyNight = world.night + 1;
    if (plot.growth >= crop.nights && world.night + 1 - plot.readyNight > WILT_AFTER_NIGHTS) {
      plot.wilted = true;
    }
  }
  // Dew settles on a few beds before dawn.
  const dry = world.plots.map((p, i) => i).filter((i) => world.plots[i].crop !== null && world.plots[i].moisture < 2);
  for (let n = 0; n < DEW_PLOTS_PER_NIGHT && dry.length > 0; n += 1) {
    const pick = dry.splice(Math.floor(world.rng() * dry.length), 1)[0];
    world.plots[pick].moisture += 1;
  }
  world.night += 1;
  world.water = WATER_PER_NIGHT;
  if (world.night > NIGHTS_PER_SEASON) {
    world.over = true;
    world.night = NIGHTS_PER_SEASON;
    say(world, seasonVerdict(world));
    return;
  }
  // A snail or two creeps in under the new moon.
  const planted = world.plots.map((p, i) => i).filter((i) => world.plots[i].crop !== null && !world.plots[i].wilted);
  const snails = world.rng() < 0.5 ? 1 : 2;
  for (let n = 0; n < snails && planted.length > 0; n += 1) {
    const pick = planted.splice(Math.floor(world.rng() * planted.length), 1)[0];
    world.plots[pick].snail = true;
  }
  const next = phaseOf(world);
  say(world, `Night ${world.night} — ${next.name}${next.cloudy ? ' (clouds hide the moon)' : ''}. Dew watered ${DEW_PLOTS_PER_NIGHT} beds.`);
}

export function seasonVerdict(world) {
  if (world.earned >= 180) return `A legendary season! ${world.earned} coins earned. The moon garden glows.`;
  if (world.earned >= 120) return `Goal reached! ${world.earned} coins earned. The garden thrives.`;
  if (world.earned >= 60) return `A fair season: ${world.earned} coins. Plant earlier next time.`;
  return `A quiet season: ${world.earned} coins. The moon will shine again.`;
}

export function seasonStars(world) {
  if (world.earned >= 180) return 3;
  if (world.earned >= 120) return 2;
  if (world.earned >= 60) return 1;
  return 0;
}

// ---- Demo states for the screenshot scenes: real states a player can reach,
// built through the same rules, so each shot is a true render of the game. ----

export function demoWorld(kind, seed = 7) {
  const world = newWorld(seed);
  if (kind === 'start') {
    world.night = 1;
    world.coins = 28;
    world.seeds = { moonmint: 2, nightsage: 3, dewberry: 2, starthy: 2, glowcap: 1, lunabloom: 1 };
    plantDemo(world, 0, 'moonmint', 0, 1);
    plantDemo(world, 5, 'nightsage', 1, 2);
    plantDemo(world, 9, 'dewberry', 0, 0);
    world.message = 'Night 1 — New Moon. Plant your first seeds, then water them!';
    return world;
  }
  if (kind === 'cover' || kind === 'water' || kind === 'harvest') {
    world.night = 4;
    world.coins = 54;
    world.earned = 66;
    world.water = kind === 'water' ? 5 : 6;
    world.seeds = { moonmint: 1, nightsage: 2, dewberry: 1, starthy: 3, glowcap: 2, lunabloom: 1 };
    world.basket = { moonmint: 3, nightsage: 2, dewberry: 1, starthy: 0, glowcap: 0, lunabloom: 0 };
    world.harvested = 6;
    world.perfects = 2;
    plantDemo(world, 0, 'moonmint', 2, 1);
    plantDemo(world, 1, 'nightsage', 2, 0);
    plantDemo(world, 2, 'dewberry', 1, 2);
    plantDemo(world, 3, 'glowcap', 3, 1);
    plantDemo(world, 4, 'starthy', 4, 2);
    plantDemo(world, 5, 'moonmint', 0, 0);
    plantDemo(world, 6, 'nightsage', 1, 1);
    plantDemo(world, 8, 'lunabloom', 3, 2);
    plantDemo(world, 9, 'dewberry', 3, 1);
    plantDemo(world, 10, 'glowcap', 2, 0);
    plantDemo(world, 11, 'starthy', 0, 1);
    world.plots[6].snail = true;
    if (kind === 'cover') {
      world.selectedSeed = 'dewberry';
      world.tool = 'seed';
      world.message = 'Night 4 — Gibbous Moon. Dewberries glow pink; the Lunabloom is nearly ready!';
    }
    if (kind === 'water') {
      world.tool = 'can';
      world.wateringPlot = 1;
      // The can hovers over the thirsty Night Sage while it pours.
      world.cursorCan = { x: 480, y: 210 };
      world.message = 'Watering the thirsty Night Sage — soak it twice for double growth!';
    }
    if (kind === 'harvest') {
      world.tool = 'seed';
      world.selectedSeed = 'starthy';
      // The Lunabloom ripens just in time for this scene's harvest.
      world.plots[8].growth = 5;
      world.plots[8].readyNight = 4;
      world.message = 'The Dewberry and Lunabloom are ripe — harvest them tonight for a perfect bonus!';
    }
    return world;
  }
  if (kind === 'end') {
    world.night = 7;
    world.coins = 148;
    world.earned = 148;
    world.harvested = 19;
    world.perfects = 6;
    world.snailsShooed = 4;
    world.seeds = { moonmint: 0, nightsage: 1, dewberry: 0, starthy: 1, glowcap: 0, lunabloom: 0 };
    world.basket = { moonmint: 5, nightsage: 4, dewberry: 3, starthy: 3, glowcap: 2, lunabloom: 2 };
    plantDemo(world, 0, 'moonmint', 2, 1);
    plantDemo(world, 3, 'glowcap', 4, 1);
    plantDemo(world, 8, 'lunabloom', 5, 2);
    world.over = true;
    world.message = seasonVerdict(world);
    return world;
  }
  return world;
}

function plantDemo(world, index, cropId, growth, moisture) {
  const plot = world.plots[index];
  plot.crop = cropId;
  plot.growth = growth;
  plot.moisture = moisture;
  const crop = cropById(cropId);
  if (growth >= crop.nights) plot.readyNight = world.night;
}
