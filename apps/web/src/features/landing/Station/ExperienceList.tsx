import { useState } from "react";
import {
  DisclosureIcon,
  DisclosurePanel,
  type DisclosureIds,
} from "../../../components/ui/Disclosure";
import { STATION, type Experience } from "../content";

const { experiences } = STATION;

function rowIds(item: Experience): DisclosureIds {
  return { button: `experience-${item.id}`, panel: `experience-${item.id}-panel` };
}

function Numeral({ index }: { index: number }) {
  return (
    <span className="w-8 shrink-0 font-sans text-[0.6875rem] tracking-eyebrow text-ink-faint tabular-nums md:w-12">
      {String(index + 1).padStart(2, "0")}
    </span>
  );
}

interface RowProps {
  item: Experience;
  index: number;
  open: boolean;
  onToggle: () => void;
}

function ExperienceRow({ item, index, open, onToggle }: RowProps) {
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
          <span className="display-type-sm text-step-3 transition-transform duration-(--duration-quick) ease-out-expo group-hover:translate-x-2 motion-reduce:transition-none motion-reduce:group-hover:translate-x-0">
            {item.title}
          </span>
          <DisclosureIcon open={open} />
        </button>
      </h4>
      <DisclosurePanel ids={ids} open={open}>
        <p className="max-w-[32rem] pb-m pl-[calc(2rem+var(--spacing-xs))] text-step-0 leading-body text-ink-muted md:pl-[calc(3rem+var(--spacing-xs))]">
          {item.description}
        </p>
      </DisclosurePanel>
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

  return (
    <ol aria-label={experiences.label}>
      {experiences.items.map((item, index) => (
        <ExperienceRow
          key={item.id}
          item={item}
          index={index}
          open={openId === item.id}
          onToggle={() => setOpenId((current) => (current === item.id ? null : item.id))}
        />
      ))}
    </ol>
  );
}
