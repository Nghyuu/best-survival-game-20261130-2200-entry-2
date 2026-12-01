// audio.js — tiny WebAudio sound effects, all synthesized in code:
// no audio files, no network. Created lazily on the first user gesture.

let ctx = null;
let muted = false;

export function toggleMute() {
  muted = !muted;
  return muted;
}

function ac() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function blip(freq, dur, type, vol, slideTo) {
  if (muted) return;
  const c = ac();
  if (!c) return;
  const t = c.currentTime;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(vol || 0.12, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(g).connect(c.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

export const sfx = {
  pickup() { blip(660, 0.12, 'sine', 0.12, 990); },
  drink() { blip(300, 0.18, 'sine', 0.1, 520); },
  eat() { blip(420, 0.1, 'triangle', 0.12, 300); },
  craft() { blip(220, 0.16, 'square', 0.07, 440); blip(440, 0.2, 'sine', 0.1, 660); },
  swing() { blip(900, 0.08, 'sawtooth', 0.05, 300); },
  hit() { blip(180, 0.12, 'square', 0.14, 90); },
  hurt() { blip(140, 0.25, 'sawtooth', 0.14, 70); },
  splash() { blip(500, 0.15, 'sine', 0.09, 180); },
  thunder() { blip(60, 0.7, 'sawtooth', 0.16, 40); },
  win() { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => blip(f, 0.3, 'sine', 0.12), i * 130)); },
  lose() { [330, 262, 196].forEach((f, i) => setTimeout(() => blip(f, 0.35, 'triangle', 0.12), i * 160)); },
};
