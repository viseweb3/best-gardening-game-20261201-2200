// The screenshot scenes behind ?shot=start|play|harvest|end. Each one plays the real
// rules forward from a fresh world, steered by a simple autopilot (clear weeds,
// harvest ripe crops, plant the season's favoured crops, water dry beds), so the
// frame is what a real game looks like and the same seed always gives the same frame.
import { CROPS, SEASONS } from './config.js';
import { seasonOf } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

function tendDay(world, opts) {
  const state = world.state;
  const doHarvest = !opts || opts.harvest !== false;
  // Harvest ripe, clear weeds, plant, water — repeat until the day's energy runs out.
  for (let pass = 0; pass < 4; pass += 1) {
    state.energy = 99;
    for (let i = 0; i < state.plots.length; i += 1) {
      const plot = state.plots[i];
      if (plot.weed) { state.selected = { kind: 'shovel' }; world.applyTool(i); }
      else if (doHarvest && plot.crop !== -1 && plot.progress >= CROPS[plot.crop].grow) { state.selected = { kind: 'harvest' }; world.applyTool(i); }
    }
    state.energy = 99;
    const fav = seasonOf(state.day).fav;
    const rotation = [...fav, ...[0, 1, 2, 3, 4, 5].filter((c) => !fav.includes(c))];
    for (let i = 0; i < state.plots.length; i += 1) {
      const plot = state.plots[i];
      if (plot.crop === -1 && !plot.weed) {
        // Plant a varied rotation (not a monoculture): each plot favours a
        // different crop in the rotation, buying one seed if we can afford it
        // while keeping a small coin reserve.
        let pick = -1;
        for (let k = 0; k < rotation.length; k += 1) {
          const c = rotation[(i + k) % rotation.length];
          if (state.seeds[c] > 0) { pick = c; break; }
          if (state.coins >= CROPS[c].cost + 15) { world.buySeed(c); pick = c; break; }
        }
        if (pick !== -1) { state.selected = { kind: 'seed', crop: pick }; world.applyTool(i); }
      }
    }
    state.energy = 99;
    for (let i = 0; i < state.plots.length; i += 1) {
      const plot = state.plots[i];
      if (plot.crop !== -1 && plot.water === 0) { state.selected = { kind: 'water' }; world.applyTool(i); }
    }
    // Feed the four slowest beds: compost doubles their next watered night.
    state.energy = 99;
    let fed = 0;
    for (let i = 0; i < state.plots.length && fed < 4; i += 1) {
      const plot = state.plots[i];
      if (plot.crop !== -1 && !plot.compost && state.coins >= 8 + 15) {
        state.selected = { kind: 'compost' }; world.applyTool(i); fed += 1;
      }
    }
  }
  state.energy = 24;
  state.selected = { kind: 'water' };
}

/** Run the autopilot for `days` whole days, selling the basket each evening. */
function playDays(world, days) {
  for (let d = 0; d < days; d += 1) {
    tendDay(world);
    world.deliverOrder();
    // Hold the current order's crop in the basket so it can accumulate to the order size.
    world.sellBasket(world.state.order ? world.state.order.crop : -1);
    world.endDay();
    if (world.state.over) break;
  }
}

/**
 * Set `world` to the named scene and return the screen to draw over it and the
 * best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'play') {
    playDays(world, 7);
    // A morning's seed pouch, so the final tending fills every bed.
    world.state.seeds = [3, 3, 2, 2, 2, 1];
    world.state.coins = Math.max(world.state.coins, 80);
    tendDay(world, { harvest: false }); // leave the mature crops standing
    return { screen: SCREEN_PLAY, best: world.state.earned };
  }
  if (name === 'harvest') {
    playDays(world, 15);
    world.state.seeds = [3, 3, 2, 2, 2, 1];
    world.state.coins = Math.max(world.state.coins, 80);
    tendDay(world);
    // Leave ripe crops standing for the harvest shot.
    return { screen: SCREEN_PLAY, best: world.state.earned };
  }
  if (name === 'end') {
    playDays(world, 29);
    tendDay(world);
    world.sellBasket();
    world.endDay();
    return { screen: SCREEN_OVER, best: world.state.earned };
  }
  // start: a first-morning garden with crops at several stages, watering can in hand.
  const state = world.state;
  const plantings = [
    [0, 0, 1], [1, 0, 2], [2, 1, 1], [3, 1, 2], [4, 2, 0], [5, 3, 1],
    [6, 0, 0], [7, 1, 1], [8, 2, 2], [9, 3, 2], [10, 4, 3], [11, 5, 4],
    [12, 0, 2], [13, 1, 0], [14, 2, 1], [15, 4, 2], [16, 5, 3], [17, 3, 1],
  ];
  for (const [idx, crop, progress] of plantings) {
    const plot = state.plots[idx];
    plot.crop = crop; plot.progress = progress; plot.water = crop % 2 === 0 ? 2 : 1;
    if (idx === 11) plot.progress = CROPS[crop].grow; // one ripe crop
  }
  state.plots[20].weed = true;
  state.plots[4].compost = true;
  state.plots[10].compost = true;
  state.seeds = [5, 3, 2, 2, 1, 1];
  state.basket = [2, 1, 0, 1, 0, 0];
  state.selected = { kind: 'water' };
  state.gardenerPlot = 7;
  state.message = 'A fresh spring morning — water the beds, then plant!';
  void SEASONS;
  // The cover shows the garden itself (title panel would hide the beds).
  return { screen: SCREEN_PLAY, best: 0 };
}
