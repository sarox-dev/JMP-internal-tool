import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { unzipSync, strFromU8 } from "fflate";
import {
  warranty,
  plusMonths,
  selectProjects,
  initial,
  clearFilters,
  aggregate,
} from "../src/model";
test("warranty boundaries and filter precision", () => {
  let t = new Date(2026, 0, 31);
  expect(plusMonths(t, 3).getDate()).toBe(30);
  expect(warranty("2026-04-30", t)).toBe("Drīz beigsies");
  expect(warranty("2026-05-01", t)).toBe("Spēkā");
  expect(warranty("2026-01-30", t)).toBe("Beigusies");
  expect(warranty("", t)).toBe("Nezināma");
  const s = initial();
  expect(selectProjects(s.projects, clearFilters)).toHaveLength(11);
  expect(
    selectProjects(s.projects, { ...clearFilters, q: "Ziemeļ", field: "name" }),
  ).toHaveLength(1);
  const counts = aggregate(
    s.projects.filter((p) => !p.archived),
    (p) => p.series,
  );
  expect(counts.reduce((n, x) => n + x[1].count, 0)).toBeGreaterThan(11);
});
test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Laukumu reģistrs" }),
  ).toBeVisible();
});
test("desktop, map and search", async ({ page }) => {
  await expect(page.locator(".map-marker")).toHaveCount(11);
  await expect(
    page.locator(".leaflet-overlay-pane path").first(),
  ).toBeVisible();
  await page.screenshot({
    path: "test-results/jmp-desktop.png",
    fullPage: true,
  });
  await page.locator('.marker-wrap[title="Ziemeļu pagalms"]').click();
  await expect(page.getByRole("dialog")).toContainText("Ziemeļu pagalms");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Filtri", exact: true }).click();
  await page.getByLabel("Reģions", { exact: true }).selectOption("Latgales");
  await expect(page.locator(".map-marker")).toHaveCount(2);
  await page.getByRole("button", { name: "Tabula", exact: true }).click();
  await expect(page.locator("tbody tr")).toHaveCount(2);
  await page.getByLabel("Meklēt projektus").fill("Rēzek");
  await expect(page.locator("tbody tr")).toHaveCount(1);
});
test("create, manual point, upload, update, reload, archive, restore, delete, audit", async ({
  page,
}) => {
  await page
    .getByRole("button", { name: "Jauns projekts", exact: true })
    .click();
  let dlg = page.getByRole("dialog");
  await dlg.getByLabel("Nosaukums *", { exact: true }).fill("Testa pagalms");
  await dlg.getByLabel("Adrese", { exact: true }).fill("Parauga laukums");
  await dlg.locator(".map-canvas").click({ position: { x: 130, y: 125 } });
  await expect(dlg.getByLabel("Platums", { exact: true })).not.toHaveValue("");
  await dlg
    .getByLabel("Pievienot: Iekārtu sērijas", { exact: true })
    .fill("Pielāgota sērija");
  await dlg
    .locator("input[type=file]")
    .setInputFiles({
      name: "demo.png",
      mimeType: "image/png",
      buffer: Buffer.from(
        "iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAEUlEQVR4nGMQUGjAihiGlgQAFccsAYSXxSEAAAAASUVORK5CYII=",
        "base64",
      ),
    });
  await expect(dlg.locator(".photo-edit img")).toBeVisible();
  await dlg.getByRole("button", { name: "Saglabāt projektu" }).click();
  await expect(dlg).toContainText("Pielāgota sērija");
  await dlg.getByRole("button", { name: "Labot projektu" }).click();
  await dlg.getByLabel("Nosaukums *", { exact: true }).fill("Labots pagalms");
  await dlg.getByRole("button", { name: "Saglabāt projektu" }).click();
  await page.reload();
  await page.getByRole("button", { name: /LR-.+Labots pagalms/ }).click();
  await dlg.getByRole("button", { name: "Arhivēt", exact: true }).click();
  await dlg.getByRole("button", { name: "Apstiprināt" }).click();
  await page.getByRole("button", { name: "Arhīvs", exact: true }).click();
  await page
    .getByRole("button", { name: "Labots pagalms", exact: true })
    .click();
  await dlg.getByRole("button", { name: "Atjaunot", exact: true }).click();
  await dlg.getByRole("button", { name: "Apstiprināt" }).click();
  await page.getByRole("button", { name: "Tabula", exact: true }).click();
  await page
    .getByRole("button", { name: "Labots pagalms", exact: true })
    .click();
  await dlg.getByRole("button", { name: "Arhivēt", exact: true }).click();
  await dlg.getByRole("button", { name: "Apstiprināt" }).click();
  await page.getByRole("button", { name: "Arhīvs", exact: true }).click();
  await page
    .getByRole("button", { name: "Labots pagalms", exact: true })
    .click();
  await dlg
    .getByRole("button", { name: "Dzēst neatgriezeniski", exact: true })
    .click();
  await dlg.getByRole("button", { name: "Jā, dzēst neatgriezeniski" }).click();
  await expect(page.locator("tbody")).not.toContainText("Labots pagalms");
  await page.getByRole("button", { name: "Darbību vēsture" }).click();
  await expect(page.locator("tbody")).toContainText("Projekts dzēsts");
  await expect(page.locator("tbody")).toContainText(
    "Testa pagalms → Labots pagalms",
  );
});
test("exports are actual files and selected content, statistics and catalog", async ({
  page,
}) => {
  await page.getByRole("button", { name: "Statistika", exact: true }).click();
  await page.getByLabel("Statistikas griezums").selectOption("Sērija");
  await expect(page.locator(".chart-row").first()).toBeVisible();
  await page.getByRole("button", { name: "Eksports", exact: true }).click();
  await page.getByLabel("Meklēt projektus").fill("Ziemeļu");
  const file = async (name: string) => {
    const wait = page.waitForEvent("download");
    await page.getByRole("button", { name }).click();
    return readFile((await (await wait).path())!);
  };
  const zip = unzipSync(await file("Lejupielādēt XLSX"));
  expect(Object.keys(zip)).toContain("xl/worksheets/sheet2.xml");
  const x = strFromU8(zip["xl/worksheets/sheet1.xml"]);
  expect(x).toContain("Ziemeļu pagalms");
  expect(x).not.toContain("Piekrastes laukums");
  expect(x).not.toContain("<f>");
  const png = await file("Lejupielādēt PNG");
  expect(png.toString("hex", 0, 8)).toBe("89504e470d0a1a0a");
  expect(png.readUInt32BE(16)).toBe(3200);
  expect(png.readUInt32BE(20)).toBe(1900);
  await page.getByRole("button", { name: "Klasifikatori" }).click();
  await page.getByRole("button", { name: "Pārdēvēt" }).first().click();
  await page.getByLabel("Nosaukums").fill("Rotaļu zona");
  await page.getByRole("button", { name: "Saglabāt", exact: true }).click();
  await expect(page.getByText("Rotaļu zona", { exact: true })).toBeVisible();
});
test("account creation, code regeneration, rights, deactivation", async ({
  page,
}) => {
  await page.getByRole("button", { name: "Lietotāji", exact: true }).click();
  await page.getByRole("button", { name: "Izveidot kontu" }).click();
  const dlg = page.getByRole("dialog");
  await dlg.getByLabel("Vārds", { exact: true }).fill("Testa kolēģis");
  await dlg.getByLabel("Lietotājvārds").fill("testa");
  await dlg.getByRole("button", { name: "Izveidot", exact: true }).click();
  const code = await dlg.locator("code").innerText();
  await dlg.getByRole("button", { name: "Gatavs" }).click();
  const logout = () =>
    page.getByRole("button", { name: "Izrakstīties" }).click();
  const login = async (u: string, c: string) => {
    await page.getByLabel("Lietotājvārds").fill(u);
    await page.getByLabel("Testa kods").fill(c);
    await page.getByRole("button", { name: "Ienākt" }).click();
  };
  await logout();
  await login("testa", code);
  await expect(
    page.getByRole("heading", { name: "Laukumu reģistrs" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Lietotāji", exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Darbību vēsture" }),
  ).toHaveCount(0);
  await page.locator(".account").click();
  await page.getByRole("button", { name: "Mainīt testa paroli" }).click();
  await dlg.getByRole("button", { name: "Ģenerēt jaunu kodu" }).click();
  const updated = await dlg.locator("code").innerText();
  expect(updated).not.toBe(code);
  await dlg.getByRole("button", { name: "Gatavs" }).click();
  await logout();
  await login("testa", code);
  await expect(page.getByRole("alert")).toBeVisible();
  await login("admin", "DEMO-ADMIN");
  await page.getByRole("button", { name: "Lietotāji", exact: true }).click();
  await page
    .locator("tr")
    .filter({ hasText: "Testa kolēģis" })
    .getByRole("button", { name: "Deaktivizēt" })
    .click();
  await dlg.getByRole("button", { name: "Apstiprināt" }).click();
  await logout();
  await login("testa", updated);
  await expect(page.getByRole("alert")).toBeVisible();
});
test("mobile layout, navigation and form", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator(".map-main")).toBeVisible();
  await page.screenshot({
    path: "test-results/jmp-mobile.png",
    fullPage: true,
  });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
  await page.getByRole("button", { name: "Atvērt izvēlni" }).click();
  await page.getByRole("button", { name: "Tabula", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Projektu tabula" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Jauns projekts" }).click();
  await expect(page.getByLabel("Nosaukums *", { exact: true })).toBeVisible();
});
