export type Role = "admin" | "employee";
export type Project = {
  id: string;
  name: string;
  address: string;
  region: string;
  lat: number | null;
  lon: number | null;
  year: number | null;
  client: string;
  amount: number | null;
  eq: string;
  works: string;
  cats: string[];
  series: string[];
  photo: string;
  archived: string | null;
};
export type User = {
  id: string;
  name: string;
  login: string;
  role: Role;
  active: boolean;
  demoCode: string;
};
export type EventItem = {
  id: string;
  time: string;
  actor: string;
  action: string;
  entity: string;
  changes: string;
};
export type State = {
  version: 1;
  projects: Project[];
  cats: string[];
  series: string[];
  users: User[];
  events: EventItem[];
};
export const regions = [
  "Rīgas",
  "Vidzemes",
  "Kurzemes",
  "Zemgales",
  "Latgales",
];
export const uid = () => crypto.randomUUID();
export const dateLV = (x: string) =>
  x
    ? new Date(x.length === 10 ? x + "T12:00:00" : x).toLocaleDateString(
        "lv-LV",
      )
    : "Nav norādīts";
export const money = (x: number | null) =>
  x === null
    ? "Nav zināma"
    : new Intl.NumberFormat("lv-LV", {
        style: "currency",
        currency: "EUR",
      }).format(x);
