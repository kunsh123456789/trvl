import { execFileSync } from "node:child_process";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import exifr from "exifr";
import { expect, test, type Page } from "@playwright/test";

const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL!, KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, MAIL = "http://127.0.0.1:54324/api/v1";
const someone = (name: string) => `${name}-${Date.now()}-${Math.round(Math.random() * 1e6)}@example.com`;
const sql = (q: string) => execFileSync("docker", ["exec", "supabase_db_trvl", "psql", "-U", "postgres", "-Atc", q]).toString().trim();
const shot = (page: Page, name: string) => page.screenshot({ path: `e2e/out/${name}.png`, fullPage: true });
const panel = (page: Page) => page.getByRole("region", { name: "Your account" });
const PHOTO = "e2e/fixtures/kyoto-gps.jpg";

async function email(to: string, count = 1): Promise<string> {
  for (let i = 0; i < 40; i++) {
    const { messages } = (await (await fetch(`${MAIL}/search?query=${encodeURIComponent(`to:"${to}"`)}`)).json()) as { messages: { ID: string }[] };
    if (messages.length >= count) return ((await (await fetch(`${MAIL}/message/${messages[0].ID}`)).json()) as { HTML: string }).HTML;
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`no email to ${to}`);
}
const codeIn = (html: string) => /<strong[^>]*>(\d+)<\/strong>/.exec(html)![1];

async function join(page: Page, to: string) {
  await page.goto("/more");
  await panel(page).getByRole("button", { name: "Create an account" }).click();
  await page.getByLabel("Email", { exact: true }).fill(to);
  await page.getByLabel("Your birth date").fill("1990-05-04");
  await page.getByRole("checkbox", { name: /I agree/ }).check();
  await page.getByRole("button", { name: "Create account" }).click();
  await page.getByLabel("Code from the email").fill(codeIn(await email(to)));
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(panel(page)).toContainText(`Signed in as ${to}`);
}
async function addPhoto(page: Page, title: string) {
  await page.goto("/");
  await expect(page.getByTestId("map")).toHaveAttribute("data-state", "ready", { timeout: 30_000 });
  await page.getByRole("button", { name: "Add a memento" }).click();
  await page.getByTestId("photo-input").setInputFiles(PHOTO);
  await page.getByRole("button", { name: "Pin it here" }).click();
  await page.getByLabel("Title").fill(title);
  await page.getByRole("button", { name: "Save memento" }).click();
}

test("under 13s are turned away and no email is sent", async ({ page }) => {
  const to = someone("kid");
  await page.goto("/more");
  await panel(page).getByRole("button", { name: "Create an account" }).click();
  await page.getByLabel("Email", { exact: true }).fill(to);
  await page.getByLabel("Your birth date").fill(`${new Date().getFullYear() - 10}-01-01`);
  await page.getByRole("checkbox", { name: /I agree/ }).check();
  await shot(page, "60-join");
  const asked: string[] = [];
  page.on("request", (r) => { if (r.url().includes("/auth/v1/")) asked.push(r.url()); });
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(panel(page).getByRole("alert")).toContainText("13 or older");
  await page.getByLabel("Your birth date").fill("1990-01-01"); // changing the answer doesn't help
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(panel(page).getByRole("alert")).toContainText("13 or older");
  expect(asked).toEqual([]);
  expect(sql(`select count(*) from auth.users where email='${to}'`)).toBe("0");
});

