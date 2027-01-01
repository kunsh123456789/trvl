import base from "../../playwright.config";
export default { ...base, testDir: ".", outputDir: "../../e2e/out/artifact-results", use: { ...base.use, baseURL: "http://localhost:3200" }, webServer: { command: "node artifact/test/serve.mjs", cwd: "../..", url: "http://localhost:3200", reuseExistingServer: true } };
