// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred. All art is procedural canvas
// drawing — no images, no network. The beds are the hero; the HUD carries the
// season calendar, the sidebar the seed + harvest inventories, the toolbar the
// tools, and a small gardener holding a watering can stands by the selected plot.
import { COMPOST_COST, CROPS, FIELD, FONT, GOAL_COINS, GRID, PALETTE, SEASONS, SEASON_LENGTH, SIDEBAR, TOOLBAR, WEATHERS } from './config.js';
import { dayInSeason, seasonOf, sellPrice } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

export function seedRowRect(i) { return { x: 868, y: 104 + i * 48, w: 376, h: 44 }; }
export function buyRect(i) { return { x: 1180, y: 110 + i * 48, w: 64, h: 32 }; }
export function orderRect() { return { x: 868, y: 478, w: 376, h: 74 }; }
export function toolRect(kind) {
  const x = kind === 'water' ? 40 : kind === 'harvest' ? 148 : kind === 'shovel' ? 256 : 364;
  return { x, y: 592, w: 100, h: 64 };
}
export function seedPacketRect(i) { return { x: 480 + i * 66, y: 588, w: 60, h: 84 }; }
export function endDayRect() { return { x: 880, y: 592, w: 150, h: 64 }; }
export function sellRect() { return { x: 1044, y: 592, w: 110, h: 64 }; }

/** Map a logical click to a game action, or null when it hit nothing clickable. */
export function hitTest(x, y, state) {
  const plot = plotAtPoint(x, y);
  if (plot >= 0) return { type: 'plot', index: plot };
  for (let i = 0; i < 6; i += 1) {
    const b = buyRect(i);
    if (x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h) return { type: 'buy', crop: i };
    const r = seedRowRect(i);
    if (x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h) return { type: 'seed', crop: i };
    const p = seedPacketRect(i);
    if (x >= p.x && x < p.x + p.w && y >= p.y && y < p.y + p.h) return { type: 'seed', crop: i };
  }
  for (const kind of ['water', 'harvest', 'shovel', 'compost']) {
    const r = toolRect(kind);
    if (x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h) return { type: 'tool', tool: kind };
  }
  const o = orderRect();
  if (x >= o.x && x < o.x + o.w && y >= o.y && y < o.y + o.h) return { type: 'order' };
  const e = endDayRect();
  if (x >= e.x && x < e.x + e.w && y >= e.y && y < e.y + e.h) return { type: 'endday' };
  const s = sellRect();
  if (x >= s.x && x < s.x + s.w && y >= s.y && y < s.y + s.h) return { type: 'sell' };
  return null;
}

function plotAtPoint(x, y) {
  for (let row = 0; row < GRID.rows; row += 1) {
    for (let col = 0; col < GRID.cols; col += 1) {
      const px = GRID.x + col * (GRID.plotW + GRID.gapX);
      const py = GRID.y + row * (GRID.plotH + GRID.gapY);
      if (x >= px && x < px + GRID.plotW && y >= py && y < py + GRID.plotH) return row * GRID.cols + col;
    }
  }
  return -1;
}

