import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { ping } = vi.hoisted(() => ({ ping: vi.fn() }));
vi.mock("../../../lib/api", () => ({ api: { ping } }));
// The Earth scene has its own tests; keep the hero test about the hero.
vi.mock("../../earth/LazyEarth", () => ({ LazyEarth: () => <div data-testid="earth" /> }));

import { HERO } from "../content";
import { Hero } from "../Hero";

function stubReducedMotion(reduce: boolean) {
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

function renderHero() {
  return render(
    <MemoryRouter>
      <Hero />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  ping.mockClear();
  stubReducedMotion(false);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Hero", () => {
  it("hero has h1 and Reserve link to /reserve", () => {
    renderHero();

    expect(screen.getByRole("heading", { level: 1, name: HERO.headline.text })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /reserve a seat/i })).toHaveAttribute(
      "href",
      "/reserve",
    );
  });

  it("secondary link targets #journey", () => {
    renderHero();

    expect(screen.getByRole("link", { name: /explore the journey/i })).toHaveAttribute(
      "href",
      "#journey",
    );
  });

  it("shows the first-departures eyebrow and the mission details", () => {
    renderHero();

    expect(screen.getByText("First departures 2031")).toBeInTheDocument();
    for (const detail of HERO.details) {
      expect(screen.getByText(detail.value)).toBeInTheDocument();
    }
  });

  it("warms the API on mount", () => {
    renderHero();

    expect(ping).toHaveBeenCalledTimes(1);
  });

  it("renders without motion under reduced motion", () => {
    stubReducedMotion(true);
    const { container } = renderHero();

    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(HERO.headline.text);
    expect(screen.getByText(HERO.lede)).toBeInTheDocument();
    const moved = [...container.querySelectorAll<HTMLElement>("[style]")].filter(
      (element) => element.style.transform !== "" || element.style.opacity !== "",
    );
    expect(moved).toEqual([]);
  });
});
