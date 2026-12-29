export async function api(path: string, method = "GET", value?: unknown) {
  const r = await fetch("/api/" + path, {
    method,
    headers: method === "GET" ? {} : { "Content-Type": "application/json" },
    ...(method === "GET" ? {} : { body: JSON.stringify(value ?? {}) }),
    credentials: "same-origin",
    cache: "no-store",
  });
  const data = await r.json();
  if (!r.ok)
    throw Object.assign(new Error(data.error || "Servera kļūda"), {
      status: r.status,
    });
  return data;
}
