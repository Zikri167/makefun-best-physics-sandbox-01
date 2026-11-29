// Crumbleworks Yard — sound, synthesized with WebAudio only. No audio
// files, no network. Every sound is a few oscillators / noise buffers
// shaped by a gain envelope. Mute is a single flag; the context is created
// lazily on the first user gesture (browsers block audio before that).
export function makeAudio() {
  let ctx = null;
  let master = null;
  let muted = false;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.35;
      master.connect(ctx.destination);
    } catch {
      return false;
    }
    return true;
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!ensure() || muted) return;
    const t0 = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g);
    g.connect(master);
    o.start(t0);
    o.stop(t0 + dur + 0.02);
  }

  function noise(dur, vol, freq) {
    if (!ensure() || muted) return;
    const t0 = ctx.currentTime;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filt = ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.value = freq || 1200;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filt);
    filt.connect(g);
    g.connect(master);
    src.start(t0);
  }

  return {
    unlock() { ensure(); if (ctx && ctx.state === 'suspended') ctx.resume(); },
    setMuted(m) { muted = m; },
    isMuted() { return muted; },
    play(name) {
      if (muted) return;
      if (name === 'place') tone(340, 0.08, 'triangle', 0.5, 260);
      else if (name === 'delete') tone(220, 0.12, 'square', 0.25, 110);
      else if (name === 'snap') { noise(0.12, 0.7, 2600); tone(180, 0.1, 'sawtooth', 0.2, 60); }
      else if (name === 'boom') { noise(0.5, 0.9, 300); tone(90, 0.5, 'sine', 0.8, 35); }
      else if (name === 'win') { tone(523, 0.16, 'sine', 0.5); setTimeout(() => tone(659, 0.16, 'sine', 0.5), 140); setTimeout(() => tone(784, 0.3, 'sine', 0.5), 280); }
      else if (name === 'fail') tone(200, 0.35, 'sawtooth', 0.3, 90);
      else if (name === 'click') tone(600, 0.05, 'triangle', 0.3);
    },
  };
}
