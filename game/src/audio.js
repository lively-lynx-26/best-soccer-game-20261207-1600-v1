// audio.js — all sound is synthesised with WebAudio; no audio files, no network.
// Whistle, kick thump, crowd cheer (filtered noise) and a goal horn.
export function createSoundBank() {
  let ctx = null;
  let muted = false;
  let crowdGain = null;
  let crowdSrc = null;
  let unlocked = false;

  function ensure() {
    if (!unlocked) return null; // never create audio before a user gesture
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      // A low looped noise bed for the crowd, kept quiet until a goal.
      const len = ctx.sampleRate * 2;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * 0.25;
      crowdSrc = ctx.createBufferSource();
      crowdSrc.buffer = buf;
      crowdSrc.loop = true;
      const filt = ctx.createBiquadFilter();
      filt.type = 'bandpass';
      filt.frequency.value = 700;
      filt.Q.value = 0.6;
      crowdGain = ctx.createGain();
      crowdGain.gain.value = 0.0;
      crowdSrc.connect(filt).connect(crowdGain).connect(ctx.destination);
      crowdSrc.start();
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type, vol, slideTo) {
    const c = ensure();
    if (!c || muted) return;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, c.currentTime);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, c.currentTime + dur);
    g.gain.setValueAtTime(vol, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
    o.connect(g).connect(c.destination);
    o.start();
    o.stop(c.currentTime + dur);
  }

  function noiseBurst(dur, vol, freq) {
    const c = ensure();
    if (!c || muted) return;
    const len = Math.floor(c.sampleRate * dur);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buf;
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = freq;
    const g = c.createGain();
    g.gain.value = vol;
    src.connect(f).connect(g).connect(c.destination);
    src.start();
  }

  return {
    unlock() { unlocked = true; ensure(); },
    toggleMute() { muted = !muted; if (crowdGain) crowdGain.gain.value = 0; return muted; },
    get muted() { return muted; },
    kick(power) { noiseBurst(0.09, 0.25 + power * 0.3, 900); tone(120, 0.1, 'sine', 0.3, 55); },
    pass() { noiseBurst(0.06, 0.18, 1400); },
    tackle() { noiseBurst(0.08, 0.2, 600); },
    click() { tone(660, 0.06, 'square', 0.12); },
    whistle(long) {
      const c = ensure();
      if (!c || muted) return;
      const dur = long ? 0.9 : 0.35;
      tone(2350, dur, 'square', 0.1);
      tone(2480, dur, 'square', 0.06);
      setTimeout(() => { if (!muted) tone(2350, 0.25, 'square', 0.1); }, long ? 700 : 0);
    },
    cheer(big) {
      const c = ensure();
      if (!c || muted || !crowdGain) return;
      crowdGain.gain.setValueAtTime(big ? 0.5 : 0.22, c.currentTime);
      crowdGain.gain.exponentialRampToValueAtTime(0.02, c.currentTime + (big ? 3.2 : 1.4));
    },
    goalHorn() {
      tone(220, 0.7, 'sawtooth', 0.16, 220);
      tone(277, 0.7, 'sawtooth', 0.14, 277);
      tone(330, 0.7, 'sawtooth', 0.12, 330);
    },
  };
}
