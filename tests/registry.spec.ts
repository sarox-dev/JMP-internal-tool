import { test, expect } from "@playwright/test";
import { readFile, writeFile } from "node:fs/promises";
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
  await page.getByLabel("Lietotājvārds").fill("admin");
  await page
    .getByLabel("Parole", { exact: true })
    .fill(process.env.JMP_TEST_PASSWORD!);
  await page.getByRole("button", { name: "Ienākt" }).click();
  await expect(
    page.getByRole("heading", { name: "Laukumu reģistrs" }),
  ).toBeVisible();
});
test("desktop, map and search", async ({ page }) => {
  await expect(page.locator(".map-marker")).toHaveCount(11);
  await expect(page.locator(".maplibregl-canvas").first()).toBeVisible();
  await expect(page.locator(".map-canvas")).toHaveAttribute(
    "data-ready",
    "true",
    { timeout: 15000 },
  );
  await page.waitForTimeout(500);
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
  await dlg
    .locator(".maplibregl-canvas")
    .click({ position: { x: 340, y: 155 } });
  await expect(dlg.getByLabel("Platums", { exact: true })).not.toHaveValue("");
  await dlg
    .getByLabel("Pievienot: Iekārtu sērijas", { exact: true })
    .fill("Pielāgota sērija");
  await dlg.locator("input[type=file]").setInputFiles({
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
    'name: "Testa pagalms" → "Labots pagalms"',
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
  await writeFile("test-results/jmp-marketing.png", png);
  const pixelCounts = await page.evaluate(async (bytes) => {
    const image = await createImageBitmap(
      new Blob([new Uint8Array(bytes)], { type: "image/png" }),
    );
    const c = document.createElement("canvas");
    c.width = image.width;
    c.height = image.height;
    const g = c.getContext("2d")!;
    g.drawImage(image, 0, 0);
    const data = g.getImageData(0, 0, c.width, c.height).data;
    let dot = 0,
      land = 0;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i] === 23 && data[i + 1] === 78 && data[i + 2] === 60) dot++;
      if (data[i] === 219 && data[i + 1] === 231 && data[i + 2] === 212) land++;
    }
    return { dot, land };
  }, Array.from(png));
  expect(pixelCounts.dot).toBeGreaterThan(300);
  expect(pixelCounts.land).toBeGreaterThan(100000);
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
    await page.getByLabel("Parole", { exact: true }).fill(c);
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
  await page.getByRole("button", { name: "Mainīt paroli" }).click();
  const updated = "Testa-mainita-parole-2027!";
  await dlg.getByLabel("Pašreizējā parole").fill(code);
  await dlg.getByLabel("Jaunā parole (vismaz 12 rakstzīmes)").fill(updated);
  await dlg.getByLabel("Atkārto jauno paroli").fill(updated);
  await dlg.getByRole("button", { name: "Saglabāt paroli" }).click();
  await login("testa", code);
  await expect(page.getByRole("alert")).toBeVisible();
  await login("admin", process.env.JMP_TEST_PASSWORD!);
  await page.getByRole("button", { name: "Lietotāji", exact: true }).click();
  await page
    .locator("tr")
    .filter({ hasText: "Testa kolēģis" })
    .getByRole("button", { name: "Deaktivizēt" })
    .click();
  await dlg.getByRole("button", { name: "Apstiprināt" }).click();
  await expect(dlg).toHaveCount(0);
  await logout();
  await login("testa", updated);
  await expect(page.getByRole("alert")).toBeVisible();
});
test("mobile layout, navigation and form", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator(".map-main")).toBeVisible();
  await expect(page.locator(".map-canvas")).toHaveAttribute(
    "data-ready",
    "true",
    { timeout: 15000 },
  );
  await page.waitForTimeout(500);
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

