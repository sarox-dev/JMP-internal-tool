import { readFile, writeFile } from "node:fs/promises";
// Create a self-contained offline preview from our own Vite bundle: no external fonts or scripts.
const dir = new URL("../dist/", import.meta.url),
  file = async (path) => readFile(new URL(path, dir), "utf8");
let html = await file("index.html");
const js = html.match(/<script[^>]+src="([^"]+)"[^>]*><\/script>/),
  css = html.match(/<link[^>]+href="([^"]+\.css)"[^>]*>/);
if (!js || !css) throw new Error("Expected single Vite bundle");
const source = await file(js[1].replace(/^\//, "")),
  style = await file(css[1].replace(/^\//, ""));
html = html
  .replace(js[0], "")
  .replace(css[0], () => "<style>" + style + "</style>")
  .replace(
    "</body>",
    () =>
      '<script type="module">' +
      source.replace(/<\/script/gi, "<\\/script") +
      "</script></body>",
  );
await writeFile(new URL("JMP-prieksskatijums.html", dir), html);