test("device mementos move into a new account and appear on a second device", async ({ page, browser }) => {
  test.setTimeout(100_000);
  const to = someone("mover");
  await addPhoto(page, "Lantern street");
  await expect(page.getByRole("button", { name: "Lantern street" })).toBeVisible();
  await join(page, to);
  await expect(panel(page)).toContainText("1 memento is still only on this device");
  await shot(page, "61-move");
  await panel(page).getByRole("button", { name: "Move it to my account" }).click();
  await expect(panel(page)).toContainText("1 of 500 photos used");
  await expect(panel(page)).not.toContainText("still only on this device");
  await shot(page, "62-signed-in");

  const other = await (await browser.newContext()).newPage();
  await other.goto("/more");
  await panel(other).getByLabel("Email", { exact: true }).fill(someone("nobody")); // no account under this address
  await panel(other).getByRole("button", { name: "Email me a sign-in code" }).click();
  await expect(panel(other).getByRole("alert")).toContainText("no account");
  await panel(other).getByRole("button", { name: "I already have an account" }).click();
  await panel(other).getByLabel("Email", { exact: true }).fill(to);
  await panel(other).getByRole("button", { name: "Email me a sign-in code" }).click();
  await other.getByLabel("Code from the email").fill("000000");
  await other.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(panel(other).getByRole("alert")).toContainText("wrong or too old");
  await shot(other, "63-code");
  await other.getByLabel("Code from the email").fill(codeIn(await email(to, 2)));
  await other.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(panel(other)).toContainText("1 of 500 photos used");
  await other.getByRole("link", { name: "Album" }).click();
  const card = other.getByRole("button", { name: /Lantern street/ });
  await expect(card).toBeVisible();
  await expect.poll(() => card.locator("img").first().evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(50);
  await shot(other, "64-other-device");

  // Signing out leaves nothing on screen.
  await other.getByRole("link", { name: "More" }).click();
  await panel(other).getByRole("button", { name: "Sign out" }).click();
  await expect(panel(other).getByLabel("Email", { exact: true })).toBeVisible();
  await other.getByRole("link", { name: "Album" }).click();
  await expect(other.getByRole("button", { name: /Lantern street/ })).toHaveCount(0);
});

test("the emailed link signs in too, and an old link says so", async ({ page, browser }) => {
  const to = someone("link");
  await page.goto("/more");
  await panel(page).getByRole("button", { name: "Create an account" }).click();
  await page.getByLabel("Email", { exact: true }).fill(to);
  await page.getByLabel("Your birth date").fill("1990-05-04");
  await page.getByRole("checkbox", { name: /I agree/ }).check();
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByLabel("Code from the email")).toBeVisible();
  const link = /href="([^"]+)"/.exec(await email(to))![1].replaceAll("&amp;", "&");
  const other = await (await browser.newContext()).newPage(); // a mail app's own browser knows nothing of the first one
  await other.goto(link);
  await expect(panel(other)).toContainText("One last step");
  await shot(other, "65-finish");
  await other.getByLabel("Your birth date").fill("1990-05-04");
  await other.getByRole("checkbox", { name: /I agree/ }).check();
  await other.getByRole("button", { name: "Finish" }).click();
  await expect(panel(other)).toContainText(`Signed in as ${to}`);
  await page.goto(link);
  await expect(panel(page).getByRole("alert")).toContainText("expired or was already used");
});

test("a failed upload says so, keeps what was typed and leaves nothing half-saved", async ({ page }) => {
  test.setTimeout(80_000);
  const to = someone("fail");
  await join(page, to);
  const mine = `owner=(select id from auth.users where email='${to}')`;
  await page.route("**/storage/v1/object/photos/**/thumb.jpg", (r) => (r.request().method() === "POST" ? r.abort() : r.continue()));
  await addPhoto(page, "Nearly lost");
  await expect(page.getByRole("alert").filter({ hasText: "This wasn’t saved." })).toContainText("account couldn’t be reached");
  await expect(page.getByLabel("Title")).toHaveValue("Nearly lost");
  expect(sql(`select (select count(*) from mementos where ${mine}), (select count(*) from photos where ${mine}), (select count(*) from storage.objects where name like (select id from auth.users where email='${to}')||'/%')`)).toBe("0|0|0");
  await page.unroute("**/storage/v1/object/photos/**/thumb.jpg");
  sql(`update profiles set photo_limit=0 where id=(select id from auth.users where email='${to}')`);
  await page.getByRole("button", { name: "Save memento" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "This wasn’t saved." })).toContainText("it’s full");
  sql(`update profiles set photo_limit=500 where id=(select id from auth.users where email='${to}')`);
  await page.getByRole("button", { name: "Save memento" }).click();
  await expect(page.getByRole("button", { name: "Nearly lost" })).toBeVisible();

  // When the account can't be reached, it says so instead of looking empty.
  await page.route("**/rest/v1/**", (r) => r.abort());
  await page.goto("/album");
  await page.getByRole("link", { name: "Map" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "couldn’t be loaded" })).toBeVisible();
  await page.unroute("**/rest/v1/**");
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByText("couldn’t be loaded")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Nearly lost" })).toBeVisible();
});

