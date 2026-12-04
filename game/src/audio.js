// Kestrel Reach — sound. One job: small synthesized effects through WebAudio.
// No audio files, no network: every sound is an oscillator shaped in code.
// Audio starts only after a user gesture; shot mode never touches it.

let ctx = null;
let muted = false;
let hum = null;

export function ensureAudio() {
  if (ctx || muted) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    // A low engine hum while thrusting, kept quiet.
    hum = ctx.createOscillator();
    const gain = ctx.createGain();
    gain.gain.value = 0;
    hum.type = 'sawtooth';
    hum.frequency.value = 48;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 220;
    hum.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    hum.start();
    hum._gain = gain;
  } catch {
    ctx = null;
  }
}

export function setThrustHum(on) {
  if (!ctx || !hum) return;
  try {
    hum._gain.gain.linearRampToValueAtTime(on ? 0.035 : 0, ctx.currentTime + 0.15);
  } catch { /* audio is decoration, never fatal */ }
}

export function toggleMute() {
  muted = !muted;
  if (muted && ctx) {
    try { ctx.close(); } catch { /* ignore */ }
    ctx = null;
    hum = null;
  }
  return muted;
}

function blip(freqA, freqB, dur, type, vol) {
  if (!ctx || muted) return;
  try {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freqA, ctx.currentTime);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, freqB), ctx.currentTime + dur);
    g.gain.setValueAtTime(vol || 0.08, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    o.connect(g);
    g.connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + dur + 0.02);
  } catch { /* ignore */ }
}

export function sfxScan() { blip(620, 1240, 0.5, 'sine', 0.07); }
export function sfxHarvest() { blip(330, 180, 0.35, 'triangle', 0.08); }
export function sfxDiscovery() { blip(523, 1046, 0.7, 'sine', 0.09); blip(784, 1568, 0.9, 'sine', 0.05); }
export function sfxWin() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => blip(f, f, 0.4, 'sine', 0.08), i * 140)); }
export function sfxLose() { blip(220, 55, 1.1, 'sawtooth', 0.07); }
export function sfxClick() { blip(880, 880, 0.06, 'square', 0.04); }
