// Keyboard and pointer input for a mouse-first garden game. One-shot presses
// (start, pause, end day, sell) are queued as bit flags and taken once by the loop,
// so a press between two frames is never lost and never counted twice. Pointer
// clicks are queued with their logical (1280x720) coordinates; the renderer
// converts window pixels back to logical coordinates.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_END_DAY = 4;
export const ACTION_SELL = 8;
export const ACTION_MUTE = 16;

const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const SEED_KEYS = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6'];

export function createInput(target, onKey) {
  let actions = 0;
  const clicks = [];
  let mouse = { x: 640, y: 360, inside: false };

  window.addEventListener('keydown', (event) => {
    if (CONFIRM.has(event.code)) { if (!event.repeat) actions |= ACTION_CONFIRM; }
    else if (PAUSE.has(event.code)) { if (!event.repeat) actions |= ACTION_PAUSE; }
    else if (event.code === 'KeyN') { if (!event.repeat) actions |= ACTION_END_DAY; }
    else if (event.code === 'KeyS') { if (!event.repeat) actions |= ACTION_SELL; }
    else if (event.code === 'KeyM') { if (!event.repeat) actions |= ACTION_MUTE; }
    else if (SEED_KEYS.includes(event.code)) { if (!event.repeat && onKey) onKey({ type: 'seed', crop: SEED_KEYS.indexOf(event.code) }); }
    else if (event.code === 'KeyW') { if (!event.repeat && onKey) onKey({ type: 'tool', tool: 'water' }); }
    else if (event.code === 'KeyH') { if (!event.repeat && onKey) onKey({ type: 'tool', tool: 'harvest' }); }
    else if (event.code === 'KeyX') { if (!event.repeat && onKey) onKey({ type: 'tool', tool: 'shovel' }); }
    else if (event.code === 'KeyC') { if (!event.repeat && onKey) onKey({ type: 'tool', tool: 'compost' }); }
    else return;
    event.preventDefault();
  });
  window.addEventListener('blur', () => { mouse.inside = false; });
  target.addEventListener('pointermove', (event) => {
    const rect = target.getBoundingClientRect();
    mouse = {
      x: ((event.clientX - rect.left) / rect.width) * 1280,
      y: ((event.clientY - rect.top) / rect.height) * 720,
      inside: true,
    };
  });
  target.addEventListener('pointerdown', (event) => {
    const rect = target.getBoundingClientRect();
    clicks.push({
      x: ((event.clientX - rect.left) / rect.width) * 1280,
      y: ((event.clientY - rect.top) / rect.height) * 720,
    });
  });

  return {
    mouse() { return mouse; },
    takeActions() { const taken = actions; actions = 0; return taken; },
    takeClicks() { const taken = clicks.slice(); clicks.length = 0; return taken; },
  };
}
