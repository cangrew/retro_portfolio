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
 * at a time. Decorative; it draws nothing a reader needs. Size it with `rows`:
 * padding or a border on the canvas would squash the drawing.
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

    // Read live: a visitor can turn reduced motion on while the page is open.
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let reduce = motion.matches;
    const css = getComputedStyle(canvas);
    const inks = INKS.map((ink) => (ink ? `rgb(${css.getPropertyValue(`--color-${ink[0]}`)} / ${ink[1]})` : ""));
    // The opening starts when the band is first seen, not when it mounts below the fold.
    let start: number | null = null;
    let cols = 0;
    // Device pixels per CSS pixel. Cell edges round to whole device pixels, so they stay sharp at 125% and 150% scaling.
    let scale = 1;
    const edge = (cell: number) => Math.round(cell * CELL * scale);
    let kinds = new Uint8Array(0);
    let pointer: { x: number; y: number } | null = null;
    let frame = 0;
    let lastTick = 0;
    let dirty = true;
    let onScreen = false;

    const draw = (now: number) => {
      const elapsed = now - (start ?? now);
      const t = reduce ? STILL_T : elapsed / 1000;
      const p = { ...DEFAULT_FIELD, sealed: reduce ? sealed : sealAt(elapsed, sealed) };
      const gap = Math.max(1, Math.round(scale));
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          // The enclave opens whole cache lines, never part of one.
          const mid = (Math.floor(x / p.line) + 0.5) * p.line;
          const open = pointer !== null && Math.hypot(mid - pointer.x, y + 0.5 - pointer.y) < ENCLAVE;
          kinds[y * cols + x] = cellAt(p, x, y, t, open);
        }
      }
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (let kind = 1; kind < inks.length; kind++) {
        ctx.fillStyle = inks[kind];
        for (let i = 0; i < kinds.length; i++) {
          if (kinds[i] !== kind) continue;
          const x = i % cols;
          const y = Math.floor(i / cols);
          ctx.fillRect(edge(x), edge(y), edge(x + 1) - edge(x) - gap, edge(y + 1) - edge(y) - gap);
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

    const onMotionChange = () => {
      reduce = motion.matches;
      dirty = true;
      resume();
    };

    const resize = new ResizeObserver((entries) => {
      const entry = entries[entries.length - 1];
      const width = entry.contentRect.width;
      if (width === 0) return;
      // The exact device-pixel box where the browser reports it; it also fires when the display scale changes.
      const box = entry.devicePixelContentBoxSize?.[0];
      scale = box ? box.inlineSize / width : window.devicePixelRatio || 1;
      canvas.width = box ? box.inlineSize : Math.round(width * scale);
      canvas.height = box ? box.blockSize : Math.round(rows * CELL * scale);
      cols = Math.ceil(width / CELL);
      kinds = new Uint8Array(cols * rows);
      // Setting the size clears the bitmap: redraw now, before this frame paints.
      draw(performance.now());
    });
    const visibility = new IntersectionObserver((entries) => {
      onScreen = entries[entries.length - 1].isIntersecting;
      if (onScreen) start ??= performance.now();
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

    try {
      resize.observe(canvas, { box: "device-pixel-content-box" });
    } catch {
      // Safari has no device-pixel box; the content box and devicePixelRatio do.
      resize.observe(canvas);
    }
    visibility.observe(canvas);
    document.addEventListener("visibilitychange", resume);
    motion.addEventListener("change", onMotionChange);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerleave", onLeave);
    return () => {
      pause();
      resize.disconnect();
      visibility.disconnect();
      document.removeEventListener("visibilitychange", resume);
      motion.removeEventListener("change", onMotionChange);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerleave", onLeave);
    };
  }, [sealed, rows]);

  return <canvas ref={ref} aria-hidden data-visual="sealed-field" className={cn("block w-full", className)} style={{ height: rows * CELL }} />;
}
