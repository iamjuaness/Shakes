// PLU-04: what each manifest says is what its tool does. `tsc` checks the type of the manifest; this test checks it against the code.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { Manifiesto } from "./types.ts";
import { TOOL_ICONS } from "../../src/toolIcons.ts";
import { GRUPOS } from "../../src/progreso.ts";

// How the code uses each permission.
const USO: Record<Manifiesto["permisos"][number], RegExp> = {
  leer: /\b(?:h|host(?:\(\))?)\.(?:project|scope|cards|current)\b/,
  texto: /\.setTexto\(/, datos: /\.setDatos\(/, fichas: /\.(?:addCard|patchCard)\(/,
  red: /\bdiccionario\(|\bfetch\((?!"tesauro-es\.txt"\))/, // the thesaurus is a file of the app
  archivos: /comun\/guardar"|show(?:Open|Save)FilePicker|showDirectoryPicker/,
};
const textos = readFileSync(new URL("../../src/i18n.ts", import.meta.url), "utf8");
const dir = new URL("./", import.meta.url), claves = new Map<string, string>();
const carpetas = readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
assert.ok(carpetas.length >= 32);
for (const id of carpetas) {
  const m: Manifiesto = (await import(`./${id}/manifiesto.ts`)).default, archivos = readdirSync(new URL(id + "/", dir)).filter((f) => /\.tsx?$/.test(f) && f !== "manifiesto.ts");
  const codigo = archivos.map((f) => readFileSync(new URL(`${id}/${f}`, dir), "utf8")).join("\n"), index = archivos.filter((f) => /^index\.tsx?$/.test(f));
  assert.equal(m.id, id, `${id}: el id es el nombre de la carpeta`);
  assert.ok(index.length === 1 && /^export default \{/m.test(readFileSync(new URL(`${id}/${index[0]}`, dir), "utf8")), `${id}: un index que exporta la herramienta por defecto`);
  assert.match(m.version, /^\d+\.\d+\.\d+$/);
  for (const x of [m.nombre, m.descripcion]) assert.ok(x.es.trim() && x.en.trim(), `${id}: falta un texto en es o en`);
  assert.ok(m.formatos === undefined || m.formatos.length, `${id}: sin formatos no se vería nunca`);
  for (const [p, re] of Object.entries(USO)) assert.equal(m.permisos.includes(p as "leer"), re.test(codigo), `${id}: el permiso «${p}» ${re.test(codigo) ? "falta en el manifiesto" : "sobra en el manifiesto"}`);
  assert.ok(!/\bsetProject\b/.test(codigo), `${id}: una herramienta no cambia el proyecto entero`);
  if (m.permisos.includes("datos")) { const k = m.clave ?? id; assert.ok(!claves.has(k), `${id} y ${claves.get(k)} escriben en ext.${k}`); claves.set(k, id); }
  assert.ok(TOOL_ICONS[id], `${id}: sin icono`);
  for (const [, l] of codigo.matchAll(/\blabel: "([^"]+)",\s*(?:exporta|(?:async )?run)/g)) assert.ok(textos.includes(`"a.${l}":`), `${id}: la acción «${l}» no tiene texto en inglés`);
  const g = GRUPOS.find((x) => x.tools.includes(id));
  if (g) assert.equal(g.modo, m.zona, `${id}: su grupo del menú es de otro espacio`);
}
assert.deepEqual(GRUPOS.flatMap((g) => g.tools).filter((x) => !carpetas.includes(x)), [], "el menú nombra una herramienta que no existe");
assert.deepEqual(Object.keys(TOOL_ICONS).filter((x) => !carpetas.includes(x)), [], "un icono sin herramienta");
console.log(`manifiestos ok (${carpetas.length})`);

// The example of docs/plugins-oficiales.md compiles with the contract of today. The files are only in memory.
{
  const { default: ts } = await import("typescript"), raiz = new URL("../../", import.meta.url), ruta = (r: string) => fileURLToPath(new URL(r, raiz)).replaceAll("\\", "/");
  const guia = readFileSync(new URL("docs/plugins-oficiales.md", raiz), "utf8").replaceAll("\r\n", "\n");
  const ejemplo = new Map([...guia.matchAll(/^`(plugins\/[^`]+)`\n\n```tsx?\n([\s\S]*?)^```/gm)].map(([, r, codigo]) => [ruta(r), codigo]));
  assert.equal(ejemplo.size, 2, "la guía tiene el manifiesto y el código");
  const { options } = ts.parseJsonConfigFileContent(ts.readConfigFile(ruta("tsconfig.json"), ts.sys.readFile).config, ts.sys, ruta("."));
  const host = ts.createCompilerHost(options), { getSourceFile, fileExists, readFile } = host;
  host.fileExists = (f) => ejemplo.has(f) || fileExists(f);
  host.readFile = (f) => ejemplo.get(f) ?? readFile(f);
  host.getSourceFile = (f, v) => (ejemplo.has(f) ? ts.createSourceFile(f, ejemplo.get(f)!, v) : getSourceFile(f, v));
  const programa = ts.createProgram([...ejemplo.keys(), ruta("src/vite-env.d.ts")].filter((f) => host.fileExists(f)), options, host);
  const fallos = [...ejemplo.keys()].flatMap((f) => { const x = programa.getSourceFile(f); return [...programa.getSyntacticDiagnostics(x), ...programa.getSemanticDiagnostics(x)]; });
  assert.deepEqual(fallos.map((d) => ts.flattenDiagnosticMessageText(d.messageText, " ")), []);
  console.log("ejemplo de la guía ok");
}
