import type { ButtonHTMLAttributes, ReactNode } from "react";
import { Link } from "react-router";
import { cn } from "../../lib/cn";

type Variant = "primary" | "ghost";
type Size = "sm" | "md";

interface CommonProps {
  variant?: Variant;
  size?: Size;
  /** Show the trailing arrow that drifts right on hover. */
  arrow?: boolean;
  className?: string;
  children: ReactNode;
}

type LinkButtonProps = CommonProps & { to: string };
type NativeButtonProps = CommonProps &
  Omit<ButtonHTMLAttributes<HTMLButtonElement>, keyof CommonProps> & { to?: undefined };

export type ButtonProps = LinkButtonProps | NativeButtonProps;

const base =
  "group inline-flex min-h-11 items-center justify-center gap-3 rounded-pill font-medium " +
  "tracking-[0.01em] whitespace-nowrap transition-[background-color,color,border-color] " +
  "duration-(--duration-feedback) ease-out-quint " +
  "disabled:pointer-events-none disabled:opacity-40";

const variants: Record<Variant, string> = {
  primary: "bg-ink text-space hover:bg-sunrise",
  ghost: "border border-line-strong text-ink hover:border-ink hover:bg-ink/[0.04]",
};

const sizes: Record<Size, string> = {
  sm: "px-5 text-step--1",
  md: "px-7 py-3 text-step-0",
};

function Arrow() {
  return (
    <span
      aria-hidden="true"
      className="inline-block transition-transform duration-(--duration-quick) ease-out-expo group-hover:translate-x-1"
    >
      &rarr;
    </span>
  );
}

/** Pill button. Renders a router `Link` when `to` is given, else a native button. */
export function Button({
  variant = "primary",
  size = "md",
  arrow = false,
  className,
  children,
  ...rest
}: ButtonProps) {
  const classes = cn(base, variants[variant], sizes[size], className);
  const content = (
    <>
      <span>{children}</span>
      {arrow && <Arrow />}
    </>
  );

  if ("to" in rest && rest.to !== undefined) {
    return (
      <Link to={rest.to} className={classes}>
        {content}
      </Link>
    );
  }

  // `to` is undefined here; React drops undefined attributes.
  const { type = "button", ...buttonProps } = rest as Omit<NativeButtonProps, keyof CommonProps>;
  return (
    <button type={type} className={classes} {...buttonProps}>
      {content}
    </button>
  );
}
