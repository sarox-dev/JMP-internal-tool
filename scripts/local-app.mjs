// Local single-computer launcher and non-destructive git updater (Node 24/26).
// Uses only Node's standard library, so it works before npm ci.
import { spawn, spawnSync } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { readFileSync, writeFileSync, mkdirSync, existsSync, lstatSync,
  readdirSync, copyFileSync, chmodSync, unlinkSync, realpathSync } from "node:fs";
import { resolve, dirname, join, relative, isAbsolute, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { createConnection } from "node:net";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
process.chdir(root);
const mode = process.argv[2];
const work = join(root, ".jmp-local");
const lock = join(work, "app.lock");
const fingerprint = join(work, "dependencies.sha256");
const port = 4173;
const url = `http://127.0.0.1:${port}/`;
const data = resolve(process.env.JMP_DATA_DIR || "data");
const index = resolve(process.env.JMP_ADDRESS_INDEX || join(data, "addresses.sqlite"));
const win = process.platform === "win32";
let ownsLock = false;
let child;
let stopping = false;
let backupDir = "";
const fail = (message) => { throw Error(message); };
const below = (dir, path) => {
  const r = relative(dir, path);
  return r === "" || (!isAbsolute(r) && r !== ".." && !r.startsWith(".." + sep));
};
const env = { ...process.env, JMP_DATA_DIR: data };
delete env.JMP_DEMO; // Standard launcher never initializes synthetic data.
delete env.JMP_ADMIN_PASSWORD; // First real launch uses the existing random-password flow.
delete env.JMP_SECURE_COOKIE; // Local loopback HTTP only; external HTTPS deployments use their own configuration.
const noDataIn = ["public", "dist", "node_modules", ".git", ".jmp-local", "scripts", "src", "server", "shared", "tests"];
function validatePaths() {
  if (data === root || below(data, root) || noDataIn.some(x => below(join(root, x), data) || below(join(root, x), index)))
    fail("Datu mape/indekss nedrīkst atrasties lietotnes koda, būvējuma vai rezerves kopiju mapē. Pārbaudi JMP_DATA_DIR.");
}
function release() {
  if (ownsLock) {
    try { if (readFileSync(lock, "utf8") === String(process.pid)) unlinkSync(lock); } catch {}
    ownsLock = false;
  }
}
function acquire() {
  mkdirSync(work, { recursive: true, mode: 0o700 });
  try {
    writeFileSync(lock, String(process.pid), { flag: "wx", mode: 0o600 });
  } catch (e) {
    if (e.code !== "EEXIST") throw e;
    const owner = Number(readFileSync(lock, "utf8"));
    if (!Number.isSafeInteger(owner) || owner < 1)
      fail("Atrasta nederīga .jmp-local/app.lock datne. Aizver JMP un sazinies ar uzturētāju.");
    try {
      process.kill(owner, 0);
      fail("JMP jau darbojas vai tiek atjaunināts. Vispirms aizver iepriekšējo JMP termināli.");
    } catch (error) {
      if (error.code !== "ESRCH") throw error;
      // Previous process is gone; only remove its stale lock, then acquire exclusively.
      if (readFileSync(lock, "utf8") !== String(owner)) fail("JMP bloķētājs ir mainījies. Mēģini vēlreiz.");
      unlinkSync(lock);
      writeFileSync(lock, String(process.pid), { flag: "wx", mode: 0o600 });
    }
  }
  ownsLock = true;
}
process.once("exit", release);
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => {
  stopping = true;
  if (child) child.kill();
  else process.exit(1);
});

