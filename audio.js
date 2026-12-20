// audio.js — procedural sound, no files: a puttering engine that follows the throttle,
// wind that follows the airspeed, a chime for rings, a thud for touchdowns, a stall horn.
// Starts on the first pilot gesture (browsers insist), M mutes. One job: make flying audible.

export function createAudio() {
  let ctx = null, engine = null, engineGain = null, windGain = null, muted = false;

  function start() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    // Engine: sawtooth through a low-pass, pitch and loudness from the throttle.
    engine = ctx.createOscillator();
    engine.type = 'sawtooth';
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engine.connect(filter).connect(engineGain).connect(ctx.destination);
    engine.start();
    // Wind: looped filtered noise, loudness from airspeed.
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 900;
    windGain = ctx.createGain();
    windGain.gain.value = 0;
    noise.connect(band).connect(windGain).connect(ctx.destination);
    noise.start();
  }

  function tone(freq, seconds, type = 'sine', gain = 0.16, slideTo = null) {
    if (!ctx || muted) return;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.value = freq;
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + seconds);
    g.gain.setValueAtTime(gain, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + seconds);
    o.connect(g).connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + seconds);
  }

  return {
    start,
    toggleMute() { muted = !muted; return muted; },
    get muted() { return muted; },
    /** Called every frame with the flight state. */
    update(f) {
      if (!ctx) return;
      const t = ctx.currentTime;
      const on = !muted && !f.crashed;
      engine.frequency.setTargetAtTime(46 + f.throttle * 74 + f.speed * 0.12, t, 0.08);
      engineGain.gain.setTargetAtTime(on ? 0.015 + f.throttle * 0.075 : 0, t, 0.1);
      windGain.gain.setTargetAtTime(on ? Math.min(0.09, f.speed * 0.0011) : 0, t, 0.15);
    },
    chime() { tone(880, 0.35); setTimeout(() => tone(1318, 0.45), 90); },
    thud(hard) { tone(hard ? 70 : 110, 0.4, 'sine', 0.3, 42); },
    crash() { tone(160, 1.1, 'sawtooth', 0.22, 34); },
    horn() { tone(392, 0.28, 'square', 0.07); },
    click() { tone(660, 0.08, 'triangle', 0.1); },
  };
}
