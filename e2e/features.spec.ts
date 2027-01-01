import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

const PHOTO = "e2e/fixtures/kyoto-gps.jpg", KYOTO = { latitude: 35.0042, longitude: 135.7708, accuracy: 15 };
const ready = (page: Page) => expect(page.getByTestId("map")).toHaveAttribute("data-state", "ready", { timeout: 30_000 });
const shot = (page: Page, name: string) => page.screenshot({ path: `e2e/out/${name}.png` });
// A plain picture with no date or place in it.
const plain = async (page: Page, name: string) => ({ name, mimeType: "image/png", buffer: Buffer.from(await page.evaluate(() => { const c = document.createElement("canvas"); c.width = 600; c.height = 800; const g = c.getContext("2d")!; g.fillStyle = "#c43"; g.fillRect(0, 0, 600, 800); return c.toDataURL("image/png").split(",")[1]; }), "base64") });
async function importMany(page: Page) {
  await page.getByRole("button", { name: "Add a memento" }).click();
  await page.getByTestId("many-input").setInputFiles([
    { name: "kyoto.jpg", mimeType: "image/jpeg", buffer: readFileSync(PHOTO) }, await plain(page, "nowhere.png"), { name: "notes.jpg", mimeType: "image/jpeg", buffer: Buffer.from("not a photo") },
  ]);
  await expect(page.getByRole("dialog", { name: "Photos added" })).toBeVisible({ timeout: 20_000 });
}
/** Makes a saved memento old enough to count as an earlier visit. */
const age = (page: Page) => page.evaluate(() => new Promise<void>((ok) => { indexedDB.open("pins").onsuccess = (e) => {
  const tx = (e.target as IDBOpenDBRequest).result.transaction("pins", "readwrite"), s = tx.objectStore("pins");
  s.getAll().onsuccess = (g) => { for (const p of (g.target as IDBRequest).result) s.put({ ...p, createdAt: 1 }); }; tx.oncomplete = () => ok();
}; }));

test("many photos at once, album search and tags, backup, delete everything, restore", async ({ page }) => {
  await page.goto("/"); await ready(page);
  await page.getByRole("button", { name: "Remove the demo trip" }).click();
  await importMany(page);
  const sheet = page.getByRole("dialog");
  await expect(sheet).toContainText("1 photo pinned where you took it.");
  await expect(sheet).toContainText("1 photo didn’t record a location.");
  await expect(sheet).toContainText("notes.jpg");
  await page.waitForTimeout(400); await shot(page, "50-imported");
  await sheet.getByRole("button", { name: "Done" }).click();
  await expect(page.getByRole("button", { name: "1 memento needs a location" })).toBeVisible();

  await page.getByRole("link", { name: "Album" }).click();
  await page.getByRole("button", { name: /Untitled/ }).click();
  await sheet.getByRole("button", { name: "Edit" }).click();
  await page.getByLabel("Title", { exact: true }).fill("Red wall");
  await page.getByLabel("Tags", { exact: true }).fill("walls, Red");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(sheet.getByRole("list", { name: "Tags" })).toContainText("walls");
  await sheet.getByRole("button", { name: "Close" }).click();
  await page.getByRole("link", { name: "Album" }).click();
  await expect(page.getByRole("main").getByRole("listitem")).toHaveCount(2);
  await shot(page, "51-album");
  await page.getByRole("button", { name: "walls", exact: true }).click();
  await expect(page.getByRole("main").getByRole("listitem")).toHaveCount(1);
  await page.getByRole("button", { name: "walls", exact: true }).click();
  await page.getByLabel("Search your mementos").fill("japan 2019");
  await expect(page.getByRole("main").getByRole("listitem")).toHaveCount(1);

  await page.getByRole("link", { name: "More" }).click();
  await expect(page.getByText(/^2 mementos/)).toBeVisible();
  await shot(page, "52-more");
  const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download a backup" }).click()]);
  const path = await file.path();
  await page.getByRole("button", { name: "Delete everything" }).click();
  await sheet.getByRole("button", { name: "Delete all" }).click();
  await expect(page.getByText(/^0 mementos/)).toBeVisible();
  const left = await page.evaluate(() => new Promise((ok) => { indexedDB.open("pins").onsuccess = (e) => { (e.target as IDBOpenDBRequest).result.transaction("photos").objectStore("photos").count().onsuccess = (g) => ok((g.target as IDBRequest).result); }; }));
  expect(left).toBe(0);
  await page.getByTestId("backup-input").setInputFiles({ name: "x.zip", mimeType: "application/zip", buffer: Buffer.from("nope") });
  await expect(page.getByRole("alert").filter({ hasText: "isn’t a Memento backup" })).toBeVisible();
  await page.getByTestId("backup-input").setInputFiles(path);
  await expect(page.getByText("2 mementos restored.")).toBeVisible();
  await page.getByTestId("backup-input").setInputFiles(path);
  await expect(page.getByText("2 mementos already here")).toBeVisible();
  await page.reload();
  await page.getByRole("link", { name: "Album" }).click();
  await page.getByRole("button", { name: /Red wall/ }).click();
  await expect(sheet.getByRole("img", { name: "Red wall" })).toBeVisible();
  await expect(sheet.getByRole("list", { name: "Tags" })).toContainText("Red");
});