function command(exe, args, { quiet = false, allowed = [0] } = {}) {
  const out = spawnSync(exe, args, {
    cwd: root, env, encoding: "utf8",
    stdio: quiet ? ["ignore", "pipe", "pipe"] : "inherit",
    windowsHide: true,
  });
  if (out.error) fail(`${exe} nav pieejams: ${out.error.message}`);
  if (!allowed.includes(out.status)) fail(`${exe} ${args.join(" ")} neizdevās${quiet && out.stderr ? ": " + out.stderr.trim() : "."}`);
  return out.stdout || "";
}
function git(...args) { return command("git", args, { quiet: true }).trim(); }
function npm(args) {
  // Fixed npm subcommands only; no shell interpolation of file paths or user input.
  if (win) command(process.env.ComSpec || "cmd.exe", ["/d", "/s", "/c", "npm.cmd " + args.join(" ")]);
  else command("npm", args);
}
function connectTo(p, host) {
  return new Promise((ok) => {
    const s = createConnection({ host, port: p });
    const done = (result) => { s.destroy(); ok(result); };
    s.once("connect", () => done(true));
    s.once("error", () => done(false));
    s.setTimeout(500, () => done(false));
  });
}
async function closed() {
  // The supported preview port and common manually launched dev/preview ports.
  for (const p of [port, 5173]) {
    if (await connectTo(p, "127.0.0.1") || await connectTo(p, "::1")) fail(`Ports ${p} ir aizņemts. Apturi JMP (Ctrl+C terminālī) vai citu serveri un mēģini vēlreiz.`);
  }
}
function prepare(force = false) {
  const hash = () => createHash("sha256").update(readFileSync("package-lock.json")).digest("hex") + ":" + process.version;
  const installed = existsSync(fingerprint) && readFileSync(fingerprint, "utf8") === hash()
    && existsSync(join(root, "node_modules", "vite", "bin", "vite.js"));
  if (force || !installed) {
    console.log("Instalē nepieciešamās atkarības...");
    if (existsSync(fingerprint)) unlinkSync(fingerprint);
    npm(["ci", "--no-audit", "--no-fund"]);
    writeFileSync(fingerprint, hash(), { mode: 0o600 });
  }
  console.log("Sagatavo lietotni...");
  npm(["run", "build"]);
}

async function sqliteBackup(source, target) {
  const { DatabaseSync, backup } = await import("node:sqlite");
  mkdirSync(dirname(target), { recursive: true, mode: 0o700 });
  const from = new DatabaseSync(source, { readOnly: true });
  try { await backup(from, target); } finally { from.close(); }
  chmodSync(target, 0o600);
  const check = new DatabaseSync(target, { readOnly: true });
  try {
    if (check.prepare("PRAGMA integrity_check").get().integrity_check !== "ok")
      fail("SQLite rezerves kopijas integritātes kļūda: " + source);
  } finally { check.close(); }
}
async function copyData(source, target) {
  const stat = lstatSync(source);
  if (stat.isSymbolicLink()) fail("Datu mapē atrasta simboliskā saite; drošības dēļ atjaunināšana apturēta: " + source);
  if (stat.isDirectory()) {
    mkdirSync(target, { recursive: true, mode: 0o700 });
    for (const name of readdirSync(source)) {
      // Existing backup folders remain intact, without recursively duplicating them.
      if (name === "backups") continue;
      await copyData(join(source, name), join(target, name));
    }
  } else if (stat.isFile()) {
    if (/\.(?:sqlite|sqlite3|db)$/i.test(source)) await sqliteBackup(source, target);
    else if (!/\.(?:sqlite|sqlite3|db)-(?:wal|shm|journal)$/i.test(source)) {
      mkdirSync(dirname(target), { recursive: true, mode: 0o700 });
      copyFileSync(source, target);
      chmodSync(target, 0o600);
    }
  } else fail("Neatbalstīta datu faila tips: " + source);
}
function localConfig(name) {
  return /^\.env(?:\.|$)/i.test(name) || /\.local$/i.test(name);
}
async function snapshot(before) {
  backupDir = join(work, "backups", new Date().toISOString().replaceAll(":", "-") + "-" + randomUUID().slice(0, 8));
  mkdirSync(backupDir, { recursive: true, mode: 0o700 });
  // Not a raw copy of SQLite: online backup folds committed WAL contents into standalone DB files.
  if (existsSync(data)) await copyData(data, join(backupDir, "data"));
  if (!below(data, index) && existsSync(index)) await copyData(index, join(backupDir, "address-index", "addresses.sqlite"));
  for (const name of readdirSync(root).filter(localConfig)) await copyData(join(root, name), join(backupDir, "config", name));
  writeFileSync(join(backupDir, "backup-info.json"), JSON.stringify({
    created: new Date().toISOString(), commit: before, dataDir: data,
    addressIndex: index, registryPresent: existsSync(join(data, "registry.sqlite")),
  }, null, 2), { mode: 0o600 });
  console.log("Rezerves kopija saglabāta un SQLite pārbaudīta:", backupDir);
}
function checkGit() {
  git("--version");
  if (realpathSync(git("rev-parse", "--show-toplevel")) !== realpathSync(root))
    fail("Atjaunināšanai nepieciešama pilna JMP Git klona mape, nevis ZIP.");
  if (git("branch", "--show-current") !== "main")
    fail("Atjaunināšanai jāatrodas main zarā.");
  if (git("status", "--porcelain", "--untracked-files=normal"))
    fail("Git mapē ir lokālas izmaiņas vai nezināmi faili. Saglabā tos atsevišķi; skripts neko nepārrakstīs.");
}
async function update() {
  await closed();
  checkGit();
  const before = git("rev-parse", "HEAD");
  console.log("Lejupielādē jaunāko main versiju...");
  command("git", ["fetch", "origin", "refs/heads/main:refs/remotes/origin/main"]);
  const latest = git("rev-parse", "refs/remotes/origin/main");
  if (spawnSync("git", ["merge-base", "--is-ancestor", before, latest], { cwd: root }).status !== 0)
    fail("Lokālais main zars atšķiras no origin/main. Automātiska pārrakstīšana nav droša.");
  const changes = command("git", ["diff", "--name-only", "-z", before, latest], { quiet: true }).split("\0").filter(Boolean);
  for (const name of changes) {
    const changed = resolve(root, name);
    if (below(data, changed) || below(changed, data) || changed === index || below(changed, index) || below(join(root, ".jmp-local"), changed)
      || below(join(root, "data"), changed) || localConfig(name.split("/").at(-1))
      || /\.(?:sqlite|sqlite3|db)(?:-(?:wal|shm|journal))?$/i.test(name))
      fail("Jaunā versija maina privātu datu/konfigurācijas ceļu. Atjauninājums apturēts: " + name);
  }
  // Also verify after fetch, and never permit git to overwrite locally ignored files.
  checkGit();
  await snapshot(before);
  checkGit();
  if (git("rev-parse", "HEAD") !== before) fail("Lokālais main mainījies rezerves kopēšanas laikā.");
  if (before !== latest) command("git", ["merge", "--ff-only", "--no-overwrite-ignore", latest]);
  else console.log("Kods jau ir jaunākajā versijā; pārbauda instalāciju.");
  prepare(true);
  console.log("Atjaunināts:", git("rev-parse", "--short", "HEAD"));
  console.log("Datu mape nav aizvietota. Tagad atver Palaist-JMP.cmd.");
}

