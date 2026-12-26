// Visual audit: opens each module of the production build in Edge and saves one capture per module, plus contact sheets.
// Usage: node scripts/screenshots.mjs <folder> [light|dark] [width x height] [regular expression of the module names]
// ESCALA=1.5 changes the size of the interface. FORCED=1 turns on the high contrast of Windows.
// The project is a sample. It fills each module, so an empty module in a capture is a fault.
import { mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { abrirShakes } from "./edge.mjs";

const [dir = "screenshots", theme = "light", size = "1400x900", only = ""] = process.argv.slice(2);
const { ESCALA: scale, FORCED: forced } = process.env; // the size of the interface (1.5), and the high contrast of Windows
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
  escenas: { c3: { pov: "f1", lugar: "f3", presentes: ["f1", "f4"] }, "c3~1": { titulo: "En el muelle", resumen: "Tomás guarda el cuchillo.", estado: "draft", meta: 400, pov: "f2", fecha: { año: 2026, mes: 3, dia: 14, hora: "05:30" } } },
});
// Block 10: citations, one of them to a source that is not there
tree.children[0].children[1].content += '<p>El faro se encendió por primera vez en 1931 <cite data-f="s1" data-p="23"></cite> y nadie sabe quién pagó la obra <cite data-f="x9"></cite>. Un cronista escribió: «La costa entera se apagó durante tres inviernos seguidos, sin una sola luz» <cite data-f="s2"></cite>.</p>';
const day = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return d.toLocaleDateString("sv"); };
const project = {
  book: tree, goal: 80000, dailyGoal: 500, last: "c2",
  cards: [
    { id: "f1", type: "character", name: "Irene", notes: "", sex: "f", links: [{ to: "f2", label: "hermana de" }, { to: "f3", label: "vive en" }] },
    { id: "f2", type: "character", name: "Tomás", notes: "", sex: "m", links: [{ to: "f3", label: "cuida" }] },
    { id: "f3", type: "place", name: "Faro", notes: "Torre blanca al final del muelle." },
    { id: "f4", type: "object", name: "Carta", notes: "Sin remitente.", tipo: "t1", etiquetas: ["misterio", "papel"], campos: { q1: "Sellada", q2: "f1", q3: "Nadie la ha abierto." } },
  ],
  versions: [{ id: "v1", label: "Antes de la revisión", at: "2026-12-20T10:00:00Z", cards: [], book: { ...tree, children: [{ ...tree.children[0], children: [chapter(1, "El faro apagado", { content: PROSE.replace("Tomás guardó el cuchillo", "Él escondió el cuchillo").replace("faro", "<strong>faro</strong>") }), tree.children[0].children[1]] }] } }],
  log: Object.fromEntries(Array.from({ length: 30 }, (_, i) => [day(i), { start: 1000, end: 1000 + ((i * 137) % 900) }])),
  ext: {
    registrar: true, revisiones: [["r1", "del"], ["r2", "ins"], ["r3", "formato"]].map(([id, tipo]) => ({ id, tipo, autor: "Ana Ruiz", fecha: "2026-12-20T10:00:00Z", ...(tipo === "formato" ? { antes: [] } : {}) })),
    comentarios: [{ id: "k1", cap: "c3", cita: "Irene", texto: "¿No estaba en casa de Tomás?", autor: "Bea", fecha: "2026-12-19T10:00:00Z", tipo: "comentario", hecho: false }],
    fichas: { tipos: [{ id: "t1", nombre: "Documento", base: "object", campos: [{ id: "q1", nombre: "Estado", tipo: "opciones", opciones: ["Sellada", "Abierta"] }, { id: "q2", nombre: "Destinataria", tipo: "ficha" }, { id: "q3", nombre: "Contenido", tipo: "largo" }] }] },
    cronologia: { antes: "", despues: "", eras: [{ id: "e1", nombre: "La Ocupación", desde: 1931, hasta: 1945 }, { id: "e2", nombre: "El presente", desde: 2020 }], hechos: [{ id: "h1", titulo: "Se construye el faro", texto: "Con piedra de la isla.", fichas: ["f3"], año: 1932, mes: 6 }, { id: "h2", titulo: "Llega la luz eléctrica", texto: "", fichas: [], año: 1960 }] },
    historia: { tramas: [
      { id: "t1", nombre: "La carta perdida", abierta: true, tipo: "principal", desc: "Si nadie la lee, el faro se cierra.", fichas: ["f1"], beats: [{ id: "b1", texto: "Irene encuentra el sobre", escenaId: "c1", fase: "planteamiento" }, { id: "b2", texto: "La carta desaparece", escenaId: "c3", fase: "giro" }] },
      { id: "t2", nombre: "Irene y Tomás", abierta: true, tipo: "subtrama", beats: [{ id: "b3", texto: "Se conocen", escenaId: "c2" }] }], conocimiento: [], hallazgos: {}, eventos: [{ id: "v1", titulo: "Desaparece la carta", escenaId: "c3~1", fichas: ["f4"], fecha: { año: 2026, mes: 3, dia: 13 } }] },
    estructura: { premisa: "Irene quiere saber quién escribió la carta, pero Tomás la escondió.", tema: "Lo que se calla también pesa.", final: "Irene enciende el faro.", beats: [{ id: "m1", nombre: "Detonante", texto: "Irene encuentra el sobre.", escenaId: "c1" }, { id: "m2", nombre: "Punto medio", texto: "Tomás confiesa." }] },
    fuentes: [
      { id: "s1", tipo: "libro", titulo: "Los faros del norte: historia de la costa y de sus torres", autores: [{ apellido: "García Ferrer", nombre: "Ana" }, { apellido: "López", nombre: "Luis" }], editorial: "Mar Abierto", lugar: "Gijón", fecha: "2018", isbn: "978-84-306-1234-5", adjunto: "a1/faros-del-norte.pdf", etiquetas: ["faros"] },
      { id: "s2", tipo: "articulo", titulo: "Tres inviernos sin luz", autores: [{ apellido: "Suárez", nombre: "Marta" }], contenedor: "Revista de Historia Marítima", volumen: "12", numero: "3", paginas: "45-67", fecha: "2020-05", doi: "10.1000/faros.2020" },
      { id: "s3", tipo: "libro", titulo: "Los faros del norte", autores: [{ apellido: "García Ferrer", nombre: "Ana" }], fecha: "2016", isbn: "8430612345" },
      { id: "s4", tipo: "web", titulo: "Mapa de señales marítimas", autores: [{ apellido: "Puertos del Estado" }], url: "https://example.org/faros", consultado: "2026-12-01" }],
    notasInv: [
      { id: "n1", tipo: "cita", fuenteId: "s2", pagina: "51", texto: "La costa entera se apagó durante tres inviernos seguidos, sin una sola luz", capitulos: ["c2"], comentario: "Sirve para la llegada de Irene." },
      { id: "n2", tipo: "idea", texto: "¿Y si el farero nunca se fue?", capitulos: [] }],
    citas: { estilo: "apa", lugar: "obra" },
    viajes: [{ id: "j1", de: "f3", a: "", horas: 10 }],
    papelera: [{ id: "x", borrado: "2026-12-20T10:00:00Z", indice: 0, nodo: chapter(5, "Capítulo descartado") }] },
  file: { projectId: "p1", revision: 1, extensions: {} },
};
const activas = readdirSync("plugins/herramientas", { withFileTypes: true }).filter((x) => x.isDirectory()).map((x) => x.name);

