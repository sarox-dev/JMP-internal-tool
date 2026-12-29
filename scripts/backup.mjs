import { DatabaseSync, backup } from "node:sqlite";
import { resolve, dirname } from "node:path";
import { existsSync, mkdirSync, chmodSync } from "node:fs";
const source = resolve(process.env.JMP_DATA_DIR || "data", "registry.sqlite");
const target = resolve(
  process.argv[2] ||
    "data/backups/registry-" +
      new Date().toISOString().replaceAll(":", "-") +
      ".sqlite",
);
if (!existsSync(source) || existsSync(target))
  throw Error("Avota DB nav pieejama vai mērķis jau eksistē.");
mkdirSync(dirname(target), { recursive: true, mode: 0o700 });
const db = new DatabaseSync(source, { readOnly: true });
await backup(db, target);
db.close();
chmodSync(target, 0o600);
const check = new DatabaseSync(target, { readOnly: true });
const result = check.prepare("PRAGMA integrity_check").get();
check.close();
if (result.integrity_check !== "ok")
  throw Error("Rezerves kopija nav izturējusi integritātes pārbaudi.");
console.log("Rezerves kopija izveidota un pārbaudīta:", target);
