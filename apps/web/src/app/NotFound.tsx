import { Button } from "../components/ui/Button";
import { SectionLabel } from "../components/ui/SectionLabel";
import { useDocumentTitle } from "../lib/useDocumentTitle";

export function NotFound() {
  useDocumentTitle("Page not found");
  return (
    <section className="container-page flex min-h-svh flex-col justify-center gap-l pt-header">
      <SectionLabel index="404">Signal lost</SectionLabel>
      <h1 className="display-type max-w-[14ch] text-step-5">This page drifted out of orbit.</h1>
      <div>
        <Button to="/" variant="ghost" arrow>
          Return home
        </Button>
      </div>
    </section>
  );
}
