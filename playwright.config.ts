import { defineConfig } from "@playwright/test";
import { mkdtempSync } from "node:fs";
import { resolve } from "node:path";
import { randomBytes } from "node:crypto";
import { mkdirSync } from "node:fs";
mkdirSync("data", { recursive: true, mode: 0o700 });
const dir = process.env.JMP_TEST_DATA_DIR || mkdtempSync(resolve("data/test-"));
const pass =
  process.env.JMP_TEST_PASSWORD || randomBytes(18).toString("base64url");
process.env.JMP_TEST_PASSWORD = pass;
process.env.JMP_TEST_DATA_DIR = dir;
export default defineConfig({
  testDir: "./tests",
  timeout: 30000,
  workers: 1,
  use: {
    baseURL: "http://127.0.0.1:4186",
    viewport: { width: 1440, height: 940 },
    launchOptions: process.env.CHROMIUM_PATH
      ? { executablePath: process.env.CHROMIUM_PATH }
      : {},
  },
  webServer: {
    command: "npm run dev -- --host 127.0.0.1 --port 4186 --strictPort",
    url: "http://127.0.0.1:4186",
    reuseExistingServer: false,
    env: { JMP_DATA_DIR: dir, JMP_DEMO: "1", JMP_ADMIN_PASSWORD: pass },
  },
});
