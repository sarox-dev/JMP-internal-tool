import { useEffect, useRef, useState } from "react";
import { X, Upload, MapPin, ImageIcon } from "lucide-react";
import { RegistryMap } from "./Map";
import { regions, blank, type Project, type State } from "./model";
export function Dialog({
  title,
  children,
  close,
  wide = false,
}: {
  title: string;
  children: React.ReactNode;
  close: () => void;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const e = ref.current!;
    e.showModal();
    return () => e.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className={wide ? "dialog wide" : "dialog"}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <div className="dialog-head">
        <h2>{title}</h2>
        <button className="iconbtn" aria-label="Aizvērt" onClick={close}>
          <X size={20} />
        </button>
      </div>
      {children}
    </dialog>
  );
}
export function EditForm({
  old,
  db,
  onSave,
  close,
}: {
  old?: Project;
  db: State;
  onSave: (p: Project) => Promise<boolean>;
  close: () => void;
}) {
  const [p, set] = useState<Project>(() => (old ? { ...old } : blank())),
    [error, err] = useState(""),
    [busy, wait] = useState(false),
    [other, so] = useState(""),
    [otherCat, sc] = useState("");
  const upd = <K extends keyof Project>(k: K, v: Project[K]) =>
    set((prev) => ({ ...prev, [k]: v }));
  const text = (
    k: "address" | "name" | "client" | "eq" | "works",
    title: string,
    type = "text",
  ) => (
    <label>
      {title}
      <input
        type={type}
        required={k === "name"}
        maxLength={k === "name" ? 120 : 250}
        value={p[k]}
        onChange={(e) => upd(k, e.target.value)}
      />
    </label>
  );
  const multi = (
    k: "cats" | "series",
    title: string,
    opts: string[],
    custom: string,
    customSet: (x: string) => void,
  ) => (
    <fieldset>
      <legend>{title}</legend>
      <div className="choicelist">
        {[...new Set([...opts, ...p[k]])].map((x) => (
          <label key={x}>
            <input
              type="checkbox"
              checked={p[k].includes(x)}
              onChange={() =>
                upd(
                  k,
                  p[k].includes(x) ? p[k].filter((v) => v !== x) : [...p[k], x],
                )
              }
            />
            {x}
          </label>
        ))}
      </div>
      <div className="inline-input">
        <input
          aria-label={"Pievienot: " + title}
          placeholder="Cits variants"
          maxLength={60}
          value={custom}
          onChange={(e) => customSet(e.target.value)}
        />
        <button
          type="button"
          className="secondary"
          disabled={!custom.trim()}
          onClick={() => {
            const s = custom.trim();
            upd(k, [...new Set([...p[k], s])]);
            customSet("");
          }}
        >
          Pievienot
        </button>
      </div>
    </fieldset>
  );
  async function photo(f?: File) {
    if (!f) return;
    if (
      !["image/jpeg", "image/webp", "image/png"].includes(f.type) ||
      f.size > 12e6
    ) {
      err("Izvēlies JPG, PNG vai WebP attēlu līdz 12 MB.");
      return;
    }
    wait(true);
    err("");
    try {
      const bmp = await createImageBitmap(f);
      const canvas = document.createElement("canvas"),
        s = Math.min(1, 850 / Math.max(bmp.width, bmp.height));
      canvas.width = Math.max(1, Math.round(bmp.width * s));
      canvas.height = Math.max(1, Math.round(bmp.height * s));
      canvas
        .getContext("2d")!
        .drawImage(bmp, 0, 0, canvas.width, canvas.height);
      bmp.close();
      upd("photo", canvas.toDataURL("image/jpeg", 0.72));
    } catch {
      err("Šo attēlu neizdevās atvērt.");
    } finally {
      wait(false);
    }
  }
  return (
    <Dialog
      wide
      title={old ? "Labot projektu" : "Jauns projekts"}
      close={close}
    >
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (!p.name.trim()) {
            err("Ievadi nosaukumu.");
            return;
          }
          if ((p.lat === null) !== (p.lon === null)) {
            err("Norādi abas koordinātas vai atstāj abas tukšas.");
            return;
          }
          if (
            !(await onSave({
              ...p,
              name: p.name.trim(),
              cats: [
                ...new Set([
                  ...p.cats,
                  ...(otherCat.trim() ? [otherCat.trim()] : []),
                ]),
              ],
              series: [
                ...new Set([
                  ...p.series,
                  ...(other.trim() ? [other.trim()] : []),
                ]),
              ],
            }))
          )
            err(
              "Saglabāšana neizdevās. Pārbaudi paziņojumu vai atjauno datus.",
            );
        }}
      >
        <div className="form-scroll">
          <p className="quiet">
            Vēsturiskiem projektiem nezināmos laukus atstāj tukšus.
          </p>
          <h3>Projekta dati</h3>
          <div className="form-grid">
            {text("name", "Nosaukums *")}
            {text("client", "Pasūtītājs")}
            <label>
              Uzstādīšanas gads
              <input
                type="number"
                min="1900"
                max="2100"
                value={p.year ?? ""}
                onChange={(e) =>
                  upd("year", e.target.value ? +e.target.value : null)
                }
              />
            </label>
            <label>
              Līguma summa, EUR bez PVN
              <input
                type="number"
                min="0"
                step=".01"
                value={p.amount ?? ""}
                onChange={(e) =>
                  upd("amount", e.target.value ? +e.target.value : null)
                }
              />
            </label>
          </div>
          <h3>Atrašanās vieta</h3>
          <div className="form-grid">
            {text("address", "Adrese")}
            <label>
              Plānošanas reģions
              <select
                value={p.region}
                onChange={(e) => upd("region", e.target.value)}
              >
                <option value="">Nav norādīts</option>
                {regions.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
          </div>
          <p className="hint">
            <MapPin size={15} /> Klikšķini kartē, lai atzīmētu atrašanās vietu.
          </p>
          <RegistryMap
            projects={[]}
            point={p.lat !== null && p.lon !== null ? [p.lat, p.lon] : null}
            onPlace={(lat, lon) => set((prev) => ({ ...prev, lat, lon }))}
            onAddress={(a) =>
              set((prev) => ({
                ...prev,
                address: a.address,
                lat: a.lat,
                lon: a.lon,
              }))
            }
          />
          <div className="form-grid">
            {(["lat", "lon"] as const).map((k, i) => (
              <label key={k}>
                {i ? "Garums" : "Platums"}
                <input
                  type="number"
                  step="any"
                  min={i ? -180 : -90}
                  max={i ? 180 : 90}
                  value={p[k] ?? ""}
                  onChange={(e) =>
                    upd(k, e.target.value ? Number(e.target.value) : null)
                  }
                />
              </label>
            ))}
          </div>
          {multi("cats", "Kategorijas", db.cats, otherCat, sc)}
          {multi("series", "Iekārtu sērijas", db.series, other, so)}
          <h3>Garantijas</h3>
          <div className="form-grid">
            {text("eq", "Iekārtu garantijas beigas", "date")}
            {text("works", "Būvdarbu garantijas beigas", "date")}
          </div>
          <h3>Kopskata foto</h3>
          {p.photo ? (
            <div className="photo-edit">
              <img src={p.photo} alt="Projekta kopskats" />
              <button
                type="button"
                className="secondary"
                onClick={() => upd("photo", "")}
              >
                Noņemt foto
              </button>
            </div>
          ) : (
            <span className="hint">
              <ImageIcon size={16} /> Nav pievienots
            </span>
          )}
          <label className="file">
            <Upload size={15} /> {p.photo ? "Aizstāt foto" : "Pievienot foto"}
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => photo(e.target.files?.[0])}
            />
          </label>
        </div>
        <div className="dialog-foot">
          {error && <strong role="alert">{error}</strong>}
          <button type="button" className="secondary" onClick={close}>
            Atcelt
          </button>
          <button type="submit" className="primary" disabled={busy}>
            {busy ? "Apstrādā attēlu…" : "Saglabāt projektu"}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
