import { expect, test } from "@playwright/test";

test("set home, go back to it, keep it after a reload, remove it", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("map")).toHaveAttribute("data-state", "ready", { timeout: 30_000 });
  const sent: string[] = [];
  page.on("request", (r) => { if (r.method() !== "GET") sent.push(r.url()); });

  await page.getByRole("button", { name: "Set your home" }).click();
  await page.getByRole("dialog").getByLabel("Address or town").fill("reykjavik");
  await expect(page.getByRole("dialog").getByRole("listitem").first()).toContainText("Iceland");
  await page.screenshot({ path: "e2e/out/10-find-home.png" });
  await page.getByRole("dialog").getByRole("listitem").first().getByRole("button").click();
  await page.waitForTimeout(6000);
  await page.mouse.move(200, 500); await page.mouse.down(); await page.mouse.move(230, 440, { steps: 5 }); await page.waitForTimeout(150); await page.mouse.up();
  await page.waitForTimeout(500);
  await page.screenshot({ path: "e2e/out/11-place-home.png" });
  await page.getByRole("button", { name: "Set home", exact: true }).click();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("home")!));
  expect(Math.abs(saved.lat - 64.14)).toBeLessThan(0.1);
  expect(Math.abs(saved.lng + 21.9)).toBeLessThan(0.2);

  await page.reload();
  await expect(page.getByTestId("map")).toHaveAttribute("data-state", "ready", { timeout: 30_000 });
  await page.getByRole("button", { name: "Go home" }).click();
  await expect(page.getByRole("button", { name: "Streets" })).toHaveAttribute("aria-pressed", "true", { timeout: 15_000 });
  await page.waitForTimeout(4000);
  await page.screenshot({ path: "e2e/out/12-home.png" });

  await page.getByRole("button", { name: "Your home" }).click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: "e2e/out/13-manage-home.png" });
  await page.getByRole("button", { name: "Remove home" }).click();
  await expect(page.getByRole("button", { name: "Set your home" })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("home"))).toBeNull();
  expect(sent).toEqual([]);
});
