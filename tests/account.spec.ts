import { test, expect } from "@playwright/test";

test("account reauthentication, rename/reset, revocation and filtered CSV audit", async ({
  playwright,
}) => {
  const origin = "http://127.0.0.1:4186";
  const make = () =>
    playwright.request.newContext({
      baseURL: origin,
      extraHTTPHeaders: { Origin: origin },
    });
  const admin = await make(),
    emp = await make(),
    other = await make();
  const post = (ctx: typeof admin, path: string, data: unknown) =>
    ctx.post("/api/" + path, { data });
  const login = (ctx: typeof admin, login: string, password: string) =>
    post(ctx, "login", { login, password });
  const pass = process.env.JMP_TEST_PASSWORD!;
  try {
    expect((await other.get("/api/audit.csv")).status()).toBe(401);
    expect((await login(admin, "admin", pass)).status()).toBe(200);
    const created = await post(admin, "users", {
      name: "=1+1",
      login: "security-employee",
    });
    expect(created.status()).toBe(200);
    const data = await created.json(),
      generated: string = data.password;
    const user = data.state.users.find(
      (u: any) => u.login === "security-employee",
    );
    expect((await login(emp, user.login, generated)).status()).toBe(200);
    expect((await emp.get("/api/audit.csv")).status()).toBe(403);
    expect(
      (
        await post(emp, "user-action", {
          id: user.id,
          action: "rename",
          login: "no",
          current: generated,
        })
      ).status(),
    ).toBe(403);
    expect(
      (
        await post(emp, "account", {
          login: "security-renamed",
          current: "incorrect",
        })
      ).status(),
    ).toBe(403);
    expect(
      (
        await post(emp, "account", { login: "admin", current: generated })
      ).status(),
    ).toBe(409);
    expect(
      (
        await post(emp, "account", { password: generated, current: generated })
      ).status(),
    ).toBe(400);
    expect(
      (
        await post(emp, "account", {
          login: "security-renamed",
          current: generated,
        })
      ).status(),
    ).toBe(200);
    expect((await emp.get("/api/state")).status()).toBe(401);
    expect((await login(emp, "security-employee", generated)).status()).toBe(
      401,
    );
    expect((await login(emp, "security-renamed", generated)).status()).toBe(
      200,
    );
    expect(
      (
        await post(admin, "user-action", {
          id: user.id,
          action: "rename",
          login: "security-final",
        })
      ).status(),
    ).toBe(403);
    expect(
      (
        await post(admin, "user-action", {
          id: user.id,
          action: "rename",
          login: "security-final",
          current: pass,
        })
      ).status(),
    ).toBe(200);
    expect((await emp.get("/api/state")).status()).toBe(401);
    expect((await login(emp, "security-final", generated)).status()).toBe(200);
    expect(
      (
        await post(admin, "user-action", { id: user.id, action: "reset" })
      ).status(),
    ).toBe(403);
    const reset = await post(admin, "user-action", {
      id: user.id,
      action: "reset",
      current: pass,
    });
    expect(reset.status()).toBe(200);
    const replacement = (await reset.json()).password;
    expect((await emp.get("/api/state")).status()).toBe(401);
    expect((await login(emp, "security-final", generated)).status()).toBe(401);
    expect((await login(emp, "security-final", replacement)).status()).toBe(
      200,
    );
    const actor = "=1+1 (security-final)";
    const exportResponse = await admin.get(
      "/api/audit.csv?" + new URLSearchParams({ actor, q: "Pieteikšanās" }),
    );
    expect(exportResponse.status()).toBe(200);
    const csv = await exportResponse.text();
    expect(csv).toContain("'=1+1 (security-final)");
    expect(csv).not.toContain("Konts izveidots");
    expect(csv).not.toContain(generated);
    expect(csv).not.toContain(replacement);
    const state = await (await admin.get("/api/state")).json();
    expect(
      state.state.events.some(
        (e: any) =>
          e.action === "Lietotājvārds mainīts" &&
          e.changes.includes("security-employee") &&
          e.changes.includes("security-renamed"),
      ),
    ).toBeTruthy();
    expect(
      state.state.events.some(
        (e: any) =>
          e.action === "Lietotājvārds mainīts" &&
          e.actor.includes("(admin)") &&
          e.changes.includes("security-final"),
      ),
    ).toBeTruthy();
    expect(JSON.stringify(state).includes(replacement)).toBeFalsy();
    expect(
      state.state.events.some(
        (e: any) =>
          e.actor_id === user.id &&
          e.action === "Neizdevās atkārtota autentifikācija",
      ),
    ).toBeTruthy();
    expect(
      state.state.events.some(
        (e: any) =>
          e.actor_id === user.id && e.action === "Neizdevās pieteikšanās",
      ),
    ).toBeTruthy();
    const idCsv = await (
      await admin.get("/api/audit.csv?actorId=" + encodeURIComponent(user.id))
    ).text();
    expect(idCsv).toContain(user.id);
    expect(idCsv).toContain("security-employee");
    expect(idCsv).toContain("security-final");
  } finally {
    await Promise.all([admin.dispose(), emp.dispose(), other.dispose()]);
  }
});

