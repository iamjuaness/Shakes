// NUC-03: the app does not depend on the tools. The tools depend on the app.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const src = new URL("./", import.meta.url);
const deTools = (readdirSync(src, { recursive: true }) as string[]).filter((f) => /\.tsx?$/.test(f) && !f.endsWith(".test.ts"))
  .flatMap((f) => [...readFileSync(new URL(f.replaceAll("\\", "/"), src), "utf8").matchAll(/(?:from|import\()\s*"([^"]*\/plugins\/[^"]*)"/g)].map((m) => `${f}: ${m[1]}`));
assert.deepEqual(deTools.filter((x) => !x.endsWith("/plugins/index")), [], "un archivo de src/ importa de plugins/ algo que no es el catálogo");
assert.ok(deTools.length > 0, "la prueba no encuentra ni el catálogo: revisa la expresión");
console.log("arquitectura: ok");
