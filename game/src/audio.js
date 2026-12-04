// Synthesized sound: every effect is built with WebAudio oscillators and
// filtered noise. No audio files, no network — the AudioContext starts on
// the first user gesture.

export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;
  let thrustNodes = null;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
      return true;
    } catch (e) {
      return false;
    }
  }

  function tone(freq, dur, type = 'sine', vol = 0.2, slideTo = null, delay = 0) {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g);
    g.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  function noiseBurst(dur, vol, filterFreq, delay = 0) {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(master);
    src.start(t0);
  }

  return {
    ensure,
    get muted() { return muted; },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      this.setThrust(false);
      return muted;
    },
    click() { tone(660, 0.07, 'triangle', 0.15); },
    scanStart() { tone(420, 0.5, 'sine', 0.14, 980); },
    scanDone() { tone(880, 0.18, 'sine', 0.2); tone(1320, 0.25, 'sine', 0.15, null, 0.09); },
    harvestStart() { tone(220, 0.7, 'sawtooth', 0.06, 330); },
    harvestDone() {
      tone(523, 0.14, 'triangle', 0.2);
      tone(659, 0.14, 'triangle', 0.2, null, 0.1);
      tone(784, 0.22, 'triangle', 0.2, null, 0.2);
    },
    discover() {
      tone(392, 0.3, 'sine', 0.22);
      tone(587, 0.3, 'sine', 0.2, null, 0.12);
      tone(880, 0.5, 'sine', 0.2, null, 0.24);
      noiseBurst(0.4, 0.08, 3200, 0.05);
    },
    alarm() { tone(196, 0.35, 'square', 0.12, 147); tone(196, 0.35, 'square', 0.12, 147, 0.4); },
    dock() { tone(440, 0.2, 'triangle', 0.18); tone(660, 0.3, 'triangle', 0.18, null, 0.12); },
    win() {
      [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.4, 'triangle', 0.2, null, i * 0.14));
    },
    lose() {
      tone(330, 0.5, 'sawtooth', 0.12, 110);
      tone(220, 0.8, 'sawtooth', 0.1, 82, 0.4);
    },
    setThrust(on) {
      if (!ctx || muted) {
        if (thrustNodes) { try { thrustNodes.gain.gain.value = 0; } catch (e) {} }
        return;
      }
      if (!thrustNodes) {
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.value = 55;
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 320;
        const g = ctx.createGain();
        g.gain.value = 0;
        osc.connect(filter);
        filter.connect(g);
        g.connect(master);
        osc.start();
        thrustNodes = { osc, gain: g };
      }
      thrustNodes.gain.gain.setTargetAtTime(on ? 0.05 : 0, ctx.currentTime, 0.08);
    },
  };
}
