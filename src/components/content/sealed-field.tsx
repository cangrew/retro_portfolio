"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import { DEFAULT_FIELD, cellFromLine, lineState } from "@/lib/sealed-field/field";
import { cn } from "@/lib/utils";

/** CSS pixels per cell; one of them is the gap. */
const CELL = 5;
/** The field steps like a terminal redrawing, not like film. */
const TICK_MS = 1000 / 12;
/** How long the band takes to open from fully sealed on load. */
const OPEN_MS = 1800;
/** Radius of the pointer's enclave, in cells. */
const ENCLAVE = 9;
/** How long a cache line stays decrypted after the pointer leaves it (ms). */
const ENCLAVE_HOLD_MS = 380;
/** Duration of the re-seal phosphor flash when an enclave line is evicted (ms). */
const RESEAL_FLASH_MS = 320;
/** How long a touch/click tap pulse holds an enclave open (ms). */
const TAP_PULSE_MS = 900;
/** The moment drawn when motion is reduced. */
const STILL_T = 12;
/** Token for each cell kind (see `Cell`), with its opacity. */
const INKS = [
  null,
  ["accent", 0.34],      // plainDim: low-density Bayer halftone
  ["accent", 1],         // plain: bright plaintext weather
  ["line-strong", 0.7],  // cipher: resting keystream
  ["ansi-cyan", 0.65],   // cooling: write-back phosphor afterglow
  ["fg", 1],             // fresh: white-hot counter tick
] as const;

/** Sealed share `elapsed` ms after load: starts at 1 (all ciphertext) and eases to `rest`. */
export function sealAt(elapsed: number, rest: number): number {
  const k = Math.min(1, Math.max(0, elapsed / OPEN_MS));
  return 1 + (rest - 1) * k * k * (3 - 2 * k);
}

/**
 * The Sealed Field as a band: weather in the clear, keystream where a cache
 * line is sealed, and the pointer (or tap) as an enclave that lifts the seal
 * one line at a time, flashing as evicted lines re-seal. Decorative; it draws
 * nothing a reader needs. Size it with `rows`: padding or a border on the
 * canvas would squash the drawing.
 *
 * The loop runs only while the band is on screen in a visible tab and unpaused.
 * Under reduced motion it draws one still frame, and still answers the pointer.
 */
