// Round trip of the formats (EXP-08): exports a chapter with each element of the editor to Word, Markdown, HTML and Fountain, imports it again,
// and compares the HTML. `PIERDE` says what each format cannot keep, and what comes back. Any other difference is a failure.
// Run: node scripts/ida-vuelta.mjs
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { createServer } from "vite";

const { window: w } = new JSDOM("", { url: "http://localhost/" });
for (const k of ["window", "document", "DOMParser", "Node", "Element", "HTMLElement", "DocumentFragment", "MutationObserver", "getComputedStyle", "localStorage"]) Object.defineProperty(globalThis, k, { configurable: true, writable: true, value: w[k] });

// A JPEG of one pixel. The size of a picture is the one of its box in Word, because the app measures it again at the import.
const JPEG = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=";
const nota = (t) => `<span data-pie="${encodeURIComponent(t)}"></span>`, celda = (t, d = "td") => `<${d} colspan="1" rowspan="1">${t}</${d}>`;
const ELEMENTOS = {
  "negrita y cursiva": "<p>Uno <strong>dos</strong> <em>tres</em> <strong><em>cuatro</em></strong> y <strong>cin<em>co</em></strong>.</p>",
  "subrayado y tachado": "<p>Uno <u>dos</u> <s>tres</s> y <u><s>cuatro</s></u>, medio<u>dia</u>.</p>",
  "código": "<p>Usa <code>a*b_c `d` &lt;e&gt;</code> aquí.</p>",
  "enlace": '<p>Mira <a href="https://faro.example/a_(b)?x=1&amp;y=2">el <em>faro</em></a> y <a href="mailto:ana@faro.example">a Ana</a>.</p>',
  "todas las marcas juntas": '<p><a href="https://faro.example/"><strong><em><u><s>todo</s></u></em></strong></a></p>',
  "signos de Markdown": "<p>2 * 3 * 4, snake_case_x, *no*, _tampoco_, [a](b), ~~c~~ y `d`.</p><p># Ni título</p><p>- ni lista</p><p>1. ni número</p><p>&gt; ni cita</p><p>| ni | tabla |</p><p>&lt;b&gt; &amp;amp; ni HTML</p>",
  "salto de línea": "<p>Uno<br>dos<br>- tres</p>",
  "nota al pie": `<p>Con nota${nota("Una nota [con] *signos*.")} y otra${nota("Línea uno.\nLínea dos.")}.</p>`,
  "lista": "<ul><li><p>pan</p></li><li><p><strong>sal</strong></p></li></ul><p>Fin.</p>",
  "lista con número de inicio": '<ol start="4"><li><p>cuatro</p></li><li><p>cinco</p></li></ol>',
  "lista de tres niveles": "<ul><li><p>a</p><ol><li><p>a1</p><ul><li><p>a1x</p></li></ul></li><li><p>a2</p></li></ol></li><li><p>b</p></li></ul>",
  "lista con más de un párrafo": "<ol><li><p>uno</p><p>sigue</p></li><li><p>dos</p></li></ol>",
  "dos listas seguidas": "<ul><li><p>a</p></li></ul><ul><li><p>b</p></li></ul><ol><li><p>c</p></li></ol><ol><li><p>d</p></li></ol>",
  "cita": "<p>Dice:</p><blockquote><p>Uno.</p><p>Dos <em>tres</em>.</p></blockquote><p>Fin.</p>",
  "lista en una cita": "<blockquote><p>Uno.</p><ul><li><p>dos</p></li></ul></blockquote>",
  "cita en una lista": "<ul><li><p>a</p><blockquote><p>b</p></blockquote></li></ul>",
  "subtítulos": "<p>a</p><h1>Primero</h1><p>b</p><h2>Segundo <em>nivel</em></h2><p>c</p>",
  "subtítulo de tercer nivel": "<p>a</p><h3>Tercero</h3><p>b</p>",
  "bloque de código": "<pre><code>let x = 1;\n\n  si (x &lt; 2) *no*</code></pre>",
  "corte de escena": "<p>a</p><hr><p>b</p>",
  "tabla con cabecera": `<table><tbody><tr>${celda("<p>Día</p>", "th")}${celda("<p>Hora | min</p>", "th")}</tr><tr>${celda("<p>lunes</p><p>martes</p>")}${celda("<p>6<br><strong>7</strong></p>")}</tr></tbody></table>`,
  "tabla sin cabecera": `<table><tbody><tr>${celda("<p>a</p>")}${celda("<p></p>")}</tr></tbody></table>`,
  "imagen": `<p>a</p><img src="${JPEG}" alt="Un faro &amp; mar" data-w="288" data-h="192" data-ancho="50"><p>b</p>`,
  "imagen con pie": `<p>a</p><img src="${JPEG}" alt="Mapa" data-w="288" data-h="192" data-ancho="50" data-leyenda="El faro &amp; 1901"><p>b</p>`,
  "imagen de una página, arriba": `<p>a</p><img src="${JPEG}" alt="Mapa" data-w="288" data-h="192" data-ancho="100" data-tam="pagina" data-donde="arriba"><p>b</p>`,
  "salto de página": '<p>a</p><hr data-salto=""><p>b</p>',
  "tabla con celdas unidas": '<table><tbody><tr><th colspan="2" rowspan="1"><p>Años</p></th><th colspan="1" rowspan="1"><p>Hecho</p></th></tr><tr><td colspan="1" rowspan="2"><p>1901</p></td><td colspan="1" rowspan="1"><p>Enero</p></td><td colspan="1" rowspan="1"><p>Luz</p></td></tr><tr><td colspan="1" rowspan="1"><p>Mayo</p></td><td colspan="1" rowspan="1"><p>Niebla</p></td></tr></tbody></table>',
  "texto en otro idioma": '<p>Dijo <span lang="fr">bonjour <em>à tous</em></span>.</p>',
  "entrada del índice": '<p>El <span data-idx="faro!historia">faro</span> viejo.</p>',
  "párrafo vacío": "<p>a</p><p></p><p>b</p>",
  "letras de otros alfabetos": "<p>Ψυχή, Война, 海, 😀 y «ñ».</p>",
};
// The elements of a script. A script also has the ones above, but Fountain has signs only for some of them.
const GUION = {
  "encabezado y acción": '<p data-sp="heading">INT. FARO - NOCHE</p><p>Ana <strong>sube</strong>, <em>muy <u>lento</u></em>.</p><p>Una línea.<br>Otra.</p>',
  "personaje, acotación y diálogo": '<p data-sp="character">ANA (V.O.)</p><p data-sp="paren">(susurra)</p><p data-sp="dialogue">No mires.<br>Calla.</p><p data-sp="paren">(pausa)</p><p data-sp="dialogue">Ya.</p><p data-sp="dialogue">Otro párrafo.</p><p>Se va.</p>',
  "personaje sin diálogo": '<p data-sp="character">ANA</p><p>Calla.</p>',
  "transición": '<p data-sp="heading">ESCENA 2</p><p data-sp="transition">CORTE A:</p><p data-sp="transition">FUNDIDO A NEGRO.</p>',
  "viñetas de un cómic": '<p data-sp="heading">VIÑETA 1</p><p>Un faro.</p><p data-sp="heading">VIÑETA 2</p><p data-sp="character">ANA</p><p data-sp="dialogue">¡Hola!</p>',
  "música": '<p data-sp="music">Suena un vals<br>lento</p>',
  "acción que parece otra cosa": "<p>INT. es una abreviatura.</p><p>#uno</p><p>=dos</p><p>&gt;tres</p><p>.cuatro</p><p>...cinco</p><p>@seis</p><p>~siete</p><p>!ocho</p><p>PUM<br>Se cae.</p><p>CORTE A:</p><p>[[no]] /* ni esto */ 2 * 3</p>",
  "cartela y onomatopeya": '<p data-sp="caption">Años después.</p><p data-sp="sfx">BUM</p>',
};
// What comes back, when it is not the same. `n` is the reason.
const PIERDE = {
  docx: {
    "cita en una lista": { queda: "<ul><li><p>a</p><p>b</p></li></ul>", n: "Word no tiene una cita dentro de una lista: queda como párrafo del elemento" },
    "párrafo vacío": { queda: "<p>a</p><p>b</p>", n: "un párrafo vacío es solo espacio" },
    "imagen de una página, arriba": { queda: `<p>a</p><img src="${JPEG}" alt="Mapa" data-w="576" data-h="384" data-ancho="100"><p>b</p>`, n: "la página entera y el sitio son de «Maquetar»" },
    "texto en otro idioma": { queda: "<p>Dijo bonjour <em>à tous</em>.</p>", n: "Word pone un idioma a cada trozo de texto: no se sabe cuál puso quien escribe" },
    "entrada del índice": { queda: "<p>El faro viejo.</p>", n: "las entradas solo salen en el índice del libro" },
  },
  md: {
    "subtítulo de tercer nivel": { queda: "<p>a</p><h2>Tercero</h2><p>b</p>", n: "Markdown tiene seis niveles: del tercero en adelante bajan al segundo" },
    "imagen": { queda: "<p>a</p><p><em>[Un faro &amp; mar]</em></p><p>b</p>", n: "un archivo de Markdown es uno solo: de la imagen queda su descripción" },
    "párrafo vacío": { queda: "<p>a</p><p>b</p>", n: "un párrafo vacío es solo espacio" },
    "imagen con pie": { queda: "<p>a</p><p><em>[Mapa. El faro &amp; 1901]</em></p><p>b</p>", n: "de la imagen quedan su descripción y su pie" },
    "imagen de una página, arriba": { queda: "<p>a</p><p><em>[Mapa]</em></p><p>b</p>", n: "de la imagen queda su descripción" },
    "salto de página": { queda: "<p>a</p><p>b</p>", n: "Markdown no tiene páginas" },
    "tabla con celdas unidas": { queda: `<table><tbody>${[["Años", "", "Hecho"], ["1901", "Enero", "Luz"], ["", "Mayo", "Niebla"]].map((f, i) => `<tr>${f.map((x) => celda(`<p>${x}</p>`, i ? "td" : "th")).join("")}</tr>`).join("")}</tbody></table>`, n: "Markdown no une celdas: cada una queda en su primer sitio" },
    "texto en otro idioma": { queda: "<p>Dijo bonjour <em>à tous</em>.</p>", n: "Markdown no tiene idiomas" },
    "entrada del índice": { queda: "<p>El faro viejo.</p>", n: "las entradas solo salen en el índice del libro" },
  },
  html: { "entrada del índice": { queda: "<p>El faro viejo.</p>", n: "las entradas solo salen en el índice del libro" } },
  fountain: {
    "subrayado y tachado": { queda: "<p>Uno <u>dos</u> tres y <u>cuatro</u>, medio<u>dia</u>.</p>", n: "Fountain no tiene tachado" },
    "código": { queda: "<p>Usa a*b_c `d` &lt;e&gt; aquí.</p>", n: "Fountain no tiene código" },
    "enlace": { queda: "<p>Mira el <em>faro</em> y a Ana.</p>", n: "Fountain no tiene enlaces: queda su texto" },
    "todas las marcas juntas": { queda: "<p><strong><em><u>todo</u></em></strong></p>", n: "Fountain no tiene tachado ni enlaces" },
    "nota al pie": { queda: '<p><span data-c="0"><span data-c="0">Con nota y otra.</span></span></p>', n: "una nota al pie pasa a comentario" },
    "lista": { queda: "<p>pan</p><p><strong>sal</strong></p><p>Fin.</p>", n: "Fountain no tiene listas: queda un párrafo por elemento" },
    "lista con número de inicio": { queda: "<p>cuatro</p><p>cinco</p>", n: "Fountain no tiene listas" },
    "lista de tres niveles": { queda: "<p>a</p><p>a1</p><p>a1x</p><p>a2</p><p>b</p>", n: "Fountain no tiene listas" },
    "lista con más de un párrafo": { queda: "<p>uno</p><p>sigue</p><p>dos</p>", n: "Fountain no tiene listas" },
    "dos listas seguidas": { queda: "<p>a</p><p>b</p><p>c</p><p>d</p>", n: "Fountain no tiene listas" },
    "cita": { queda: "<p>Dice:</p><p>Uno.</p><p>Dos <em>tres</em>.</p><p>Fin.</p>", n: "Fountain no tiene citas" },
    "lista en una cita": { queda: "<p>Uno.</p><p>dos</p>", n: "Fountain no tiene citas ni listas" },
    "cita en una lista": { queda: "<p>a</p><p>b</p>", n: "Fountain no tiene citas ni listas" },
    "subtítulos": { queda: "<p>a</p><p>Primero</p><p>b</p><p>Segundo <em>nivel</em></p><p>c</p>", n: "un guion no tiene subtítulos: queda su texto" },
    "subtítulo de tercer nivel": { queda: "<p>a</p><p>Tercero</p><p>b</p>", n: "un guion no tiene subtítulos: queda su texto" },
    "bloque de código": { queda: "<p>let x = 1;<br>si (x &lt; 2) *no*</p>", n: "Fountain no tiene código: quedan sus líneas" },
    "corte de escena": { queda: "<p>a</p><p>b</p>", n: "en un guion, una escena es otro elemento del árbol" },
    "tabla con cabecera": { queda: "<p>Día</p><p>Hora | min</p><p>lunes</p><p>martes</p><p>6<br><strong>7</strong></p>", n: "Fountain no tiene tablas: queda un párrafo por celda" },
    "tabla sin cabecera": { queda: "<p>a</p>", n: "Fountain no tiene tablas" },
    "imagen": { queda: "<p>a</p><p>b</p>", n: "Fountain no tiene imágenes" },
    "párrafo vacío": { queda: "<p>a</p><p>b</p>", n: "un párrafo vacío es solo espacio" },
    "imagen con pie": { queda: "<p>a</p><p>b</p>", n: "Fountain no tiene imágenes" },
    "imagen de una página, arriba": { queda: "<p>a</p><p>b</p>", n: "Fountain no tiene imágenes" },
    "salto de página": { queda: "<p>a</p><p>b</p>", n: "el salto de página es de un libro" },
    "tabla con celdas unidas": { queda: "<p>Años</p><p>Hecho</p><p>1901</p><p>Enero</p><p>Luz</p><p>Mayo</p><p>Niebla</p>", n: "Fountain no tiene tablas" },
    "texto en otro idioma": { queda: "<p>Dijo bonjour <em>à tous</em>.</p>", n: "Fountain no tiene idiomas" },
    "entrada del índice": { queda: "<p>El faro viejo.</p>", n: "las entradas solo salen en el índice del libro" },
    "cartela y onomatopeya": { queda: "<p>Años después.</p><p>BUM</p>", n: "Fountain no tiene cartela ni onomatopeya: quedan como acción" },
  },
};

