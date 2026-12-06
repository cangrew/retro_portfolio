"use client";

import { useEffect, useRef } from "react";
import { DEFAULT_FIELD, cellAt } from "@/lib/sealed-field/field";
import { cn } from "@/lib/utils";

/** CSS pixels per cell; one of them is the gap. */
const CELL = 5;
/** The field steps like a terminal redrawing, not like film. */
const TICK_MS = 1000 / 12;
/** How long the band takes to open from fully sealed on load. */
const OPEN_MS = 1800;
/** Radius of the pointer's enclave, in cells. */
const ENCLAVE = 9;
/** The moment drawn when motion is reduced. */
const STILL_T = 12;
/** Token for each cell kind (see `Cell`), with its opacity. */
const INKS = [null, ["accent", 1], ["line-strong", 0.7], ["fg", 1]] as const;

/** Sealed share `elapsed` ms after load: starts at 1 (all ciphertext) and eases to `rest`. */
export function sealAt(elapsed: number, rest: number): number {
  const k = Math.min(1, Math.max(0, elapsed / OPEN_MS));
  return 1 + (rest - 1) * k * k * (3 - 2 * k);
}

/**
 * The Sealed Field as a band: weather in the clear, keystream where a cache
 * line is sealed, and the pointer as an enclave that lifts the seal one line
 * at a time. Decorative; it draws nothing a reader needs.
 *
 * The loop runs only while the band is on screen in a visible tab. Under
 * reduced motion it draws one still frame, and still answers the pointer.
 */
export function SealedField({ sealed = DEFAULT_FIELD.sealed, rows = 12, className }: { sealed?: number; rows?: number; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const css = getComputedStyle(canvas);
    const inks = INKS.map((ink) => (ink ? `rgb(${css.getPropertyValue(`--color-${ink[0]}`)} / ${ink[1]})` : ""));
    const start = performance.now();
    let cols = 0;
    let kinds = new Uint8Array(0);
    let pointer: { x: number; y: number } | null = null;
    let frame = 0;
    let lastTick = 0;
    let dirty = true;
    let onScreen = false;

    const draw = (now: number) => {
      const t = reduce ? STILL_T : (now - start) / 1000;
      const p = { ...DEFAULT_FIELD, sealed: reduce ? sealed : sealAt(now - start, sealed) };
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          // The enclave opens whole cache lines, never part of one.
          const mid = (Math.floor(x / p.line) + 0.5) * p.line;
          const open = pointer !== null && Math.hypot(mid - pointer.x, y + 0.5 - pointer.y) < ENCLAVE;
          kinds[y * cols + x] = cellAt(p, x, y, t, open);
        }
      }
      ctx.clearRect(0, 0, cols * CELL, rows * CELL);
      for (let kind = 1; kind < inks.length; kind++) {
        ctx.fillStyle = inks[kind];
        for (let i = 0; i < kinds.length; i++) {
          if (kinds[i] === kind) ctx.fillRect((i % cols) * CELL, Math.floor(i / cols) * CELL, CELL - 1, CELL - 1);
        }
      }
      dirty = false;
    };

    const loop = (now: number) => {
      frame = reduce ? 0 : requestAnimationFrame(loop);
      if (!dirty && now - lastTick < TICK_MS) return;
      lastTick = now;
      draw(now);
    };
    const pause = () => cancelAnimationFrame(frame);
    const resume = () => {
      pause();
      if (onScreen && !document.hidden) frame = requestAnimationFrame(loop);
    };
    const invalidate = () => {
      dirty = true;
      if (reduce) resume();
    };

    const resize = new ResizeObserver(() => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      cols = Math.ceil(canvas.clientWidth / CELL);
      kinds = new Uint8Array(cols * rows);
      canvas.width = canvas.clientWidth * dpr;
      canvas.height = rows * CELL * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      invalidate();
    });
    const visibility = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      resume();
    });
    const onMove = (e: PointerEvent) => {
      const box = canvas.getBoundingClientRect();
      pointer = { x: (e.clientX - box.left) / CELL, y: (e.clientY - box.top) / CELL };
      invalidate();
    };
    const onLeave = () => {
      pointer = null;
      invalidate();
    };

    resize.observe(canvas);
    visibility.observe(canvas);
    document.addEventListener("visibilitychange", resume);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerleave", onLeave);
    return () => {
      pause();
      resize.disconnect();
      visibility.disconnect();
      document.removeEventListener("visibilitychange", resume);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerleave", onLeave);
    };
  }, [sealed, rows]);

  return <canvas ref={ref} aria-hidden data-visual="sealed-field" className={cn("block w-full", className)} style={{ height: rows * CELL }} />;
}
