import { CABIN_SLUGS } from "@veyra/shared";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { domAnimation, LazyMotion } from "motion/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { STATION } from "../content";
import { Station } from "../Station/Station";

interface MediaState {
  reduce?: boolean;
  hover?: boolean;
  /** Viewport at or above Tailwind's `lg` (1024px). */
  wide?: boolean;
}

function stubMedia({ reduce = false, hover = false, wide = false }: MediaState) {
  vi.stubGlobal(
    "matchMedia",
    vi.fn((query: string) => ({
      matches:
        (reduce && query.includes("reduce")) ||
        (hover && query.includes("hover")) ||
        (wide && query.includes("min-width: 1024px")),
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

function renderStation() {
  return render(
    <LazyMotion features={domAnimation} strict>
      <MemoryRouter>
        <Station />
      </MemoryRouter>
    </LazyMotion>,
  );
}

function section() {
  return screen.getByRole("region", { name: STATION.title });
}

function cabinArticle(name: string) {
  return within(section()).getByRole("article", { name });
}

beforeEach(() => {
  stubMedia({});
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("Station", () => {
  it("is a labelled landing section with its own anchor", () => {
    renderStation();
    expect(section()).toHaveAttribute("id", "station");
    expect(within(section()).getByRole("heading", { level: 2 })).toHaveTextContent(STATION.title);
  });

  it("lists one cabin per cabin slug, in reservation order", () => {
    renderStation();
    expect(STATION.cabins.map((cabin) => cabin.slug)).toEqual([...CABIN_SLUGS]);
    const names = within(section())
      .getAllByRole("heading", { level: 3 })
      .map((heading) => heading.textContent);
    expect(names).toEqual(expect.arrayContaining(["Ascent", "Orbit", "Zenith"]));
  });

  it("each cabin links to /reserve?tier=<slug>", () => {
    renderStation();
    for (const cabin of STATION.cabins) {
      const link = within(cabinArticle(cabin.name)).getByRole("link", {
        name: `Reserve ${cabin.name}`,
      });
      expect(link).toHaveAttribute("href", `/reserve?tier=${cabin.slug}`);
    }
  });

  it("prices formatted as USD without decimals", () => {
    renderStation();
    const expected = { Ascent: "$1,250,000", Orbit: "$2,400,000", Zenith: "$4,800,000" };
    for (const [name, price] of Object.entries(expected)) {
      const article = cabinArticle(name);
      expect(within(article).getByText(price)).toBeInTheDocument();
      expect(article.textContent).not.toMatch(/\$[\d,]+\.\d/);
    }
  });

  it("shows each cabin's size, view and details", () => {
    renderStation();
    for (const cabin of STATION.cabins) {
      const article = cabinArticle(cabin.name);
      expect(within(article).getByText(cabin.size)).toBeInTheDocument();
      expect(within(article).getByText(cabin.view)).toBeInTheDocument();
      const items = within(article)
        .getAllByRole("listitem")
        .map((item) => item.textContent);
      expect(items).toEqual([...cabin.details]);
    }
  });

  function viewsList() {
    return within(section()).getByRole("list", { name: STATION.views.title });
  }

  it("renders the views as lazy images with explicit dimensions and alt text", () => {
    renderStation();
    const images = within(viewsList()).getAllByRole("img");
    expect(images).toHaveLength(STATION.views.items.length);
    images.forEach((image, index) => {
      const view = STATION.views.items[index]!;
      expect(image).toHaveAttribute("alt", view.image.alt);
      expect(image).toHaveAttribute("width", String(view.image.width));
      expect(image).toHaveAttribute("height", String(view.image.height));
      expect(image).toHaveAttribute("loading", "lazy");
      expect(image).toHaveAttribute("decoding", "async");
    });
  });

  it("makes the views strip a focusable scroll region below lg", () => {
    stubMedia({ wide: false });
    renderStation();
    const scroller = within(section()).getByRole("region", { name: STATION.views.label });
    expect(scroller).toHaveAttribute("tabindex", "0");
    expect(scroller).toContainElement(viewsList());
  });

  it("drops the scroll region and its tab stop from lg up, where nothing scrolls", () => {
    stubMedia({ wide: true });
    renderStation();
    expect(
      within(section()).queryByRole("region", { name: STATION.views.label }),
    ).not.toBeInTheDocument();
    expect(viewsList().closest("[tabindex]")).toBeNull();
  });
});

describe("Station experiences", () => {
  function experienceButton(title: string) {
    return within(section()).getByRole("button", { name: new RegExp(title) });
  }

  it("experience toggles aria-expanded and reveals description", async () => {
    renderStation();
    const [first] = STATION.experiences.items;
    const button = experienceButton(first!.title);
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByText(first!.description)).not.toBeInTheDocument();

    fireEvent.click(button);
    expect(button).toHaveAttribute("aria-expanded", "true");
    const region = screen.getByRole("region", { name: new RegExp(first!.title) });
    expect(button).toHaveAttribute("aria-controls", region.id);
    expect(within(region).getByText(first!.description)).toBeInTheDocument();

    fireEvent.click(button);
    expect(button).toHaveAttribute("aria-expanded", "false");
    await waitFor(() => expect(screen.queryByText(first!.description)).not.toBeInTheDocument());
  });

  it("opens one experience at a time", () => {
    renderStation();
    const [first, second] = STATION.experiences.items;
    fireEvent.click(experienceButton(first!.title));
    fireEvent.click(experienceButton(second!.title));
    expect(experienceButton(first!.title)).toHaveAttribute("aria-expanded", "false");
    expect(experienceButton(second!.title)).toHaveAttribute("aria-expanded", "true");
  });

  it("numbers each experience", () => {
    renderStation();
    STATION.experiences.items.forEach((item, index) => {
      expect(experienceButton(item.title)).toHaveTextContent(String(index + 1).padStart(2, "0"));
    });
  });

  it("a single click opens a row and it stays open", () => {
    vi.useFakeTimers();
    stubMedia({ hover: true });
    renderStation();
    const [, second] = STATION.experiences.items;
    const button = experienceButton(second!.title);
    // A mouse user rests on the row before clicking it: the click must open, not close.
    fireEvent.pointerEnter(button, { pointerType: "mouse" });
    act(() => vi.advanceTimersByTime(500));
    fireEvent.click(button);
    fireEvent.pointerLeave(button, { pointerType: "mouse" });
    act(() => vi.runAllTimers());
    expect(button).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText(second!.description)).toBeInTheDocument();
  });

  it("does not expand on hover alone", () => {
    vi.useFakeTimers();
    stubMedia({ hover: true });
    renderStation();
    const [, second] = STATION.experiences.items;
    const button = experienceButton(second!.title);
    fireEvent.pointerEnter(button, { pointerType: "mouse" });
    act(() => vi.runAllTimers());
    expect(button).toHaveAttribute("aria-expanded", "false");
  });

  it("reveals descriptions without animation under reduced motion", () => {
    stubMedia({ reduce: true });
    renderStation();
    const [first] = STATION.experiences.items;
    fireEvent.click(experienceButton(first!.title));
    fireEvent.click(experienceButton(first!.title));
    // No exit animation to wait for: gone immediately.
    expect(screen.queryByText(first!.description)).not.toBeInTheDocument();
  });
});
