import { expect, test, type Page } from "@playwright/test";

const ready = (page: Page) => expect(page.getByTestId("map")).toHaveAttribute("data-state", "ready", { timeout: 30_000 });
const shot = (page: Page, name: string) => page.screenshot({ path: `e2e/out/${name}.png` });
const pins = (page: Page) => page.locator(".pin");

test("globe loads with grouped demo pins, and a group opens up", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await ready(page);
  await expect(page.getByText("Demo trip, with drawn pictures")).toBeVisible();
  await page.waitForTimeout(2500);
  await shot(page, "01-map");
  const before = await pins(page).count();
  expect(before).toBeLessThan(5);
  await page.locator(".pin-many").first().click();
  await expect.poll(() => pins(page).count(), { timeout: 12_000 }).toBeGreaterThan(before);
  await page.waitForTimeout(2500);
  await shot(page, "02-opened-group");
  expect(errors).toEqual([]);
});

test("zooms to street level, and a pin opens its memento", async ({ page }) => {
  await page.goto("/");
  await ready(page);
  await page.getByRole("button", { name: "Zoom in" }).click();
  await page.waitForTimeout(700);
  await page.getByRole("button", { name: "Tram 28, standing room only" }).click();
  const sheet = page.getByRole("dialog");
  await expect(sheet).toContainText("Lisbon, Portugal");
  await expect(sheet).toContainText("14 May 2016");
  await page.waitForTimeout(800);
  await shot(page, "03-memento");
  await sheet.getByRole("button", { name: "Close" }).click();
  await expect(sheet).toBeHidden();
  // From a memento straight to its street, then back out.
  await page.getByRole("button", { name: "Tram 28, standing room only" }).click();
  await sheet.getByRole("button", { name: "See on the street map" }).click();
  await expect(sheet).toBeHidden();
  const streets = page.getByRole("button", { name: "Streets" }), globe = page.getByRole("button", { name: "Globe" });
  await expect(streets).toHaveAttribute("aria-pressed", "true", { timeout: 15_000 });
  await page.waitForTimeout(5000);
  await shot(page, "04-streets");
  await globe.click();
  await expect(globe).toHaveAttribute("aria-pressed", "true", { timeout: 15_000 });
  await page.waitForTimeout(3000);
  await shot(page, "08-back-to-globe");
});

test("the Streets button goes to the nearest memento", async ({ page }) => {
  await page.goto("/");
  await ready(page);
  await page.getByRole("button", { name: "Streets" }).click();
  await expect(page.getByRole("button", { name: "Streets" })).toHaveAttribute("aria-pressed", "true", { timeout: 15_000 });
  await expect(page.getByRole("button", { name: "Lost on purpose" })).toBeVisible();
  await page.waitForTimeout(5000);
  await shot(page, "09-streets-button");
});

test("passport tab, add button and layout", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Add photos" }).click();
  await expect(page.getByRole("dialog")).toContainText("isn’t ready yet");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  await page.getByRole("link", { name: "Passport" }).click();
  await expect(page.getByRole("heading", { name: "Passport" })).toBeVisible();
  await shot(page, "05-passport");
  for (const width of [320, 390, 1100]) {
    await page.setViewportSize({ width, height: 700 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
});

test("can be installed, and explains itself offline", async ({ page, context }) => {
  await page.goto("/passport");
  const manifest = await (await page.request.get("/manifest.webmanifest")).json();
  expect(manifest).toMatchObject({ name: "Memento", display: "standalone", start_url: "/" });
  for (const icon of manifest.icons) expect((await page.request.get(icon.src)).ok()).toBe(true);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForTimeout(1000);
  await context.setOffline(true);
  await page.goto("/").catch(() => {});
  await expect(page.getByRole("heading", { name: "You’re offline" })).toBeVisible();
  await shot(page, "06-offline");
});

test("says so when map tiles can't be reached", async ({ page }) => {
  await page.route("https://tiles.openfreemap.org/**", (r) => r.abort());
  await page.goto("/");
  await expect(page.getByRole("alert").filter({ hasText: "The map didn’t load" })).toBeVisible({ timeout: 25_000 });
  await shot(page, "07-map-failed");
});
