// Prueba la compilación de producción en Edge sin ventana (QA-02): lo que jsdom no ve, como el arranque, IndexedDB y la recarga.
// Uso: node scripts/e2e.mjs [expresión regular de los nombres]
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { strFromU8, unzipSync } from "fflate";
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

// Block 10: a project with two sources, and what its journeys need.
const conFuentes = (texto) => { const p = proyecto(texto); p.book.meta = { author: "Ana Ruiz" }; p.ext = { fuentes: [
  { id: "s1", tipo: "web", titulo: "Mapa de señales", autores: [{ apellido: "Puertos del Estado" }], url: "https://example.org" },
  { id: "s2", tipo: "articulo", titulo: "Tres inviernos sin luz", autores: [{ apellido: "Suárez", nombre: "Marta" }], contenedor: "Revista de Historia", volumen: "12", numero: "3", paginas: "45-67", fecha: "2020", doi: "10.1000/faros.2020" }] }; return p; };
const cita = (i) => `${PM}?.querySelectorAll("cite")[${i}]?.innerText`;
const elegirEn = (el, valor) => app.evaluar(`(() => { const s = ${el}; Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value").set.call(s, ${JSON.stringify(valor)}); s.dispatchEvent(new Event("change", { bubbles: true })); })()`);
const pinchar = async (el) => {
  const [x, y] = await app.evaluar(`(() => { const e = ${el}; e.scrollIntoView({ block: "center" }); const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`);
  for (const type of ["mousePressed", "mouseReleased"]) await app.cdp("Input.dispatchMouseEvent", { type, x, y, button: "left", clickCount: 1 });
};
// The user chooses a file: the button opens an <input type=file>, and this gives it the file.
const subir = async (nombre, texto, type, boton) => {
  await app.evaluar(`(() => { const clic = HTMLInputElement.prototype.click; HTMLInputElement.prototype.click = function () { HTMLInputElement.prototype.click = clic; const d = new DataTransfer(); d.items.add(new File([${JSON.stringify(texto)}], ${JSON.stringify(nombre)}, { type: ${JSON.stringify(type)} })); this.files = d.files; this.dispatchEvent(new Event("change")); }; })()`);
  await app.pulsar(boton);
};
const enAlmacen = (op) => `new Promise((ok, mal) => { const r = indexedDB.open("shakes", 1); r.onsuccess = () => { const x = r.result.transaction("kv", "readwrite"); x.objectStore("kv").${op}; x.oncomplete = () => ok(1); x.onerror = () => mal(x.error); }; })`;
const borrarTodo = enAlmacen("clear()"), quitarClave = (k) => enAlmacen(`delete(${JSON.stringify(k)})`);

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
  async "D2: sin espacio en el equipo, el archivo y «Guardar como» siguen guardando"() {
    await conArchivo("<p>Uno.</p>");
    await app.evaluar(`IDBObjectStore.prototype.put = () => { throw new DOMException("", "QuotaExceededError"); }`);
    await teclear("lleno");
    await espera(1500);
    assert.match(await capitulo("libro.shks"), /lleno/);
    await app.elegir("rescate.shks");
    await menu("Guardar como…");
    let copia = ""; // the status bar has the warning of the full store
    for (let i = 0; i < 40 && !copia; i++) { await espera(200); copia = await app.leerArchivo("rescate.shks").catch(() => ""); }
    assert.match(copia, /lleno/);
    await app.recargar();
    await app.pulsar("Cargar el del disco"); // this computer has the text from before, and the file has the last one
    await dice("lleno");
  },
  async "D4: cargar el del disco aparta lo que no cabe en una versión"() {
    const p = proyecto("<p>Uno.</p>");
    p.ext = { ideas: [{ id: "i", texto: "el farero" }] };
    await app.abrir(p);
    await app.escribirArchivo("libro.shks", "");
    await app.elegir("libro.shks");
    await app.hasta(PM, "el editor");
    await app.tecla("s", CTRL);
    await app.hasta(`document.querySelector(".statusbar").innerText.includes("libro.shks · Guardado")`, "el archivo guardado");
    await app.escribirArchivo("libro.shks", archivo("<p>Otro equipo.</p>", "Mi novela", "p1"));
    await teclear("mío");
    await app.pulsar("Cargar el del disco");
    await dice("Otro equipo.");
    const copia = await app.leer((await app.claves()).find((k) => k.startsWith("rescate:")));
    assert.deepEqual(copia.ext.ideas, p.ext.ideas);
    assert.match(copia.book.children[0].content, /mío/);
  },
  async "D9: un historial dañado no impide abrir el proyecto"() {
    await app.abrir(proyecto("<p>Uno.</p>"));
    await teclear("sigue");
    await espera(1200);
    await app.guardar("rev:p1", { formato: 9, textos: ["único"] });
    await app.recargar();
    await app.hasta(`document.querySelector(".dialog")?.innerText.includes("no puede leer las versiones")`, "el aviso");
    await dice("sigue");
    assert.deepEqual(await app.leer((await app.claves()).find((k) => k.startsWith("rescate:"))), { formato: 9, textos: ["único"] });
  },
  async "D10: un archivo cortado no bloquea el conflicto"() {
    await conArchivo("<p>Uno.</p>");
    const roto = (await app.leerArchivo("libro.shks")).slice(0, 300);
    await app.escribirArchivo("libro.shks", roto);
    await teclear("mío");
    await app.pulsar("Cargar el del disco");
    await app.hasta(`document.body.innerText.includes("El archivo del disco no se puede leer")`, "el aviso");
    assert.equal(await app.leerArchivo("libro.shks"), roto);
    await app.pulsar("Guardar el mío");
    await app.hasta(`![...document.querySelectorAll("button")].some((b) => b.textContent.includes("Guardar el mío"))`, "el fin del conflicto");
    assert.match(await capitulo("libro.shks"), /mío/);
    assert.equal(await app.leer((await app.claves()).find((k) => k.startsWith("rescate:"))), roto);
  },
  async "D12: cerrar entre el archivo y su marca no crea un conflicto"() {
    await conArchivo("<p>Uno.</p>");
    await app.fuera();
    const sigue = createHash("sha256").update(await app.leerArchivo("libro.shks")).digest("hex");
    await app.guardar("visto:p1", { name: "libro.shks", m: 1, h: "la de antes", sigue });
    const { identifier } = await app.cdp("Page.addScriptToEvaluateOnNewDocument", { source: `FileSystemHandle.prototype.queryPermission = async () => "granted";` });
    await app.inicio();
    await teclear("después");
    await espera(1500);
    await app.cdp("Page.removeScriptToEvaluateOnNewDocument", { identifier });
    assert.match(await capitulo("libro.shks"), /después/);
  },
  async "D13: los comentarios dañados no cierran la app"() {
    for (const comentarios of [[null], { malo: 1 }]) {
      const p = proyecto("<p>Uno.</p>");
      p.ext = { comentarios };
      await app.abrir(p);
      await dice("Uno.");
      assert.deepEqual(app.errores, []);
    }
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
    const borrar = async (titulo) => { await enArbol(titulo); await app.tecla("Delete"); await app.pulsar("Mover a la papelera"); await app.hasta(`document.querySelector(".papelera summary")?.textContent === "Papelera (1)"`, "la papelera con uno"); };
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
    await app.evaluar(`localStorage.setItem("shakes-diccionario-es", '["kael"]')`); // where the 2.x had the words: the start brings them (LEN-05)
    await app.recargar();
    await app.hasta(PM, "el editor");
    await app.elegir("copia.zip");
    await menu("Exportar copia completa");
    await app.hasta(`document.querySelector(".statusbar").innerText.includes("copia.zip")`, "la copia creada");
    const id = (await app.leer("locales"))[0].projectId;
    await app.fuera();
    for (const k of ["proj:" + id, "rev:" + id, "locales"]) await app.guardar(k, null);
    await app.evaluar(`sessionStorage.clear()`);
    await app.guardar("diccionario", { es: ["mio"] });
    await app.inicio();
    await inicio();
    await app.tecla("Escape");
    await app.pulsar("Abrir");
    await app.pulsar("Examinar…");
    await dice("Uno.");
    assert.deepEqual(await app.leer("diccionario"), { es: ["kael", "mio"] });
    await app.pulsar("Versiones");
    await app.hasta(`document.body.innerText.includes("mi hito")`, "la versión");
  },
  async "un fallo de la app muestra la recuperación, no pierde el proyecto y queda en el registro de Ajustes"() {
    // A page that fails does not take the others with it. A failure outside the pages shows the recovery.
    await app.abrir(proyecto("<p>A salvo.</p>"));
    await app.hasta(PM, "el editor");
    await app.evaluar(`{ const F = Intl.DateTimeFormat; Intl.DateTimeFormat = function (l, o) { if (o?.weekday === "narrow") throw new TypeError("roto"); return new F(l, o); }; }`); // only the calendar of «Estadísticas» uses it
    await app.pulsar("Editar");
    await app.pulsar("Estadísticas");
    await app.hasta(`document.querySelector(".main [role=alert]")?.innerText.includes("Esta parte de Shakes ha fallado")`, "el aviso de la página");
    await app.pulsar("Escribir");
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
    await app.hasta(`document.querySelector("dialog button.danger")`, "la pregunta");
    await app.evaluar(`document.querySelector("dialog button.danger").click()`);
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
    const rojas = (n) => app.hasta(`document.querySelectorAll(".ProseMirror .ortografia").length === ${n}`, `${n} palabras subrayadas`, 20_000); // the dictionary takes from 4 to 9 s with four browsers at the same time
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
    await app.hasta(`document.querySelector(".revbar")?.innerText.includes("Cambios: 1")`, "la barra de la revisión");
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
    assert.ok(JSON.stringify(await app.leer("rev:p1")).includes("Antes de resolver los cambios"), "there is a version from before");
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
    await app.hasta(`document.querySelector(".failure")?.innerText.includes("Esta herramienta falló")`, "el fallo en su página");
    await app.pulsar("Escribir");
    await conFoco();
    await app.escribir(" Sigo aquí");
    await dice("Sigo aquí");
    await app.evaluar(`document.querySelector(".menu.herramientas > summary").click()`);
    await app.pulsar("Sistemas de magia");
    await app.hasta(`!document.querySelector(".failure") && document.body.innerText.includes("falló dos veces y se apagó")`, "el aviso de que se apagó");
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
const poner = (el, valor) => app.evaluar(`(() => { const e = ${el}; Object.getOwnPropertyDescriptor(Object.getPrototypeOf(e), "value").set.call(e, ${JSON.stringify(valor)}); e.dispatchEvent(new Event(e.localName === "select" ? "change" : "input", { bubbles: true })); })()`);
const BUSCA = `document.querySelector(".findpane input[type=search]")`, MAYUS = 8, html = () => app.evaluar(`${PM}.innerHTML`);
Object.assign(pruebas, {
  async "EDI-03 and EDI-04: «Reemplazar» goes forward, and a footnote inside the result stays"() {
    const p = proyecto('<p>El cuch<em>illo</em> y el cuchi<span data-pie="Una%20nota"></span>llo.</p>');
    p.book.children.push({ id: "c2", kind: "chapter", title: "Dos", content: "<p>Otro cuchillo.</p>", children: [] });
    await app.abrir(p);
    await conFoco();
    await app.tecla("h", CTRL);
    await app.hasta(BUSCA, "el panel de búsqueda");
    await poner(BUSCA, "cuchillo");
    await poner(`document.querySelector(".findpane details input")`, "cuchillo viejo");
    await app.hasta(`document.querySelectorAll(".findpane .resultados button").length === 3`, "tres resultados");
    await app.pulsar("Reemplazar"); // the first one only selects
    await app.pulsar("Reemplazar");
    await dice("El cuchillo viejo y el cuchillo.");
    await app.pulsar("Reemplazar");
    await dice("Otro cuchillo."); // the next result is in the next chapter, and it opens
    await app.pulsar("Reemplazar");
    await dice("Otro cuchillo viejo.");
    await espera(1200);
    const guardado = (await app.leer("proj:p1")).book.children[0].content;
    assert.equal(guardado.replace(/<[^>]*>/g, ""), "El cuchillo viejo y el cuchillo viejo.");
    assert.ok(guardado.includes("data-pie"), "the note is still there");
    assert.deepEqual(app.errores, []);
  },
  async "EDI-05: a day with more words deleted than written has its sign"() {
    await app.abrir({ ...proyecto("<p>uno dos tres</p>"), log: { [new Date().toLocaleDateString("sv")]: { start: 5, end: 3 } } });
    await conFoco();
    await teclear(" más");
    await app.hasta(`document.querySelector(".statusbar").innerText.includes("Hoy −1")`, "«Hoy −1»");
  },
  async "EDI-06 and EDI-07: with a narrow bar, «Más» has the note, and its text can have two lines"() {
    await app.cdp("Emulation.setDeviceMetricsOverride", { width: 375, height: 800, deviceScaleFactor: 1, mobile: false });
    try {
      await app.abrir(proyecto("<p>Hola</p>"));
      await conFoco();
      assert.ok(await app.evaluar(`(() => { const b = document.querySelector(".format"); return b.scrollWidth <= b.clientWidth && b.offsetHeight < 60; })()`), "the bar has one row, and it fits");
      await app.evaluar(`document.querySelector(".format .mas summary").click()`);
      await app.evaluar(`[...document.querySelectorAll(".format .mas button")].find((b) => b.offsetParent && b.textContent.startsWith("Nota al pie")).click()`);
      await app.hasta(`document.activeElement?.matches("dialog textarea")`, "el campo largo");
      await app.cdp("Input.insertText", { text: "Una" });
      await app.cdp("Input.dispatchKeyEvent", { type: "keyDown", key: "Enter", code: "Enter", text: "\r", windowsVirtualKeyCode: 13 });
      await app.cdp("Input.insertText", { text: "Dos" });
      await app.tecla("Enter", CTRL);
      await app.hasta(`${PM}.querySelector("[data-pie]")?.getAttribute("data-pie") === "Una%0ADos"`, "la nota con dos líneas");
    } finally { await app.cdp("Emulation.clearDeviceMetricsOverride"); }
  },
  async "EDI-10: a text of Word comes in clean, and Ctrl+Z takes it out"() {
    await app.abrir(proyecto("<p></p>"));
    await conFoco();
    const word = `<html xmlns:w="urn:schemas-microsoft-com:office:word"><body><!--StartFragment--><p class=MsoNormal style='color:red'>Un <b>faro</b><a style='mso-footnote-id:ftn1' href="#_ftn1" name="_ftnref1"><span>[1]</span></a></p><p class=MsoNormal><o:p>&nbsp;</o:p></p><p class=MsoListParagraph style='mso-list:l0 level1 lfo1'><![if !supportLists]><span style='mso-list:Ignore'>·<span>&nbsp;&nbsp;</span></span><![endif]>uno</p><p class=MsoListParagraph style='mso-list:l0 level2 lfo1'><![if !supportLists]><span style='mso-list:Ignore'>o<span>&nbsp;</span></span><![endif]>dentro</p><p class=MsoNormal align=center>* * *</p><p class=MsoNormal>fin</p><div style='mso-element:footnote-list'><hr><div style='mso-element:footnote' id=ftn1><p class=MsoFootnoteText><a style='mso-footnote-id:ftn1' href="#_ftnref1" name="_ftn1">[1]</a> Luz</p></div></div><!--EndFragment--></body></html>`;
    await app.evaluar(`(() => { const d = new DataTransfer(); d.setData("text/html", ${JSON.stringify(word)}); d.setData("text/plain", "x"); ${PM}.dispatchEvent(new ClipboardEvent("paste", { clipboardData: d, bubbles: true, cancelable: true })); })()`);
    await dice("dentro");
    const limpio = (await html()).replace(/ (?:data-escena|class|title|contenteditable|draggable)="[^"]*"/g, "");
    assert.ok(limpio.startsWith('<p>Un <strong>faro</strong><span data-pie="Luz"></span>') && limpio.includes("<ul><li><p>uno</p><ul><li><p>dentro</p></li></ul></li></ul><hr><p>fin"), limpio);
    await app.tecla("z", CTRL);
    await app.hasta(`!${PM}.innerText.trim()`, "el texto de antes");
    // An image alone comes in smaller, as JPEG
    await app.evaluar(`new Promise((ok) => { const c = document.createElement("canvas"); c.width = 2000; c.height = 1000; c.toBlob((b) => { const d = new DataTransfer(); d.items.add(new File([b], "a.png", { type: "image/png" })); ${PM}.dispatchEvent(new ClipboardEvent("paste", { clipboardData: d, bubbles: true, cancelable: true })); ok(); }); })`);
    await app.hasta(`${PM}.querySelector('img[data-w="1726"]')?.src.startsWith("data:image/jpeg")`, "la imagen reducida");
    assert.deepEqual(app.errores, []);
  },
  async "EDI-11: the quotes of the language while you write, and Ctrl+Z gives back what you typed"() {
    await app.abrir(proyecto("<p></p>"));
    await conFoco();
    await app.cdp("Input.insertText", { text: "dijo " });
    for (const c of ['"', "s", "i", '"']) await app.cdp("Input.dispatchKeyEvent", { type: "keyDown", key: c, text: c });
    await dice("dijo «si»");
    await app.tecla("z", CTRL);
    await dice('dijo «si"');
  },
  async "EDI-12: the hidden characters are on the screen, and the old text comes in with whole letters"() {
    await app.abrir(proyecto("<p>cafe\u0301&nbsp;so\u00adlo</p>"));
    await conFoco();
    await app.evaluar(`[...document.querySelectorAll(".format .resaltar label")].find((l) => l.textContent.includes("Caracteres ocultos")).click()`);
    await app.hasta(`${PM}.querySelectorAll(".oculto").length === 2`, "los caracteres ocultos");
    await app.tecla("f", CTRL);
    await app.hasta(BUSCA, "el panel de búsqueda");
    await poner(BUSCA, "café");
    await app.hasta(`document.querySelectorAll(".findpane .resultados button").length === 1`, "un resultado");
    await poner(BUSCA, "solo");
    await app.hasta(`[...document.querySelectorAll(".editor .hallado")].map((x) => x.textContent).join("").replace(/\\u00ad/g, "") === "solo"`, "la palabra con el guion blando");
  },
  async "EDI-13: a shortcut changes, a repeated one is not accepted, and «Guardar como» does not strike the text"() {
    await conArchivo("<p>hola</p>");
    await conFoco();
    await app.tecla("a", CTRL);
    await app.elegir("otro.shks");
    await app.tecla("S", CTRL | MAYUS);
    await app.hasta(`document.querySelector(".statusbar").innerText.includes("otro.shks")`, "el archivo nuevo");
    assert.ok(!(await html()).includes("<s>"));
    await app.tecla(",", CTRL);
    await app.pulsar("Atajos");
    const boton = (n) => `document.querySelector('.atajos button[aria-label^="Cambiar el atajo de ${n}:"]')`;
    await app.hasta(boton("Negrita"), "el atajo de la negrita");
    await app.evaluar(`${boton("Negrita")}.click()`);
    await espera(100);
    await app.tecla("s", CTRL);
    await app.hasta(`document.querySelector(".atajos [role=alert]")?.innerText.includes("ya es el atajo de «Guardar»")`, "el aviso");
    await app.tecla("j", CTRL);
    await app.hasta(`${boton("Negrita")}?.innerText === "Ctrl+J"`, "el atajo nuevo");
    await app.pulsar("Escribir");
    await app.hasta(PM, "el editor");
    await espera(100);
    await app.evaluar(`${PM}.focus()`);
    await app.tecla("a", CTRL);
    await app.tecla("b", CTRL);
    await espera(100);
    assert.ok(!(await html()).includes("<strong>"), "Ctrl+B is free");
    await app.tecla("j", CTRL);
    await app.hasta(`${PM}.querySelector("strong")`, "la negrita");
    assert.deepEqual((await app.leer("settings")).atajos, { negrita: "Ctrl+J" });
    assert.deepEqual(app.errores, []);
  },
  async "EDI-14: a slow expression stops, a wrong one says why, and the search has a scope"() {
    const p = proyecto(`<p>Sofía entró. ${"a".repeat(60)}!</p><p>—Sofía —dijo.</p>`);
    p.book.children.push({ id: "c2", kind: "chapter", title: "Dos", content: "<p>Sofía salió.</p>", children: [] });
    await app.abrir(p);
    await conFoco();
    await app.tecla("f", CTRL);
    await app.hasta(BUSCA, "el panel de búsqueda");
    await poner(BUSCA, "sofía");
    const son = (n) => app.hasta(`document.querySelectorAll(".findpane .resultados button").length === ${n}`, n + " resultados"), select = (k) => `document.querySelectorAll(".findpane select")[${k}]`;
    await son(3);
    await poner(select(0), "capitulo");
    await son(2);
    await poner(select(1), "dialogo");
    await son(1);
    await poner(select(1), "");
    await app.evaluar(`[...document.querySelectorAll(".findpane label")].find((l) => l.textContent.includes("Expresión regular")).click()`);
    await poner(BUSCA, "(sof)(ía)");
    await son(2);
    await poner(BUSCA, "(a");
    await app.hasta(`document.querySelector(".findpane .cuenta").innerText.includes("no es válida")`, "el motivo");
    await poner(BUSCA, "(a+)+$");
    await app.hasta(`document.querySelector(".findpane .cuenta").innerText.includes("tarda demasiado")`, "el aviso");
    await poner(BUSCA, "(sof)(ía)");
    await poner(`document.querySelector(".findpane details input")`, "$2-$1");
    await son(2);
    await app.evaluar(`document.querySelector(".findpane details").open = true`);
    await app.pulsar("Reemplazar todo");
    await app.evaluar(`document.querySelector("dialog button.on").click()`);
    await dice("ía-Sof entró.");
    await app.hasta(`document.querySelector(".findpane .cuenta").innerText === "No hay coincidencias."`, "ninguna coincidencia");
    assert.deepEqual(app.errores, []);
  },
  async "EDI-14: an operation shows its changes, keeps a version and goes back with Ctrl+Z"() {
    await app.abrir(proyecto('<p>- Hola -dijo "Ana"-.</p><p>a  b</p>'));
    await conFoco();
    await app.evaluar(`[...document.querySelectorAll(".format .mas button")].find((b) => b.textContent.startsWith("Operaciones")).click()`);
    await app.hasta(`document.querySelectorAll(".muestras li").length === 5`, "cinco cambios");
    await app.evaluar(`document.querySelector("dialog button.on").click()`);
    await dice("—Hola —dijo «Ana»—.");
    await app.evaluar(`${PM}.focus()`);
    await app.tecla("z", CTRL);
    await dice('- Hola -dijo "Ana"-.');
    await espera(1200);
    assert.ok((await app.leer("rev:p1"))?.versiones?.length !== 0);
    assert.deepEqual(app.errores, []);
  },
});
const ED = `document.querySelector(".editorial")`, vista = async (v) => { await app.evaluar(`[...${ED}.querySelectorAll(".seg [role=tab]")].find((b) => b.textContent === ${JSON.stringify(v)}).click()`); };
const revision = async (v) => { await app.pulsar("Editar"); await app.pulsar("Revisión editorial"); await app.hasta(ED, "la revisión"); await vista(v); await app.hasta(`!${ED}.querySelector(".work")`, "el análisis"); };
const hallazgos = (motivo) => `[...document.querySelectorAll(".hallazgo")].filter((h) => h.innerText.includes(${JSON.stringify(motivo)}))`;
const enHallazgo = (motivo, texto) => app.evaluar(`[...${hallazgos(motivo)}[0].querySelectorAll("button")].find((b) => b.textContent === ${JSON.stringify(texto)}).click()`);
Object.assign(pruebas, {
  async "LEN-03 and UNI-06: the review corrects the text, ignores a finding for ever and goes back with Ctrl+Z"() {
    await app.abrir(proyecto("<p>Ellos <strong>tiene</strong> miedo. Caminó lentamente.</p><p>Bajó lentamente.</p>"));
    await conFoco();
    await revision("Correcciones");
    const verbo = "El verbo no concuerda", adverbio = "Adverbio en -mente", son = (m, n) => app.hasta(`${hallazgos(m)}.length === ${n}`, `${n} × ${m}`);
    await son(verbo, 1);
    await son(adverbio, 2);
    await enHallazgo(verbo, "Ellos tienen");
    await son(verbo, 0);
    await enHallazgo(adverbio, "Solo aquí");
    await son(adverbio, 1);
    await espera(1200);
    assert.ok((await app.leer("proj:p1")).book.children[0].content.includes("tienen"));
    await app.recargar();
    await conFoco();
    await revision("Correcciones");
    await son(adverbio, 1);
    await son(verbo, 0);
    await app.pulsar("Escribir");
    await conFoco();
    await dice("Ellos tienen miedo.");
    assert.deepEqual(app.errores, []);
  },
  async "UNI-06: the plan and the ignored findings of «Mesa de edición» are in the review"() {
    const p = proyecto("<p>Caminó lentamente.</p><p>Fue abierta la puerta.</p>");
    p.ext = { edicion: { ignorados: ["c1|lint-adverbio|Caminó |lentamente"], hechos: ["b:estructura:0"], notas: { "b:estructura": "Revisar el final" } } };
    await app.abrir(p);
    await conFoco();
    await revision("Paso a paso");
    await app.hasta(`${ED}.querySelector("textarea")?.value === "Revisar el final"`, "la nota del plan");
    assert.equal(await app.evaluar(`${ED}.querySelectorAll(".paso input:checked").length`), 1);
    await vista("Correcciones");
    await app.hasta(`${hallazgos("pasiva")}.length === 1`, "la voz pasiva");
    assert.equal(await app.evaluar(`${hallazgos("Adverbio")}.length`), 0);
    await espera(1200);
    const { ext } = await app.leer("proj:p1");
    assert.ok(!ext.edicion && ext.legado.edicion && ext.editorial.hechos.length === 1, "the old data stays in `legado`");
    assert.deepEqual(app.errores, []);
  },
  async "LEN-05: a spelling of the style sheet gives a finding in each chapter, and its fix keeps the capital letter"() {
    const p = proyecto("<p>Quizás venga.</p>");
    p.book.children.push({ id: "c2", kind: "chapter", title: "Dos", content: "<p>Y quizás no.</p>", children: [] });
    await app.abrir(p);
    await conFoco();
    await revision("Hoja de estilo");
    const campo = (n) => `[...document.querySelectorAll(".hoja-estilo input")].find((i) => i.placeholder === "${n}")`;
    await app.hasta(campo("Evitar"), "las grafías");
    await poner(campo("Evitar"), "quizás");
    await poner(campo("Preferir"), "quizá");
    await app.evaluar(`${campo("Preferir")}.closest(".row, .fila, form, div").querySelector("button").click()`);
    await vista("Correcciones");
    await app.hasta(`${hallazgos("La hoja de estilo")}.length === 2`, "dos grafías");
    await enHallazgo("La hoja de estilo", "Quizá");
    await app.hasta(`${hallazgos("La hoja de estilo")}.length === 1`, "la otra grafía");
    await enHallazgo("La hoja de estilo", "quizá");
    await app.hasta(`${hallazgos("La hoja de estilo")}.length === 0`, "ninguna grafía");
    await espera(1200);
    assert.deepEqual((await app.leer("proj:p1")).book.children.map((c) => c.content), ["<p>Quizá venga.</p>", "<p>Y quizá no.</p>"]);
    assert.deepEqual(app.errores, []);
  },
  async "LEN-02: a language without rules has only the common ones, and the page says so"() {
    const p = proyecto("<p>Il gatto gatto dorme.</p>");
    p.lang = "it";
    await app.abrir(p);
    await conFoco();
    await revision("Correcciones");
    await app.hasta(`${ED}.innerText.includes("no tiene reglas propias") && document.querySelectorAll(".hallazgo").length === 1`, "el aviso y la palabra doble");
    assert.deepEqual(app.errores, []);
  },
  async "REV-02 and REV-03: F7 goes across the chapters, a click opens the small window, the views, and the history goes to a CSV"() {
    const marca = (op, id, x) => `<${op} data-r="${id}">${x}</${op}>`, p = proyecto(`<p>El ${marca("del", "a", "viejo")}${marca("ins", "b", "gran")} faro.</p><p>Fin.</p>`), fecha = "2026-01-02T10:00:00Z";
    p.book.children.push({ id: "c2", kind: "chapter", title: "Dos", content: "<p>Nada.</p>", children: [] }, { id: "c3", kind: "chapter", title: "Tres", content: `<p>Llegó${marca("ins", "c", " tarde")}.</p>`, children: [] });
    p.ext = { revisiones: [["a", "borrado"], ["b", "insertado"], ["c", "insertado"]].map(([id, tipo]) => ({ id, tipo, autor: id === "c" ? "Bea" : "Ana", fecha })) };
    await app.abrir(p);
    await conFoco();
    const barra = (x) => app.hasta(`document.querySelector(".revbar")?.innerText.includes(${JSON.stringify(x)})`, `«${x}» en la barra`), sel = `getSelection().toString()`, botones = (raiz, x) => `[...document.querySelectorAll("${raiz} button")].find((b) => b.innerText.trim() === "${x}")`;
    await barra("Cambios: 1");
    await app.tecla("F7", MAYUS); // a chapter opens with the cursor at its end
    await barra("Ana");
    await app.tecla("F7"); // the second chapter has no change
    await dice("Llegó tarde.");
    await app.hasta(`${sel} === " tarde"`, "el cambio elegido");
    await barra("Bea");
    await app.tecla("F7", MAYUS);
    await dice("faro.");
    await barra("Ana");
    // The two views are only to read. The editor waits with its text.
    const ver = async (v, texto) => { await poner(`document.querySelector(".revbar select")`, v); await app.hasta(`document.querySelector(".resuelta")?.innerText.startsWith("${texto}") && ${PM}.isConnected`, v); };
    await ver("final", "El gran faro.");
    assert.ok(await app.evaluar(`!document.querySelector(".formatbar") && document.querySelector(".ProseMirror[contenteditable=true]").offsetParent === null`), "nothing to write in");
    await app.tecla("f", CTRL); // the search needs the text
    await app.hasta(`!document.querySelector(".resuelta") && ${BUSCA}`, "el texto y la búsqueda");
    await ver("original", "El viejo faro.");
    assert.equal(await app.evaluar(BUSCA), null);
    await app.tecla("F7"); // it also goes back to the marks
    await app.hasta(`!document.querySelector(".resuelta")`, "las marcas");
    await dice("Llegó tarde.");
    await app.tecla("F7");
    await dice("faro.");
    // The small window
    const caja = await app.evaluar(`(() => { const r = ${PM}.querySelector("ins").getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`), clic = async () => { for (const type of ["mousePressed", "mouseReleased"]) await app.cdp("Input.dispatchMouseEvent", { type, x: caja[0], y: caja[1], button: "left", clickCount: 1 }); };
    await clic();
    await app.hasta(`document.querySelector(".sug-menu[role=dialog]")?.innerText.includes("Ana")`, "el globo");
    await app.evaluar(`${botones(".sug-menu", "Rechazar")}.click()`);
    await app.hasta(`${PM}.innerText.startsWith("El viejo faro.") && !document.querySelector(".sug-menu") && !document.querySelector(".revbar")`, "el cambio rechazado");
    await app.tecla("z", CTRL);
    await barra("Cambios: 1");
    await app.tecla("F7", MAYUS);
    await dice("Llegó tarde.");
    await app.tecla("F7", MAYUS);
    await dice("faro.");
    await barra("Ana");
    await app.evaluar(`${botones(".revbar", "Aceptar")}.click()`); // it was the last one here: the text is ready
    await app.hasta(`${PM}.innerText.startsWith("El gran faro.")`, "el cambio aceptado");
    // The page, with one author, and the history
    await app.pulsar("Editar");
    await app.pulsar("Cambios");
    await app.hasta(`document.querySelectorAll(".cambio").length === 1 && document.querySelector(".cambio").innerText.includes("Bea")`, "el cambio de Bea");
    await app.pulsar("Rechazar los de todo el libro");
    await app.hasta(`document.querySelectorAll(".decisiones li").length === 3 && !document.querySelector(".cambio")`, "las tres decisiones");
    await poner(`document.querySelector("[aria-label='Buscar en el historial']")`, "TARDE");
    await app.hasta(`document.querySelectorAll(".decisiones li").length === 1 && document.querySelector(".decisiones li").innerText.includes("Rechazado")`, "la decisión buscada");
    await app.escribirArchivo("decisiones.csv", "");
    await app.elegir("decisiones.csv");
    await app.pulsar("Exportar a CSV");
    let csv = "";
    for (let i = 0; i < 40 && !csv; i++) { await espera(100); csv = await app.leerArchivo("decisiones.csv"); }
    assert.match(csv, /^\ufeff?Fecha[,;]Capítulo[^\n]+\r\n[^\n]+Tres[^\n]+Bea[^\n]+ tarde[^\n]+Rechazado\r\n$/);
    await espera(1200);
    const g = await app.leer("proj:p1");
    assert.deepEqual([g.book.children.map((c) => c.content), g.ext.decisiones.length], [["<p>El gran faro.</p><p>Fin.</p>", "<p>Nada.</p>", "<p>Llegó.</p>"], 3]);
    assert.deepEqual(app.errores, []);
  },
  async "REV-05 and UNI-04: a version comes to the text as changes, an old review and the margin notes go on"() {
    const p = proyecto('<p>Ana <span data-nota="¿Edad?" class="nota" title="¿Edad?">dudó</span> al entrar.</p><p>El faro seguía allí.</p><p>Nadie lo sabía.</p><p>Fin de todo esto.</p>'), v = structuredClone(p.book);
    v.children[0].content = "<p>Fin de todo esto.</p><p>Ana <strong>dudó</strong> al salir.</p><p>El faro seguía allí.</p><p>Nadie lo sabía.</p>";
    p.versions = [{ id: "v1", label: "vieja", at: "2026-01-01T00:00:00Z", cards: [], book: v }];
    p.book.children.push({ id: "c2", kind: "chapter", title: "Dos", content: "<p>Era de día.</p>", children: [] });
    p.ext = { revision: { nombre: "Eva.docx", entrante: true, sinTablas: true, otro: { c2: "<p>Era de noche.</p>" }, nuevos: [] } };
    await app.abrir(p);
    await conFoco();
    await app.pulsar("Editar");
    await app.pulsar("Cambios");
    const n = (x) => app.hasta(`document.querySelectorAll("[aria-label='Cambios pendientes'] .cambio").length === ${x}`, x + " cambios");
    await n(1);
    await app.hasta(`["Comparación con «Eva.docx»", "día", "noche", "¿Edad?"].every((x) => document.querySelector(".revision").innerText.includes(x))`, "la revisión de la 2.x y la nota");
    await app.pulsar("Dejar la comparación");
    await n(0);
    await poner(`document.querySelector(".revision select")`, "v1");
    await app.pulsar("Revisar cambios desde esta versión");
    await app.hasta(`["Comparación con «vieja»", "Párrafo movido", "negrita", "entrar", "salir"].every((x) => document.querySelector(".revision").innerText.includes(x))`, "las diferencias con la versión");
    await app.pulsar("Aceptar los de todo el libro"); // to accept is to keep the text of now
    await n(0);
    let g;
    for (let i = 0; i < 25; i++) { await espera(200); g = await app.leer("proj:p1"); if (g.ext.decisiones) break; } // the autosave
    const [nota] = g.ext.comentarios;
    assert.deepEqual(g.book.children.map((c) => c.content), [`<p>Ana <span data-c="${nota.id}">dudó</span> al entrar.</p><p>El faro seguía allí.</p><p>Nadie lo sabía.</p><p>Fin de todo esto.</p>`, "<p>Era de día.</p>"]);
    assert.ok(nota.texto === "¿Edad?" && nota.cita === "dudó" && g.ext.legado.notas.length === 1 && g.ext.legado.revision.nombre === "Eva.docx" && !("revision" in g.ext));
    assert.deepEqual(app.errores, []);
  },
  async "REN-07: the app is free while a PDF is made, «Cancelar» stops it, and the next one is a good file"() {
    const p = proyecto("<p>Uno.</p>"), parrafo = `<p>${"El faro seguía encendido y nadie bajaba por la escalera de piedra. ".repeat(12)}</p>`;
    for (let i = 2; i < 42; i++) p.book.children.push({ id: "c" + i, kind: "chapter", title: "Capítulo " + i, content: parrafo.repeat(40), children: [] });
    p.book.meta = { author: "Ana" };
    await app.abrir(p);
    await conFoco();
    await app.escribirArchivo("libro.pdf", "");
    await app.elegir("libro.pdf");
    const barra = `document.querySelector(".exportando")`, exportar = () => app.evaluar(`[...document.querySelectorAll(".filemenu button")].find((b) => b.textContent.startsWith("PDF")).click()`);
    await exportar();
    await app.hasta(barra, "el progreso");
    await app.evaluar(`${PM}.focus()`);
    await app.escribir("libre ");
    await dice("libre");
    assert.ok(await app.evaluar(`!!${barra}`), "the PDF is not ready: the text was written at the same time");
    await app.pulsar("Cancelar");
    await app.hasta(`!${barra} && document.querySelector(".statusbar").innerText.includes("Exportación cancelada")`, "la cancelación");
    await espera(500);
    assert.equal(await app.leerArchivo("libro.pdf"), "");
    await exportar();
    await app.hasta(barra, "el progreso");
    // The book is long for its inner margin: the control of the pages says it before the file is written (MAQ-11).
    for (let i = 0; i < 300 && !(await app.evaluar(`!!document.querySelector("dialog[open]")?.innerText.includes("margen interior")`)); i++) await espera(100);
    assert.equal(await app.leerArchivo("libro.pdf"), "");
    await app.pulsar("Aceptar");
    for (let i = 0; i < 300 && (await app.evaluar(`!!${barra}`)); i++) await espera(100);
    assert.ok((await app.leerArchivo("libro.pdf")).startsWith("%PDF-"));
    assert.deepEqual(app.errores, []);
  },
  async "ESC-03: Ctrl+Mayús+Intro divide el capítulo, y el árbol une, duplica, inserta, mueve y deshace"() {
    const p = proyecto("<p>El faro seguía encendido.</p><p>Nadie bajó.</p>");
    p.book.children.push({ id: "c2", kind: "chapter", title: "Dos", content: "<p>Llegó el barco.</p>", children: [] }, { id: "c3", kind: "chapter", title: "Tres", content: "<p>Fin.</p>", children: [] });
    await app.abrir(p);
    await conFoco();
    const titulos = () => app.evaluar(`[...document.querySelectorAll(".tree .item .label")].map((x) => x.textContent).join("|")`), son = (x) => app.hasta(`[...document.querySelectorAll(".tree .item .label")].map((x) => x.textContent).join("|") === ${JSON.stringify(x)}`, x);
    const item = (x) => `[...document.querySelectorAll(".tree .item")].find((i) => i.querySelector(".label").textContent === ${JSON.stringify(x)})`;
    const foco = async (x) => { await app.evaluar(`${item(x)}.focus()`); await app.tecla(" "); await espera(150); };
    const menu = async (x, op) => { await app.evaluar(`${item(x)}.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: 40, clientY: 200 }))`); await app.hasta(`document.querySelector(".sug-menu[role=menu]")`, "el menú"); await app.evaluar(`[...document.querySelectorAll(".sug-menu [role=menuitem]")].find((b) => b.textContent.startsWith(${JSON.stringify(op)})).click()`); };
    const datos = async (f, que) => { let g; for (let i = 0; i < 40; i++) { await espera(150); g = await app.leer("proj:p1"); if (g && f(g.book.children)) return g; } assert.fail(`${que}: ${JSON.stringify(g?.book)}`); };
    // Split in the middle of a paragraph: the cursor goes on in the new chapter
    await app.evaluar(`(() => { const n = ${PM}.querySelector("p").firstChild, r = document.createRange(); r.setStart(n, 8); r.collapse(true); getSelection().removeAllRanges(); getSelection().addRange(r); })()`);
    await espera(150);
    await app.tecla("Enter", CTRL | 8);
    await son("Mi novela|Capítulo 1|Capítulo 1 (2)|Dos|Tres".replace("Capítulo 1 (2)", (await titulos()).split("|")[2]));
    const nuevo = (await titulos()).split("|")[2];
    await dice("seguía encendido");
    await conFoco();
    await app.escribir("Allí ");
    await datos((c) => /^<p>El faro ?<\/p>$/.test(c[0].content) && /^<p>Allí ?/.test(c[1].content) && c[1].content.endsWith("<p>Nadie bajó.</p>"), "los dos trozos");
    // Join them again: the text is one chapter, with a cut between the two parts
    await menu("Capítulo 1", "Unir");
    await son("Mi novela|Capítulo 1|Dos|Tres".replace("Capítulo 1|", `Capítulo 1|${(await titulos()).split("|").slice(2, -2).join("|")}${(await titulos()).split("|").length > 4 ? "|" : ""}`));
    const g = await datos((c) => c.length === 3, "tres capítulos");
    assert.match(g.book.children[0].content, /^<p>El faro ?<\/p><hr data-escena="[^"]+"><p>Allí /);
    assert.ok(!(await titulos()).includes(nuevo + "|Dos"));
    // Duplicate, insert before and move with the keyboard
    await menu("Dos", "Duplicar");
    await app.hasta(`${item("Dos (copia)")}`, "la copia");
    await menu("Tres", "Insertar antes");
    await datos((c) => c.length === 5 && c[2].title === "Dos (copia)" && c[2].content === "<p>Llegó el barco.</p>" && c[2].id !== "c2" && c[3].content === "" && c[4].id === "c3", "la copia y el nuevo, en su sitio");
    // Several pieces: Shift+arrow and Alt+arrow
    await foco("Dos");
    await app.tecla("ArrowDown", 8);
    await espera(100);
    assert.equal(await app.evaluar(`document.querySelectorAll(".tree .item.elegido").length`), 2);
    await app.tecla("ArrowUp", 1);
    await datos((c) => c[0].id === "c2" && c[1].title === "Dos (copia)" && c[2].id === "c1", "los dos, arriba");
    await app.tecla("z", CTRL);
    await datos((c) => c[0].id === "c1" && c[1].id === "c2", "deshecho");
    await app.tecla("z", CTRL | 8);
    await datos((c) => c[0].id === "c2", "rehecho");
    // Drag: the line, and the chapter after the last one
    const arrastrar = (de, a, y) => app.evaluar(`(() => { const [d, o] = [${item(de)}, ${item(a)}], dt = new DataTransfer(), r = o.getBoundingClientRect(), ev = (el, tipo) => el.dispatchEvent(new DragEvent(tipo, { bubbles: true, cancelable: true, dataTransfer: dt, clientX: r.x + 9, clientY: r.y + r.height * ${y} }));
      ev(d, "dragstart"); ev(o, "dragover"); return new Promise((ok) => setTimeout(() => { const c = o.className; ev(o, "drop"); ev(d, "dragend"); ok(c); }, 80)); })()`);
    await app.tecla("Escape");
    assert.match(await arrastrar("Dos", "Tres", 0.9), /soltar-despues/);
    await datos((c) => c[c.length - 1].id === "c2", "el último");
    // A scene goes to another chapter with its text
    await foco("Capítulo 1");
    await app.hasta(`document.querySelectorAll(".tree .item.escena").length === 2`, "las dos escenas");
    await app.evaluar(`document.querySelectorAll(".tree .item.escena")[1].id = "esc"`);
    await app.evaluar(`(() => { const d = document.querySelector("#esc"), o = ${item("Tres")}, dt = new DataTransfer(), r = o.getBoundingClientRect(), ev = (el, tipo) => el.dispatchEvent(new DragEvent(tipo, { bubbles: true, cancelable: true, dataTransfer: dt, clientX: r.x + 9, clientY: r.y + r.height / 2 })); ev(d, "dragstart"); ev(o, "dragover"); return new Promise((ok) => setTimeout(() => { ev(o, "drop"); ok(); }, 80)); })()`);
    await datos((c) => /^<p>El faro ?<\/p>$/.test(c.find((x) => x.id === "c1").content) && /^<p>Fin\.<\/p><hr data-escena="[^"]+"><p>Allí /.test(c.find((x) => x.id === "c3").content), "la escena en «Tres»");
    // Ctrl+Z in the text does not bring back the text that went away
    await dice("El faro");
    await app.evaluar(`${PM}.focus()`);
    await app.tecla("z", CTRL);
    await espera(200);
    assert.ok(!(await app.evaluar(`${PM}.innerText`)).includes("Nadie bajó"));
    assert.deepEqual(app.errores, []);
  },
  async "ESC-02: los datos de la escena siguen al cursor"() {
    const p = proyecto('<p>Uno.</p><hr data-escena="s2"><p>Dos.</p>');
    p.book.children[0].escenas = { c1: { titulo: "El alba" }, s2: { titulo: "La noche" } };
    await app.abrir(p);
    await conFoco();
    await app.evaluar(`document.querySelector(".meta-escena").open = true`);
    const nombre = `document.querySelector(".meta-escena input:not([type])").value`;
    const ir = (texto) => app.evaluar(`(() => { const n = [...${PM}.querySelectorAll("p")].find((x) => x.textContent.startsWith("${texto}")).firstChild, r = document.createRange(); r.setStart(n, 1); r.collapse(true); ${PM}.focus(); getSelection().removeAllRanges(); getSelection().addRange(r); })()`);
    await ir("Dos");
    await app.hasta(`${nombre} === "La noche"`, "los datos de la segunda");
    await ir("Uno");
    await app.hasta(`${nombre} === "El alba"`, "los datos de la primera");
    await app.evaluar(`document.querySelector("[aria-label=Contexto]").click()`);
    await ir("Dos");
    await app.hasta(`[...document.querySelectorAll(".meta-escena")].map((d) => d.querySelector("input:not([type])").value).join() === "La noche,La noche"`, "los datos en los dos sitios");
    assert.deepEqual(app.errores, []);
  },
  async "ESC-04: la escaleta en tarjetas y en tabla, con el teclado, los filtros y el orden"() {
    const p = proyecto("<p>Uno dos tres.</p>");
    p.book.children[0].summary = "Sale el sol";
    p.book.children.push({ id: "c2", kind: "chapter", title: "Dos", content: '<p>Cuatro.</p><hr data-escena="s2"><p>Cinco seis.</p>', children: [], escenas: { s2: { titulo: "La noche", pov: "ana" } } });
    p.cards = [{ id: "ana", type: "character", name: "Ana", notes: "", etiquetas: ["Familia"] }, { id: "faro", type: "place", name: "Faro", notes: "" }];
    p.ext = { historia: { tramas: [{ id: "t", nombre: "Amor", abierta: true, beats: [] }] } };
    await app.abrir(p);
    await conFoco();
    await app.pulsar("Planificar");
    await app.pulsar("Escaleta");
    const nombres = `[...document.querySelectorAll(".escaleta .note .linklike")].map((x) => x.textContent).join("|")`, dato = (x) => `document.activeElement?.dataset.celda?.endsWith(${JSON.stringify(x)})`;
    await app.hasta(`${nombres} === "Capítulo 1|Cuatro.|La noche"`, "las tres tarjetas");
    // The cards: Enter writes the summary, Escape puts the old one back
    await app.evaluar(`document.querySelector(".escaleta .note").focus()`);
    await app.tecla("Enter");
    await app.hasta(`document.activeElement.matches(".note textarea")`, "la sinopsis");
    await app.escribir(" tarde");
    await app.tecla("Escape");
    await app.hasta(`${dato("c1|resumen")} && document.activeElement.innerText.includes("Sale el sol") && !document.activeElement.innerText.includes("tarde")`, "la sinopsis de antes, con el foco en su tarjeta");
    await app.tecla("ArrowRight");
    await app.hasta(dato("c2|resumen"), "la tarjeta siguiente");
    await app.tecla("ArrowLeft", 1);
    await app.hasta(`${nombres} !== "Capítulo 1|Cuatro.|La noche"`, "otro orden");
    await app.tecla("z", CTRL);
    // The table: the arrows, a list and a number
    await app.pulsar("Tabla");
    await app.hasta(`document.querySelectorAll(".escaleta tr.fila").length === 3`, "las tres filas");
    await app.evaluar(`document.querySelector("[data-celda='c1|c1|titulo']").focus()`);
    for (const k of ["ArrowDown", "ArrowDown", "ArrowRight", "ArrowRight", "ArrowRight"]) await app.tecla(k);
    await app.hasta(dato("s2|lugar"), "la celda del lugar");
    await app.tecla("Enter");
    await app.hasta(`document.activeElement.matches("td select")`, "la lista de lugares");
    await poner("document.activeElement", "faro");
    await app.tecla("Enter");
    await app.hasta(`${dato("s2|lugar")} && document.activeElement.innerText === "Faro"`, "el lugar puesto");
    for (const k of ["ArrowRight", "ArrowRight", "ArrowRight", "Enter"]) await app.tecla(k);
    await app.hasta(`document.activeElement.matches("td input[type=number]")`, "la meta");
    await app.escribir("50");
    await app.tecla("Enter");
    await app.tecla("End");
    await app.tecla("Enter");
    await app.hasta(`document.activeElement.matches("td select")`, "la lista de tramas");
    await poner("document.activeElement", "t");
    await app.tecla("Escape");
    let g;
    for (let i = 0; i < 30; i++) { await espera(150); g = await app.leer("proj:p1"); if (g.ext.historia.tramas[0].beats.length) break; }
    assert.deepEqual([g.book.children.find((c) => c.id === "c2").escenas.s2, g.ext.historia.tramas[0].beats.map((b) => b.escenaId)], [{ titulo: "La noche", pov: "ana", lugar: "faro", meta: 50 }, ["s2"]]);
    // Filters and groups. With them there is no order to change
    const filas = (n) => app.hasta(`document.querySelectorAll(".escaleta tr.fila").length === ${n}`, `${n} filas`);
    await poner(`document.querySelector(".escaleta [aria-label='Todas las etiquetas']")`, "Familia");
    await filas(1);
    await app.evaluar(`document.querySelector("[data-celda$='s2|titulo']").focus()`);
    await app.tecla("ArrowUp", 1);
    await app.hasta(`document.querySelector(".statusbar").innerText.includes("quita los filtros")`, "por qué no se mueve");
    await app.pulsar("Quitar filtros");
    await poner(`document.querySelector(".escaleta .filtro")`, "sol");
    await filas(1);
    await poner(`document.querySelector(".escaleta .filtro")`, "");
    await poner(`document.querySelector(".escaleta label.fld select")`, "trama");
    await app.hasta(`[...document.querySelectorAll(".escaleta tr.grupo")].map((x) => x.innerText.split(/\\n|\\t/)[0].trim()).join("|").startsWith("Amor")`, "los grupos por trama");
    await app.evaluar(`document.querySelector("[data-celda$='s2|titulo']").focus()`);
    await app.tecla("Enter", CTRL);
    await app.hasta(`document.activeElement?.matches(".ProseMirror")`, "la escena abierta");
    await app.pulsar("Planificar");
    await app.pulsar("Escaleta");
    await app.pulsar("Añadir escena");
    await filas(4);
    await espera(900);
    g = await app.leer("proj:p1");
    assert.deepEqual([g.ext.escaleta.forma, g.ext.escaleta.grupo, g.book.children.length], ["tabla", "trama", 3]);
    assert.deepEqual(app.errores, []);
  },
  async "NAR-01 y NAR-02: el plan frente al texto, el personaje que desaparece y el viaje imposible"() {
    const cap = (i, texto, d) => ({ id: "c" + i, kind: "chapter", title: "Capítulo " + i, content: `<p>${texto}</p>`, children: [], ...(d ? { escenas: { ["c" + i]: d } } : {}) }), f = (dia, hora) => ({ año: 1900, mes: 3, dia, hora });
    const p = proyecto("");
    p.book.children = [cap(1, "Ana sale.", { presentes: ["leo"], lugar: "faro", fecha: f(1, "10:00") }), cap(2, "Ana habla.", { presentes: ["leo", "ana"], lugar: "mar", fecha: f(1, "12:00") }), cap(3, "Ana duerme."), ...[4, 5, 6].map((i) => cap(i, "Leo camina."))];
    p.cards = [["ana", "character", "Ana"], ["leo", "character", "Leo"], ["faro", "place", "Faro"], ["mar", "place", "Mar"]].map(([id, type, name]) => ({ id, type, name, notes: "" }));
    await app.abrir(p);
    await conFoco();
    await app.pulsar("Planificar");
    await app.pulsar("Escaleta");
    await app.pulsar("Plan y texto");
    await app.hasta(`["2 de 6 escenas con avisos", "el texto no los nombra: Leo", "no están en el plan: Ana"].every((x) => document.querySelector(".contraste").innerText.includes(x))`, "los avisos");
    await app.pulsar("Cronología");
    await app.evaluar(`[...document.querySelectorAll(".cronologia details")].find((d) => d.innerText.includes("Viajes")).open = true`);
    await app.pulsar("Añadir viaje");
    await app.hasta(`document.querySelector(".cronologia details input[step]")`, "el viaje");
    await poner(`document.querySelector(".cronologia details input[step]")`, "5");
    await app.pulsar("Historia");
    const hay = (x) => `document.querySelector(".historia").innerText.includes(${JSON.stringify(x)})`;
    await app.hasta(`${hay("el viaje de Faro a Mar dura 5 h")} && ${hay("Ana aparece en 3 escenas")}`, "los dos hallazgos");
    await app.pulsar("Salida intencionada");
    await app.hasta(`!${hay("Ana aparece en 3 escenas")}`, "la salida intencionada");
    await espera(900);
    const g = await app.leer("proj:p1");
    assert.deepEqual([g.ext.historia.hallazgos, g.ext.viajes.map((v) => [v.de, v.a, v.horas])], [{ "CON-010:ana": "ignorado" }, [["faro", "mar", 5]]]);
    assert.deepEqual(app.errores, []);
  },
  async "UNI-07: los datos de «Borrador de historia» pasan a Estructura, a la escaleta y a la bandeja de ideas"() {
    const p = proyecto("<p>Uno.</p>");
    p.ext = { borrador: { premisa: "Ana busca el faro", tema: "", final: "", ideas: [{ id: "i1", text: "Un cuchillo" }], beats: [{ id: "b1", name: "Detonante", text: "Llega la carta" }, { id: "b2", name: "Clímax", text: "Se ven" }], escenas: [{ id: "e1", title: "La carta", goal: "Leerla", conflict: "", outcome: "", beat: "b1" }, { id: "e2", title: "Ya", goal: "", conflict: "", outcome: "", done: true }] } };
    await app.abrir(p);
    await app.hasta(`document.querySelector("dialog[open]")?.innerText.includes("Sus escenas pendientes (1)")`, "el aviso");
    await app.pulsar("Aceptar");
    await app.pulsar("Planificar");
    await app.pulsar("Estructura");
    await app.hasta(`document.querySelector(".esqueleto textarea").value === "Ana busca el faro" && document.querySelectorAll(".esqueleto li").length === 2`, "la premisa y los beats");
    assert.equal(await app.evaluar(`document.querySelector(".esqueleto li select").selectedOptions[0].textContent`), "La carta");
    await app.pulsar("Pasar a escena");
    await app.hasta(`[...document.querySelectorAll(".tree .item .label")].map((x) => x.textContent).join("|") === "Mi novela|Capítulo 1|La carta|Clímax"`, "la escena nueva");
    await poner(`document.querySelector(".esqueleto .nuevo input")`, "Una tormenta");
    await espera(50);
    await app.evaluar(`document.querySelector(".esqueleto .nuevo").requestSubmit()`);
    await app.hasta(`document.querySelector(".esqueleto").innerText.includes("Ver las ideas (2)")`, "las dos ideas");
    await espera(900);
    const g = await app.leer("proj:p1"), [, carta, climax] = g.book.children;
    assert.deepEqual([carta.escenas[carta.id], climax.summary, g.ext.estructura.beats.map((b) => b.escenaId), g.ext.legado.borrador.escenas.length, "borrador" in g.ext, "migracion" in g.ext], [{ objetivo: "Leerla" }, "Se ven", [carta.id, climax.id], 2, false, false]);
    await app.recargar();
    await app.hasta(PM, "el editor");
    await espera(300);
    assert.equal(await app.evaluar(`!!document.querySelector("dialog[open]")`), false);
    assert.deepEqual(app.errores, []);
  },
  async "INV-05: citar una fuente y cambiar de estilo cambia la cita y la bibliografía"() {
    const p = conFuentes("<p>El faro cambió de dueño</p>");
    await app.abrir(p);
    await conFoco();
    await app.tecla("f", CTRL | 1);
    await app.hasta(`document.querySelector("dialog.modal .citar select")`, "la ventana");
    await poner(`document.querySelector(".citar input[type=search]")`, "suarez");
    await app.hasta(`document.querySelector(".citar select").options.length === 1`, "el filtro");
    await poner(`document.querySelectorAll(".citar input")[1]`, "51");
    await app.hasta(`document.querySelector(".citar").innerText.includes("(Suárez, 2020, p. 51)")`, "lo que dirá el texto");
    await app.pulsar("Citar");
    await app.hasta(`${cita(0)} === "(Suárez, 2020, p. 51)" && !document.querySelector("dialog[open]")`, "la cita en el texto");
    await conFoco();
    await app.escribir("x"); // the text goes on after it
    await app.hasta(`${PM}.innerText.includes("p. 51)x")`, "la letra");
    await app.pulsar("Planificar");
    await app.pulsar("Fuentes");
    await app.hasta(`document.querySelector(".fuentes")?.innerText.includes("Citas: 1")`, "el uso");
    await elegirEn(`document.querySelector(".fuentes .ajustes select")`, "ieee");
    await app.pulsar("Escribir");
    await app.hasta(`${cita(0)} === "[1, p. 51]"`, "la cita en el estilo nuevo");
    const md = async (nombre) => { await app.elegir(nombre); await menu("Markdown (.md)"); await app.hasta(`document.querySelector("dialog[open]")?.innerText.includes("Hay fuentes que el texto no cita (1)")`, "el control previo"); await app.pulsar("Aceptar"); await app.hasta(`document.querySelector(".statusbar").innerText.includes("${nombre}")`, "el archivo"); return app.leerArchivo(nombre); };
    let texto = await md("a.md");
    assert.ok(texto.includes("dueño [1, p. 51] x") && texto.includes("## Referencias") && texto.includes("[1] M. Suárez, "), texto);
    // A change in the source goes to the citation and to the list
    await app.pulsar("Planificar");
    await elegirEn(`document.querySelector(".fuentes .ajustes select")`, "apa");
    await app.pulsar("Tres inviernos sin luzSuárez 2020 · Artículo de revistaCitas: 1");
    await poner(`document.querySelector(".ficha .autores input")`, "Soto");
    await app.hasta(`document.querySelector(".ficha .referencia").innerText.startsWith("Soto, M. (2020)")`, "la referencia");
    await app.pulsar("Escribir");
    await app.hasta(`${cita(0)} === "(Soto, 2020, p. 51)"`, "la cita nueva");
    texto = await md("b.md");
    assert.ok(texto.includes("(Soto, 2020, p. 51)") && texto.includes("Soto, M. (2020). Tres inviernos sin luz. *Revista"), texto);
    // The layout has the same text and its list
    await app.pulsar("Publicar");
    await app.pulsar("Maquetar");
    await app.hasta(`document.querySelector(".mq-vista")?.innerText.includes("Referencias") || document.querySelector(".mq-vista svg")`, "la maqueta", 15_000);
    await app.pulsar("Escribir");
    // A click on the citation changes it or removes it. Ctrl+Z puts it back.
    await app.hasta(cita(0), "la cita");
    await pinchar(`${PM}.querySelector("cite")`);
    await app.hasta(`document.querySelector(".citar h2")?.innerText === "Cambiar la cita" && document.querySelectorAll(".citar input")[1].value === "51"`, "la ventana con su cita");
    await app.pulsar("Quitar la cita");
    await app.hasta(`!${PM}.querySelector("cite")`, "el texto sin la cita");
    await app.tecla("z", CTRL);
    await app.hasta(cita(0), "la cita de vuelta");
    assert.deepEqual(app.errores, []);
  },
  async "INV-02 y INV-04: importar, buscar un DOI, exportar y pasar una nota al texto"() {
    await app.abrir(conFuentes("<p>El cronista escribió:</p>"));
    await app.hasta(PM, "el editor");
    await app.pulsar("Planificar");
    await app.pulsar("Fuentes");
    await app.hasta(`document.querySelectorAll(".fuentes li").length === 2`, "las dos fuentes");
    const bib = "@article{a, author={Su{\\'a}rez, Marta}, title={Tres inviernos}, year=2020, doi={10.1000/FAROS.2020}}\n@book{b, author={Ruiz, Ana and {Museo del Mar}}, title={El {Faro}}, year={1999}, publisher={Muelle}}";
    await subir("obras.bib", bib, "application/x-bibtex", "Importar…");
    await app.hasta(`document.querySelectorAll(".fuentes li").length === 3 && document.querySelector(".statusbar").innerText.includes("Fuentes añadidas: 1. Ya estaban: 1.")`, "solo la que faltaba");
    // The request has the DOI and nothing else
    await app.evaluar(`window.pedidos = []; window.fetch = async (url, o) => { window.pedidos.push([url, o.method ?? "GET", o.body ?? null, o.credentials]); return new Response(JSON.stringify({ message: { type: "journal-article", title: ["Una luz"], author: [{ family: "Vega", given: "Leo" }], issued: { "date-parts": [[2021]] }, DOI: "10.1000/luz.1" } }), { status: 200 }); }`);
    await app.pulsar("Buscar DOI…");
    await poner(`document.querySelector("dialog[open] input")`, "https://doi.org/10.1000/luz.1");
    await app.pulsar("Aceptar");
    await app.hasta(`document.querySelector(".ficha .referencia")?.innerText.startsWith("Vega, L. (2021)")`, "la fuente de Crossref");
    assert.deepEqual(await app.evaluar(`window.pedidos`), [["https://api.crossref.org/works/10.1000%2Fluz.1", "GET", null, "omit"]]);
    await app.elegir("fuentes.json");
    await app.evaluar(`[...document.querySelectorAll(".fuentes .menu summary")].find((x) => x.innerText.includes("Exportar (4)")).click()`);
    await app.pulsar("CSL-JSON (.json)");
    await app.hasta(`document.querySelector(".statusbar").innerText.includes("fuentes.json")`, "el archivo");
    assert.deepEqual(JSON.parse(await app.leerArchivo("fuentes.json")).map((x) => x.title).sort(), ["El Faro", "Mapa de señales", "Tres inviernos sin luz", "Una luz"]);
    // A note, from the page and from the context panel
    await app.pulsar("Notas (0)");
    await app.pulsar("Nueva nota");
    await poner(`document.querySelector(".ficha textarea")`, "Tres inviernos sin una sola luz");
    await elegirEn(`document.querySelectorAll(".ficha select")[1]`, "s2");
    await poner(`document.querySelector(".ficha input[placeholder^='23']")`, "51");
    await app.pulsar("Insertar en «Capítulo 1»");
    await app.hasta(`${PM}?.innerText.includes("escribió: «Tres inviernos sin una sola luz» (Suárez, 2020, p. 51)")`, "la nota en el texto");
    await app.evaluar(`document.querySelector("[aria-label=Contexto]").click()`);
    await app.hasta(`document.querySelector(".contexto")?.innerText.includes("Notas de investigación")`, "la nota del capítulo");
    await espera(900);
    const g = await app.leer("proj:p1");
    assert.deepEqual([g.ext.notasInv.map((n) => [n.tipo, n.fuenteId, n.pagina, n.capitulos]), g.book.children[0].content], [[["cita", "s2", "51", ["c1"]]], '<p>El cronista escribió: «Tres inviernos sin una sola luz» <cite data-f="s2" data-p="51"></cite></p>']);
    assert.deepEqual(app.errores, []);
  },
  async "INV-03: el PDF de una fuente se abre en su página, va en la copia completa y se busca si falta"() {
    const p = conFuentes("<p>Uno.</p>");
    p.ext.notasInv = [{ id: "n1", tipo: "cita", fuenteId: "s2", pagina: "51–52", texto: "Sin luz", capitulos: [] }];
    await app.abrir(p);
    await app.hasta(PM, "el editor");
    const abrirFuente = async () => { await app.pulsar("Planificar"); await app.pulsar("Fuentes"); await app.pulsar("Fuentes (2)"); await app.evaluar(`(() => { const b = [...document.querySelectorAll(".fila-abre")].find((x) => x.innerText.includes("Tres inviernos")); if (b.ariaExpanded !== "true") b.click(); })()`); };
    await abrirFuente();
    await subir("falso.pdf", "hola", "application/pdf", "Adjuntar un PDF…");
    await app.hasta(`document.body.innerText.includes("«falso.pdf» no es un PDF")`, "el aviso");
    await subir("tres.pdf", "%PDF-1.4 uno", "application/pdf", "Adjuntar un PDF…");
    await app.hasta(`document.querySelector(".ficha").innerText.includes("Abrir «tres.pdf»")`, "el PDF");
    const abre = async () => { await app.evaluar(`window.abiertas = []; if (!window.blobs) { window.blobs = {}; const crear = URL.createObjectURL; URL.createObjectURL = (b) => { const u = crear.call(URL, b); window.blobs[u] = b; return u; }; } window.open = (u) => { window.blobs[u.split("#")[0]].text().then((x) => window.abiertas.push([x, u.split("#")[1] ?? ""])); return window; }`); };
    await abre();
    await app.pulsar("Notas (1)");
    await app.evaluar(`document.querySelector(".fila-abre").click()`);
    await app.pulsar("Abrir el PDF en la página 51–52");
    await app.hasta(`window.abiertas.length`, "el visor");
    assert.deepEqual(await app.evaluar(`window.abiertas`), [["%PDF-1.4 uno", "page=51"]]);
    await espera(900);
    const g = await app.leer("proj:p1"), clave = "pdf:p1:" + g.ext.fuentes.find((f) => f.id === "s2").adjunto.split("/")[0];
    assert.ok(!JSON.stringify(g).includes("%PDF") && (await app.claves()).includes(clave), "the project has only its name");
    // The complete copy takes it to another computer
    await app.elegir("copia.zip");
    await menu("Exportar copia completa");
    await app.hasta(`document.querySelector(".statusbar").innerText.includes("copia.zip")`, "la copia");
    await app.fuera();
    await app.evaluar(borrarTodo);
    await app.guardar("settings", { lang: "es", tour: true, sencillo: false, checkUpdates: false });
    await app.evaluar(`sessionStorage.clear()`);
    await app.inicio();
    await inicio();
    await app.pulsar("Abrir");
    await app.pulsar("Examinar…");
    await dice("Uno.");
    assert.ok((await app.claves()).includes(clave), (await app.claves()).join());
    // Without the PDF, the app asks for it
    await app.evaluar(quitarClave(clave));
    await abrirFuente();
    await abre();
    await app.pulsar("Abrir «tres.pdf»");
    await app.hasta(`document.querySelector("dialog[open]")?.innerText.includes("No encuentro «tres.pdf»")`, "la pregunta");
    await subir("tres.pdf", "%PDF-1.4 dos", "application/pdf", "Aceptar");
    await app.hasta(`window.abiertas.length`, "el visor");
    assert.deepEqual(await app.evaluar(`window.abiertas`), [["%PDF-1.4 dos", ""]]);
    assert.deepEqual(app.errores, []);
  },
  async "INV-06: el control de citas lleva a cada sitio, y el control previo lo avisa"() {
    const p = conFuentes('<p>Nadie lo pagó <cite data-f="x9"></cite>.</p><p>Un cronista: «la costa entera se apagó durante tres inviernos sin una luz».</p><blockquote><p>Un bloque <cite data-f="s2"></cite></p></blockquote>');
    await app.abrir(p);
    await app.hasta(`${PM}?.querySelector("cite.falta")?.innerText === "[?]"`, "la cita sin fuente");
    await app.pulsar("Planificar");
    await app.pulsar("Fuentes");
    await app.pulsar("Control");
    await app.hasta(`["Citas a una fuente borrada", "Citas textuales sin fuente", "Citas textuales sin página", "Fuentes sin citar"].every((x) => document.querySelector(".fuentes").innerText.includes(x))`, "las cuatro listas");
    await app.evaluar(`[...document.querySelectorAll(".fila-abre")].find((x) => x.innerText.includes("la costa entera")).click()`);
    await app.hasta(`getSelection().toString().includes("la costa entera se apagó")`, "el sitio en el texto");
    await menu("EPUB");
    await app.hasta(`["fuentes que ya no existen", "sin fuente", "sin página"].every((x) => document.querySelector("dialog[open]")?.innerText.includes(x))`, "el control previo");
    assert.ok(await app.evaluar(`document.querySelector("dialog[open]").innerText.includes("Corrígelos antes de exportar")`), "an error stops an EPUB");
    await app.pulsar("Aceptar");
    assert.deepEqual(app.errores, []);
  },
  async "FMT-02: the margin counts the syllables, a click breaks a synalepha, and the file keeps it"() {
    const p = proyecto("<p>sombra que me llevare el blanco día,<br>se muestra la color en vuestro gesto,</p>", "Versos");
    p.book.meta = { formato: "poetry" };
    await app.abrir(p);
    const margen = (...x) => `(JSON.stringify([...(${PM}?.querySelectorAll("[data-metro]") ?? [])].map((e) => e.dataset.metro)) === ${JSON.stringify(JSON.stringify(x))})`;
    await app.hasta(margen("11", "11"), "las sílabas en el margen");
    await conFoco();
    await pinchar(`${PM}.querySelector(".sinalefa")`);
    await app.hasta(`${margen("12", "11")} && ${PM}.querySelectorAll(".sinalefa.rota").length === 1`, "la sinalefa rota");
    await app.escribirArchivo("libro.shks", "");
    await app.elegir("libro.shks");
    await app.tecla("s", CTRL);
    await app.hasta(`document.querySelector(".statusbar").innerText.includes("libro.shks · Guardado")`, "el archivo guardado");
    assert.match(await capitulo("libro.shks"), /llevare<span data-hiato="1"> <\/span>el blanco/);
    await app.tecla("z", CTRL);
    await app.hasta(margen("11", "11"), "Ctrl+Z la une");
    await app.evaluar(`{ const s = getSelection(); s.selectAllChildren(${PM}.querySelector("p")); s.collapseToEnd(); }`);
    await app.escribir(" y se levanta");
    await app.hasta(`!${margen("11", "11")}`, "la medida nueva al escribir");
    await app.evaluar(`[...document.querySelectorAll(".format summary")].find((x) => x.textContent.startsWith("Resaltar")).click()`);
    await app.evaluar(`[...document.querySelectorAll(".format details[open] label, .format details[open] button")].find((x) => x.textContent.includes("Métrica de los versos")).click()`);
    await app.hasta(`!${PM}.querySelector("[data-metro]") && !document.querySelector(".forma-poema")`, "sin la métrica");
    assert.deepEqual(app.errores, []);
  },
  async "FMT-03: the argument of an essay warns of what it does not have, and goes to the source and to the text"() {
    const p = conFuentes("<p>Sin luz, tres barcos se perdieron en 1901.</p>");
    p.book.meta = { formato: "essay" };
    await app.abrir(p);
    await conFoco();
    await app.evaluar(`{ const x = ${PM}.querySelector("p").firstChild, r = document.createRange(); r.setStart(x, 9); r.setEnd(x, 33); getSelection().removeAllRanges(); getSelection().addRange(r); }`);
    await espera(300);
    await app.pulsar("Planificar");
    await app.pulsar("Argumento");
    await app.pulsar("Añadir afirmación");
    await app.hasta(`document.querySelector(".panel").innerText.includes("Afirmaciones sin evidencia: 1.")`, "el aviso de la evidencia");
    await app.pulsar("Evidencia");
    await app.hasta(`document.querySelector(".panel").innerText.includes("Evidencias sin fuente: 1.") && !document.querySelector(".panel").innerText.includes("sin evidencia")`, "el aviso de la fuente");
    await elegirEn(`document.querySelector(".evidencia select")`, "s1");
    await app.hasta(`document.querySelector(".panel").innerText.includes("Cada afirmación tiene su evidencia")`, "todo en su sitio");
    await elegirEn(`document.querySelector('[aria-label="En el texto: Evidencia"]')`, "+");
    await app.hasta(`document.querySelector('[aria-label="En el texto: Evidencia"]').selectedOptions[0].textContent.includes("tres barcos se perdieron")`, "lo que se seleccionó");
    await app.pulsar("Ver la fuente");
    await app.hasta(`document.querySelector(".fuentes [aria-expanded=true]")?.innerText.includes("Mapa de señales")`, "la fuente");
    await app.pulsar("Argumento");
    await app.pulsar("Ir al texto");
    await app.hasta(`getSelection().toString() === "tres barcos se perdieron"`, "el sitio en el texto");
    assert.deepEqual(app.errores, []);
  },
  async "FMT-04: the dates of a diary come from its titles, and the letters go in threads"() {
    const p = proyecto("<p>Llueve.</p>", "Diario"), n = (id, title, escenas) => ({ id, kind: "chapter", title, content: "<p>Texto.</p>", children: [], ...(escenas ? { escenas: { [id]: escenas } } : {}) });
    p.book.meta = { formato: "diary" };
    p.book.children = [n("c1", "3 de mayo de 1920"), n("c2", "10 de mayo de 1920"), n("c3", "4 de mayo de 1920")];
    await app.abrir(p);
    await app.pulsar("Usar la del título: 3 de mayo de 1920");
    await app.hasta(`document.querySelector(".cabeza-forma .año").value === "1920"`, "la fecha de la entrada");
    await app.pulsar("Planificar");
    await app.pulsar("Cronología");
    await app.hasta(`document.querySelector(".panel").innerText.includes("Entradas con la fecha solo en el título: 2.")`, "las que faltan");
    await app.pulsar("Poner esas fechas");
    await app.hasta(`document.querySelectorAll(".timeline .warnchip").length === 1 && document.querySelector(".tl-hueco").innerText === "Días sin entrada después: 5"`, "el orden y los días sin entrada");
    await app.recargar(); // the draft has the dates
    await app.hasta(`document.querySelector(".cabeza-forma .año")?.value === "1920"`, "la fecha después de recargar");
    const q = proyecto("<p>Querido Leo:</p>", "Cartas", "p2");
    q.book.meta = { formato: "letters" };
    q.book.children = [n("c1", "Carta 1", { fecha: { año: 1810, mes: 5, dia: 3 } }), n("c2", "Carta 2", { fecha: { año: 1810, mes: 5, dia: 1 } })];
    q.cards = [{ id: "ana", type: "character", name: "Ana", notes: "" }];
    q.last = "c2";
    await app.abrir(q);
    const campo = (x) => `[...document.querySelectorAll(".cabeza-forma label")].find((l) => l.textContent.startsWith(${JSON.stringify(x)})).querySelector("select")`;
    await app.hasta(`document.querySelector(".cabeza-forma label")`, "la cabecera de la carta");
    await elegirEn(campo("Para"), "ana");
    await elegirEn(campo("De"), "+");
    await app.hasta(`document.querySelector("dialog[open] input")`, "el nombre del personaje");
    await app.escribir("Leo");
    await app.pulsar("Aceptar");
    await app.hasta(`${campo("De")}.selectedOptions[0].textContent === "Leo"`, "la ficha nueva");
    await elegirEn(campo("Responde a"), "c1");
    await app.hasta(`document.querySelector(".cabeza-forma .warn")?.innerText.includes("Es anterior a la carta que responde: «Carta 1»")`, "el aviso de la fecha");
    await app.pulsar("Planificar");
    await app.pulsar("Correspondencia");
    await app.hasta(`["Leo y Ana", "De Leo a Ana", "responde a «Carta 1»", "Sin remitente o sin destinatario"].every((x) => document.querySelector(".correspondencia")?.innerText.includes(x))`, "el hilo de la pareja");
    assert.deepEqual(app.errores, []);
  },
  async "FMT-05: each type of script has its own view, and the cast goes to the work"() {
    const p = (sp, t) => `<p data-sp="${sp}">${t}</p>`, guion = (formato, content, id) => { const x = proyecto("", "Obra", id); x.book = { id: "b", kind: "script", title: "Obra", meta: { formato }, children: [{ id: "c1", kind: "scene", title: "Escena 1", content, children: [] }] }; return x; };
    const ver = async (x, textos, que) => { await app.abrir(x); await app.hasta(PM, "el editor"); await app.pulsar("Escribir"); await app.pulsar("Guion"); await app.hasta(`${JSON.stringify(textos)}.every((x) => document.querySelector(".panel")?.innerText.includes(x))`, que); };
    await ver(guion("film", p("heading", "INT. FARO - NOCHE") + p("character", "ANA") + p("dialogue", "No mires.")), ["Escenas por lugar", "FARO · 1", "1. INT · NOCHE"], "los lugares del cine");
    await ver(guion("comic", p("heading", "Viñeta 1") + p("dialogue", Array(36).fill("no").join(" ")), "p2"), ["Viñetas y palabras", "Viñeta 1: 36"], "el aviso de la viñeta");
    await ver(guion("audio", p("music", "Piano (20 s)") + p("character", "ANA") + p("dialogue", Array(75).fill("no").join(" ")), "p3"), ["Voces", "Sonidos, música y duración", "0:20", "0:50"], "la duración del audio");
    await ver(guion("theatre", p("character", "ANA") + p("dialogue", "Hola, Leo."), "p4"), ["Reparto", "Parlamentos"], "el reparto del teatro");
    await app.evaluar(`document.querySelector('[aria-label="Descripción: ANA"]').focus()`);
    await app.escribir("la farera");
    await app.escribirArchivo("obra.shks", "");
    await app.elegir("obra.shks");
    await app.tecla("s", CTRL);
    await app.hasta(`document.querySelector(".statusbar").innerText.includes("obra.shks · Guardado")`, "el archivo guardado");
    assert.deepEqual(JSON.parse(await app.leerArchivo("obra.shks")).book.meta.reparto, { ANA: "la farera" });
    assert.deepEqual(app.errores, []);
  },
  async "FMT-06: the short story has the limits of its contest and the weight of each part"() {
    const p = proyecto(`<p>${"pan ".repeat(30)}</p>`, "Cuento"), n = (id, title, x) => ({ id, kind: "chapter", title, content: `<p>${"pan ".repeat(x)}</p>`, children: [] });
    p.book.meta = { formato: "short" };
    p.book.children = [n("c1", "La llegada", 30), n("c2", "La tormenta", 50), n("c3", "La calma", 40)];
    await app.abrir(p);
    await app.pulsar("Planificar");
    await app.pulsar("Convocatoria");
    const panel = `document.querySelector(".convocatoria")`, campo = async (i, texto) => { await app.evaluar(`${panel}.querySelectorAll("input[type=number]")[${i}].focus()`); await app.escribir(texto); };
    await app.hasta(`${panel}?.innerText.includes("120 palabras")`, "las palabras del cuento");
    await campo(1, "100");
    await app.hasta(`${panel}.innerText.includes("Sobran 20 palabras.") && ${panel}.innerText.includes("120 de 100 palabras")`, "el aviso del máximo");
    assert.deepEqual(await app.evaluar(`[...${panel}.querySelectorAll("tbody tr")].map((x) => x.innerText.replace(/\\s+/g, " ").trim())`), ["Inicio 25 % 25 % 30 de unas 25", "Nudo 50 % 42 % 50 de unas 50", "Desenlace 25 % 33 % 40 de unas 25"]);
    await elegirEn(`document.querySelector('[aria-label="Parte de «La calma»"]')`, "1");
    await app.hasta(`${panel}.querySelectorAll("tbody tr")[1].innerText.includes("75 %")`, "otra parte para la sección");
    await app.pulsar("La calma");
    await app.hasta(`document.querySelector(".scene-head .title")?.value === "La calma"`, "la sección en el texto");
    assert.deepEqual(app.errores, []);
  },
  async "EDI-09: the bar of the simple mode has three data, and the session is in the menu «Vista»"() {
    const p = proyecto("<p>Uno dos tres.</p>"), hoy = new Date();
    p.goal = 1000; p.dailyGoal = 5;
    p.log = Object.fromEntries([1, 2, 3].map((n) => [new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - n).toLocaleDateString("sv"), { start: 0, end: 50 }]));
    await app.abrir(p);
    const barra = () => app.evaluar(`[...document.querySelector(".statusbar").children].map((x) => x.innerText.trim()).filter(Boolean)`);
    const sesion = `[...document.querySelectorAll(".topbar .menu button")].find((b) => b.textContent.includes("Iniciar sesión"))`;
    for (const sencillo of [true, false]) {
      await app.guardar("settings", { lang: "es", tour: true, checkUpdates: false, sencillo });
      await app.recargar();
      await conFoco();
      const l = await barra();
      if (sencillo) assert.deepEqual(l, ["En este equipo, sin archivo", "Guardar en un archivo…", "3 palabras aquí", "Hoy +0 / 5"]);
      else assert.ok(l.some((x) => x.includes("% de la meta")) && l.some((x) => /3 días/.test(x)), l.join(" | "));
      assert.equal(await app.evaluar(`${sesion}.closest("details").querySelector("summary").textContent.trim()`), "Vista");
    }
    await app.evaluar(`${sesion}.click()`);
    await app.hasta(`document.querySelector("dialog")?.innerText.includes("sesión")`, "la ventana de la sesión");
    assert.deepEqual(app.errores, []);
  },
  async "INT-04: a question that deletes names the thing, says how to get it back, and its first button is «Cancelar»"() {
    await app.abrir(proyecto("<p>Uno.</p>"));
    await conFoco();
    await app.evaluar(`[...document.querySelectorAll(".tree .item")].find((x) => x.innerText.includes("Capítulo 1")).focus()`);
    await app.tecla("Delete");
    await app.hasta(`document.querySelector("dialog")`, "la pregunta");
    const d = await app.evaluar(`(() => { const d = document.querySelector("dialog"); return [d.innerText, document.activeElement.textContent, d.querySelector("button.danger")?.textContent]; })()`);
    assert.ok(d[0].includes("«Capítulo 1»") && d[0].includes("Desde ahí puedes devolverlo"), d[0]);
    assert.deepEqual(d.slice(1), ["Cancelar", "Mover a la papelera"]);
    await app.tecla("Escape");
    await app.hasta(`!document.querySelector("dialog")`, "la pregunta cerrada");
    assert.equal(await app.evaluar(`document.querySelectorAll(".tree .item").length`), 2);
    // An analysis that fails says so, and «Reintentar» does it again.
    const falla = () => app.evaluar(`{ const f = Worker.prototype.postMessage; Worker.prototype.postMessage = function () { Worker.prototype.postMessage = f; this.onerror({ message: "sin memoria" }); }; }`);
    await falla();
    await app.pulsar("Editar");
    await app.hasta(`document.querySelector(".failure[role=alert]")?.innerText.includes("No se pudieron calcular las estadísticas")`, "el fallo de las estadísticas");
    await app.pulsar("Reintentar");
    await app.hasta(`document.querySelector(".stats .stat b")?.innerText === "1" && !document.querySelector(".failure")`, "las estadísticas");
    await falla();
    await app.pulsar("Revisión editorial");
    await app.hasta(`document.querySelector(".failure[role=alert]")?.innerText.includes("sin memoria")`, "el fallo del análisis");
    await app.pulsar("Reintentar");
    await app.hasta(`!document.querySelector(".failure") && !document.querySelector(".work") && document.querySelector(".editorial")`, "el análisis hecho");
  },
  async "INT-03: the focus goes back after a menu, a window and a side panel"() {
    const foco = (e) => app.evaluar(`((e) => ${e})(document.activeElement)`);
    await app.abrir(proyecto("<p>Uno.</p>"));
    await conFoco();
    await app.evaluar(`document.querySelector(".projmenu > summary").focus()`);
    await app.tecla("ArrowDown");
    assert.ok((await foco(`e.textContent`)).startsWith("Datos del libro"));
    await app.evaluar(`[...document.querySelectorAll(".projmenu button")].find((b) => b.textContent.includes("Añadir estructura")).focus()`);
    await app.evaluar(`document.activeElement.click()`);
    await app.hasta(`document.querySelector("dialog")?.contains(document.activeElement)`, "la ventana con el foco");
    await app.tecla("Escape");
    await app.hasta(`!document.querySelector("dialog")`, "la ventana cerrada");
    assert.ok(await foco(`e.matches(".projmenu > summary")`), "the menu has the focus after its window");
    await app.evaluar(`${PM}.focus()`);
    await app.tecla("f", CTRL);
    await app.hasta(`document.activeElement.closest(".findpane")`, "el foco en la búsqueda");
    await app.tecla("Escape");
    await app.hasta(`!document.querySelector(".findpane")`, "la búsqueda cerrada");
    assert.ok(await foco(`e.matches(".ProseMirror")`), "the text has the focus after the search");
    const contexto = `document.querySelector('.topbar button[aria-label="Contexto"], .topbar button[title^="Contexto"]')`;
    await app.evaluar(`{ const b = ${contexto}; b.focus(); b.click(); }`);
    await app.hasta(`document.querySelector(".contexto")`, "el contexto");
    await app.evaluar(`document.querySelector(".contexto button").focus()`);
    await app.tecla("Escape");
    await app.hasta(`!document.querySelector(".contexto")`, "el contexto cerrado");
    assert.equal(await app.evaluar(`document.activeElement === ${contexto}`), true);
  },
  async "INT-03: a screen reader gets the name of each mark, and the menu of a mark works with the keyboard"() {
    const p = proyecto('<p>Una palabbra <span data-c="k1">con nota</span>, <ins data-r="r1">nueva</ins>, <del data-r="r2">vieja</del> y <span data-rf="r3"><em>otra</em></span>.</p>');
    p.ext = {
      comentarios: [{ id: "k1", cap: "c1", cita: "con nota", texto: "¿Seguro?", autor: "Bea", fecha: "2026-12-19T10:00:00Z", tipo: "comentario", hecho: false }],
      revisiones: [["r1", "ins"], ["r2", "del"], ["r3", "formato"]].map(([id, tipo]) => ({ id, tipo, autor: "Ana", fecha: "2026-12-20T10:00:00Z", ...(tipo === "formato" ? { antes: [] } : {}) })),
    };
    await app.abrir(p);
    await conFoco();
    await app.evaluar(`[...document.querySelectorAll(".format .menu label")].find((x) => x.textContent.includes("Comentarios")).querySelector("input").click()`);
    await app.hasta(`document.querySelector(".ProseMirror .ortografia") && document.querySelector(".ProseMirror .comentario")`, "la falta y el comentario", 20_000);
    const { nodes } = await app.cdp("Accessibility.getFullAXTree"), v = (x) => x?.value ?? "";
    const marcas = nodes.filter((n) => ["mark", "insertion", "deletion"].includes(v(n.role))).map((n) => [v(n.role), v(n.name), v(n.description)].join("|"));
    assert.ok(marcas.some((x) => x.startsWith("mark|") && x.includes("¿Seguro?")), "the comment: " + marcas.join(" · "));
    assert.ok(marcas.some((x) => x.startsWith("mark|") && x.includes("Formato")), "the change of format: " + marcas.join(" · "));
    assert.ok(marcas.some((x) => x.startsWith("insertion|")) && marcas.some((x) => x.startsWith("deletion|")), marcas.join(" · "));
    assert.equal(await app.evaluar(`document.querySelector(".ProseMirror .ortografia").getAttribute("aria-invalid")`), "spelling");
    assert.ok(!(await app.evaluar(`${PM}.editor.getHTML()`)).includes("role="), "the file does not have the names");
    const enMenu = async () => {
      await app.evaluar(`{ const s = getSelection(); s.collapse(document.querySelector(".ProseMirror .ortografia").firstChild, 3); }`);
      await espera(100);
      await app.tecla("F10", 8);
      await app.hasta(`document.activeElement.closest(".sug-menu")`, "el foco en el menú");
    };
    await enMenu();
    const primero = await app.evaluar(`document.activeElement.textContent`);
    await app.tecla("ArrowDown");
    assert.notEqual(await app.evaluar(`document.activeElement.textContent`), primero);
    await app.tecla("Escape");
    assert.equal(await app.evaluar(`!document.querySelector(".sug-menu") && document.activeElement.matches(".ProseMirror")`), true);
    await enMenu();
    await app.evaluar(`document.activeElement.click()`);
    await app.hasta(`${PM}.innerText.includes(${JSON.stringify("Una " + primero)}) && document.activeElement.matches(".ProseMirror")`, "la palabra corregida y el foco en el texto");
    // The bar of the review says what the change is.
    await app.tecla("F7");
    await app.hasta(`document.querySelector(".revbar .quien")?.textContent.includes("Añade «nueva»")`, "la barra dice el cambio");
    assert.deepEqual(app.errores, []);
  },
  async "INT-03: the maps and the plots work with the arrows"() {
    const foco = `document.activeElement.getAttribute("aria-label")`, p = proyecto("<p>Uno.</p>");
    p.cards = [{ id: "f1", type: "character", name: "Irene", notes: "", links: [{ to: "f2", label: "cuida" }], x: 0, y: 0 }, { id: "f2", type: "place", name: "Faro", notes: "", links: [], x: 300, y: 0 }];
    p.book.children.push({ id: "c2", kind: "chapter", title: "Capítulo 2", content: "<p>Dos.</p>", children: [] });
    p.ext = { historia: { tramas: [{ id: "t1", nombre: "La carta", abierta: true, beats: [{ id: "b1", texto: "Llega", escenaId: "c1" }] }] } };
    await app.abrir(p);
    await app.pulsar("Planificar");
    await app.pulsar("Conexiones");
    await app.hasta(`document.querySelector(".map [role=button]")`, "el mapa");
    await app.evaluar(`document.querySelector(".map [role=button][tabindex='0']").focus()`);
    assert.equal(await app.evaluar(foco), "Irene; cuida Faro");
    const sitio = () => app.evaluar(`document.activeElement.getBoundingClientRect().y`), antes = await sitio();
    await app.tecla("ArrowDown", 8);
    await espera(100);
    assert.notEqual(await sitio(), antes);
    await app.tecla("ArrowRight");
    assert.equal(await app.evaluar(foco), "Faro");
    await app.tecla("Enter");
    await app.hasta(`document.body.innerText.includes("menciona «Faro»")`, "la ficha del faro");
    await app.pulsar("Historia");
    await app.hasta(`document.querySelector(".linea-tramas .punto-trama")`, "las tramas");
    await app.evaluar(`document.querySelector(".punto-trama[tabindex='0']").focus()`);
    assert.equal(await app.evaluar(foco), "La carta · Capítulo 1: Llega");
    await app.tecla("ArrowRight");
    await app.tecla(" ");
    await app.hasta(`document.querySelectorAll('.punto-trama[aria-pressed="true"]').length === 2`, "la trama en el capítulo 2");
    assert.deepEqual(app.errores, []);
  },
  async "INT-02: with a finger, 375 px and the largest interface, the page fits, the buttons are large and the tree closes with Escape"() {
    try {
      await app.cdp("Emulation.setDeviceMetricsOverride", { width: 375, height: 800, deviceScaleFactor: 1, mobile: false });
      await app.cdp("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
      await app.abrir(proyecto("<p>Uno.</p>"));
      for (const escala of [0.8, 1.5]) {
        await app.guardar("settings", { lang: "es", tour: true, checkUpdates: false, sencillo: false, escala });
        await app.recargar();
        await conFoco();
        const cabe = (donde) => app.evaluar(`[document.documentElement.scrollWidth, document.documentElement.scrollHeight, ...[...document.querySelectorAll("button, summary")].filter((b) => b.checkVisibility({ visibilityProperty: true, contentVisibilityAuto: true }) && !b.matches(".link, .linklike, .crumbs button") && Math.min(b.getBoundingClientRect().width, b.getBoundingClientRect().height) < 43.5).map((b) => b.outerHTML.slice(0, 90))]`).then((x) => assert.deepEqual(x, [375, 800], `${donde}, ${escala}`));
        await cabe("Manuscrito");
        for (const pagina of ["Guía", "Planificar", "Editar", "Publicar", "Escribir"]) { await app.evaluar(`[...document.querySelectorAll(".modos [role=tab]")].find((x) => x.textContent === "${pagina}").click()`); await espera(300); await cabe(pagina); }
        assert.equal(await app.evaluar(`(() => { const r = document.querySelector(".modos").getBoundingClientRect(), t = document.querySelector(".modos [aria-selected=true]").getBoundingClientRect(); return t.left >= r.left - 1 && t.right <= r.right + 1; })()`), true);
      }
      await conFoco();
      await app.evaluar(`{ const b = document.querySelector(".topbar > button"); b.focus(); b.click(); }`);
      await app.hasta(`document.querySelector(".app.cajon .sidebar")`, "el árbol sobre el texto");
      await app.evaluar(`document.querySelector(".sidebar .tree .item").focus()`);
      await app.tecla("Escape");
      await app.hasta(`!document.querySelector(".app.cajon") && document.activeElement.matches(".topbar > button")`, "el árbol cerrado y el foco en su botón");
    } finally {
      await app.cdp("Emulation.setTouchEmulationEnabled", { enabled: false });
      await app.cdp("Emulation.clearDeviceMetricsOverride");
    }
  },
  async "PRI-01: each connection has a switch, and one that is off sends nothing"() {
    const p = conFuentes("<p>Il était une fois.</p>");
    p.lang = "ca";
    await app.abrir(p);
    await app.guardar("settings", { lang: "es", tour: true, sencillo: false, checkUpdates: false, diccionarios: false });
    await app.cdp("Page.addScriptToEvaluateOnNewDocument", { source: `{ const f = window.fetch; window.pedidas = []; window.fetch = (u, o) => { window.pedidas.push(String(u?.url ?? u)); return f(u, o); }; }` });
    await app.recargar();
    await app.hasta(`document.body.innerText.includes("su descarga está apagada")`, "el aviso del diccionario");
    await app.evaluar(`document.querySelector("[aria-label^=Ajustes]").click()`);
    await app.pulsar("Privacidad");
    await app.hasta(`document.querySelector(".scontent").innerText.includes("Shakes no recoge datos")`, "la privacidad");
    assert.deepEqual(await app.evaluar(`[...document.querySelectorAll(".scontent [role=switch]")].map((x) => [x.getAttribute("aria-label"), x.getAttribute("aria-checked")].join(" "))`), ["Diccionarios false", "Buscar DOI true"]);
    await app.evaluar(`document.querySelector('.scontent [role=switch][aria-label="Buscar DOI"]').click()`);
    await app.pulsar("Planificar"); await app.pulsar("Fuentes"); await app.pulsar("Buscar DOI…");
    await app.hasta(`document.body.innerText.includes("La búsqueda por DOI está apagada")`, "el aviso del DOI");
    assert.deepEqual((await app.evaluar("window.pedidas")).filter((u) => /^https:/.test(u)), [], "no request goes out");
  },
  async "PRI-01: delete all the data saves a copy first, and leaves nothing in the browser"() {
    await conArchivo("<p>El primero.</p>");
    await app.guardar("proj:p2", { ...proyecto("<p>El segundo.</p>", "Otro libro", "p2") });
    await app.guardar("bak:p1", { at: "2026-01-01", texto: '{"book":{"title":"El original"}}' });
    await app.recargar();
    await app.hasta(PM, "el editor");
    await espera(1000); // the first save after the start marks it again
    for (let i = 0; i < 40 && (await app.leer("locales")).find((l) => l.projectId === "p1").pendiente; i++) await espera(100); // its file is written
    await app.evaluar(`document.querySelector("[aria-label^=Ajustes]").click()`);
    await app.pulsar("Privacidad"); await app.pulsar("Borrar los datos");
    await app.hasta(`document.querySelector(".dialog")?.innerText.includes("hay 2 proyectos") && document.querySelector(".dialog").innerText.includes("De ellos, 1 tienen")`, "el recuento");
    await app.elegir("todo.zip");
    await app.pulsar("Guardar una copia y seguir");
    await app.hasta(`document.querySelector(".dialog")?.innerText.includes("La copia está en «todo.zip»")`, "la copia");
    const bytes = await app.evaluar(`navigator.storage.getDirectory().then((d) => d.getFileHandle("todo.zip")).then((h) => h.getFile()).then((f) => f.arrayBuffer()).then((b) => [...new Uint8Array(b)])`);
    const z = unzipSync(Uint8Array.from(bytes));
    assert.deepEqual(Object.keys(z).sort(), ["El original original.shks", "Mi novela original.shks", "Mi novela.zip", "Otro libro original.shks", "Otro libro.zip"]);
    assert.match(strFromU8(unzipSync(z["Otro libro.zip"])["proyecto.shks"]), /El segundo\./);
    await app.evaluar(`[...document.querySelectorAll(".dialog button")].find((b) => b.textContent === "Cancelar").click()`);
    assert.ok((await app.claves()).includes("proj:p2"), "to cancel keeps all");
    await app.pulsar("Borrar los datos"); await app.pulsar("Seguir sin copia");
    await app.hasta(`document.querySelector(".dialog .danger")`, "la última pregunta");
    await app.evaluar(`document.querySelector(".dialog .danger").click()`);
    await app.hasta(`document.querySelector(".welcome")`, "la pantalla de inicio", 15000);
    await espera(1500); // the project that was open does not write again
    assert.deepEqual((await app.claves()).filter((k) => /^(proj|rev|handle|visto|bak|locales|settings|diccionario)/.test(k)), []);
    assert.deepEqual(await app.evaluar(`Object.keys(localStorage).filter((k) => k.startsWith("shakes"))`), []);
    assert.match(await capitulo("libro.shks"), /El primero/, "the file of the user stays");
  },
  async "PRI-01: with another window open, the data are not deleted"() {
    await app.abrir(proyecto("<p>Uno.</p>"));
    await app.hasta(PM, "el editor");
    await app.guardar("proj:p2", proyecto("<p>Dos.</p>", "Otro libro", "p2"));
    const otra = await app.pestana();
    try {
      await otra.hasta(suelto("Otro libro"), "el otro proyecto");
      await otra.evaluar(`${suelto("Otro libro")}.querySelector("button").click()`);
      await otra.hasta(PM, "la otra ventana");
      await app.evaluar(`document.querySelector("[aria-label^=Ajustes]").click()`);
      await app.pulsar("Privacidad"); await app.pulsar("Borrar los datos");
      await app.hasta(`document.querySelector(".scontent [role=alert]").innerText.includes("Hay otra ventana")`, "el aviso");
    } finally { await otra.cerrar(); }
  },
  async "PRI-02: a page with lists that are too deep says why it does not come in"() {
    await app.abrir(proyecto("<p>Uno.</p>"));
    await app.hasta(PM, "el editor");
    await subir("hondo.html", "<ul><li>a".repeat(21), "text/html", "Página web (.html)…");
    await app.hasta(`document.body.innerText.includes("más de 20 niveles")`, "el motivo");
    await dice("Uno.");
  },
  async "PRI-03: five languages have their dictionary in the app, and a dictionary that is not the expected one is discarded"() {
    // Each request to the internet goes to a list, and the answer is a dictionary that somebody changed.
    await app.cdp("Page.addScriptToEvaluateOnNewDocument", { source: `{ const f = window.fetch; window.fuera = []; window.fetch = (u, o) => { u = String(u?.url ?? u); if (!/^https:/.test(u)) return f(u, o); window.fuera.push(u); return Promise.resolve(new Response(u.endsWith("aff") ? "SET UTF-8\\n" : "1\\nxqzt\\n")); }; }` });
    for (const [lang, bien] of [["en", "house"], ["pt", "casa"], ["fr", "maison"], ["de", "Haus"]]) {
      await app.abrir({ ...proyecto(`<p>${bien} xqzt ${bien}</p>`), lang });
      await app.hasta(`[...document.querySelectorAll(".ProseMirror .ortografia")].map((x) => x.innerText).join() === "xqzt"`, `la falta en ${lang}`, 20_000);
      assert.deepEqual(await app.evaluar("window.fuera"), [], `${lang} does not need the internet`);
    }
    await app.abrir({ ...proyecto("<p>casa xqzt casa</p>"), lang: "ca" });
    await app.hasta(`document.body.innerText.includes("El diccionario de Catalán no es el que Shakes esperaba")`, "el aviso");
    assert.deepEqual(await app.evaluar("window.fuera"), ["aff", "dic"].map((x) => `https://cdn.jsdelivr.net/npm/dictionary-ca@3.0.0/index.${x}`), "the address has the exact version");
    assert.equal(await app.evaluar(`document.querySelectorAll(".ProseMirror .ortografia").length`), 0);
    assert.deepEqual((await app.claves()).filter((k) => k.startsWith("dic:")), [], "the file is not kept");
  },
  async "NUC-06: the web version opens without a connection, and a new version waits for the user"() {
    await app.abrir(proyecto("<p>Uno.</p>"));
    await app.hasta(PM, "el editor");
    await app.hasta(`navigator.serviceWorker.controller`, "la versión guardada", 15000);
    const cache = () => app.evaluar(`caches.keys().then((ks) => ks.filter((k) => k.startsWith("shakes-")).join())`), primera = await cache();
    assert.match(primera, /^shakes-\d+\.\d+\.\d+-[0-9a-f]{8}$/, "the cache has the version of the app");
    assert.equal(await app.evaluar(`!!document.querySelector(".updatebar")`), false, "the first visit says nothing");
    await app.evaluar(`caches.open("shakes-v1").then((c) => c.put("lexico-es.bin", new Response("x")))`); // what the 2.1 left
    await app.evaluar(`caches.open("otra-app")`);
    // Without a network
    app.cambios.set("*", null);
    await app.recargar();
    await dice("Uno.");
    app.cambios.delete("*");
    // A new version: its text comes from the server, and the page stays as it is
    app.cambios.set("/sw.js", (s) => s.replace(/shakes-[\w.-]+/, "shakes-9.9.9-0000abcd"));
    await app.evaluar(`window.sinRecargar = true, navigator.serviceWorker.getRegistration().then((r) => r.update()).then(() => 1)`);
    await app.hasta(`document.querySelector(".updatebar")?.innerText.includes("Hay una versión nueva de Shakes lista")`, "el aviso", 15000);
    await teclear("dos ");
    assert.equal(await app.evaluar("window.sinRecargar"), true, "it does not load again by itself");
    assert.ok((await cache()).includes(primera), "the version in use keeps its files");
    await app.pulsar("Recargar");
    await app.hasta(`!window.sinRecargar && ${PM}?.innerText.includes("dos ")`, "la versión nueva con lo escrito", 15000);
    assert.equal(await cache(), "shakes-9.9.9-0000abcd", "the caches of the earlier versions are gone");
    assert.ok(await app.evaluar(`caches.has("otra-app")`), "the cache of another app stays");
    assert.ok(await app.evaluar(`caches.open("shakes-9.9.9-0000abcd").then((c) => c.match("lexico-es.bin")).then((r) => r.blob()).then((b) => b.size > 1000)`), "what the user had comes again");
    app.cambios.clear();
  },
  async "EXP-04 and REV-04: record changes, export to Word, and import: the same changes and comments come back"() {
    const p = proyecto('<p>El faro <span data-c="k1">seguía</span> encendido.</p><h2>De noche</h2><ul><li><p>uno</p><ol><li><p><u>dos</u></p></li></ol></li></ul>', "Mi novela");
    p.book.meta = { author: "Ana" };
    p.ext = { comentarios: [{ id: "k1", cap: "c1", cita: "seguía", texto: "¿Seguro?", autor: "Bea", fecha: "2026-01-02T10:00:00.000Z" }] };
    await app.abrir(p);
    await conFoco();
    await app.evaluar(`document.querySelector('[aria-label="Registrar los cambios"]').click()`);
    await app.hasta(`document.querySelector('[aria-label="Dejar de registrar los cambios"]')`, "el registro activo");
    await espera(500);
    for (let i = 0; i < 20; i++) { // the text can be drawn again before the editor knows of the cursor
      await app.evaluar(`{ const x = ${PM}; x.focus(); getSelection().selectAllChildren(x.querySelector("p")); getSelection().collapseToEnd(); }`);
      await espera(80);
      if (await app.evaluar(`getSelection().isCollapsed && ${PM}.querySelector("p").contains(getSelection().anchorNode)`)) break;
    }
    await app.tecla("Backspace");
    await app.escribir(" sin nadie.");
    await app.hasta(`${PM}.querySelector("p ins[data-r]") && ${PM}.querySelector("p del[data-r]")`, "los cambios en el texto");
    await espera(1200);
    // In Word a change always has an author: the one of the work, if the user gave no name. Its date has no milliseconds.
    const suyo = (g) => { g.ext.revisiones.sort((a, b) => a.tipo.localeCompare(b.tipo)); const ids = new Map([...g.ext.revisiones.map((r, i) => [r.id, "r" + i]), ...g.ext.comentarios.map((c, i) => [c.id, "k" + i])]), c = g.book.children[0].content; return [c.replace(/ (data-(?:r|rf|rp|c))="([^"]+)"/g, (_, a, x) => ` ${a}="${x.replace(/[\p{L}\p{N}_-]+(?=$| )/gu, (id) => ids.get(id) ?? id)}"`), g.ext.revisiones.map(({ id: _, fecha, ...r }) => ({ ...r, autor: r.autor || "Ana", fecha: fecha.slice(0, 19) })), g.ext.comentarios.map(({ id: _, cap, ...r }) => [cap === g.book.children[0].id, r])]; };
    const antes = await app.leer("proj:p1"), exacto = (x) => app.evaluar(`[...document.querySelectorAll(".filemenu button")].find((b) => b.textContent === ${JSON.stringify(x)}).click()`), dialogo = (x) => app.hasta(`document.querySelector("dialog[open]")?.innerText.includes(${JSON.stringify(x)})`, x);
    assert.equal(antes.ext.revisiones.length, 2);
    await app.elegir("libro.docx");
    await exacto("Word (.docx)");
    await dialogo("El texto tiene 2 cambios sin decidir y 1 comentarios pendientes");
    await app.pulsar("Con los cambios y los comentarios");
    await app.hasta(`document.querySelector(".statusbar").innerText.includes("libro.docx")`, "el archivo de Word");
    const traer = async (que, donde = "Reemplazar todo el libro") => {
      await app.evaluar(`(() => { const clic = HTMLInputElement.prototype.click; HTMLInputElement.prototype.click = function () { HTMLInputElement.prototype.click = clic; navigator.storage.getDirectory().then((d) => d.getFileHandle("libro.docx")).then((h) => h.getFile()).then((f) => { const d = new DataTransfer(); d.items.add(f); this.files = d.files; this.dispatchEvent(new Event("change")); }); }; })()`);
      await exacto("Word (.docx)…");
      await dialogo("«libro.docx» tiene 2 cambios sin decidir");
      await app.pulsar(que);
      await dialogo("«Mi novela» contiene 0 partes, 1 capítulos");
      await app.pulsar(donde);
      await espera(1500);
      return app.leer("proj:p1");
    };
    const vuelta = await traer("Conservar las revisiones");
    vuelta.ext.revisiones.splice(0, 2); vuelta.ext.comentarios.splice(0, 1); // the ones of the text that went away
    assert.deepEqual(suyo(vuelta), suyo(antes));
    await app.pulsar("Editar");
    await app.pulsar("Cambios");
    await app.hasta(`document.querySelectorAll("[aria-label='Cambios pendientes'] .cambio").length >= 1 && document.querySelector(".revision").innerText.includes("sin nadie")`, "los cambios en el panel");
    const resto = '<h2>De noche</h2><ul><li><p>uno</p><ol><li><p><u>dos</u></p></li></ol></li></ul><p></p>', limpio = (g) => g.book.children[0].content.replace(/<\/?span[^>]*>/g, "");
    assert.equal(limpio(await traer("Rechazar todas")), "<p>El faro seguía encendido.</p>" + resto);
    assert.equal(limpio(await traer("Aceptar todas")), "<p>El faro seguía encendido sin nadie.</p>" + resto);
    assert.deepEqual(app.errores, []);
  },
  async "EXP-06: a web page and a script in Fountain come in, and a book does not take a script"() {
    const dialogo = (x) => app.hasta(`document.querySelector("dialog[open]")?.innerText.includes(${JSON.stringify(x)})`, x);
    await app.abrir(proyecto("<p>Viejo.</p>"));
    await conFoco();
    const jpg = await app.evaluar(`(() => { const c = document.createElement("canvas"); c.width = 40; c.height = 20; return c.toDataURL("image/png"); })()`);
    await subir("faro.html", `<html lang="es"><head><title>El faro</title><meta name="author" content="Eva"></head><body><h1>El faro</h1><h2>La luz</h2><p>Era <b>de noche</b>.</p><p><img src="${jpg}" alt="Una luz"></p><h2>El mar</h2><p>Fin.</p><img src="https://faro.example/x.png"></body></html>`, "text/html", "Página web (.html)…");
    await dialogo("«El faro» contiene 0 partes, 2 capítulos");
    await dialogo("1 imágenes no se pueden leer.");
    await app.pulsar("Reemplazar todo el libro");
    await dice("Era de noche.");
    await app.hasta(`${PM}.querySelector("img[data-w='40'][data-h='20']")`, "la imagen");
    await espera(1200);
    const g = await app.leer("proj:p1");
    assert.deepEqual([g.book.title, g.book.meta.author, g.book.children.map((c) => c.title)], ["El faro", "Eva", ["La luz", "El mar"]]);
    const guion = "Title: La torre\nAuthor: Leo\n\n# Acto 1\n\nINT. FARO - NOCHE\n\nAna sube. [[¿Con quién?]]\n\nANA\n(bajo)\nNo _mires_.\n";
    await subir("torre.fountain", guion, "text/plain", "Guion de Fountain (.fountain)…");
    await app.hasta(`document.querySelector(".statusbar").innerText.includes("Un guion entra en un proyecto de guion")`, "el aviso");
    await app.abrir({ ...proyecto("", "x", "p2"), book: { id: "g", kind: "script", title: "Guion", children: [{ id: "s", kind: "scene", title: "Escena 1", content: "", children: [] }] } });
    await app.hasta(PM, "el guion");
    await subir("torre.fountain", guion, "text/plain", "Guion de Fountain (.fountain)…");
    await dialogo("«La torre» contiene 1 actos, 1 escenas");
    await app.pulsar("Reemplazar todo el guion");
    await dice("Ana sube.");
    await espera(1200);
    const s = await app.leer("proj:p2"), [acto] = s.book.children;
    assert.deepEqual([s.book.title, s.book.meta.author, acto.title, acto.children[0].title, s.ext.comentarios.map((c) => [c.cita, c.texto])], ["La torre", "Leo", "Acto 1", "INT. FARO - NOCHE", [["Ana sube.", "¿Con quién?"]]]);
    assert.ok(acto.children[0].content.endsWith('<p data-sp="character">ANA</p><p data-sp="paren">(bajo)</p><p data-sp="dialogue">No <u>mires</u>.</p>'), acto.children[0].content);
    assert.deepEqual(app.errores, []);
  },
});
// Block 12: the page. A text with an image, and the names of two cards.
const conImagen = async (mas = "") => {
  const url = await app.evaluar(`(() => { const c = document.createElement("canvas"); c.width = 40; c.height = 20; return c.toDataURL("image/jpeg"); })()`);
  const p = proyecto(`<p>Irene subió al faro.</p><img src="${url}" alt="" data-w="40" data-h="20" data-ancho="50">${mas}<p>Tomás e Irene bajaron.</p>`);
  p.book.meta = { author: "Ana Ruiz" };
  p.cards = [{ id: "a", type: "character", name: "Irene", notes: "" }, { id: "b", type: "character", name: "Tomás", notes: "" }];
  return p;
};
const enMas = async (texto) => { await app.evaluar(`document.querySelector(".format .mas summary").click()`); await app.evaluar(`[...document.querySelectorAll(".format .mas button")].find((b) => b.textContent.startsWith(${JSON.stringify(texto)})).click()`); };
const enDialogo = (nombre) => `[...document.querySelectorAll("dialog[open] label")].find((l) => l.textContent.startsWith(${JSON.stringify(nombre)}))?.querySelector("input, select")`;
const enMaqueta = (nombre) => `[...document.querySelectorAll(".mq-ajustes label")].find((l) => l.textContent.startsWith(${JSON.stringify(nombre)}))?.querySelector("input, select")`;
const guardado = async (f, que) => { let g; for (let i = 0; i < 40; i++) { await espera(150); g = await app.leer("proj:p1"); if (g && f(g)) return g; } assert.fail(`${que}: ${JSON.stringify(g?.ext.maqueta ?? g?.book.children).slice(0, 900)}`); };
Object.assign(pruebas, {
  async "MAQ-02 and MAQ-11: the control goes to the image without a description, and its window keeps the caption, the size and the place"() {
    await app.abrir(await conImagen());
    await conFoco();
    await app.elegir("libro.epub");
    await menu("EPUB");
    await app.hasta(`document.querySelector("dialog[open] .lineas")?.innerText.includes("sin texto alternativo")`, "el control previo");
    await app.evaluar(`[...document.querySelectorAll("dialog[open] .lineas button")].find((b) => b.innerText.includes("sin texto alternativo")).click()`);
    await app.hasta(`!document.querySelector("dialog[open]") && ${PM}.querySelector("img.ProseMirror-selectednode")`, "la imagen, seleccionada");
    assert.equal(await app.leerArchivo("libro.epub").catch(() => ""), "", "the file is not written");
    await pinchar(`${PM}.querySelector("img")`);
    await app.hasta(enDialogo("Descripción de la imagen"), "la ventana");
    await poner(enDialogo("Descripción de la imagen"), "Un faro");
    await poner(enDialogo("Pie de la imagen"), "El faro en 1901");
    await elegirEn(enDialogo("Tamaño"), "pagina");
    await elegirEn(enDialogo("Posición"), "arriba");
    await app.pulsar("Aceptar");
    await dice("El faro en 1901"); // it is on the screen, below the image
    const g = await guardado((x) => x.book.children[0].content.includes("data-leyenda"), "la imagen guardada"), [img] = g.book.children[0].content.match(/<img[^>]*>/);
    for (const x of ['alt="Un faro"', 'data-leyenda="El faro en 1901"', 'data-tam="pagina"', 'data-donde="arriba"']) assert.ok(img.includes(x), img.slice(-300));
    assert.ok(!g.book.children[0].content.replace(img, "").includes("1901"), "the caption is not in the text");
    await conFoco();
    await app.tecla("z", CTRL);
    await app.hasta(`${PM}.querySelector('img[alt=""]:not([data-leyenda])')`, "la imagen de antes");
    assert.deepEqual(app.errores, []);
  },
  async "MAQ-10: an entry from «Más», the names of the cards from «Maquetar», and Ctrl+Z takes them out"() {
    await app.abrir(await conImagen());
    await conFoco();
    await app.evaluar(`(() => { const n = ${PM}.querySelector("p").firstChild; getSelection().setBaseAndExtent(n, 15, n, 19); })()`); // «faro»
    await espera(100);
    await enMas("Marcar para el índice");
    await app.hasta(`document.querySelector("dialog[open] input")?.value === "faro"`, "la entrada propuesta");
    await poner(`document.querySelector("dialog[open] input")`, "faro!historia");
    await app.pulsar("Aceptar");
    await app.hasta(`${PM}.querySelector('[data-idx="faro!historia"]')?.textContent === "faro"`, "la marca");
    await app.pulsar("Publicar");
    await app.pulsar("Maquetar");
    await app.hasta(`document.querySelector(".mq-vista .mq-lista, .mq-vista .mq-ok")`, "la maqueta", 15_000);
    await app.evaluar(`[...document.querySelectorAll(".mq-ajustes > details")].find((d) => d.innerText.startsWith("Índice analítico")).open = true`);
    await app.hasta(`document.querySelector(".mq-ajustes").innerText.includes("Entradas marcadas: 1.")`, "la cuenta");
    await app.pulsar("Proponer entradas…");
    await app.hasta(enDialogo("Irene"), "los nombres");
    for (const x of ["Irene", "Tomás"]) await app.evaluar(`${enDialogo(x)}.click()`);
    await app.pulsar("Marcar (2)");
    await app.hasta(`document.querySelector(".mq-ajustes").innerText.includes("Entradas marcadas: 3.")`, "las tres entradas");
    const g = await guardado((x) => x.book.children[0].content.includes('data-idx="Tomás"'), "las marcas");
    assert.equal(g.book.children[0].content.match(/data-idx="Irene"/g).length, 2);
    await app.pulsar("Escribir");
    await conFoco();
    await app.tecla("z", CTRL);
    await app.hasta(`!${PM}.querySelector('[data-idx="Irene"]') && ${PM}.querySelector("[data-idx]")`, "el texto sin los nombres");
    assert.deepEqual(app.errores, []);
  },
  async "MAQ-03, MAQ-06 and MAQ-07: a master with two columns, a section, and the PDF for a print shop"() {
    const p = await conImagen('<hr data-salto="">');
    p.book.children[0].content += "<p>Irene cruzó la plaza vacía antes del amanecer y nadie la vio.</p>".repeat(60);
    p.book.children.push({ id: "c2", kind: "chapter", title: "Dos", content: "<p>Fin.</p>".repeat(20), children: [] });
    await app.abrir(p);
    await app.hasta(PM, "el editor");
    await app.pulsar("Publicar");
    await app.pulsar("Maquetar");
    await app.hasta(`document.querySelector(".mq-vista .mq-lista, .mq-vista .mq-ok")`, "la maqueta", 15_000);
    await app.evaluar(`document.querySelectorAll(".mq-ajustes > details").forEach((d) => { d.open = true; })`);
    await app.pulsar("Nueva maestra");
    await app.pulsar("Nueva sección");
    await app.hasta(`document.querySelectorAll(".mq-ajustes .mq-caja").length === 3`, "la maestra, la sección y los rótulos");
    await app.evaluar(`document.querySelectorAll(".mq-caja").forEach((d) => { d.open = true; })`);
    await poner(`document.querySelector(".mq-banda input[title='En el centro']")`, "{obra} · {folio}");
    await elegirEn(enMaqueta("Columnas"), "2");
    await elegirEn(enMaqueta("Números de página"), "romano");
    await poner(`[...document.querySelectorAll(".mq-caja input")].find((x) => x.placeholder === "Capítulo")`, "Jornada");
    await elegirEn(enMaqueta("El PDF es para"), "imprenta");
    await app.hasta(enMaqueta("Marcas de corte"), "los datos de la imprenta");
    await app.evaluar(`${enMaqueta("Marcas de corte")}.click()`);
    const [a] = Object.values((await guardado((x) => Object.values(x.ext.maqueta ?? {})[0]?.marcas, "los ajustes")).ext.maqueta);
    assert.deepEqual([a.maestras[0].izq.cabeza[1], a.maestras[0].columnas, a.secciones, a.rotulos, a.uso], ["{obra} · {folio}", 2, [{ desde: "c1", maestra: a.maestras[0].id, folio: "romano" }], { cap: "Jornada" }, "imprenta"]);
    await app.elegir("imprenta.pdf");
    await app.pulsar("Guardar PDF");
    // The image is small and has no description: the control says it before the pages, and the PDF can continue.
    for (let i = 0; i < 200 && !(await app.evaluar(`document.querySelector(".statusbar").innerText.includes("imprenta.pdf")`)); i++) {
      if (await app.evaluar(`!!document.querySelector("dialog[open]")`)) await app.pulsar("Aceptar");
      await espera(100);
    }
    const pdf = await app.leerArchivo("imprenta.pdf"), caja = (n) => pdf.match(new RegExp(`/${n} \\[([\\d. ]+)\\]`))[1].split(" ").map(Number), ancho = (n) => { const [x, , y] = caja(n); return y - x; };
    assert.ok(pdf.startsWith("%PDF-") && ancho("MediaBox") > ancho("BleedBox") && ancho("BleedBox") > ancho("TrimBox"), pdf.slice(0, 400));
    assert.ok(Math.abs(ancho("BleedBox") - ancho("TrimBox") - (2 * a.cubSangrado * 72) / 25.4) < 0.1);
    // A profile that is not for print does not go in
    await subir("falso.icc", "no soy un perfil", "", "Añadir el perfil de la imprenta (.icc)…");
    await app.hasta(`document.querySelector(".maqueta").innerText.includes("no es un perfil de color de impresión")`, "el aviso del perfil");
    assert.deepEqual(app.errores, []);
  },
});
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
