import { describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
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