const vite = await createServer({ server: { middlewareMode: true, hmr: false, ws: false, watch: null }, appType: "custom", logLevel: "error" });
const fallos = [];
try {
  const cargar = (m) => vite.ssrLoadModule(m), [{ NUCLEO }, { docDe, htmlDe }, { leerDocumento, estructura }, { printHtml, toDocxFiles, zip }, { toMarkdown }, { leerPagina }, { leerFountain }, { fountain }] = await Promise.all(["/src/editorExtra.ts", "/src/marcas.ts", "/src/importar.ts", "/src/export.ts", "/src/markdown.ts", "/src/leerPagina.ts", "/src/guion/leerFountain.ts", "/src/guion/guion.ts"].map(cargar));
  const normal = (html) => htmlDe(docDe(html, NUCLEO)), igual = (a, b) => a.replace(/ style="[^"]*"/g, "") === b.replace(/ style="[^"]*"/g, "");
  const caps = Object.entries(ELEMENTOS).map(([title, content], i) => ({ id: `c${i}`, kind: "chapter", title, content, children: [] }));
  const libro = { id: "l", kind: "book", title: "La obra", meta: { author: "Ana Mar", year: "2026", blurb: "Una sinopsis." }, children: [{ id: "p", kind: "part", title: "Uno", children: caps }] };
  const texto = (s) => new TextEncoder().encode(s), hojas = (es) => es.flatMap((e) => (e.tipo === "chapter" ? [e] : hojas(e.hijos)));
  const mirar = (f, caps, vuelta) => caps.forEach((c, i) => {
    const espera = normal(PIERDE[f][c.title]?.queda ?? c.content), hay = normal(vuelta[i]);
    if (!igual(espera, hay)) fallos.push(`${f} · ${c.title}\n  espera ${espera}\n  hay    ${hay}`);
  });
  const foto = async (url) => ({ url, w: 288, h: 192 }); // the app reads the size from the picture
  const FORMATOS = { docx: async () => leerDocumento("x.docx", await zip(toDocxFiles(libro))), md: async () => leerDocumento("x.md", texto(toMarkdown(libro))), html: () => leerPagina(texto(printHtml(libro)), foto) };
  for (const [f, leer] of Object.entries(FORMATOS)) {
    const d = await leer(), arbol = estructura(d.bloques, "x", d.capitulo), vuelta = hojas(arbol);
    assert.deepEqual(arbol.map((e) => [e.tipo, e.titulo]), [["part", "Uno"]], `${f}: la estructura`);
    assert.deepEqual([d.titulo, d.autor, d.descripcion, d.avisos], ["La obra", "Ana Mar", "Una sinopsis.", []], `${f}: los datos de la obra`);
    assert.deepEqual(vuelta.map((e) => e.titulo), caps.map((c) => c.title), `${f}: los capítulos`);
    mirar(f, caps, vuelta.map((e) => e.html));
  }
  // Fountain is for a script: each element is a scene, and the scenes are in an act.
  const escenas = Object.entries({ ...ELEMENTOS, ...GUION }).map(([title, content], i) => ({ id: `e${i}`, kind: "scene", title, content, summary: i ? undefined : "Uno.\nDos.", children: [] }));
  const guion = { ...libro, kind: "script", children: [{ id: "p", kind: "act", title: "Acto 1", summary: "El faro.", children: escenas }] };
  const { obra, comentarios } = leerFountain(fountain(guion)), [acto] = obra.children;
  assert.deepEqual([obra.kind, obra.title, obra.meta, obra.children.length, acto.kind, acto.title, acto.summary, acto.children[0].summary], ["script", "La obra", libro.meta, 1, "act", "Acto 1", "El faro.", "Uno.\nDos."]);
  assert.deepEqual(acto.children.map((e) => e.title), escenas.map((e) => e.title), "fountain: las escenas");
  assert.deepEqual(comentarios.map((c) => c.texto), ["Una nota [con] *signos*.", "Línea uno. Línea dos."]);
  mirar("fountain", escenas, acto.children.map((e) => e.content.replace(/data-c="[^"]*"/g, 'data-c="0"')));
  // A page that is not from Shakes: only its text and its titles, and nothing from the internet.
  const ajena = await leerPagina(texto(`<!doctype html><html lang="es-AR"><head><title>Mi blog</title><meta name="Author" content="Eva"><style>p{color:red}</style></head><body><nav><a href="/">Inicio</a></nav><main><h1>La casa</h1><div>Texto\n   suelto<script>alert(1)</script></div><h2>Capítulo 1</h2><p onclick="x()" style="font-weight:bold">Era <i>de</i>\n noche.<img src="https://faro.example/a.png"></p><p align="center">* * *</p><p>Fin.<a href="javascript:alert(1)">no</a></p><h2>Capítulo 2</h2><blockquote>Una cita.</blockquote><h3>Un tema</h3><p>Más.</p></main></body></html>`), foto);
  assert.deepEqual([ajena.titulo, ajena.autor, ajena.idioma, ajena.avisos], ["La casa", "Eva", "es-AR", [{ que: "imagenes", n: 1 }, { que: "escenas", n: 1 }]]);
  assert.deepEqual(estructura(ajena.bloques, "Mi blog").map((e) => [e.titulo, e.html]), [["Mi blog", "<p>Texto suelto</p>"], ["Capítulo 1", "<p><strong>Era <em>de</em> noche.</strong></p><hr><p>Fin.no</p>"], ["Capítulo 2", "<blockquote><p>Una cita.</p></blockquote><hr><p>Más.</p>"]]);
  for (const [f, x] of Object.entries(PIERDE)) for (const k of Object.keys(x)) assert.ok(k in ELEMENTOS || (f === "fountain" && k in GUION), `${f}: «${k}» no es un elemento`);
} finally { await vite.close(); }
if (fallos.length) { console.error(`${fallos.length} diferencias sin declarar:\n${fallos.join("\n")}`); process.exit(1); }
console.log(`ida y vuelta: ${Object.keys(ELEMENTOS).length} elementos (y ${Object.keys(GUION).length} de guion) en ${Object.keys(PIERDE).length} formatos; solo cambia lo declarado (${Object.values(PIERDE).reduce((n, x) => n + Object.keys(x).length, 0)} casos)`);
