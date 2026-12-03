import { SectionLabel } from "../../../components/ui/SectionLabel";
import { cn } from "../../../lib/cn";
import { chapterTitleId, type Chapter } from "./chapters";

interface ChapterTextProps {
  chapter: Chapter;
  /** Pinned: the shared rolling numeral shows the index, so the eyebrow omits it. */
  variant: "pinned" | "stacked";
}

/** A chapter's copy: eyebrow, title (h3), one line, and its key stat. */
export function ChapterText({ chapter, variant }: ChapterTextProps) {
  const pinned = variant === "pinned";
  return (
    <div className={pinned ? "max-w-[36rem]" : "max-w-[30rem]"}>
      <SectionLabel index={pinned ? undefined : chapter.index}>{chapter.name}</SectionLabel>
      <h3
        id={chapterTitleId(chapter)}
        className={cn(
          "display-type mt-s text-ink",
          pinned ? "text-[length:min(var(--step-5),8.4vh)]" : "text-step-4",
        )}
      >
        {chapter.title}
      </h3>
      <p className="mt-s max-w-[26rem] text-step-0 leading-body text-ink-muted md:mt-m">
        {chapter.line}
      </p>
      <dl className="mt-m flex max-w-[26rem] flex-col gap-2xs border-t border-line pt-s md:mt-l">
        <dt className="eyebrow text-[0.6875rem] text-ink-faint">{chapter.stat.label}</dt>
        <dd className="display-type-sm text-step-3 text-ink tabular-nums">{chapter.stat.value}</dd>
      </dl>
    </div>
  );
}
