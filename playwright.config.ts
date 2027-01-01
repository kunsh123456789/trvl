import { defineConfig } from "@playwright/test";

// Phone-sized by default. Uses the real map tiles, so it needs a connection.
export default defineConfig({
  testDir: "e2e", testIgnore: "accounts/**", outputDir: "e2e/out/results", timeout: 45_000, workers: 2, reporter: "list",
  use: {
    baseURL: "http://localhost:3100", viewport: { width: 390, height: 760 }, hasTouch: true, trace: "off",
    launchOptions: { args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] },
  },
  webServer: { command: "npx next start -p 3100", url: "http://localhost:3100", reuseExistingServer: true },
});
