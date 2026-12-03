import { useEffect } from "react";

const SITE = "VEYRA ORBITAL";

/** Sets `<page> · VEYRA ORBITAL` as the tab title while mounted; restores the previous one after. */
export function useDocumentTitle(page: string): void {
  useEffect(() => {
    const previous = document.title;
    document.title = `${page} · ${SITE}`;
    return () => {
      document.title = previous;
    };
  }, [page]);
}
