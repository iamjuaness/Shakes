// Prueba la compilación de producción en Edge sin ventana (QA-02): lo que jsdom no ve, como el arranque, IndexedDB y la recarga.
// Uso: node scripts/e2e.mjs [expresión regular de los nombres]
import assert from "node:assert/strict";
import { abrirShakes } from "./edge.mjs";

const app = await abrirShakes();
const PM = `document.querySelector(".ProseMirror")`, CTRL = 2;
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const libro = (texto, title = "Mi novela") => ({ id: "b", kind: "book", title, children: [{ id: "c1", kind: "chapter", title: "Capítulo 1", content: texto, children: [] }] });
const proyecto = (texto, title, id = "p1") => ({ book: libro(texto, title), cards: [], versions: [], log: {}, goal: 0, dailyGoal: 0, ext: {}, file: { projectId: id, revision: 1, extensions: {} } });
const archivo = (texto, title, id) => { const { file, versions: _v, ...p } = proyecto(texto, title, id); return JSON.stringify({ format: "shakes-project", schemaVersion: 2, appVersion: "2.1.0", savedAt: "2026-01-01T00:00:00Z", ...file, ...p }); };
const dice = (texto, p = app) => p.hasta(`${PM}?.innerText.includes(${JSON.stringify(texto)})`, `«${texto}» en el editor`);
const teclear = async (texto, p = app) => { await p.hasta(PM, "el editor"); await espera(100); await p.evaluar(`${PM}.focus()`); await p.escribir(texto); await dice(texto, p); };

const suelto = (titulo) => `[...document.querySelectorAll(".sueltos li")].find((l) => l.querySelector("strong").textContent === ${JSON.stringify(titulo)})`;
const abrirSuelto = async (titulo) => { await app.hasta(suelto(titulo), `«${titulo}» en «Sin archivo»`); await app.evaluar(`${suelto(titulo)}.querySelector("button").click()`); };
const menu = (texto) => app.evaluar(`[...document.querySelectorAll(".filemenu button")].find((b) => b.textContent.startsWith(${JSON.stringify(texto)})).click()`);
// The editor takes the focus when it opens. A key before that moment goes to the text.
const conFoco = async () => { await app.hasta(`document.activeElement?.matches(".ProseMirror")`, "el foco en el texto"); await espera(100); };
const inicio = () => app.hasta(`document.querySelector(".welcome")`, "pantalla de inicio");
const capitulo = async (nombre) => JSON.parse(await app.leerArchivo(nombre)).book.children[0].content;
// El proyecto p1 con su archivo libro.shks al día.
const conArchivo = async (texto) => {
  await app.abrir(proyecto(texto));
  await app.escribirArchivo("libro.shks", "");
  await app.elegir("libro.shks");
  await app.hasta(PM, "el editor");
  await app.tecla("s", CTRL);
  await app.hasta(`document.querySelector(".statusbar").innerText.includes("libro.shks · Guardado")`, "el archivo guardado");
};

