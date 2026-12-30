import { insideLatvia, searchAddresses } from "./map.mjs";
import { DatabaseSync } from "node:sqlite";
import {
  randomBytes,
  randomUUID,
  scryptSync,
  timingSafeEqual,
  createHash,
} from "node:crypto";
import { mkdirSync, writeFileSync, chmodSync, existsSync } from "node:fs";
import { resolve, join, relative, isAbsolute, sep } from "node:path";
const now = () => new Date().toISOString(),
  hash = (t) => createHash("sha256").update(t).digest("hex");
const err = (code, message) => {
  throw Object.assign(new Error(message), { code });
};
const ensure = (ok, message = "Nederīgi dati.", code = 400) => {
  if (!ok) err(code, message);
};
const password = (p) =>
  typeof p === "string" && p.length >= 12 && p.length <= 256;
const saltHash = (p) => {
  const salt = randomBytes(16).toString("hex");
  return salt + ":" + scryptSync(p, salt, 64).toString("hex");
};
const verify = (p, h) => {
  if (typeof p !== "string" || p.length > 256 || !h) return false;
  const [salt, want] = h.split(":");
  return timingSafeEqual(scryptSync(p, salt, 64), Buffer.from(want, "hex"));
};
const token = () => randomBytes(32).toString("base64url"),
  generated = () => randomBytes(18).toString("base64url");
const pub = (u) => ({
  id: u.id,
  name: u.name,
  login: u.login,
  role: u.role,
  active: !!u.active,
});
const validLogin = (x) =>
  typeof x === "string" && /^[a-z0-9._-]{2,40}$/.test(x);
const str = (v, max = 250) =>
  typeof v === "string" && v.length <= max && !/[\x00-\x1f]/.test(v);
const date = (x) =>
  x === "" ||
  (typeof x === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(x) &&
    Number.isFinite(Date.parse(x)) &&
    new Date(x).toISOString().slice(0, 10) === x);
const list = (v) =>
  Array.isArray(v) &&
  v.length <= 200 &&
  v.every((x) => str(x, 60) && x.trim() === x && x) &&
  new Set(v.map((x) => x.toLocaleLowerCase("lv"))).size === v.length;
