/**
 * Tiny Web-Audio sound engine. Every cue is synthesised on the fly, so the
 * game ships with zero audio assets and nothing copyrighted.
 *
 * The AudioContext is created lazily and resumed on first use; browsers block
 * audio until a user gesture, so cues fired before the first click are simply
 * silent (harmless).
 */

let ctx: AudioContext | null = null;
const listeners = new Set<(muted: boolean) => void>();

function readMuted(): boolean {
  try {
    return localStorage.getItem("notn.muted") === "1";
  } catch {
    return false;
  }
}

let muted = readMuted();

function ac(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const Ctor =
      window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

export function isMuted(): boolean {
  return muted;
}

export function setMuted(next: boolean): void {
  muted = next;
  try {
    localStorage.setItem("notn.muted", next ? "1" : "0");
  } catch {
    /* storage unavailable */
  }
  for (const fn of listeners) fn(next);
}

export function onMutedChange(fn: (muted: boolean) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

// ── Primitives ────────────────────────────────────────────────────────────

function tone(opts: {
  freq: number;
  type?: OscillatorType;
  dur?: number;
  gain?: number;
  delay?: number;
  sweepTo?: number;
}) {
  const c = ac();
  if (!c || muted) return;
  const { freq, type = "sine", dur = 0.2, gain = 0.14, delay = 0, sweepTo } = opts;
  const t0 = c.currentTime + delay;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (sweepTo) osc.frequency.exponentialRampToValueAtTime(Math.max(1, sweepTo), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(c.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noise(opts: { dur?: number; gain?: number; delay?: number; freq?: number; q?: number } = {}) {
  const c = ac();
  if (!c || muted) return;
  const { dur = 0.18, gain = 0.18, delay = 0, freq = 1800, q = 0.9 } = opts;
  const t0 = c.currentTime + delay;
  const frames = Math.max(1, Math.floor(c.sampleRate * dur));
  const buf = c.createBuffer(1, frames, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < frames; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / frames);
  const src = c.createBufferSource();
  src.buffer = buf;
  const bp = c.createBiquadFilter();
  bp.type = "bandpass";
  bp.frequency.value = freq;
  bp.Q.value = q;
  const g = c.createGain();
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(bp).connect(g).connect(c.destination);
  src.start(t0);
  src.stop(t0 + dur + 0.02);
}

// ── Cues ──────────────────────────────────────────────────────────────────

/** A card drawn / dealt — a soft paper riffle. */
export function sDeal(): void {
  noise({ dur: 0.12, gain: 0.1, freq: 2600, q: 0.7 });
  tone({ freq: 320, type: "triangle", dur: 0.08, gain: 0.05, delay: 0.02 });
}

/** A card flipped / picked — a crisp tick. */
export function sFlip(): void {
  tone({ freq: 720, type: "triangle", dur: 0.06, gain: 0.08 });
  noise({ dur: 0.05, gain: 0.06, freq: 3200, q: 1.2 });
}

/** A card slammed onto the table. */
export function sPlay(): void {
  tone({ freq: 150, type: "sine", dur: 0.16, gain: 0.22, sweepTo: 90 });
  noise({ dur: 0.12, gain: 0.16, freq: 1200, q: 0.6 });
}

/** A killing blow — a katana slash. */
export function sSlash(): void {
  noise({ dur: 0.28, gain: 0.26, freq: 5200, q: 1.4 });
  tone({ freq: 1900, type: "sawtooth", dur: 0.22, gain: 0.1, sweepTo: 240 });
}

/** Honor awarded — a warm two-note chime. */
export function sHonor(): void {
  tone({ freq: 659, type: "sine", dur: 0.3, gain: 0.12 });
  tone({ freq: 988, type: "sine", dur: 0.44, gain: 0.1, delay: 0.1 });
}

/** A new phase / round — a low temple gong. */
export function sGong(): void {
  tone({ freq: 110, type: "sine", dur: 1.3, gain: 0.18, sweepTo: 96 });
  tone({ freq: 165, type: "sine", dur: 1.0, gain: 0.08, delay: 0.02 });
  noise({ dur: 0.5, gain: 0.05, freq: 600, q: 0.4 });
}

/** Victory — an ascending flourish. */
export function sVictory(): void {
  const notes = [523, 659, 784, 1046];
  notes.forEach((f, i) => tone({ freq: f, type: "triangle", dur: 0.5, gain: 0.12, delay: i * 0.12 }));
}

export const sfx = { deal: sDeal, flip: sFlip, play: sPlay, slash: sSlash, honor: sHonor, gong: sGong, victory: sVictory };