const app = await abrirShakes(), shots = [], faults = [];
// What a picture does not show: a page wider than the window, a control without a name, a small target (24 px, or 44 px with a finger: WCAG 2.2),
// text with a low contrast on the colour that is really behind it, two elements with the same id, and a click that the keyboard cannot do.
const AUDIT = `(() => {
  const out = [], seen = (e) => e.getClientRects().length && e.checkVisibility({ visibilityProperty: true }), touch = matchMedia("(pointer: coarse)").matches, min = touch ? 43.5 : 23.5;
  const say = (e) => e.tagName.toLowerCase() + (e.type && e.tagName === "INPUT" ? "[" + e.type + "]" : "") + "." + (e.className.baseVal ?? e.className) + " «" + (e.textContent || e.placeholder || "").trim().slice(0, 24) + "»" + (e.labels?.length || e.ariaLabel ? " " + (e.ariaLabel || e.labels[0].textContent).trim().slice(0, 24) : "");
  if (document.documentElement.scrollWidth > innerWidth) out.push("the page is " + document.documentElement.scrollWidth + " px wide: " + [...document.querySelectorAll("body *")].filter((e) => seen(e) && e.getBoundingClientRect().right > innerWidth + 1).slice(-3).map(say).join(", "));
  if (document.querySelector(".app") && document.documentElement.scrollHeight > innerHeight) out.push("the page is " + document.documentElement.scrollHeight + " px high: " + [...document.querySelectorAll(".app *")].filter((e) => seen(e) && e.getBoundingClientRect().bottom > innerHeight + 1).slice(0, 4).map(say).join(", "));
  for (const e of document.querySelectorAll("button, input, select, textarea, summary, [role=tab], a[href]")) {
    if (!seen(e)) continue;
    const box = (e.labels?.[0]?.contains(e) ? e.labels[0] : e).getBoundingClientRect();
    const named = e.textContent.trim() && e.tagName !== "SELECT" && e.tagName !== "TEXTAREA" || e.getAttribute("aria-label") || e.getAttribute("aria-labelledby") || e.title || e.labels?.length;
    if (!named) out.push("no name: " + say(e));
    // A target inside a sentence has no limit, and with a finger a link has the limit of the mouse.
    if (box.bottom < 0) continue; // the link «Saltar al texto» comes with the focus
    const inline = getComputedStyle(e).display === "inline" || (touch && e.matches(".link, .linklike, .crumbs button") && box.height > 23.5);
    if ((box.width < min || box.height < min) && !inline) out.push("small target " + Math.round(box.width) + "x" + Math.round(box.height) + ": " + say(e));
  }
  // React keeps the handlers in a property of the element.
  for (const e of document.querySelectorAll("body *")) {
    const props = e[Object.keys(e).find((k) => k.startsWith("__reactProps$"))];
    if (!(props?.onClick || props?.onDoubleClick) || !seen(e) || e.matches("button, a[href], input, select, textarea, summary, label, dialog, [contenteditable=true], [role=option]")) continue;
    if (e.closest("[role=tree], [role=grid], article[tabindex], .ProseMirror")?.matches(":not(svg)") || e.matches(".previa, .velo")) continue; // these have their own keys, or a button does the same
    if (!(e.getAttribute("role") === "button" && e.hasAttribute("tabindex")) && !e.querySelector("button, a[href], input, select, [tabindex='0']")) out.push("no keyboard: " + say(e));
  }
  const ids = new Map();
  for (const e of document.querySelectorAll("[id]")) ids.set(e.id, (ids.get(e.id) ?? 0) + 1);
  for (const [id, n] of ids) if (n > 1) out.push("the id «" + id + "» is in " + n + " elements");
  const canvas = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d", { willReadFrequently: true }), known = new Map();
  const rgba = (c) => { if (!known.has(c)) { canvas.clearRect(0, 0, 1, 1); canvas.fillStyle = c; canvas.fillRect(0, 0, 1, 1); known.set(c, [...canvas.getImageData(0, 0, 1, 1).data].map((v, i) => i < 3 ? v : v / 255)); } return known.get(c); };
  const over = (a, b) => [0, 1, 2].map((i) => a[i] * a[3] + b[i] * (1 - a[3])).concat(1), light = (c) => { const [r, g, b] = c.map((v) => v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n; (n = walk.nextNode());) {
    const e = n.parentElement;
    if (!n.data.trim() || !seen(e) || e.closest("script, style, :disabled, [aria-disabled=true], title, [fill='#fff']")) continue; // white words are over a circle
    const up = [], st = getComputedStyle(e);
    let image = false, fade = 1; // a bar that hides itself has no opacity
    for (let x = e; x; x = x.parentElement) { const s = getComputedStyle(x); if (s.backgroundImage !== "none") image = true; fade *= Number(s.opacity); const c = rgba(s.backgroundColor); up.push(c); if (c[3] === 1) break; }
    if (image || fade < 0.05) continue;
    const back = up.reverse().reduce((b, c) => over(c, b), [255, 255, 255, 1]), ink = rgba(e.closest("svg") ? st.fill : st.color), text = over([ink[0], ink[1], ink[2], ink[3] * fade], back);
    const [a, b] = [light(text), light(back)].sort((p, q) => q - p), size = parseFloat(st.fontSize), big = size >= 24 || (size >= 18.66 && Number(st.fontWeight) >= 700), ratio = (a + 0.05) / (b + 0.05);
    if (ratio < (big ? 3 : 4.5)) out.push("contrast " + ratio.toFixed(2) + ": " + say(e));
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
const settings = (x = {}) => app.guardar("settings", { lang: "es", tour: true, sencillo: false, checkUpdates: false, theme, ...(scale ? { escala: Number(scale) } : {}), ...x });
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
  if (forced) await app.cdp("Emulation.setEmulatedMedia", { features: [{ name: "forced-colors", value: "active" }] });
  if (width < 760) await app.cdp("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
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
  const press = (text) => app.evaluar(`[...document.querySelectorAll("button")].find((b) => b.textContent.trim() === ${JSON.stringify(text)} || b.querySelector("strong")?.textContent === ${JSON.stringify(text)}).click()`);
  const value = (selector, v) => app.evaluar(`(() => { const s = document.querySelector(${JSON.stringify(selector)}); Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value").set.call(s, ${JSON.stringify(v)}); s.dispatchEvent(new Event("change", { bubbles: true })); })()`);
  const STATES = {
    "State menu archivo": () => click(".filemenu > summary"), "State menu proyecto": () => click(".projmenu > summary"), "State menu vista": () => click(".viewmenu > summary"),
    "State herramientas": () => click(".menu.herramientas > summary"), "State resaltar": () => click(".menu.resaltar > summary"),
    "State ficha": async () => { await palette("Fichas", "Irene"); }, "State datos del libro": () => palette("Proyecto", "Datos del libro…"),
    "State datos de la escena": () => click(".meta-escena > summary"), "State contexto": () => click("[aria-label=Contexto]"),
    "State continua": () => press("Vista continua"), "State dividida": async () => { await press("Vista continua"); await press("Dividir"); },
    "State dialogo": async () => { await press("Dividir"); await app.evaluar(`document.querySelector(".papelera summary").click()`); await press("Vaciar papelera"); },
    "State ficha propia": () => palette("Fichas", "Carta"), "State campos": () => click(".campos summary"),
    "State cronologia mes": async () => { await palette("Ir a", "Cronología"); await press("Mes"); }, "State cronologia eras": () => press("Eras"), "State cronologia viajes": async () => { await palette("Ir a", "Cronología"); await app.evaluar(`(() => { const d = [...document.querySelectorAll(".cronologia details")].find((x) => x.innerText.includes("Viajes")); d.open = true; d.scrollIntoView({ block: "center" }); })()`); }, "State cronologia fila": async () => { await press("Lista"); await click(".tl-hecho .tl-fecha"); },
    "State escaleta tabla": async () => { await palette("Ir a", "Escaleta"); await press("Tabla"); await click("td.c-resumen"); }, "State escaleta plan": async () => { await palette("Ir a", "Escaleta"); await press("Plan y texto"); await wait(700); },
    "State fuente": async () => { await palette("Ir a", "Fuentes"); await press("Los faros del norte: historia de la costa y de sus torres"); await wait(100); }, "State notas": async () => { await palette("Ir a", "Fuentes"); await click("[data-tab=notas]"); await wait(100); await click(".fila-abre"); },
    "State control": async () => { await palette("Ir a", "Fuentes"); await click("[data-tab=control]"); }, "State citar": async () => { await palette("Formato del texto", "Citar una fuente"); await wait(100); }, "State citas": async () => { await app.tecla("Escape"); await app.evaluar(`document.querySelector(".ProseMirror cite").scrollIntoView({ block: "center" })`); },
    "State arbol menu": () => click(".tree [aria-selected=true] [aria-haspopup=menu]"),
    "State registro": async () => { await palette("Texto", "Segunda parte › Agua salada"); await app.evaluar(`document.querySelector(".ProseMirror [data-r]").scrollIntoView({ block: "center" })`); },
    "State globo": async () => {
      await palette("Texto", "Segunda parte › Agua salada"); await app.tecla("F7"); await wait(400); await app.evaluar(`document.querySelector(".ProseMirror ins").scrollIntoView({ block: "center" })`); await wait(200);
      const [x, y] = await app.evaluar(`(() => { const r = document.querySelector(".ProseMirror ins").getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`);
      for (const type of ["mousePressed", "mouseReleased"]) await app.cdp("Input.dispatchMouseEvent", { type, x, y, button: "left", clickCount: 1 });
    },
    "State vista final": async () => { await palette("Texto", "Segunda parte › Agua salada"); await value(".revbar select", "final"); },
    "State decisiones": async () => {
      await palette("Texto", "Segunda parte › Agua salada"); await app.tecla("F7"); await wait(400); await press("Aceptar"); await wait(300); await press("Rechazar"); await wait(300);
      await palette("Ir a", "Cambios"); await value(".revision select", "v1"); await press("Revisar cambios desde esta versión"); await wait(600);
    },
    "State historial": async () => { await palette("Ir a", "Cambios"); await app.evaluar(`document.querySelector(".decisiones").scrollIntoView({ block: "center" })`); },
    "State elegido": async () => {
      await palette("Texto", "Primera parte › El faro apagado"); await app.tecla("F7"); await wait(400);
    },
    "State mas": async () => { await settings(); await click(".menu.mas > summary"); await click(".menu.mas .submenu > summary"); },
    "State buscar": async () => {
      await app.tecla("h", 2);
      await app.hasta(`document.querySelector(".findpane input")`, "search panel");
      await app.evaluar(`(() => { const i = document.querySelector(".findpane input"); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(i, "la"); i.dispatchEvent(new Event("input", { bubbles: true })); })()`);
      await wait(300);
      await click(".findpane .resultados button");
    },
    "State operaciones": async () => { await click(".findpane .side-head button"); await palette("Insertar", "Operaciones en el texto"); },
    ...Object.fromEntries(["Informe", "Correcciones", "Voces", "Paso a paso", "Reglas y perfiles", "Hoja de estilo"].map((v) => ["State revision " + v.toLowerCase(), async () => {
      await palette("Ir a", "Revisión editorial"); await press(v); await app.hasta(`!document.querySelector(".work")`, "the analysis");
    }])),
    "State ignorar": async () => { await palette("Ir a", "Revisión editorial"); await press("Correcciones"); await app.hasta(`document.querySelector(".hallazgo .menu summary")`, "a finding"); await click(".hallazgo .menu summary"); },
    "State diccionario": async () => { await app.tecla(",", 2); await wait(300); await press("Escritura"); await app.evaluar(`document.querySelector(".dic").scrollIntoView({ block: "center" })`); },
    "State atajos": async () => { await app.tecla(",", 2); await wait(300); await press("Atajos"); },
    "State idea": () => palette("Insertar", "Idea rápida"), "State concentracion": () => palette("Vista", "Concentración"),
    "State compacta": async () => { await app.tecla("Escape"); await settings({ densidad: "compact" }); await app.recargar(); await app.hasta(`document.querySelector(".ProseMirror")`, "editor"); },
    "State comoda": async () => { await settings({ densidad: "comfortable", escala: 1.25 }); await app.recargar(); await app.hasta(`document.querySelector(".ProseMirror")`, "editor"); },
    "State recorrido": async () => { await settings({ tour: false }); await app.recargar(); await app.hasta(`document.querySelector(".tour")`, "tour"); await press("Siguiente"); },
  };
  // Some states start from the one before: with a filter, name both.
  for (const [name, open] of Object.entries(STATES).filter(([n]) => wanted.test(n))) {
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
  // Each fault once, with the modules that have it.
  const where = new Map();
  for (const x of faults) { const [module, ...rest] = x.split(": "), fault = rest.join(": "); where.set(fault, [...(where.get(fault) ?? []), module]); }
  for (const [fault, list] of where) console.log(`${fault}  [${list.slice(0, 3).join(", ")}${list.length > 3 ? ` and ${list.length - 3} more` : ""}]`);
  console.log(`${shots.length} captures in ${dir}`, app.errores.length ? `\nErrors:\n${app.errores.join("\n")}` : "");
} finally { await app.cerrar(); }
