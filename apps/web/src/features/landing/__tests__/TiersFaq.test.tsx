import { CABIN_SLUGS } from "@veyra/shared";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { domAnimation, LazyMotion } from "motion/react";
import type { ReactNode } from "react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { formatPrice } from "../../../lib/format";
import { FAQ, FOOTER, STATION, TIERS } from "../content";
import { Faq } from "../Faq";
import { Footer } from "../Footer";
import { Tiers } from "../Tiers";

function renderWithProviders(ui: ReactNode) {
  return render(
    <LazyMotion features={domAnimation} strict>
      <MemoryRouter>{ui}</MemoryRouter>
    </LazyMotion>,
  );
}

function tiersSection() {
  return screen.getByRole("region", { name: TIERS.title });
}

function tierArticle(name: string) {
  return within(tiersSection()).getByRole("article", { name: new RegExp(`^${name}`) });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Tiers", () => {
  it("is a labelled landing section anchored at #tiers", () => {
    renderWithProviders(<Tiers />);
    expect(tiersSection()).toHaveAttribute("id", "tiers");
  });

  it("three tiers with reserve links", () => {
    renderWithProviders(<Tiers />);
    expect(within(tiersSection()).getAllByRole("article")).toHaveLength(3);
    for (const cabin of STATION.cabins) {
      const link = within(tierArticle(cabin.name)).getByRole("link", {
        name: `Reserve ${cabin.name}`,
      });
      expect(link).toHaveAttribute("href", `/reserve?tier=${cabin.slug}`);
    }
  });

  it("tier prices come from cabin content (single source)", () => {
    // Tiers carry no name or price of their own: both are read from STATION.cabins.
    expect(TIERS.items.map((tier) => tier.slug)).toEqual([...CABIN_SLUGS]);
    for (const tier of TIERS.items) {
      expect(tier).not.toHaveProperty("name");
      expect(tier).not.toHaveProperty("priceFromUsd");
    }
    renderWithProviders(<Tiers />);
    for (const cabin of STATION.cabins) {
      const article = tierArticle(cabin.name);
      expect(within(article).getByText(formatPrice(cabin.priceFromUsd))).toBeInTheDocument();
      expect(article.textContent).not.toMatch(/\$[\d,]+\.\d/);
    }
  });

  it("lists each tier's inclusions, higher tiers inheriting the one below", () => {
    renderWithProviders(<Tiers />);
    for (const tier of TIERS.items) {
      const cabin = STATION.cabins.find((item) => item.slug === tier.slug)!;
      const article = tierArticle(cabin.name);
      const items = within(article)
        .getAllByRole("listitem")
        .map((item) => item.textContent);
      expect(items).toEqual([...tier.inclusions]);
      if (tier.inherits) {
        expect(within(article).getByText(tier.inherits)).toBeInTheDocument();
      }
    }
    expect(TIERS.items[0]!.inherits).toBeUndefined();
    expect(TIERS.items[1]!.inherits).toMatch(/Everything in Ascent/);
    expect(TIERS.items[2]!.inherits).toMatch(/Everything in Orbit/);
  });

  it("features the middle tier with a quiet label", () => {
    renderWithProviders(<Tiers />);
    expect(within(tierArticle("Orbit")).getByText(TIERS.featuredLabel)).toBeInTheDocument();
    expect(within(tierArticle("Ascent")).queryByText(TIERS.featuredLabel)).toBeNull();
    expect(within(tiersSection()).getByText(TIERS.note)).toBeInTheDocument();
  });
});

describe("FAQ", () => {
  function faqSection() {
    return screen.getByRole("region", { name: FAQ.title });
  }

  it("is anchored at #faq with eight questions", () => {
    renderWithProviders(<Faq />);
    expect(faqSection()).toHaveAttribute("id", "faq");
    expect(FAQ.items).toHaveLength(8);
    expect(within(faqSection()).getAllByRole("button")).toHaveLength(8);
  });

  it("FAQ toggles aria-expanded", async () => {
    renderWithProviders(<Faq />);
    const [first, second] = FAQ.items;
    const button = screen.getByRole("button", { name: first!.question });
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByText(first!.answer)).not.toBeInTheDocument();

    fireEvent.click(button);
    expect(button).toHaveAttribute("aria-expanded", "true");
    const region = screen.getByRole("region", { name: first!.question });
    expect(button).toHaveAttribute("aria-controls", region.id);
    expect(within(region).getByText(first!.answer)).toBeInTheDocument();

    // Several answers can be open at once.
    const next = screen.getByRole("button", { name: second!.question });
    fireEvent.click(next);
    expect(button).toHaveAttribute("aria-expanded", "true");
    expect(next).toHaveAttribute("aria-expanded", "true");

    fireEvent.click(button);
    expect(button).toHaveAttribute("aria-expanded", "false");
    await waitFor(() => expect(screen.queryByText(first!.answer)).not.toBeInTheDocument());
  });

  it("opens and closes without height animation under reduced motion", () => {
    vi.stubGlobal(
      "matchMedia",
      vi.fn((query: string) => ({
        matches: query.includes("reduce"),
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    );
    renderWithProviders(<Faq />);
    const [first] = FAQ.items;
    const button = screen.getByRole("button", { name: first!.question });
    fireEvent.click(button);
    const region = screen.getByRole("region", { name: first!.question });
    expect(region).not.toHaveClass("overflow-hidden");
    expect(region).not.toHaveAttribute("style");
    fireEvent.click(button);
    // Gone at once: no exit animation to wait for.
    expect(screen.queryByText(first!.answer)).not.toBeInTheDocument();
  });

  it("states the age limits the reserve form enforces", () => {
    const age = FAQ.items.find((item) => /age/i.test(item.question));
    expect(age?.answer).toMatch(/18 and 80/);
  });
});

describe("Footer", () => {
  it("has the wordmark, a reserve CTA, the fictional legal line and the imagery credit", () => {
    renderWithProviders(<Footer />);
    const footer = screen.getByRole("contentinfo");
    expect(within(footer).getByText(FOOTER.wordmark)).toBeInTheDocument();
    expect(within(footer).getByRole("link", { name: /Reserve a seat/ })).toHaveAttribute(
      "href",
      "/reserve",
    );
    expect(within(footer).getByText(FOOTER.legal)).toBeInTheDocument();
    expect(within(footer).getByRole("link", { name: FOOTER.credit.label })).toHaveAttribute(
      "href",
      FOOTER.credit.href,
    );
  });

  it("links to every landing section", () => {
    renderWithProviders(<Footer />);
    const anchors = within(screen.getByRole("contentinfo"))
      .getAllByRole("link")
      .map((link) => link.getAttribute("href"))
      .filter((href) => href?.startsWith("#"));
    expect(anchors).toEqual(["#journey", "#station", "#explorer", "#tiers", "#faq"]);
  });
});
