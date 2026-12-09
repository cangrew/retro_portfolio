import { describe, expect, it } from "vitest";
import { Cell, DEFAULT_FIELD, cellAt, cellFromLine, hash, isSealed, lineState, writeClock, type FieldParams } from "../field";

const COLS = 240;
const ROWS = 12;
const T = 12;

function cells(p: FieldParams, t = T, open = false) {
  const out: number[] = [];
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) out.push(cellAt(p, x, y, t, open));
  return out;
}

const share = (list: number[], ...kinds: number[]) => list.filter((k) => kinds.includes(k)).length / list.length;

describe("hash", () => {
  it("returns the same value in [0, 1) for the same inputs, and another when any input changes", () => {
    const base = hash(7, 3, 5, 9);
    expect(base).toBe(hash(7, 3, 5, 9));
    expect(base).toBeGreaterThanOrEqual(0);
    expect(base).toBeLessThan(1);
    expect(new Set([base, hash(8, 3, 5, 9), hash(7, 4, 5, 9), hash(7, 3, 6, 9), hash(7, 3, 5, 10)]).size).toBe(5);
  });
});

describe("cellAt", () => {
  it("draws the same field for the same seed and moment", () => {
    expect(cells(DEFAULT_FIELD)).toEqual(cells(DEFAULT_FIELD));
  });

  it("draws a different field for another seed", () => {
    expect(cells({ ...DEFAULT_FIELD, seed: DEFAULT_FIELD.seed + 1 })).not.toEqual(cells(DEFAULT_FIELD));
  });

  it("shows only multi-tone plaintext when nothing is sealed", () => {
    const all = cells({ ...DEFAULT_FIELD, sealed: 0 });
    expect(share(all, Cell.cipher, Cell.cooling, Cell.fresh)).toBe(0);
    expect(share(all, Cell.plain)).toBeGreaterThan(0.05);
    expect(share(all, Cell.plainDim)).toBeGreaterThan(0.05);
  });

  it("shows no plaintext when everything is sealed", () => {
    expect(share(cells({ ...DEFAULT_FIELD, sealed: 1 }), Cell.plain, Cell.plainDim)).toBe(0);
  });

  it("lifts the seal where the enclave is open", () => {
    expect(share(cells({ ...DEFAULT_FIELD, sealed: 1 }, T, true), Cell.cipher, Cell.cooling, Cell.fresh)).toBe(0);
  });

  it("lights about half the cells of a sealed line, like a keystream", () => {
    const lit = share(cells({ ...DEFAULT_FIELD, sealed: 1 }), Cell.cipher, Cell.cooling, Cell.fresh);
    expect(lit).toBeGreaterThan(0.45);
    expect(lit).toBeLessThan(0.55);
  });

  it.each([1, 64, 1793, 1801, 2024, 99999])("never leaves the band empty, sealed or clear (seed %i)", (seed) => {
    expect(share(cells({ ...DEFAULT_FIELD, seed, sealed: 0 }), Cell.plain, Cell.plainDim)).toBeGreaterThan(0.08);
    expect(share(cells({ ...DEFAULT_FIELD, seed }), Cell.plain, Cell.plainDim, Cell.cipher, Cell.cooling, Cell.fresh)).toBeGreaterThan(0.15);
  });
});

describe("cache lines", () => {
  it("seals whole lines, never part of one", () => {
    const p = DEFAULT_FIELD;
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x += p.line) {
        const first = isSealed(p, x, y, T);
        for (let i = 1; i < p.line; i++) expect(isSealed(p, x + i, y, T)).toBe(first);
      }
    }
  });

  it("mixes sealed and clear lines at the default share", () => {
    const sealed = [];
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x += DEFAULT_FIELD.line) sealed.push(isSealed(DEFAULT_FIELD, x, y, T));
    const part = sealed.filter(Boolean).length / sealed.length;
    expect(part).toBeGreaterThan(0.2);
    expect(part).toBeLessThan(0.9);
  });

  it("keeps a line's ciphertext until its counter ticks, then re-rolls, flashes fresh, and cools", () => {
    const p = { ...DEFAULT_FIELD, sealed: 1 };
    const line = (t: number) => Array.from({ length: p.line }, (_, i) => cellAt(p, i, 0, t, false));
    const bits = (t: number) => line(t).map((k) => (k === Cell.off ? 0 : 1)).join("");
    const start = writeClock(p, 0, 0, T).counter;
    let t = T;
    while (writeClock(p, 0, 0, t).counter === start) {
      expect(bits(t)).toBe(bits(T));
      t += 0.01;
    }
    expect(writeClock(p, 0, 0, t).counter).toBe(start + 1);
    expect(writeClock(p, 0, 0, t).age).toBeLessThan(0.1);
    expect(bits(t)).not.toBe(bits(T));
    expect(line(t)).toContain(Cell.fresh);
    expect(line(t)).not.toContain(Cell.cipher);

    // Advance into the cooling afterglow window without ticking the counter again.
    let tCool = t;
    while (writeClock(p, 0, 0, tCool).age < 0.14) tCool += 0.01;
    expect(writeClock(p, 0, 0, tCool).counter).toBe(start + 1);
    expect(line(tCool)).toContain(Cell.cooling);
  });

  it("flashes fresh and cools when an evicted enclave line re-seals", () => {
    const p = { ...DEFAULT_FIELD, sealed: 1 };
    const state = { ...lineState(p, 0, 0, T), age: 0.8 };
    const evicted = Array.from({ length: p.line }, (_, i) => cellFromLine(p, i, 0, T, state, false, 0.05));
    expect(evicted).toContain(Cell.fresh);
    const cooling = Array.from({ length: p.line }, (_, i) => cellFromLine(p, i, 0, T, state, false, 0.18));
    expect(cooling).toContain(Cell.cooling);
  });
});
