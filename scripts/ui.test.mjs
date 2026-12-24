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
globalThis.Worker = class { postMessage() {} terminate() {} };
const red = globalThis.fetch;
globalThis.fetch = async (url, o) => {
  const ruta = String(url).replace(/^\/@fs\//, "").replace(/^\//, "").split("?")[0];
  if (ruta.includes("node_modules")) return new Response(readFileSync(ruta));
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
      '<table><tbody><tr><th colspan="2" rowspan="1"><p>Cabecera</p></th></tr><tr><td colspan="1" rowspan="1"><p>a</p></td><td colspan="1" rowspan="1"><p>b</p></td></tr></tbody></table>',
      // Format 3: cuts with their id, a page break, anchors, sources, the index and the recorded changes
      '<p>a</p><hr data-escena="c~1"><p>b</p><hr data-salto=""><p>c</p>',
      '<p>Uno <span data-c="k1">dos <strong>tres</strong></span><strong> cuatro</strong> <span data-idx="Faros">faro</span>.</p>',
      '<p><span data-c="k1">Uno <span data-c="k2">dos</span></span><span data-c="k2"> tres</span></p>',
      '<p>Según ella<cite data-f="f1" data-p="12-14"></cite>.</p>',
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
  await pulsar("Mesa de edición");
  await ve("Informe editorial");
  await hasta(() => [...document.querySelectorAll(".mesa button")].find((b) => b.textContent.startsWith("Correcciones")), "correcciones");
  await act(async () => [...document.querySelectorAll(".mesa button")].find((b) => b.textContent.startsWith("Correcciones")).click());
  await ve("El sujeto es plural");
  await pulsar("Ellos tienen");
  await hasta(() => !caja.textContent.includes("El sujeto es plural"), "la corrección se aplica");
  await pulsar("Voces");
  await ve("Personaje");

  // Paleta de acciones
  await act(async () => window.dispatchEvent(new w.KeyboardEvent("keydown", { key: "k", ctrlKey: true })));
  await hasta(() => document.querySelector(".paleta"), "paleta");
  await act(async () => document.querySelector(".paleta [role=option]").click());

  // Inglés: pestañas y paneles de plugins
  await act(async () => saveSettings({ lang: "en" }));
  await pulsar("Edit");
  await pulsar("Editing desk");
  await ve("Editorial report");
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
