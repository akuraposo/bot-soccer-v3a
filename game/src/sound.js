// Tiny WebAudio synth: no audio files, no network. Whistle, kick thump, goal cheer
// (filtered noise swell) and a click for menus. Everything is best-effort: if the
// AudioContext is unavailable the game plays on silently.
export function createSound() {
  let ctx = null;
  let crowdGain = null;
  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      crowdGain = ctx.createGain(); crowdGain.gain.value = 0.0;
      crowdGain.connect(ctx.destination);
    } catch { return null; }
    return ctx;
  }
  function tone(freq, dur, type, vol, when = 0) {
    const c = ensure(); if (!c) return;
    try {
      const t0 = c.currentTime + when;
      const o = c.createOscillator(), g = c.createGain();
      o.type = type; o.frequency.value = freq;
      g.gain.setValueAtTime(vol, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      o.connect(g); g.connect(c.destination);
      o.start(t0); o.stop(t0 + dur + 0.02);
    } catch { /* silent */ }
  }
  function noise(dur, vol) {
    const c = ensure(); if (!c) return;
    try {
      const len = Math.floor(c.sampleRate * dur);
      const buf = c.createBuffer(1, len, c.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = c.createBufferSource(); src.buffer = buf;
      const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 0.6;
      const g = c.createGain(); g.gain.value = vol;
      src.connect(f); f.connect(g); g.connect(c.destination);
      src.start();
    } catch { /* silent */ }
  }
  return {
    unlock() { const c = ensure(); if (c && c.state === 'suspended') c.resume().catch(() => {}); },
    click() { tone(660, 0.06, 'square', 0.05); },
    kick() { tone(140, 0.09, 'sine', 0.22); noise(0.05, 0.08); },
    whistle(long = false) {
      tone(2350, long ? 0.5 : 0.16, 'square', 0.06);
      tone(2350, long ? 0.5 : 0.16, 'square', 0.06, long ? 0.55 : 0.2);
      if (long) tone(2350, 0.7, 'square', 0.06, 1.1);
    },
    goal() { noise(1.4, 0.3); tone(523, 0.5, 'triangle', 0.1); tone(784, 0.6, 'triangle', 0.1, 0.12); },
    crowd(level) { if (crowdGain) crowdGain.gain.setTargetAtTime(level, ctx.currentTime, 0.4); },
  };
}
