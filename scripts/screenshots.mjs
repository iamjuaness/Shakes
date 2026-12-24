// Visual audit: opens each module of the production build in Edge and saves one capture per module, plus contact sheets.
// Usage: node scripts/screenshots.mjs <folder> [light|dark] [width x height] [regular expression of the module names]
// The project is a sample. It fills each module, so an empty module in a capture is a fault.
import { mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { abrirShakes } from "./edge.mjs";

const [dir = "screenshots", theme = "light", size = "1400x900", only = ""] = process.argv.slice(2);
const [width, height] = size.split("x").map(Number), wanted = new RegExp(only, "i");
mkdirSync(dir, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const PROSE = [
  "Irene cruzó la plaza vacía antes del amanecer. La sal cubría los cristales del faro y nadie había encendido la lámpara desde el martes.",
  "—Llegas tarde —dijo Tomás, sin levantar la vista de la red.",
  "—Llego cuando puedo. ¿Has visto la carta?",
  "El viento empujó la puerta. Tomás guardó el cuchillo en la caja, cerró la tapa muy despacio y miró hacia la escalera de piedra. Abajo, el mar seguía golpeando el muelle con la misma paciencia de siempre.",
].map((x) => `<p>${x}</p>`).join("");
const chapter = (i, title, extra = {}) => ({ id: "c" + i, kind: "chapter", title, content: PROSE.repeat(i), children: [], summary: `Irene busca la carta. Tomás calla lo que sabe (${i}).`, date: `2026-03-0${i}`, ...extra });
const tree = {
  id: "b", kind: "book", title: "Marea baja", meta: { author: "Ana Ruiz", genre: "Novela" }, children: [
    { id: "p1", kind: "part", title: "Primera parte", children: [chapter(1, "El faro apagado", { status: "final" }), chapter(2, "La carta", { status: "revised", goal: 1500 })] },
    { id: "p2", kind: "part", title: "Segunda parte", children: [chapter(3, "Agua salada", { status: "draft" }), chapter(4, "La escalera de piedra")] },
  ],
};
// Format 3: a chapter with three scenes, recorded changes and a comment
Object.assign(tree.children[1].children[0], {
  content: PROSE.replace("Irene cruzó", '<span data-c="k1">Irene</span> cruzó') + '<hr data-escena="c3~1">' + PROSE.replace("muy despacio", '<del data-r="r1">muy despacio</del><ins data-r="r2">sin prisa</ins>').replace("la carta", '<span data-rf="r3"><em>la carta</em></span>') + '<hr data-escena="c3~2"><p data-rp="ins:r2">Nadie contestó.</p>',
  escenas: { "c3~1": { titulo: "En el muelle", fecha: { año: 2026, mes: 3, dia: 14, hora: "05:30" } } },
});
const day = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return d.toLocaleDateString("sv"); };
const project = {
  book: tree, goal: 80000, dailyGoal: 500, last: "c2",
  cards: [
    { id: "f1", type: "character", name: "Irene", notes: "", sex: "f", links: [{ to: "f2", label: "hermana de" }, { to: "f3", label: "vive en" }] },
    { id: "f2", type: "character", name: "Tomás", notes: "", sex: "m", links: [{ to: "f3", label: "cuida" }] },
    { id: "f3", type: "place", name: "Faro", notes: "Torre blanca al final del muelle." },
    { id: "f4", type: "object", name: "Carta", notes: "Sin remitente.", tipo: "t1", etiquetas: ["misterio", "papel"], campos: { q1: "Sellada", q2: "f1", q3: "Nadie la ha abierto." } },
  ],
  versions: [{ id: "v1", label: "Antes de la revisión", at: "2026-12-20T10:00:00Z", cards: [], book: { ...tree, children: [] } }],
  log: Object.fromEntries(Array.from({ length: 30 }, (_, i) => [day(i), { start: 1000, end: 1000 + ((i * 137) % 900) }])),
  ext: {
    registrar: true, revisiones: [["r1", "del"], ["r2", "ins"], ["r3", "formato"]].map(([id, tipo]) => ({ id, tipo, autor: "Ana Ruiz", fecha: "2026-12-20T10:00:00Z", ...(tipo === "formato" ? { antes: [] } : {}) })),
    comentarios: [{ id: "k1", cap: "c3", cita: "Irene", texto: "¿No estaba en casa de Tomás?", autor: "Bea", fecha: "2026-12-19T10:00:00Z", tipo: "comentario", hecho: false }],
    fichas: { tipos: [{ id: "t1", nombre: "Documento", base: "object", campos: [{ id: "q1", nombre: "Estado", tipo: "opciones", opciones: ["Sellada", "Abierta"] }, { id: "q2", nombre: "Destinataria", tipo: "ficha" }, { id: "q3", nombre: "Contenido", tipo: "largo" }] }] },
    cronologia: { antes: "", despues: "", eras: [{ id: "e1", nombre: "La Ocupación", desde: 1931, hasta: 1945 }, { id: "e2", nombre: "El presente", desde: 2020 }], hechos: [{ id: "h1", titulo: "Se construye el faro", texto: "Con piedra de la isla.", fichas: ["f3"], año: 1932, mes: 6 }, { id: "h2", titulo: "Llega la luz eléctrica", texto: "", fichas: [], año: 1960 }] },
    historia: { tramas: [
      { id: "t1", nombre: "La carta perdida", abierta: true, tipo: "principal", desc: "Si nadie la lee, el faro se cierra.", fichas: ["f1"], beats: [{ id: "b1", texto: "Irene encuentra el sobre", escenaId: "c1", fase: "planteamiento" }, { id: "b2", texto: "La carta desaparece", escenaId: "c3", fase: "giro" }] },
      { id: "t2", nombre: "Irene y Tomás", abierta: true, tipo: "subtrama", beats: [{ id: "b3", texto: "Se conocen", escenaId: "c2" }] }], conocimiento: [], hallazgos: {}, eventos: [{ id: "v1", titulo: "Desaparece la carta", escenaId: "c3~1", fichas: ["f4"], fecha: { año: 2026, mes: 3, dia: 13 } }] },
    papelera: [{ id: "x", borrado: "2026-12-20T10:00:00Z", indice: 0, nodo: chapter(5, "Capítulo descartado") }] },
  file: { projectId: "p1", revision: 1, extensions: {} },
};
const activas = readdirSync("plugins/herramientas", { withFileTypes: true }).filter((x) => x.isDirectory()).map((x) => x.name);

const app = await abrirShakes(), shots = [], faults = [];
// What a picture does not show: a page wider than the window, a control without a name, a target under 24 px (WCAG 2.2).
const AUDIT = `(() => {
  const out = [], seen = (e) => e.getClientRects().length && getComputedStyle(e).visibility !== "hidden";
  if (document.documentElement.scrollWidth > innerWidth) out.push("the page is " + document.documentElement.scrollWidth + " px wide");
  if (document.querySelector(".app") && document.documentElement.scrollHeight > innerHeight) out.push("the page is " + document.documentElement.scrollHeight + " px high");
  for (const e of document.querySelectorAll("button, input, select, textarea, summary, [role=tab], a[href]")) {
    if (!seen(e)) continue;
    const box = e.getBoundingClientRect(), what = e.tagName.toLowerCase() + "." + e.className + " «" + (e.textContent || e.placeholder || "").trim().slice(0, 24) + "»";
    const named = e.textContent.trim() && e.tagName !== "SELECT" && e.tagName !== "TEXTAREA" || e.getAttribute("aria-label") || e.getAttribute("aria-labelledby") || e.title || e.labels?.length;
    if (!named) out.push("no name: " + what);
    if (e.tagName === "BUTTON" && (box.width < 23.5 || box.height < 23.5) && !e.matches(".link, .linklike, .crumbs button, .caret, .continua h2 button, .mesa button, .guia li button")) out.push("small target " + Math.round(box.width) + "×" + Math.round(box.height) + ": " + what);
  }
  return [...new Set(out)];
})()`;
const shot = async (name) => {
  if (!wanted.test(name)) return;
  faults.push(...(await app.evaluar(AUDIT)).map((x) => `${name}: ${x}`));
  const data = (await app.cdp("Page.captureScreenshot", { format: "png" })).data;
  const file = name.normalize("NFD").replace(/[^\w ]/g, "").trim().replace(/ +/g, "-").toLowerCase();
  writeFileSync(join(dir, `${theme}-${width}-${file}.png`), Buffer.from(data, "base64"));
  shots.push([name, data]);
};
const settings = (x = {}) => app.guardar("settings", { lang: "es", tour: true, sencillo: false, checkUpdates: false, theme, ...x });
// The palette reaches each module by name, whatever the navigation looks like.
const palette = async (group, name) => {
  await app.evaluar(`dispatchEvent(new Event("shakes-paleta"))`);
  await app.hasta(`document.querySelector(".paleta input")`, "command palette");
  await app.evaluar(`(() => { const i = document.querySelector(".paleta input"); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(i, ${JSON.stringify(group + " " + name)}); i.dispatchEvent(new Event("input", { bubbles: true })); })()`);
  await wait(60);
  await app.evaluar(`[...document.querySelectorAll(".paleta [role=option]")].find((x) => x.firstChild.textContent.trim() === ${JSON.stringify(name)})?.click()`);
  await wait(350);
};
try {
  await app.cdp("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false });
  await app.abrir(project);
  await settings();
  await app.guardar("plugins", { plugins: [], activas, theme: null, seeded: true, offered: ["taller-creativo", "mesa-edicion"] });
  await app.recargar();
  await app.hasta(`document.querySelector(".ProseMirror")`, "editor");
  await wait(600);
  await shot("Manuscrito");
  // Each entry the palette offers under «Ir a» and «Herramientas» is a module.
  await app.evaluar(`dispatchEvent(new Event("shakes-paleta"))`);
  await app.hasta(`document.querySelector(".paleta input")`, "command palette");
  await wait(150);
  await shot("Paleta");
  const modules = [];
  for (const g of ["Ir a", "Herramientas"]) {
    await app.evaluar(`(() => { const i = document.querySelector(".paleta input"); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(i, ${JSON.stringify(g)}); i.dispatchEvent(new Event("input", { bubbles: true })); })()`);
    await wait(80);
    modules.push(...(await app.evaluar(`[...document.querySelectorAll(".paleta [role=option]")].filter((x) => x.lastChild.textContent.trim() === ${JSON.stringify(g)}).map((x) => x.firstChild.textContent.trim())`)).map((n) => [g, n]));
  }
  await app.tecla("Escape");
  const seen = new Set();
  for (const [g, n] of modules) {
    if (seen.has(n) || !wanted.test(n)) continue;
    seen.add(n);
    await palette(g, n);
    await shot(n);
  }
  // States: what a module does not show when it opens. Each one starts from the manuscript.
  const click = (selector) => app.evaluar(`document.querySelector(${JSON.stringify(selector)}).click()`);
  const press = (text) => app.evaluar(`[...document.querySelectorAll("button")].find((b) => b.textContent.trim() === ${JSON.stringify(text)}).click()`);
  const STATES = {
    "State menu archivo": () => click(".filemenu > summary"), "State menu proyecto": () => click(".projmenu > summary"), "State menu vista": () => click(".viewmenu > summary"),
    "State herramientas": () => click(".menu.herramientas > summary"), "State resaltar": () => click(".menu.resaltar > summary"),
    "State ficha": async () => { await palette("Fichas", "Irene"); }, "State datos del libro": () => palette("Proyecto", "Datos del libro…"),
    "State datos de la escena": () => click(".meta-escena > summary"), "State contexto": () => click("[aria-label=Contexto]"),
    "State continua": () => press("Vista continua"), "State dividida": async () => { await press("Vista continua"); await press("Dividir"); },
    "State dialogo": async () => { await press("Dividir"); await app.evaluar(`document.querySelector(".papelera summary").click()`); await press("Vaciar papelera"); },
    "State ficha propia": () => palette("Fichas", "Carta"), "State campos": () => click(".campos summary"),
    "State cronologia mes": async () => { await palette("Ir a", "Cronología"); await press("Mes"); }, "State cronologia eras": () => press("Eras"), "State cronologia fila": async () => { await press("Lista"); await click(".tl-hecho .tl-fecha"); },
    "State registro": async () => { await palette("Texto", "Segunda parte › Agua salada"); await app.evaluar(`document.querySelector(".ProseMirror [data-r]").scrollIntoView({ block: "center" })`); },
    "State idea": () => palette("Insertar", "Idea rápida"), "State concentracion": () => palette("Vista", "Concentración"),
    "State compacta": async () => { await app.tecla("Escape"); await settings({ densidad: "compact" }); await app.recargar(); await app.hasta(`document.querySelector(".ProseMirror")`, "editor"); },
    "State comoda": async () => { await settings({ densidad: "comfortable", escala: 1.25 }); await app.recargar(); await app.hasta(`document.querySelector(".ProseMirror")`, "editor"); },
    "State recorrido": async () => { await settings({ tour: false }); await app.recargar(); await app.hasta(`document.querySelector(".tour")`, "tour"); await press("Siguiente"); },
  };
  if (wanted.test("State")) for (const [name, open] of Object.entries(STATES)) {
    await app.evaluar(`document.querySelectorAll("dialog").forEach((d) => d.dispatchEvent(new Event("cancel", { cancelable: true }))); document.querySelectorAll("details.menu[open]").forEach((d) => { d.open = false; })`);
    if (!/contexto|continua|dividida|dialogo|comp|com|recor|campos|eras|fila/.test(name)) await palette("Texto", "Primera parte › La carta");
    await open();
    await wait(400);
    await shot(name);
  }
  if (wanted.test("Inicio")) {
    await palette("Ir a", "Manuscrito");
    await app.tecla("n", 2);
    await app.hasta(`document.querySelector(".welcome")`, "start screen");
    await wait(300);
    await shot("Inicio");
  }
  if (wanted.test("Sencilla")) {
    await settings({ sencillo: true });
    await app.recargar();
    await app.hasta(`document.querySelector(".ProseMirror")`, "editor");
    await wait(500);
    await shot("Sencilla");
  }
  // Contact sheets: six captures on each one.
  const cell = Math.min(700, width);
  for (let i = 0; i < shots.length; i += 6) {
    await app.cdp("Emulation.setDeviceMetricsOverride", { width: cell * 2, height: Math.ceil(Math.min(6, shots.length - i) / 2) * Math.round((cell * height) / width + 22), deviceScaleFactor: 1, mobile: false });
    await app.fuera();
    await app.evaluar(`document.body.style.margin = 0; document.body.innerHTML = '<div style="display:grid;grid-template-columns:1fr 1fr;font:14px sans-serif">' + ${JSON.stringify(shots.slice(i, i + 6).map(([n, d]) => `<figure style="margin:0"><figcaption style="height:22px;background:#000;color:#fff">${n}</figcaption><img style="width:100%;display:block" src="data:image/png;base64,${d}"></figure>`).join(""))} + "</div>"`);
    await wait(200);
    writeFileSync(join(dir, `sheet-${theme}-${width}-${i / 6 + 1}.png`), Buffer.from((await app.cdp("Page.captureScreenshot", { format: "png" })).data, "base64"));
  }
  if (faults.length) console.log(faults.join("\n"));
  console.log(`${shots.length} captures in ${dir}`, app.errores.length ? `\nErrors:\n${app.errores.join("\n")}` : "");
} finally { await app.cerrar(); }
