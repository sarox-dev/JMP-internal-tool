import { useEffect, useRef, useState } from "react";
import { Download, ImageDown } from "lucide-react";
import { aggregate, money, type Project } from "./model";
import {
  exportExcel,
  exportPng,
  drawMarketing,
  marketingCount,
} from "./exports";
export function Stats({ ps }: { ps: Project[] }) {
  const [group, sg] = useState("Reģions");
  const sum = ps.reduce((s, p) => s + (p.amount ?? 0), 0),
    known = ps.filter((p) => p.amount !== null).length,
    rows = aggregate(ps, (p) =>
      group === "Gads"
        ? [String(p.year ?? "Nav norādīts")]
        : group === "Sērija"
          ? p.series
          : group === "Kategorija"
            ? p.cats
            : [p.region || "Nav norādīts"],
    );
  return (
    <>
      <div className="metrics">
        <section>
          <small>Projekti atlasē</small>
          <strong>{ps.length}</strong>
        </section>
        <section>
          <small>Zināmā līgumu summa bez PVN</small>
          <strong>{known ? money(sum) : "Nav datu"}</strong>
        </section>
        <section>
          <small>Zināmas summas</small>
          <strong>
            {known} <i>/ {ps.length}</i>
          </strong>
        </section>
      </div>
      <div className="panel stats">
        <div className="section-lead">
          <div>
            <h2>Projektu sadalījums</h2>
            <p>
              {group === "Sērija" || group === "Kategorija"
                ? "Viens projekts var parādīties vairākās grupās."
                : "Skaits un zināmā līgumu summa katrā grupā."}
            </p>
          </div>
          <select
            aria-label="Statistikas griezums"
            value={group}
            onChange={(e) => sg(e.target.value)}
          >
            {["Reģions", "Gads", "Sērija", "Kategorija"].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </div>
        {rows.map(([v, r]) => (
          <div key={v} className="chart-row">
            <span>{v}</span>
            <div>
              <i
                style={{
                  width: (100 * r.count) / (rows[0]?.[1].count || 1) + "%",
                }}
              />
            </div>
            <b>{r.count}</b>
            <small>{r.known ? money(r.sum) : "Nav zināma"}</small>
          </div>
        ))}
        {!rows.length && <p className="empty">Nav datu izvēlētajai atlasei.</p>}
      </div>
    </>
  );
}
export function Exports({ ps }: { ps: Project[] }) {
  const [err, se] = useState("");
  const [skip, setSkip] = useState<string[]>([]);
  const chosen = ps.filter((p) => !skip.includes(p.id));
  const preview = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (preview.current) drawMarketing(preview.current, chosen);
  }, [ps, skip]);
  return (
    <>
      <div className="export-list">
        <section>
          <Download />
          <div>
            <h2>Datu tabula un statistika</h2>
            <p>Divas Excel lapas. Summas norādītas bez PVN.</p>
          </div>
          <button
            className="secondary"
            onClick={() => {
              try {
                exportExcel(chosen);
              } catch {
                se("Excel failu neizdevās izveidot.");
              }
            }}
          >
            Lejupielādēt XLSX
          </button>
        </section>
        <section>
          <ImageDown />
          <div>
            <h2>Karte mārketingam</h2>
            <p>
              3200 × 1900 px. Tikai izvēlētie punkti, bez adresēm un uzrakstiem.
              Latvijas punkti: {marketingCount(chosen)}.
            </p>
          </div>
          <button
            className="secondary"
            onClick={() =>
              exportPng(chosen).catch(() => se("PNG failu neizdevās izveidot."))
            }
          >
            Lejupielādēt PNG
          </button>
        </section>
        {err && <p role="alert">{err}</p>}
      </div>
      <section className="panel marketing-preview">
        <h2>PNG priekšskatījums</h2>
        <p>
          {marketingCount(chosen)} punkti Latvijas teritorijā. Attēls 3200 ×
          1900 px; bez projektu privātās informācijas.
        </p>
        <canvas
          ref={preview}
          width={960}
          height={570}
          aria-label="Mārketinga kartes priekšskatījums"
        />
      </section>
      <details className="panel">
        <summary>Izvēlēties atsevišķus projektus ({chosen.length})</summary>
        <div className="choicelist">
          {ps.map((p) => (
            <label key={p.id}>
              <input
                type="checkbox"
                checked={!skip.includes(p.id)}
                onChange={() =>
                  setSkip(
                    skip.includes(p.id)
                      ? skip.filter((x) => x !== p.id)
                      : [...skip, p.id],
                  )
                }
              />
              {p.name}
            </label>
          ))}
        </div>
      </details>
    </>
  );
}
