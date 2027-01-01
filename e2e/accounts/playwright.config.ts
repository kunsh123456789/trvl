import { defineConfig } from "@playwright/test";
import base from "../../playwright.config";

export default defineConfig({
  ...base, testDir: ".", testIgnore: [], outputDir: "../out/accounts", workers: 3, fullyParallel: true,
  use: { ...base.use, baseURL: "http://localhost:3101" },
  webServer: { command: "npx next start -p 3101", url: "http://localhost:3101", reuseExistingServer: true, cwd: "../.." },
});
