// Pruebas de la interfaz: monta la app en jsdom (Vite compila el TSX) y la usa como lo haría una persona.
// Ejecutar: node scripts/ui.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import { createServer } from "vite";

// ---------- Navegador simulado ----------
const dom = new JSDOM('<!doctype html><div id="root"></div>', { url: "http://localhost/", pretendToBeVisual: true });
const w = dom.window;
for (const k of ["window", "document", "navigator", "HTMLElement", "HTMLInputElement", "Element", "Node", "Text", "DocumentFragment", "MutationObserver", "Event", "EventTarget", "CustomEvent", "KeyboardEvent", "MouseEvent", "DOMParser", "getComputedStyle", "requestAnimationFrame", "cancelAnimationFrame", "localStorage", "Range", "getSelection", "innerHeight", "innerWidth"])
  Object.defineProperty(globalThis, k, { configurable: true, writable: true, value: typeof w[k] === "function" && /^[a-z]/.test(k) ? w[k].bind(w) : w[k] });
// lo que jsdom no trae y usan la app o el editor
globalThis.matchMedia = w.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
globalThis.CSS = { escape: (s) => s };
w.Element.prototype.scrollIntoView = () => {};
w.Range.prototype.getClientRects = () => [];
w.Range.prototype.getBoundingClientRect = () => ({ top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 });
Object.assign(w.HTMLDialogElement.prototype, { showModal() { this.open = true; }, close() { this.open = false; } });
w.document.elementFromPoint = () => null;
w.document.fonts = { add() {} };
globalThis.FontFace = class { async load() { return this; } };
// The Worker of the analysis runs here, in the same thread. The others do nothing.
globalThis.Worker = class {
  constructor(url) { this.analisis = String(url).includes("analisisWorker"); }
  async postMessage(m) {
    if (!this.analisis) return;
    this.atender ??= vite.ssrLoadModule("/src/analisis.ts").then((x) => x.crearAnalisis((r) => { if (!this.fin) this.onmessage?.({ data: structuredClone(r) }); }));
    (await this.atender)(structuredClone(m));
  }
  terminate() { this.fin = true; }
};
const red = globalThis.fetch;
globalThis.fetch = async (url, o) => {
  const ruta = String(url).replace(/^\/@fs\//, "").replace(/^\//, "").split("?")[0];
  if (ruta.includes("node_modules")) return new Response(readFileSync(ruta));
  if (/lexico-\w+\.bin$/.test(ruta)) return new Response(readFileSync("public/" + ruta.split("/").pop()));
  return red(url, o);
};
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const errores = [];
const consola = console.error;
console.error = (...a) => { const t = a.map(String).join(" "); if (!/indexedDB|not wrapped in act|IndexedDB/i.test(t)) errores.push(t); };

const vite = await createServer({ server: { middlewareMode: true, hmr: false, watch: null }, appType: "custom", logLevel: "error" });
try {
  const React = await import("react");
  const { createRoot } = await import("react-dom/client");
  const { act } = React;
  const cargar = (m) => vite.ssrLoadModule(m);
  const { default: App } = await cargar("/src/App.tsx");
  const { Welcome } = await cargar("/src/Welcome.tsx");
  const { saveSettings } = await cargar("/src/settings.ts");
  const tree = await cargar("/src/tree.ts");
  const { fichas } = await cargar("/plugins/index.ts");
  const { LimiteHerramienta, alApagarHerramienta, cargarHerramienta, ejecutar, extensionesDe, hostPara } = await cargar("/src/herramientas.tsx");

  saveSettings({ lang: "es" });
  const caja = document.getElementById("root");
  const esperar = (ms = 20) => act(() => new Promise((r) => setTimeout(r, ms)));
  const hasta = async (f, que) => { for (let i = 0; i < 150; i++) { const x = f(); if (x) return x; await esperar(); } assert.fail(`no apareció: ${que}\n${caja.textContent.slice(0, 600)}`); };
  const boton = (texto, en = document) => [...en.querySelectorAll("button")].find((b) => b.textContent.trim() === texto || b.getAttribute("aria-label") === texto);
  const pulsar = async (texto, en) => { const b = await hasta(() => boton(texto, en), `botón «${texto}»`); await act(async () => b.click()); await esperar(); };
  const ve = (texto) => hasta(() => caja.textContent.includes(texto), `texto «${texto}»`);

  // Pantalla de inicio
  let root = createRoot(caja);
  await act(async () => root.render(React.createElement(Welcome, { onOpen() {}, update: null, onUpdate() {} })));
  await ve("En blanco");
  await act(async () => root.unmount());

  // Un fallo de dibujo en una pestaña no afecta al resto, y se puede reintentar
  {
    const { Limite } = await cargar("/src/Limite.tsx"), e = React.createElement, previos = errores.length;
    let roto = true;
    const Pestana = () => { if (roto) throw new Error("fallo de prueba"); return "pestaña lista"; };
    root = createRoot(caja);
    await act(async () => root.render(e("div", null, "resto de la app", e(Limite, { origen: "prueba" }, e(Pestana)))));
    assert.ok(caja.textContent.includes("resto de la app") && caja.querySelector("[role=alert]"));
    roto = false;
    await pulsar("Reintentar", caja);
    assert.ok(caja.textContent.includes("pestaña lista"));
    await act(async () => root.unmount());
    errores.length = previos; // React escribe en la consola el error de prueba
  }

  // REN-03: a piece with `estable` is drawn again only when its data change, and its handlers call the newest ones
  {
    const { estable } = await cargar("/src/ui/estable.tsx"), e = React.createElement, visto = [];
    let veces = 0;
    const Pieza = estable(({ n, onA, menu, lista }) => { veces++; return e("button", { onClick: () => { onA(); menu.onB?.(); } }, `${n} ${lista.length} ${menu.onB ? "con" : "sin"}`); });
    const pintar = (n, con = true) => act(async () => root.render(e(Pieza, { n, onA: () => visto.push("a" + n), menu: { x: 1, onB: con ? () => visto.push("b" + n + con) : undefined }, lista: ["fijo"] })));
    root = createRoot(caja);
    await pintar(1); await pintar(1); await pintar(1);
    assert.equal(veces, 1);
    await pintar(2);
    assert.ok(veces === 2 && caja.textContent === "2 1 con");
    await act(async () => caja.querySelector("button").click());
    assert.deepEqual(visto, ["a2", "b2true"]);
    await pintar(2, false);
    assert.ok(veces === 3 && caja.textContent === "2 1 sin", "un control que desaparece sí es un cambio");
    await act(async () => root.unmount());
  }

  // Contrato del editor (SEG-08): sin ninguna herramienta, lo que hay en el texto sale igual que entró
  {
    const { Editor } = await import("@tiptap/core"), { LEER_TEXTO, NUCLEO } = await cargar("/src/editorExtra.ts"), { palabrasDoc } = await cargar("/src/SceneEditor.tsx");
    const pie = encodeURIComponent("Una nota, con «comillas» y 100 %");
    for (const html of [
      "<h1>Título</h1><h2>Dos</h2><h3>Tres</h3><p>Uno <strong>negrita</strong>, <em>cursiva</em>, <u>subrayado</u>, <s>tachado</s> y <code>código</code>.</p>",
      '<p>Un <strong><em>doble</em></strong> y <a target="_blank" rel="noopener noreferrer nofollow" href="https://ejemplo.org/a?b=1">enlace</a>.</p>',
      '<ul><li><p>a</p><ul><li><p>dentro</p></li></ul></li></ul><ol start="3"><li><p>tres</p></li></ol><blockquote><p>cita</p></blockquote><pre><code>a  b</code></pre><hr><p>verso<br>verso</p>',
      '<p>Ana <span data-nota="Revisar &quot;esto&quot;" class="nota" title="Revisar &quot;esto&quot;">dudó</span> al entrar.</p>',
      `<p>Texto<span data-pie="${pie}" title="${decodeURIComponent(pie)}"></span>.</p>`,
      '<img src="data:image/jpeg;base64,AAAA" alt="Mapa" data-w="800" data-h="600" data-ancho="75" style="width:75%">',
      '<img src="data:image/jpeg;base64,AAAA" alt="Mapa" data-w="800" data-h="600" data-ancho="75" data-leyenda="El faro &amp; 1901" data-tam="pagina" data-donde="arriba" style="width:75%">', // the caption that is on the screen is not in the text
      '<p>Dijo <span lang="fr">bonjour <em>à tous</em></span>.</p>',
      '<table><tbody><tr><th colspan="2" rowspan="1"><p>Cabecera</p></th></tr><tr><td colspan="1" rowspan="1"><p>a</p></td><td colspan="1" rowspan="1"><p>b</p></td></tr></tbody></table>',
      // Format 3: cuts with their id, a page break, anchors, sources, the index and the recorded changes
      '<p>a</p><hr data-escena="c~1"><p>b</p><hr data-salto=""><p>c</p>',
      '<p>Uno <span data-c="k1">dos <strong>tres</strong></span><strong> cuatro</strong> <span data-idx="Faros">faro</span>.</p>',
      '<p><span data-c="k1">Uno <span data-c="k2">dos</span></span><span data-c="k2"> tres</span></p>',
      '<p>Según ella<cite data-f="f1" data-p="12-14"></cite>.</p>',
      '<p>la <em>rosa</em><span data-hiato="1"> </span>encendida<br>y sola</p>', // a synalepha that the user broke (FMT-02)
      '<p>el <del data-r="r1">viejo</del><ins data-r="r2">antiguo</ins> <span data-rf="r3"><em>faro</em></span></p><p data-rp="ins:r2">y <s>otro</s></p><hr data-escena="c~2" data-rp="del:r4">',
      ...["heading", "character", "paren", "dialogue", "transition", "caption", "music", "sfx"].map((x) => `<p data-sp="${x}">Línea</p>`),
      "<p>dos  espacios y uno al final </p><p></p>",
    ]) {
      const ed = new Editor({ extensions: NUCLEO, content: html, parseOptions: LEER_TEXTO });
      assert.equal(palabrasDoc(ed.state.doc), tree.countWords(html), "the count of the status bar and the count of the project are the same: " + html);
      assert.equal(ed.getHTML().replace(/width: 75%;/, "width:75%"), html);
      ed.destroy();
    }
  }

  // The citations in the editor (INV-05) and a note that goes in the text (INV-04): the document keeps only the source and the page
  {
    const { Editor } = await import("@tiptap/core"), { NUCLEO } = await cargar("/src/editorExtra.ts"), x = await cargar("/src/investigacion/enTexto.ts"), { estiloDe } = await cargar("/src/tipografia.ts");
    let estilo = "APA";
    const abiertas = [], ver = { texto: (f, p) => `${estilo} ${f} ${p}`, titulo: (f) => (f === "f1" ? "El faro" : null) }, caja = document.body.appendChild(document.createElement("div"));
    const ed = new Editor({ element: caja, extensions: [...NUCLEO, x.Citas(() => ver, (_, c) => abiertas.push(c))], content: '<p>Uno<cite data-f="f1" data-p="3"></cite> y <cite data-f="no"></cite></p>' });
    const citas = () => [...caja.querySelectorAll("cite")].map((c) => [c.textContent, c.className, c.title]);
    assert.deepEqual(citas(), [["APA f1 3", "cita", "El faro"], ["APA no ", "cita falta", "La fuente de esta cita ya no está en el proyecto."]]);
    const antes = ed.getHTML();
    estilo = "MLA";
    x.repintarCitas(ed.view);
    assert.deepEqual([citas()[0][0], ed.getHTML()], ["MLA f1 3", antes], "another style changes what is on the screen, not the document");
    ed.commands.setNodeSelection(4);
    ed.commands.keyboardShortcut("Enter");
    assert.deepEqual(abiertas, [{ pos: 4, fuente: "f1", paginas: "3" }]);
    x.cambiarCita(ed, 4, "f1", " 7 ");
    x.cambiarCita(ed, ed.state.doc.content.size - 2, null);
    assert.equal(ed.getHTML(), '<p>Uno<cite data-f="f1" data-p="7"></cite> y </p>');
    x.cambiarCita(ed, 1, null);
    assert.ok(ed.getHTML().includes("Uno"), "a place that is not a citation now stays as it is");
    const es = estiloDe("es"), poner = (html, n, limite = 40) => { ed.commands.setContent(html); ed.commands.setTextSelection(ed.state.doc.content.size - 1); x.insertarNota(ed, { id: "n", capitulos: [], ...n }, es, limite); return ed.getHTML(); };
    assert.equal(poner("<p>Dijo:</p>", { tipo: "cita", texto: "“Todo\n se apagó”", fuenteId: "f1", pagina: "9" }), '<p>Dijo: «Todo se apagó» <cite data-f="f1" data-p="9"></cite></p>');
    assert.equal(poner("<p>Dijo: </p>", { tipo: "idea", texto: "Nadie <vino>" }), "<p>Dijo: Nadie &lt;vino&gt;</p>");
    assert.equal(poner("<p>Dijo:</p>", { tipo: "cita", texto: "Uno dos.\nTres.", fuenteId: "f1" }, 3).replace(/<p><\/p>$/, ""), '<p>Dijo:</p><blockquote><p>Uno dos.</p><p>Tres. <cite data-f="f1"></cite></p></blockquote>');
    ed.commands.setContent("<p>Uno</p>"); ed.commands.setTextSelection({ from: 1, to: 4 });
    x.insertarCita(ed, "f1", "");
    assert.equal(ed.getHTML(), '<p>Uno <cite data-f="f1"></cite></p>', "the citation goes after the selection");
    assert.equal(x.citasEnHtml('<p>a <cite data-f="f1" data-p="1&amp;2"></cite></p>', ver), '<p>a <cite class="cita">MLA f1 1&amp;2</cite></p>');
    ed.destroy(); caja.remove();
  }

  // The search finds the same text in the HTML and in the editor (EDI-03): the same blocks, also with notes, tables, lists and recorded changes
  {
    const { NUCLEO } = await cargar("/src/editorExtra.ts"), { docDe, htmlDe } = await cargar("/src/marcas.ts"), { bloquesDe } = await cargar("/src/bloques.ts"), { bloquesDoc, rangoDe } = await cargar("/src/Buscar.tsx");
    let semilla = 7;
    const azar = (l) => l[(semilla = (semilla * 48271) % 2147483647) % l.length], veces = (n, f) => Array.from({ length: 1 + (semilla = (semilla * 48271) % 2147483647) % n }, f).join("");
    const letras = () => veces(5, () => { const x = azar(["a", "b ", "&amp;", "é", "<br>", "&nbsp;", "«c»", '<span data-pie="x"></span>']), [ini, fin] = azar([["", ""], ["", ""], ["<em>", "</em>"], ["<strong>", "</strong>"], ['<span data-c="k">', "</span>"], ['<del data-r="1">', "</del>"], ['<ins data-r="2">', "</ins>"]]); return ini + x + fin; });
    const p = () => `<p${azar(["", "", "", ' data-rp="ins:2"', ' data-rp="del:1"'])}>${azar([letras(), letras(), ""])}</p>`;
    const bloque = () => azar([p, p, p, () => `<h2>${letras()}</h2>`, () => "<hr>", () => `<ul><li>${p()}<ul><li>${p()}</li></ul></li></ul>`, () => `<blockquote>${p()}${p()}</blockquote>`, () => "<pre><code>a  b</code></pre>", () => `<table><tbody><tr><td>${p()}</td><td>${p()}${p()}</td></tr></tbody></table>`])();
    for (let i = 0; i < 600; i++) {
      const doc = docDe(veces(4, bloque), NUCLEO), html = htmlDe(doc), suyo = bloquesDoc(doc);
      assert.deepEqual(suyo.map((b) => b.texto), bloquesDe(html).map((b) => b.texto), html);
      for (const { texto, trozos } of suyo) for (const [en, pos, largo] of trozos) assert.equal(doc.textBetween(pos, pos + largo, "", "\n"), texto.slice(en, en + largo), html);
    }
    const doc = docDe("<p>uno dos</p><p>tres</p>", NUCLEO);
    assert.deepEqual(rangoDe(doc, 5, 12), { ini: [0, 4], fin: [1, 2] });
    assert.equal(rangoDe(doc, 8, 9), null, "a selection without text");
  }

  // ESC-03: a chapter divided at any position keeps all its text, and the two parts are correct documents
  {
    const { NUCLEO } = await cargar("/src/editorExtra.ts"), { docDe, htmlDe, escenaEn, partir } = await cargar("/src/marcas.ts");
    const en = (html, busca, d = 0) => { const doc = docDe(html, NUCLEO); let pos; doc.descendants((n, p) => { if (pos === undefined && n.isText && n.text.includes(busca)) pos = p + n.text.indexOf(busca) + d; }); return [doc, pos]; };
    const div = (...x) => partir(...en(...x)).map((n) => htmlDe(n));
    assert.deepEqual(div("<p>Uno dos.</p><p>Tres.</p>", "dos"), ["<p>Uno </p>", "<p>dos.</p><p>Tres.</p>"]);
    assert.deepEqual([div("<p>Uno.</p><p>Tres.</p>", "Tres"), div("<p>Uno.</p><p>Tres.</p>", "Uno.", 4)], [["<p>Uno.</p>", "<p>Tres.</p>"], ["<p>Uno.</p>", "<p>Tres.</p>"]], "at the edge of a paragraph no empty one stays");
    assert.deepEqual(div("<ul><li><p>a</p></li><li><p>bc</p></li></ul>", "c"), ["<ul><li><p>a</p></li><li><p>b</p></li></ul>", "<ul><li><p>c</p></li></ul>"]);
    assert.deepEqual(div("<p>x</p><blockquote><p>cita</p></blockquote>", "cita"), ["<p>x</p>", "<blockquote><p>cita</p></blockquote>"]);
    const [t1, t2] = div("<p>x</p><table><tbody><tr><td><p>uno</p></td><td><p>dos</p></td></tr></tbody></table><p>y</p>", "dos", 1);
    assert.ok(t1 === "<p>x</p>" && t2.startsWith("<table") && t2.endsWith("<p>y</p>"), "a table goes complete to the second part");
    const todo = '<p>Uno <em>dos</em>.</p><hr data-escena="s2"><ul><li><p>tres</p><p>cuatro</p></li></ul><p></p><blockquote><p>cinco</p></blockquote><table><tbody><tr><td><p>seis</p></td></tr></tbody></table><p>siete</p>', doc = docDe(todo, NUCLEO);
    for (let pos = 1; pos < doc.content.size; pos++) {
      const [a, b] = partir(doc, pos);
      if (a.content.size) a.check(); // the first part can be empty: the tree puts an empty paragraph there
      if (b.content.size) b.check();
      assert.equal(a.textContent + b.textContent, doc.textContent, `position ${pos}`);
    }
    const [d1, p1] = en(todo, "dos"), [, p2] = en(todo, "cinco");
    assert.deepEqual([escenaEn(d1, p1), escenaEn(d1, p2)], [undefined, "s2"]);
  }

  // The keys, the typography and what comes from the clipboard, in the editor (EDI-06, EDI-10, EDI-11, EDI-13)
  {
    const { Editor } = await import("@tiptap/core"), { NUCLEO, Pegado, Tipografia } = await cargar("/src/editorExtra.ts"), { Teclas } = await cargar("/src/ordenes.ts"), { estiloDe } = await cargar("/src/tipografia.ts");
    let estilo = estiloDe("es");
    const nuevo = (content) => { const e = new Editor({ element: document.createElement("div"), extensions: [...NUCLEO, Teclas(() => ({ avisar() {}, comentar() {} })), Tipografia(() => estilo), Pegado(() => () => {})], content }); e.commands.setTextSelection(e.state.doc.content.size - 1); return e; };
    const escribir = (e, s) => { for (const c of s) { const { from, to } = e.state.selection; if (!e.view.someProp("handleTextInput", (f) => f(e.view, from, to, c, () => e.state.tr))) e.view.dispatch(e.state.tr.insertText(c, from, to)); } };
    const pulsa = (e, key, code, m = {}) => { const ev = new KeyboardEvent("keydown", { key, code, ctrlKey: true, bubbles: true, cancelable: true, ...m }); e.view.dom.dispatchEvent(ev); return ev.defaultPrevented; };
    let e = nuevo("<p></p>");
    escribir(e, '-Ven -dijo-. "Sí"...');
    assert.equal(e.getHTML(), "<p>—Ven -dijo-. «Sí»…</p>");
    e.commands.undo();
    assert.equal(e.getText(), "—Ven -dijo-. «Sí»...", "Ctrl+Z gives back what was typed");
    e.commands.setContent("<pre><code></code></pre>");
    escribir(e, '"');
    assert.equal(e.getHTML(), '<pre><code>"</code></pre><p></p>', "not in the code");
    estilo = null;
    e.commands.setContent("<p></p>");
    escribir(e, '"a"--');
    assert.equal(e.getText(), '"a"--', "with the setting off");
    e.destroy();

    e = nuevo("<p>hola</p>");
    e.commands.selectAll();
    assert.ok(pulsa(e, "S", "KeyS", { shiftKey: true }), "the browser does not get it");
    assert.equal(e.getHTML(), "<p>hola</p>", "«Save as» is not the strikethrough");
    pulsa(e, "X", "KeyX", { shiftKey: true });
    pulsa(e, "и", "KeyB");
    assert.equal(e.getHTML(), "<p><strong><s>hola</s></strong></p>");
    saveSettings({ atajos: { negrita: "Ctrl+J" } });
    pulsa(e, "b", "KeyB");
    assert.ok(e.isActive("bold"), "Ctrl+B is free now, and TipTap does not have it");
    pulsa(e, "j", "KeyJ");
    assert.ok(!e.isActive("bold"));
    saveSettings({ atajos: {} });
    e.destroy();

    const pegar = (en, datos, files = []) => en.view.dom.dispatchEvent(Object.assign(new Event("paste", { bubbles: true, cancelable: true }), { clipboardData: { getData: (k) => datos[k] ?? "", files } }));
    e = nuevo("<p></p>");
    pegar(e, { "text/html": `<p class=MsoNormal>Un <b>faro</b><a style='mso-footnote-id:ftn1' href="#_ftn1" name="_ftnref1"><span>[1]</span></a></p><p class=MsoListParagraph style='mso-list:l0 level1 lfo1'><span style='mso-list:Ignore'>1.</span>uno</p><p class=MsoNormal><o:p>&nbsp;</o:p></p><p class=MsoNormal>⁂</p><p class=MsoNormal>fin</p><div style='mso-element:footnote-list'><div style='mso-element:footnote' id=ftn1><p class=MsoFootnoteText><a style='mso-footnote-id:ftn1' href="#_ftnref1" name="_ftn1">[1]</a> Luz</p></div></div>`, "text/plain": "x" });
    assert.equal(e.getHTML(), '<p>Un <strong>faro</strong><span data-pie="Luz" title="Luz"></span></p><ol><li><p>uno</p></li></ol><hr><p>fin</p>');
    e.commands.setContent("<p></p>");
    pegar(e, { "text/plain": "uno\n* * *\ncafe\u0301" });
    assert.equal(e.getHTML(), "<p>uno</p><hr><p>café</p>");
    e.destroy();
  }

  // The record of changes in the real editor (REV-01), and the ids of the cuts when the user copies and moves a scene (ESC-01)
  {
    const { Editor } = await import("@tiptap/core"), { LEER_TEXTO, NUCLEO } = await cargar("/src/editorExtra.ts"), { Cortes, Registrado, docDe, htmlDe } = await cargar("/src/marcas.ts");
    const { grupos, resolver } = await cargar("/src/registro.ts"), { Transform } = await import("@tiptap/pm/transform"), { htmlFinal } = await cargar("/src/texto.ts");
    const reg = { activo: false, autor: "Ana", cambios: new Map(), limites: [], alta(c) { this.cambios.set(c.id, c); }, alLimite(h) { this.limites.push(h); } };
    const nuevo = (content) => new Editor({ extensions: [...NUCLEO, Cortes(() => [{ id: "k1" }]), Registrado(() => reg)], content, parseOptions: LEER_TEXTO });
    const antes = '<p>Uno dos tres</p><hr data-escena="c~1"><p>Fin</p>', ed = nuevo(antes);
    ed.commands.insertContentAt(1, "x");
    assert.ok(!ed.getHTML().includes("data-r"), "without the record, nothing has a mark");
    ed.commands.undo();
    reg.activo = true;
    ed.view.dispatch(ed.state.tr.delete(5, 8));
    ed.view.dispatch(ed.state.tr.insertText("DOS", 8));
    ed.chain().setTextSelection({ from: 1, to: 4 }).toggleBold().run();
    const marcado = ed.getHTML();
    assert.ok(/<del data-r="[^"]+">dos<\/del>/.test(marcado) && /<ins data-r="[^"]+">DOS<\/ins>/.test(marcado) && marcado.includes("data-rf="), marcado);
    assert.equal(htmlFinal(marcado).replace(/<hr[^>]*>/, "<hr>"), "<p><strong>Uno</strong> DOS tres</p><hr><p>Fin</p>");
    assert.equal(tree.countWords(marcado), 4);
    const g = grupos(docDe(marcado, NUCLEO), reg.cambios);
    assert.ok(g.length >= 2 && g.every((x) => x.autor === "Ana"));
    const con = (si) => htmlDe(resolver(new Transform(docDe(marcado, NUCLEO)), si, reg.cambios).doc);
    assert.equal(con(false), antes);
    assert.equal(con(true), '<p><strong>Uno</strong> DOS tres</p><hr data-escena="c~1"><p>Fin</p>');
    assert.deepEqual(reg.limites, []);
    ed.destroy();
    reg.activo = false;
    // The empty paragraph that the editor puts after a last list is not a change of the user
    reg.activo = true; reg.cambios.clear();
    const lista = nuevo("<p>a</p><ul><li><p>b</p></li></ul>");
    lista.view.dispatch(lista.state.tr.setMeta("nada", true));
    assert.ok(lista.getHTML().endsWith("</ul><p></p>") && !reg.cambios.size, lista.getHTML());
    lista.commands.insertContentAt(1, "x");
    assert.ok(reg.cambios.size === 1 && lista.getHTML().endsWith("</ul><p></p>"), lista.getHTML());
    lista.destroy();
    reg.activo = false; reg.cambios.clear();
    // a copy of a cut is a new scene, and it does not take the comment of the first text
    const dos = nuevo('<p>a <span data-c="k1">b</span></p><hr data-escena="c~1"><p>c</p>'), pega = (ed, html) => ed.view.pasteHTML(html, new w.Event("paste"));
    dos.commands.setTextSelection(dos.state.doc.content.size - 1);
    pega(dos, '<p>otra <span data-c="k1">b</span></p><hr data-escena="c~1"><p>fin</p>');
    const copia = dos.getHTML(), ids = [...copia.matchAll(/data-escena="([^"]+)"/g)].map((m) => m[1]);
    assert.ok(ids.length === 2 && ids[0] === "c~1" && ids[1] !== "c~1", copia);
    assert.equal(copia.match(/data-c=/g).length, 1, copia);
    dos.destroy();
    // cut and paste: the same scene
    const tres = nuevo('<p>a</p><hr data-escena="c~1"><p>c</p>');
    tres.commands.deleteRange({ from: 3, to: 4 });
    assert.ok(!tres.getHTML().includes("<hr"), tres.getHTML());
    tres.commands.setTextSelection(tres.state.doc.content.size - 1);
    pega(tres, '<p>x</p><hr data-escena="c~1"><p>y</p>');
    assert.ok(tres.getHTML().includes('data-escena="c~1"'), tres.getHTML());
    tres.destroy();
  }

  // Compare two texts with the real editor (REV-05): both of them come back, and the HTML that is exported and counted is the final text
  {
    const { NUCLEO } = await cargar("/src/editorExtra.ts"), { docDe, htmlDe } = await cargar("/src/marcas.ts"), { comparar } = await cargar("/src/revision.ts"), { grupos, resolver } = await cargar("/src/registro.ts"), { Transform } = await import("@tiptap/pm/transform");
    const { htmlFinal, mapaDe, textoDe } = await cargar("/src/texto.ts"), n = (h) => htmlDe(docDe(h, NUCLEO)), celda = (x) => `<td><p>${x}</p></td>`, tabla = (...x) => `<table><tbody><tr>${x.map(celda).join("")}</tr></tbody></table>`;
    const textos = [
      "<p></p>", "<p>Uno dos tres cuatro.</p><p>Otro párrafo largo aquí.</p><p>Fin.</p>", "<p>Otro párrafo largo aquí.</p><p>Uno dos <strong>tres</strong> cuatro.</p><hr><p>Fin.</p>",
      "<h2>Título</h2><p>Uno <em>dos</em> tres.</p><ul><li><p>a b c</p></li><li><p>d e f</p></li></ul><p>Fin nuevo.</p>", "<ul><li><p>a b x</p></li></ul><p>Fin.</p>", "<ol><li><p>solo uno</p></li></ol>",
      `<p>Uno<span data-pie="nota"></span> dos.</p>${tabla("1", "2")}<p>Fin.</p>`, `<p>Uno<span data-pie="otra"></span> dos.</p>${tabla("1", "3")}<blockquote><p>cita larga de verdad</p><p>más</p></blockquote>`, `${tabla("1")}<p>dos <a href="https://a.es">web</a><br>línea</p>`,
      '<p>dos <a href="https://b.es">web</a><br>otra línea</p><img src="data:image/jpeg;base64,AAAA" alt="x">', "<pre><code>a\nb</code></pre><p>Uno dos tres cuatro.</p>", "<blockquote><p>cita larga de verdad</p></blockquote><p>Uno dos cuatro.</p>",
    ];
    for (const a of textos) for (const b of textos) for (const entrante of [true, false]) {
      const x = comparar(docDe(a, NUCLEO), docDe(b, NUCLEO), { autor: "Eva", fecha: "", de: "v", entrante }), m = new Map(x.cambios.map((c) => [c.id, c])), html = htmlDe(x.doc), con = (si) => htmlDe(resolver(new Transform(docDe(html, NUCLEO)), si, m).doc), donde = `${a} | ${b} | ${entrante}`;
      assert.equal(con(!entrante), n(a), `el texto propio vuelve igual: ${donde}`);
      if (a.startsWith("<pre>") && a !== b) continue; // the own code has no marks: it stays
      const suyo = a !== b && b.startsWith("<pre>") ? "<p>a<br>b</p><p>Uno dos tres cuatro.</p>" : b; // code comes as a paragraph
      assert.equal(con(entrante), n(suyo), `el otro texto llega entero: ${donde}`);
      const final = entrante ? suyo : a;
      assert.equal(textoDe(html).trim(), textoDe(n(final)).trim(), `el texto final del HTML: ${donde}`);
      assert.equal(mapaDe(html).texto, textoDe(html), `las posiciones del HTML: ${donde}`);
      if (final !== "<p></p>") assert.equal(htmlFinal(html), htmlFinal(n(final)), `el HTML final: ${donde}`);
      assert.equal(!!x.cambios.length, n(a) !== n(b), donde);
      if (n(a) !== n(b)) assert.ok(grupos(x.doc, m).length, donde);
    }
    // To Word and back: the same text, format and notes is not a change
    const { toDocxFiles } = await cargar("/src/export.ts"), { estructura } = await cargar("/src/importar.ts"), { leerWord } = await cargar("/src/leerWord.ts"), texto = '<p>Hola <strong>fuerte</strong> y <em>suave</em><span data-pie="una%20nota"></span>.</p><hr><p>Fin.</p>';
    const l = tree.sampleBook(), d = toDocxFiles(tree.update(l, l.children[0].id, (x) => ({ ...x, content: texto }))), html = (function buscar(es) { return es.map((e) => e.html || buscar(e.hijos)).join(""); })(estructura(leerWord(d["word/document.xml"], { notas: d["word/footnotes.xml"] }).bloques, "x"));
    assert.deepEqual(comparar(docDe(texto, NUCLEO), docDe(html, NUCLEO), { autor: "", fecha: "", de: "", entrante: true, parcial: true }).cambios, [], html);
  }

  // The operations on a project: to compare, to decide, the history, to leave, and the old session of 2.x
  {
    const c = await cargar("/src/cambios.ts"), { leerHistorial } = await cargar("/src/decisiones.ts"), hijo = (id, content, title = id) => ({ id, kind: "chapter", title, content, children: [] });
    const base = { ...tree.newProject("book", "L", undefined, "es"), book: { id: "l", kind: "book", title: "L", meta: { author: "Ana" }, children: [hijo("a", '<p>Era <span data-c="k">de noche</span>.</p>'), hijo("b", "<p>Fin.</p>")] } };
    const suyo = { ...base.book, children: [hijo("z", "<p>Era de noche cerrada.</p>", "A "), hijo("b", "<p>Fin.</p>"), hijo("n", "<p>Epílogo.</p>", "Epílogo")] };
    const p = c.compararCon(base, suyo, { nombre: "eva.docx", entrante: true, parcial: true }), [x] = c.pendientesDe(p);
    assert.ok(c.pendientesDe(p).length === 1 && x.lista.length === 1 && x.lista[0].autor === "eva" && x.lista[0].de === "eva.docx" && p.versions.length === 1);
    assert.equal(p.book.children[1], base.book.children[1], "un capítulo sin diferencias no cambia");
    assert.deepEqual([c.comparaciones(p, [x]), c.leerNuevos(p.ext)], [["eva.docx"], [{ titulo: "Epílogo", html: "<p>Epílogo.</p>", de: "eva.docx" }]]);
    const si = c.decidirEn(p, true, { caps: ["a"] }), no = c.decidirEn(p, false, { caps: ["a"], ids: x.lista[0].ids });
    assert.equal(si.book.children[0].content, '<p>Era <span data-c="k">de noche</span> cerrada.</p>');
    assert.equal(no.book.children[0].content, base.book.children[0].content);
    assert.deepEqual([si, no].map((q) => leerHistorial(q.ext).map((d) => [d.titulo, d.antes, d.despues, d.autor, d.resultado, d.de])), [[["a", "", " cerrada", "eva", "aceptado", "eva.docx"]], [["a", "", " cerrada", "eva", "rechazado", "eva.docx"]]]);
    assert.equal(c.decidirEn(p, true, { caps: ["a"], autor: "otra" }).book, p.book, "los de otro autor no cambian");
    const fuera = c.dejarComparacion(p, "eva.docx");
    assert.ok(fuera.book.children[0].content === base.book.children[0].content && !c.leerNuevos(fuera.ext).length && !leerHistorial(fuera.ext).length);
    const mas = c.anadirCapitulo(p, 0, true);
    assert.ok(mas.book.children[2].title === "Epílogo" && !c.leerNuevos(mas.ext).length && c.anadirCapitulo(p, 0, false).book === p.book);
    // With an earlier version: to leave it keeps the text of now
    const v = c.compararCon(base, { ...base.book, children: [hijo("a", "<p>Era de día.</p>")] }, { nombre: "v1", entrante: false });
    assert.equal(c.dejarComparacion(v, "v1").book.children[0].content, base.book.children[0].content);
    assert.equal(c.decidirEn(v, false, { caps: ["a"] }).book.children[0].content, '<p>Era <span data-c="k">de </span>día.</p>', "the comment stays on the words that are the same");
    // To compare again accepts what was pending
    assert.equal(c.pendientesDe(c.compararCon(p, si.book, { nombre: "v2", entrante: false })).length, 0);
    const viejo = { ...base, ext: { revision: { nombre: "lector.docx", entrante: true, sinTablas: true, otro: { a: "<p>Era de día.</p>", nadie: "<p>x</p>" }, nuevos: [{ titulo: "Más", html: "<p>m</p>" }] } } }, q = c.convertirSesion(viejo);
    assert.ok(!("revision" in q.ext) && q.ext.legado.revision === viejo.ext.revision && q.ext.migrado.revision && c.pendientesDe(q)[0].lista[0].despues === "día" && c.leerNuevos(q.ext)[0].titulo === "Más");
    assert.equal(c.convertirSesion(q), q);
    assert.ok(!("revision" in c.convertirSesion({ ...base, ext: { revision: "rota" } }).ext));
  }

  // The marks of a tool: a letter, bold or a comment calculates only its paragraph and the next one again
  {
    const { Editor } = await import("@tiptap/core"), { NUCLEO } = await cargar("/src/editorExtra.ts"), { decorar } = await cargar("/src/comun/decorar.ts");
    let vistos = [];
    const marca = decorar("prueba", (s) => { vistos.push(s); return [...s.matchAll(/mal/g)].map((m) => ({ from: m.index, to: m.index + 3, class: "fallo" })); });
    const ed = new Editor({ extensions: [...NUCLEO, marca], content: ["uno mal", "dos", "tres mal", "cuatro", "cinco mal"].map((x) => `<p>${x}</p>`).join("") });
    const fallos = () => [...ed.view.dom.querySelectorAll(".fallo")].map((x) => x.closest("p").textContent), paso = (f) => { vistos = []; f(); return vistos; };
    assert.equal(fallos().length, 3);
    assert.deepEqual(paso(() => ed.commands.insertContentAt(1, "x")), ["xuno mal", "dos"]);
    assert.deepEqual(paso(() => ed.chain().setTextSelection({ from: 12, to: 14 }).toggleBold().run()), ["dos", "tres mal"]);
    assert.deepEqual(paso(() => ed.view.dispatch(ed.state.tr.setNodeAttribute(10, "rp", "ins:a"))), ["xuno mal", "dos", "tres mal"]); // and the one that ends where it starts
    assert.deepEqual(fallos(), ["xuno mal", "tres mal", "cinco mal"]);
    ed.destroy();
  }

  // La app con un libro de dos capítulos
  let p = tree.newProject("book", "Mi novela", undefined, "es");
  p = { ...p, book: tree.addChild(p.book, p.book.id)[0], cards: [{ id: "a", type: "character", name: "Ana", notes: "" }] };
  p = { ...p, book: tree.update(p.book, p.book.children[0].id, (n) => ({ ...n, content: '<p>—Hola —dijo Ana—.</p><p>Ellos tiene miedo<span data-pie="una%20nota"></span>.</p><table><tbody><tr><td><p>celda</p></td></tr></tbody></table>' })) };
  p.last = p.book.children[0].id;
  root = createRoot(caja);
  await act(async () => root.render(React.createElement(App, { initial: p, handle: null, granted: false, onNew() {}, onClose() {}, update: null, onUpdate() {} })));

  // Recorrido de la primera vez
  await ve("Te damos la bienvenida");
  await pulsar("Siguiente");
  await ve("Menú Archivo");
  await pulsar("Saltar");
  assert.ok(!caja.textContent.includes("Menú Archivo"), "el recorrido se cierra");

  // Interfaz sencilla (la de quien empieza): solo lo esencial, sin modos ni menú de herramientas
  assert.ok(document.querySelector(".topbar.sencilla"), "empieza en modo sencillo");
  assert.ok(!document.querySelector(".subtabs") && !document.querySelector(".menu.herramientas"), "sin modos ni menú de herramientas");
  await pulsar("Estadísticas");
  await ve("Terminar el");
  await pulsar("Manuscrito");
  await pulsar("Todas las herramientas");
  await hasta(() => document.querySelector(".menu.herramientas"), "el menú de herramientas vuelve");

  // Editor: texto, nota al pie y tabla
  await hasta(() => document.querySelector(".ProseMirror"), "editor");
  assert.ok(document.querySelector('.ProseMirror span[data-pie]'), "la nota al pie se conserva");
  assert.ok(document.querySelector(".ProseMirror table td"), "la tabla se conserva");

  // Vista continua y dividida
  await pulsar("Vista continua");
  await hasta(() => document.querySelectorAll(".continua section").length === 2, "dos capítulos seguidos");
  await pulsar("Vista continua");
  await pulsar("Dividir");
  await hasta(() => document.querySelectorAll(".partida .ProseMirror").length === 2, "dos editores");
  await pulsar("Dividir");

  // Modos y pestañas
  await pulsar("Guía");
  await ve("Siguiente paso");
  await pulsar("Publicar");
  await pulsar("Maquetar");
  await hasta(() => document.querySelector(".pliego .hoja text"), "vista previa maquetada");
  await pulsar("Cubierta");
  await hasta(() => boton("Guardar PDF de cubierta"), "cubierta");
  await pulsar("Editar");
  await pulsar("Cambios");
  await ve("Control de cambios");
  await ve("Lectores beta");
  // Revisión editorial: el informe, las correcciones, las voces, las reglas y la hoja de estilo
  await pulsar("Revisión editorial");
  await hasta(() => document.querySelectorAll(".editorial tbody tr").length === 2, "una fila por capítulo en el informe");
  const vista = async (n) => { await act(async () => [...document.querySelectorAll(".editorial .seg [role=tab]")].find((b) => b.textContent === n).click()); await esperar(); };
  await vista("Correcciones");
  await ve("El verbo no concuerda con el sujeto");
  await pulsar("Ellos tienen");
  await hasta(() => !caja.textContent.includes("El verbo no concuerda con el sujeto"), "la corrección se aplica");
  await vista("Voces");
  await ve("Intervenciones");
  await vista("Paso a paso");
  await ve("El conflicto central aparece pronto");
  await vista("Reglas y perfiles");
  await hasta(() => document.querySelectorAll(".ed-reglas li").length > 60, "las reglas del idioma");
  await vista("Hoja de estilo");
  await ve("Grafías y mayúsculas");

  // Paleta de acciones
  await act(async () => window.dispatchEvent(new w.KeyboardEvent("keydown", { key: "k", ctrlKey: true })));
  await hasta(() => document.querySelector(".paleta"), "paleta");
  await act(async () => document.querySelector(".paleta [role=option]").click());

  // Inglés: pestañas y paneles de plugins
  await act(async () => saveSettings({ lang: "en" }));
  await pulsar("Edit");
  await pulsar("Editorial review");
  await ve("Spellings and capitals");
  await act(async () => root.unmount());

  // Todas las herramientas con panel se dibujan en los dos idiomas, solo con los permisos de su manifiesto
  const host = (lang) => ({ project: p, scope: p.book, cards: p.cards, current: p.book.children[0], lang, bookLang: lang, setProject() {}, addCard() {}, patchCard() {}, openCard() {}, openScene() {}, notify() {}, t: (k) => k });
  let paneles = 0;
  for (const lang of ["es", "en"]) {
    await act(async () => saveSettings({ lang }));
    for (const c of fichas) {
      const tool = await cargarHerramienta(c.id);
      assert.ok(tool, `la herramienta ${c.id} carga`);
      if (!tool.Panel) continue;
      const r = createRoot(caja);
      await act(async () => r.render(React.createElement(tool.Panel, { host: hostPara(host(lang), c) })));
      assert.ok(caja.textContent.length > 0 || caja.querySelector("svg"), `${c.id} (${lang}) muestra algo`);
      await act(async () => r.unmount());
      paneles++;
    }
  }
  assert.ok(paneles >= 20, `paneles probados: ${paneles}`);
  assert.deepEqual(errores, [], "sin errores en consola");

  // PLU-04: a tool gets only what its manifest asks for, and writes only in its own data
  {
    const ficha = (permisos, clave) => ({ api: 1, id: "prueba", version: "1.0.0", zona: "escribir", nombre: { es: "Prueba", en: "Test" }, descripcion: { es: "", en: "" }, permisos, clave });
    let proy = { ...p, ext: { otra: 1 } };
    const app = { ...host("es"), setProject: (f) => { proy = f(proy); } }, h = hostPara(app, { ...ficha(["datos"], "suya") });
    assert.throws(() => h.project, /falta el permiso leer/);
    assert.throws(() => h.setTexto, /falta el permiso texto/);
    h.setDatos((d) => { assert.equal(d, undefined); return { a: 1 }; });
    assert.deepEqual(proy.ext, { otra: 1, suya: { a: 1 } });
    const t = hostPara({ ...app }, ficha(["texto", "leer"]));
    t.setTexto((q) => ({ ...q, versions: [], cards: [], ext: {} }));
    assert.ok(proy.versions.length === 0 && proy.cards.length === 1 && proy.ext.otra === 1, "the cards and the data of others do not change");

    // PLU-05: a tool that fails stops alone. The text goes on.
    const { Editor } = await import("@tiptap/core"), { NUCLEO } = await cargar("/src/editorExtra.ts"), { decorar } = await cargar("/src/comun/decorar.ts");
    const apagadas = [];
    alApagarHerramienta((x, sola) => apagadas.push([x.id, sola]));
    await act(async () => saveSettings({ lang: "es" }));
    let falla = true, avisos = 0;
    const mala = (id, x) => ({ ...x, id, ficha: { ...ficha(["leer"]), id } }), Panel = () => { if (falla) throw new Error("roto"); return "panel vivo"; };
    const r = createRoot(caja), panel = mala("panel", { Panel });
    await act(async () => r.render(React.createElement("div", null, "el resto", React.createElement(LimiteHerramienta, { x: panel }, React.createElement(Panel)))));
    assert.ok(caja.textContent.includes("el resto") && caja.textContent.includes("Esta herramienta falló"), caja.textContent);
    falla = false;
    await pulsar("Reintentar");
    await ve("panel vivo");
    await act(async () => r.unmount());
    assert.deepEqual(apagadas, [], "one failure does not turn it off");

    const editora = mala("editora", { extensions: () => [decorar("rota", (s) => { if (s.includes("x")) throw new Error("roto"); return []; })] });
    const ed = new Editor({ extensions: [...NUCLEO, ...extensionesDe(editora, () => app)], content: "<p>hola</p>" });
    ed.commands.insertContentAt(1, "x");
    ed.commands.insertContentAt(1, "x");
    assert.equal(ed.getText(), "xxhola", "each letter is in the text");
    ed.destroy();
    const accion = mala("accion", {});
    await ejecutar(accion, { label: "x", run() { throw new DOMException("", "AbortError"); } }, { ...app, notify: () => avisos++ });
    assert.equal(avisos, 0, "the user closed a dialog: it is not a failure");
    for (let i = 0; i < 2; i++) await ejecutar(accion, { label: "x", run: (h) => h.addCard({}) }, { ...app, notify: () => avisos++ });
    await esperar();
    assert.equal(avisos, 2);
    assert.deepEqual(apagadas, [["editora", true], ["accion", true]], "two failures turn it off");
  }
  console.log(`interfaz ok (${paneles} paneles de herramientas)`);
} catch (e) {
  consola(errores.slice(0, 8).join("\n"));
  consola(e);
  process.exitCode = 1;
} finally {
  await vite.close();
  setTimeout(() => process.exit(), 200); // los temporizadores de la app no deben dejar la prueba colgada
}
