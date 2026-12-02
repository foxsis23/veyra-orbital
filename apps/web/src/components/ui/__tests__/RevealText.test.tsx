import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { RevealText } from "../RevealText";

function mockReducedMotion(reduce: boolean) {
  vi.stubGlobal(
    "matchMedia",
    vi.fn((query: string) => ({
      matches: reduce && query.includes("reduce"),
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("RevealText", () => {
  it("renders full text accessible to screen readers", () => {
    mockReducedMotion(false);
    render(
      <RevealText as="h1" text="A week above the world" lines={["A week above", "the world"]} />,
    );

    const heading = screen.getByRole("heading", { level: 1, name: "A week above the world" });
    expect(heading).toBeInTheDocument();
    // Animated line spans are hidden from assistive tech so the text is announced once.
    const hidden = heading.querySelectorAll("[aria-hidden='true']");
    expect(hidden.length).toBeGreaterThan(0);
  });

  it("renders plain text under reduced motion", () => {
    mockReducedMotion(true);
    render(<RevealText as="h2" text="Sixteen sunrises a day" />);

    const heading = screen.getByRole("heading", { level: 2, name: "Sixteen sunrises a day" });
    expect(heading).toHaveTextContent("Sixteen sunrises a day");
    expect(heading.querySelector("[aria-hidden='true']")).toBeNull();
  });
});
