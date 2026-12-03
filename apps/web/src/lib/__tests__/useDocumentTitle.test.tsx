import { renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { useDocumentTitle } from "../useDocumentTitle";

describe("useDocumentTitle", () => {
  it("names the page while mounted and restores the title after", () => {
    document.title = "VEYRA ORBITAL · A week above the world";
    const { rerender, unmount } = renderHook(({ page }) => useDocumentTitle(page), {
      initialProps: { page: "Reserve a seat" },
    });
    expect(document.title).toBe("Reserve a seat · VEYRA ORBITAL");

    rerender({ page: "Reservation received" });
    expect(document.title).toBe("Reservation received · VEYRA ORBITAL");

    unmount();
    expect(document.title).toBe("VEYRA ORBITAL · A week above the world");
  });
});
