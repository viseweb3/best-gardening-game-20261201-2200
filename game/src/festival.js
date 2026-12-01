// festival.js — Seasonal festival system for Sunpatch Garden.
//
// A festival happens once per season on a fixed day. During a festival the
// market posts special festival orders that pay a bonus, the garden throws
// fireworks and confetti on the canvas, and the HUD announces the event.
// The module is self-contained: every function takes a plain state object
// (the same shape the game already keeps: day, season, coins, inventory,
// toasts) and never reaches into other game modules.

export const FESTIVALS = [
  {
    id: 'spring-bloom',
    season: 'Spring',
    day: 8,
    name: 'Bloom Festival',
    greeting: 'The Bloom Festival is here! Petals drift over the garden.',
    bonusPercent: 25,
    orders: [
      { crop: 'Sunpetal', amount: 6, basePay: 90 },
      { crop: 'Dew Melon', amount: 3, basePay: 120 },
    ],
  },
  {
    id: 'summer-sun',
    season: 'Summer',
    day: 18,
    name: 'Sun Festival',
    greeting: 'The Sun Festival blazes! Golden Corn sells for a premium.',
    bonusPercent: 30,
    orders: [
      { crop: 'Golden Corn', amount: 8, basePay: 140 },
      { crop: 'Ember Pepper', amount: 4, basePay: 130 },
    ],
  },
  {
    id: 'autumn-harvest',
    season: 'Autumn',
    day: 28,
    name: 'Harvest Festival',
    greeting: 'The Harvest Festival arrives! The town feasts on your crops.',
    bonusPercent: 40,
    orders: [
      { crop: 'Moonbean', amount: 6, basePay: 150 },
      { crop: 'Cloudberry', amount: 5, basePay: 160 },
      { crop: 'Golden Corn', amount: 6, basePay: 120 },
    ],
  },
];

export function festivalForDay(season, day) {
  for (const festival of FESTIVALS) {
    if (festival.season === season && festival.day === day) return festival;
  }
  return null;
}

export function isFestivalDay(state) {
  if (!state || !state.season || typeof state.day !== 'number') return null;
  return festivalForDay(state.season, state.day);
}

export function festivalOrderPay(order, festival) {
  const bonus = Math.round((order.basePay * festival.bonusPercent) / 100);
  return order.basePay + bonus;
}

export function startFestival(state, festival) {
  if (!state) return null;
  state.activeFestival = festival;
  state.festivalOrders = festival.orders.map((order) => ({
    crop: order.crop,
    amount: order.amount,
    pay: festivalOrderPay(order, festival),
    filled: false,
  }));
  state.festivalFireworks = [];
  state.festivalConfetti = [];
  pushToast(state, festival.greeting);
  pushToast(state, festival.name + ': special orders pay +' + festival.bonusPercent + '%!');
  return festival;
}

export function fillFestivalOrder(state, orderIndex) {
  const order = state.festivalOrders && state.festivalOrders[orderIndex];
  if (!order || order.filled) return 0;
  const have = (state.harvest && state.harvest[order.crop]) || 0;
  if (have < order.amount) return 0;
  state.harvest[order.crop] = have - order.amount;
  state.coins = (state.coins || 0) + order.pay;
  order.filled = true;
  pushToast(state, 'Festival order filled: +' + order.pay + ' coins!');
  spawnConfettiBurst(state, 24);
  return order.pay;
}

export function pushToast(state, text) {
  if (!state.toasts) state.toasts = [];
  state.toasts.push({ text, ttl: 240 });
  if (state.toasts.length > 5) state.toasts.shift();
}

export function spawnConfettiBurst(state, count) {
  if (!state.festivalConfetti) state.festivalConfetti = [];
  const colors = ['#ff5d8f', '#ffd23f', '#3fd68c', '#4d9fff', '#c77dff'];
  for (let i = 0; i < count; i += 1) {
    state.festivalConfetti.push({
      x: 80 + Math.random() * 480,
      y: 40 + Math.random() * 120,
      vx: (Math.random() - 0.5) * 2.4,
      vy: 0.6 + Math.random() * 1.6,
      color: colors[i % colors.length],
      size: 3 + Math.random() * 4,
      life: 90 + Math.floor(Math.random() * 60),
    });
  }
}

