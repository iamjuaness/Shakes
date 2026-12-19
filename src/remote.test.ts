// Ejecutar: node src/remote.test.ts
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { fetchCode, pluginPaths, sha256 } from "./remote.ts";
import { LOCK } from "./pluginsLock.ts";

const b = (path: string, type = "blob") => ({ path, type });
assert.deepEqual(
  pluginPaths([b("plugins/temas/a.json"), b("plugins/herramientas/x/plugin.json"), b("plugins/estructuras/e.json"), b("plugins/index.ts"), b("package.json"), b("plugins/temas", "tree"), b("src/plugins/temas/z.json")]),
  ["plugins/temas/a.json", "plugins/herramientas/x/plugin.json", "plugins/estructuras/e.json"],
);

// El sello de cada main.js del repositorio coincide con su archivo (si no: npm run plugins).
const mains = readdirSync("plugins/herramientas", { withFileTypes: true }).filter((d) => d.isDirectory() && existsSync(`plugins/herramientas/${d.name}/main.js`)).map((d) => `herramientas/${d.name}/main.js`);
assert.deepEqual(Object.keys(LOCK).sort(), mains.sort(), "falta o sobra un sello: ejecuta npm run plugins");
for (const k of mains) assert.equal(LOCK[k], createHash("sha256").update(readFileSync(`plugins/${k}`)).digest("hex"), `sello distinto: ${k}`);

// fetchCode: acepta el código sellado y rechaza el cambiado o el que no tiene sello.
const codigo = new TextEncoder().encode("exports.x = 1;");
const base = "https://raw.githubusercontent.com/iamjuaness/Shakes/master/plugins/herramientas/p";
const antes = globalThis.fetch;
globalThis.fetch = (async () => ({ ok: true, arrayBuffer: async () => codigo.buffer })) as any;
const sello = await sha256(codigo.buffer as ArrayBuffer);
assert.equal(await fetchCode(base, "main.js", { "herramientas/p/main.js": sello }), "exports.x = 1;");
await assert.rejects(fetchCode(base, "main.js", { "herramientas/p/main.js": "0".repeat(64) }), /no coincide/);
await assert.rejects(fetchCode(base, "main.js", {}), /sin verificar/);
globalThis.fetch = antes;
console.log("remote ok");
