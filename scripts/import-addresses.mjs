import {
  createReadStream,
  existsSync,
  mkdirSync,
  renameSync,
  unlinkSync,
  chmodSync,
  readFileSync,
} from "node:fs";
import { resolve, dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { parse } from "csv-parse";
import { insideLatvia } from "../shared/geo.mjs";
const input = process.argv[2];
if (!input || !existsSync(input))
  throw Error("Lietošana: npm run addresses:import -- /cels/aw_eka.csv");
const path = resolve(
    process.env.JMP_ADDRESS_INDEX ||
      resolve(process.env.JMP_DATA_DIR || "data", "addresses.sqlite"),
  ),
  temp = path + ".new-" + process.pid;
mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
const first = await new Promise((ok, bad) => {
  const s = createReadStream(input, { start: 0, end: 8191 });
  s.on("data", (b) => ok(String(b).split(/\r?\n/)[0]));
  s.on("error", bad);
});
const delimiter = first.split(";").length > first.split(",").length ? ";" : ",";
const db = new DatabaseSync(temp);
let count = 0;
try {
  db.exec(
    "PRAGMA journal_mode=DELETE; CREATE TABLE addresses(STD TEXT NOT NULL, DD_N REAL NOT NULL, DD_E REAL NOT NULL, search TEXT NOT NULL); BEGIN",
  );
  const put = db.prepare("INSERT INTO addresses VALUES(?,?,?,?)");
  const parser = createReadStream(input).pipe(
    parse({
      columns: (headers) => headers.map((x) => String(x).trim().toUpperCase()),
      delimiter,
      bom: true,
      skip_empty_lines: true,
      relax_column_count: false,
    }),
  );
  for await (const row of parser) {
    if (!("STD" in row && "DD_N" in row && "DD_E" in row))
      throw Error("CSV nepieciešamas VZD kolonnas STD, DD_N, DD_E.");
    const address = String(row.STD || "").trim(),
      lat = Number(String(row.DD_N || "").replace(",", ".")),
      lon = Number(String(row.DD_E || "").replace(",", "."));
    if (address && insideLatvia(lon, lat)) {
      put.run(
        address,
        lat,
        lon,
        " " +
          address
            .normalize("NFC")
            .toLocaleLowerCase("lv")
            .replace(/[^\p{L}\p{N}-]+/gu, " ")
            .trim() +
          " ",
      );
      count++;
    }
  }
  if (!count) throw Error("CSV nesatur derīgas Latvijas adreses.");
  db.exec("COMMIT");
  const integrity = db.prepare("PRAGMA integrity_check").get();
  if (integrity.integrity_check !== "ok")
    throw Error("Indeksa integritātes kļūda.");
  db.close();
  chmodSync(temp, 0o600);
  renameSync(temp, path);
  console.log("Latvijas adrešu indekss:", count, "adreses.", path);
} catch (e) {
  try {
    db.close();
  } catch {}
  if (existsSync(temp)) unlinkSync(temp);
  throw e;
}
