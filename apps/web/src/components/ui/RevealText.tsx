import { m, type Variants } from "motion/react";
import { DURATION, EASE_OUT_EXPO, LINE_STAGGER, useReducedMotion } from "../../lib/motion";

type RevealTag = "h1" | "h2" | "h3" | "h4" | "p";

export interface RevealTextProps {
  /** Element to render. Defaults to `p`. */
  as?: RevealTag;
  /** Full text: what screen readers announce and what reduced motion shows. */
  text: string;
  /** Explicit line breaks for the reveal. Defaults to a single line (the whole text). */
  lines?: readonly string[];
  /** Delay before the first line starts, in seconds. */
  delay?: number;
  /** Per-line duration in seconds. Defaults to the reveal token. */
  duration?: number;
  /** Delay between lines in seconds. Defaults to the line stagger token. */
  stagger?: number;
  /** `mount` for above-the-fold headlines; `inView` (default) for everything below. */
  trigger?: "mount" | "inView";
  className?: string;
  id?: string;
}

interface LineTiming {
  index: number;
  delay: number;
  duration: number;
  stagger: number;
}

/*
 * Hidden lines sit 140% of their own height down: clear of the mask, which is
 * 1 line + 0.24em descender room tall, plus display ascenders that overhang a
 * tight (0.96) line box. At 110% the tops of S, h and i dots peeked out.
 */
const lineVariants: Variants = {
  hidden: { y: "140%" },
  visible: ({ index, delay, duration, stagger }: LineTiming) => ({
    y: "0%",
    transition: { duration, ease: EASE_OUT_EXPO, delay: delay + index * stagger },
  }),
};

/**
 * Masked line-by-line headline reveal. Each line slides up from behind its own
 * clipping mask (CSS for `mount`, Motion for `inView`). The full text is exposed to assistive tech exactly once (a
 * visually hidden copy); the animated lines are aria-hidden. Under reduced
 * motion it renders the plain text with no animation.
 * Uses `m` components: the app provides features via <LazyMotion> (see App).
 */
export function RevealText({
  as: Tag = "p",
  text,
  lines,
  delay = 0,
  duration = DURATION.reveal,
  stagger = LINE_STAGGER,
  trigger = "inView",
  className,
  id,
}: RevealTextProps) {
  const reducedMotion = useReducedMotion();

  if (reducedMotion) {
    return (
      <Tag id={id} className={className}>
        {text}
      </Tag>
    );
  }

  const split = lines && lines.length > 0 ? lines : [text];

  // Above the fold the reveal runs in CSS (`reveal-line` in index.css): it starts
  // on first render instead of waiting for Motion's lazily loaded features, so
  // the headline is not held back from its first paint (LCP).
  if (trigger === "mount") {
    return (
      <Tag id={id} className={className}>
        <span className="sr-only">{text}</span>
        <span aria-hidden="true" className="block">
          {split.map((line, index) => (
            <span
              key={`${index}-${line}`}
              className="-mb-[0.24em] block overflow-hidden pb-[0.24em]"
            >
              <span
                className="reveal-line block"
                style={{
                  animationDelay: `${delay + index * stagger}s`,
                  animationDuration: `${duration}s`,
                }}
              >
                {line}
              </span>
            </span>
          ))}
        </span>
      </Tag>
    );
  }

  // The observer sits on the unclipped wrapper: the lines themselves start
  // translated outside their masks, so an observer on them would never fire.
  const play = { whileInView: "visible", viewport: { once: true, amount: 0.5 } };

  return (
    <Tag id={id} className={className}>
      <span className="sr-only">{text}</span>
      <m.span aria-hidden="true" className="block" initial="hidden" {...play}>
        {split.map((line, index) => (
          // Padding (cancelled by the negative margin) keeps long display descenders out of the mask.
          <span key={`${index}-${line}`} className="-mb-[0.24em] block overflow-hidden pb-[0.24em]">
            <m.span
              className="block"
              variants={lineVariants}
              custom={{ index, delay, duration, stagger } satisfies LineTiming}
            >
              {line}
            </m.span>
          </span>
        ))}
      </m.span>
    </Tag>
  );
}
