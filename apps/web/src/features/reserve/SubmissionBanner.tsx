import { Button } from "../../components/ui/Button";
import type { ApiError } from "../../lib/api";
import { cn } from "../../lib/cn";

interface BannerCopy {
  title: string;
  detail?: string;
  retry: boolean;
}

const KEPT = "Everything you entered is kept.";

/** What the visitor reads for each failure, and whether retrying as-is can help. */
function bannerCopy(error: ApiError): BannerCopy {
  const fields = error.fields ?? {};
  switch (error.code) {
    case "SOLD_OUT":
      return {
        title: "That cabin has just sold out on this departure.",
        detail: `Availability has been refreshed. Choose another cabin; ${KEPT.toLowerCase()}`,
        retry: false,
      };
    case "RATE_LIMITED":
      return { title: "Too many attempts — please wait a minute", detail: KEPT, retry: true };
    case "INVALID":
      if (fields.missionId) {
        return {
          title: `${fields.missionId}.`,
          detail: "Please choose another departure.",
          retry: false,
        };
      }
      if (fields.cabin) {
        return { title: `${fields.cabin}.`, detail: "Please choose another cabin.", retry: false };
      }
      return { title: error.message, retry: false };
    default:
      return {
        title: "Your reservation wasn't sent.",
        detail: `${error.message} ${KEPT}`,
        retry: true,
      };
  }
}

interface SubmissionBannerProps {
  error: ApiError;
  onRetry?: () => void;
  className?: string;
}

/** Submission failure, announced on arrival (`role="alert"`). */
export function SubmissionBanner({ error, onRetry, className }: SubmissionBannerProps) {
  const copy = bannerCopy(error);
  return (
    <div
      role="alert"
      className={cn(
        "flex flex-col gap-s rounded-card border border-sunrise/40 bg-sunrise/[0.04] p-m sm:flex-row sm:items-center sm:justify-between",
        className,
      )}
    >
      <div className="flex min-w-0 flex-col gap-3xs">
        <p className="text-ink">{copy.title}</p>
        {copy.detail && <p className="text-step--1 text-ink-muted">{copy.detail}</p>}
      </div>
      {copy.retry && onRetry && (
        <Button
          variant="ghost"
          size="sm"
          onClick={onRetry}
          className="shrink-0 self-start sm:self-auto"
        >
          Retry
        </Button>
      )}
    </div>
  );
}
