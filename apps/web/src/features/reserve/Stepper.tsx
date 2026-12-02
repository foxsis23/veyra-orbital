import { cn } from "../../lib/cn";
import { STEPS, type Step } from "./flowReducer";

interface StepperProps {
  current: Step;
  onGoTo: (step: Step) => void;
  /** Lock navigation, e.g. while submitting. */
  disabled?: boolean;
  className?: string;
}

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * Segmented progress: a hairline per step that fills as the flow advances.
 * Completed steps are buttons back to themselves; upcoming steps are inert.
 */
export function Stepper({ current, onGoTo, disabled = false, className }: StepperProps) {
  return (
    <nav aria-label="Reservation progress" className={className}>
      <ol className="grid grid-cols-4 gap-2xs sm:gap-xs">
        {STEPS.map((step, i) => {
          const index = i as Step;
          const state = index < current ? "done" : index === current ? "current" : "upcoming";
          const content = (
            <>
              <span
                aria-hidden="true"
                className={cn(
                  "block h-px w-full transition-colors duration-(--duration-base) ease-out-expo",
                  state === "done" && "bg-ink/55",
                  state === "current" && "bg-sunrise",
                  state === "upcoming" && "bg-line",
                )}
              />
              <span className="flex items-baseline gap-2 pt-xs text-step--1">
                <span aria-hidden="true" className="hidden text-ink-faint tabular-nums sm:inline">
                  {pad(i + 1)}
                </span>
                <span>{step.label}</span>
                {state === "done" && <span className="sr-only">, completed</span>}
              </span>
            </>
          );

          return (
            <li key={step.id}>
              {state === "done" ? (
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => onGoTo(index)}
                  className="group flex w-full flex-col text-left text-ink-muted transition-colors duration-(--duration-feedback) ease-out-quint hover:text-ink disabled:pointer-events-none"
                >
                  {content}
                </button>
              ) : (
                <div
                  aria-current={state === "current" ? "step" : undefined}
                  className={cn(
                    "flex flex-col",
                    state === "current" ? "text-ink" : "text-ink-faint",
                  )}
                >
                  {content}
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
