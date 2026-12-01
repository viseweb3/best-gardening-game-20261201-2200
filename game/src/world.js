// The game's rules and state, with no drawing and no browser in it: 24 soil plots,
// six crops on different schedules, water that carries between days, weeds, weather,
// a market order, seed buying and basket selling. step() only advances animation
// timers; days advance through endDay(). Nothing here allocates after createWorld.
import { COMPOST_COST, CROPS, ENERGY_PER_DAY, FINAL_DAY, GRID, SEASONS, SEASON_LENGTH, WEATHERS } from './config.js';

export const EVENT_HARVEST = 1;
export const EVENT_DAY = 2;
export const EVENT_OVER = 4;
export const EVENT_ORDER = 8;

export function seasonOf(day) {
  return SEASONS[Math.min(3, Math.floor((day - 1) / SEASON_LENGTH))];
}
export function dayInSeason(day) {
  return ((day - 1) % SEASON_LENGTH) + 1;
}
export function sellPrice(cropIndex, day) {
  const crop = CROPS[cropIndex];
  const fav = seasonOf(day).fav.includes(cropIndex);
  return fav ? Math.round(crop.sell * 1.5) : crop.sell;
}

export function createWorld(random) {
  const plots = [];
  for (let i = 0; i < GRID.cols * GRID.rows; i += 1) {
    plots.push({ crop: -1, progress: 0, water: 0, weed: false, rich: false, compost: false, flash: 0 });
  }
  const state = {
    plots, day: 1, coins: 40, energy: ENERGY_PER_DAY,
    seeds: [4, 2, 0, 0, 0, 0], basket: [0, 0, 0, 0, 0, 0],
    weather: 0, forecast: [0, 1, 2], selected: { kind: 'water' },
    harvested: 0, earned: 0, ordersDone: 0, weedsCleared: 0,
    order: null, message: 'Welcome to Sunpatch Garden!', anim: 0, over: false,
    gardenerPlot: 7, lastAction: '', lastPlot: -1, splash: 0,
  };

  function makeOrder() {
    const season = seasonOf(state.day);
    const pool = season.fav.length ? season.fav : [0, 1, 2, 3, 4, 5];
    const crop = pool[Math.floor(random() * pool.length)];
    const qty = 3 + Math.floor(random() * 3);
    const due = Math.min(FINAL_DAY, state.day + 4 + Math.floor(random() * 3));
    const reward = Math.round(sellPrice(crop, state.day) * qty * 0.6) + 10;
    state.order = { crop, qty, due, reward, done: false };
  }

  function reset() {
    for (const p of plots) { p.crop = -1; p.progress = 0; p.water = 0; p.weed = false; p.rich = false; p.compost = false; p.flash = 0; }
    state.day = 1; state.coins = 40; state.energy = ENERGY_PER_DAY;
    state.seeds = [4, 2, 0, 0, 0, 0]; state.basket = [0, 0, 0, 0, 0, 0];
    state.weather = 0; state.forecast = [0, 1, 2];
    state.selected = { kind: 'water' };
    state.harvested = 0; state.earned = 0; state.ordersDone = 0; state.weedsCleared = 0;
    state.order = null; state.message = 'Welcome to Sunpatch Garden!';
    state.anim = 0; state.over = false; state.gardenerPlot = 7; state.lastAction = ''; state.lastPlot = -1; state.splash = 0;
    rollWeather();
    makeOrder();
  }

  function rollWeather() {
    const r = random();
    state.weather = r < 0.5 ? 0 : r < 0.75 ? 1 : 2;
    state.forecast = [state.weather];
    for (let i = 0; i < 2; i += 1) {
      const q = random();
      state.forecast.push(q < 0.5 ? 0 : q < 0.75 ? 1 : 2);
    }
  }

  function plotAt(x, y) {
    for (let row = 0; row < GRID.rows; row += 1) {
      for (let col = 0; col < GRID.cols; col += 1) {
        const px = GRID.x + col * (GRID.plotW + GRID.gapX);
        const py = GRID.y + row * (GRID.plotH + GRID.gapY);
        if (x >= px && x < px + GRID.plotW && y >= py && y < py + GRID.plotH) return row * GRID.cols + col;
      }
    }
    return -1;
  }

  // Apply the selected tool to a plot. Returns a short message, or '' when nothing happened.
  function applyTool(index) {
    const plot = plots[index];
    if (!plot || state.over) return '';
    if (state.energy <= 0) { state.message = 'Out of energy — end the day (N) to rest.'; return state.message; }
    const sel = state.selected;
    state.gardenerPlot = index; state.lastPlot = index;
    if (sel.kind === 'seed') {
      const c = sel.crop;
      if (plot.crop !== -1) { state.message = 'That plot is already planted.'; return state.message; }
      if (plot.weed) { state.message = 'Clear the weeds first (shovel).'; return state.message; }
      if (state.seeds[c] <= 0) { state.message = `No ${CROPS[c].name} seeds — buy some in the seed list.`; return state.message; }
      state.seeds[c] -= 1; plot.crop = c; plot.progress = 0; plot.water = 0;
      state.energy -= 1; state.lastAction = 'plant'; state.message = `Planted ${CROPS[c].name}.`;
      return state.message;
    }
    if (sel.kind === 'water') {
      if (plot.crop === -1) { state.message = 'Nothing planted here to water.'; return state.message; }
      if (plot.water >= 2) { state.message = 'This soil is soaked already.'; return state.message; }
      plot.water = 2; plot.flash = 1; state.energy -= 1; state.splash = 0.6;
      state.lastAction = 'water'; state.message = 'Watered — soil stays damp into tomorrow.';
      return state.message;
    }
    if (sel.kind === 'compost') {
      if (plot.crop === -1) { state.message = 'Compost feeds a planted bed — plant something first.'; return state.message; }
      if (plot.compost) { state.message = 'This bed is already composted.'; return state.message; }
      if (state.coins < COMPOST_COST) { state.message = `Not enough coins for compost (${COMPOST_COST}c).`; return state.message; }
      state.coins -= COMPOST_COST; plot.compost = true; plot.flash = 1;
      state.energy -= 1; state.lastAction = 'compost'; state.message = 'Composted — this bed grows double on its next watered night.';
      return state.message;
    }
    if (sel.kind === 'harvest') {
      if (plot.crop === -1) { state.message = 'Nothing to harvest here.'; return state.message; }
      if (plot.progress < CROPS[plot.crop].grow) { state.message = `${CROPS[plot.crop].name} is not ripe yet.`; return state.message; }
      const c = plot.crop;
      state.basket[c] += 1; state.harvested += 1;
      plot.crop = -1; plot.progress = 0; plot.water = 0; plot.rich = true; plot.compost = false; plot.flash = 1;
      state.energy -= 1; state.lastAction = 'harvest'; state.message = `Harvested ${CROPS[c].name} — into the basket!`;
      return state.message;
    }
    if (sel.kind === 'shovel') {
      if (!plot.weed && plot.crop === -1) { state.message = 'Nothing to clear here.'; return state.message; }
      if (plot.weed) { plot.weed = false; state.weedsCleared += 1; }
      else { plot.crop = -1; plot.progress = 0; plot.water = 0; plot.compost = false; }
      state.energy -= 1; state.lastAction = 'shovel'; state.message = 'Cleared.';
      return state.message;
    }
    return '';
  }

  function buySeed(crop) {
    if (state.coins < CROPS[crop].cost) { state.message = 'Not enough coins for that seed.'; return false; }
    state.coins -= CROPS[crop].cost; state.seeds[crop] += 1;
    state.message = `Bought 1 ${CROPS[crop].name} seed for ${CROPS[crop].cost} coins.`;
    return true;
  }

  function sellBasket(keepCrop) {
    let total = 0; let count = 0;
    for (let c = 0; c < 6; c += 1) {
      if (c === keepCrop) continue;
      if (state.basket[c] > 0) { total += state.basket[c] * sellPrice(c, state.day); count += state.basket[c]; state.basket[c] = 0; }
    }
    if (count === 0) { state.message = 'Basket is empty — harvest something first.'; return 0; }
    state.coins += total; state.earned += total;
    state.message = `Sold ${count} crops for ${total} coins!`;
    return total;
  }

  function deliverOrder() {
    const o = state.order;
    if (!o || o.done) return false;
    if (state.basket[o.crop] < o.qty) { state.message = `Order needs ${o.qty} ${CROPS[o.crop].name} in the basket.`; return false; }
    state.basket[o.crop] -= o.qty; state.coins += o.reward; state.earned += o.reward;
    o.done = true; state.ordersDone += 1;
    state.message = `Order delivered! +${o.reward} coins.`;
    return true;
  }

  function endDay() {
    if (state.over) return EVENT_OVER;
    let grew = 0;
    for (const plot of plots) {
      if (plot.crop !== -1) {
        if (plot.weed) { /* weeds choke growth */ }
        else if (plot.water > 0) {
          plot.progress += 1; grew += 1;
          // Compost is spent on the first watered night after spreading:
          // one extra step of growth, then the bed is plain soil again.
          if (plot.compost) { plot.progress += 1; grew += 1; plot.compost = false; }
        }
        // Rich soil (just harvested) holds its water an extra day.
        if (plot.rich) plot.rich = false;
        else plot.water = Math.max(0, plot.water - 1);
        if (random() < 0.08 && !plot.weed) plot.weed = true;
      } else if (random() < 0.03) plot.weed = true;
    }
    // Rain waters every planted plot.
    if (state.weather === 2) for (const plot of plots) if (plot.crop !== -1) plot.water = Math.min(2, plot.water + 1);
    state.day += 1; state.energy = ENERGY_PER_DAY; state.splash = 0;
    rollWeather();
    if (state.order && !state.order.done && state.day > state.order.due) makeOrder();
    else if (state.order && state.order.done) makeOrder();
    if (state.day > FINAL_DAY) {
      state.day = FINAL_DAY; state.over = true; state.message = 'Season finale!';
      return EVENT_DAY | EVENT_OVER;
    }
    state.message = state.weather === 2 ? `Day ${state.day} — rain is watering the beds!` : `Day ${state.day} — ${grew} crops grew overnight.`;
    return EVENT_DAY;
  }

  function step(dt) {
    state.anim += dt;
    if (state.splash > 0) state.splash = Math.max(0, state.splash - dt);
    for (const plot of plots) if (plot.flash > 0) plot.flash = Math.max(0, plot.flash - dt * 2);
  }

  reset();
  return { state, reset, step, plotAt, applyTool, buySeed, sellBasket, deliverOrder, endDay };
}
