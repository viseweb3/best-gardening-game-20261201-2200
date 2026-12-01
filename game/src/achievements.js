// achievements.js — Milestone / achievement system for Sunpatch Garden.
//
// Achievements reward the gardener for milestones: the first harvest, the
// first 100 coins, planting ten beds, harvesting every crop type, and more.
// Each achievement pays a small coin bonus once and shows a toast in the HUD.
// The module is self-contained: it works on a plain state object passed in
// by the caller and keeps its own definition table, so it never imports any
// other game module.

export const ACHIEVEMENTS = [
  {
    id: 'first-harvest',
    name: 'First Harvest',
    description: 'Harvest your very first crop.',
    bonus: 20,
    check: (stats) => stats.totalHarvested >= 1,
  },
  {
    id: 'hundred-coins',
    name: 'Hundred Coins',
    description: 'Hold 100 coins at once.',
    bonus: 25,
    check: (stats) => stats.coins >= 100,
  },
  {
    id: 'ten-beds-planted',
    name: 'Full Hands',
    description: 'Have 10 beds planted at the same time.',
    bonus: 30,
    check: (stats) => stats.bedsPlanted >= 10,
  },
  {
    id: 'all-crops',
    name: 'Master Gardener',
    description: 'Harvest every crop type at least once.',
    bonus: 100,
    check: (stats) => stats.cropsHarvested.size >= 6,
  },
  {
    id: 'fifty-harvests',
    name: 'Bountiful Season',
    description: 'Harvest 50 crops in total.',
    bonus: 60,
    check: (stats) => stats.totalHarvested >= 50,
  },
  {
    id: 'weed-warrior',
    name: 'Weed Warrior',
    description: 'Pull 20 weeds.',
    bonus: 40,
    check: (stats) => stats.weedsPulled >= 20,
  },
  {
    id: 'rain-dancer',
    name: 'Rain Dancer',
    description: 'Let the rain water 10 beds for you.',
    bonus: 35,
    check: (stats) => stats.rainWatered >= 10,
  },
  {
    id: 'compost-friend',
    name: 'Compost Friend',
    description: 'Spread compost on 5 beds.',
    bonus: 30,
    check: (stats) => stats.compostUsed >= 5,
  },
];

export function newAchievementState() {
  return {
    unlocked: [],
    totalBonusEarned: 0,
  };
}

export function collectStats(state) {
  return {
    coins: state.coins || 0,
    totalHarvested: state.totalHarvested || 0,
    bedsPlanted: countPlantedBeds(state),
    cropsHarvested: new Set(state.cropsHarvested || []),
    weedsPulled: state.weedsPulled || 0,
    rainWatered: state.rainWatered || 0,
    compostUsed: state.compostUsed || 0,
  };
}

export function countPlantedBeds(state) {
  if (typeof state.bedsPlanted === 'number') return state.bedsPlanted;
  if (!Array.isArray(state.beds)) return 0;
  let planted = 0;
  for (const bed of state.beds) {
    if (bed && bed.crop) planted += 1;
  }
  return planted;
}

export function isUnlocked(achievementState, id) {
  return (achievementState.unlocked || []).includes(id);
}

export function unlockAchievement(state, achievementState, achievement) {
  if (isUnlocked(achievementState, achievement.id)) return null;
  achievementState.unlocked.push(achievement.id);
  achievementState.totalBonusEarned += achievement.bonus;
  state.coins = (state.coins || 0) + achievement.bonus;
  pushAchievementToast(state, achievement);
  return achievement;
}

export function pushAchievementToast(state, achievement) {
  if (!state.toasts) state.toasts = [];
  state.toasts.push({
    text: 'Achievement unlocked: ' + achievement.name + ' (+' + achievement.bonus + ' coins)',
    ttl: 300,
  });
  if (state.toasts.length > 5) state.toasts.shift();
}

export function checkAchievements(state, achievementState) {
  if (!state || !achievementState) return [];
  const stats = collectStats(state);
  const newlyUnlocked = [];
  for (const achievement of ACHIEVEMENTS) {
    if (isUnlocked(achievementState, achievement.id)) continue;
    if (!achievement.check(stats)) continue;
    const unlocked = unlockAchievement(state, achievementState, achievement);
    if (unlocked) newlyUnlocked.push(unlocked);
  }
  return newlyUnlocked;
}

export function recordHarvest(state, cropName) {
  state.totalHarvested = (state.totalHarvested || 0) + 1;
  if (!state.cropsHarvested) state.cropsHarvested = [];
  if (!state.cropsHarvested.includes(cropName)) state.cropsHarvested.push(cropName);
}

export function recordWeedPulled(state) {
  state.weedsPulled = (state.weedsPulled || 0) + 1;
}

export function recordRainWatered(state, count) {
  state.rainWatered = (state.rainWatered || 0) + (count || 1);
}

export function recordCompostUsed(state) {
  state.compostUsed = (state.compostUsed || 0) + 1;
}

export function achievementSummary(achievementState) {
  const unlocked = achievementState.unlocked || [];
  return {
    unlockedCount: unlocked.length,
    totalCount: ACHIEVEMENTS.length,
    totalBonusEarned: achievementState.totalBonusEarned || 0,
    names: unlocked.map((id) => {
      const found = ACHIEVEMENTS.find((a) => a.id === id);
      return found ? found.name : id;
    }),
  };
}

export function nextAchievementHint(achievementState, stats) {
  for (const achievement of ACHIEVEMENTS) {
    if (isUnlocked(achievementState, achievement.id)) continue;
    return achievement.name + ': ' + achievement.description;
  }
  return 'All achievements unlocked — you are a true Master Gardener!';
}
