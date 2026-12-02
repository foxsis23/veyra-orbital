import { AnimatePresence, m } from "motion/react";
import { useState } from "react";
import { DURATION, EASE_OUT_QUINT, useReducedMotion } from "../../../lib/motion";
import { STATION, type Experience } from "../content";

const { experiences } = STATION;

function rowIds(item: Experience) {
  return { button: `experience-${item.id}`, panel: `experience-${item.id}-panel` };
}

function Numeral({ index }: { index: number }) {
  return (
    <span className="w-8 shrink-0 font-sans text-[0.6875rem] tracking-eyebrow text-ink-faint tabular-nums md:w-12">
      {String(index + 1).padStart(2, "0")}
    </span>
  );
}

/** Plus that turns into a minus: the vertical bar folds away when open; a quarter turn on hover. */
function ToggleIcon({ open }: { open: boolean }) {
  return (
    <span
      aria-hidden="true"
      className="relative ml-auto block size-4 shrink-0 self-center transition-transform duration-(--duration-quick) ease-out-expo group-hover:rotate-90 group-aria-expanded:group-hover:rotate-0 motion-reduce:transition-none"
    >
      <span className="absolute inset-x-0 top-1/2 h-px bg-current" />
      <span
        className={`absolute inset-y-0 left-1/2 w-px bg-current transition-transform duration-(--duration-feedback) ease-out-quint ${open ? "scale-y-0" : "scale-y-100"}`}
      />
    </span>
  );
}

function Description({ item, still }: { item: Experience; still: boolean }) {
  const ids = rowIds(item);
  const body = (
    <p className="max-w-[32rem] pb-m pl-[calc(2rem+var(--spacing-xs))] text-step-0 leading-body text-ink-muted md:pl-[calc(3rem+var(--spacing-xs))]">
      {item.description}
    </p>
  );
  if (still) {
    return (
      <div id={ids.panel} role="region" aria-labelledby={ids.button}>
        {body}
      </div>
    );
  }
  return (
    <m.div
      id={ids.panel}
      role="region"
      aria-labelledby={ids.button}
      className="overflow-hidden"
      initial={{ height: 0, opacity: 0 }}
      animate={{ height: "auto", opacity: 1 }}
      exit={{ height: 0, opacity: 0 }}
      transition={{ duration: DURATION.quick, ease: EASE_OUT_QUINT }}
    >
      {body}
    </m.div>
  );
}

interface RowProps {
  item: Experience;
  index: number;
  open: boolean;
  still: boolean;
  onToggle: () => void;
}

function ExperienceRow({ item, index, open, still, onToggle }: RowProps) {
  const ids = rowIds(item);
  return (
    <li className="border-t border-line last:border-b">
      <h4>
        <button
          id={ids.button}
          type="button"
          aria-expanded={open}
          aria-controls={ids.panel}
          onClick={onToggle}
          className={`group flex w-full items-baseline gap-xs py-s text-left transition-colors duration-(--duration-feedback) hover:text-ink md:py-m ${open ? "text-ink" : "text-ink-muted"}`}
        >
          <Numeral index={index} />
          {/* Hover only hints (title eases right, plus turns); it never opens the row. */}
          <span className="display-type text-step-3 transition-transform duration-(--duration-quick) ease-out-expo group-hover:translate-x-2 motion-reduce:transition-none motion-reduce:group-hover:translate-x-0">
            {item.title}
          </span>
          <ToggleIcon open={open} />
        </button>
      </h4>
      {still ? (
        open && <Description item={item} still />
      ) : (
        <AnimatePresence initial={false}>
          {open && <Description key="panel" item={item} still={false} />}
        </AnimatePresence>
      )}
    </li>
  );
}

/**
 * Numbered experiences; each row is a disclosure button. Click, tap or
 * Enter/Space toggles it. Hover only hints. One row open at a time, so the
 * list never grows into a wall of text.
 */
export function ExperienceList() {
  const [openId, setOpenId] = useState<string | null>(null);
  const reducedMotion = useReducedMotion();

  return (
    <ol aria-label={experiences.label}>
      {experiences.items.map((item, index) => (
        <ExperienceRow
          key={item.id}
          item={item}
          index={index}
          open={openId === item.id}
          still={reducedMotion}
          onToggle={() => setOpenId((current) => (current === item.id ? null : item.id))}
        />
      ))}
    </ol>
  );
}
