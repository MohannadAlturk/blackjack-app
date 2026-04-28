let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    try {
      audioCtx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    } catch {
      return null;
    }
  }
  return audioCtx;
}

function tone(freq: number, duration: number, type: OscillatorType = 'sine', vol = 0.25, delay = 0) {
  const ctx = getCtx();
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.type = type;
  osc.frequency.value = freq;
  const start = ctx.currentTime + delay;
  gain.gain.setValueAtTime(vol, start);
  gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
  osc.start(start);
  osc.stop(start + duration);
}

export const sounds = {
  card: () => tone(440, 0.08, 'sine', 0.15),
  chip: () => tone(900, 0.04, 'sine', 0.1),
  win: () => {
    tone(523, 0.1, 'sine', 0.25, 0);
    tone(659, 0.1, 'sine', 0.25, 0.1);
    tone(784, 0.2, 'sine', 0.25, 0.2);
  },
  lose: () => {
    tone(330, 0.15, 'sawtooth', 0.15, 0);
    tone(220, 0.3, 'sawtooth', 0.15, 0.15);
  },
  blackjack: () => {
    [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.15, 'sine', 0.25, i * 0.1));
  },
  bust: () => {
    tone(200, 0.3, 'sawtooth', 0.2, 0);
  },
};
