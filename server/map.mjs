import { existsSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { resolve } from "node:path";
import { insideLatvia } from "../shared/geo.mjs";
export { insideLatvia };
const resource = "a510737a-18ce-400f-ad4b-04fce5228272";
const fail = (code, message) => {
  throw Object.assign(new Error(message), { code });
};
const cache = new Map();
let busy = null,
  last = 0;
function normalize(q) {
  return q.normalize("NFC").trim().replace(/\s+/g, " ");
}
function found(rows) {
  return rows
    .map((r) => ({
      address: String(r.STD || ""),
      lat: Number(r.DD_N),
      lon: Number(r.DD_E),
    }))
    .filter((r) => r.address && insideLatvia(r.lon, r.lat))
    .slice(0, 15);
}
export async function searchAddresses(q) {
  if (typeof q !== "string") fail(400, "Norādi meklējamo adresi.");
  q = normalize(q);
  if (q.length < 3 || q.length > 120 || !/^[-\p{L}\p{N}\s.,/()]+$/u.test(q))
    fail(400, "Ievadi adresi (3–120 rakstzīmes).");
  const words = q
    .split(/[\s,./()]+/u)
    .filter(Boolean)
    .slice(0, 10);
  if (!words.length) fail(400, "Norādi adresi.");
  const file = resolve(
    process.env.JMP_ADDRESS_INDEX ||
      resolve(process.env.JMP_DATA_DIR || "data", "addresses.sqlite"),
  );
  if (existsSync(file)) {
    const db = new DatabaseSync(file, { readOnly: true });
    try {
      return found(
        db
          .prepare(
            "SELECT STD,DD_N,DD_E FROM addresses WHERE " +
              words.map(() => "search LIKE ?").join(" AND ") +
              " LIMIT 40",
          )
          .all(
            ...words.map((w) =>
              /^\d+$/.test(w)
                ? "% " + w + " %"
                : "%" + w.toLocaleLowerCase("lv") + "%",
            ),
          ),
      );
    } finally {
      db.close();
    }
  }
  if (process.env.JMP_ADDRESS_OFFLINE === "1")
    fail(503, "Lokālais adrešu indekss nav izveidots. Skati README.");
  const lower = q.toLocaleLowerCase("lv"),
    hit = cache.get(lower);
  if (hit && Date.now() - hit.time < 3600000) return hit.data;
  if (busy === lower) fail(429, "Meklējums jau notiek.");
  if (busy || Date.now() - last < 1500)
    fail(429, "Pagaidi brīdi pirms nākamā meklējuma.");
  busy = lower;
  last = Date.now();
  try {
    // Tokens contain letters, numbers or hyphen only. No raw SQL/input metacharacters.
    const safe = words.filter((w) => /^[-\p{L}\p{N}]+$/u.test(w));
    if (!safe.length) fail(400, "Norādi adresi.");
    const where = safe
      .map((w) =>
        /^\d+$/.test(w)
          ? '"STD" ~* \'\\m' + w + "\\M'"
          : '"STD" ILIKE \'%' + w + "%'",
      )
      .join(" AND ");
    const endpoint = new URL(
      "https://data.gov.lv/dati/api/3/action/datastore_search_sql",
    );
    endpoint.searchParams.set(
      "sql",
      'SELECT "STD","DD_N","DD_E" FROM "' +
        resource +
        '" WHERE ' +
        where +
        ' AND "DD_N" IS NOT NULL AND "DD_E" IS NOT NULL ORDER BY length("STD"),"STD" LIMIT 40',
    );
    const response = await fetch(endpoint, {
      signal: AbortSignal.timeout(18000),
      headers: {
        Accept: "application/json",
        "User-Agent": "JMP-Laukumu-registrs/1.1 (public address search)",
      },
    });
    if (!response.ok) fail(503, "VZD adrešu serviss šobrīd nav pieejams.");
    const value = await response.json();
    if (!value.success || !Array.isArray(value.result?.records))
      fail(503, "VZD adrešu serviss neatgrieza datus.");
    const data = found(value.result.records);
    if (cache.size >= 100) cache.delete(cache.keys().next().value);
    cache.set(lower, { time: Date.now(), data });
    return data;
  } catch (e) {
    if (typeof e.code === "number") throw e;
    fail(
      503,
      "VZD adrešu serviss šobrīd nav pieejams. Mēģini vēlreiz vai atzīmē punktu kartē.",
    );
  } finally {
    busy = null;
  }
}
