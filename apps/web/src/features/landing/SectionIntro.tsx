import { FadeIn } from "../../components/ui/FadeIn";
import { RevealText } from "../../components/ui/RevealText";

interface SectionIntroProps {
  /** Id of the h2; the section's `aria-labelledby` points at it. */
  titleId: string;
  title: string;
  headline: { readonly text: string; readonly lines?: readonly string[] };
  intro: string;
}

/**
 * The landing sections' opening: a ruled eyebrow (the h2), a display headline
 * revealed line by line, and a short intro set to the right on wide screens.
 */
export function SectionIntro({ titleId, title, headline, intro }: SectionIntroProps) {
  return (
    <header className="grid gap-m md:grid-cols-12 md:items-end md:gap-x-m">
      <div className="md:col-span-8">
        <h2 id={titleId} className="eyebrow flex items-center gap-xs text-ink-muted">
          <span aria-hidden="true" className="h-px w-8 bg-sunrise-dim" />
          {title}
        </h2>
        <RevealText
          text={headline.text}
          lines={headline.lines}
          className="display-type mt-s text-step-5 text-ink"
        />
      </div>
      <FadeIn className="md:col-span-4 md:pb-[0.4em]">
        <p className="max-w-[24rem] text-step-0 leading-body text-ink-muted">{intro}</p>
      </FadeIn>
    </header>
  );
}
