import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { installAnchorNavigation, type AnchorScroller } from "../anchorNavigation";

let uninstall: () => void = () => undefined;
let link: HTMLAnchorElement;
let target: HTMLElement;

function click(init: MouseEventInit = {}): MouseEvent {
  const event = new MouseEvent("click", { bubbles: true, cancelable: true, button: 0, ...init });
  link.dispatchEvent(event);
  return event;
}

beforeEach(() => {
  document.body.innerHTML = `
    <a href="#journey"><span>Explore the journey</span></a>
    <section id="journey">Journey</section>
  `;
  link = document.querySelector("a")!;
  target = document.getElementById("journey")!;
  history.replaceState(null, "", "/");
});

afterEach(() => {
  uninstall();
  document.body.innerHTML = "";
});

describe("installAnchorNavigation", () => {
  it("glides with the smooth scroller, updates the hash and moves focus to the target", () => {
    const scroller: AnchorScroller = { scrollTo: vi.fn() };
    uninstall = installAnchorNavigation(() => scroller);

    // Clicks usually land on a child of the link.
    const event = new MouseEvent("click", { bubbles: true, cancelable: true, button: 0 });
    link.querySelector("span")!.dispatchEvent(event);

    expect(event.defaultPrevented).toBe(true);
    expect(scroller.scrollTo).toHaveBeenCalledWith(target, expect.any(Object));
    expect(location.hash).toBe("#journey");
    expect(document.activeElement).toBe(target);
    expect(target).toHaveAttribute("tabindex", "-1");
  });

  it("keeps native behaviour without a smooth scroller but still moves focus", () => {
    uninstall = installAnchorNavigation(() => null);

    const event = click();

    expect(event.defaultPrevented).toBe(false);
    expect(document.activeElement).toBe(target);
  });

  it.each([
    ["meta", { metaKey: true }],
    ["ctrl", { ctrlKey: true }],
    ["shift", { shiftKey: true }],
    ["alt", { altKey: true }],
    ["middle button", { button: 1 }],
  ])("ignores %s clicks", (_name, init) => {
    const scroller: AnchorScroller = { scrollTo: vi.fn() };
    uninstall = installAnchorNavigation(() => scroller);

    const event = click(init);

    expect(event.defaultPrevented).toBe(false);
    expect(scroller.scrollTo).not.toHaveBeenCalled();
    expect(document.activeElement).not.toBe(target);
  });

  it("ignores clicks another handler already handled", () => {
    const scroller: AnchorScroller = { scrollTo: vi.fn() };
    uninstall = installAnchorNavigation(() => scroller);
    link.addEventListener("click", (event) => event.preventDefault());

    click();

    expect(scroller.scrollTo).not.toHaveBeenCalled();
    expect(document.activeElement).not.toBe(target);
  });

  it("offsets by the header padding, less the target's own scroll margin", () => {
    const scroller: AnchorScroller = { scrollTo: vi.fn() };
    uninstall = installAnchorNavigation(() => scroller);
    document.documentElement.style.scrollPaddingTop = "72px";

    click();
    expect(scroller.scrollTo).toHaveBeenLastCalledWith(target, { offset: -72 });

    // A full-bleed pinned section cancels the header padding to land flush.
    target.style.scrollMarginTop = "-72px";
    click();
    expect(scroller.scrollTo).toHaveBeenLastCalledWith(target, { offset: 0 });

    document.documentElement.style.scrollPaddingTop = "";
  });

  it("ignores links to ids that do not exist", () => {
    const scroller: AnchorScroller = { scrollTo: vi.fn() };
    uninstall = installAnchorNavigation(() => scroller);
    link.setAttribute("href", "#nowhere");

    expect(click().defaultPrevented).toBe(false);
    expect(scroller.scrollTo).not.toHaveBeenCalled();
  });

  it("leaves malformed hashes to the browser instead of throwing", () => {
    const scroller: AnchorScroller = { scrollTo: vi.fn() };
    uninstall = installAnchorNavigation(() => scroller);
    link.setAttribute("href", "#%E0%A4%A");
    // A throwing listener does not reach dispatchEvent's caller: it is reported as an error event.
    const errors: unknown[] = [];
    const onError = (event: ErrorEvent) => {
      errors.push(event.error);
      event.preventDefault();
    };
    window.addEventListener("error", onError);

    expect(click().defaultPrevented).toBe(false);
    window.removeEventListener("error", onError);
    expect(errors).toEqual([]);
    expect(scroller.scrollTo).not.toHaveBeenCalled();
  });

  it("stops listening once uninstalled", () => {
    const scroller: AnchorScroller = { scrollTo: vi.fn() };
    installAnchorNavigation(() => scroller)();

    click();

    expect(scroller.scrollTo).not.toHaveBeenCalled();
  });
});