test.describe("with a camera and a location", () => {
  test.use({ geolocation: KYOTO, permissions: ["geolocation", "camera"] });

  test("you've been here before, retake with the old photo on top, then and now, share", async ({ page, context }) => {
    await page.goto("/"); await ready(page);
    await page.getByRole("button", { name: "Remove the demo trip" }).click();
    await page.getByRole("button", { name: "Add a memento" }).click();
    await page.getByTestId("photo-input").setInputFiles(PHOTO);
    await page.waitForTimeout(2500);
    await page.getByRole("button", { name: "Pin it here" }).click();
    await page.getByLabel("Title", { exact: true }).fill("The bridge");
    await page.getByRole("button", { name: "Save memento" }).click();
    await expect(page.getByRole("button", { name: "The bridge" })).toBeVisible();
    const at = await page.evaluate(() => new Promise<{ lat: number; lng: number }>((ok) => { indexedDB.open("pins").onsuccess = (e) => { (e.target as IDBOpenDBRequest).result.transaction("pins").objectStore("pins").getAll().onsuccess = (g) => ok((g.target as IDBRequest).result[0]); }; }));
    await age(page);
    await context.setGeolocation({ latitude: at.lat + 0.003, longitude: at.lng, accuracy: 15 }); // about 330 m away
    await page.reload(); await ready(page);
    await page.getByRole("button", { name: "Show where I am" }).click();
    await expect(page.locator(".me")).toBeVisible();
    await page.waitForTimeout(3000);
    const again = page.getByRole("region", { name: "You’ve been here before" });
    await expect(again).toBeHidden();
    await context.setGeolocation({ latitude: at.lat + 0.0004, longitude: at.lng, accuracy: 15 }); // about 45 m
    await expect(again).toContainText("The bridge");
    await page.getByRole("button", { name: "Show where I am" }).click();
    await page.waitForTimeout(3000); await shot(page, "53-been-here");
    await again.getByRole("button", { name: "Retake" }).click();
    await expect(page.getByAltText("The old photo")).toBeVisible();
    await expect(page.getByRole("button", { name: "Take the photo" })).toBeEnabled();
    await page.waitForTimeout(500); await shot(page, "54-camera");
    await page.getByRole("button", { name: "Take the photo" }).click();
    const sheet = page.getByRole("dialog", { name: "The bridge" }), slider = sheet.getByLabel("Compare then and now");
    await expect(slider).toBeVisible();
    await slider.focus(); for (let i = 0; i < 15; i++) await page.keyboard.press("ArrowRight");
    await expect(slider).toHaveValue("65");
    await expect(sheet.getByAltText("The bridge, now")).toBeVisible();
    await page.waitForTimeout(500); await shot(page, "55-then-now");
    const [picture] = await Promise.all([page.waitForEvent("download"), sheet.getByRole("button", { name: "Share as a picture" }).click()]);
    await picture.saveAs("e2e/out/56-postcard.jpg");
    // An older photo becomes the new "then", and photos can be taken out again.
    await sheet.getByTestId("another-input").setInputFiles(await plain(page, "old.png"));
    await page.getByLabel("When was it taken?").fill("2001-05-06");
    await page.getByRole("button", { name: "Add photo", exact: true }).click();
    await expect(sheet).toContainText("6 May 2001");
    await expect(sheet.getByRole("list", { name: "Choose a photo to compare" }).getByRole("listitem")).toHaveCount(2);
    await sheet.getByRole("button", { name: "Edit" }).click();
    await page.getByRole("button", { name: "Remove this photo" }).first().click();
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(sheet).not.toContainText("6 May 2001");
    await expect(slider).toBeVisible();
  });

  test("a new photo from the camera is pinned where you are", async ({ page }) => {
    await page.goto("/"); await ready(page);
    await page.getByRole("button", { name: "Add a memento" }).click();
    await page.waitForTimeout(400); await shot(page, "57-add");
    await page.getByRole("button", { name: "Take a photo" }).click();
    await page.getByRole("button", { name: "Take the photo" }).click();
    await expect(page.getByText("Is this the right spot?")).toBeVisible();
    await page.waitForTimeout(5000);
    await page.getByRole("button", { name: "Pin it here" }).click();
    await page.getByRole("button", { name: "Save memento" }).click();
    await page.getByRole("link", { name: "Album" }).click();
    await expect(page.getByRole("button", { name: /Kyoto/ })).toBeVisible();
  });
});

test("says so when the camera and location are blocked", async ({ page }) => {
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException("", "NotAllowedError"));
    navigator.geolocation.watchPosition = (_, no) => { setTimeout(() => no?.({ code: 1, PERMISSION_DENIED: 1 } as GeolocationPositionError)); return 1; };
  });
  await page.goto("/"); await ready(page);
  await page.getByRole("button", { name: "Show where I am" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Location is blocked" })).toBeVisible();
  await page.getByRole("button", { name: "Add a memento" }).click();
  await page.getByRole("button", { name: "Take a photo" }).click();
  await expect(page.getByText("The camera is blocked")).toBeVisible();
  await page.getByRole("button", { name: "Choose a photo" }).click();
  await expect(page.getByRole("dialog", { name: "Add a memento" })).toBeVisible();
});

test("the demo has a then and now, and pages fit small phones", async ({ page }) => {
  await page.goto("/album");
  await page.getByRole("button", { name: /Matterhorn/ }).click();
  await expect(page.getByLabel("Compare then and now")).toBeVisible();
  await page.waitForTimeout(700); await shot(page, "58-demo-slider");
  for (const path of ["/album", "/more"]) for (const width of [320, 1100]) {
    await page.setViewportSize({ width, height: 700 }); await page.goto(path); await page.waitForTimeout(300);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await shot(page, `59${path.replace("/", "-")}-${width}`);
  }
});
