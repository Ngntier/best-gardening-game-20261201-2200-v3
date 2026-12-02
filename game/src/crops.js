// Moondew Garden: the night herbs and the seven-night lunar calendar.
// Every crop is an original herb of the moonlit garden; nothing here copies
// a commercial game. Growth is measured in nights, and the moon decides
// how brightly a night feeds the plants.

export const NIGHTS_PER_SEASON = 7;
export const START_COINS = 30;
export const GOAL_COINS = 120;
export const WATER_PER_NIGHT = 8;
export const PLOT_COLS = 4;
export const PLOT_ROWS = 3;
export const DEW_PLOTS_PER_NIGHT = 3;
export const PERFECT_BONUS = 0.5;
export const WILT_AFTER_NIGHTS = 2;

// The moon waxes to full on night 5, then wanes. `light` is how strongly
// moonlight feeds growth that night; `cloudy` nights block it entirely.
export const MOON_PHASES = [
  { name: 'New Moon', light: 0.0, cloudy: false },
  { name: 'Crescent Moon', light: 0.25, cloudy: false },
  { name: 'Half Moon', light: 0.5, cloudy: true },
  { name: 'Gibbous Moon', light: 0.75, cloudy: false },
  { name: 'Full Moon', light: 1.0, cloudy: false },
  { name: 'Waning Gibbous', light: 0.75, cloudy: true },
  { name: 'Waning Crescent', light: 0.25, cloudy: false },
];

// id, display name, seed cost, nights to ripen, sale price, glow colour,
// and the one-line trick that makes each herb worth planting.
export const CROPS = [
  {
    id: 'moonmint', name: 'Moonmint', cost: 2, nights: 2, price: 5,
    leaf: '#7fe0a8', glow: '#b8ffd9',
    tip: 'Quick and cheap. Plant early, harvest often.',
    moonBonus: false,
  },
  {
    id: 'nightsage', name: 'Night Sage', cost: 4, nights: 3, price: 10,
    leaf: '#9db8ff', glow: '#cdd9ff',
    tip: 'Steady silver leaves. Loves a watered bed.',
    moonBonus: false,
  },
  {
    id: 'dewberry', name: 'Dewberry', cost: 6, nights: 3, price: 14,
    leaf: '#ff9ecf', glow: '#ffc7e6',
    tip: 'Dew on its leaves doubles its night growth.',
    moonBonus: false, dewLover: true,
  },
  {
    id: 'starthy', name: 'Star Thyme', cost: 8, nights: 4, price: 20,
    leaf: '#ffe066', glow: '#fff3b0',
    tip: 'Slow, golden, and worth the wait.',
    moonBonus: false,
  },
  {
    id: 'glowcap', name: 'Glowcap', cost: 10, nights: 4, price: 26,
    leaf: '#8ef6ff', glow: '#d0fbff',
    tip: 'Only grows while the moon shines on it.',
    moonBonus: true,
  },
  {
    id: 'lunabloom', name: 'Lunabloom', cost: 15, nights: 5, price: 45,
    leaf: '#e6a8ff', glow: '#f6d8ff',
    tip: 'Rare. Harvest it on a Full Moon night for double coins.',
    moonBonus: true, fullMoonDouble: true,
  },
];

export function cropById(id) {
  return CROPS.find((crop) => crop.id === id) ?? null;
}

export function moonPhase(night) {
  return MOON_PHASES[Math.min(Math.max(night - 1, 0), MOON_PHASES.length - 1)];
}

// Growth points a crop gains in one night: water is the base, moonlight
// and dew add on top. A dry bed grows nothing.
export function growthTonight(crop, moisture, phase) {
  if (moisture <= 0) return 0;
  let growth = 1;
  if (moisture >= 2) growth += 1;
  if (!phase.cloudy && crop.moonBonus) growth += phase.light >= 0.75 ? 1 : 0;
  if (!phase.cloudy && phase.light >= 1) growth += 1;
  return growth;
}

// Sale value of a ripe crop, with the perfect-harvest and Full Moon bonuses.
export function salePrice(crop, perfect, fullMoonNight) {
  let price = crop.price;
  if (perfect) price = Math.round(price * (1 + PERFECT_BONUS));
  if (fullMoonNight && crop.fullMoonDouble) price *= 2;
  return price;
}
