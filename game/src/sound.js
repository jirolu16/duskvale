// Small synthesized sounds: no audio files, just an oscillator and a
// noise buffer shaped per occasion. The context opens on the first user
// gesture, as browsers require; before that every call is a no-op.

export function createSound() {
  let ctx = null;
  let master = null;

  function unlock() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.22;
    master.connect(ctx.destination);
  }

  function tone({ f0 = 440, f1 = null, dur = 0.15, type = 'sine', gain = 0.5, delay = 0 }) {
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, t0);
    if (f1 !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(g);
    g.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noise({ dur = 0.15, freq = 1200, q = 1, type = 'bandpass', gain = 0.4, delay = 0 }) {
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = freq;
    filter.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(master);
    src.start(t0);
  }

  // One sound per thing that happens in the vale.
  const sounds = {
    swing() {
      noise({ dur: 0.12, freq: 900, q: 0.8, gain: 0.25 });
    },
    chop() {
      tone({ f0: 170, f1: 70, dur: 0.07, type: 'triangle', gain: 0.6 });
      noise({ dur: 0.05, freq: 2200, gain: 0.2 });
    },
    pickup() {
      tone({ f0: 640, f1: 990, dur: 0.09, type: 'sine', gain: 0.35 });
    },
    eat() {
      tone({ f0: 210, dur: 0.06, type: 'square', gain: 0.18 });
      tone({ f0: 180, dur: 0.06, type: 'square', gain: 0.15, delay: 0.09 });
    },
    cooked() {
      noise({ dur: 0.28, freq: 5200, type: 'highpass', gain: 0.16 });
      tone({ f0: 520, f1: 760, dur: 0.12, type: 'sine', gain: 0.3, delay: 0.05 });
    },
    bite() {
      tone({ f0: 300, f1: 75, dur: 0.18, type: 'sawtooth', gain: 0.4 });
    },
    wolfHit() {
      tone({ f0: 340, f1: 140, dur: 0.08, type: 'square', gain: 0.25 });
    },
    wolfDie() {
      tone({ f0: 420, f1: 60, dur: 0.35, type: 'sawtooth', gain: 0.3 });
    },
    trap() {
      tone({ f0: 950, f1: 180, dur: 0.06, type: 'square', gain: 0.4 });
      noise({ dur: 0.08, freq: 3000, gain: 0.3 });
    },
    place() {
      tone({ f0: 130, f1: 60, dur: 0.12, type: 'sine', gain: 0.6 });
      noise({ dur: 0.07, freq: 500, type: 'lowpass', gain: 0.3 });
    },
    denied() {
      tone({ f0: 140, dur: 0.09, type: 'square', gain: 0.2 });
    },
    craft() {
      tone({ f0: 1250, dur: 0.04, type: 'square', gain: 0.22 });
      tone({ f0: 1250, dur: 0.04, type: 'square', gain: 0.22, delay: 0.1 });
      tone({ f0: 1700, dur: 0.06, type: 'square', gain: 0.2, delay: 0.2 });
    },
    howl() {
      tone({ f0: 480, f1: 760, dur: 0.5, type: 'sine', gain: 0.22 });
      tone({ f0: 760, f1: 560, dur: 0.45, type: 'sine', gain: 0.22, delay: 0.48 });
    },
    dawn() {
      tone({ f0: 659, dur: 0.16, type: 'sine', gain: 0.25 });
      tone({ f0: 880, dur: 0.24, type: 'sine', gain: 0.25, delay: 0.14 });
    },
    feat() {
      tone({ f0: 523, dur: 0.1, type: 'sine', gain: 0.3 });
      tone({ f0: 659, dur: 0.1, type: 'sine', gain: 0.3, delay: 0.09 });
      tone({ f0: 784, dur: 0.18, type: 'sine', gain: 0.3, delay: 0.18 });
    },
    death() {
      tone({ f0: 220, f1: 38, dur: 0.9, type: 'sawtooth', gain: 0.35 });
    },
    buildingHit() {
      noise({ dur: 0.06, freq: 800, type: 'lowpass', gain: 0.35 });
    },
    buildingDown() {
      noise({ dur: 0.3, freq: 420, type: 'lowpass', gain: 0.5 });
      tone({ f0: 110, f1: 45, dur: 0.3, type: 'triangle', gain: 0.4 });
    },
  };

  return {
    unlock,
    play(name) {
      if (!ctx) return;
      const fn = sounds[name];
      if (fn) fn();
    },
  };
}
