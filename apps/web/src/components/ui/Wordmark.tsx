import { cn } from "../../lib/cn";

/** Orbit mark: a thin planet limb with the station as a point on its path. */
export function OrbitMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={cn("size-5", className)}>
      <circle cx="12" cy="12" r="9.25" stroke="currentColor" strokeOpacity="0.55" strokeWidth="1" />
      <circle cx="12" cy="12" r="4.5" fill="currentColor" fillOpacity="0.9" />
      <circle cx="19.2" cy="6.2" r="1.6" fill="var(--color-sunrise)" />
    </svg>
  );
}

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-3", className)}>
      <OrbitMark />
      <span className="text-[0.8125rem] font-medium tracking-wordmark uppercase">
        Veyra Orbital
      </span>
    </span>
  );
}
