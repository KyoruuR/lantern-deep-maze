// WebAudio synth only — no audio files. Created lazily on first input.
let ctx = null, master = null, muted = false;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
  startAmbience();
}
export function toggleMute() { muted = !muted; if (master) master.gain.value = muted ? 0 : 0.5; return muted; }
export function isMuted() { return muted; }

function tone(freq, dur, type = 'sine', vol = 0.2, slideTo = null, delay = 0) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator(), gain = ctx.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  gain.gain.setValueAtTime(0, t0);
  gain.gain.linearRampToValueAtTime(vol, t0 + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(master);
  osc.start(t0); osc.stop(t0 + dur + 0.05);
}
function startAmbience() {
  // Two slow detuned pads under everything, like water in a stone hall.
  for (const [freq, vol] of [[110, 0.035], [164.8, 0.022], [220, 0.014]]) {
    const osc = ctx.createOscillator(), gain = ctx.createGain(), lfo = ctx.createOscillator(), lfoGain = ctx.createGain();
    osc.type = 'sine'; osc.frequency.value = freq;
    lfo.frequency.value = 0.07 + freq / 4000; lfoGain.gain.value = vol * 0.6;
    gain.gain.value = vol;
    lfo.connect(lfoGain).connect(gain.gain);
    osc.connect(gain).connect(master);
    osc.start(); lfo.start();
  }
}
export const sfx = {
  step() { tone(180 + Math.random() * 60, 0.05, 'triangle', 0.045); },
  bump() { tone(90, 0.09, 'square', 0.05, 60); },
  shard() { tone(880, 0.22, 'sine', 0.22); tone(1318, 0.3, 'sine', 0.18, null, 0.07); tone(1760, 0.36, 'sine', 0.12, null, 0.14); },
  oil() { tone(520, 0.18, 'triangle', 0.16, 780); },
  chalk() { tone(1400, 0.06, 'square', 0.03, 900); },
  hint() { tone(659, 0.16, 'sine', 0.14); tone(988, 0.22, 'sine', 0.12, null, 0.09); },
  hurt() { tone(220, 0.32, 'sawtooth', 0.16, 110); },
  gateOpen() { [392, 523, 659, 784].forEach((f, i) => tone(f, 0.4, 'triangle', 0.16, null, i * 0.09)); },
  levelClear() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.45, 'sine', 0.18, null, i * 0.1)); },
  win() { [392, 523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.6, 'triangle', 0.18, null, i * 0.12)); },
  lose() { [330, 262, 196, 147].forEach((f, i) => tone(f, 0.5, 'sine', 0.16, null, i * 0.14)); },
};