const pruebas = {
  async "sin proyecto abre la pantalla de inicio"() {
    await app.recargar();
    await app.hasta(`document.querySelector(".welcome")`, "pantalla de inicio");
  },
  async "F40: una ficha dañada no deja la app en blanco"() {
    await app.abrir({ book: libro("<p>El texto completo.</p>"), cards: [{ id: "f", type: "character", name: null, notes: null }, null], versions: [], log: {}, goal: 0, dailyGoal: 0, ext: {} });
    await dice("El texto completo.");
    await app.pulsar("Planificar");
    await app.pulsar("Fichas");
    await app.hasta(`document.body.innerText.includes("Sin nombre")`, "la ficha reparada");
    assert.deepEqual(app.errores, []);
  },
  async "lo escrito sobrevive a una recarga"() {
    await app.abrir(proyecto("<p>Uno.</p>"));
    await teclear("hola");
    await espera(1200); // autoguardado: 600 ms tras la última tecla
    await app.recargar();
    await dice("hola");
    assert.deepEqual(app.errores, []);
  },
  async "F03: recargar justo después de escribir no pierde texto"() {
    await app.abrir(proyecto("<p>Uno.</p>"));
    await teclear("prisa");
    await app.recargar();
    await dice("prisa");
  },
  async "F01: un proyecto nuevo no borra el anterior"() {
    await app.abrir(proyecto("<p>Meses de trabajo.</p>", "Mi novela"));
    await teclear("ultimo");
    await app.tecla("n", CTRL);
    await app.pulsar("En blanco");
    await app.hasta(`!document.querySelector(".welcome")`, "el proyecto nuevo");
    await app.tecla("n", CTRL);
    await abrirSuelto("Mi novela");
    await dice("Meses de trabajo.");
    await dice("ultimo");
  },
  async "F02: abrir un archivo no borra el proyecto sin archivo"() {
    await app.abrir(proyecto("<p>Sin guardar en disco.</p>", "Mi novela"));
    await app.escribirArchivo("otro.shks", archivo("<p>El otro libro.</p>", "Otro", "p2"));
    await app.elegir("otro.shks");
    await app.hasta(PM, "el editor");
    await app.tecla("o", CTRL);
    await dice("El otro libro.");
    await app.tecla("n", CTRL);
    await abrirSuelto("Mi novela");
    await dice("Sin guardar en disco.");
  },
  async "cerrar sin archivo conserva el texto, y solo «Borrar» lo quita"() {
    await app.abrir(proyecto("<p>Uno.</p>"));
    await teclear("fin");
    await menu("Cerrar proyecto");
    await inicio();
    await app.recargar();
    await abrirSuelto("Mi novela");
    await dice("fin");
    await app.tecla("n", CTRL);
    await app.pulsar("En blanco");
    await app.hasta(`!document.querySelector(".welcome")`, "el proyecto nuevo");
    await app.tecla("n", CTRL);
    await app.hasta(suelto("Mi novela"), "el proyecto cerrado");
    await app.guardar("pos:p1", { cursor: {} }); // la posición del cursor se guarda con retraso: puede estar o no
    await app.evaluar(`${suelto("Mi novela")}.querySelector(".borrar").click()`);
    await app.pulsar("Borrar");
    await app.hasta(`!${suelto("Mi novela")}`, "que desaparezca de la lista");
    assert.deepEqual((await app.claves()).filter((k) => k.endsWith(":p1")), [], "no queda nada suyo");
  },
  async "cerrar con archivo lo deja al día y no deja copia en el equipo"() {
    await conArchivo("<p>Uno.</p>");
    await teclear("prisa");
    await menu("Cerrar proyecto");
    await inicio();
    assert.match(await capitulo("libro.shks"), /prisa/);
    assert.ok(!(await app.claves()).includes("proj:p1"));
    assert.equal(await app.evaluar(`document.querySelectorAll(".sueltos li").length`), 0);
  },
  async "abrir un archivo con texto pendiente en el equipo no pierde ninguno de los dos"() {
    await conArchivo("<p>Uno.</p>");
    await app.fuera();
    await app.guardar("proj:p1", proyecto("<p>Pendiente aquí.</p>"));
    await app.guardar("locales", [{ projectId: "p1", titulo: "Mi novela", palabras: 2, modificado: new Date().toISOString(), archivo: "libro.shks", pendiente: true, abierto: false }]);
    await app.escribirArchivo("libro.shks", archivo("<p>Cambiado en otro equipo.</p>", "Mi novela", "p1"));
    await app.evaluar("sessionStorage.clear()");
    await app.inicio();
    await inicio();
    await app.tecla("Escape");
    await app.pulsar("Abrir");
    await app.pulsar("Examinar…");
    await dice("Pendiente aquí.");
    await app.pulsar("Cargar el del disco");
    await dice("Cambiado en otro equipo.");
    await espera(900);
    assert.ok((await app.leer("rev:p1")).textos.some((x) => x.includes("Pendiente aquí.")), "lo pendiente queda en Versiones");
  },
  async "Guardar como sobre un archivo crea otro proyecto y no toca el original"() {
    await conArchivo("<p>Uno.</p>");
    await teclear("a");
    await app.elegir("copia.shks");
    await menu("Guardar como…");
    await app.hasta(`document.querySelector(".statusbar").innerText.includes("copia.shks · Guardado")`, "la copia guardada");
    await teclear("b");
    await espera(1200);
    const [uno, dos] = [JSON.parse(await app.leerArchivo("libro.shks")), JSON.parse(await app.leerArchivo("copia.shks"))];
    assert.equal(uno.projectId, "p1");
    assert.notEqual(dos.projectId, "p1");
    assert.ok(!uno.book.children[0].content.includes("ab") && dos.book.children[0].content.includes("ab"));
    assert.deepEqual((await app.leer("locales")).map((l) => [l.projectId === dos.projectId, l.archivo, l.pendiente]), [[true, "copia.shks", false]]);
  },
  async "F05: dos pestañas no se pisan"() {
    await app.abrir(proyecto("<p>Uno.</p>"));
    await teclear("primera");
    const otra = await app.pestana();
    try {
      await otra.hasta(`document.querySelector(".welcome") || ${PM}`, "la app en la segunda pestaña");
      assert.ok(!(await otra.evaluar(`!!${PM}`)), "la segunda pestaña no abre el mismo proyecto para escribir");
      await otra.pulsar("Abrir"); // el mismo proyecto, desde su archivo
      await otra.escribirArchivo("igual.shks", archivo("<p>Uno.</p>", "Mi novela", "p1"));
      await otra.elegir("igual.shks");
      await otra.pulsar("Examinar…");
      await dice("Uno.", otra);
      await otra.hasta(`document.body.innerText.includes("Aquí solo se puede leer")`, "el aviso de solo lectura");
      assert.equal(await otra.evaluar(`${PM}.isContentEditable`), false);
    } finally { await otra.cerrar(); }
    await espera(1000);
    await app.recargar();
    await dice("primera");
  },
  async "SEG-04: un proyecto que no se puede leer se ve, se conserva y deja seguir"() {
    await app.abrir({ book: 5, resto: "importante" });
    await app.hasta(`document.querySelector(".recuperacion")`, "la pantalla de recuperación");
    const clave = (await app.claves()).find((k) => k.startsWith("proj:"));
    await app.recargar();
    await app.hasta(`document.querySelector(".recuperacion")`, "la recuperación otra vez");
    await app.pulsar("Ir al inicio");
    await inicio();
    await app.pulsar("En blanco");
    await app.hasta(`!document.querySelector(".welcome")`, "un proyecto nuevo");
    await espera(900);
    assert.deepEqual(await app.leer(clave), { book: 5, resto: "importante" });
  },
  async "SEG-04: las copias apartadas se ven en Ajustes y se descargan"() {
    await app.abrir(proyecto("<p>Uno.</p>"));
    await app.guardar("rescate:2026-01-02T10:00:00.000Z", { book: 5, resto: "importante" });
    await app.guardar("bak:viejo", '{"book":{"title":"De la 1.4"}}'); // como lo guardaba la 2.1: solo el texto
    await app.hasta(PM, "el editor");
    await app.evaluar(`document.querySelector("[aria-label^=Ajustes]").click()`);
    await app.pulsar("Recuperación");
    await app.hasta(`[...document.querySelectorAll(".scontent button")].filter((b) => b.textContent === "Descargar").length === 3 && ["De la 1.4", "Mi novela"].every((x) => document.querySelector(".scontent").innerText.includes(x))`, "las dos copias, y la de antes de convertir este proyecto");
    await app.elegir("bajada.shks");
    await app.evaluar(`[...document.querySelectorAll(".opcion")].find((x) => x.innerText.startsWith("Sin título")).querySelector("button").click()`);
    let bajada = "";
    for (let i = 0; i < 40 && !bajada; i++) { await espera(200); bajada = await app.leerArchivo("bajada.shks").catch(() => ""); }
    assert.equal(bajada, '{"book":5,"resto":"importante"}');
    await app.pulsar("Copias de seguridad");
    await app.hasta(`document.querySelector(".scontent").innerText.includes("Almacenamiento del navegador")`, "el espacio usado");
  },
  async "SEG-05 y SEG-06: borrar va a la papelera, y Ctrl+Z no quita lo escrito después"() {
    const p = proyecto("<p>Uno.</p>");
    p.book.children.push({ id: "c2", kind: "chapter", title: "Capítulo 2", content: "<p>Segundo texto.</p>", children: [] });
    await app.abrir(p);
    await app.hasta(PM, "el editor");
    await conFoco();
    const titulos = () => app.evaluar(`[...document.querySelectorAll(".tree .item .label")].map((x) => x.textContent).join("|")`);
    const enArbol = (titulo) => app.evaluar(`{ const i = [...document.querySelectorAll(".tree .item")].find((x) => x.querySelector(".label").textContent === ${JSON.stringify(titulo)}); i.focus(); }`).then(() => app.tecla(" ")).then(() => espera(150)); // con teclado: el foco se queda en el árbol
    const borrar = async (titulo) => { await enArbol(titulo); await app.tecla("Delete"); await app.pulsar("Aceptar"); await app.hasta(`document.querySelector(".papelera summary")?.textContent === "Papelera (1)"`, "la papelera con uno"); };
    await borrar("Capítulo 2");
    assert.equal(await titulos(), "Mi novela|Capítulo 1");
    await app.evaluar(`document.querySelector(".papelera li button").click()`);
    await app.hasta(`!document.querySelector(".papelera")`, "la papelera vacía");
    assert.equal(await titulos(), "Mi novela|Capítulo 1|Capítulo 2");
    await borrar("Capítulo 2");
    await enArbol("Capítulo 1");
    await teclear("despues");
    await app.tecla("z", CTRL); // dentro del editor: solo lo suyo
    assert.equal(await titulos(), "Mi novela|Capítulo 1");
    await teclear("otra");
    await enArbol("Capítulo 1");
    await app.tecla("z", CTRL);
    await app.hasta(`document.querySelectorAll(".tree .item").length === 3 && !document.querySelector(".papelera")`, "el capítulo de vuelta");
    await dice("otra");
    await app.tecla("z", CTRL | 8);
    await app.hasta(`document.querySelectorAll(".tree .item").length === 2 && document.querySelector(".papelera")`, "borrado otra vez, y en la papelera");
    await espera(900);
    const g = await app.leer("proj:p1");
    assert.match(g.book.children[0].content, /otra/);
    assert.match(g.ext.papelera[0].nodo.content, /Segundo texto/);
    assert.deepEqual(app.errores, []);
  },
  async "SEG-07: se restaura un solo capítulo de una versión, con la comparación por palabras"() {
    const p = proyecto("<p>El texto nuevo del capítulo.</p>");
    p.book.children.push({ id: "c2", kind: "chapter", title: "Capítulo 2", content: "<p>No cambia.</p>", children: [] });
    p.versions = [{ id: "v1", label: "vieja", at: "2026-01-01T00:00:00Z", cards: [], book: { ...p.book, children: [{ ...p.book.children[0], content: "<p>El texto viejo del capítulo.</p>" }, { ...p.book.children[1], content: "<p>Antes era otro.</p>" }] } }];
    await app.abrir(p);
    await app.hasta(PM, "el editor");
    await app.pulsar("Versiones");
    await app.pulsar("Comparar");
    await app.hasta(`document.querySelectorAll(".diff details").length === 2`, "los dos capítulos con cambios");
    await app.evaluar(`document.querySelector(".diff details summary").click()`);
    await app.hasta(`document.querySelector(".diff del")?.textContent === "viejo" && document.querySelector(".diff ins")?.textContent === "nuevo"`, "la palabra que cambió");
    await app.pulsar("Restaurar solo este capítulo");
    let g; // the autosave takes more time on a busy computer
    for (let i = 0; i < 40 && !g?.book.children[0].content.includes("viejo"); i++) { await espera(200); g = await app.leer("proj:p1"); }
    assert.deepEqual(g.book.children.map((c) => c.content), ["<p>El texto viejo del capítulo.</p>", "<p>No cambia.</p>"]);
  },
  async "SEG-09: un archivo dañado ofrece rescatar lo legible y no se modifica"() {
    await app.abrir(proyecto("<p>Uno.</p>"));
    const entero = archivo("<p>Lo que quedó escrito.</p>", "Dañado", "p9"), roto = entero.slice(0, entero.indexOf("escrito") + 7);
    await app.hasta(PM, "el editor");
    await app.escribirArchivo("roto.shks", roto);
    await app.elegir("roto.shks");
    await app.tecla("n", CTRL);
    await app.pulsar("Abrir");
    await app.pulsar("Examinar…");
    await app.pulsar("Rescatar lo legible: 1 capítulos, 4 palabras");
    await dice("Lo que quedó escrito");
    await teclear("sigo");
    await espera(900);
    assert.equal(await app.leerArchivo("roto.shks"), roto);
  },
  async "SEG-09: un archivo que cambió fuera de Shakes avisa antes de abrirse"() {
    await conArchivo("<p>Uno.</p>");
    const bien = await app.leerArchivo("libro.shks");
    assert.match(bien, /"suma":"[0-9a-f]{64}","book":/);
    await app.escribirArchivo("tocado.shks", bien.replace("Uno.", "Dos."));
    await app.elegir("tocado.shks");
    await menu("Cerrar proyecto");
    await inicio();
    await app.pulsar("Abrir");
    await app.pulsar("Examinar…");
    await app.hasta(`document.querySelector(".dialog")?.innerText.includes("ha cambiado fuera de Shakes o está dañado")`, "el aviso");
    await app.pulsar("El archivo tal como está");
    await dice("Dos.");
  },
  async "SEG-11: la copia completa lleva el historial y el diccionario, y se abre"() {
    const p = proyecto("<p>Uno.</p>");
    p.versions = [{ id: "v1", label: "mi hito", at: "2026-01-01T00:00:00Z", cards: [], book: libro("<p>Antes.</p>") }];
    await app.abrir(p);
    await app.evaluar(`localStorage.setItem("shakes-diccionario-es", '["kael"]')`);
    await app.hasta(PM, "el editor");
    await app.elegir("copia.zip");
    await menu("Exportar copia completa");
    await app.hasta(`document.querySelector(".statusbar").innerText.includes("copia.zip")`, "la copia creada");
    const id = (await app.leer("locales"))[0].projectId;
    await app.fuera();
    for (const k of ["proj:" + id, "rev:" + id, "locales"]) await app.guardar(k, null);
    await app.evaluar(`sessionStorage.clear(); localStorage.setItem("shakes-diccionario-es", '["mio"]')`);
    await app.inicio();
    await inicio();
    await app.tecla("Escape");
    await app.pulsar("Abrir");
    await app.pulsar("Examinar…");
    await dice("Uno.");
    assert.equal(await app.evaluar(`localStorage.getItem("shakes-diccionario-es")`), '["mio","kael"]');
    await app.pulsar("Versiones");
    await app.hasta(`document.body.innerText.includes("mi hito")`, "la versión");
  },
  async "un fallo de la app muestra la recuperación, no pierde el proyecto y queda en el registro de Ajustes"() {
    // A page that fails does not take the others with it. A failure outside the pages shows the recovery.
    await app.abrir({ ...proyecto("<p>A salvo.</p>"), ext: { comentarios: 5 } }); // un dato que ninguna reparación conoce
    await app.hasta(`document.querySelector(".main [role=alert]")?.innerText.includes("Esta parte de Shakes ha fallado")`, "el aviso de la página");
    await app.pulsar("Versiones");
    await app.hasta(`!document.querySelector(".main [role=alert]") && document.querySelector(".main h1")`, "otra página");
    await app.abrir({ ...proyecto("<p>A salvo.</p>"), dailyGoal: 1, ext: { metas: { libres: 5 } } });
    await app.hasta(`document.querySelector(".recuperacion")`, "la pantalla de recuperación");
    assert.match(await app.evaluar(`localStorage.getItem("shakes.diagnostico")`), /"origen":"app","mensaje":"TypeError/);
    const navegado = app.evaluar(`new Promise((r) => addEventListener("pagehide", () => r()))`).catch(() => {}); // la recarga corta la espera
    await app.pulsar("Ir al inicio");
    await navegado;
    await app.hasta(`document.querySelector(".welcome")`, "pantalla de inicio");
    assert.equal((await app.leer("proj:p1")).book.children[0].content, "<p>A salvo.</p>", "el proyecto sigue guardado");
    // The failure is in the record of failures, from the start page.
    await app.pulsar("Ajustes");
    await app.pulsar("Recuperación");
    await app.hasta(`/· app · TypeError/.test(document.querySelector(".scontent pre")?.innerText)`, "el fallo en el registro");
  },
  // docs/prueba-accesibilidad.md: what a machine can check without a mouse.
  async "INT: the interface works with the keyboard only"() {
    const focused = (expression) => app.evaluar(`((e) => ${expression})(document.activeElement)`);
    await app.abrir(proyecto("<p>Uno.</p>"));
    await app.hasta(PM, "el editor");
    await conFoco();
    // Menu: the arrow opens it, Escape closes it and gives the focus back.
    await app.evaluar(`document.querySelector(".filemenu > summary").focus()`);
    await app.tecla("ArrowDown");
    assert.equal(await focused(`e.textContent.startsWith("Nuevo") && e.closest("details").open`), true);
    await app.tecla("Escape");
    assert.equal(await focused(`e.matches(".filemenu:not([open]) > summary")`), true);
    // Tabs: one stop for the Tab key, and the arrows change the mode.
    await app.evaluar(`document.querySelector(".modos [aria-selected=true]").focus()`);
    await app.tecla("ArrowRight");
    await app.hasta(`document.querySelector(".modos [aria-selected=true]").textContent === "Editar"`, "el modo Editar");
    assert.equal(await focused(`e.textContent`), "Editar");
    assert.equal(await app.evaluar(`document.querySelectorAll(".modos [tabindex='0']").length`), 1);
    // Dialog: the focus goes in, stays in and comes back.
    await app.tecla("k", CTRL);
    await app.hasta(`document.activeElement.matches(".paleta input")`, "el foco en la paleta");
    for (let i = 0; i < 4; i++) { await app.tecla("Tab"); assert.equal(await focused(`!!e.closest("dialog") || e === document.body`), true); }
    await app.tecla("Escape");
    await app.hasta(`!document.querySelector("dialog")`, "la paleta cerrada");
    assert.equal(await focused(`e.textContent`), "Editar");
    // Each stop of the Tab key shows the focus. In the text, the cursor shows it.
    await app.pulsar("Escribir");
    await app.hasta(PM, "el editor");
    await app.evaluar(`document.activeElement.blur()`);
    const hidden = new Set();
    for (let i = 0; i < 45; i++) {
      await app.tecla("Tab");
      const x = await focused(`e === document.body || e.isContentEditable || (getComputedStyle(e).outlineStyle !== "none" && parseFloat(getComputedStyle(e).outlineWidth) >= 2 && e.offsetWidth) ? "" : e.outerHTML.slice(0, 120)`);
      if (x) hidden.add(x);
      if (await focused("e.isContentEditable")) await app.evaluar(`document.querySelector(".statusbar button")?.focus()`); // in the text, the Tab key writes
    }
    assert.deepEqual([...hidden], []);
    // Reduced motion: no transition that you can see.
    await app.cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
    assert.ok(await app.evaluar(`parseFloat(getComputedStyle(document.querySelector(".format")).transitionDuration)`) < 0.001);
    await app.cdp("Emulation.setEmulatedMedia", { features: [] });
    assert.deepEqual(app.errores, []);
  },
  async "REN-03: save, export, search and the other pages have the last letter, without a wait"() {
    await conArchivo("<p>Uno.</p>");
    await teclear(" alfa");
    await app.tecla("s", CTRL);
    let guardado = "";
    for (const t = Date.now(); Date.now() - t < 500 && !guardado.includes("alfa");) guardado = await capitulo("libro.shks").catch(() => ""); // before the autosave (600 ms); while the file is replaced, it cannot be read
    assert.match(guardado, /alfa/);
    await app.escribirArchivo("libro.md", "");
    await app.elegir("libro.md");
    await teclear(" beta");
    await menu("Markdown (.md)");
    let md = "";
    for (let i = 0; i < 40 && !md; i++) {
      await espera(100);
      await app.evaluar(`[...document.querySelectorAll("dialog button")].find((b) => b.textContent === "Aceptar")?.click()`); // the check before the export
      md = await app.leerArchivo("libro.md");
    }
    assert.match(md, /alfa.*beta|beta.*alfa/);
    await teclear(" gamma");
    await app.evaluar(`{ const i = [...document.querySelectorAll(".statusbar span")].map((x) => x.textContent); window.cuenta = i.find((x) => x.includes("palabras aquí")); }`);
    assert.match(await app.evaluar("window.cuenta"), /^[34] palabras aquí/); // «Uno.», and the words that touch it
    await app.tecla("f", CTRL);
    await app.hasta(`document.activeElement.matches(".findpane input")`, "el foco en Buscar");
    await app.escribir("gamma");
    await app.hasta(`document.querySelectorAll(".findpane .resultados li").length === 1`, "la última palabra en los resultados");
    assert.deepEqual(app.errores, []);
  },
  async "EDI-01: each chapter keeps its undo history, and «Reemplazar todo» can be undone"() {
    const p = proyecto("<p>Uno rojo.</p>");
    p.book.children.push({ id: "c2", kind: "chapter", title: "Capítulo 2", content: "<p>Dos rojo.</p>", children: [] });
    await app.abrir(p);
    await dice("Uno rojo.");
    await conFoco();
    const ir = async (titulo, texto) => { await app.evaluar(`[...document.querySelectorAll(".tree .item")].find((x) => x.querySelector(".label").textContent === ${JSON.stringify(titulo)}).click()`); await dice(texto); await espera(100); };
    const texto = () => app.evaluar(`${PM}.innerText.trim()`);
    await teclear("aaa");
    await ir("Capítulo 2", "Dos rojo.");
    await teclear("bbb");
    await ir("Capítulo 1", "aaa");
    await app.evaluar(`${PM}.focus()`);
    for (let i = 0; i < 3 && (await texto()) !== "Uno rojo."; i++) await app.tecla("z", CTRL); // on a slow computer, the three letters are not one step
    assert.equal(await texto(), "Uno rojo.");
    await app.tecla("z", CTRL); // nothing more: the other chapter is not in this history
    assert.equal(await texto(), "Uno rojo.");
    // Replace all: a step of the open chapter. The history of the other chapter goes, because its text is different.
    await app.tecla("h", CTRL);
    await app.hasta(`document.activeElement.matches(".findpane input")`, "el foco en Buscar");
    await app.escribir("rojo");
    await app.evaluar(`{ const i = document.querySelector(".findpane input[type=text]"); i.focus(); }`);
    await app.escribir("azul");
    await app.pulsar("Reemplazar todo");
    await app.pulsar("Aceptar");
    await dice("Uno azul.");
    await app.evaluar(`${PM}.focus()`);
    await app.tecla("z", CTRL);
    await dice("Uno rojo.");
    await ir("Capítulo 2", "azul");
    await app.evaluar(`${PM}.focus()`);
    await app.tecla("z", CTRL);
    assert.match(await texto(), /Dos azul/);
    await espera(1500);
    const g = await app.leer("proj:p1");
    assert.deepEqual(g.book.children.map((c) => /rojo/.test(c.content)), [true, false]);
    assert.deepEqual(app.errores, []);
  },
  async "EDI-01: the spell checker goes off and on, and the editor keeps its undo history"() {
    await app.abrir(proyecto("<p>Una palabbra.</p>"));
    await conFoco();
    const rojas = (n) => app.hasta(`document.querySelectorAll(".ProseMirror .ortografia").length === ${n}`, `${n} palabras subrayadas`);
    const cambiar = async () => { await app.tecla(",", CTRL); await app.pulsar("Escritura"); await app.evaluar(`document.querySelector('[aria-label="Resaltar: Ortografía"]').click()`); await app.pulsar("Escribir"); await conFoco(); };
    await rojas(1);
    await app.escribir(" zz");
    await rojas(2);
    await cambiar();
    await rojas(0);
    await cambiar();
    await rojas(2);
    await app.tecla("z", CTRL);
    assert.equal(await app.evaluar(`${PM}.innerText.trim()`), "Una palabbra.");
    await rojas(1);
    assert.deepEqual(app.errores, []);
  },
  async "REV-01: the record keeps what the user types and deletes, also with an accent, and rejects it all"() {
    const antes = "<p>Uno dos tres.</p><p>Otro.</p>", guardado = async () => { await espera(1200); return app.leer("proj:p1"); };
    await app.abrir(proyecto(antes));
    await conFoco();
    await app.evaluar(`document.querySelector('.formatbar [aria-label="Registrar los cambios"], [aria-label="Registrar los cambios"]').click()`);
    await app.evaluar(`${PM}.focus()`);
    await app.hasta(`document.querySelector('[aria-label="Dejar de registrar los cambios"]')`, "el registro activo");
    await espera(500); // the results of the spell checker draw the text again, and a cursor from outside the editor would go back
    const cursor = async (final) => { // in the first paragraph. If the text is drawn again before the editor knows of the new cursor, it goes back: try again.
      for (let i = 0; i < 20; i++) {
        await app.evaluar(`{ const p = ${PM}.querySelector("p"); getSelection().selectAllChildren(p); getSelection().${final ? "collapseToEnd" : "collapseToStart"}(); }`);
        await espera(80);
        if (await app.evaluar(`(() => { const p = ${PM}.querySelector("p"), r = document.createRange(), s = getSelection(); if (!p.contains(s.anchorNode)) return false; r.selectNodeContents(p); r.setEnd(s.anchorNode, s.anchorOffset); return r.toString().length === (${final} ? p.textContent.length : 0); })()`)) return;
      }
      assert.fail("the cursor does not stay");
    };
    await cursor(false);
    await app.escribir("Ya ");
    // A dead key: the browser writes a composition, and changes it for the final letter.
    await app.cdp("Input.imeSetComposition", { text: "´", selectionStart: 1, selectionEnd: 1 });
    await app.cdp("Input.imeSetComposition", { text: "á", selectionStart: 1, selectionEnd: 1 });
    await app.cdp("Input.insertText", { text: "á" });
    await app.escribir(" ");
    await cursor(true);
    await app.tecla("Backspace");
    await app.tecla("Backspace");
    let g = await guardado(), html = g.book.children[0].content;
    assert.match(html, /^<p><ins data-r="[^"]+">Ya á <\/ins>Uno dos tre<del data-r="[^"]+">s\.<\/del><\/p><p>Otro\.<\/p>$/);
    assert.equal(g.ext.registrar, true);
    // Undo and redo do not make new records.
    await app.tecla("z", CTRL);
    await app.tecla("y", CTRL);
    assert.equal((await guardado()).book.children[0].content, html);
    // The record stays after a reload, and the counter does not count what is deleted.
    await app.recargar();
    await dice("Ya á Uno");
    await app.pulsar("Editar");
    await app.pulsar("Cambios");
    await app.hasta(`document.querySelectorAll(".cambio").length === 2`, "los dos cambios");
    await app.pulsar("Rechazar los de todo el libro");
    await app.hasta(`!document.querySelector(".cambio")`, "ningún cambio pendiente");
    for (let i = 0; i < 25; i++) { await espera(200); g = await app.leer("proj:p1"); if (g.book.children[0].content === antes) break; } // the autosave, also in a slow computer
    assert.equal(g.book.children[0].content, antes);
    assert.ok(JSON.stringify(await app.leer("rev:p1")).includes("Antes de resolver los cambios registrados"), "there is a version from before");
    assert.deepEqual(app.errores, []);
  },
  async "ESC-01 and COM-01: the tree opens a scene, and an old project gets its anchors"() {
    const p = proyecto("<p>" + "Relleno. ".repeat(400) + "</p><hr><p>La segunda escena.</p>");
    p.ext = { comentarios: [{ id: "k", cap: "c1", cita: "segunda", texto: "¿Seguro?", autor: "Bea", fecha: "", tipo: "comentario", hecho: false }] };
    p.book.children[0].date = "Invierno del 31";
    await app.abrir(p);
    await app.hasta(`document.querySelector("dialog")?.innerText.includes("Invierno del 31")`, "el aviso de la fecha");
    await app.pulsar("Aceptar");
    // To write, the text shows only the spelling (UNI-08). The menu «Resaltar» shows the comments.
    const casilla = `[...document.querySelectorAll(".resaltar label")].find((x) => x.textContent.includes("Comentarios"))?.querySelector("input")`;
    await app.hasta(casilla, "el menú Resaltar");
    assert.ok(!(await app.evaluar(`!!document.querySelector(".ProseMirror .comentario")`)));
    await app.evaluar(`${casilla}.click()`);
    await app.hasta(`document.querySelector(".ProseMirror .comentario")?.innerText === "segunda"`, "el comentario en su sitio");
    await app.evaluar(`[...document.querySelectorAll(".item.escena")].find((x) => x.innerText.includes("La segunda")).click()`);
    await app.hasta(`(() => { const r = [...document.querySelectorAll(".ProseMirror p")].pop().getBoundingClientRect(); return r.top > 0 && r.bottom < innerHeight; })()`, "la escena a la vista");
    await espera(150);
    await app.escribir("Y ");
    await dice("Y La segunda escena.");
    await espera(1200);
    const g = await app.leer("proj:p1"), c = g.book.children[0];
    assert.ok(c.content.includes('<hr data-escena="c1~1"><p>Y La <span data-c="k">segunda</span> escena.</p>'), c.content.slice(-120));
    assert.deepEqual(c.escenas, { c1: { notas: "Fecha: Invierno del 31" } });
    assert.equal(g.ext.migracion, undefined, "the notice shows one time");
    assert.deepEqual(app.errores, []);
  },
  async "INT: an installed theme gets the colours of the new version"() {
    await app.abrir(proyecto("<p>Uno.</p>"));
    await app.guardar("plugins", { plugins: [{ id: "tema-sepia", name: "Sepia", version: "1.0.0", themes: [], structures: [], sceneTemplates: [] }], theme: null, seeded: true, offered: ["taller-creativo", "mesa-edicion"] });
    await app.recargar();
    await app.hasta(PM, "el editor");
    let tema;
    for (let i = 0; i < 40 && !tema?.themes.length; i++) { await espera(200); tema = (await app.leer("plugins")).plugins.find((p) => p.id === "tema-sepia"); }
    assert.ok(tema.themes.length && tema.version !== "1.0.0");
  },
  async "PLU-05: a tool that fails to draw loses only its page, and after two failures it goes off with its data"() {
    const p = proyecto("<p>Uno.</p>");
    p.ext = { magia: 7 }; // not a list: the panel throws an error
    await app.abrir(p);
    await app.guardar("plugins", { plugins: [], activas: ["magia"], theme: null, seeded: true, offered: ["taller-creativo", "mesa-edicion"] });
    await app.recargar();
    await conFoco();
    await app.evaluar(`document.querySelector(".menu.herramientas > summary").click()`);
    await app.pulsar("Sistemas de magia");
    await app.hasta(`document.querySelector(".tool-fallo")?.innerText.includes("Esta herramienta falló")`, "el fallo en su página");
    await app.pulsar("Escribir");
    await conFoco();
    await app.escribir(" Sigo aquí");
    await dice("Sigo aquí");
    await app.evaluar(`document.querySelector(".menu.herramientas > summary").click()`);
    await app.pulsar("Sistemas de magia");
    await app.hasta(`!document.querySelector(".tool-fallo") && document.body.innerText.includes("falló dos veces y se apagó")`, "el aviso de que se apagó");
    await espera(1200);
    assert.ok(await app.evaluar(`document.body.innerText.includes("falló dos veces y se apagó")`), "the autosave does not hide the notice");
    const g = await app.leer("proj:p1");
    assert.ok(g.book.children[0].content.includes("Sigo aquí") && g.ext.magia === 7, "the text and the data stay");
    assert.ok(!(await app.leer("plugins")).activas.includes("magia"));
  },
  async "PLU: the tools of a version before 3.0 stay on, without the code that the database had"() {
    await app.abrir(proyecto("<p>Uno.</p>"));
    const vieja = (id) => ({ id, name: id, version: "1.0.0", themes: [], structures: [], sceneTemplates: [], tool: id, main: "main.js", code: "throw new Error('viejo')" });
    await app.guardar("plugins", { plugins: ["biblia-mundo", "tramas", "sesion-pomodoro"].map(vieja), theme: null, seeded: true, offered: ["taller-creativo", "mesa-edicion"] });
    await app.recargar();
    await app.hasta(PM, "el editor");
    let s;
    for (let i = 0; i < 40 && !s?.activas; i++) { await espera(200); s = await app.leer("plugins"); }
    assert.ok(s.activas.includes("biblia-mundo") && !s.activas.includes("tramas") && !JSON.stringify(s).includes("viejo"), JSON.stringify(s).slice(0, 300));
    assert.equal((await app.leer("settings")).descanso, true, "the timer is now an option of the session");
    assert.deepEqual(app.errores, []);
  },
};
const filtro = new RegExp(process.argv[2] ?? "", "i");
let mal = 0;
try {
  for (const [nombre, prueba] of Object.entries(pruebas).filter(([n]) => filtro.test(n))) {
    app.errores.length = 0;
    try { await prueba(); console.log(`✓ ${nombre}`); } catch (e) { mal++; console.error(`✗ ${nombre}\n${e.stack ?? e}\n${app.errores.join("\n")}`); }
  }
} finally { await app.cerrar(); }
if (mal) { console.error(`Fallan ${mal} pruebas.`); process.exit(1); }
console.log("Todas las pruebas de extremo a extremo pasan.");
