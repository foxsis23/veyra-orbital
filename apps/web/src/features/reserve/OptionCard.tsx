import type { ReactNode } from "react";
import { cn } from "../../lib/cn";

interface OptionCardProps {
  name: string;
  value: string;
  checked: boolean;
  disabled?: boolean;
  onSelect: () => void;
  className?: string;
  children: ReactNode;
}

/**
 * Selectable card backed by a visually hidden native radio, so the group gets
 * arrow-key navigation, disabled skipping and form semantics from the browser.
 * All visual states key off the input via `has-*` variants.
 */
export function OptionCard({
  name,
  value,
  checked,
  disabled = false,
  onSelect,
  className,
  children,
}: OptionCardProps) {
  return (
    <label
      className={cn(
        "group relative flex cursor-pointer rounded-card border border-line bg-space-raised/50 p-s",
        "transition-[border-color,background-color] duration-(--duration-feedback) ease-out-quint",
        "hover:border-line-strong hover:bg-space-raised",
        "has-checked:border-sunrise/60 has-checked:bg-sunrise/[0.035] has-checked:hover:border-sunrise/80",
        "has-focus-visible:outline-1 has-focus-visible:outline-offset-4 has-focus-visible:outline-sunrise",
        "has-disabled:cursor-not-allowed has-disabled:border-line has-disabled:bg-transparent",
        className,
      )}
    >
      <input
        type="radio"
        name={name}
        value={value}
        checked={checked}
        disabled={disabled}
        onChange={onSelect}
        className="peer sr-only"
      />
      <span
        aria-hidden="true"
        className={cn(
          "absolute top-s right-s grid size-4 place-items-center rounded-pill border border-line-strong",
          "transition-colors duration-(--duration-feedback) ease-out-quint",
          "group-has-checked:border-sunrise group-has-disabled:opacity-40",
        )}
      >
        <span className="size-1.5 scale-0 rounded-pill bg-sunrise transition-transform duration-(--duration-feedback) ease-out-quint group-has-checked:scale-100" />
      </span>
      <span className="flex w-full flex-col group-has-disabled:opacity-55">{children}</span>
    </label>
  );
}
