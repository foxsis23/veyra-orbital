import { act, render, screen, waitFor } from "@testing-library/react";
import { useEffect } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { canRender3D, loadEarthScene, idleGate } = vi.hoisted(() => ({
  canRender3D: vi.fn<() => boolean>(),
  loadEarthScene: vi.fn(),
  /** Load+idle gate: opens immediately unless a test holds it shut. */
  idleGate: { held: false, pending: [] as Array<() => void> },
}));

vi.mock("../../../lib/device", () => ({ canRender3D }));
vi.mock("../../../lib/afterLoadIdle", () => ({
  whenIdleAfterLoad: (callback: () => void) => {
    if (idleGate.held) idleGate.pending.push(callback);
    else callback();
    return () => {};
  },
}));
vi.mock("../loadEarthScene", () => ({ loadEarthScene }));

/** Fresh module per test: React.lazy caches the resolved scene module. */
async function importLazyEarth() {
  vi.resetModules();
  return (await import("../LazyEarth")).LazyEarth;
}

type ObserverCallback = (entries: Array<Pick<IntersectionObserverEntry, "isIntersecting">>) => void;
let observerCallbacks: ObserverCallback[] = [];

/** Controllable IntersectionObserver: tests decide when the element is near the viewport. */
class ObserverStub {
  constructor(callback: ObserverCallback) {
    observerCallbacks.push(callback);
  }
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
}

/** Report the same intersection state to every observer (enter and exit margins). */
function setNearViewport(isIntersecting: boolean) {
  act(() => {
    observerCallbacks.forEach((callback) => callback([{ isIntersecting }]));
  });
}

function enterViewport() {
  setNearViewport(true);
}

function stubReducedMotion(reduce: boolean) {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: reduce && query.includes("prefers-reduced-motion"),
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
}

function FakeScene() {
  return <div data-testid="earth-scene" />;
}

beforeEach(() => {
  observerCallbacks = [];
  idleGate.held = false;
  idleGate.pending = [];
  vi.stubGlobal("IntersectionObserver", ObserverStub);
  stubReducedMotion(false);
  canRender3D.mockReturnValue(true);
  loadEarthScene.mockResolvedValue({ default: FakeScene });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("LazyEarth", () => {
  it("renders poster when canRender3D is false", async () => {
    const LazyEarth = await importLazyEarth();
    canRender3D.mockReturnValue(false);
    render(<LazyEarth preset="explorer" />);
    enterViewport();

    const poster = screen.getByRole("img", { name: /earth/i });
    expect(poster).toHaveAttribute("src", "/images/earth-poster-explorer.webp");
    expect(loadEarthScene).not.toHaveBeenCalled();
  });

  it("renders the hero poster as decorative", async () => {
    const LazyEarth = await importLazyEarth();
    canRender3D.mockReturnValue(false);
    const { container } = render(<LazyEarth preset="hero" />);
    const poster = container.querySelector("img");
    expect(poster).toHaveAttribute("src", "/images/earth-poster-hero.webp");
    expect(poster).toHaveAttribute("alt", "");
  });

  it("does not import scene module under reduced motion", async () => {
    const LazyEarth = await importLazyEarth();
    stubReducedMotion(true);
    render(<LazyEarth preset="hero" />);
    enterViewport();

    expect(loadEarthScene).not.toHaveBeenCalled();
    expect(screen.queryByTestId("earth-scene")).not.toBeInTheDocument();
  });

  it("does not import the scene before the element nears the viewport", async () => {
    const LazyEarth = await importLazyEarth();
    render(<LazyEarth preset="hero" />);
    expect(loadEarthScene).not.toHaveBeenCalled();
  });

  it("waits for page load and an idle main thread before probing or importing the scene", async () => {
    const LazyEarth = await importLazyEarth();
    idleGate.held = true;
    render(<LazyEarth preset="hero" />);
    enterViewport();
    expect(canRender3D).not.toHaveBeenCalled();
    expect(loadEarthScene).not.toHaveBeenCalled();

    act(() => idleGate.pending.forEach((open) => open()));
    enterViewport();
    expect(await screen.findByTestId("earth-scene")).toBeInTheDocument();
    expect(canRender3D).toHaveBeenCalledTimes(1);
  });

  it("keeps the poster on phones when asked to", async () => {
    const LazyEarth = await importLazyEarth();
    vi.stubGlobal("matchMedia", (query: string) => ({
      matches: query.includes("pointer: coarse"),
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
    render(<LazyEarth preset="hero" posterOnPhones />);
    enterViewport();

    expect(loadEarthScene).not.toHaveBeenCalled();
    expect(screen.queryByTestId("earth-scene")).not.toBeInTheDocument();
  });

  it("imports and mounts the scene on a capable device near the viewport", async () => {
    const LazyEarth = await importLazyEarth();
    render(<LazyEarth preset="hero" />);
    enterViewport();

    expect(await screen.findByTestId("earth-scene")).toBeInTheDocument();
    expect(loadEarthScene).toHaveBeenCalledTimes(1);
  });

  it("unmounts the scene when it leaves the viewport and remounts when it returns", async () => {
    const LazyEarth = await importLazyEarth();
    const { container } = render(<LazyEarth preset="hero" />);
    enterViewport();
    expect(await screen.findByTestId("earth-scene")).toBeInTheDocument();

    setNearViewport(false);
    expect(screen.queryByTestId("earth-scene")).not.toBeInTheDocument();
    expect(container.querySelector("img")).toHaveAttribute("src", "/images/earth-poster-hero.webp");

    enterViewport();
    expect(await screen.findByTestId("earth-scene")).toBeInTheDocument();
  });

  it("keeps the poster if the scene module fails to load", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    loadEarthScene.mockRejectedValue(new Error("chunk failed"));
    const LazyEarth = await importLazyEarth();
    const { container } = render(<LazyEarth preset="hero" />);
    enterViewport();

    await act(async () => {
      await Promise.resolve();
    });
    expect(container.querySelector("img")).toHaveAttribute("src", "/images/earth-poster-hero.webp");
    expect(screen.queryByTestId("earth-scene")).not.toBeInTheDocument();
  });

  it("reports when the live scene is on screen and when it gives way to the poster", async () => {
    function ReadyScene({ onReady }: { onReady?: () => void }) {
      useEffect(() => onReady?.(), [onReady]);
      return <div data-testid="earth-scene" />;
    }
    loadEarthScene.mockResolvedValue({ default: ReadyScene });
    const onLiveChange = vi.fn();
    const LazyEarth = await importLazyEarth();
    render(<LazyEarth preset="explorer" interactive onLiveChange={onLiveChange} />);
    enterViewport();

    await waitFor(() => expect(onLiveChange).toHaveBeenLastCalledWith(true));
    setNearViewport(false);
    expect(onLiveChange).toHaveBeenLastCalledWith(false);
  });
});