export function SealedField({ sealed = DEFAULT_FIELD.sealed, rows = 12, className }: { sealed?: number; rows?: number; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [paused, setPaused] = useState(false);
  const [reduced, setReduced] = useState(false);
  const pausedRef = useRef(false);
  const resumeRef = useRef<() => void>(() => {});

  const togglePause = () => {
    const next = !pausedRef.current;
    pausedRef.current = next;
    setPaused(next);
    resumeRef.current();
  };

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    // Read live: a visitor can turn reduced motion on while the page is open.
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let reduce = motion.matches;
    setReduced(reduce);
    const css = getComputedStyle(canvas);
    const inks = INKS.map((ink) => (ink ? `rgb(${css.getPropertyValue(`--color-${ink[0]}`)} / ${ink[1]})` : ""));
    // Track accumulated active elapsed time so pausing freezes the simulation cleanly.
    let elapsedMs = 0;
    let lastClockNow: number | null = null;
    let cols = 0;
    let linesPerRow = 0;
    // Device pixels per CSS pixel. Cell edges round to whole device pixels, so they stay sharp at 125% and 150% scaling.
    let scale = 1;
    const edge = (cell: number) => Math.round(cell * CELL * scale);
    let kinds = new Uint8Array(0);
    // Per-cache-line timestamp (performance.now()) when enclave decryption expires.
    let openUntil = new Float64Array(0);
    let pointer: { x: number; y: number } | null = null;
    let frame = 0;
    let lastTick = 0;
    let dirty = true;
    let onScreen = false;

    const isStill = () => reduce || pausedRef.current;

    const stampEnclave = (cx: number, cy: number, now: number, holdMs: number) => {
      if (linesPerRow === 0) return;
      const lineLen = DEFAULT_FIELD.line;
      for (let y = 0; y < rows; y++) {
        const dy = y + 0.5 - cy;
        if (Math.abs(dy) >= ENCLAVE) continue;
        for (let lineIdx = 0; lineIdx < linesPerRow; lineIdx++) {
          const mid = (lineIdx + 0.5) * lineLen;
          if (Math.hypot(mid - cx, dy) < ENCLAVE) {
            const idx = y * linesPerRow + lineIdx;
            const until = now + holdMs;
            if (until > openUntil[idx]) openUntil[idx] = until;
          }
        }
      }
    };

    const draw = (now: number) => {
      if (!isStill()) {
        if (lastClockNow !== null) elapsedMs += Math.min(250, Math.max(0, now - lastClockNow));
        lastClockNow = now;
      } else {
        lastClockNow = null;
      }
      if (pointer !== null) stampEnclave(pointer.x, pointer.y, now, reduce ? 0 : ENCLAVE_HOLD_MS);

      const t = reduce ? STILL_T : elapsedMs / 1000;
      const p = { ...DEFAULT_FIELD, sealed: reduce ? sealed : sealAt(elapsedMs, sealed) };
      const gap = Math.max(1, Math.round(scale));
      const lineLen = p.line;

      for (let y = 0; y < rows; y++) {
        for (let lineIdx = 0; lineIdx < linesPerRow; lineIdx++) {
          const state = lineState(p, lineIdx, y, t);
          const lIdx = y * linesPerRow + lineIdx;
          const until = openUntil[lIdx];
          let open = false;
          let resealAge = 1;
          if (reduce) {
            const mid = (lineIdx + 0.5) * lineLen;
            open = pointer !== null && Math.hypot(mid - pointer.x, y + 0.5 - pointer.y) < ENCLAVE;
          } else if (until > 0) {
            if (now <= until) {
              open = true;
            } else {
              const since = now - until;
              if (since < RESEAL_FLASH_MS) {
                resealAge = since / RESEAL_FLASH_MS;
              } else {
                openUntil[lIdx] = 0;
              }
            }
          }
          const x0 = lineIdx * lineLen;
          const x1 = Math.min(cols, x0 + lineLen);
          for (let x = x0; x < x1; x++) {
            kinds[y * cols + x] = cellFromLine(p, x, y, t, state, open, resealAge);
          }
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
      frame = isStill() ? 0 : requestAnimationFrame(loop);
      if (!dirty && now - lastTick < TICK_MS) return;
      lastTick = now;
      draw(now);
    };
    const pause = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      lastClockNow = null;
    };
    const resume = () => {
      pause();
      if (onScreen && !document.hidden) frame = requestAnimationFrame(loop);
    };
    resumeRef.current = () => {
      dirty = true;
      resume();
    };
    const invalidate = () => {
      dirty = true;
      if (isStill()) resume();
    };

    const onMotionChange = () => {
      reduce = motion.matches;
      setReduced(reduce);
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
      linesPerRow = Math.ceil(cols / DEFAULT_FIELD.line);
      kinds = new Uint8Array(cols * rows);
      openUntil = new Float64Array(linesPerRow * rows);
      // Setting the size clears the bitmap: redraw now, before this frame paints.
      draw(performance.now());
    });
    const visibility = new IntersectionObserver((entries) => {
      onScreen = entries[entries.length - 1].isIntersecting;
      resume();
    });
    const onMove = (e: PointerEvent) => {
      const box = canvas.getBoundingClientRect();
      pointer = { x: (e.clientX - box.left) / CELL, y: (e.clientY - box.top) / CELL };
      invalidate();
    };
    const onDown = (e: PointerEvent) => {
      const box = canvas.getBoundingClientRect();
      const px = (e.clientX - box.left) / CELL;
      const py = (e.clientY - box.top) / CELL;
      stampEnclave(px, py, performance.now(), TAP_PULSE_MS);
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
    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointerleave", onLeave);
    return () => {
      pause();
      resize.disconnect();
      visibility.disconnect();
      document.removeEventListener("visibilitychange", resume);
      motion.removeEventListener("change", onMotionChange);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointerleave", onLeave);
    };
  }, [sealed, rows]);

  return (
    <div className={cn("group/field relative w-full", className)}>
      <canvas ref={ref} aria-hidden="true" data-visual="sealed-field" className="block w-full" style={{ height: rows * CELL }} />
      {!reduced && (
        <button
          type="button"
          onClick={togglePause}
          aria-pressed={paused}
          aria-label={paused ? "Resume animation" : "Pause animation"}
          className={cn(
            "absolute bottom-1 right-1 inline-flex size-11 items-center justify-center border border-line bg-canvas/90 text-fg-subtle transition-opacity duration-fast md:size-6",
            "hover:border-line-strong hover:text-fg focus-visible:opacity-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent",
            paused ? "opacity-90" : "opacity-0 group-hover/field:opacity-90 [@media(hover:none)]:opacity-75",
          )}
        >
          {paused ? <Play aria-hidden className="size-4 md:size-3" /> : <Pause aria-hidden className="size-4 md:size-3" />}
        </button>
      )}
    </div>
  );
}
