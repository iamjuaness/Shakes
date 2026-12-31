// NUC-03: the app does not depend on the tools. The tools depend on the app.
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";

const src = new URL("./", import.meta.url);
const deTools = (readdirSync(src, { recursive: true }) as string[]).filter((f) => /\.tsx?$/.test(f) && !f.endsWith(".test.ts"))
  .flatMap((f) => [...readFileSync(new URL(f.replaceAll("\\", "/"), src), "utf8").matchAll(/(?:from|import\()\s*"([^"]*\/plugins\/[^"]*)"/g)].map((m) => `${f}: ${m[1]}`));
assert.deepEqual(deTools.filter((x) => !x.endsWith("/plugins/index")), [], "un archivo de src/ importa de plugins/ algo que no es el catálogo");
assert.ok(deTools.length > 0, "la prueba no encuentra ni el catálogo: revisa la expresión");

// NUC-05: each file that the technical documents name exists. A name without a folder (`x.ts`) and a pattern are not checked.
const raiz = new URL("../", import.meta.url), leer = (f: string) => readFileSync(new URL(f, raiz), "utf8");
const DOCS = ["architecture/current-state", "architecture/domain-map", "security/threat-model", "prueba-escritorio", "prueba-accesibilidad", "recuperacion", "formato-shks"].map((n) => `docs/${n}.md`);
const citados = DOCS.flatMap((d) => [...leer(d).matchAll(/`(?:node )?((?:src|plugins|docs|scripts|public|ejemplos|src-tauri|\.github)\/[^`\s*<>{}:]*)/g)].map((m) => [d, m[1]]));
assert.ok(citados.length > 100, `${citados.length}`);
assert.deepEqual(citados.filter(([, f]) => !existsSync(new URL(f, raiz))).map((x) => x.join(": ")), [], "a document names a file that does not exist");

// PRI-01: the desktop does not run text as code, and no image comes from the internet. Each address outside is on the list.
const csp = JSON.parse(leer("src-tauri/tauri.conf.json")).app.security.csp as string, de = (k: string) => csp.split(";").map((x) => x.trim()).find((x) => x.startsWith(k + " "))!.split(" ").slice(1);
assert.ok(!/unsafe-eval|\shttps?:(?:\s|;)/.test(csp), csp);
assert.deepEqual([de("script-src"), de("img-src")], [["'self'"], ["'self'", "data:", "blob:"]]);
assert.deepEqual(de("connect-src").filter((x) => x.startsWith("https:")), ["https://api.github.com", "https://github.com", "https://*.githubusercontent.com", "https://cdn.jsdelivr.net", "https://api.crossref.org"]);
// S1: since macOS 15 the menu of the right button does not open an app with no signature of Apple. Each guide says where the button is.
for (const f of ["README.md", "docs/index.html", "docs/tutoriales.html"]) {
  const s = leer(f);
  assert.ok(s.includes("Privacidad y seguridad") && s.includes("Abrir igualmente"), f);
  for (const l of s.split("\n").filter((x) => /clic derecho[^<*]*→ Abrir/.test(x) && /Mac|Apple|Aplicaciones/.test(x))) assert.ok(l.includes("macOS 14"), `${f}: ${l}`);
}
console.log("arquitectura: ok");