test("administrator can change own password from users table with confirmation", async ({
  page, playwright,
}) => {
  const origin = "http://127.0.0.1:4186";
  const pass = process.env.JMP_TEST_PASSWORD!;
  const replacement = pass + "-new";
  const other = await playwright.request.newContext({
    baseURL: origin, extraHTTPHeaders: { Origin: origin },
  });
  const recovery = await playwright.request.newContext({
    baseURL: origin, extraHTTPHeaders: { Origin: origin },
  });
  const login = async (password: string) => {
    await page.getByLabel("Lietotājvārds").fill("admin");
    await page.getByLabel("Parole", { exact: true }).fill(password);
    await page.getByRole("button", { name: "Ienākt" }).click();
  };
  let changed = false;
  try {
    expect((await other.post("/api/login", { data: { login: "admin", password: pass } })).status()).toBe(200);
    await page.goto("/");
    await login(pass);
    await page.getByRole("button", { name: "Lietotāji", exact: true }).click();
    await page.getByRole("button", { name: "Mainīt savu paroli" }).click();
    const modal = page.getByRole("dialog");
    await modal.getByLabel("Pašreizējā parole").fill(pass);
    await modal.getByLabel("Jaunā parole (vismaz 12 rakstzīmes)").fill(replacement);
    await modal.getByLabel("Atkārto jauno paroli").fill(replacement + "-typo");
    await modal.getByRole("button", { name: "Saglabāt paroli" }).click();
    await expect(modal.getByRole("alert")).toHaveText("Jaunās paroles nesakrīt.");
    expect((await other.get("/api/state")).status()).toBe(200);
    await modal.getByLabel("Pašreizējā parole").fill("nepareiza");
    await modal.getByLabel("Atkārto jauno paroli").fill(replacement);
    await modal.getByRole("button", { name: "Saglabāt paroli" }).click();
    await expect(modal.getByRole("alert")).toBeVisible();
    await modal.getByLabel("Pašreizējā parole").fill(pass);
    await modal.getByLabel("Jaunā parole (vismaz 12 rakstzīmes)").fill(replacement);
    await modal.getByLabel("Atkārto jauno paroli").fill(replacement);
    const response = page.waitForResponse(r => r.url().endsWith("/api/account") && r.request().method() === "POST");
    await modal.getByRole("button", { name: "Saglabāt paroli" }).click();
    expect((await response).status()).toBe(200);
    changed = true;
    await expect(page.getByRole("heading", { name: "Darbinieku ieeja" })).toBeVisible();
    expect((await other.get("/api/state")).status()).toBe(401);
    await login(pass);
    await expect(page.getByRole("alert")).toBeVisible();
    await login(replacement);
    await page.getByRole("button", { name: "Mans konts", exact: true }).click();
    await expect(page.getByRole("button", { name: "Mainīt paroli", exact: true })).toBeVisible();
    const csv = await page.request.get("/api/audit.csv");
    expect(await csv.text()).toContain("Parole mainīta");
    expect(await csv.text()).not.toContain(replacement);
  } finally {
    if (changed) {
      expect((await recovery.post("/api/login", { data: { login: "admin", password: replacement } })).status()).toBe(200);
      expect((await recovery.post("/api/account", { data: { current: replacement, password: pass } })).status()).toBe(200);
    }
    await Promise.all([other.dispose(), recovery.dispose()]);
  }
});