export function spawnFirework(state) {
  if (!state.festivalFireworks) state.festivalFireworks = [];
  const colors = ['#ffd23f', '#ff5d8f', '#7dd3fc', '#fda4af'];
  const cx = 120 + Math.random() * 400;
  const cy = 50 + Math.random() * 90;
  const sparks = [];
  for (let i = 0; i < 18; i += 1) {
    const angle = (i / 18) * Math.PI * 2;
    const speed = 1.2 + Math.random() * 1.8;
    sparks.push({ dx: Math.cos(angle) * speed, dy: Math.sin(angle) * speed });
  }
  state.festivalFireworks.push({ x: cx, y: cy, color: colors[Math.floor(Math.random() * colors.length)], sparks, life: 45 });
}

export function updateFestivalEffects(state) {
  if (!state.activeFestival) return;
  if (Math.random() < 0.02) spawnFirework(state);
  for (const firework of state.festivalFireworks || []) firework.life -= 1;
  state.festivalFireworks = (state.festivalFireworks || []).filter((f) => f.life > 0);
  for (const piece of state.festivalConfetti || []) {
    piece.x += piece.vx;
    piece.y += piece.vy;
    piece.vy += 0.02;
    piece.life -= 1;
  }
  state.festivalConfetti = (state.festivalConfetti || []).filter((p) => p.life > 0);
}

export function drawFestivalEffects(ctx, state) {
  if (!ctx || !state.activeFestival) return;
  for (const firework of state.festivalFireworks || []) {
    ctx.fillStyle = firework.color;
    for (const spark of firework.sparks) {
      const age = 45 - firework.life;
      ctx.fillRect(firework.x + spark.dx * age, firework.y + spark.dy * age, 3, 3);
    }
  }
  for (const piece of state.festivalConfetti || []) {
    ctx.fillStyle = piece.color;
    ctx.fillRect(piece.x, piece.y, piece.size, piece.size * 0.6);
  }
}

export function endFestival(state) {
  if (!state || !state.activeFestival) return;
  const done = (state.festivalOrders || []).filter((o) => o.filled).length;
  const total = (state.festivalOrders || []).length;
  pushToast(state, state.activeFestival.name + ' ends — ' + done + '/' + total + ' festival orders filled.');
  state.activeFestival = null;
  state.festivalOrders = [];
  state.festivalFireworks = [];
  state.festivalConfetti = [];
}

export function festivalStatusLine(state) {
  if (!state || !state.activeFestival) return '';
  const remaining = (state.festivalOrders || []).filter((o) => !o.filled).length;
  return state.activeFestival.name + ' today! ' + remaining + ' special order(s) left.';
}

export function nextFestivalAfter(season, day) {
  const order = ['Spring', 'Summer', 'Autumn'];
  const seasonIndex = order.indexOf(season);
  for (const festival of FESTIVALS) {
    const festivalSeasonIndex = order.indexOf(festival.season);
    if (festivalSeasonIndex > seasonIndex) return festival;
    if (festivalSeasonIndex === seasonIndex && festival.day > day) return festival;
  }
  return null;
}

export function daysUntilFestival(season, day) {
  const upcoming = nextFestivalAfter(season, day);
  if (!upcoming) return -1;
  const order = ['Spring', 'Summer', 'Autumn'];
  const seasonIndex = order.indexOf(season);
  const festivalSeasonIndex = order.indexOf(upcoming.season);
  return (festivalSeasonIndex - seasonIndex) * 10 + (upcoming.day - day);
}

export function festivalBannerText(state) {
  if (state.activeFestival) return festivalStatusLine(state);
  const seasonName = state.seasonName || 'Spring';
  const upcoming = nextFestivalAfter(seasonName, state.day || 1);
  if (!upcoming) return 'No more festivals this year — make the most of Autumn!';
  const daysLeft = daysUntilFestival(seasonName, state.day || 1);
  return upcoming.name + ' in ' + daysLeft + ' day' + (daysLeft === 1 ? '' : 's') + ' — stock up on ' + upcoming.orders[0].crop + '!';
}

export function festivalShopDiscount(festival) {
  if (!festival) return 0;
  return Math.min(50, festival.bonusPercent);
}

export function discountedSeedPrice(basePrice, festival) {
  const discount = festivalShopDiscount(festival);
  if (discount <= 0) return basePrice;
  return Math.max(1, Math.round(basePrice * (100 - discount) / 100));
}

export function clearFestivalVisuals(state) {
  if (!state) return;
  state.festivalFireworks = [];
  state.festivalConfetti = [];
}

export function festivalOrderProgress(state) {
  const orders = state.festivalOrders || [];
  const filled = orders.filter((order) => order.filled).length;
  return { filled, total: orders.length, complete: orders.length > 0 && filled === orders.length };
}
