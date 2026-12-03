import { render } from "@testing-library/react";
import type { HTMLAttributes } from "react";
import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";

// The real Canvas needs WebGL; this stand-in renders only its wrapper div,
// which is the element R3F connects events (and OrbitControls) to.
vi.mock("@react-three/fiber", () => ({
  Canvas: ({ className, style }: HTMLAttributes<HTMLDivElement>) => (
    <div data-testid="canvas" className={className} style={style} />
  ),
  useFrame: vi.fn(),
  useThree: vi.fn(),
}));

// `css: false` in the test config blanks CSS imports, so read the source.
const css = readFileSync(`${process.cwd()}/src/index.css`, "utf8");

const { default: EarthScene, INTERACTIVE_CANVAS_CLASS } = await import("../EarthScene");

describe("EarthScene touch handling", () => {
  it("marks the interactive canvas so vertical swipes keep scrolling the page", () => {
    const { getByTestId } = render(<EarthScene preset="explorer" interactive active={false} />);
    expect(getByTestId("canvas")).toHaveClass(INTERACTIVE_CANVAS_CLASS);
  });

  it("leaves the decorative canvas unmarked", () => {
    const { getByTestId } = render(<EarthScene preset="hero" active={false} />);
    expect(getByTestId("canvas")).not.toHaveClass(INTERACTIVE_CANVAS_CLASS);
  });

  it("pins touch-action with !important so OrbitControls' inline `none` cannot win", () => {
    const rule = new RegExp(
      `\\.${INTERACTIVE_CANVAS_CLASS}\\s*\\{[^}]*touch-action:\\s*pan-y\\s*!important`,
    );
    expect(css).toMatch(rule);
  });
});
