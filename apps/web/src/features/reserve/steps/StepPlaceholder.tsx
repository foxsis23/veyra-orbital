import { StepHeading } from "../StepHeading";

interface StepPlaceholderProps {
  index: 2 | 3;
  title: string;
  autoFocus: boolean;
}

/** Stand-in for the guest details and review steps until they land. */
export function StepPlaceholder({ index, title, autoFocus }: StepPlaceholderProps) {
  return (
    <div className="flex flex-col gap-l">
      <StepHeading id={`reserve-step-${index}`} index={index} title={title} autoFocus={autoFocus}>
        This step opens shortly.
      </StepHeading>
    </div>
  );
}
