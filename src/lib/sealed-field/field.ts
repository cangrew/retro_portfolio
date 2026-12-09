/**
 * Sealed Field: the site's generative piece. Memory drawn as weather.
 *
 * Each cell is a byte, lit across a multi-tone ordered Bayer dither of a slow
 * noise field. The grid is cut into cache lines; a second field decides which
 * lines are sealed (encrypted). A sealed line shows no weather, only a
 * keystream: a hash of the seed, the cell's address and the line's write
 * counter. When the counter ticks the whole line re-rolls and flashes white-hot
 * before cooling back into resting ciphertext, as counter mode does on every
 * write-back.
 *
 * Pure and deterministic, so it can be tested and held still for reduced motion.
 */

export interface FieldParams {
  seed: number;
  /** Cells per cache line: the unit that is sealed and rewritten together. */
  line: number;
  /** Share of the mask that is sealed, 0 (all clear) to 1 (all ciphertext). */
  sealed: number;
  /** Size of the weather in noise units per cell: smaller is broader. */
  scale: number;
  /** How fast the weather moves, in noise units per second. */
  drift: number;
  /** Writes per second on the hottest line. */
  writes: number;
}

export const DEFAULT_FIELD: FieldParams = { seed: 1801, line: 6, sealed: 0.5, scale: 0.055, drift: 0.06, writes: 0.9 };

export const Cell = {
  off: 0,
  plainDim: 1,
  plain: 2,
  cipher: 3,
  cooling: 4,
  fresh: 5,
} as const;
export type CellKind = (typeof Cell)[keyof typeof Cell];

export interface CacheLineState {
  sealed: boolean;
  counter: number;
  age: number;
}

/** 4x4 Bayer thresholds for ordered dithering. */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
/** Share of a write period a line stays white-hot right after its counter ticks. */
const FRESH = 0.1;
/** Share of a write period a line cools through phosphor afterglow before resting. */
const COOLING = 0.24;
/** Lowest plaintext level: keeps a faint lattice lit so the ground is never empty. */
const FLOOR = 0.12;
/** Highest plaintext level: under 1, so the densest mass is still perforated. */
const CEILING = 0.92;
/** Offset that gives the seal mask its own noise, unrelated to the weather. */
const MASK_SEED = 7919;

/** Integer hash to [0, 1): the keystream. Same inputs, same value. */
export function hash(seed: number, x: number, y: number, z: number): number {
  let h = seed ^ Math.imul(x, 0x27d4eb2d) ^ Math.imul(y, 0x165667b1) ^ Math.imul(z, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function valueNoise(seed: number, x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const ux = (x - ix) * (x - ix) * (3 - 2 * (x - ix));
  const uy = (y - iy) * (y - iy) * (3 - 2 * (y - iy));
  const a = hash(seed, ix, iy, 0);
  const b = hash(seed, ix + 1, iy, 0);
  const c = hash(seed, ix, iy + 1, 0);
  const d = hash(seed, ix + 1, iy + 1, 0);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

/** Three octaves, weighted so the masses stay broad at a small cell. */
function fbm(seed: number, x: number, y: number): number {
  return valueNoise(seed, x, y) * 0.57 + valueNoise(seed + 1, x * 2.03, y * 2.03) * 0.29 + valueNoise(seed + 2, x * 4.01, y * 4.01) * 0.14;
}

function smoothstep(from: number, to: number, v: number): number {
  const t = Math.min(1, Math.max(0, (v - from) / (to - from)));
  return t * t * (3 - 2 * t);
}

/** The data itself: a slow weather of broad masses, FLOOR..CEILING. */
function plaintext(p: FieldParams, x: number, y: number, t: number): number {
  const [u, v, d] = [x * p.scale, y * p.scale, t * p.drift];
  const n = fbm(p.seed, u + d, v - d * 0.35) + 0.16 * Math.sin(u * 1.3 + v * 0.8 - d * 3);
  return FLOOR + (CEILING - FLOOR) * smoothstep(0.32, 0.94, n);
}

/** Whether the cache line holding cell x on row y is encrypted at time t. */
export function isSealed(p: FieldParams, x: number, y: number, t: number): boolean {
  if (p.sealed >= 1) return true;
  if (p.sealed <= 0) return false;
  const lineStart = Math.floor(x / p.line) * p.line;
  const mask = fbm(p.seed + MASK_SEED, lineStart * p.scale * 0.55 - t * p.drift * 0.6, y * p.scale * 1.6 + 40);
  return smoothstep(0.3, 0.7, mask) < p.sealed;
}

/** The line's write counter, and how far it is into the current period (0 is just written). */
export function writeClock(p: FieldParams, x: number, y: number, t: number): { counter: number; age: number } {
  const line = Math.floor(x / p.line);
  // A few hot lines and a long cold tail, the way workloads touch memory.
  const heat = 0.15 + 0.85 * hash(p.seed, line, y, 1) ** 3;
  const clock = t * p.writes * heat + hash(p.seed, line, y, 2) * 64;
  const counter = Math.floor(clock);
  return { counter, age: clock - counter };
}

/** Compute seal state and write clock once per cache line (avoids redundant per-cell fbm/hash work). */
export function lineState(p: FieldParams, lineIdx: number, y: number, t: number): CacheLineState {
  const x = lineIdx * p.line;
  const sealed = isSealed(p, x, y, t);
  if (!sealed) return { sealed: false, counter: 0, age: 1 };
  const { counter, age } = writeClock(p, x, y, t);
  return { sealed: true, counter, age };
}

/** One cell using precomputed cache-line state. `resealAge` in [0, 1) marks a line just evicted from the pointer enclave. */
export function cellFromLine(
  p: FieldParams,
  x: number,
  y: number,
  t: number,
  state: CacheLineState,
  open: boolean,
  resealAge = 1,
): CellKind {
  if (open || !state.sealed) {
    const level = plaintext(p, x, y, t);
    const threshold = BAYER[(y & 3) * 4 + (x & 3)];
    if (level > threshold * 0.85 + 0.15) return Cell.plain;
    if (level > threshold * 0.65) return Cell.plainDim;
    return Cell.off;
  }
  const age = Math.min(state.age, resealAge);
  const keySalt = resealAge < 1 ? state.counter + 997 : state.counter + 3;
  if (hash(p.seed, x, y, keySalt) >= 0.5) return Cell.off;
  if (age < FRESH) return Cell.fresh;
  if (age < COOLING) return Cell.cooling;
  return Cell.cipher;
}

/** One cell at one moment. `open` lifts the seal: the pointer's enclave. */
export function cellAt(p: FieldParams, x: number, y: number, t: number, open: boolean): CellKind {
  return cellFromLine(p, x, y, t, lineState(p, Math.floor(x / p.line), y, t), open);
}