async function start() {
  await closed();
  prepare();
  console.log("Palaiž JMP uz " + url);
  console.log("Apturēšanai šajā logā spied Ctrl+C un pagaidi līdz tas beidz darboties.");
  child = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "preview", "--host", "127.0.0.1", "--port", String(port), "--strictPort"], { cwd: root, env, stdio: "inherit", windowsHide: false });
  const ended = new Promise((resolve, reject) => {
    child.once("error", reject);
    child.once("exit", (code, signal) => resolve({ code, signal }));
  });
  const ready = (async () => {
    for (let i = 0; i < 80 && !stopping; i++) {
      try {
        const response = await fetch(url, { signal: AbortSignal.timeout(600) });
        if (response.ok) return true;
      } catch {}
      await new Promise(resolve => setTimeout(resolve, 250));
    }
    return false;
  })();
  if (await Promise.race([ready, ended.then(() => false)])) {
    if (win) {
      const open = spawn(process.env.ComSpec || "cmd.exe", ["/d", "/s", "/c", "start", "", url], { windowsHide: true, stdio: "ignore" });
      open.on("error", () => console.log("Atver pārlūkā:", url));
      open.unref();
    }
    console.log("Atver pārlūkā:", url);
    if (existsSync(join(data, "initial-admin.txt"))) console.log("Pirmās ieiešanas dati:", join(data, "initial-admin.txt"));
  } else if (!stopping) {
    child.kill();
    await ended;
    fail("Serveri neizdevās palaist. Pārbaudi iepriekš redzamo kļūdu.");
  }
  const result = await ended;
  if (!stopping && result.code !== 0) fail("JMP serveris pārtrauca darbību.");
}

try {
  if (!["start", "update"].includes(mode)) fail("Lietošana: node scripts/local-app.mjs start|update");
  if (![24, 26].includes(Number(process.versions.node.split(".")[0]))) fail("Nepieciešams Node.js 24 vai 26: https://nodejs.org/");
  validatePaths();
  acquire();
  if (mode === "start") await start();
  else await update();
} catch (error) {
  console.error("\nKĻŪDA:", error.message);
  if (mode === "update") {
    console.error("Dati netika dzēsti vai automātiski aizvietoti.");
    if (backupDir) console.error("Rezerves kopijas mape (pabeigta, ja ir backup-info.json):", backupDir);
    console.error("Novērs kļūdu un palaid Atjauninat-JMP.cmd vēlreiz. Nav jādzēš data mape.");
  }
  process.exitCode = 1;
} finally { release(); }
