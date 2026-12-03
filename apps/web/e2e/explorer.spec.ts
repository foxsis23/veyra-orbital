import { expect, test } from "@playwright/test";

test("the orbit explorer globe leaves vertical swipes to the page", async ({ page }) => {
  await page.goto("/");
  // The live globe only mounts near the viewport.
  await page.locator("#explorer").scrollIntoViewIfNeeded();
  const canvas = page.locator(".earth-canvas-interactive");
  await expect(canvas).toHaveCount(1, { timeout: 15_000 });

  // OrbitControls writes `touch-action: none` inline once it connects...
  await expect
    .poll(() => canvas.evaluate((element) => (element as HTMLElement).style.touchAction))
    .toBe("none");
  // ...and the stylesheet's !important rule still wins.
  expect(await canvas.evaluate((element) => getComputedStyle(element).touchAction)).toBe("pan-y");
});
