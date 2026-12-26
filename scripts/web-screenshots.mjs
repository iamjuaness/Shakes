// Makes the captures of the README and of the web page (docs/screenshots) from the sample project.
// Usage: node scripts/web-screenshots.mjs [folder] [regular expression of the file names]
// SEED=<number> changes the characters and the places. Do this again when the interface changes. DIST=<folder> uses a build that is there.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { abrirShakes } from "./edge.mjs";

const [dir = "docs/screenshots", only = ""] = process.argv.slice(2), wanted = new RegExp(only);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const project = { ...JSON.parse(readFileSync("ejemplos/La_ultima_farola.shks", "utf8")) };
// The days of the sample are old, and the statistics show the last days: 60 days of work, and 212 words today.
const day = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return d.toLocaleDateString("sv"); };
project.log = Object.fromEntries(Array.from({ length: 60 }, (_, i) => [day(i), i ? { start: 0, end: i > 6 && i % 5 === 0 ? 0 : 260 + ((i * 137) % 420) } : { start: 629 - 212, end: 629 }]));
project.ext = { chatStories: [{ id: "ch", titulo: "Tomás", tema: "claro", guion: "[Viernes, 21:14]\nElena: ¿Has visto la farola?\nTomás: La encendí hace una hora\nElena: Pues está apagada\nTomás: [foto] la llave, en su sitio\n[20 minutos después]\nTomás: Elena, no abras la puerta" }] };
mkdirSync(dir, { recursive: true });

const app = await abrirShakes();
const press = (text, scope = "") => app.evaluar(`[...document.querySelectorAll(${JSON.stringify(scope + " button")})].find((b) => b.textContent.trim() .startsWith(${JSON.stringify(text)})).click()`);
const type = (selector, text) => app.evaluar(`(() => { const i = document.querySelector(${JSON.stringify(selector)}); Object.getOwnPropertyDescriptor(Object.getPrototypeOf(i), "value").set.call(i, ${JSON.stringify(text)}); i.dispatchEvent(new Event("input", { bubbles: true })); })()`);
const palette = async (group, name) => {
  await app.evaluar(`dispatchEvent(new Event("shakes-paleta"))`);
  await app.hasta(`document.querySelector(".paleta input")`, "command palette");
  await type(".paleta input", `${group} ${name}`);
  await wait(80);
  await app.evaluar(`[...document.querySelectorAll(".paleta [role=option]")].find((x) => x.firstChild.textContent.trim() === ${JSON.stringify(name)}).click()`);
  await wait(500);
};
const open = async (theme = "light", activas = []) => {
  await app.abrir(project);
  await app.guardar("settings", { lang: "es", tour: true, sencillo: false, checkUpdates: false, theme });
  await app.guardar("plugins", { plugins: [], activas, theme: null, seeded: true, offered: ["taller-creativo", "mesa-edicion"] });
  await app.recargar();
  await app.hasta(`document.querySelector(".ProseMirror")`, "editor");
  await palette("Texto", "Parte I: El pueblo › Capítulo 1: La llegada");
  await wait(1200); // the marks of the spelling come later
  await app.evaluar(`for (let e = document.querySelector(".ProseMirror"); e; e = e.parentElement) e.scrollTop = 0`);
};
const size = (width, height) => app.cdp("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false });
const shot = async (file) => {
  if (await app.evaluar(`/undefined|NaN/.test(document.body.innerText)`)) throw new Error(file + ": the page shows an empty value");
  const jpg = file.endsWith(".jpg");
  writeFileSync(join(dir, file), Buffer.from((await app.cdp("Page.captureScreenshot", jpg ? { format: "jpeg", quality: 85 } : { format: "png" })).data, "base64"));
};
const SHOTS = {
  "manuscrito.png": () => {},
  "buscar.png": async () => { await app.tecla("f", 2); await app.hasta(`document.querySelector(".findpane input")`, "search panel"); await type(".findpane input", "farola"); await wait(500); await app.evaluar(`document.querySelector(".findpane .resultados button").click()`); },
  "escaleta.png": () => palette("Ir a", "Escaleta"),
  "mapa.png": () => palette("Ir a", "Conexiones"),
  "cronologia.png": () => palette("Ir a", "Cronología"),
  "estilo.png": () => palette("Ir a", "Estadísticas"),
  "edicion.png": async () => { await palette("Ir a", "Revisión editorial"); await press("Paso a paso"); await app.hasta(`!document.querySelector(".work")`, "the analysis"); },
  "maquetar.png": async () => { await palette("Ir a", "Maquetar"); await wait(2000); for (let i = 0; i < 4; i++) { await app.evaluar(`document.querySelector("[aria-label='Páginas siguientes']").click()`); await wait(200); } },
  "inicio.png": async () => { await app.elegir("La última farola.shks"); await app.tecla("s", 2); await wait(800); await app.tecla("n", 2); await app.hasta(`document.querySelector(".welcome")`, "start screen"); },
};
// The same chance each time, so a capture changes only when the app changes.
const CHANCE = `{ let s = ${process.env.SEED ?? 77}; Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647; }`;
const TOOLS = {
  "lugares.jpg": ["generador-lugares", "Generador de lugares infinitos", async () => { await press("Crear lugar"); await wait(200); await press("Explorar dentro"); }],
  "personajes.jpg": ["generador-personajes", "Generador de personajes infinitos", () => press("Familia")],
  "chat-stories.jpg": ["chat-stories", "Chat Stories", () => {}],
};
try {
  await size(1440, 900);
  for (const [file, go] of Object.entries(SHOTS)) if (wanted.test(file)) { await open(); await go(); await wait(600); await shot(file); }
  if (wanted.test("manuscrito-oscuro.png")) { await open("dark"); await shot("manuscrito-oscuro.png"); }
  await size(1000, 750);
  for (const [file, [id, name, go]] of Object.entries(TOOLS)) if (wanted.test(file)) { await open("light", [id]); await palette("Herramientas", name); await app.evaluar(CHANCE); await go(); await wait(500); await shot(file); }
  if (app.errores.length) throw new Error(app.errores.join("\n"));
} finally { await app.cerrar(); }
