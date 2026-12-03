import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { domAnimation, LazyMotion } from "motion/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { canRender3D, loadEarthScene } = vi.hoisted(() => ({
  canRender3D: vi.fn<() => boolean>(),
  loadEarthScene: vi.fn(),
}));

vi.mock("../../../lib/device", () => ({ canRender3D }));
vi.mock("../../earth/loadEarthScene", () => ({ loadEarthScene }));

import { EXPLORER, EXPLORER_HOTSPOTS } from "../OrbitExplorer/hotspots";
import { OrbitExplorer } from "../OrbitExplorer/OrbitExplorer";

function stubReducedMotion(reduce: boolean) {
  vi.stubGlobal(
    "matchMedia",
    vi.fn((query: string) => ({
      matches: reduce && query.includes("prefers-reduced-motion"),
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

function renderExplorer() {
  return render(
    <LazyMotion features={domAnimation} strict>
      <OrbitExplorer />
    </LazyMotion>,
  );
}

function section() {
  return screen.getByRole("region", { name: EXPLORER.label });
}

function hotspotButton(title: string) {
  return within(screen.getByRole("list", { name: EXPLORER.listLabel })).getByRole("button", {
    name: new RegExp(title, "i"),
  });
}

/** The polite live region that announces the selected place. */
function cardRegion() {
  const region = section().querySelector('[aria-live="polite"]');
  if (!(region instanceof HTMLElement)) throw new Error("No aria-live region in the explorer");
  return region;
}

beforeEach(() => {
  stubReducedMotion(false);
  canRender3D.mockReturnValue(false);
  loadEarthScene.mockResolvedValue({ default: () => null });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("OrbitExplorer", () => {
  it("introduces the section with a label, heading and one line of copy", () => {
    renderExplorer();
    expect(section()).toHaveAttribute("id", "explorer");
    expect(
      within(section()).getByRole("heading", { level: 2, name: EXPLORER.label }),
    ).toBeInTheDocument();
    expect(within(section()).getByText(EXPLORER.intro)).toBeInTheDocument();
  });

  it("hotspot buttons open matching card in fallback mode", async () => {
    renderExplorer();
    expect(EXPLORER_HOTSPOTS.map((hotspot) => hotspot.id)).toEqual([
      "spaceport",
      "station",
      "ground-track",
      "splashdown",
    ]);

    for (const hotspot of EXPLORER_HOTSPOTS) {
      fireEvent.click(hotspotButton(hotspot.title));
      const card = await within(cardRegion()).findByRole("article", { name: hotspot.title });
      expect(within(card).getByText(hotspot.description)).toBeInTheDocument();
      expect(within(card).getByText(hotspot.fact.value)).toBeInTheDocument();
      expect(hotspotButton(hotspot.title)).toHaveAttribute("aria-pressed", "true");
    }
  });

  it("closes the card from its close button and returns focus to the list", async () => {
    renderExplorer();
    const [first] = EXPLORER_HOTSPOTS;
    fireEvent.click(hotspotButton(first!.title));
    fireEvent.click(await within(cardRegion()).findByRole("button", { name: /close/i }));

    await waitFor(() =>
      expect(within(cardRegion()).queryByRole("article")).not.toBeInTheDocument(),
    );
    expect(hotspotButton(first!.title)).toHaveFocus();
  });

  it("Esc closes the card", async () => {
    renderExplorer();
    const hotspot = EXPLORER_HOTSPOTS[2]!;
    const button = hotspotButton(hotspot.title);
    fireEvent.click(button);
    expect(await within(cardRegion()).findByRole("article")).toBeInTheDocument();

    fireEvent.keyDown(button, { key: "Escape" });

    await waitFor(() =>
      expect(within(cardRegion()).queryByRole("article")).not.toBeInTheDocument(),
    );
    expect(button).toHaveAttribute("aria-pressed", "false");
  });

  it("reduced motion uses poster and still lists hotspots", () => {
    stubReducedMotion(true);
    canRender3D.mockReturnValue(true);
    renderExplorer();

    expect(within(section()).getByRole("img", { name: /earth/i })).toHaveAttribute(
      "src",
      "/images/earth-poster-explorer.webp",
    );
    expect(loadEarthScene).not.toHaveBeenCalled();
    EXPLORER_HOTSPOTS.forEach((hotspot) =>
      expect(hotspotButton(hotspot.title)).toBeInTheDocument(),
    );
    // Without the live globe there is nothing to rotate: no focus stop for it.
    expect(within(section()).queryByRole("application")).not.toBeInTheDocument();
  });

  it("shows a live countdown to the next sunrise aboard", () => {
    vi.useFakeTimers();
    renderExplorer();
    const readout = within(section()).getByText(/^\d{2}:\d{2}$/);
    const first = readout.textContent;
    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(readout.textContent).not.toBe(first);
  });
});