function inRect(x, y, r) { return x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h; }

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width; canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, bold) {
    const key = size + (bold ? 'b' : '');
    if (!fonts.has(key)) fonts.set(key, `${bold ? '700 ' : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.fillText(value, x, y);
  }
  function roundRect(x, y, w, h, r) {
    context.beginPath();
    context.moveTo(x + r, y);
    context.arcTo(x + w, y, x + w, y + h, r);
    context.arcTo(x + w, y + h, x, y + h, r);
    context.arcTo(x, y + h, x, y, r);
    context.arcTo(x, y, x + w, y, r);
    context.closePath();
  }
  function panel(x, y, w, h) {
    context.fillStyle = PALETTE.panel;
    roundRect(x, y, w, h, 10); context.fill();
    context.strokeStyle = PALETTE.panelEdge; context.lineWidth = 2; context.stroke();
  }

  function drawCrop(plot, cx, baseY, t) {
    const crop = CROPS[plot.crop];
    const r = plot.progress / crop.grow;
    const ready = plot.progress >= crop.grow;
    const sway = Math.sin(t * 2 + plot.crop * 1.7 + cx * 0.01) * 2;
    context.strokeStyle = '#3e7d2e'; context.lineWidth = 4; context.lineCap = 'round';
    if (r < 0.34) {
      // Sprout: two small leaves.
      context.beginPath(); context.moveTo(cx, baseY); context.quadraticCurveTo(cx - 8, baseY - 12, cx - 14, baseY - 14); context.stroke();
      context.beginPath(); context.moveTo(cx, baseY); context.quadraticCurveTo(cx + 8, baseY - 12, cx + 14, baseY - 14); context.stroke();
      context.fillStyle = '#69a84f';
      context.beginPath(); context.ellipse(cx - 13, baseY - 15, 7, 4, -0.5, 0, Math.PI * 2); context.fill();
      context.beginPath(); context.ellipse(cx + 13, baseY - 15, 7, 4, 0.5, 0, Math.PI * 2); context.fill();
      return;
    }
    const h = ready ? 46 : 26 + r * 20;
    context.beginPath(); context.moveTo(cx, baseY); context.quadraticCurveTo(cx + sway, baseY - h / 2, cx + sway, baseY - h); context.stroke();
    context.fillStyle = '#4e8a3a';
    for (const side of [-1, 1]) {
      context.beginPath(); context.ellipse(cx + side * 12 + sway / 2, baseY - h * 0.55, 11, 5, side * 0.6, 0, Math.PI * 2); context.fill();
    }
    const topX = cx + sway, topY = baseY - h;
    if (plot.crop === 0) { // Sunpetal: yellow petals
      context.fillStyle = crop.plant;
      for (let i = 0; i < 6; i += 1) {
        const a = (i / 6) * Math.PI * 2 + t * 0.2;
        context.beginPath(); context.ellipse(topX + Math.cos(a) * 9, topY + Math.sin(a) * 9, 6, 4, a, 0, Math.PI * 2); context.fill();
      }
      context.fillStyle = '#b45309'; context.beginPath(); context.arc(topX, topY, 5, 0, Math.PI * 2); context.fill();
    } else if (plot.crop === 1) { // Moonbean: hanging purple pods
      context.fillStyle = crop.plant;
      for (const dx of [-8, 0, 8]) { context.beginPath(); context.ellipse(topX + dx, topY + 10, 4, 9, 0, 0, Math.PI * 2); context.fill(); }
    } else if (plot.crop === 2) { // Golden Corn: tall stalk + yellow cob
      context.strokeStyle = '#3e7d2e'; context.lineWidth = 5;
      context.beginPath(); context.moveTo(cx, baseY); context.lineTo(cx + sway, baseY - 58); context.stroke();
      context.fillStyle = crop.plant;
      roundRect(topX - 6, topY - 6, 12, 26, 5); context.fill();
      context.fillStyle = '#69a84f';
      context.beginPath(); context.ellipse(topX - 10, topY + 4, 5, 12, -0.4, 0, Math.PI * 2); context.fill();
    } else if (plot.crop === 3) { // Ember Pepper: red peppers
      context.fillStyle = crop.plant;
      for (const dx of [-9, 9]) { context.beginPath(); context.ellipse(topX + dx, topY + 8, 5, 10, dx > 0 ? 0.3 : -0.3, 0, Math.PI * 2); context.fill(); }
    } else if (plot.crop === 4) { // Cloudberry: blue berries
      context.fillStyle = crop.plant;
      for (const [dx, dy] of [[-8, 2], [6, -2], [0, 8]]) { context.beginPath(); context.arc(topX + dx, topY + dy, 5, 0, Math.PI * 2); context.fill(); }
      context.fillStyle = '#cfe0ff';
      context.beginPath(); context.arc(topX - 6, topY, 1.5, 0, Math.PI * 2); context.fill();
    } else { // Dew Melon: one big green melon
      context.fillStyle = crop.plant;
      context.beginPath(); context.arc(cx + 14, baseY - 10, 13, 0, Math.PI * 2); context.fill();
      context.strokeStyle = '#1e6b41'; context.lineWidth = 2;
      context.beginPath(); context.arc(cx + 14, baseY - 10, 8, 0, Math.PI * 2); context.stroke();
    }
    if (ready) {
      context.fillStyle = '#f2b705';
      for (const [dx, dy] of [[-20, -34], [20, -28], [0, -52]]) {
        context.beginPath(); context.arc(topX + dx, topY + dy, 2.5, 0, Math.PI * 2); context.fill();
      }
      text('READY', cx, baseY - 58, 11, '#8a5a00', 'center', true);
    }
  }

  function drawGardener(state) {
    const plot = state.plots[state.gardenerPlot] || state.plots[7];
    const col = state.gardenerPlot % GRID.cols, row = Math.floor(state.gardenerPlot / GRID.cols);
    const px = GRID.x + col * (GRID.plotW + GRID.gapX);
    const py = GRID.y + row * (GRID.plotH + GRID.gapY);
    const gx = px + GRID.plotW - 26, gy = py + GRID.plotH - 6;
    const t = state.anim;
    // Straw hat
    context.fillStyle = '#e8c85a';
    context.beginPath(); context.ellipse(gx, gy - 46, 16, 5, 0, 0, Math.PI * 2); context.fill();
    context.beginPath(); context.arc(gx, gy - 48, 9, Math.PI, 0); context.fill();
    // Head + apron body
    context.fillStyle = '#f2c9a0'; context.beginPath(); context.arc(gx, gy - 38, 8, 0, Math.PI * 2); context.fill();
    context.fillStyle = '#4a7ec2'; roundRect(gx - 10, gy - 30, 20, 26, 6); context.fill();
    context.fillStyle = '#fff8e7'; roundRect(gx - 7, gy - 28, 14, 18, 4); context.fill();
    // Legs
    context.strokeStyle = '#5b4636'; context.lineWidth = 5; context.lineCap = 'round';
    context.beginPath(); context.moveTo(gx - 4, gy - 4); context.lineTo(gx - 5, gy + 8); context.stroke();
    context.beginPath(); context.moveTo(gx + 4, gy - 4); context.lineTo(gx + 5, gy + 8); context.stroke();
    // Arm + watering can in hand
    const tilt = state.lastAction === 'water' && state.splash > 0 ? -0.5 : -0.15;
    context.save(); context.translate(gx - 10, gy - 22); context.rotate(tilt);
    context.fillStyle = '#3f8fd8'; roundRect(-16, -6, 18, 12, 4); context.fill();
    context.fillStyle = '#2f6fb0'; context.fillRect(2, -3, 12, 4);
    context.strokeStyle = '#2f6fb0'; context.lineWidth = 3;
    context.beginPath(); context.arc(-16, 0, 7, Math.PI / 2, Math.PI * 1.5); context.stroke();
    context.restore();
    if (state.splash > 0) {
      context.fillStyle = '#7ec8f2';
      for (let i = 0; i < 5; i += 1) {
        const dx = 18 + i * 7, dy = -14 + ((i * 13) % 18);
        context.beginPath(); context.arc(gx - 22 + dx, gy - 22 + dy, 2.5, 0, Math.PI * 2); context.fill();
      }
    }
    void plot;
  }

  function drawGarden(state, mouse) {
    const season = seasonOf(state.day);
    context.fillStyle = season.sky; context.fillRect(0, 66, 1280, 514);
    // Grass + path
    context.fillStyle = PALETTE.grass; context.fillRect(0, 66, 1280, 514);
    context.fillStyle = PALETTE.path; context.fillRect(20, 568, 816, 12);
    // Beds
    for (let row = 0; row < GRID.rows; row += 1) {
      for (let col = 0; col < GRID.cols; col += 1) {
        const idx = row * GRID.cols + col;
        const plot = state.plots[idx];
        const px = GRID.x + col * (GRID.plotW + GRID.gapX);
        const py = GRID.y + row * (GRID.plotH + GRID.gapY);
        context.fillStyle = PALETTE.bedWood; roundRect(px - 4, py - 4, GRID.plotW + 8, GRID.plotH + 8, 8); context.fill();
        context.fillStyle = plot.rich ? PALETTE.soilRich : plot.water > 0 ? PALETTE.soilWet : PALETTE.soilDry;
        roundRect(px, py, GRID.plotW, GRID.plotH, 6); context.fill();
        if (plot.flash > 0) { context.fillStyle = `rgba(255,255,255,${plot.flash * 0.35})`; roundRect(px, py, GRID.plotW, GRID.plotH, 6); context.fill(); }
        // Furrows
        context.strokeStyle = 'rgba(0,0,0,0.12)'; context.lineWidth = 2;
        for (const fy of [py + 26, py + 52, py + 78]) { context.beginPath(); context.moveTo(px + 6, fy); context.lineTo(px + GRID.plotW - 6, fy); context.stroke(); }
        if (plot.weed) {
          context.strokeStyle = '#2f6b1e'; context.lineWidth = 3;
          for (const dx of [-14, 0, 14]) {
            context.beginPath(); context.moveTo(px + GRID.plotW / 2 + dx, py + GRID.plotH - 12);
            context.lineTo(px + GRID.plotW / 2 + dx - 5, py + GRID.plotH - 34); context.stroke();
            context.beginPath(); context.moveTo(px + GRID.plotW / 2 + dx, py + GRID.plotH - 12);
            context.lineTo(px + GRID.plotW / 2 + dx + 5, py + GRID.plotH - 30); context.stroke();
          }
          context.fillStyle = '#c0392b'; context.beginPath(); context.arc(px + GRID.plotW - 14, py + 14, 8, 0, Math.PI * 2); context.fill();
          text('✕', px + GRID.plotW - 14, py + 18, 11, '#fff', 'center', true);
        } else if (plot.crop !== -1) {
          drawCrop(plot, px + GRID.plotW / 2 - 6, py + GRID.plotH - 14, state.anim);
          // Growth pips
          const crop = CROPS[plot.crop];
          for (let i = 0; i < crop.grow; i += 1) {
            context.fillStyle = i < plot.progress ? '#2e7d32' : 'rgba(255,255,255,0.55)';
            context.beginPath(); context.arc(px + 14 + i * 12, py + 14, 4, 0, Math.PI * 2); context.fill();
          }
        } else if (plot.water === 0) {
          context.strokeStyle = 'rgba(90,50,20,0.5)'; context.lineWidth = 2;
          context.beginPath(); context.moveTo(px + 30, py + 40); context.lineTo(px + 44, py + 54); context.lineTo(px + 38, py + 66); context.stroke();
        }
        if (plot.water > 0 && plot.crop !== -1) {
          context.fillStyle = PALETTE.water;
          for (let i = 0; i < plot.water; i += 1) {
            context.beginPath(); context.arc(px + GRID.plotW - 14 - i * 14, py + 14, 5, 0, Math.PI * 2); context.fill();
          }
        }
        if (plot.compost) {
          // A composted bed shows a dark mound with a gold star: it will
          // grow one extra step on its next watered night.
          context.fillStyle = '#6d4c2f';
          context.beginPath(); context.arc(px + GRID.plotW - 14, py + GRID.plotH - 14, 8, 0, Math.PI * 2); context.fill();
          text('✦', px + GRID.plotW - 14, py + GRID.plotH - 10, 11, '#ffe9a8', 'center', true);
        }
        if (mouse && mouse.inside && plotAtPoint(mouse.x, mouse.y) === idx) {
          context.strokeStyle = '#fff'; context.lineWidth = 3; roundRect(px, py, GRID.plotW, GRID.plotH, 6); context.stroke();
        }
      }
    }
    drawGardener(state);
    // Watering-can cursor hint when the can is selected
    if (mouse && mouse.inside && state.selected.kind === 'water') {
      context.fillStyle = 'rgba(63,143,216,0.9)';
      context.font = '20px ' + FONT; context.textAlign = 'left';
      context.fillText('💧', mouse.x + 10, mouse.y - 8);
    }
  }

  function drawHud(state) {
    context.fillStyle = '#fff3d6'; context.fillRect(0, 0, 1280, 66);
    context.fillStyle = PALETTE.panelEdge; context.fillRect(0, 64, 1280, 2);
    context.textBaseline = 'alphabetic';
    text('🌻 Sunpatch Garden', 24, 42, 26, PALETTE.text, 'left', true);
    // Season calendar: 10 day boxes for the current season
    const season = seasonOf(state.day);
    const sIdx = Math.min(3, Math.floor((state.day - 1) / SEASON_LENGTH));
    text(`${season.name} · Day ${dayInSeason(state.day)}/10`, 340, 26, 17, PALETTE.muted, 'left', true);
    for (let i = 0; i < 10; i += 1) {
      const bx = 340 + i * 27, by = 34;
      context.fillStyle = i + 1 < dayInSeason(state.day) ? '#7ec850' : i + 1 === dayInSeason(state.day) ? season.colour : '#fff';
      roundRect(bx, by, 23, 22, 5); context.fill();
      context.strokeStyle = PALETTE.panelEdge; context.lineWidth = 1.5; context.stroke();
      text(String(i + 1), bx + 11, by + 16, 12, PALETTE.text, 'center');
    }
    text('Spring→Summer→Autumn', 640, 26, 13, PALETTE.muted, 'left');
    text(`Goal: ${GOAL_COINS} coins by Day 30`, 640, 46, 13, PALETTE.muted, 'left');
    const w = WEATHERS[state.weather];
    text(`${w.icon} ${w.name}`, 900, 30, 18, PALETTE.text, 'left', true);
    text(`Next: ${WEATHERS[state.forecast[1]].icon} ${WEATHERS[state.forecast[2]].icon}`, 900, 50, 13, PALETTE.muted, 'left');
    text(`🪙 ${state.coins}`, 1050, 30, 20, '#8a5a00', 'left', true);
    text(`⚡ ${state.energy}/24`, 1050, 52, 15, PALETTE.muted, 'left');
    text(`Harvest ${state.harvested}`, 1180, 30, 15, PALETTE.text, 'left');
    text(`Day ${state.day}/30`, 1180, 52, 15, PALETTE.muted, 'left');
    void sIdx;
  }

  function drawSidebar(state) {
    panel(SIDEBAR.x, SIDEBAR.y, SIDEBAR.w, SIDEBAR.h);
    text('🌱 Seed Inventory — click a row to plant', SIDEBAR.x + 12, SIDEBAR.y + 22, 14, PALETTE.text, 'left', true);
    const season = seasonOf(state.day);
    for (let i = 0; i < 6; i += 1) {
      const crop = CROPS[i];
      const r = seedRowRect(i);
      const selected = state.selected.kind === 'seed' && state.selected.crop === i;
      context.fillStyle = selected ? '#ffe9a8' : i % 2 ? '#fdf3d8' : '#fff8e7';
      roundRect(r.x, r.y, r.w, r.h, 8); context.fill();
      if (selected) { context.strokeStyle = '#f2b705'; context.lineWidth = 2.5; context.stroke(); }
      context.fillStyle = crop.seed; context.beginPath(); context.arc(r.x + 16, r.y + 22, 9, 0, Math.PI * 2); context.fill();
      context.fillStyle = '#3a2a18';
      text(`${i + 1} ${crop.name}`, r.x + 32, r.y + 20, 15, PALETTE.text, 'left', true);
      text(`${crop.desc} · sells ${sellPrice(i, state.day)}c${season.fav.includes(i) ? ' ★season!' : ''}`, r.x + 32, r.y + 37, 11, PALETTE.muted, 'left');
      text(`×${state.seeds[i]}`, r.x + 262, r.y + 26, 16, PALETTE.text, 'left', true);
      const b = buyRect(i);
      context.fillStyle = state.coins >= crop.cost ? '#2e7d32' : '#9e9e9e';
      roundRect(b.x, b.y, b.w, b.h, 6); context.fill();
      text(`BUY ${crop.cost}c`, b.x + 32, b.y + 21, 11, '#fff', 'center', true);
    }
    text('🧺 Harvest Basket — press S to sell', SIDEBAR.x + 12, 414, 14, PALETTE.text, 'left', true);
    for (let i = 0; i < 6; i += 1) {
      const crop = CROPS[i];
      const col = i % 3, row = Math.floor(i / 3);
      const ix = SIDEBAR.x + 12 + col * 128, iy = 434 + row * 24;
      context.fillStyle = crop.plant; context.beginPath(); context.arc(ix + 8, iy, 7, 0, Math.PI * 2); context.fill();
      text(`${crop.name} ×${state.basket[i]}`, ix + 20, iy + 5, 13, PALETTE.text, 'left');
    }
    const o = state.order;
    const or = orderRect();
    if (o) {
      context.fillStyle = o.done ? '#e8f5e9' : '#fff3d6';
      roundRect(or.x, or.y, or.w, or.h, 8); context.fill();
      context.strokeStyle = PALETTE.panelEdge; context.lineWidth = 1.5; context.stroke();
      const ready = state.basket[o.crop] >= o.qty;
      text(o.done ? '✓ Order delivered!' : `📋 Market order: ${o.qty}× ${CROPS[o.crop].name} by Day ${o.due} → +${o.reward}c`, or.x + 12, or.y + 22, 14, PALETTE.text, 'left', true);
      text(ready && !o.done ? 'Click here to deliver!' : o.done ? 'A new order is coming tomorrow.' : `In basket: ${state.basket[o.crop]}/${o.qty}`, or.x + 12, or.y + 46, 13, ready ? PALETTE.good : PALETTE.muted, 'left', true);
    }
    text('Forecast: rain waters every bed — plant thirsty crops before it.', SIDEBAR.x + 12, SIDEBAR.y + SIDEBAR.h - 6, 12, PALETTE.muted, 'left');
  }

  function drawToolbar(state) {
    panel(TOOLBAR.x, TOOLBAR.y, TOOLBAR.w, TOOLBAR.h);
    const tools = [
      { kind: 'water', label: '💧 Water (W)', sub: 'soil stays damp' },
      { kind: 'harvest', label: '🧤 Harvest (H)', sub: 'pick ripe crops' },
      { kind: 'shovel', label: '⛏ Shovel (X)', sub: 'clear weeds' },
      { kind: 'compost', label: '🌿 Compost (C)', sub: `${COMPOST_COST}c · double growth` },
    ];
    for (const tool of tools) {
      const r = toolRect(tool.kind);
      const selected = state.selected.kind === tool.kind;
      context.fillStyle = selected ? '#ffe9a8' : '#fff';
      roundRect(r.x, r.y, r.w, r.h, 8); context.fill();
      context.strokeStyle = selected ? '#f2b705' : PALETTE.panelEdge; context.lineWidth = selected ? 3 : 1.5; context.stroke();
      text(tool.label, r.x + 50, r.y + 26, 14, PALETTE.text, 'center', true);
      text(tool.sub, r.x + 50, r.y + 48, 11, PALETTE.muted, 'center');
    }
    for (let i = 0; i < 6; i += 1) {
      const crop = CROPS[i];
      const r = seedPacketRect(i);
      const selected = state.selected.kind === 'seed' && state.selected.crop === i;
      context.fillStyle = selected ? '#ffe9a8' : '#fff';
      roundRect(r.x, r.y, r.w, r.h, 8); context.fill();
      context.strokeStyle = selected ? '#f2b705' : PALETTE.panelEdge; context.lineWidth = selected ? 3 : 1.5; context.stroke();
      context.fillStyle = crop.seed; context.beginPath(); context.arc(r.x + 30, r.y + 20, 10, 0, Math.PI * 2); context.fill();
      text(crop.name.split(' ')[0], r.x + 30, r.y + 48, 11, PALETTE.text, 'center', true);
      text(`×${state.seeds[i]} · ${i + 1}`, r.x + 30, r.y + 66, 11, PALETTE.muted, 'center');
    }
    const e = endDayRect();
    context.fillStyle = '#2e7d32'; roundRect(e.x, e.y, e.w, e.h, 8); context.fill();
    text('🌙 End Day (N)', e.x + 75, e.y + 28, 16, '#fff', 'center', true);
    text('crops grow overnight', e.x + 75, e.y + 50, 11, '#d8ffd0', 'center');
    const s = sellRect();
    context.fillStyle = '#b45309'; roundRect(s.x, s.y, s.w, s.h, 8); context.fill();
    text('💰 Sell (S)', s.x + 55, s.y + 28, 16, '#fff', 'center', true);
    text('sell the basket', s.x + 55, s.y + 50, 11, '#ffe9a8', 'center');
    text(state.message, TOOLBAR.x + 12, TOOLBAR.y + TOOLBAR.h - 8, 14, PALETTE.text, 'left');
    text('Click a plot · 1-6 seeds · C compost · P pause · M sound', 880, TOOLBAR.y + TOOLBAR.h - 8, 12, PALETTE.muted, 'left');
  }

  function drawPanel(title, lines, prompt) {
    context.fillStyle = 'rgba(40,30,15,0.45)'; context.fillRect(0, 0, FIELD.width, FIELD.height);
    const w = 640, h = 130 + lines.length * 32;
    const x = (FIELD.width - w) / 2, y = (FIELD.height - h) / 2;
    panel(x, y, w, h);
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 62, 42, PALETTE.text, 'center', true);
    for (let i = 0; i < lines.length; i += 1) text(lines[i], FIELD.width / 2, y + 108 + i * 32, 19, PALETTE.muted, 'center');
    text(prompt, FIELD.width / 2, y + h - 28, 20, '#b45309', 'center', true);
  }

  function draw(state, screen, best, mouse) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    context.textBaseline = 'alphabetic';
    drawGarden(state, mouse);
    drawHud(state);
    drawSidebar(state);
    drawToolbar(state);
    if (screen === SCREEN_TITLE) {
      drawPanel('🌻 Sunpatch Garden', [
        'Plant seeds, water the beds, harvest ripe crops — and sell them.',
        'Water carries into tomorrow; rain waters for free. Weeds choke growth.',
        'Compost (C) feeds a bed 8c for double growth on its next watered night.',
        'Seasons reward different crops: check the ★ in the seed list.',
        `Earn ${GOAL_COINS} coins by the end of Autumn (Day 30). Best: ${best} coins.`,
      ], 'Press Space or click to start');
    } else if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The garden waits for you.'], 'Press P to resume');
    } else if (screen === SCREEN_OVER) {
      const won = state.earned >= GOAL_COINS;
      drawPanel(won ? '🏆 Season Finale — Master Gardener!' : '🌙 Season Finale', [
        `Coins earned: ${state.earned} (goal ${GOAL_COINS}) · Harvested: ${state.harvested} crops`,
        `Market orders delivered: ${state.ordersDone} · Weeds cleared: ${state.weedsCleared}`,
        won ? 'The village market sings your name!' : 'A good season — plant smarter next spring!',
      ], 'Press Space or click to play again');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
