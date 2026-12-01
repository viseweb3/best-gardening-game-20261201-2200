// Every tuning number, crop, season and colour in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below depends
// on the screen size. Sunpatch Garden is an original game: its crops, seasons and
// gardener are invented here, nothing is copied from a commercial gardening game.
export const FIELD = { width: 1280, height: 720 };

export const STEP = 1 / 60;

export const BEST_KEY = 'sunpatch-garden.best-coins';

// 4 beds x 6 plots = 24 plots. A bed is one wooden-framed row of soil.
export const GRID = { cols: 6, rows: 4, x: 28, y: 84, plotW: 126, plotH: 104, gapX: 8, gapY: 10 };

// Right sidebar and bottom toolbar rectangles (shared by render + input hit-testing).
export const SIDEBAR = { x: 856, y: 76, w: 400, h: 488 };
export const TOOLBAR = { x: 28, y: 580, w: 1228, h: 124 };
export const HUD = { x: 0, y: 0, w: 1280, h: 66 };

export const SEASONS = [
  { name: 'Spring', days: 10, fav: [0, 1], colour: '#7ec850', sky: '#bfe8a8' },
  { name: 'Summer', days: 10, fav: [2, 3], colour: '#f2b705', sky: '#ffe9a8' },
  { name: 'Autumn', days: 10, fav: [4, 5], colour: '#e07b39', sky: '#f6c89a' },
  { name: 'Winter', days: 10, fav: [], colour: '#7fb3d5', sky: '#d7e6f2' },
];
export const SEASON_LENGTH = 10;
export const FINAL_DAY = 30; // end of Autumn: the season finale
export const GOAL_COINS = 1000;

export const ENERGY_PER_DAY = 24;

// Compost: spread on a planted bed for 8 coins; that bed grows one extra
// step on its next watered night, then the compost is spent. It is the
// spend-coins-to-save-days choice: a slow crop can still make its season.
export const COMPOST_COST = 8;

// Crops: grow = days to maturity, cost = seed price, sell = base harvest price.
// Fav season pays +50% (the season's calendar shows which crops the season rewards).
export const CROPS = [
  { name: 'Sunpetal', grow: 2, cost: 6, sell: 9, seed: '#f7d154', plant: '#ffd93b', desc: 'Fast flower, 2 days' },
  { name: 'Moonbean', grow: 3, cost: 10, sell: 15, seed: '#b48be0', plant: '#9b6dd6', desc: 'Purple pods, 3 days' },
  { name: 'Golden Corn', grow: 4, cost: 14, sell: 22, seed: '#f2c94c', plant: '#e8a91c', desc: 'Tall & golden, 4 days' },
  { name: 'Ember Pepper', grow: 3, cost: 12, sell: 20, seed: '#e5534b', plant: '#d63c2f', desc: 'Hot & quick, 3 days' },
  { name: 'Cloudberry', grow: 4, cost: 16, sell: 26, seed: '#5b8def', plant: '#3f6fd8', desc: 'Blue berries, 4 days' },
  { name: 'Dew Melon', grow: 5, cost: 22, sell: 38, seed: '#4caf7d', plant: '#2f9e63', desc: 'Big & slow, 5 days' },
];

export const WEATHERS = [
  { name: 'Sunny', icon: '☀', water: 0 },
  { name: 'Cloudy', icon: '☁', water: 0 },
  { name: 'Rainy', icon: '☂', water: 1 },
];

export const PALETTE = {
  backdrop: '#8a6f4d',
  sky: '#cfe8b0',
  soilDry: '#b08954',
  soilWet: '#7a5230',
  soilRich: '#5d3d22',
  bedWood: '#8b5a2b',
  grass: '#69a84f',
  grassDark: '#4e8a3a',
  path: '#d9c08a',
  panel: '#fff8e7',
  panelEdge: '#c9a86a',
  text: '#3a2a18',
  muted: '#7a6248',
  coin: '#f2b705',
  water: '#3f8fd8',
  danger: '#c0392b',
  good: '#2e7d32',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
