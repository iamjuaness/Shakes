// Spike S0-06 / ADR-004: ¿se puede pasar el contenido HTML de Shakes a JSON de ProseMirror sin perder nada?
// Usa el esquema real del editor (StarterKit + EXTRAS de src/editorExtra.ts). Uso: node scripts/spike-html-json.mjs
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import { createServer } from "vite";

const dom = new JSDOM("<!doctype html><div id=root></div>", { url: "http://localhost/", pretendToBeVisual: true });
const w = dom.window;
for (const k of ["window", "document", "navigator", "HTMLElement", "Element", "Node", "Text", "DocumentFragment", "MutationObserver", "Event", "DOMParser", "getComputedStyle", "requestAnimationFrame", "cancelAnimationFrame", "localStorage", "Range", "getSelection"])
  Object.defineProperty(globalThis, k, { configurable: true, writable: true, value: typeof w[k] === "function" && /^[a-z]/.test(k) ? w[k].bind(w) : w[k] });
globalThis.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
globalThis.CSS = { escape: (s) => s };
console.error = () => {};

const vite = await createServer({ server: { middlewareMode: true, hmr: false, watch: null }, appType: "custom", logLevel: "error" });
try {
  const core = await vite.ssrLoadModule("@tiptap/core");
  const { default: StarterKit } = await vite.ssrLoadModule("@tiptap/starter-kit");
  const { EXTRAS } = await vite.ssrLoadModule("/src/editorExtra.ts");
  const { DOMParser: PMParser, DOMSerializer, Node: PMNode } = await vite.ssrLoadModule("@tiptap/pm/model");

  // Copia de SpAttr (src/App.tsx:48): no se exporta, se repite aquí solo para el esquema.
  const SpAttr = core.Extension.create({ name: "spAttr", addGlobalAttributes: () => [{ types: ["paragraph"], attributes: { sp: { default: null, parseHTML: (el) => el.getAttribute("data-sp"), renderHTML: (a) => (a.sp ? { "data-sp": a.sp } : {}) } } }] });
  const schema = core.getSchema([StarterKit, SpAttr, ...EXTRAS]);

  const aDoc = (html) => { const el = document.createElement("div"); el.innerHTML = html; return PMParser.fromSchema(schema).parse(el); };
  const aHtml = (doc) => { const el = document.createElement("div"); el.appendChild(DOMSerializer.fromSchema(schema).serializeFragment(doc.content)); return el.innerHTML; };
  const censo = (html) => { const el = document.createElement("div"); el.innerHTML = html; const c = {}; el.querySelectorAll("*").forEach((n) => { c[n.tagName.toLowerCase()] = (c[n.tagName.toLowerCase()] ?? 0) + 1; }); return c; };
  const texto = (html) => { const el = document.createElement("div"); el.innerHTML = html; return el.textContent.replace(/\s+/g, ""); }; // sin espacios: ProseMirror recorta el espacio al final de un bloque (inocuo)

  const jpg = "data:image/jpeg;base64,/9j/4AAQSkZJRg==";
  const casos = {
    "parrafos y marcas": "<p>Hola <strong>mundo</strong> con <em>cursiva</em>, <s>tachado</s> y <u>subrayado</u>.</p><p><code>codigo</code></p>",
    "titulos": "<h1>Uno</h1><h2>Dos</h2><h3>Tres</h3><p>texto</p>",
    "listas": "<ul><li><p>a</p></li><li><p>b</p></li></ul><ol><li><p>uno</p></li></ol>",
    "listas planas": "<ul><li>a</li><li>b</li></ul>",
    "cita y regla": "<blockquote><p>cita</p></blockquote><hr><p>después</p>",
    "verso con hardBreak": "<p>Verso uno<br>Verso dos<br>Verso tres</p><p>Estrofa dos</p>",
    "guion con data-sp": '<p data-sp="heading">INT. CASA - DÍA</p><p data-sp="character">ANA</p><p data-sp="dialogue">Hola.</p>',
    "nota al pie": '<p>Texto<span data-pie="Nota%20uno" title="Nota uno"></span> sigue.</p>',
    "imagen jpeg": `<p>a</p><img src="${jpg}" alt="x" data-w="600" data-h="400" data-ancho="50" style="width:50%">`,
    "imagen remota": '<p>a</p><img src="https://ejemplo.com/a.png" alt="x">',
    "tabla": "<table><tbody><tr><th>A</th><th>B</th></tr><tr><td><p>1</p></td><td><p>2</p></td></tr></tbody></table>",
    "enlace": '<p><a href="https://ejemplo.com">enlace</a></p>',
    "div y span sueltos": "<div>bloque <span class=x>span</span></div>",
    "script y evento": '<p onclick="x()">hola</p><script>alert(1)</script>',
    "color y estilo": '<p style="text-align:center"><span style="color:red">rojo</span></p>',
    "sin etiquetas": "texto suelto sin párrafo",
    "vacio": "",
    "entidades": "<p>a &amp; b &lt; c &nbsp; d</p>",
    "anidado raro": "<p><strong><em>negrita cursiva</em></strong> <em><strong>otra</strong></em></p>",
  };
  // Corpus real: las plantillas de escena que trae la app.
  try { for (const [i, t] of JSON.parse(readFileSync("plugins/estructuras/plantillas-escena.json", "utf8")).sceneTemplates?.entries() ?? []) casos[`plantilla ${i}: ${t.name}`] = t.html; } catch {}

  const filas = [];
  let jsonMal = 0, textoMal = 0, etiquetasPerdidas = 0;
  for (const [nombre, html] of Object.entries(casos)) {
    const doc = aDoc(html);
    const json = doc.toJSON();
    const h1 = aHtml(doc);
    const h2 = aHtml(PMNode.fromJSON(schema, JSON.parse(JSON.stringify(json))));
    const jsonOk = h1 === h2;
    const textoOk = texto(html) === texto(h1);
    const antes = censo(html), despues = censo(h1);
    const perdidas = Object.keys(antes).filter((k) => (despues[k] ?? 0) < antes[k]);
    if (!jsonOk) jsonMal++;
    if (!textoOk) textoMal++;
    if (perdidas.length) etiquetasPerdidas++;
    filas.push({ caso: nombre, "JSON=HTML": jsonOk ? "sí" : "NO", "texto igual": textoOk ? "sí" : "NO", "etiquetas perdidas": perdidas.join(",") || "-" });
  }
  console.table(filas);
  console.log(`Casos: ${filas.length}. JSON no reproduce el HTML: ${jsonMal}. Texto cambia: ${textoMal}. Casos con etiquetas perdidas: ${etiquetasPerdidas}.`);
} finally {
  await vite.close();
}
