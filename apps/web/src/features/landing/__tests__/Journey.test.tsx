import { render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// The GSAP timeline is loaded on demand; the spy stands in for it (and for ScrollTrigger).
const createJourneyTimeline = vi.hoisted(() =>
  vi.fn(() => Promise.resolve({ revert: vi.fn(), scrollToChapter: vi.fn() })),
);
vi.mock("../Journey/journeyTimeline", () => ({ createJourneyTimeline }));

import { CHAPTERS, JOURNEY } from "../Journey/chapters";
import { Journey } from "../Journey/Journey";

interface MediaState {
  reduce: boolean;
  desktop: boolean;
}

function stubMedia({ reduce, desktop }: MediaState) {
  vi.stubGlobal(
    "matchMedia",
    vi.fn((query: string) => ({
      matches:
        (query.includes("reduce") && reduce) || (query.includes("min-width: 768px") && desktop),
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

function journeySection() {
  return screen.getByRole("region", { name: JOURNEY.title });
}

beforeEach(() => {
  createJourneyTimeline.mockClear();
  stubMedia({ reduce: false, desktop: true });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Journey", () => {
  it("renders 4 chapters in order as headings", () => {
    render(<Journey />);

    const section = journeySection();
    expect(section).toHaveAttribute("id", "journey");
    expect(within(section).getByRole("heading", { level: 2 })).toHaveTextContent(JOURNEY.title);
    const titles = within(section)
      .getAllByRole("heading", { level: 3 })
      .map((heading) => heading.textContent);
    expect(titles).toEqual(CHAPTERS.map((chapter) => chapter.title));
    expect(CHAPTERS.map((chapter) => chapter.id)).toEqual(["launch", "orbit", "station", "return"]);
  });

  it("keeps every chapter's copy and stat in the DOM", () => {
    render(<Journey />);

    for (const chapter of CHAPTERS) {
      expect(screen.getByText(chapter.line)).toBeInTheDocument();
      expect(screen.getByText(chapter.stat.value)).toBeInTheDocument();
    }
  });

  it("pins with a scroll timeline on desktop when motion is allowed", async () => {
    render(<Journey />);

    await waitFor(() => expect(createJourneyTimeline).toHaveBeenCalledTimes(1));
    expect(journeySection()).toHaveAttribute("data-layout", "pinned");
    expect(screen.getByRole("navigation", { name: JOURNEY.railLabel })).toBeInTheDocument();
  });

  it("does not create ScrollTrigger under reduced motion", async () => {
    stubMedia({ reduce: true, desktop: true });
    render(<Journey />);

    expect(journeySection()).toHaveAttribute("data-layout", "stacked");
    // Let any (wrongly) scheduled dynamic import settle before asserting.
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(createJourneyTimeline).not.toHaveBeenCalled();
  });

  it("stacks without pin below 768px", async () => {
    stubMedia({ reduce: false, desktop: false });
    render(<Journey />);

    expect(journeySection()).toHaveAttribute("data-layout", "stacked");
    expect(screen.queryByRole("navigation", { name: JOURNEY.railLabel })).not.toBeInTheDocument();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(createJourneyTimeline).not.toHaveBeenCalled();
  });

  it("falls back to stacked chapters if the timeline fails to load", async () => {
    createJourneyTimeline.mockRejectedValueOnce(new Error("chunk failed"));
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    render(<Journey />);

    await waitFor(() => expect(journeySection()).toHaveAttribute("data-layout", "stacked"));
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });
});
