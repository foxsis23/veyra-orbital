import { expect, type Locator, type Page, test } from "@playwright/test";

const REFERENCE = /^VO-31-[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{6}$/;

function missionGroup(page: Page) {
  return page.getByRole("radiogroup", { name: "Choose your departure" });
}

function cabinGroup(page: Page) {
  return page.getByRole("radiogroup", { name: "Choose your cabin" });
}

/** Option cards hide their native radio; pick one the way a visitor does, by its card. */
async function pick(radio: Locator) {
  await radio.locator("xpath=ancestor::label[1]").click();
  await expect(radio).toBeChecked();
}

async function continueStep(page: Page) {
  await page.getByRole("button", { name: "Continue" }).click();
  // The new step's heading must be on screen, not left behind by scroll momentum.
  await expect(page.getByRole("heading", { level: 2 })).toBeInViewport();
  await expect(page.getByRole("heading", { level: 2 })).toBeFocused();
}

test("reserves two guests in an Orbit cabin from the hero call to action", async ({ page }) => {
  await page.goto("/");
  await page
    .locator('section[aria-labelledby="hero-title"]')
    .getByRole("link", { name: "Reserve a seat" })
    .click();
  await expect(page).toHaveURL(/\/reserve$/);

  // Step 1: the first departure that still has cabins.
  await pick(missionGroup(page).getByRole("radio", { disabled: false }).first());
  await continueStep(page);

  // Step 2: Orbit cabin.
  await pick(cabinGroup(page).getByRole("radio", { name: /^Orbit/ }));
  await continueStep(page);

  // Step 3: two guests, lead contact, consent.
  await pick(page.getByRole("radio", { name: "2 guests" }));
  const guest1 = page.getByRole("group", { name: /Guest 1/ });
  await guest1.getByLabel("Full name").fill("Amelia Hart");
  await guest1.getByLabel("Date of birth").fill("1985-05-12");
  const guest2 = page.getByRole("group", { name: /Guest 2/ });
  await guest2.getByLabel("Full name").fill("Jonah Reyes");
  await guest2.getByLabel("Date of birth").fill("1988-09-30");
  await page.getByLabel("Email").fill("amelia.hart@example.com");
  await page.getByLabel("Phone").fill("+44 20 7946 0958");
  await page.getByLabel("Country of residence").selectOption("GB");
  await page.getByRole("checkbox", { name: /I agree to the reservation terms/ }).check();
  await continueStep(page);

  // Step 4: review shows the choices, then confirm.
  await expect(page.getByText("Amelia Hart").first()).toBeVisible();
  await expect(page.getByText("Jonah Reyes").first()).toBeVisible();
  await page.getByRole("button", { name: "Confirm reservation" }).click();

  await expect(page.getByRole("heading", { name: "Your seat is held." })).toBeVisible();
  const reference = page.getByText(REFERENCE);
  await expect(reference).toBeVisible();
  expect(await reference.textContent()).toMatch(REFERENCE);
});

test("shows the sold-out departure VO-034 but does not let it be chosen", async ({ page }) => {
  await page.goto("/reserve");
  const soldOut = missionGroup(page).getByRole("radio", { name: /VO-034/ });
  await expect(soldOut).toBeVisible();
  await expect(soldOut).toBeDisabled();
  await expect(missionGroup(page).getByRole("radio", { name: /VO-031/ })).toBeEnabled();
});

test("preselects the Zenith cabin from ?tier=zenith", async ({ page }) => {
  await page.goto("/reserve?tier=zenith");
  await pick(missionGroup(page).getByRole("radio", { disabled: false }).first());
  await continueStep(page);
  await expect(cabinGroup(page).getByRole("radio", { name: /^Zenith/ })).toBeChecked();
  // The tier is consumed: it does not linger in the address bar.
  await expect(page).toHaveURL(/\/reserve$/);
});
