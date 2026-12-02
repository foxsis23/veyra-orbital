import { SectionLabel } from "../../components/ui/SectionLabel";

/** Placeholder; the four-step reservation flow replaces this in a later task. */
export function ReservePage() {
  return (
    <section className="container-page flex min-h-svh flex-col justify-center gap-l pt-header">
      <SectionLabel>Reservations</SectionLabel>
      <h1 className="display-type text-step-5">Reserve a seat</h1>
      <p className="max-w-measure text-ink-muted">
        Choose a departure, a cabin and your fellow traveller. The reservation flow opens here
        shortly.
      </p>
    </section>
  );
}
