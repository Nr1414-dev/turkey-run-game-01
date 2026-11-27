// Sound, all generated in the browser with WebAudio — no audio files, no network.
// Gobbles, knife whooshes, coin dings, a hit thud and an escape fanfare, each a short
// oscillator or noise burst. The context is created on the first user gesture; every call
// is guarded, so a browser without audio (or a headless screenshot run) just stays quiet.

let context = null;
let master = null;

function ensureContext() {
  if (context !== null) return context;
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return null;
    context = new AudioContext();
    master = context.createGain();
    master.gain.value = 0.25;
    master.connect(context.destination);
  } catch {
    context = null;
  }
  return context;
}

export function unlockAudio() {
  const ctx = ensureContext();
  if (ctx !== null && ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
}

function tone(freq, dur, type, vol, when, slideTo) {
  const ctx = ensureContext();
  if (ctx === null) return;
  try {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const start = ctx.currentTime + (when || 0);
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + dur);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(vol, start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(start);
    osc.stop(start + dur + 0.05);
  } catch {
    // Audio is decoration: a failure here must never break the game.
  }
}

function noiseBurst(dur, vol, when, lowFreq) {
  const ctx = ensureContext();
  if (ctx === null) return;
  try {
    const length = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowFreq || 1200;
    const gain = ctx.createGain();
    gain.gain.value = vol;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(ctx.currentTime + (when || 0));
  } catch {
    // Audio is decoration: a failure here must never break the game.
  }
}

/** The turkey's gobble: three quick low blips, falling in pitch. */
export function playGobble() {
  tone(320, 0.09, 'square', 0.5, 0, 240);
  tone(280, 0.09, 'square', 0.5, 0.1, 200);
  tone(230, 0.12, 'square', 0.5, 0.2, 170);
}

/** A knife leaving the farmer's hand. */
export function playWhoosh() {
  noiseBurst(0.18, 0.4, 0, 2400);
}

/** A coin of corn picked up. */
export function playCorn() {
  tone(880, 0.08, 'sine', 0.4, 0, 1320);
}

/** A golden cob: a little arpeggio, and a life. */
export function playGold() {
  tone(660, 0.1, 'sine', 0.4, 0, 660);
  tone(880, 0.1, 'sine', 0.4, 0.09, 880);
  tone(1320, 0.16, 'sine', 0.4, 0.18, 1320);
}

/** A hit: a low thud and a noise burst. */
export function playHit() {
  tone(140, 0.22, 'sawtooth', 0.6, 0, 60);
  noiseBurst(0.15, 0.5, 0, 700);
}

/** Spotted: two sharp alarm notes. */
export function playSpotted() {
  tone(980, 0.1, 'square', 0.35, 0, 980);
  tone(980, 0.14, 'square', 0.35, 0.12, 980);
}

/** A stage cleared: a rising third. */
export function playStageClear() {
  tone(523, 0.12, 'triangle', 0.45, 0, 523);
  tone(659, 0.12, 'triangle', 0.45, 0.11, 659);
  tone(784, 0.2, 'triangle', 0.45, 0.22, 784);
}

/** Escaped: a short fanfare. */
export function playFanfare() {
  const notes = [523, 659, 784, 1047, 784, 1047];
  for (let i = 0; i < notes.length; i += 1) tone(notes[i], 0.16, 'triangle', 0.45, i * 0.13, notes[i]);
}