const clean = (p) => p && { ...p, photo: p.photo ? "Foto pievienots" : "" };
const auditText = (a, b) => {
  if (!a || !b) return JSON.stringify({ pirms: clean(a), pēc: clean(b) });
  return Object.keys(b)
    .filter((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k]))
    .map((k) =>
      k === "photo"
        ? "Foto: mainīts"
        : k + ": " + JSON.stringify(a[k]) + " → " + JSON.stringify(b[k]),
    )
    .join("; ");
};
function sanitizeProject(p, cats, series) {
  ensure(
    p &&
      str(p.id, 60) &&
      /^LR-[A-Za-z0-9-]+$/.test(p.id) &&
      str(p.name, 120) &&
      p.name.trim(),
    "Nepieciešams derīgs nosaukums un ID.",
  );
  for (const k of ["address", "client"]) ensure(str(p[k]));
  ensure(
    ["", "Rīgas", "Vidzemes", "Kurzemes", "Zemgales", "Latgales"].includes(
      p.region,
    ),
  );
  ensure(
    (p.lat === null && p.lon === null) ||
      (Number.isFinite(p.lat) &&
        Number.isFinite(p.lon) &&
        Math.abs(p.lat) <= 90 &&
        Math.abs(p.lon) <= 180),
    "Nederīgas koordinātas.",
  );
  ensure(
    p.year === null ||
      (Number.isInteger(p.year) && p.year >= 1900 && p.year <= 2100),
  );
  ensure(
    p.amount === null ||
      (Number.isFinite(p.amount) &&
        p.amount >= 0 &&
        p.amount <= 1e12 &&
        Math.abs(p.amount * 100 - Math.round(p.amount * 100)) < 0.001),
  );
  ensure(date(p.eq) && date(p.works), "Nederīgs garantijas datums.");
  ensure(
    list(p.cats) &&
      p.cats.every((c) => cats.includes(c)) &&
      list(p.series) &&
      p.series.every((c) => series.includes(c)),
  );
  ensure(
    p.archived === null ||
      (typeof p.archived === "string" &&
        Number.isFinite(Date.parse(p.archived))),
  );
  ensure(typeof p.photo === "string" && p.photo.length <= 1500000);
  if (p.photo) {
    ensure(
      /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(p.photo),
      "Foto formāts nav derīgs.",
    );
    const bytes = Buffer.from(p.photo.split(",")[1], "base64");
    ensure(
      bytes[0] === 255 &&
        bytes[1] === 216 &&
        bytes.at(-2) === 255 &&
        bytes.at(-1) === 217,
      "Foto nav derīgs JPEG.",
    );
  }
  return Object.fromEntries(
    [
      "id",
      "name",
      "address",
      "region",
      "lat",
      "lon",
      "year",
      "client",
      "amount",
      "eq",
      "works",
      "cats",
      "series",
      "photo",
      "archived",
    ].map((k) => [k, p[k]]),
  );
}
export function createApi(seed) {
  const dir = resolve(process.env.JMP_DATA_DIR || "data");
  const inside = (parent) => {
    const rel = relative(resolve(parent), dir);
    return rel === "" || (!isAbsolute(rel) && rel !== ".." && !rel.startsWith(".." + sep));
  };
  ensure(
    !inside("public") && !inside("dist"),
    "Datu direktorijs nedrīkst būt public vai dist.",
  );
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  chmodSync(dir, 0o700);
  const db = new DatabaseSync(join(dir, "registry.sqlite"));
  chmodSync(join(dir, "registry.sqlite"), 0o600);
  db.exec(`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;
 CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY, login TEXT UNIQUE NOT NULL, name TEXT NOT NULL, role TEXT CHECK(role IN ('admin','employee')), active INTEGER NOT NULL, password TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, user TEXT REFERENCES users(id), expires INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS registry(id INTEGER PRIMARY KEY CHECK(id=1), revision INTEGER NOT NULL, payload TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS audit(id TEXT PRIMARY KEY, actor TEXT NOT NULL, time TEXT NOT NULL, action TEXT NOT NULL, entity TEXT NOT NULL, changes TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS meta(key TEXT PRIMARY KEY,value TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS login_attempts(key TEXT PRIMARY KEY, count INTEGER NOT NULL, until INTEGER NOT NULL);`);
  // Non-destructive schema migration: old event actors remain unchanged, ID unknown.
  if (
    !db
      .prepare("PRAGMA table_info(audit)")
      .all()
      .some((col) => col.name === "actor_id")
  )
    db.exec("ALTER TABLE audit ADD COLUMN actor_id TEXT");
  const dummyHash = saltHash(generated());
  const get = (sql) => db.prepare(sql).get(),
    row = () => get("SELECT revision,payload FROM registry WHERE id=1");
  const tx = (fn) => {
    db.exec("BEGIN IMMEDIATE");
    try {
      const r = fn();
      db.exec("COMMIT");
      return r;
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  };
  const audit = (u, action, entity, changes) =>
    db
      .prepare(
        "INSERT INTO audit(id,actor,time,action,entity,changes,actor_id) VALUES(?,?,?,?,?,?,?)",
      )
      .run(
        randomUUID(),
        u ? u.name + " (" + u.login + ")" : "Nezināms konts",
        now(),
        action,
        entity,
        changes,
        u?.id ?? null,
      );
  if (!get("SELECT id FROM users LIMIT 1")) {
    const pass = process.env.JMP_ADMIN_PASSWORD || generated();
    ensure(password(pass), "JMP_ADMIN_PASSWORD: vismaz 12 rakstzīmes.");
    ensure(
      process.env.JMP_ADMIN_PASSWORD ||
        !existsSync(join(dir, "initial-admin.txt")),
      "Atrasts esošs sākuma paroles fails, bet nav lietotāju. Pārbaudi datu mapi pirms inicializācijas.",
    );
    const demo = process.env.JMP_DEMO === "1";
    const first = {
      id: randomUUID(),
      login: "admin",
      name: "Administrators",
      role: "admin",
      active: 1,
    };
    if (!process.env.JMP_ADMIN_PASSWORD) {
      writeFileSync(
        join(dir, "initial-admin.txt"),
        "Lietotājvārds: admin\nParole: " +
          pass +
          "\nPēc pirmās ieiešanas nomaini paroli un izdzēs šo failu.\n",
        { mode: 0o600, flag: "wx" },
      );
      console.log(
        "Pirmais administrators: piekļuves dati failā " +
          join(dir, "initial-admin.txt"),
      );
    }
    tx(() => {
      db.prepare("INSERT INTO users VALUES(?,?,?,?,?,?)").run(
        first.id,
        first.login,
        first.name,
        first.role,
        1,
        saltHash(pass),
      );
      const data = seed();
      db.prepare("INSERT INTO registry VALUES(1,1,?)").run(
        JSON.stringify({
          cats: data.cats,
          series: demo ? data.series : ["Individuāls projekts"],
          projects: demo ? data.projects.map((p) => ({ ...p, photo: "" })) : [],
        }),
      );
      db.prepare("INSERT INTO meta VALUES(?,?)").run("demo", demo ? "1" : "0");
      audit(
        first,
        "Reģistrs inicializēts",
        "Reģistrs",
        demo ? "Sintētiski testa dati" : "Tukšs reģistrs",
      );
    });
  }
  const session = (req) => {
    const t = /\b(?:jmp_session)=([A-Za-z0-9_-]+)(?:;|$)/.exec(
      req.headers.cookie || "",
    )?.[1];
    return t
      ? db
          .prepare(
            "SELECT users.* FROM sessions JOIN users ON sessions.user=users.id WHERE token=? AND expires>? AND active=1",
          )
          .get(hash(t), Date.now())
      : null;
  };
  const state = (u) => {
    const r = row(),
      payload = JSON.parse(r.payload);
    return {
      version: 1,
      revision: r.revision,
      demo: get("SELECT value FROM meta WHERE key='demo'")?.value === "1",
      ...payload,
      users:
        u.role === "admin"
          ? db.prepare("SELECT * FROM users ORDER BY name").all().map(pub)
          : [pub(u)],
      events:
        u.role === "admin"
          ? db.prepare("SELECT * FROM audit ORDER BY rowid DESC").all()
          : [],
    };
  };
  const body = async (req) => {
    const chunks = [];
    let n = 0;
    for await (const chunk of req) {
      n += chunk.length;
      if (n > 64 * 1024 * 1024) err(413, "Pieprasījums pārāk liels.");
      chunks.push(chunk);
    }
    try {
      return JSON.parse(Buffer.concat(chunks).toString());
    } catch {
      err(400, "Nepareizs JSON.");
    }
  };
  const send = (res, code, obj) => {
    res.statusCode = code;
    res.setHeader("content-type", "application/json; charset=utf-8");
    res.setHeader("cache-control", "no-store");
    res.setHeader("x-content-type-options", "nosniff");
    res.end(JSON.stringify(obj));
  };
  const cookie = (res, t, age) =>
    res.setHeader(
      "Set-Cookie",
      "jmp_session=" +
        t +
        "; HttpOnly; SameSite=Strict; Path=/; Max-Age=" +
        age +
        (process.env.JMP_SECURE_COOKIE === "1" ? "; Secure" : ""),
    );
  const revoke = (id) =>
    db.prepare("DELETE FROM sessions WHERE user=?").run(id);
  const normLogin = (value) =>
    String(value ?? "")
      .trim()
      .toLowerCase();
  const rename = (target, newLogin, actor) => {
    ensure(
      validLogin(newLogin),
      "Lietotājvārds: 2–40 latīņu burti, cipari, . _ -.",
    );
    ensure(
      newLogin !== target.login,
      "Jaunais lietotājvārds sakrīt ar pašreizējo.",
    );
    ensure(
      !db
        .prepare("SELECT id FROM users WHERE login=? AND id<>?")
        .get(newLogin, target.id),
      "Lietotājvārds jau pastāv.",
      409,
    );
    db.prepare("UPDATE users SET login=? WHERE id=?").run(newLogin, target.id);
    revoke(target.id);
    audit(
      actor,
      "Lietotājvārds mainīts",
      target.id,
      JSON.stringify({
        pirms: { login: target.login },
        pēc: { login: newLogin },
      }),
    );
  };
  const requireCurrent = (u, current) => {
    const key = "reauth:" + u.id,
      at = Date.now();
    const a = db.prepare("SELECT * FROM login_attempts WHERE key=?").get(key);
    ensure(
      !a || a.until < at || a.count < 10,
      "Pārāk daudz mēģinājumu. Pamēģini pēc 15 minūtēm.",
      429,
    );
    if (!verify(current, u.password)) {
      if (!a || a.until < at || a.count < 3)
        audit(
          u,
          "Neizdevās atkārtota autentifikācija",
          u.id,
          "Nepareiza pašreizējā parole",
        );
      db.prepare(
        "INSERT INTO login_attempts VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET count=CASE WHEN until<? THEN 1 ELSE count+1 END,until=CASE WHEN until<? THEN excluded.until ELSE until END",
      ).run(key, at + 900000, at, at);
      err(403, "Nepareiza pašreizējā parole.");
    }
    db.prepare("DELETE FROM login_attempts WHERE key=?").run(key);
  };
  const csvCell = (value) => {
    let v = String(value ?? "");
    // Prevent formula evaluation by spreadsheet software, including after leading whitespace.
    if (/^[\s\uFEFF]*[=+@-]|^[\t\r\n]/.test(v)) v = "'" + v;
    return '"' + v.replace(/"/g, '""') + '"';
  };
  return async (req, res, next) => {
    const path = new URL(req.url, "http://localhost").pathname;
    if (!path.startsWith("/api/")) return next();
    try {
      const method = req.method;
      if (method !== "GET") {
        ensure(
          req.headers.origin &&
            new URL(req.headers.origin).host === req.headers.host &&
            ["http:", "https:"].includes(new URL(req.headers.origin).protocol),
          "Neatļauts pieprasījuma avots.",
          403,
        );
        ensure(
          req.headers["content-type"]?.startsWith("application/json"),
          "Nepieciešams JSON.",
          415,
        );
      }
      if (path === "/api/login" && method === "POST") {
        const b = await body(req),
          login = String(b.login || "")
            .trim()
            .toLowerCase(),
          key = req.socket.remoteAddress || "unknown";
        const a = db
          .prepare("SELECT * FROM login_attempts WHERE key=?")
          .get(key);
        ensure(
          !a || a.until < Date.now() || a.count < 20,
          "Pārāk daudz mēģinājumu. Pamēģini pēc 15 minūtēm.",
          429,
        );
        const u = db
          .prepare("SELECT * FROM users WHERE login=? AND active=1")
          .get(login);
        if (!verify(b.password, u?.password || dummyHash) || !u) {
          if (!a || a.until < Date.now() || a.count < 3)
            audit(
              u || null,
              "Neizdevās pieteikšanās",
              u?.id || "Autentifikācija",
              "Noraidīti piekļuves dati",
            );
          db.prepare(
            "INSERT INTO login_attempts VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET count=CASE WHEN until<? THEN 1 ELSE count+1 END,until=CASE WHEN until<? THEN excluded.until ELSE until END",
          ).run(key, Date.now() + 900000, Date.now(), Date.now());
          err(401, "Nepareizs lietotājvārds vai parole.");
        }
        db.prepare("DELETE FROM login_attempts WHERE key=?").run(key);
        db.prepare("DELETE FROM sessions WHERE expires<?").run(Date.now());
        const t = token();
        db.prepare("INSERT INTO sessions VALUES(?,?,?)").run(
          hash(t),
          u.id,
          Date.now() + 43200000,
        );
        audit(u, "Pieteikšanās", u.id, "Sesija izveidota");
        cookie(res, t, 43200);
        return send(res, 200, { me: pub(u), state: state(u) });
      }
      const u = session(req);
      ensure(u, "Nepieciešama autorizācija.", 401);
      if (path === "/api/addresses" && method === "GET") {
        return send(res, 200, {
          results: await searchAddresses(
            new URL(req.url, "http://localhost").searchParams.get("q"),
          ),
        });
      }
      if (path === "/api/audit.csv" && method === "GET") {
        ensure(u.role === "admin", "Tikai administratoram.", 403);
        const params = new URL(req.url, "http://localhost").searchParams;
        const actor = params.get("actor") || "",
          actorId = params.get("actorId") || "",
          query = (params.get("q") || "").toLowerCase();
        const rows = db
          .prepare(
            "SELECT time,actor,actor_id,action,entity,changes FROM audit ORDER BY rowid DESC",
          )
          .all()
          .filter(
            (e) =>
              (!actor || e.actor === actor) &&
              (!actorId || e.actor_id === actorId) &&
              [e.action, e.entity, e.changes, e.actor]
                .join(" ")
                .toLowerCase()
                .includes(query),
          );
        const csv = [
          [
            "Laiks (UTC)",
            "Lietotājs",
            "Lietotāja ID",
            "Darbība",
            "Objekts",
            "Izmaiņas",
          ],
          ...rows.map((e) => [
            e.time,
            e.actor,
            e.actor_id,
            e.action,
            e.entity,
            e.changes,
          ]),
        ]
          .map((r) => r.map(csvCell).join(";"))
          .join("\r\n");
        res.statusCode = 200;
        res.setHeader("Content-Type", "text/csv; charset=utf-8");
        res.setHeader(
          "Content-Disposition",
          'attachment; filename="JMP-audits.csv"',
        );
        res.setHeader("Cache-Control", "no-store");
        res.setHeader("X-Content-Type-Options", "nosniff");
        return res.end("\uFEFF" + csv);
      }
      if (path === "/api/state" && method === "GET")
        return send(res, 200, { me: pub(u), state: state(u) });
      if (path === "/api/logout" && method === "POST") {
        const t = /\bjmp_session=([A-Za-z0-9_-]+)/.exec(
          req.headers.cookie || "",
        )?.[1];
        if (t) db.prepare("DELETE FROM sessions WHERE token=?").run(hash(t));
        audit(u, "Izrakstīšanās", u.id, "Sesija pārtraukta");
        cookie(res, "", 0);
        return send(res, 200, { ok: true });
      }
      if (path === "/api/registry" && method === "PUT") {
        const b = await body(req);
        ensure(session(req), "Sesija beigusies.", 401);
        tx(() => {
          const r = row();
          ensure(
            b.revision === r.revision,
            "Dati mainīti citā sesijā. Pārlādē un mēģini vēlreiz.",
            409,
          );
          const old = JSON.parse(r.payload);
          ensure(
            list(b.cats) &&
              list(b.series) &&
              Array.isArray(b.projects) &&
              b.projects.length <= 10000,
          );
          const projects = b.projects.map((p) =>
            sanitizeProject(p, b.cats, b.series),
          );
          ensure(
            new Set(projects.map((p) => p.id)).size === projects.length,
            "ID atkārtojas.",
          );
          const before = new Map(old.projects.map((p) => [p.id, p])),
            after = new Map(projects.map((p) => [p.id, p]));
          for (const p of projects) {
            const previous = before.get(p.id);
            if (
              p.lat !== null &&
              p.lon !== null &&
              (!previous || previous.lat !== p.lat || previous.lon !== p.lon)
            )
              ensure(
                insideLatvia(p.lon, p.lat),
                "Kartes punkts drīkst atrasties tikai Latvijas teritorijā.",
              );
          }
          for (const p of old.projects) {
            const n = after.get(p.id);
            if (!n) {
              ensure(p.archived, "Dzēst drīkst tikai arhivētu projektu.");
              audit(
                u,
                "Projekts dzēsts",
                p.id + " " + p.name,
                auditText(p, null),
              );
              continue;
            }
            if (JSON.stringify(p) !== JSON.stringify(n)) {
              if (p.archived || n.archived) {
                ensure(
                  JSON.stringify({
                    ...p,
                    archived: null,
                    cats: [],
                    series: [],
                  }) ===
                    JSON.stringify({
                      ...n,
                      archived: null,
                      cats: [],
                      series: [],
                    }) &&
                    (p.archived === n.archived || !p.archived !== !n.archived),
                  "Arhīva ierakstu nedrīkst labot.",
                );
                if (!p.archived && n.archived) n.archived = now();
              }
              audit(
                u,
                !p.archived && n.archived
                  ? "Projekts arhivēts"
                  : p.archived && !n.archived
                    ? "Projekts atjaunots"
                    : "Projekts labots",
                p.id + " " + n.name,
                auditText(p, n),
              );
            }
          }
          for (const p of projects)
            if (!before.has(p.id)) {
              ensure(!p.archived, "Jauns projekts nevar būt arhivēts.");
              audit(
                u,
                "Projekts izveidots",
                p.id + " " + p.name,
                auditText(null, p),
              );
            }
          for (const k of ["cats", "series"])
            if (JSON.stringify(old[k]) !== JSON.stringify(b[k]))
              audit(
                u,
                "Klasifikators mainīts",
                k === "cats" ? "Kategorijas" : "Sērijas",
                JSON.stringify({ pirms: old[k], pēc: b[k] }),
              );
          db.prepare(
            "UPDATE registry SET revision=revision+1,payload=? WHERE id=1",
          ).run(JSON.stringify({ projects, cats: b.cats, series: b.series }));
        });
        return send(res, 200, { me: pub(u), state: state(u) });
      }
      if (path === "/api/users" && method === "POST") {
        ensure(u.role === "admin", "Tikai administratoram.", 403);
        const b = await body(req);
        ensure(session(req)?.role === "admin", "Sesija beigusies.", 401);
        const login = String(b.login || "")
          .trim()
          .toLowerCase();
        ensure(
          validLogin(login) && str(b.name, 70) && b.name.trim(),
          "Nederīgi konta dati.",
        );
        ensure(
          !db.prepare("SELECT id FROM users WHERE login=?").get(login),
          "Lietotājvārds jau pastāv.",
          409,
        );
        const p = generated(),
          id = randomUUID();
        tx(() => {
          db.prepare("INSERT INTO users VALUES(?,?,?,?,?,?)").run(
            id,
            login,
            b.name.trim(),
            "employee",
            1,
            saltHash(p),
          );
          audit(
            u,
            "Konts izveidots",
            login,
            JSON.stringify({
              pēc: { login, name: b.name, role: "employee", active: true },
            }),
          );
        });
        return send(res, 200, { password: p, state: state(u), me: pub(u) });
      }
      if (path === "/api/account" && method === "POST") {
        const b = await body(req);
        const fresh = session(req);
        ensure(fresh, "Sesija beigusies.", 401);
        requireCurrent(fresh, b.current);
        if (b.login !== undefined) {
          ensure(
            b.password === undefined,
            "Maini paroli un lietotājvārdu atsevišķi.",
          );
          tx(() => rename(fresh, normLogin(b.login), fresh));
        } else {
          ensure(
            password(b.password),
            "Jaunajai parolei jābūt 12–256 rakstzīmes garai.",
          );
          ensure(
            !verify(b.password, fresh.password),
            "Jaunā parole nedrīkst sakrist ar pašreizējo.",
          );
          tx(() => {
            db.prepare("UPDATE users SET password=? WHERE id=?").run(
              saltHash(b.password),
              fresh.id,
            );
            revoke(fresh.id);
            audit(
              fresh,
              "Parole mainīta",
              fresh.id,
              "Nomainīta sava parole; sesijas atsauktas",
            );
          });
        }
        cookie(res, "", 0);
        return send(res, 200, { ok: true });
      }
      if (path === "/api/user-action" && method === "POST") {
        ensure(u.role === "admin", "Tikai administratoram.", 403);
        const b = await body(req);
        const fresh = session(req);
        ensure(fresh?.role === "admin", "Sesija beigusies.", 401);
        if (b.action === "reset" || b.action === "rename")
          requireCurrent(fresh, b.current);
        const t = db.prepare("SELECT * FROM users WHERE id=?").get(b.id);
        ensure(
          t && t.id !== u.id && t.role === "employee",
          "Nederīga konta izvēle.",
        );
        let p = null;
        tx(() => {
          if (b.action === "rename") {
            rename(t, normLogin(b.login), fresh);
          } else if (b.action === "reset") {
            p = generated();
            db.prepare("UPDATE users SET password=? WHERE id=?").run(
              saltHash(p),
              t.id,
            );
            revoke(t.id);
            audit(
              fresh,
              "Parole atiestatīta",
              t.login,
              "Iepriekšējās sesijas atsauktas",
            );
          } else if (b.action === "toggle") {
            db.prepare("UPDATE users SET active=? WHERE id=?").run(
              t.active ? 0 : 1,
              t.id,
            );
            revoke(t.id);
            audit(
              fresh,
              t.active ? "Konts deaktivizēts" : "Konts aktivizēts",
              t.login,
              JSON.stringify({
                pirms: pub(t),
                pēc: { ...pub(t), active: !t.active },
              }),
            );
          } else err(400, "Nezināma darbība.");
        });
        return send(res, 200, {
          password: p,
          state: state(fresh),
          me: pub(fresh),
        });
      }
      err(404, "API ceļš nav atrasts.");
    } catch (e) {
      if (!e.code || typeof e.code !== "number") {
        console.error("API error:", e.message);
        send(res, 500, { error: "Servera kļūda." });
      } else send(res, e.code, { error: e.message });
    }
  };
}