test("API denies unauthorized state and files; shared sessions, roles, revision conflicts", async ({
  browser,
  page,
  playwright,
}) => {
  const origin = "http://127.0.0.1:4186",
    headers = { Origin: origin };
  const anon = await playwright.request.newContext({
    baseURL: origin,
    extraHTTPHeaders: headers,
  });
  expect((await anon.get("/api/state")).status()).toBe(401);
  const dir = process.env.JMP_TEST_DATA_DIR!.split("/").at(-1);
  const leak = await anon.get("/data/" + dir + "/registry.sqlite");
  expect(leak.status()).not.toBe(200);
  const adm = page.request;
  const create = await adm.post("/api/users", {
    headers,
    data: { login: "api-employee", name: "API Tester" },
  });
  expect(create.ok()).toBeTruthy();
  const employee = await create.json();
  const second = await browser.newContext({ baseURL: origin });
  const req = second.request;
  expect(
    (
      await req.post("/api/login", {
        headers,
        data: { login: "api-employee", password: employee.password },
      })
    ).ok(),
  ).toBeTruthy();
  const s = await (await req.get("/api/state")).json();
  expect(s.state.events).toEqual([]);
  expect(s.state.users).toHaveLength(1);
  expect(s.state.users[0]).not.toHaveProperty("password");
  expect(
    (
      await req.post("/api/users", {
        headers,
        data: { login: "forbidden", name: "Forbidden" },
      })
    ).status(),
  ).toBe(403);
  const p = {
    ...s.state.projects[0],
    id: "LR-API-test",
    name: "Koplietots tests",
    archived: null,
    photo: "",
  };
  const changed = { ...s.state, projects: [...s.state.projects, p] };
  expect(
    (await req.put("/api/registry", { headers, data: changed })).ok(),
  ).toBeTruthy();
  const a = await (await adm.get("/api/state")).json();
  expect(a.state.projects.some((x: any) => x.id === p.id)).toBeTruthy();
  expect(
    a.state.events.some(
      (x: any) => x.actor.includes("api-employee") && x.entity.includes(p.id),
    ),
  ).toBeTruthy();
  expect(
    (await req.put("/api/registry", { headers, data: changed })).status(),
  ).toBe(409);
  const clean = {
    ...a.state,
    projects: a.state.projects.filter((x: any) => x.id !== p.id),
  };
  expect(
    (await adm.put("/api/registry", { headers, data: clean })).status(),
  ).toBe(400);
  expect(
    (
      await adm.put("/api/registry", {
        headers: { Origin: "https://evil.invalid" },
        data: clean,
      })
    ).status(),
  ).toBe(403);
  const target = a.state.users.find((u: any) => u.login === "api-employee");
  expect(
    (
      await adm.post("/api/user-action", {
        headers,
        data: { id: target.id, action: "toggle" },
      })
    ).ok(),
  ).toBeTruthy();
  expect((await req.get("/api/state")).status()).toBe(401);
  await second.close();
  await anon.dispose();
});

test("Latvia WebGL map, address search, collapse, and geo validation", async ({
  page,
}) => {
  await expect(page.locator(".map-canvas")).toHaveAttribute(
    "data-renderer",
    "webgl",
  );
  const map = page.locator(".maplibregl-canvas");
  await expect(map).toBeVisible();
  await page.getByRole("button", { name: "Sakļaut sānu paneli" }).click();
  await expect(page.locator(".app")).toHaveClass(/nav-collapsed/);
  await page.getByRole("button", { name: "Izvērst sānu paneli" }).click();
  await expect(page.locator(".app")).not.toHaveClass(/nav-collapsed/);
  await page.getByLabel("Meklēt adresi Latvijā").fill("Brīvības iela 38 Rīga");
  await page.getByRole("button", { name: "Meklēt", exact: true }).click();
  await page
    .getByRole("button", { name: "Brīvības iela 38, Rīga, LV-1050" })
    .click();
  await expect(page.locator(".address-pin")).toHaveCount(1);
  await expect(page.locator(".map-zoom")).toContainText("17", {
    timeout: 10000,
  });
  await page.getByRole("button", { name: "Attālināt", exact: true }).click();
  await expect(page.locator(".map-zoom")).toContainText("16", {
    timeout: 10000,
  });
  await page.getByLabel("Meklēt adresi Latvijā").fill("Tallinn");
  await page.getByRole("button", { name: "Meklēt", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText(
    "Latvijā atbilstoša adrese nav atrasta",
  );
  const session = await (await page.request.get("/api/state")).json();
  const p = {
    ...session.state.projects[0],
    id: "LR-outside-test",
    lat: 59.44,
    lon: 24.75,
    archived: null,
    photo: "",
  };
  const response = await page.request.put("/api/registry", {
    headers: { Origin: "http://127.0.0.1:4186" },
    data: { ...session.state, projects: [...session.state.projects, p] },
  });
  expect(response.status()).toBe(400);
  expect(await response.text()).toContain("Latvijas teritorijā");
});
