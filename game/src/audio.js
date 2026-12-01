// Synthesised sound only: every effect is a few WebAudio oscillators, so the game ships no
// audio files and plays with no network request. The context is created on the first user
// gesture, as browsers require; until then the game is silent, never blocked.
export function createAudio() {
  let context = null;
  let muted = false;
  let master = null;

  function ensure() {
    if (context !== null) return context;
    try {
      const AudioContext = window.AudioContext ?? window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.16;
      master.connect(context.destination);
    } catch {
      context = null;
    }
    return context;
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (muted) return;
    const ctx = ensure();
    if (ctx === null || master === null) return;
    if (ctx.state === 'suspended') void ctx.resume();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), now + dur);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  function noise(dur, vol, lowpass) {
    if (muted) return;
    const ctx = ensure();
    if (ctx === null || master === null) return;
    if (ctx.state === 'suspended') void ctx.resume();
    const now = ctx.currentTime;
    const length = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(now);
  }

  return {
    /** Call from any user gesture so the context may start. */
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
    /** Pickup blip: the pitch climbs with the combo, so a hot streak sounds hot. */
    pickup(combo, hot) {
      const base = hot ? 660 : 520;
      tone(base + combo * 45, 0.12, 'sine', 0.9, base * 1.6 + combo * 45);
      if (hot) tone(base * 2, 0.18, 'triangle', 0.5, base * 3);
    },
    shoot() {
      tone(880, 0.09, 'square', 0.28, 220);
    },
    minePop() {
      noise(0.28, 0.9, 900);
      tone(160, 0.25, 'sawtooth', 0.5, 40);
    },
    seekerPop() {
      noise(0.18, 0.6, 1600);
      tone(320, 0.16, 'triangle', 0.5, 90);
    },
    /** The thud of losing a life: low, short, unmistakable. */
    hurt() {
      tone(110, 0.3, 'sawtooth', 0.8, 45);
      noise(0.2, 0.7, 500);
    },
    waveClear() {
      [523, 659, 784].forEach((freq, i) => {
        setTimeout(() => tone(freq, 0.22, 'triangle', 0.6), i * 90);
      });
    },
    gameOver() {
      [392, 311, 233, 175].forEach((freq, i) => {
        setTimeout(() => tone(freq, 0.3, 'triangle', 0.6), i * 140);
      });
    },
  };
}
