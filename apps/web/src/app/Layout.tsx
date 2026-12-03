import { useEffect } from "react";
import { Link, Outlet, ScrollRestoration, useLocation } from "react-router";
import { Button } from "../components/ui/Button";
import { Wordmark } from "../components/ui/Wordmark";
import { Footer } from "../features/landing/Footer";
import { cn } from "../lib/cn";
import { api } from "../lib/api";
import { installAnchorNavigation } from "../lib/anchorNavigation";
import { getSmoothScroller, useLenis, useReducedMotion } from "../lib/motion";
import { useScrolledPast } from "../lib/useScrolledPast";

/** Scroll depth (px) past which the header sets its own background. */
const HEADER_SOLID_AFTER_PX = 24;

function SkipLink() {
  return (
    <a
      href="#main"
      className="sr-only rounded-pill bg-ink text-step--1 font-medium text-space focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-5 focus:py-3"
    >
      Skip to content
    </a>
  );
}

function Header() {
  // The CTA would only link to the page the visitor is already on.
  const onReserve = useLocation().pathname.startsWith("/reserve");
  // Transparent over the hero; once content scrolls under it, a blurred space-coloured bar.
  const scrolled = useScrolledPast(HEADER_SOLID_AFTER_PX);
  return (
    <header
      data-scrolled={scrolled}
      className={cn(
        "fixed inset-x-0 top-0 z-40 border-b transition-[background-color,border-color,backdrop-filter] duration-(--duration-feedback) ease-out-quint motion-reduce:transition-none",
        scrolled
          ? "border-line bg-space/80 backdrop-blur-md backdrop-saturate-150"
          : "border-transparent",
      )}
    >
      {/* Soft fade so the header stays legible over the hero imagery without a hard bar. */}
      <div
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute inset-0 h-[160%] bg-linear-to-b from-space/85 via-space/40 to-transparent transition-opacity duration-(--duration-feedback) motion-reduce:transition-none",
          scrolled && "opacity-0",
        )}
      />
      <div className="container-page relative flex h-header items-center justify-between">
        <Link to="/" aria-label="Veyra Orbital, home" className="flex items-center text-ink">
          <Wordmark />
        </Link>
        {!onReserve && (
          <nav aria-label="Primary">
            <Button to="/reserve" variant="ghost" size="sm">
              Reserve a seat
            </Button>
          </nav>
        )}
      </div>
    </header>
  );
}

export function Layout() {
  const reducedMotion = useReducedMotion();
  useLenis(!reducedMotion);

  // Warm the API host (free tier cold start) long before the form needs it.
  // The one ping per page load: it covers the hero and direct /reserve entries alike.
  useEffect(() => {
    api.ping();
  }, []);

  // `#id` links glide with Lenis (when running) and always move focus to their target.
  useEffect(() => installAnchorNavigation(getSmoothScroller), []);

  return (
    <>
      <SkipLink />
      <Header />
      <main id="main" tabIndex={-1} className="outline-none">
        <Outlet />
      </main>
      <Footer />
      <ScrollRestoration />
    </>
  );
}
