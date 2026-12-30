import { useState } from "react";
import { Dialog } from "./Form";
import { api } from "./api";
import type { State, User } from "./model";
export type Save = (
  next: State,
  action: string,
  entity: string,
  changes: string,
) => Promise<boolean>;
type Data = { state: State; me: User };
export function SignIn({ enter }: { enter: (d: Data) => void }) {
  const [login, sl] = useState(""),
    [password, sp] = useState(""),
    [error, se] = useState(""),
    [busy, sb] = useState(false);
  return (
    <main className="login">
      <div className="brand">
        <b>
          JMP<span>/</span>
        </b>
        <small>Reģistrs</small>
      </div>
      <h1>Darbinieku ieeja</h1>
      <p>Ienāc ar administratora izveidoto kontu.</p>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          sb(true);
          se("");
          try {
            enter(await api("login", "POST", { login, password }));
          } catch (e: any) {
            se(e.message);
          } finally {
            sb(false);
            sp("");
          }
        }}
      >
        <label>
          Lietotājvārds
          <input
            autoComplete="username"
            required
            value={login}
            onChange={(e) => sl(e.target.value)}
          />
        </label>
        <label>
          Parole
          <input
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => sp(e.target.value)}
          />
        </label>
        {error && <p role="alert">{error}</p>}
        <button disabled={busy} className="primary">
          Ienākt
        </button>
      </form>
    </main>
  );
}
export function Admin({
  db,
  me,
  accept,
  logout,
  page,
}: {
  db: State;
  me: User;
  accept: (d: Data) => void;
  logout: () => void;
  page: "users" | "audit" | "account";
}) {
  const [modal, sm] = useState<{ action: string; id?: string } | null>(null),
    [name, sn] = useState(""),
    [login, sl] = useState(""),
    [current, sc] = useState(""),
    [password, sp] = useState(""),
    [confirmation, setConfirmation] = useState(""),
    [temp, st] = useState(""),
    [error, se] = useState(""),
    [query, sq] = useState(""),
    [actor, sa] = useState(""),
    [busy, sb] = useState(false);
  const open = (action: string, id?: string) => {
    sm({ action, id });
    sn("");
    sl("");
    sc("");
    sp("");
    setConfirmation("");
    st("");
    se("");
  };
  if (page !== "account" && me.role !== "admin")
    return <p>Pieejams tikai administratoram.</p>;
  if (page === "audit") {
    const rows = db.events.filter(
      (e) =>
        (!actor || (e.actor_id || e.actor) === actor) &&
        [e.action, e.entity, e.changes, e.actor]
          .join(" ")
          .toLowerCase()
          .includes(query.toLowerCase()),
    );
    return (
      <>
        <div className="toolbar">
          <input
            aria-label="Meklēt auditā"
            placeholder="Meklēt darbību vai izmaiņas…"
            value={query}
            onChange={(e) => sq(e.target.value)}
          />
          <select
            aria-label="Filtrēt pēc lietotāja"
            value={actor}
            onChange={(e) => sa(e.target.value)}
          >
            <option value="">Visi lietotāji</option>
            {[
              ...new Map(
                [...db.events]
                  .reverse()
                  .map((e) => [e.actor_id || e.actor, e.actor]),
              ).entries(),
            ].map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
          <a
            className="secondary"
            href={
              "/api/audit.csv?" +
              new URLSearchParams({
                ...(db.events.some((e) => e.actor_id === actor)
                  ? { actorId: actor }
                  : { actor }),
                q: query,
              }).toString()
            }
            download="JMP-audits.csv"
          >
            Eksportēt CSV ({rows.length})
          </a>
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
                  <td style={{ overflowWrap: "anywhere", maxWidth: 500 }}>
                    {e.changes}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!rows.length && <p className="empty">Nav atbilstošu notikumu.</p>}
        </div>
      </>
    );
  }
  const target = db.users.find((u) => u.id === modal?.id);
  async function submit() {
    if (!modal || busy) return;
    if (modal.action === "own" && password !== confirmation) {
      se("Jaunās paroles nesakrīt.");
      return;
    }
    sb(true);
    se("");
    try {
      if (modal.action === "own" || modal.action === "own-login") {
        await api(
          "account",
          "POST",
          modal.action === "own" ? { current, password } : { current, login },
        );
        sm(null);
        logout();
        return;
      }
      const out =
        modal.action === "new"
          ? await api("users", "POST", { login, name })
          : await api("user-action", "POST", {
              action: modal.action,
              id: modal.id,
              current,
              login,
            });
      accept(out);
      if (out.password) st(out.password);
      else sm(null);
    } catch (e: any) {
      se(e.message);
      if (e.status === 401) logout();
    } finally {
      sb(false);
      sp("");
      setConfirmation("");
      sc("");
    }
  }
  return (
    <>
      <div className="section-lead">
        <div>
          <h2>{page === "account" ? me.name : "Darbinieku konti"}</h2>
          <p>
            {page === "account"
              ? "Lietotājvārds: " +
                me.login +
                ". Mainot lietotājvārdu vai paroli, būs jāpieslēdzas no jauna."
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
        <div className="toolbar">
          <button className="secondary" onClick={() => open("own")}>
            Mainīt paroli
          </button>
          <button
            className="secondary"
            onClick={() => {
              open("own-login");
              sl(me.login);
            }}
          >
            Mainīt lietotājvārdu
          </button>
        </div>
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
                    {u.id === me.id ? (
                      <button className="link" onClick={() => open("own")}>
                        Mainīt savu paroli
                      </button>
                    ) : (
                      <>
                        <button
                          className="link"
                          onClick={() => {
                            open("rename", u.id);
                            sl(u.login);
                          }}
                        >
                          Mainīt lietotājvārdu
                        </button>
                        <button
                          className="link"
                          onClick={() => open("reset", u.id)}
                        >
                          Atiestatīt paroli
                        </button>
                        <button
                          className="link"
                          onClick={() => open("toggle", u.id)}
                        >
                          {u.active ? "Deaktivizēt" : "Aktivizēt"}
                        </button>
                      </>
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
            temp
              ? "Pagaidu parole"
              : modal.action === "new"
                ? "Jauns darbinieka konts"
                : modal.action === "own"
                  ? "Mainīt paroli"
                  : ["rename", "own-login"].includes(modal.action)
                    ? "Mainīt lietotājvārdu"
                    : modal.action === "reset"
                      ? "Atiestatīt paroli"
                      : "Mainīt konta statusu"
          }
          close={() => {
            sm(null);
            st("");
            sc("");
            sp("");
            setConfirmation("");
          }}
        >
          {temp ? (
            <div className="modal-body">
              <p>
                Nodod šo paroli darbiniekam drošā veidā. Tā vairs netiks rādīta.
                Pēc ieiešanas darbinieks to var nomainīt.
              </p>
              <code style={{ overflowWrap: "anywhere" }}>{temp}</code>
              <p>
                <button
                  className="primary"
                  onClick={() => {
                    sm(null);
                    st("");
                  }}
                >
                  Gatavs
                </button>
              </p>
            </div>
          ) : (
            <form
              className="modal-body"
              onSubmit={(e) => {
                e.preventDefault();
                void submit();
              }}
            >
              {modal.action === "new" ? (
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
                      pattern={"[a-zA-Z0-9._-]{2,40}".replace("-", "\\-")}
                      value={login}
                      onChange={(e) => sl(e.target.value)}
                    />
                  </label>
                </>
              ) : modal.action === "own" ? (
                <>
                  <label>
                    Pašreizējā parole
                    <input
                      required
                      autoComplete="current-password"
                      type="password"
                      value={current}
                      onChange={(e) => sc(e.target.value)}
                    />
                  </label>
                  <label>
                    Jaunā parole (vismaz 12 rakstzīmes)
                    <input
                      required
                      type="password"
                      autoComplete="new-password"
                      minLength={12}
                      maxLength={256}
                      value={password}
                      onChange={(e) => sp(e.target.value)}
                    />
                  </label>
                  <label>
                    Atkārto jauno paroli
                    <input
                      required
                      type="password"
                      autoComplete="new-password"
                      minLength={12}
                      maxLength={256}
                      value={confirmation}
                      onChange={(e) => setConfirmation(e.target.value)}
                    />
                  </label>
                  <p>Pēc saglabāšanas jāienāk ar jauno paroli. Visas šī konta sesijas tiks atsauktas.</p>
                </>
              ) : modal.action === "own-login" || modal.action === "rename" ? (
                <>
                  {target && <p>{target.name}</p>}
                  <label>
                    Jaunais lietotājvārds
                    <input
                      required
                      value={login}
                      autoComplete="username"
                      maxLength={40}
                      pattern={"[a-zA-Z0-9._-]{2,40}".replace("-", "\\-")}
                      onChange={(e) => sl(e.target.value)}
                    />
                  </label>
                  <label>
                    Pašreizējā parole
                    <input
                      required
                      autoComplete="current-password"
                      type="password"
                      value={current}
                      onChange={(e) => sc(e.target.value)}
                    />
                  </label>
                  <p>Pēc saglabāšanas šī konta sesijas tiks atsauktas.</p>
                </>
              ) : (
                <>
                  <p>
                    {target?.name}:{" "}
                    {modal.action === "reset"
                      ? "iepriekšējā parole un sesijas pārstās darboties."
                      : "Vai mainīt piekļuves statusu?"}
                  </p>
                  {modal.action === "reset" && (
                    <label>
                      Pašreizējā parole
                      <input
                        required
                        autoComplete="current-password"
                        type="password"
                        value={current}
                        onChange={(e) => sc(e.target.value)}
                      />
                    </label>
                  )}
                </>
              )}
              {error && <p role="alert">{error}</p>}
              <button className="primary" disabled={busy}>
                {modal.action === "new"
                  ? "Izveidot"
                  : modal.action === "own"
                    ? "Saglabāt paroli"
                    : "Apstiprināt"}
              </button>
            </form>
          )}
        </Dialog>
      )}
    </>
  );
}
