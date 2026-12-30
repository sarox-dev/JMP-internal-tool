import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Map as MapIcon,
  Table2,
  ChartColumn,
  Archive,
  Download,
  SlidersHorizontal,
  Users,
  History,
  Plus,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  X,
  ChevronRight,
  MapPin,
  Search,
  LogOut,
  UserRound,
} from "lucide-react";
import {
  uid,
  dateLV,
  money,
  warranty,
  warrantyClass,
  missing,
  clearFilters,
  selectProjects,
  regions,
  fieldNames,
  type Project,
  type State,
  type User,
  type Filters,
} from "./model";
import { RegistryMap } from "./Map";
import { Dialog, EditForm } from "./Form";
import { Stats, Exports } from "./Stats";
import { Admin, SignIn, type Save } from "./Admin";
import "./style.css";
import { api } from "./api";
import { insideLatvia } from "../shared/geo.mjs";
type Page =
  | "map"
  | "table"
  | "stats"
  | "exports"
  | "archive"
  | "catalog"
  | "users"
  | "audit"
  | "account";
const names: Record<Page, string> = {
  map: "Karte",
  table: "Tabula",
  stats: "Statistika",
  exports: "Eksports",
  archive: "Arhīvs",
  catalog: "Klasifikatori",
  users: "Lietotāji",
  audit: "Darbību vēsture",
  account: "Mans konts",
};
const icons = {
  map: MapIcon,
  table: Table2,
  stats: ChartColumn,
  exports: Download,
  archive: Archive,
  catalog: SlidersHorizontal,
  users: Users,
  audit: History,
  account: UserRound,
};
function FilterBar({
  f,
  set,
  db,
}: {
  f: Filters;
  set: (x: Filters) => void;
  db: State;
}) {
  const [opened, open] = useState(false);
  const active = Object.entries(f).filter(
    ([k, v]) => k !== "q" && k !== "field" && !!v,
  ).length;
  const select = (key: keyof Filters, title: string, values: string[]) => (
    <label key={key}>
      {title}
      <select
        aria-label={title}
        value={String(f[key])}
        onChange={(e) => set({ ...f, [key]: e.target.value })}
      >
        <option value="">Visi varianti</option>
        {values.map((v) => (
          <option key={v}>{v}</option>
        ))}
      </select>
    </label>
  );
  return (
    <div className="filterwrap">
      <div className="searchrow">
        <div className="search">
          <Search size={17} />
          <input
            aria-label="Meklēt projektus"
            placeholder="Meklēt projektu, adresi vai pasūtītāju…"
            value={f.q}
            onChange={(e) => set({ ...f, q: e.target.value })}
          />
          {f.q && (
            <button
              aria-label="Notīrīt meklēšanu"
              className="iconbtn"
              onClick={() => set({ ...f, q: "" })}
            >
              <X size={14} />
            </button>
          )}
        </div>
        <button
          className={"secondary " + (active ? "chosen" : "")}
          aria-expanded={opened}
          onClick={() => open(!opened)}
        >
          <SlidersHorizontal size={15} />
          Filtri{active ? " (" + active + ")" : ""}
        </button>
      </div>
      {opened && (
        <div className="filters">
          <label>
            Meklēšanas lauks
            <select
              value={f.field}
              onChange={(e) => set({ ...f, field: e.target.value })}
            >
              <option value="">Visi lauki</option>
              {[
                ["name", "Nosaukums"],
                ["address", "Adrese"],
                ["client", "Pasūtītājs"],
                ["id", "ID"],
              ].map(([k, v]) => (
                <option value={k} key={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          {select("region", "Reģions", regions)}
          {select(
            "year",
            "Uzstādīšanas gads",
            [
              ...new Set(
                db.projects.flatMap((p) => (p.year ? [String(p.year)] : [])),
              ),
            ]
              .sort()
              .reverse(),
          )}
          {select("cat", "Kategorija", db.cats)}
          {select("series", "Sērija", db.series)}
          {select(
            "end",
            "Garantijas beigu gads",
            [
              ...new Set(
                db.projects.flatMap((p) =>
                  [p.eq, p.works].filter(Boolean).map((d) => d.slice(0, 4)),
                ),
              ),
            ].sort(),
          )}
          {select("status", "Garantijas statuss", [
            "Spēkā",
            "Drīz beigsies",
            "Beigusies",
            "Nezināma",
          ])}
          <label className="check">
            <input
              type="checkbox"
              checked={f.incomplete}
              onChange={(e) => set({ ...f, incomplete: e.target.checked })}
            />
            Tikai nepilnīgie
          </label>
          <button className="link" onClick={() => set({ ...clearFilters })}>
            Notīrīt filtrus
          </button>
        </div>
      )}
    </div>
  );
}
function Details({
  p,
  edit,
  remove,
  back,
  restore,
  destroy,
}: {
  p: Project;
  edit: () => void;
  remove: () => void;
  back: () => void;
  restore: () => void;
  destroy: () => void;
}) {
  return (
    <Dialog title="Projekta kartīte" close={back}>
      <div className="details-body">
        <div className="eyebrow">
          {p.id}
          {p.archived ? " / ARHĪVS" : ""}
        </div>
        <h2>{p.name}</h2>
        <p className="hint">
          <MapPin size={15} />
          {p.address || "Adrese nav norādīta"}
        </p>
        {p.photo && (
          <img
            className="sitephoto"
            src={p.photo}
            alt={"Kopskats: " + p.name}
          />
        )}
        <dl className="pairs">
          {[
            ["Reģions", p.region],
            ["Uzstādīšanas gads", p.year],
            ["Pasūtītājs", p.client],
            ["Summa bez PVN", money(p.amount)],
            ["Kategorijas", p.cats.join(", ")],
            ["Iekārtu sērijas", p.series.join(", ")],
            [
              "Kartes punkts",
              p.lat !== null && p.lon !== null
                ? p.lat + ", " + p.lon
                : "Nav norādīts",
            ],
          ].map(([k, v]) => (
            <React.Fragment key={k}>
              <dt>{k}</dt>
              <dd>{v || "Nav norādīts"}</dd>
            </React.Fragment>
          ))}
        </dl>
        <h3>Garantijas</h3>
        {[
          ["Iekārtas", p.eq],
          ["Būvdarbi", p.works],
        ].map(([k, v]) => (
          <div className="warranty" key={k}>
            <span>
              {k}
              <small>{dateLV(v)}</small>
            </span>
            <b className={warrantyClass(warranty(v))}>{warranty(v)}</b>
          </div>
        ))}
        {missing(p).length > 0 && (
          <p className="missing">Trūkst: {missing(p).join(", ")}.</p>
        )}
      </div>
      <div className="dialog-foot">
        {p.archived ? (
          <>
            <button className="danger" onClick={destroy}>
              Dzēst neatgriezeniski
            </button>
            <button className="primary" onClick={restore}>
              Atjaunot
            </button>
          </>
        ) : (
          <>
            <button className="secondary" onClick={remove}>
              Arhivēt
            </button>
            <button className="primary" onClick={edit}>
              Labot projektu
            </button>
          </>
        )}
      </div>
    </Dialog>
  );
}
function Catalog({ db, save }: { db: State; save: Save }) {
  const [editing, ed] = useState<{ k: "cats" | "series"; v: string } | null>(
      null,
    ),
    [val, sv] = useState(""),
    [err, se] = useState("");
  return (
    <div className="catalog">
      {(["cats", "series"] as const).map((k) => (
        <section className="panel" key={k}>
          <div className="sect">
            <h2>{k === "cats" ? "Laukumu kategorijas" : "Iekārtu sērijas"}</h2>
            <button
              className="secondary"
              onClick={() => {
                ed({ k, v: "" });
                sv("");
                se("");
              }}
            >
              <Plus size={14} />
              Pievienot
            </button>
          </div>
          {db[k].map((v) => (
            <div className="catalog-row" key={v}>
              <span>{v}</span>
              <button
                className="link"
                onClick={() => {
                  ed({ k, v });
                  sv(v);
                  se("");
                }}
              >
                Pārdēvēt
              </button>
            </div>
          ))}
        </section>
      ))}
      {editing && (
        <Dialog
          title={editing.v ? "Pārdēvēt vērtību" : "Pievienot vērtību"}
          close={() => ed(null)}
        >
          <form
            className="modal-body"
            onSubmit={async (e) => {
              e.preventDefault();
              const n = val.trim(),
                { k, v } = editing;
              if (
                !n ||
                db[k].some(
                  (x) =>
                    x !== v && x.toLocaleLowerCase() === n.toLocaleLowerCase(),
                )
              ) {
                se("Vērtībai jābūt aizpildītai un unikālai.");
                return;
              }
              if (
                await save(
                  {
                    ...db,
                    [k]: v
                      ? db[k].map((x) => (x === v ? n : x))
                      : [...db[k], n],
                    projects: db.projects.map((p) => ({
                      ...p,
                      [k]: p[k].map((x) => (x === v ? n : x)),
                    })),
                  },
                  v ? "Klasifikators pārdēvēts" : "Klasifikators pievienots",
                  k === "cats" ? "Kategorija" : "Sērija",
                  v ? v + " → " + n : n,
                )
              )
                ed(null);
            }}
          >
            <label>
              Nosaukums
              <input
                required
                maxLength={60}
                value={val}
                onChange={(e) => sv(e.target.value)}
              />
            </label>
            {err && <p role="alert">{err}</p>}
            <button className="primary">Saglabāt</button>
          </form>
        </Dialog>
      )}
    </div>
  );
}
function App() {
  const [db, sd] = useState<State>({
      version: 1,
      projects: [],
      users: [],
      events: [],
      cats: [],
      series: [],
    }),
    [session, ss] = useState<string>(""),
    [page, sp] = useState<Page>("map"),
    [f, sf] = useState<Filters>({ ...clearFilters }),
    [menu, sm] = useState(false),
    [collapsed, setCollapsed] = useState(false),
    [selected, sel] = useState(""),
    [detail, det] = useState(""),
    [form, sform] = useState<Project | "new" | null>(null),
    [confirm, cf] = useState<{ p: Project; op: string } | null>(null),
    [msg, notify] = useState(""),
    [listCount, slc] = useState(5),
    [loading, setLoading] = useState(true),
    [busy, setBusy] = useState(false),
    [loadError, setLoadError] = useState("");
  const me = db.users.find((u) => u.id === session && u.active),
    ps = selectProjects(db.projects, f, page === "archive"),
    pdetail = db.projects.find((p) => p.id === detail),
    isAdmin = me?.role === "admin";
  useEffect(() => {
    if (!msg) return;
    const id = setTimeout(() => notify(""), 4500);
    return () => clearTimeout(id);
  }, [msg]);
  const accept = (d: { me: User; state: State }) => {
    sd(d.state);
    ss(d.me.id);
  };
  const refresh = async () => {
    try {
      accept(await api("state"));
      setLoadError("");
    } catch (e: any) {
      if (e.status === 401) {
        ss("");
      } else setLoadError(e.message);
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    void refresh();
  }, []);
  const enter = (d: { me: User; state: State }) => {
    accept(d);
    sp("map");
  };
  const logout = async () => {
    try {
      await api("logout", "POST");
    } catch (e: any) {
      if (e.status !== 401) {
        notify(e.message);
        return;
      }
    }
    ss("");
    sm(false);
    sform(null);
    det("");
    cf(null);
  };
  const save: Save = async (next, action) => {
    if (!me || busy) return false;
    setBusy(true);
    try {
      accept(
        await api("registry", "PUT", {
          revision: db.revision,
          projects: next.projects,
          cats: next.cats,
          series: next.series,
        }),
      );
      notify(action);
      return true;
    } catch (e: any) {
      notify(e.message);
      if (e.status === 401) ss("");
      return false;
    } finally {
      setBusy(false);
    }
  };
  const switchPage = (x: Page) => {
    sp(x);
    sm(false);
    det("");
    slc(5);
  };
  const nav = (x: Page) => {
    const Icon = icons[x];
    return (
      <button
        key={x}
        className={"navitem " + (page === x ? "active" : "")}
        aria-current={page === x ? "page" : undefined}
        title={names[x]}
        aria-label={names[x]}
        onClick={() => switchPage(x)}
      >
        <Icon size={18} />
        <span className="nav-label">{names[x]}</span>
      </button>
    );
  };
  if (loading) return <main className="login">Ielādē reģistru…</main>;
  if (loadError)
    return (
      <main className="login">
        <p role="alert">{loadError}</p>
        <button className="primary" onClick={() => void refresh()}>
          Mēģināt vēlreiz
        </button>
      </main>
    );
  if (!me) return <SignIn enter={enter} />;
  const saveProject = async (p: Project) => {
    const old = db.projects.find((a) => a.id === p.id);
    if (!old) p = { ...p, id: "LR-" + uid().slice(0, 8).toUpperCase() };
    const changes = old
      ? Object.keys(fieldNames)
          .filter(
            (k) =>
              JSON.stringify(p[k as keyof Project]) !==
              JSON.stringify(old[k as keyof Project]),
          )
          .map((k) =>
            k === "photo"
              ? "Kopskata foto: mainīts"
              : fieldNames[k] +
                ": " +
                (String(old[k as keyof Project] ?? "") || "—") +
                " → " +
                (String(p[k as keyof Project] ?? "") || "—"),
          )
          .join("; ")
      : "Pievienots jauns projekts";
    if (
      !(await save(
        {
          ...db,
          projects: old
            ? db.projects.map((a) => (a.id === p.id ? p : a))
            : [p, ...db.projects],
          cats: [...new Set([...db.cats, ...p.cats])],
          series: [...new Set([...db.series, ...p.series])],
        },
        old ? "Projekts labots" : "Projekts izveidots",
        p.id + " " + p.name,
        changes || "Dati nav mainīti",
      ))
    )
      return false;
    sform(null);
    det(p.id);
    sel(p.id);
    return true;
  };
  const action = (p: Project, op: string) => {
    det("");
    cf({ p, op });
  };
  const doAction = async () => {
    if (!confirm) return;
    const { p, op } = confirm;
    if (op === "delete" && !p.archived) return;
    const next =
      op === "delete"
        ? db.projects.filter((x) => x.id !== p.id)
        : db.projects.map((x) =>
            x.id === p.id
              ? {
                  ...x,
                  archived: op === "archive" ? new Date().toISOString() : null,
                }
              : x,
          );
    if (
      await save(
        { ...db, projects: next },
        op === "delete"
          ? "Projekts dzēsts"
          : op === "archive"
            ? "Projekts arhivēts"
            : "Projekts atjaunots",
        p.id + " " + p.name,
        op === "delete"
          ? "Ieraksts neatgriezeniski dzēsts no arhīva"
          : op === "archive"
            ? "Aktīvs → Arhīvā"
            : "Arhīvā → Aktīvs",
      )
    )
      cf(null);
  };
  const table = (
    <div className="table-box">
      <table>
        <thead>
          <tr>
            {[
              "Projekts",
              "Reģions",
              "Gads",
              "Summa bez PVN",
              "Iekārtu garantija",
              "Būvdarbu garantija",
              "",
            ].map((k, i) => (
              <th key={i}>{k}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {ps.map((p) => (
            <tr key={p.id}>
              <td>
                <button className="recordlink" onClick={() => det(p.id)}>
                  {p.name}
                </button>
                <small>{p.id}</small>
              </td>
              <td>{p.region || "—"}</td>
              <td>{p.year ?? "—"}</td>
              <td>{money(p.amount)}</td>
              <td className={warrantyClass(warranty(p.eq))}>
                {warranty(p.eq)}
                <small>{dateLV(p.eq)}</small>
              </td>
              <td className={warrantyClass(warranty(p.works))}>
                {warranty(p.works)}
                <small>{dateLV(p.works)}</small>
              </td>
              <td>
                <button
                  className="iconbtn"
                  aria-label={"Atvērt " + p.name}
                  onClick={() => det(p.id)}
                >
                  <ChevronRight size={17} />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {!ps.length && <p className="empty">Šajā atlasē projektu nav.</p>}
    </div>
  );
  const primary = ["map", "table", "stats", "exports", "archive"] as Page[],
    filters = primary.includes(page);
  const heading =
      page === "map"
        ? "Laukumu reģistrs"
        : page === "table"
          ? "Projektu tabula"
          : names[page],
    sub: Partial<Record<Page, string>> = {
      map: "Pabeigtie laukumi Latvijā",
      table: "Visi atlasītie aktīvie projekti",
      archive: "No aktīvā reģistra izņemtie projekti",
      stats: "Aktīvo projektu dati",
      exports: "Lejupielādes pašreizējai atlasei",
      catalog: "Vienoti nosaukumi projektu ievadei",
      users: "Piekļuve reģistram",
      audit: "Reģistra un kontu izmaiņas",
      account: "Piekļuves iestatījumi",
    };
  return (
    <div className={"app " + (collapsed ? "nav-collapsed" : "")}>
      <header className="mobilebar">
        <button
          className="iconbtn"
          aria-label="Atvērt izvēlni"
          onClick={() => sm(!menu)}
        >
          <Menu />
        </button>
        <b>JMP / Reģistrs</b>
      </header>
      {menu && (
        <button
          className="scrim"
          aria-label="Aizvērt izvēlni"
          onClick={() => sm(false)}
        />
      )}
      <aside className={"sidebar " + (menu ? "open" : "")}>
        <button
          type="button"
          className="sidebar-toggle iconbtn"
          aria-label={collapsed ? "Izvērst sānu paneli" : "Sakļaut sānu paneli"}
          aria-expanded={!collapsed}
          title={collapsed ? "Izvērst sānu paneli" : "Sakļaut sānu paneli"}
          onClick={() => setCollapsed(!collapsed)}
        >
          {collapsed ? (
            <PanelLeftOpen size={19} />
          ) : (
            <PanelLeftClose size={19} />
          )}
        </button>
        <div className="brand">
          <b>
            JMP<span>/</span>
          </b>
          <small>Reģistrs</small>
        </div>
        <div className="navgroup">
          <span>DARBA VIETA</span>
          {primary.map(nav)}
        </div>
        <div className="navgroup">
          <span>PĀRVALDĪBA</span>
          {nav("catalog")}
          {isAdmin && nav("users")}
          {isAdmin && nav("audit")}
          {nav("account")}
        </div>
        <div className="side-bottom">
          <button className="account" aria-label="Atvērt mana konta iestatījumus" title="Mans konts" onClick={() => switchPage("account")}>
            <span className="avatar">{isAdmin ? "DA" : "DD"}</span>
            <span className="account-name">
              {me.name}
              <small>{isAdmin ? "Administrators" : "Darbinieks"}</small>
            </span>
          </button>
          <button
            className="iconbtn"
            aria-label="Izrakstīties"
            title="Izrakstīties"
            onClick={logout}
          >
            <LogOut size={15} />
          </button>
        </div>
      </aside>
      <main className="content">
        <div className="topline">
          <span>
            Darba vieta <ChevronRight size={13} /> <b>{names[page]}</b>
          </span>
          <span className="test-label">
            <button
              className="link"
              onClick={() => void refresh()}
              disabled={busy}
            >
              Atjaunot datus
            </button>
            <i />
            {db.demo ? "Testa dati" : "Lokāls reģistrs"}
          </span>
        </div>
        <div className="pagehead">
          <div>
            <div className="eyebrow">JMP / IEKŠĒJĀ SISTĒMA</div>
            <h1>{heading}</h1>
            <p>{sub[page]}</p>
          </div>
          {(page === "map" || page === "table") && (
            <button className="primary" onClick={() => sform("new")}>
              <Plus size={17} />
              Jauns projekts
            </button>
          )}
        </div>
        {filters && (
          <FilterBar
            f={f}
            set={(x) => {
              sf(x);
              slc(5);
            }}
            db={db}
          />
        )}
        {page === "map" && (
          <section className="map-layout">
            <div className="map-main">
              <div className="map-heading">
                <span>
                  <MapIcon size={16} />
                  Latvijas karte
                </span>
                <small>
                  {
                    ps.filter(
                      (p) =>
                        p.lat !== null &&
                        p.lon !== null &&
                        insideLatvia(p.lon, p.lat),
                    ).length
                  }{" "}
                  punkti
                </small>
              </div>
              <RegistryMap
                projects={ps}
                selected={selected}
                onSelect={(p) => {
                  sel(p.id);
                  det(p.id);
                }}
              />
              <div className="map-legend">
                <span>
                  <i />
                  Pabeigts laukums
                </span>
                <small>LV / WGS 84</small>
              </div>
            </div>
            <div className="results">
              <div className="results-head">
                <small>ATLASĪTIE IERAKSTI</small>
                <h2>
                  Projekti <em>{ps.length}</em>
                </h2>
              </div>
              {ps.slice(0, listCount).map((p) => (
                <button
                  className="result"
                  key={p.id}
                  onClick={() => {
                    sel(p.id);
                    det(p.id);
                  }}
                >
                  <span>
                    {p.id} <i>/</i> {p.year ?? "—"}
                  </span>
                  <b>{p.name}</b>
                  <small>
                    <MapPin size={12} />
                    {p.address.split(",")[0] || "Nav adreses"}
                  </small>
                  <ChevronRight className="result-arrow" size={16} />
                </button>
              ))}
              {ps.length > listCount ? (
                <button className="more" onClick={() => slc(listCount + 5)}>
                  Rādīt vēl ({ps.length - listCount}) <ChevronRight size={13} />
                </button>
              ) : !ps.length ? (
                <p className="empty">Nav atrastu projektu.</p>
              ) : null}
            </div>
          </section>
        )}
        {(page === "table" || page === "archive") && table}
        {page === "stats" && <Stats ps={ps} />}
        {page === "exports" && <Exports ps={ps} />}
        {page === "catalog" && <Catalog db={db} save={save} />}
        {(page === "users" || page === "audit" || page === "account") && (
          <Admin
            key={page}
            db={db}
            me={me}
            accept={accept}
            logout={() => {
              ss("");
              sp("map");
            }}
            page={page}
          />
        )}
        <footer>
          {db.demo ? "Sintētiski testa dati. " : ""}Izmaiņas saglabājas servera
          datubāzē.
        </footer>
      </main>
      {form && (
        <EditForm
          old={form === "new" ? undefined : form}
          db={db}
          close={() => sform(null)}
          onSave={saveProject}
        />
      )}
      {pdetail && !form && (
        <Details
          p={pdetail}
          back={() => det("")}
          edit={() => {
            det("");
            sform(pdetail);
          }}
          remove={() => action(pdetail, "archive")}
          restore={() => action(pdetail, "restore")}
          destroy={() => action(pdetail, "delete")}
        />
      )}
      {confirm && (
        <Dialog
          title={
            confirm.op === "delete"
              ? "Neatgriezeniski dzēst projektu?"
              : confirm.op === "archive"
                ? "Arhivēt projektu?"
                : "Atjaunot projektu?"
          }
          close={() => {
            det(confirm.p.id);
            cf(null);
          }}
        >
          <div className="modal-body">
            <b>{confirm.p.name}</b>
            <p>
              {confirm.op === "delete"
                ? "Ierakstu un tā foto vairs nevarēs atjaunot. Audita notikums saglabāsies."
                : confirm.op === "archive"
                  ? "Projekts vairs nebūs aktīvajā kartē un tabulā. To var atjaunot no arhīva."
                  : "Projekts atkal parādīsies aktīvajā reģistrā."}
            </p>
          </div>
          <div className="dialog-foot">
            <button
              className="secondary"
              onClick={() => {
                det(confirm.p.id);
                cf(null);
              }}
            >
              Atcelt
            </button>
            <button
              className={confirm.op === "delete" ? "danger" : "primary"}
              onClick={doAction}
            >
              {confirm.op === "delete"
                ? "Jā, dzēst neatgriezeniski"
                : "Apstiprināt"}
            </button>
          </div>
        </Dialog>
      )}
      {msg && (
        <div className="toast" role="status">
          {msg}
        </div>
      )}
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
