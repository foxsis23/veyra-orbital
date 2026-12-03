import type { MissionDTO } from "@veyra/shared";
import type { ReactNode } from "react";
import { Button } from "../../components/ui/Button";
import { cn } from "../../lib/cn";
import type { MissionsState } from "./useMissions";

interface MissionsGateProps {
  missions: MissionsState & { retry: () => void };
  /** Skeleton card count and shape while loading. */
  skeleton: { count: number; className: string; gridClassName: string };
  children: (missions: MissionDTO[]) => ReactNode;
}

/** Renders the loading skeleton, the retryable error, or the loaded missions. */
export function MissionsGate({ missions, skeleton, children }: MissionsGateProps) {
  if (missions.status === "loading") {
    return (
      <div className="flex flex-col gap-s">
        <div role="status" aria-label="Loading departures" className={skeleton.gridClassName}>
          {Array.from({ length: skeleton.count }, (_, i) => (
            <div
              key={i}
              aria-hidden="true"
              className={cn(
                "rounded-card border border-line bg-ink/[0.025] motion-safe:animate-pulse",
                skeleton.className,
              )}
            />
          ))}
        </div>
        <p aria-live="polite" className="min-h-[1.5em] text-step--1 text-ink-muted">
          {missions.slow ? "Connecting to mission control\u2026" : ""}
        </p>
      </div>
    );
  }

  if (missions.status === "error") {
    return (
      <div
        role="alert"
        className="flex flex-col items-start gap-s rounded-card border border-line-strong p-m"
      >
        <div className="flex flex-col gap-2xs">
          <p className="text-ink">Departures didn&rsquo;t load.</p>
          <p className="text-step--1 text-ink-muted">{missions.error.message}</p>
        </div>
        <Button variant="ghost" size="sm" onClick={missions.retry}>
          Try again
        </Button>
      </div>
    );
  }

  return <>{children(missions.missions)}</>;
}
