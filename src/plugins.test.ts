// Ejecutar: node src/plugins.test.ts
import assert from "node:assert/strict";
import { activeTheme, allSceneTemplates, allStructures, encender, install, parsePlugin, ponerAlDia, themeCss, uninstall } from "./plugins.ts";

assert.equal(typeof parsePlugin({}), "string", "sin manifiesto válido");
assert.equal(typeof parsePlugin({ shakes: 1, id: "Mal Id", name: "x", themes: [] }), "string", "id inválido");
assert.equal(typeof parsePlugin({ shakes: 1, id: "vacio", name: "Vacío" }), "string", "sin aportes");
assert.equal(typeof parsePlugin({ shakes: 1, id: "ajena", name: "Ajena", tool: "ajena", main: "main.js" }), "string", "un archivo no trae código");

const p = parsePlugin({
  shakes: 1, id: "demo", name: "Demo",
  themes: [{ name: "Noche", dark: { "--bg": "#000", "--accent": "red; background:url(x)", "--evil": "#fff" }, light: { "--bg": "rgb(250, 250, 250)" } }],
  structures: [{ name: "Haiku", parts: [{ title: "Poema", chapters: ["Verso 1", "Verso 2"] }] }],
  sceneTemplates: [{ name: "Escena de terror", genre: "Terror", html: "<h2>Inicio</h2><script>alert(1)</script><p onclick=\"x\">Texto</p>" }],
});
assert.equal(typeof p, "object");
if (typeof p === "string") throw new Error(p);
assert.deepEqual(p.themes[0].dark, { "--bg": "#000" }, "descarta valor peligroso y variable desconocida");
assert.ok(!p.sceneTemplates[0].html.includes("script"), "sin scripts");
assert.ok(!p.sceneTemplates[0].html.includes("onclick"), "sin atributos");
assert.ok(p.sceneTemplates[0].html.includes("<h2>Inicio</h2>"));

let s = install({ plugins: [], activas: [], theme: null }, p);
s = install(s, { ...p, version: "2" });
assert.equal(s.plugins.length, 1, "reinstalar reemplaza");
assert.equal(allStructures(s)[0].name, "Haiku");
assert.equal(allSceneTemplates(s).length, 1);

s = { ...s, theme: "demo:0" };
assert.equal(activeTheme(s)?.name, "Noche");
assert.equal(themeCss(activeTheme(s)), ':root{--bg:rgb(250, 250, 250)}:root[data-theme="dark"]{--bg:#000}');
assert.equal(themeCss(undefined), "");
assert.equal(uninstall(s, "demo").theme, null, "quitar el plugin desactiva su tema");


// The state from before 3.0: what was installed stays on, without the code and without what is retired
{
  const pack = (id: string, version = "1.0.0") => ({ ...p, id, version });
  const de = { catalogo: [pack("tema-sepia", "2.0.0"), pack("estructura-vogler")], herramientas: ["guion", "magia", "repeticiones", "taller-creativo"], esenciales: ["repeticiones", "estructura-vogler"], nuevas: ["taller-creativo"] };
  const tool = (id: string) => ({ ...pack(id), themes: [], structures: [], sceneTemplates: [], tool: id, main: "main.js", code: "x" });
  const viejo: any = { plugins: [tool("magia"), tool("tramas"), { ...pack("tema-sepia"), code: "x" }, pack("mio", "9.0.0")], theme: "mio:0", seeded: true, offered: [] };
  const r = ponerAlDia(viejo, de);
  assert.deepEqual(r.activas, ["magia", "taller-creativo"], "la esencial nueva se enciende una vez; la retirada desaparece");
  assert.deepEqual(r.plugins.map((x) => [x.id, x.version]), [["tema-sepia", "2.0.0"], ["mio", "9.0.0"]]);
  assert.ok(!JSON.stringify(r).includes("code") && r.theme === "mio:0");
  assert.deepEqual(ponerAlDia(encender(r, "taller-creativo", false), de).activas, ["magia"], "lo que el usuario apaga sigue apagado");
  const nuevo = ponerAlDia(undefined, de);
  assert.deepEqual([nuevo.activas, nuevo.plugins.map((x) => x.id)], [["repeticiones", "taller-creativo"], ["estructura-vogler"]]);
  assert.deepEqual(ponerAlDia({ plugins: [], theme: null }, de).activas, nuevo.activas, "un estado vacío sin marca es la primera vez");
}
console.log("plugins ok");
