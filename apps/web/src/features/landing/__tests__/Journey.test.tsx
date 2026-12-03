import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// The GSAP timeline is loaded on demand; the spy stands in for it (and for ScrollTrigger).
const { handle, createJourneyTimeline } = vi.hoisted(() => {
  const handle = { revert: vi.fn(), scrollToChapter: vi.fn() };
  return { handle, createJourneyTimeline: vi.fn(() => Promise.resolve(handle)) };
});
vi.mock("../Journey/journeyTimeline", () => ({ createJourneyTimeline }));

import { CHAPTERS, JOURNEY } from "../Journey/chapters";
import { Journey } from "../Journey/Journey";

interface MediaState {
  reduce: boolean;
  desktop: boolean;
}

/** matchMedia stub whose answers can change mid-test (`media.set`), notifying subscribers. */
function stubMedia(initial: MediaState) {
  let state = initial;
  const listeners = new Set<() => void>();
  vi.stubGlobal(
    "matchMedia",
    vi.fn((query: string) => ({
      get matches() {
        return (
          (query.includes("reduce") && state.reduce) ||
          (query.includes("min-width: 768px") && state.desktop)
        );
      },
      media: query,
      onchange: null,
      addEventListener: (_type: string, listener: () => void) => listeners.add(listener),
      removeEventListener: (_type: string, listener: () => void) => listeners.delete(listener),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  );
  return {
    set(next: MediaState) {
      state = next;
      act(() => listeners.forEach((listener) => listener()));
    },
  };
}

function railButton(name: RegExp) {
  return within(screen.getByRole("navigation", { name: JOURNEY.railLabel })).getByRole("button", {
    name,
  });
}

function journeySection() {
  return screen.getByRole("region", { name: JOURNEY.title });
}

beforeEach(() => {
  createJourneyTimeline.mockClear();
  handle.revert.mockClear();
  handle.scrollToChapter.mockClear();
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

  it("reserves the pin's scroll length before the timeline loads, so later sections do not shift", () => {
    render(<Journey />);

    expect(journeySection().className).toContain("+300vh");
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

  it("reverts the timeline on unmount", async () => {
    const { unmount } = render(<Journey />);
    await waitFor(() => expect(railButton(/station/i)).not.toHaveAttribute("aria-disabled"));

    unmount();

    expect(handle.revert).toHaveBeenCalledTimes(1);
  });

  it("reverts a timeline that finishes loading after unmount", async () => {
    let resolve: (value: typeof handle) => void = () => undefined;
    createJourneyTimeline.mockImplementationOnce(
      () => new Promise<typeof handle>((done) => (resolve = done)),
    );
    const { unmount } = render(<Journey />);
    await waitFor(() => expect(createJourneyTimeline).toHaveBeenCalledTimes(1));

    unmount();
    expect(handle.revert).not.toHaveBeenCalled();
    await act(async () => resolve(handle));

    expect(handle.revert).toHaveBeenCalledTimes(1);
  });

  it("reverts and stacks when the viewport drops below 768px", async () => {
    const media = stubMedia({ reduce: false, desktop: true });
    render(<Journey />);
    await waitFor(() => expect(railButton(/station/i)).not.toHaveAttribute("aria-disabled"));

    media.set({ reduce: false, desktop: false });

    expect(handle.revert).toHaveBeenCalledTimes(1);
    expect(journeySection()).toHaveAttribute("data-layout", "stacked");
  });

  it("keeps the rail inert until the timeline is ready, then scrolls to a chapter", async () => {
    render(<Journey />);
    const station = railButton(/station/i);
    expect(station).toHaveAttribute("aria-disabled", "true");
    fireEvent.click(station);
    expect(handle.scrollToChapter).not.toHaveBeenCalled();

    await waitFor(() => expect(station).not.toHaveAttribute("aria-disabled"));
    fireEvent.click(station);

    expect(handle.scrollToChapter).toHaveBeenCalledWith(2);
  });
});
