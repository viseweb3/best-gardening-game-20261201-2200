// Tiny synthesised sounds (WebAudio, no files): a blip for planting, a soft
// patter for watering, a chime for harvesting, a ding for coins, a short jingle
// for a new day. Nothing loads over the network; muted by default until the
// player first interacts, and M toggles it.
export function createAudio() {
  let ctx = null;
  let muted = false;
  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = AC ? new AC() : null;
    } catch { ctx = null; }
    return ctx;
  }
  function tone(freq, dur, type, vol, when) {
    const c = ensure();
    if (!c || muted) return;
    try {
      const t0 = c.currentTime + (when || 0);
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = type || 'sine'; osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(vol || 0.08, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      osc.connect(gain); gain.connect(c.destination);
      osc.start(t0); osc.stop(t0 + dur + 0.02);
    } catch { /* sound is decoration; never break the game */ }
  }
  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; return muted; },
    plant() { tone(420, 0.12, 'triangle', 0.09); tone(630, 0.1, 'triangle', 0.06, 0.07); },
    water() { tone(900, 0.08, 'sine', 0.05); tone(700, 0.08, 'sine', 0.05, 0.08); tone(1100, 0.1, 'sine', 0.04, 0.16); },
    harvest() { tone(523, 0.12, 'triangle', 0.09); tone(784, 0.16, 'triangle', 0.09, 0.09); },
    coin() { tone(1046, 0.1, 'sine', 0.07); tone(1318, 0.14, 'sine', 0.07, 0.08); },
    error() { tone(180, 0.15, 'square', 0.04); },
    day() { tone(392, 0.12, 'triangle', 0.07); tone(523, 0.12, 'triangle', 0.07, 0.1); tone(659, 0.18, 'triangle', 0.07, 0.2); },
  };
}
