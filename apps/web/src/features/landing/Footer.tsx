import { Link, useLocation } from "react-router";
import { Button } from "../../components/ui/Button";
import { FOOTER, type CtaLink } from "./content";

const linkClass =
  "inline-block py-1 text-step--1 text-ink-muted transition-colors duration-(--duration-feedback) hover:text-ink";

/**
 * In-page anchors stay `#id` on the landing page, where the delegated anchor
 * handler glides to them; from any other route they lead back to `/#id`.
 */
function FooterLink({ link, onLanding }: { link: CtaLink; onLanding: boolean }) {
  if (link.href.startsWith("#")) {
    return (
      <a href={onLanding ? link.href : `/${link.href}`} className={linkClass}>
        {link.label}
      </a>
    );
  }
  return (
    <Link to={link.href} className={linkClass}>
      {link.label}
    </Link>
  );
}

function LinkColumns({ onLanding }: { onLanding: boolean }) {
  return (
    <div className="grid max-w-md grid-cols-2 gap-m sm:gap-x-2xl lg:max-w-none">
      {FOOTER.groups.map((group) => (
        <nav key={group.title} aria-label={group.title}>
          <p className="eyebrow text-[0.6875rem] text-ink-faint">{group.title}</p>
          <ul className="mt-s flex flex-col gap-xs">
            {group.links.map((link) => (
              <li key={link.href}>
                <FooterLink link={link} onLanding={onLanding} />
              </li>
            ))}
          </ul>
        </nav>
      ))}
    </div>
  );
}

/**
 * Site footer (spec 7.4 item 7): a closing line and the last reserve CTA, the
 * section links, the wordmark set large, then the fictional legal line and the
 * imagery credit. Rendered by the layout, outside <main>, so it is the page's
 * contentinfo landmark on every route.
 */
export function Footer() {
  const { pathname } = useLocation();
  const onLanding = pathname === "/";
  const onReserve = pathname.startsWith("/reserve");

  return (
    <footer className="border-t border-line pt-2xl pb-m">
      <div className="container-page">
        <div className="grid gap-2xl lg:grid-cols-12 lg:gap-x-m">
          <div className="lg:col-span-7">
            <p className="display-type max-w-[20ch] text-step-4 text-ink">{FOOTER.closing}</p>
            {!onReserve && (
              <div className="mt-l">
                <Button to={FOOTER.cta.href} arrow>
                  {FOOTER.cta.label}
                </Button>
              </div>
            )}
          </div>
          <div className="lg:col-span-4 lg:col-start-9 lg:pt-xs">
            <LinkColumns onLanding={onLanding} />
          </div>
        </div>

        {/* Sized in container units so the wordmark spans the column edge to edge at any width. */}
        <div className="@container mt-3xl">
          <p
            aria-hidden="true"
            className="font-display text-[14.4cqw] leading-[0.9] font-light tracking-display whitespace-nowrap text-ink uppercase select-none"
          >
            {FOOTER.wordmark}
          </p>
        </div>

        <div className="mt-l flex flex-col gap-xs border-t border-line pt-m text-[0.75rem] text-ink-faint sm:flex-row sm:items-baseline sm:justify-between">
          <p>{FOOTER.legal}</p>
          <a
            href={FOOTER.credit.href}
            target="_blank"
            rel="noreferrer"
            className="transition-colors duration-(--duration-feedback) hover:text-ink"
          >
            {FOOTER.credit.label}
          </a>
        </div>
      </div>
    </footer>
  );
}
