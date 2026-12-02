// All sound is synthesised with WebAudio: no audio files, no network, nothing to load.
// The context is created on the first user gesture (browsers block audio before that),
// every call is guarded, and M toggles mute.
export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return true;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.35;
      master.connect(ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, endFreq, seconds, type, volume, when = 0) {
    if (!ensure() || muted) return;
    try {
      const t0 = ctx.currentTime + when;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      if (endFreq !== freq) osc.frequency.exponentialRampToValueAtTime(Math.max(1, endFreq), t0 + seconds);
      gain.gain.setValueAtTime(volume, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
      osc.connect(gain);
      gain.connect(master);
      osc.start(t0);
      osc.stop(t0 + seconds + 0.02);
    } catch {
      // Sound is garnish: a failure here must never break the game.
    }
  }

  function noise(seconds, volume, lowpass = 1200) {
    if (!ensure() || muted) return;
    try {
      const t0 = ctx.currentTime;
      const len = Math.max(1, Math.floor(ctx.sampleRate * seconds));
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = lowpass;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(volume, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(master);
      src.start(t0);
    } catch {
      // Sound is garnish: a failure here must never break the game.
    }
  }

  return {
    unlock() {
      ensure();
    },
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    shoot() {
      tone(880, 220, 0.08, 'square', 0.10);
    },
    explode(big) {
      noise(big ? 0.45 : 0.25, big ? 0.5 : 0.3, big ? 900 : 1600);
      tone(big ? 160 : 220, 40, big ? 0.4 : 0.25, 'sawtooth', 0.25);
    },
    pickup(hot) {
      tone(hot ? 660 : 520, hot ? 1320 : 880, 0.12, 'sine', 0.22);
      if (hot) tone(990, 1980, 0.1, 'sine', 0.15, 0.06);
    },
    hit() {
      tone(220, 55, 0.35, 'sawtooth', 0.4);
      noise(0.3, 0.35, 700);
    },
    powerup() {
      tone(440, 440, 0.09, 'triangle', 0.25);
      tone(660, 660, 0.09, 'triangle', 0.25, 0.09);
      tone(880, 880, 0.14, 'triangle', 0.25, 0.18);
    },
    waveClear() {
      tone(523, 523, 0.12, 'triangle', 0.25);
      tone(659, 659, 0.12, 'triangle', 0.25, 0.1);
      tone(784, 784, 0.2, 'triangle', 0.28, 0.2);
    },
    gameOver() {
      tone(392, 392, 0.25, 'triangle', 0.25);
      tone(311, 311, 0.25, 'triangle', 0.25, 0.22);
      tone(233, 110, 0.6, 'triangle', 0.28, 0.44);
    },
  };
}