export const iso = (d: Date) =>
  [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
export function plusMonths(d: Date, n: number) {
  let r = new Date(d),
    day = r.getDate();
  r.setDate(1);
  r.setMonth(r.getMonth() + n);
  let last = new Date(r.getFullYear(), r.getMonth() + 1, 0).getDate();
  r.setDate(Math.min(day, last));
  return r;
}
export function warranty(x: string, t = new Date()) {
  if (!x) return "Nezināma";
  if (x < iso(t)) return "Beigusies";
  if (x <= iso(plusMonths(t, 3))) return "Drīz beigsies";
  return "Spēkā";
}
export const warrantyClass = (s: string) =>
  ({
    Spēkā: "ok",
    "Drīz beigsies": "warn",
    Beigusies: "past",
    Nezināma: "neutral",
  })[s] || "neutral";
export const fieldNames: Record<string, string> = {
  name: "Nosaukums",
  address: "Adrese",
  region: "Reģions",
  lat: "Platums",
  lon: "Garums",
  year: "Uzstādīšanas gads",
  client: "Klients",
  amount: "Līguma summa",
  eq: "Iekārtu garantija",
  works: "Būvdarbu garantija",
  cats: "Kategorijas",
  series: "Sērijas",
  photo: "Kopskata foto",
};
export function missing(p: Project) {
  return Object.keys(fieldNames)
    .filter(
      (k) =>
        k !== "lon" &&
        (p[k as keyof Project] === null ||
          p[k as keyof Project] === "" ||
          (Array.isArray(p[k as keyof Project]) && !p[k as "cats"].length)),
    )
    .map((k) => (k === "lat" ? "Kartes punkts" : fieldNames[k]));
}
export type Filters = {
  q: string;
  field: string;
  region: string;
  year: string;
  cat: string;
  series: string;
  end: string;
  status: string;
  incomplete: boolean;
};
export const clearFilters: Filters = {
  q: "",
  field: "",
  region: "",
  year: "",
  cat: "",
  series: "",
  end: "",
  status: "",
  incomplete: false,
};
export function selectProjects(ps: Project[], f: Filters, archived = false) {
  return ps.filter((p) => {
    let search = f.field
      ? [p[f.field as keyof Project]]
      : [p.name, p.address, p.client, p.id, p.region, ...p.cats, ...p.series];
    return (
      Boolean(p.archived) === archived &&
      (!f.q ||
        search
          .join(" ")
          .toLocaleLowerCase("lv")
          .includes(f.q.trim().toLocaleLowerCase("lv"))) &&
      (!f.region || p.region === f.region) &&
      (!f.year || String(p.year) === f.year) &&
      (!f.cat || p.cats.includes(f.cat)) &&
      (!f.series || p.series.includes(f.series)) &&
      (!f.end || [p.eq, p.works].some((x) => x.startsWith(f.end))) &&
      (!f.status || [p.eq, p.works].some((x) => warranty(x) === f.status)) &&
      (!f.incomplete || !!missing(p).length)
    );
  });
}
export const blank = (): Project => ({
  id: "",
  name: "",
  address: "",
  region: "",
  lat: null,
  lon: null,
  year: null,
  client: "",
  amount: null,
  eq: "",
  works: "",
  cats: [],
  series: [],
  photo: "",
  archived: null,
});
// Fully fictional projects: city coordinates are approximate demonstration points, not installations.
const sites: [string, string, string, number, number][] = [
  ["Ziemeļu pagalms", "Rīga", "Rīgas", 56.971, 24.135],
  ["Priežu laukums", "Cēsis", "Vidzemes", 57.31, 25.26],
  ["Piekrastes laukums", "Liepāja", "Kurzemes", 56.52, 21.03],
  ["Salas parks", "Jelgava", "Zemgales", 56.65, 23.72],
  ["Ezera pagalms", "Rēzekne", "Latgales", 56.51, 27.34],
  ["Parka loks", "Ventspils", "Kurzemes", 57.39, 21.58],
  ["Upes loks", "Valmiera", "Vidzemes", 57.54, 25.43],
  ["Birztalas laukums", "Daugavpils", "Latgales", 55.88, 26.5],
  ["Dārza terase", "Bauska", "Zemgales", 56.41, 24.2],
  ["Zaļais kvartāls", "Jūrmala", "Rīgas", 56.97, 23.76],
  ["Austrumu taka", "Madona", "Vidzemes", 56.85, 26.22],
  ["Darbnīcu pagalms", "Dobele", "Zemgales", 56.62, 23.27],
];
// Original schematic for fictional fixtures; never represents a customer photograph.
export function demoImage(i: number) {
  const scene =
    '<svg xmlns="http://www.w3.org/2000/svg" width="720" height="270" viewBox="0 0 720 270"><rect width="720" height="270" fill="#e4eddf"/><path d="M0 166 Q160 105 316 158 T720 128 V270 H0Z" fill="#b9cbb4"/><path d="M0 234 Q220 174 414 208 T720 175 V270 H0Z" fill="#dbceb0"/><path d="M99 181v-52m-16 17 16-36 17 36zm462 24v-61m-19 28 20-46 21 46z" stroke="#68836e" stroke-width="8" fill="#789681"/><path d="M243 198v-78h74v78m-81-78 45-36 45 36Z" fill="none" stroke="#586b54" stroke-width="8"/><path d="M314 151q22 0 39 27t42 20" fill="none" stroke="#b37c4a" stroke-width="11"/><path d="M432 197l25-74h46l24 74m-66-72v44m30-44v44m-35 3h43" fill="none" stroke="#52685a" stroke-width="6"/><rect x="14" y="13" width="200" height="24" fill="#f3f5e9"/><text x="22" y="29" fill="#34523e" font-family="sans-serif" font-size="12">DEMO / koncepta ilustrācija ' +
    (i + 1) +
    "</text></svg>";
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(scene);
}
export function initial(): State {
  const cats = ["Rotaļu laukums", "Sporta laukums", "Suņu laukums"],
    series = ["Mežs", "Pilsēta", "Aktīvs", "Individuāls projekts"];
  const ps = sites.map(([name, city, region, lat, lon], i) => ({
    ...blank(),
    id: "LR-" + String(i + 1).padStart(3, "0"),
    name,
    address: city + ", demonstrācijas vieta " + (i + 1),
    region,
    lat,
    lon,
    year: i % 3 === 0 ? 2025 : 2026,
    client: i === 4 ? "" : "Testa pasūtītājs " + String.fromCharCode(65 + i),
    amount: i === 4 ? null : 16800 + i * 3070,
    eq: i === 4 ? "" : iso(plusMonths(new Date(), [2, 14, -4, 30][i % 4])),
    works: iso(plusMonths(new Date(), [18, 28, 2, 15][i % 4])),
    cats: i % 4 === 0 ? [cats[0], cats[1]] : [cats[i % 3]],
    series: i % 4 === 0 ? [series[0], series[2]] : [series[i % 4]],
    archived: i === 11 ? new Date().toISOString() : null,
    photo: i % 3 === 0 ? demoImage(i) : "",
  }));
  return {
    version: 1,
    projects: ps,
    cats,
    series,
    users: [
      {
        id: "u1",
        name: "Demo administrators",
        login: "admin",
        role: "admin",
        active: true,
        demoCode: "DEMO-ADMIN",
      },
      {
        id: "u2",
        name: "Demo darbinieks",
        login: "darbinieks",
        role: "employee",
        active: true,
        demoCode: "DEMO-TEAM",
      },
    ],
    events: [
      {
        id: "seed",
        actor: "Demo sistēma",
        action: "Izveidota testa vide",
        time: new Date().toISOString(),
        entity: "Reģistrs",
        changes: "Ielādēti izdomāti ieraksti",
      },
    ],
  };
}
export const demoCode = () =>
  "DEMO-" + crypto.randomUUID().slice(0, 8).toUpperCase();
export const STORE_KEY = "jmp-preview-v1";
export function load(): State {
  try {
    const x = JSON.parse(localStorage.getItem(STORE_KEY) || "null");
    if (x?.version === 1 && Array.isArray(x.projects) && Array.isArray(x.users))
      return x;
  } catch {}
  return initial();
}
export const aggregate = (ps: Project[], values: (p: Project) => string[]) => {
  const out: Record<string, { count: number; sum: number; known: number }> = {};
  for (const p of ps)
    for (const v of new Set(values(p).length ? values(p) : ["Nav norādīts"])) {
      const r = (out[v] ??= { count: 0, sum: 0, known: 0 });
      r.count++;
      if (p.amount !== null) {
        r.sum += p.amount;
        r.known++;
      }
    }
  return Object.entries(out).sort(
    (a, b) => b[1].count - a[1].count || a[0].localeCompare(b[0], "lv"),
  );
};