test("one person can't reach another's mementos or photos, and deleting an account removes everything", async ({ page }) => {
  test.setTimeout(100_000);
  const a = someone("anna"), b = someone("ben");
  await join(page, a);
  await addPhoto(page, "Anna’s secret");
  await expect(page.getByRole("button", { name: "Anna’s secret" })).toBeVisible();
  const idA = sql(`select id from auth.users where email='${a}'`), path = `${idA}/${sql(`select id from photos where owner='${idA}'`)}`, memento = sql(`select id from mementos where owner='${idA}'`);

  const signIn = async (to: string, create: boolean, n: number): Promise<SupabaseClient> => {
    const c = createClient(URL_, KEY, { auth: { persistSession: false } });
    expect((await c.auth.signInWithOtp({ email: to, options: { shouldCreateUser: create } })).error).toBeNull();
    expect((await c.auth.verifyOtp({ email: to, token: codeIn(await email(to, n)), type: "email" })).error).toBeNull();
    return c;
  };
  const anna = await signIn(a, false, 2), ben = await signIn(b, true, 1), stranger = createClient(URL_, KEY, { auth: { persistSession: false } });

  // Anna can read her own, and the stored file carries no location or camera details.
  const own = await anna.storage.from("photos").download(`${path}/full.jpg`);
  expect(own.error).toBeNull();
  expect(await exifr.parse(Buffer.from(await own.data!.arrayBuffer()), { gps: true } as object).catch(() => undefined)).toBeUndefined();
  expect((await anna.from("mementos").select()).data).toHaveLength(1);

  // Nothing can be saved before the age step.
  expect((await ben.from("mementos").insert({ id: crypto.randomUUID(), title: "x" })).error).not.toBeNull();
  const idB = (await ben.auth.getUser()).data.user!.id;
  expect((await ben.from("profiles").insert({ id: idB, age_confirmed_at: new Date().toISOString(), terms_version: "1" })).error).toBeNull();

  for (const [who, c] of [["ben", ben], ["stranger", stranger]] as const) {
    for (const t of ["mementos", "photos", "profiles", "shares"]) expect((await c.from(t).select().eq(t === "profiles" ? "id" : "owner", idA)).data ?? [], `${who} ${t}`).toEqual([]);
    for (const f of ["full", "thumb"]) {
      expect((await c.storage.from("photos").download(`${path}/${f}.jpg`)).error, `${who} download`).not.toBeNull();
      expect((await c.storage.from("photos").createSignedUrl(`${path}/${f}.jpg`, 60)).error, `${who} signed link`).not.toBeNull();
      expect((await fetch(`${URL_}/storage/v1/object/public/photos/${path}/${f}.jpg`)).ok, "public address").toBe(false);
    }
    expect((await c.storage.from("photos").list(idA)).data ?? [], `${who} list`).toEqual([]);
    expect((await c.storage.from("photos").upload(`${path}/full.jpg`, new Blob(["x"], { type: "image/jpeg" }), { upsert: true })).error, `${who} overwrite`).not.toBeNull();
    await c.storage.from("photos").remove([`${path}/full.jpg`]);
    await c.from("mementos").update({ title: "hacked" }).eq("id", memento);
    await c.from("mementos").delete().eq("owner", idA);
    expect((await c.rpc("shared_memento", { share_token: "x" })).error, `${who} share function`).not.toBeNull();
  }
  expect((await ben.from("profiles").update({ photo_limit: 99999 }).eq("id", idB)).error).not.toBeNull();
  expect((await stranger.rpc("delete_my_account")).error).not.toBeNull();
  expect((await anna.from("mementos").select("title")).data).toEqual([{ title: "Anna’s secret" }]);
  expect((await anna.storage.from("photos").download(`${path}/full.jpg`)).error).toBeNull();

  await page.goto("/more");
  await panel(page).getByRole("button", { name: "Delete my account" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete account" }).click();
  await expect(panel(page).getByLabel("Email", { exact: true })).toBeVisible();
  expect(sql(`select (select count(*) from auth.users where id='${idA}'), (select count(*) from mementos where owner='${idA}'), (select count(*) from photos where owner='${idA}'), (select count(*) from storage.objects where name like '${idA}/%'), (select count(*) from profiles where id='${idB}')`)).toBe("0|0|0|0|1");
});
