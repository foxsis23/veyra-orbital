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
  /** `mount` for above-the-fold headlines; `inView` (default) for everything below. */
  trigger?: "mount" | "inView";
  className?: string;
  id?: string;
}

const lineVariants: Variants = {
  hidden: { y: "110%" },
  visible: (custom: { index: number; delay: number }) => ({
    y: "0%",
    transition: {
      duration: DURATION.reveal,
      ease: EASE_OUT_EXPO,
      delay: custom.delay + custom.index * LINE_STAGGER,
    },
  }),
};

/**
 * Masked line-by-line headline reveal. Each line slides up from behind its own
 * clipping mask. The full text is exposed to assistive tech exactly once (a
 * visually hidden copy); the animated lines are aria-hidden. Under reduced
 * motion it renders the plain text with no animation.
 * Uses `m` components: the app provides features via <LazyMotion> (see App).
 */
export function RevealText({
  as: Tag = "p",
  text,
  lines,
  delay = 0,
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
  // The observer sits on the unclipped wrapper: the lines themselves start
  // translated outside their masks, so an observer on them would never fire.
  const play =
    trigger === "mount"
      ? { animate: "visible" }
      : { whileInView: "visible", viewport: { once: true, amount: 0.5 } };

  return (
    <Tag id={id} className={className}>
      <span className="sr-only">{text}</span>
      <m.span aria-hidden="true" className="block" initial="hidden" {...play}>
        {split.map((line, index) => (
          // Padding (cancelled by the negative margin) keeps long display descenders out of the mask.
          <span key={`${index}-${line}`} className="-mb-[0.24em] block overflow-hidden pb-[0.24em]">
            <m.span className="block" variants={lineVariants} custom={{ index, delay }}>
              {line}
            </m.span>
          </span>
        ))}
      </m.span>
    </Tag>
  );
}
