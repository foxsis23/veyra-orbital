/** Blank space-coloured frame while a lazy route chunk loads on first visit. */
export function RouteFallback() {
  return <div className="min-h-svh bg-space" aria-busy="true" />;
}
