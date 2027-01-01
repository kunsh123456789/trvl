import { expect, test, type Page } from "@playwright/test";

const old = { autoTitle: true, country: "", createdAt: 1, date: "", demo: false, lat: null, lng: null, photos: [{ date: "", full: "seed", h: 1600, key: "k", thumb: "seed", w: 1200 }], place: "", source: "", story: "", tags: ["kept"], title: "Untitled", updatedAt: 1 };
async function open(page: Page) {
  await page.addInitScript((seed) => {
    const read = () => JSON.parse(sessionStorage.getItem("db") ?? JSON.stringify({ first: seed })) as Record<string, unknown>;
    let tell = () => {};
    const write = (d: unknown) => { sessionStorage.setItem("db", JSON.stringify(d)); tell(); };
    const db = {
      collection: () => ({ onSnapshot: (next: (s: unknown) => void) => { tell = () => next({ metadata: { fromCache: false }, docs: Object.entries(read()).map(([id, v]) => ({ id, data: () => v })) }); setTimeout(tell, 200); return () => {}; } }),
      doc: (p: string) => { const id = p.split("/")[1]; return { set: async (v: unknown) => write({ ...read(), [id]: v }), delete: async () => { const d = read(); delete d[id]; write(d); } }; },
    };
    const assets = { upload: async (b: Blob) => ({ id: await (await fetch("/_put", { method: "POST", body: b })).text() }), delete: async () => {} };
    Object.assign(window, { claude: { use: async (n: string) => ({ db, assets })[n] ?? null } });
  }, old);
  await page.goto("/");
  await expect(page.getByTestId("map")).toHaveAttribute("data-state", "ready", { timeout: 30_000 });
}
const shot = (page: Page, n: string) => page.screenshot({ path: `e2e/out/${n}.png` });

test("keeps the photo saved in the first version, and lets it be placed", async ({ page }) => {
  const problems: string[] = [];
  page.on("console", (m) => { if (m.type() === "error") problems.push(m.text()); });
  page.on("pageerror", (e) => problems.push(e.message));
  await open(page);
  await page.waitForTimeout(2500);
  await shot(page, "40-artifact");
  await page.getByRole("button", { name: "1 memento needs a location" }).click();
  await shot(page, "41-unplaced");
  await page.getByRole("dialog").getByRole("button", { name: "Untitled" }).click();
  await page.getByRole("dialog").getByLabel("Town or city").fill("venice");
  await page.getByRole("list", { name: "Towns" }).getByRole("button").first().click();
  await page.waitForTimeout(5000);
  await shot(page, "42-placing");
  await page.getByRole("button", { name: "Pin it here" }).click();
  await expect(page.getByText("1 memento in 1 country")).toBeVisible();
  await expect(page.getByText("needs a location")).toBeHidden();
  const kept = await page.evaluate(() => JSON.parse(sessionStorage.getItem("db")!).first);
  expect(kept).toMatchObject({ country: "IT", tags: ["kept"], photos: old.photos });
  await page.getByRole("button", { name: "Venice" }).click();
  await expect(page.getByRole("dialog").getByRole("img", { name: "Venice" })).toBeVisible();
  await expect(page.getByRole("link", { name: "See on the street map" })).toHaveAttribute("href", /^https:\/\/trvl-pied\.vercel\.app\/#at=45\.\d+,12\.\d+$/);
  await page.waitForTimeout(600);
  await shot(page, "43-opened");
  // A second photo of the place, which the camera can't take inside a Claude page.
  await expect(page.getByRole("button", { name: "Retake" })).toHaveCount(0);
  await page.getByTestId("another-input").setInputFiles("e2e/fixtures/kyoto-gps.jpg");
  await page.getByRole("button", { name: "Add photo", exact: true }).click();
  await expect(page.getByLabel("Compare then and now")).toBeVisible();
  const both = await page.evaluate(() => JSON.parse(sessionStorage.getItem("db")!).first);
  expect(both.photos).toHaveLength(2);
  expect(both).toMatchObject({ tags: ["kept"], photos: [old.photos[0], { date: "2019-04-03" }] });
  await page.waitForTimeout(600);
  await shot(page, "46-slider");
  await page.getByRole("dialog").getByRole("button", { name: "Close" }).click();
  await page.getByRole("link", { name: "More" }).click();
  await expect(page.getByRole("heading", { name: "More" })).toBeVisible();
  await expect(page.getByText("1 memento.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Download a backup" })).toHaveCount(0);
  await shot(page, "47-more");
  await page.getByRole("link", { name: "Album" }).click();
  await page.getByRole("button", { name: "kept", exact: true }).click();
  await expect(page.getByRole("button", { name: /Venice/ })).toBeVisible();
  expect(problems).toEqual([]);
});

test("adds a photo pin that survives a reload, with a stamp, and deletes it", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: "Add a memento" }).click();
  await page.getByTestId("photo-input").setInputFiles("e2e/fixtures/kyoto-gps.jpg");
  await page.waitForTimeout(3500);
  await page.getByRole("button", { name: "Pin it here" }).click();
  await page.getByLabel("Title").fill("Noodles");
  await page.getByRole("button", { name: "Save memento" }).click();
  await expect(page.getByRole("button", { name: "Noodles" })).toBeVisible();
  await page.reload();
  await expect(page.getByText("1 memento in 1 country")).toBeVisible();
  await page.getByRole("link", { name: "Passport" }).click();
  await page.waitForTimeout(500);
  await shot(page, "44-artifact-passport");
  await page.getByRole("button", { name: "Open Noodles" }).click();
  await expect(page.getByRole("dialog")).toContainText("Japan");
  await page.getByRole("button", { name: "Delete" }).click();
  await page.getByRole("button", { name: "Delete" }).click();
  await expect(page.getByText("Tap + to add your first memento")).toBeVisible();
});

test("streets point to the full app, and town search works", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: "Streets" }).click();
  await expect(page.getByRole("link", { name: "Open the full app" })).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByLabel("Search a town").fill("paris");
  await page.getByRole("list", { name: "Towns" }).getByRole("button").first().click();
  await page.waitForTimeout(5000);
  await shot(page, "45-town");
  await expect(page.getByRole("button", { name: "Pin a memento here" })).toBeVisible();
});
