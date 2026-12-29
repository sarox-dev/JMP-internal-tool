import { zipSync, strToU8 } from "fflate";
import shapes from "./basemap.json";
import { aggregate, missing, warranty, type Project } from "./model";
export const download = (b: Blob, name: string) => {
  const u = URL.createObjectURL(b),
    a = document.createElement("a");
  a.href = u;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(u), 15000);
};
type Cell = number | string | null;
const escape = (v: unknown) =>
  String(v ?? "")
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
const ns = "http://schemas.openxmlformats.org/spreadsheetml/2006/main",
  rel = "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
  pk = "http://schemas.openxmlformats.org/package/2006/relationships";
export function workbook(ps: Project[]) {
  const charts: (string | number | null)[][] = [
    [
      "Griezums",
      "Grupa",
      "Projekti",
      "Zināmā summa, EUR bez PVN",
      "Projekti ar zināmu summu",
    ],
    [
      "Kopā",
      "Visi atlasītie",
      ps.length,
      ps.some((p) => p.amount !== null)
        ? ps.reduce((s, p) => s + (p.amount ?? 0), 0)
        : null,
      ps.filter((p) => p.amount !== null).length,
    ],
  ];
  for (const [group, fn] of Object.entries({
    Reģions: (p: Project) => [p.region || "Nav norādīts"],
    Gads: (p: Project) => [String(p.year ?? "Nav norādīts")],
    Sērija: (p: Project) => p.series,
    Kategorija: (p: Project) => p.cats,
  }))
    for (const [v, r] of aggregate(ps, fn))
      charts.push([group, v, r.count, r.known ? r.sum : null, r.known]);
  const sheets: Cell[][][] = [
    [
      [
        "ID",
        "Nosaukums",
        "Adrese",
        "Reģions",
        "Platums",
        "Garums",
        "Gads",
        "Klients",
        "Summa EUR bez PVN",
        "Iekārtu garantijas beigas",
        "Iekārtu statuss",
        "Būvdarbu garantijas beigas",
        "Būvdarbu statuss",
        "Kategorijas",
        "Sērijas",
        "Trūkstošie lauki",
        "Arhivēts",
      ],
      ...ps.map((p) => [
        p.id,
        p.name,
        p.address,
        p.region,
        p.lat,
        p.lon,
        p.year,
        p.client,
        p.amount,
        p.eq,
        warranty(p.eq),
        p.works,
        warranty(p.works),
        p.cats.join(", "),
        p.series.join(", "),
        missing(p).join(", "),
        p.archived,
      ]),
    ],
    charts,
  ];
  const files: Record<string, Uint8Array> = {};
  const add = (k: string, s: string) => {
    files[k] = strToU8(
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' + s,
    );
  };
  add(
    "[Content_Types].xml",
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
      sheets
        .map(
          (_, i) =>
            '<Override PartName="/xl/worksheets/sheet' +
            (i + 1) +
            '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>',
        )
        .join("") +
      "</Types>",
  );
  add(
    "_rels/.rels",
    '<Relationships xmlns="' +
      pk +
      '"><Relationship Id="rel1" Type="' +
      rel +
      '/officeDocument" Target="xl/workbook.xml"/></Relationships>',
  );
  add(
    "xl/workbook.xml",
    '<workbook xmlns="' +
      ns +
      '" xmlns:r="' +
      rel +
      '"><sheets><sheet name="Projekti" sheetId="1" r:id="r1"/><sheet name="Statistika" sheetId="2" r:id="r2"/></sheets></workbook>',
  );
  add(
    "xl/_rels/workbook.xml.rels",
    '<Relationships xmlns="' +
      pk +
      '">' +
      sheets
        .map(
          (_, i) =>
            '<Relationship Id="r' +
            (i + 1) +
            '" Type="' +
            rel +
            '/worksheet" Target="worksheets/sheet' +
            (i + 1) +
            '.xml"/>',
        )
        .join("") +
      "</Relationships>",
  );
  sheets.forEach((rows, i) =>
    add(
      "xl/worksheets/sheet" + (i + 1) + ".xml",
      '<worksheet xmlns="' +
        ns +
        '"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols><col min="1" max="17" width="23" customWidth="1"/></cols><sheetData>' +
        rows
          .map(
            (r, j) =>
              '<row r="' +
              (j + 1) +
              '">' +
              r
                .map((v, k) => {
                  let pos = String.fromCharCode(65 + k) + (j + 1);
                  return v === null
                    ? ""
                    : typeof v === "number"
                      ? '<c r="' + pos + '"><v>' + v + "</v></c>"
                      : '<c r="' +
                        pos +
                        '" t="inlineStr"><is><t xml:space="preserve">' +
                        escape(v) +
                        "</t></is></c>";
                })
                .join("") +
              "</row>",
          )
          .join("") +
        "</sheetData></worksheet>",
    ),
  );
  return zipSync(files, { level: 6 });
}
export function exportExcel(ps: Project[]) {
  download(
    new Blob([new Uint8Array(workbook(ps)).buffer], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    }),
    "laukumu-registrs.xlsx",
  );
}
export async function exportPng(ps: Project[]) {
  const canvas = document.createElement("canvas");
  canvas.width = 3200;
  canvas.height = 1900;
  const g = canvas.getContext("2d");
  if (!g) throw Error("PNG izveide nav pieejama");
  const proj = (lon: number, lat: number) => [
    (lon - 24.65) * 370 + 1600,
    (-lat + 56.9) * 680 + 950,
  ];
  g.fillStyle = "#c9dfdf";
  g.fillRect(0, 0, 3200, 1900);
  for (const s of shapes) {
    g.beginPath();
    s.p.forEach(([lon, lat], i) => {
      const [x, y] = proj(lon, lat);
      if (!i) g.moveTo(x, y);
      else g.lineTo(x, y);
    });
    if (s.t === "river") {
      g.strokeStyle = "#abcacb";
      g.lineWidth = 2;
      g.stroke();
    } else {
      g.closePath();
      g.fillStyle =
        s.t === "lv" ? "#f6f5e9" : s.t === "land" ? "#e5e9de" : "#c9dfdf";
      g.fill();
      g.strokeStyle = "#a5b29f";
      g.lineWidth = 2;
      g.stroke();
    }
  }
  for (const p of ps) {
    if (p.lat === null || p.lon === null) continue;
    const [x, y] = proj(p.lon, p.lat);
    g.beginPath();
    g.arc(x, y, 12, 0, Math.PI * 2);
    g.fillStyle = "#215d47";
    g.fill();
    g.lineWidth = 3;
    g.strokeStyle = "#fff";
    g.stroke();
  }
  const blob = await new Promise<Blob | null>((r) =>
    canvas.toBlob(r, "image/png"),
  );
  if (!blob) throw Error("PNG netika izveidots");
  download(blob, "latvijas-laukumi.png");
}
