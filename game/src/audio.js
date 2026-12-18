// Tiny WebAudio synth: every sound is generated, no audio files, no network.
let ctx = null;
export let muted = false;
export function toggleMute() { muted = !muted; return muted; }

function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
  if (muted) return;
  try {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(ctx.destination);
    osc.start(t); osc.stop(t + dur + 0.02);
  } catch { /* sound is decoration; never break the duel for it */ }
}

export const sfx = {
  select: () => tone(660, 0.08, 'triangle', 0.06),
  summon: () => { tone(220, 0.22, 'triangle', 0.14, 440); tone(880, 0.16, 'sine', 0.07, null, 0.07); },
  spell: () => tone(980, 0.3, 'sine', 0.1, 320),
  hit: () => { tone(140, 0.18, 'square', 0.1, 60); tone(90, 0.24, 'sine', 0.16, 45); },
  hero: () => { tone(180, 0.3, 'sawtooth', 0.1, 70); tone(520, 0.2, 'triangle', 0.08, 260, 0.05); },
  heal: () => { tone(523, 0.18, 'sine', 0.09); tone(784, 0.26, 'sine', 0.09, null, 0.12); },
  chain: () => { tone(740, 0.12, 'triangle', 0.1); tone(1108, 0.2, 'triangle', 0.1, null, 0.09); },
  turn: () => tone(392, 0.14, 'triangle', 0.08, 523),
  win: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.34, 'triangle', 0.12, null, i * 0.14)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.4, 'triangle', 0.11, null, i * 0.17)),
};
