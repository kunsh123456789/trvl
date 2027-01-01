import exifr from "exifr";
import { expect, test, type Page } from "@playwright/test";

const ready = (page: Page) => expect(page.getByTestId("map")).toHaveAttribute("data-state", "ready", { timeout: 30_000 });
const shot = (page: Page, name: string) => page.screenshot({ path: `e2e/out/${name}.png` });
const add = (page: Page) => page.getByRole("button", { name: "Add a memento" }).click();

test("a photo with GPS pins itself, survives a reload, and can be edited and deleted", async ({ page }) => {
  await page.goto("/passport");
  await add(page); // works from the other page too
  await ready(page);
  await page.waitForTimeout(500);
  await shot(page, "20-add");
  await page.getByTestId("photo-input").setInputFiles("e2e/fixtures/kyoto-gps.jpg");
  await expect(page.getByText("Is this the right spot?")).toBeVisible();
  await page.waitForTimeout(5000);
  await shot(page, "21-right-spot");
  await page.getByRole("button", { name: "Pin it here" }).click();
  await expect(page.getByLabel("Date")).toHaveValue("2019-04-03");
  await page.getByLabel("Title").fill("Noodles by the river");
  await page.getByLabel("What you did and saw").fill("Rain all day.\nBest soup of the trip.");
  await page.waitForTimeout(500);
  await shot(page, "22-form");
  await page.getByRole("button", { name: "Save memento" }).click();
  const pin = page.getByRole("button", { name: "Noodles by the river" });
  await expect(pin).toBeVisible();
  await page.waitForTimeout(4000);
  await shot(page, "23-pinned");

  const file = await page.evaluate(() => new Promise<number[]>((ok) => {
    indexedDB.open("pins").onsuccess = (e) => {
      (e.target as IDBOpenDBRequest).result.transaction("photos").objectStore("photos").getAll().onsuccess = async (g) =>
        ok([...new Uint8Array(await ((g.target as IDBRequest).result[0].full as Blob).arrayBuffer())]);
    };
  }));
  expect(await exifr.parse(Buffer.from(file), { gps: true } as object).catch(() => undefined)).toBeUndefined();

  await page.reload();
  await ready(page);
  await expect(page.getByText("6 mementos in 6 countries")).toBeVisible();
  await page.getByRole("button", { name: "Remove the demo trip" }).click();
  await expect(page.getByText("1 memento in 1 country")).toBeVisible();
  // Kyoto is behind the globe's first view, so spin round to it with Streets.
  await page.getByRole("button", { name: "Streets" }).click();
  await page.waitForTimeout(6000);
  await pin.click();
  const sheet = page.getByRole("dialog");
  await expect(sheet).toContainText("Japan");
  await expect(sheet.getByRole("img", { name: "Noodles by the river" })).toBeVisible();
  await page.waitForTimeout(500);
  await shot(page, "24-opened");
  await sheet.getByRole("button", { name: "Edit" }).click();
  await page.getByLabel("Title").fill("Soup by the river");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(sheet.getByRole("heading", { name: "Soup by the river" })).toBeVisible();
  await expect(sheet).toContainText("Best soup of the trip.");
  await sheet.getByRole("button", { name: "Delete" }).click();
  await sheet.getByRole("button", { name: "Delete" }).click();
  await expect(page.getByText("Tap + to add your first memento")).toBeVisible();
  await expect(page.locator(".pin")).toHaveCount(0);
});

test("a pin without a photo, placed by town, can be moved", async ({ page }) => {
  await page.goto("/");
  await ready(page);
  await add(page);
  await page.getByRole("button", { name: "Drop a pin without a photo" }).click();
  await page.getByRole("dialog").getByLabel("Address or town").fill("cusco");
  await page.getByRole("dialog").getByRole("listitem").first().getByRole("button").click();
  await page.waitForTimeout(6000);
  await page.getByRole("button", { name: "Pin it here" }).click();
  await page.getByLabel("Title").fill("First night");
  await page.getByRole("button", { name: "Save memento" }).click();
  const pin = page.getByRole("button", { name: "First night" });
  await expect(pin).toBeVisible();
  await page.waitForTimeout(4000);
  await shot(page, "25-plain-pin");
  await pin.click();
  await expect(page.getByRole("dialog")).toContainText("Peru");
  await page.getByRole("button", { name: "Move pin" }).click();
  await page.getByRole("button", { name: "Search for a place" }).click();
  await page.getByRole("dialog").getByLabel("Address or town").fill("arequipa");
  await page.getByRole("dialog").getByRole("listitem").first().getByRole("button").click();
  await page.waitForTimeout(6000);
  await page.getByRole("button", { name: "Move it here" }).click();
  await page.waitForTimeout(1500);
  await pin.click();
  await expect(page.getByRole("dialog")).toContainText("Arequipa");
});

test("if saving fails, it says so and keeps what was typed", async ({ page }) => {
  await page.addInitScript(() => { IDBFactory.prototype.open = () => { throw new Error("blocked"); }; });
  await page.goto("/");
  await ready(page);
  await expect(page.getByRole("alert").filter({ hasText: "can’t be saved" })).toBeVisible();
  await add(page);
  await page.getByTestId("photo-input").setInputFiles("e2e/fixtures/kyoto-gps.jpg");
  await page.getByRole("button", { name: "Pin it here" }).click();
  await page.getByLabel("Title").fill("Keep me");
  await page.getByRole("button", { name: "Save memento" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "This wasn’t saved." })).toBeVisible();
  await expect(page.getByLabel("Title")).toHaveValue("Keep me");
});
