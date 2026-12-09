import { afterEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { SealedField, sealAt } from "../sealed-field";

describe("sealAt", () => {
  it("starts fully sealed and settles at the resting share", () => {
    expect(sealAt(0, 0.58)).toBe(1);
    expect(sealAt(60_000, 0.58)).toBeCloseTo(0.58);
  });

  it("only ever opens", () => {
    const steps = [0, 200, 400, 800, 1200, 1800].map((ms) => sealAt(ms, 0.5));
    expect([...steps].sort((a, b) => b - a)).toEqual(steps);
  });
});

describe("SealedField", () => {
  it("renders a decorative canvas sized by its rows, and survives a browser without canvas", () => {
    // jsdom has no 2D context: the component must render and stay quiet.
    const { container, unmount } = render(<SealedField rows={10} />);
    const canvas = container.querySelector("canvas");
    expect(canvas).toHaveAttribute("aria-hidden", "true");
    expect(canvas).toHaveStyle({ height: "50px" });
    expect(() => unmount()).not.toThrow();
  });
});

describe("SealedField lifecycle", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("draws as soon as it is sized, loops only while on screen, and cleans up", () => {
    const ctx = { fillRect: vi.fn(), clearRect: vi.fn(), fillStyle: "" };
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(ctx as unknown as CanvasRenderingContext2D);
    const observers: { run: (entries: object[]) => void; disconnect: ReturnType<typeof vi.fn> }[] = [];
    class FakeObserver {
      observe = vi.fn();
      disconnect = vi.fn();
      constructor(public run: (entries: object[]) => void) {
        observers.push(this);
      }
    }
    vi.stubGlobal("ResizeObserver", FakeObserver);
    vi.stubGlobal("IntersectionObserver", FakeObserver);
    const media = { matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() };
    vi.stubGlobal("matchMedia", () => media);
    const request = vi.spyOn(window, "requestAnimationFrame").mockReturnValue(7);
    const cancel = vi.spyOn(window, "cancelAnimationFrame");

    const { unmount } = render(<SealedField rows={4} />);
    const [resize, visibility] = observers;

    resize.run([{ contentRect: { width: 200 } }]);
    expect(ctx.fillRect).toHaveBeenCalled();
    expect(request).not.toHaveBeenCalled();

    visibility.run([{ isIntersecting: true }]);
    expect(request).toHaveBeenCalledTimes(1);

    // Pause button toggles aria-pressed and requests one final still frame.
    const pauseBtn = screen.getByRole("button", { name: /pause animation/i });
    expect(pauseBtn).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(pauseBtn);
    expect(screen.getByRole("button", { name: /resume animation/i })).toHaveAttribute("aria-pressed", "true");
    expect(request).toHaveBeenCalledTimes(2);

    // Reduced motion turned on while the page is open: one more frame is asked for, to draw the still.
    media.matches = true;
    act(() => {
      media.addEventListener.mock.calls[0][1]();
    });
    expect(request).toHaveBeenCalledTimes(3);

    visibility.run([{ isIntersecting: false }]);
    expect(cancel).toHaveBeenLastCalledWith(7);
    expect(request).toHaveBeenCalledTimes(3);

    unmount();
    expect(resize.disconnect).toHaveBeenCalled();
    expect(visibility.disconnect).toHaveBeenCalled();
    expect(media.removeEventListener).toHaveBeenCalledWith("change", media.addEventListener.mock.calls[0][1]);
  });
});
