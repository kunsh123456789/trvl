import { expect, test, type Page } from "@playwright/test";

const ready = (page: Page) => expect(page.getByTestId("map")).toHaveAttribute("data-state", "ready", { timeout: 30_000 });
// A canned answer, so test runs don't lean on OpenStreetMap's free service.
const answer = [{ lat: "51.5034878", lon: "-0.1276965", name: "10 Downing Street", display_name: "10 Downing Street, 10, Downing Street, Westminster, London, SW1A 2AA, United Kingdom", place_rank: 30, address: { house_number: "10", road: "Downing Street", country_code: "gb" } }];

test("finds a specific address, and pins a memento there", async ({ page }) => {
  const asked: string[] = [];
  await page.route("https://nominatim.openstreetmap.org/**", (r) => { asked.push(r.request().url()); return r.fulfill({ json: answer, headers: { "access-control-allow-origin": "*" } }); });
  await page.goto("/");
  await ready(page);
  const box = page.getByLabel("Search an address");
  await box.pressSequentially("london");
  await expect(page.getByRole("list", { name: "Towns" })).toContainText("United Kingdom");
  await page.screenshot({ path: "e2e/out/30-towns.png" });
  await box.fill("10 downing street london");
  await page.waitForTimeout(800);
  expect(asked).toHaveLength(0); // never while typing
  await box.press("Enter");
  await expect(page.getByRole("list", { name: "Addresses" })).toContainText("SW1A 2AA");
  expect(asked).toHaveLength(1);
  await page.screenshot({ path: "e2e/out/31-addresses.png" });
  await page.getByRole("list", { name: "Addresses" }).getByRole("button").first().click();
  await page.waitForTimeout(8000);
  await page.screenshot({ path: "e2e/out/32-found.png" });
  await page.getByRole("button", { name: "Pin a memento here" }).click();
  await page.getByRole("button", { name: "Drop a pin without a photo" }).click();
  await page.waitForTimeout(3000);
  await page.getByRole("button", { name: "Pin it here" }).click();
  await page.getByLabel("Title").fill("The famous door");
  // Leaving by accident asks first.
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await page.getByRole("button", { name: "Keep editing" }).click();
  await page.getByRole("button", { name: "Save memento" }).click();
  await expect(page.getByRole("button", { name: "The famous door" })).toBeVisible();
  // It has a stamp, and the stamp opens it.
  await page.getByRole("link", { name: "Passport" }).click();
  await expect(page.getByText("6 countries:")).toBeVisible();
  await page.waitForTimeout(500);
  await page.screenshot({ path: "e2e/out/33-passport.png" });
  await page.getByRole("button", { name: "Open The famous door" }).click();
  await expect(page.getByRole("dialog")).toContainText("United Kingdom");
});

test("address search says when it fails, and a spot link opens the street map there", async ({ page }) => {
  await page.route("https://nominatim.openstreetmap.org/**", (r) => r.abort());
  await page.goto("/#at=48.85837,2.29448");
  await ready(page);
  await expect(page.getByText("Your memento’s spot")).toBeVisible();
  await expect(page.getByRole("button", { name: "Streets" })).toHaveAttribute("aria-pressed", "true", { timeout: 15_000 });
  await page.getByLabel("Search an address").fill("5 nowhere lane");
  await page.getByLabel("Search an address").press("Enter");
  await expect(page.getByRole("alert").filter({ hasText: "didn’t answer" })).toBeVisible();
});
