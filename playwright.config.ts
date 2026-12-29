import { DatabaseSync } from "node:sqlite";
import { defineConfig } from "@playwright/test";
import { mkdtempSync } from "node:fs";
import { resolve } from "node:path";
import { randomBytes } from "node:crypto";
import { mkdirSync } from "node:fs";
mkdirSync("data", { recursive: true, mode: 0o700 });
const dir = process.env.JMP_TEST_DATA_DIR || mkdtempSync(resolve("data/test-"));
const addresses = new DatabaseSync(resolve(dir, "addresses.sqlite"));
addresses.exec(
  "CREATE TABLE IF NOT EXISTS addresses(STD TEXT, DD_N REAL, DD_E REAL, search TEXT)",
);
if (!addresses.prepare("SELECT COUNT(*) AS n FROM addresses").get()!.n)
  addresses
    .prepare("INSERT INTO addresses VALUES(?,?,?,?)")
    .run(
      "Brīvības iela 38, Rīga, LV-1050",
      56.954367,
      24.118463,
      " brīvības iela 38 rīga lv-1050 ",
    );
addresses.close();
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
      ? {
          executablePath: process.env.CHROMIUM_PATH,
          args: [
            "--use-gl=angle",
            "--use-angle=swiftshader",
            "--enable-unsafe-swiftshader",
          ],
        }
      : {},
  },
  webServer: {
    command: "npm run dev -- --host 127.0.0.1 --port 4186 --strictPort",
    url: "http://127.0.0.1:4186",
    reuseExistingServer: false,
    env: {
      JMP_DATA_DIR: dir,
      JMP_DEMO: "1",
      JMP_ADDRESS_OFFLINE: "1",
      JMP_ADMIN_PASSWORD: pass,
    },
  },
});
