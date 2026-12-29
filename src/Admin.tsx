import { useState } from "react";
import { Dialog } from "./Form";
import { demoCode, uid, type User, type State } from "./model";
export type Save = (
  next: State,
  action: string,
  entity: string,
  changes: string,
) => boolean;
export function Admin({
  db,
  me,
  save,
  page,
}: {
  db: State;
  me: User;
  save: Save;
  page: "users" | "audit" | "account";
}) {
  const [modal, sm] = useState<string | null>(null),
    [name, sn] = useState(""),
    [login, sl] = useState(""),
    [code, sc] = useState(""),
    [err, se] = useState(""),
    [q, sq] = useState(""),
    [actor, sa] = useState("");
  const open = (id: string) => {
    sm(id);
    sc("");
    se("");
    sn("");
    sl("");
  };
  const admin = me.role === "admin";
  if (page !== "account" && !admin)
    return <p>Pieejams tikai administratoram.</p>;
  if (page === "audit") {
    const rows = db.events.filter(
      (e) =>
        (!actor || e.actor === actor) &&
        [e.action, e.entity, e.changes, e.actor]
          .join(" ")
          .toLowerCase()
          .includes(q.toLowerCase()),
    );
    return (
      <>
        <div className="toolbar">
          <input
            aria-label="Meklēt auditā"
            placeholder="Meklēt darbību vai izmaiņas…"
            value={q}
            onChange={(e) => sq(e.target.value)}
          />
          <select
            aria-label="Filtrēt pēc lietotāja"
            value={actor}
            onChange={(e) => sa(e.target.value)}
          >
            <option value="">Visi lietotāji</option>
            {[...new Set(db.events.map((e) => e.actor))].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </div>
        <div className="table-box">
          <table>
            <thead>
              <tr>
                {["Laiks", "Lietotājs", "Darbība", "Objekts", "Izmaiņas"].map(
                  (x) => (
                    <th key={x}>{x}</th>
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {rows.map((e) => (
                <tr key={e.id}>
                  <td>{new Date(e.time).toLocaleString("lv-LV")}</td>
                  <td>{e.actor}</td>
                  <td>{e.action}</td>
                  <td>{e.entity}</td>
                  <td>{e.changes}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!rows.length && <p className="empty">Nav atbilstošu notikumu.</p>}
        </div>
      </>
    );
  }
  const target = db.users.find((u) => u.id === modal);
  return (
    <>
      <div className="section-lead">
        <div>
          <h2>{page === "account" ? me.name : "Darbinieku konti"}</h2>
          <p>
            {page === "account"
              ? "Šī ir vietējā testa sesija. Nelieto īstu paroli."
              : "Publiska reģistrācija nav pieejama."}
          </p>
        </div>
        {page === "users" && (
          <button className="primary" onClick={() => open("new")}>
            Izveidot kontu
          </button>
        )}
      </div>
      {page === "account" ? (
        <button className="secondary" onClick={() => open(me.id)}>
          Mainīt testa paroli
        </button>
      ) : (
        <div className="table-box">
          <table>
            <thead>
              <tr>
                {["Vārds", "Lietotājvārds", "Loma", "Statuss", "Darbības"].map(
                  (x) => (
                    <th key={x}>{x}</th>
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {db.users.map((u) => (
                <tr key={u.id}>
                  <td>
                    <b>{u.name}</b>
                  </td>
                  <td>{u.login}</td>
                  <td>
                    {u.role === "admin" ? "Administrators" : "Darbinieks"}
                  </td>
                  <td>{u.active ? "Aktīvs" : "Deaktivizēts"}</td>
                  <td>
                    <button className="link" onClick={() => open(u.id)}>
                      Atiestatīt paroli
                    </button>
                    {u.id !== me.id && (
                      <button
                        className="link"
                        onClick={() => open("state:" + u.id)}
                      >
                        {u.active ? "Deaktivizēt" : "Aktivizēt"}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {modal && (
        <Dialog
          title={
            code
              ? "Testa piekļuves kods"
              : modal === "new"
                ? "Jauns darbinieka konts"
                : modal.startsWith("state:")
                  ? "Mainīt konta statusu"
                  : "Jauna testa parole"
          }
          close={() => sm(null)}
        >
          {code ? (
            <div className="modal-body">
              <p>Šis ģenerētais kods der tikai šajā pārlūkā.</p>
              <code>{code}</code>
              <p>
                <button className="primary" onClick={() => sm(null)}>
                  Gatavs
                </button>
              </p>
            </div>
          ) : modal.startsWith("state:") ? (
            <div className="modal-body">
              <p>
                Vai mainīt lietotāja{" "}
                {db.users.find((u) => u.id === modal.slice(6))?.name} piekļuvi?
              </p>
              <button
                className="primary"
                onClick={() => {
                  const u = db.users.find((u) => u.id === modal.slice(6))!;
                  if (
                    admin &&
                    u.id !== me.id &&
                    save(
                      {
                        ...db,
                        users: db.users.map((x) =>
                          x.id === u.id ? { ...x, active: !x.active } : x,
                        ),
                      },
                      u.active ? "Konts deaktivizēts" : "Konts aktivizēts",
                      u.name,
                      "Mainīts piekļuves statuss",
                    )
                  )
                    sm(null);
                }}
              >
                Apstiprināt
              </button>
            </div>
          ) : (
            <form
              className="modal-body"
              onSubmit={(e) => {
                e.preventDefault();
                if (
                  modal === "new" &&
                  (!admin ||
                    !name.trim() ||
                    db.users.some(
                      (x) =>
                        x.login.toLowerCase() === login.trim().toLowerCase(),
                    ))
                ) {
                  se("Norādi vārdu un unikālu lietotājvārdu.");
                  return;
                }
                if (
                  modal !== "new" &&
                  (!target || (!admin && target.id !== me.id))
                )
                  return;
                const c = demoCode();
                const u =
                  modal === "new"
                    ? {
                        id: uid(),
                        name: name.trim(),
                        login: login.trim().toLowerCase(),
                        active: true,
                        role: "employee" as const,
                        demoCode: c,
                      }
                    : { ...(target as User), demoCode: c };
                if (
                  save(
                    {
                      ...db,
                      users:
                        modal === "new"
                          ? [...db.users, u]
                          : db.users.map((x) => (x.id === u.id ? u : x)),
                    },
                    modal === "new"
                      ? "Konts izveidots"
                      : "Nomainīta testa parole",
                    u.name,
                    modal === "new"
                      ? "Pievienots darbinieks"
                      : "Izsniegts jauns testa kods",
                  )
                )
                  sc(c);
              }}
            >
              {modal === "new" ? (
                <>
                  <label>
                    Vārds
                    <input
                      required
                      maxLength={70}
                      value={name}
                      onChange={(e) => sn(e.target.value)}
                    />
                  </label>
                  <label>
                    Lietotājvārds
                    <input
                      required
                      pattern="[a-zA-Z0-9._]{2,40}"
                      value={login}
                      onChange={(e) => sl(e.target.value)}
                    />
                  </label>
                </>
              ) : (
                <p>
                  Iepriekšējais testa kods vairs nedarbosies. Konts:{" "}
                  {target?.name}.
                </p>
              )}
              <p className="quiet">
                Demonstrācija ģenerē tikai testa kodus. Īstu paroli neievadi.
              </p>
              {err && <p role="alert">{err}</p>}
              <button className="primary">
                {modal === "new" ? "Izveidot" : "Ģenerēt jaunu kodu"}
              </button>
            </form>
          )}
        </Dialog>
      )}
    </>
  );
}
export function SignIn({ db, enter }: { db: State; enter: (u: User) => void }) {
  const [login, sl] = useState(""),
    [code, sc] = useState(""),
    [err, se] = useState("");
  return (
    <main className="login">
      <div className="brand">
        <b>
          JMP<span>/</span>
        </b>
        <small>Reģistrs</small>
      </div>
      <h1>Darbinieku ieeja</h1>
      <p>Lokāls demonstrācijas režīms. Ievadi tikai testa konta datus.</p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const u = db.users.find(
            (u) => u.active && u.login === login.trim() && u.demoCode === code,
          );
          if (u) enter(u);
          else se("Nepareizs testa kods vai neaktīvs konts.");
        }}
      >
        <label>
          Lietotājvārds
          <input
            autoComplete="off"
            required
            value={login}
            onChange={(e) => sl(e.target.value)}
          />
        </label>
        <label>
          Testa kods
          <input
            type="password"
            autoComplete="off"
            required
            value={code}
            onChange={(e) => sc(e.target.value)}
          />
        </label>
        {err && <p role="alert">{err}</p>}
        <button className="primary">Ienākt</button>
      </form>
      <details>
        <summary>Sākotnējie demo konti</summary>
        <p>
          admin / DEMO-ADMIN
          <br />
          darbinieks / DEMO-TEAM
        </p>
        <p>Pēc koda maiņas izmanto jauno kodu.</p>
      </details>
    </main>
  );
}
