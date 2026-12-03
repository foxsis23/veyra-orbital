import { useState } from "react";
import {
  DisclosureIcon,
  DisclosurePanel,
  type DisclosureIds,
} from "../../components/ui/Disclosure";
import { FadeIn } from "../../components/ui/FadeIn";
import { RevealText } from "../../components/ui/RevealText";
import { FAQ, type FaqItem } from "./content";

const TITLE_ID = "faq-title";

interface QuestionProps {
  item: FaqItem;
  open: boolean;
  onToggle: () => void;
}

function Question({ item, open, onToggle }: QuestionProps) {
  const ids: DisclosureIds = { button: `faq-${item.id}`, panel: `faq-${item.id}-panel` };
  return (
    <li className="border-t border-line last:border-b">
      <h3>
        <button
          id={ids.button}
          type="button"
          aria-expanded={open}
          aria-controls={ids.panel}
          onClick={onToggle}
          className={`group flex w-full items-baseline gap-m py-s text-left transition-colors duration-(--duration-feedback) hover:text-ink md:py-m ${open ? "text-ink" : "text-ink-muted"}`}
        >
          <span className="display-type text-step-2 leading-[1.15]">{item.question}</span>
          <DisclosureIcon open={open} />
        </button>
      </h3>
      <DisclosurePanel ids={ids} open={open}>
        <p className="max-w-[38rem] pr-l pb-m text-step-0 leading-body text-ink-muted">
          {item.answer}
        </p>
      </DisclosurePanel>
    </li>
  );
}

/**
 * FAQ (spec 7.4 item 6). Each question is a disclosure button; any number can
 * be open, since visitors compare answers (training against health, say).
 */
export function Faq() {
  const [openIds, setOpenIds] = useState<ReadonlySet<string>>(() => new Set());

  const toggle = (id: string) =>
    setOpenIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <section id="faq" aria-labelledby={TITLE_ID} className="py-section">
      <div className="container-page grid gap-l lg:grid-cols-12 lg:gap-x-m">
        <div className="lg:sticky lg:top-[calc(var(--spacing-header)+var(--spacing-m))] lg:col-span-4 lg:self-start">
          <h2 id={TITLE_ID} className="eyebrow flex items-center gap-xs text-ink-muted">
            <span aria-hidden="true" className="h-px w-8 bg-sunrise-dim" />
            {FAQ.title}
          </h2>
          <RevealText text={FAQ.headline} className="display-type mt-s text-step-4 text-ink" />
          <p className="mt-s max-w-[22rem] text-step-0 leading-body text-ink-muted">{FAQ.intro}</p>
        </div>
        <FadeIn className="lg:col-span-7 lg:col-start-6">
          <ul>
            {FAQ.items.map((item) => (
              <Question
                key={item.id}
                item={item}
                open={openIds.has(item.id)}
                onToggle={() => toggle(item.id)}
              />
            ))}
          </ul>
        </FadeIn>
      </div>
    </section>
  );
}
