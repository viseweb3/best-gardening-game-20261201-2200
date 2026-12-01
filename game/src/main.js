// Boot and the one loop: clicks and keys are read every frame, animation timers
// advance in fixed 1/60 s steps, and the renderer paints what is there. The game
// moves between four screens: title, play, paused and season finale.
//
// ?seed=N fixes the weather and order pattern. ?shot=start|play|harvest|end
// (with &seed=N) stages that scene instead of running the loop, paints it twice
// and sets window.__shotReady for a screenshot.
import { BEST_KEY, CROPS, GOAL_COINS, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_OVER, seasonOf } from './world.js';
import { ACTION_CONFIRM, ACTION_END_DAY, ACTION_MUTE, ACTION_PAUSE, ACTION_SELL, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, hitTest, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';
import { festivalForDay, startFestival, endFestival, updateFestivalEffects, drawFestivalEffects, festivalStatusLine } from './festival.js';
import { newAchievementState, checkAchievements, recordHarvest, recordWeedPulled, recordRainWatered, recordCompostUsed } from './achievements.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const festivalCtx = canvas.getContext('2d');
const achievementState = newAchievementState();
const harvestedCropNames = new Set();

function syncAchievementStats() {
  const state = world.state;
  state.totalHarvested = state.harvested;
  state.weedsPulled = state.weedsCleared;
  state.cropsHarvested = [...harvestedCropNames];
  let planted = 0;
  for (const plot of state.plots) if (plot.crop !== -1) planted += 1;
  state.bedsPlanted = planted;
}

function afterDayEnds() {
  const state = world.state;
  const season = seasonOf(state.day);
  const festival = festivalForDay(season.name, state.day);
  let festivalStarted = false;
  if (festival && !state.activeFestival) {
    startFestival(state, festival);
    state.message = festival.greeting + ' ' + festivalStatusLine(state);
    announce(state.message);
    festivalStarted = true;
  } else if (!festival && state.activeFestival) {
    endFestival(state);
  }
  if (state.weather === 2) {
    let watered = 0;
    for (const plot of state.plots) if (plot.crop !== -1) watered += 1;
    if (watered > 0) recordRainWatered(state, watered);
  }
  syncAchievementStats();
  const unlocked = checkAchievements(state, achievementState);
  if (unlocked.length > 0 && !festivalStarted) {
    announce('Achievement unlocked: ' + unlocked[0].name + ' (+' + unlocked[0].bonus + ' coins)!');
  }
}
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try { return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0; } catch { return 0; }
}
function saveBest(value) {
  try { window.localStorage.setItem(BEST_KEY, String(value)); } catch { /* storage can be off */ }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, { x: 0, y: 0, inside: false });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let screen = SCREEN_TITLE;
  let best = readBest();
  let muted = false;
  let accumulator = 0;
  let last = performance.now();

  function announce(message) { status.textContent = message; }

  const input = createInput(canvas, (key) => {
    if (screen !== SCREEN_PLAY) return;
    if (key.type === 'seed') world.state.selected = { kind: 'seed', crop: key.crop };
    else world.state.selected = { kind: key.tool };
  });

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce(`Playing Sunpatch Garden. Day 1 of 30. Earn ${GOAL_COINS} coins by the end of Autumn.`);
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.earned > best) { best = world.state.earned; saveBest(best); }
    announce(`Season finale. ${world.state.earned} coins earned. Best ${best}.`);
  }

  function handleClick(click) {
    const target = hitTest(click.x, click.y, world.state);
    if (!target) return;
    audio.unlock();
    if (target.type === 'plot') {
      const before = world.state.message;
      const plotBefore = world.state.plots[target.index];
      const cropBefore = plotBefore ? plotBefore.crop : -1;
      world.applyTool(target.index);
      if (world.state.message !== before) {
        if (world.state.lastAction === 'plant') audio.plant();
        else if (world.state.lastAction === 'compost') audio.plant();
        else if (world.state.lastAction === 'water') audio.water();
        else if (world.state.lastAction === 'harvest') audio.harvest();
        else audio.error();
        if (world.state.message.startsWith('Harvested ') && cropBefore >= 0) {
          const cropName = CROPS[cropBefore].name;
          harvestedCropNames.add(cropName);
          recordHarvest(world.state, cropName);
          syncAchievementStats();
          checkAchievements(world.state, achievementState);
        } else if (world.state.message === 'Cleared.') {
          recordWeedPulled(world.state);
          syncAchievementStats();
          checkAchievements(world.state, achievementState);
        } else if (world.state.message.startsWith('Composted ')) {
          recordCompostUsed(world.state);
          syncAchievementStats();
          checkAchievements(world.state, achievementState);
        }
        announce(world.state.message);
      }
    } else if (target.type === 'seed') {
      world.state.selected = { kind: 'seed', crop: target.crop };
      announce(`Selected ${target.crop} seeds. Click a plot to plant.`);
    } else if (target.type === 'buy') {
      if (world.buySeed(target.crop)) audio.coin(); else audio.error();
      announce(world.state.message);
    } else if (target.type === 'tool') {
      world.state.selected = { kind: target.tool };
      announce(`${target.tool} selected.`);
    } else if (target.type === 'order') {
      if (world.deliverOrder()) audio.coin(); else audio.error();
      announce(world.state.message);
    } else if (target.type === 'endday') {
      const events = world.endDay();
      audio.day();
      if (events & EVENT_OVER) endGame();
      announce(world.state.message);
      afterDayEnds();
    } else if (target.type === 'sell') {
      if (world.sellBasket() > 0) audio.coin(); else audio.error();
      announce(world.state.message);
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) { muted = audio.toggleMute(); announce(muted ? 'Sound off.' : 'Sound on.'); }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) { screen = SCREEN_PAUSED; announce('Paused.'); }
    else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) { screen = SCREEN_PLAY; announce('Playing.'); }
    else if (screen === SCREEN_PLAY) {
      if (actions & ACTION_END_DAY) {
        const events = world.endDay();
        audio.day();
        if (events & EVENT_OVER) endGame();
        announce(world.state.message);
        afterDayEnds();
      } else if (actions & ACTION_SELL) {
        if (world.sellBasket() > 0) audio.coin(); else audio.error();
        announce(world.state.message);
      }
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_PLAY) {
      for (const click of input.takeClicks()) handleClick(click);
      while (accumulator >= STEP) { world.step(STEP); accumulator -= STEP; }
    } else if (screen === SCREEN_TITLE) {
      input.takeClicks();
      while (accumulator >= STEP) { world.step(STEP); accumulator -= STEP; }
    } else {
      accumulator = 0;
      input.takeClicks();
    }
    renderer.draw(world.state, screen, best, input.mouse());
    updateFestivalEffects(world.state);
    drawFestivalEffects(festivalCtx, world.state);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) { screen = SCREEN_PAUSED; announce('Paused.'); }
  });

  announce('Sunpatch Garden. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
