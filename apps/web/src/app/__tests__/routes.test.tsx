import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { routes } from "../routes";

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  return render(<RouterProvider router={router} />);
}

// The reserve route is code-split. In a fresh test worker its first dynamic import
// has to transform and evaluate the whole reserve graph (motion, react-hook-form, ...),
// which can exceed findBy's 1 s window while other files compete for CPU. Warm the
// module cache once, outside any assertion window, so each test only exercises the
// route's lazy() wiring, not cold-start cost.
beforeAll(async () => {
  await import("../../features/reserve/ReservePage");
}, 60_000);

beforeEach(() => {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(new Response(JSON.stringify({ success: true, data: {} }))),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("routes", () => {
  it("renders the layout landmarks and the landing page at /", async () => {
    renderAt("/");

    expect(await screen.findByRole("heading", { level: 1 })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Skip to content" })).toHaveAttribute("href", "#main");
    expect(screen.getByRole("main")).toHaveAttribute("id", "main");
    expect(screen.getByRole("link", { name: "Veyra Orbital, home" })).toHaveAttribute("href", "/");
    const nav = screen.getByRole("navigation", { name: "Primary" });
    expect(nav).toContainElement(
      screen.getAllByRole("link", { name: /Reserve a seat/ })[0] ?? null,
    );
  });

  it("pings the API health endpoint exactly once on load", async () => {
    renderAt("/");
    await screen.findByRole("heading", { level: 1 });
    const healthCalls = vi.mocked(fetch).mock.calls.filter(([url]) => url === "/api/health");
    expect(healthCalls).toHaveLength(1);
  });

  it("lazy-loads the reserve page at /reserve", async () => {
    renderAt("/reserve");
    expect(
      await screen.findByRole("heading", { level: 1, name: "Reserve a seat" }),
    ).toBeInTheDocument();
  });

  it("hides the header reserve CTA on /reserve", async () => {
    renderAt("/reserve");
    await screen.findByRole("heading", { level: 1, name: "Reserve a seat" });
    expect(screen.queryByRole("link", { name: /Reserve a seat/ })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Veyra Orbital, home" })).toBeInTheDocument();
  });

  it("footer anchor links target existing section ids", async () => {
    renderAt("/");
    await screen.findByRole("heading", { level: 1 });
    const footer = screen.getByRole("contentinfo");
    const anchors = within(footer)
      .getAllByRole("link")
      .map((link) => link.getAttribute("href") ?? "")
      .filter((href) => href.startsWith("#"));
    expect(anchors.length).toBeGreaterThanOrEqual(5);
    for (const href of anchors) {
      expect(document.getElementById(href.slice(1)), href).not.toBeNull();
    }
  });

  it("header gains background after scroll", async () => {
    renderAt("/");
    await screen.findByRole("heading", { level: 1 });
    const header = screen.getByRole("link", { name: "Veyra Orbital, home" }).closest("header");
    expect(header).toHaveAttribute("data-scrolled", "false");

    act(() => {
      Object.defineProperty(window, "scrollY", { configurable: true, value: 200 });
      fireEvent.scroll(window);
    });
    await waitFor(() => expect(header).toHaveAttribute("data-scrolled", "true"));

    act(() => {
      Object.defineProperty(window, "scrollY", { configurable: true, value: 0 });
      fireEvent.scroll(window);
    });
    await waitFor(() => expect(header).toHaveAttribute("data-scrolled", "false"));
  });

  it("renders a 404 for unknown paths", async () => {
    renderAt("/nowhere");
    expect(
      await screen.findByRole("heading", { level: 1, name: /drifted out of orbit/ }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Return home/ })).toHaveAttribute("href", "/");
  });
});
