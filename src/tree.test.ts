// Ejecutar: node src/tree.test.ts
import assert from "node:assert/strict";
import { coincidencias, conDia, escritas, sinEscribir, mismoArbol, TEMPLATES, applyTemplate, dialogueShare, diffVersions, logWords, mentions, replaceAll, shift, writtenOn, analyze, plainText, prosa, restore, scenes, snapshot, addChild, countWords, find, newProject, normalize, esProyecto, podar, remove, sampleBook, totalWords, update, newNode, type Node, type Project } from "./tree.ts";
import { toMarkdown } from "./markdown.ts";
import { destinoDe, moverVarios } from "./estructura.ts";

const move = (r: Node, id: string, a: string) => { const d = destinoDe(r, [id], a, "dentro") ?? destinoDe(r, [id], a, "antes"); return d ? moverVarios(r, [id], d) : r; };
const b = sampleBook();
const scene = b.children[0]; // libro nuevo: un capítulo con el texto
assert.equal(scene.kind, "chapter");
assert.equal(scene.content, "");

const [b2, none] = addChild(b, scene.id);
assert.equal(none, null, "un capítulo no tiene hijos (las escenas son de los guiones)");
assert.equal(b2, b);

const b3 = update(b, scene.id, (n) => ({ ...n, content: "<p>Hola mundo</p><p>otra</p>" }));
assert.equal(totalWords(b3), 3);
assert.equal(totalWords(b), 0, "el original no muta");
assert.equal(countWords("<p></p>"), 0);

assert.equal(find(remove(b3, scene.id), scene.id), undefined);
// mover: capítulo a una parte, y rechazo de mover a un descendiente
const [b4p, part] = addChild(b, b.id, "part");
const [b4, ch2] = addChild(b4p, part!.id);
assert.equal(ch2!.kind, "chapter");
const m = move(b4, scene.id, part!.id);
assert.equal(find(m, part!.id)!.children[1].id, scene.id, "el capítulo entra en la parte");
assert.equal(m.children.length, 1, "salió del libro");
assert.equal(move(m, part!.id, scene.id), m, "no entra en su descendiente");
assert.equal(destinoDe(b4, [part!.id], scene.id, "dentro"), null, "tipo incompatible");

assert.equal(toMarkdown(update(b, scene.id, (n) => ({ ...n, content: "<p>Hola <strong>mundo</strong></p>" }))).includes("Hola **mundo**"), true);
assert.equal(normalize(b).book, b, "formato v0");
// versiones
const p0 = normalize(b3);
const p1 = snapshot(p0, "v");
const edited = { ...p1, book: update(p1.book, scene.id, (n) => ({ ...n, content: "<p>x</p>" })) };
const back = restore(edited, p1.versions[0].id);
assert.equal(totalWords(back.book), 3, "restaura el texto");
assert.equal(back.versions.length, 2, "guarda el estado previo");

// estilo
const st = analyze("Caminaba lentamente. Caminaba despacio y con calma por el camino largo!");
assert.equal(st.sentences, 2);
assert.equal(st.adverbs, 1);
assert.equal(st.top[0][0], "caminaba");
assert.equal(plainText(update(b, scene.id, (n) => ({ ...n, content: "<p>a</p><p>b</p>" }))).includes("a. "), true);
// copias automáticas: se podan a 20, las manuales se conservan
let pp = snapshot(p0, "manual");
for (let i = 0; i < 25; i++) pp = snapshot(pp, "auto", true);
assert.equal(pp.versions.filter((v) => v.auto).length, 20);
assert.equal(pp.versions.filter((v) => !v.auto).length, 1);
// búsqueda / reemplazo (no toca etiquetas)
const sb = update(b, scene.id, (n) => ({ ...n, content: '<p class="p">Elena y elena</p><p>Elenas no</p>' }));
const [rb, nrep] = replaceAll(sb, "p", "X");
assert.equal(nrep, 0, "la p solo está en etiquetas/atributos");
assert.equal(find(rb, scene.id)!.content!.includes('<p class="p">'), true);
const [rb2, n2] = replaceAll(sb, "Elena", "Ana");
assert.equal(n2, 3);
assert.equal(find(rb2, scene.id)!.content, '<p class="p">Ana y Ana</p><p>Anas no</p>');
assert.equal(mentions(sb, "elena").length, 1, "palabra completa o plural no cuenta como otra escena");
// panel Buscar: n por capítulo, palabra completa, mayúsculas, entidades
assert.deepEqual(coincidencias(sb, "elena").map((c) => [c.bloque, c.ini, c.texto]), [[0, 0, "Elena"], [0, 8, "elena"], [1, 0, "Elena"]]);
assert.equal(coincidencias(sb, "elena", { palabra: true }).length, 2);
assert.equal(coincidencias(sb, "elena", { caso: true }).length, 1);
assert.equal(coincidencias(update(b, scene.id, (n) => ({ ...n, content: "<p>Tom &amp; Jerry</p>" })), "Tom & J").length, 1);
assert.equal(replaceAll(sb, "elena", "Ana", { palabra: true, caso: true })[1], 1);
{ // entidades: «&» se encuentra y un reemplazo con «<» no rompe el HTML
  const tj = update(b, scene.id, (n) => ({ ...n, content: "<p>Tom &amp; Jerry</p>" }));
  const [r1, k1] = replaceAll(tj, "Tom & J", "<b>&");
  assert.equal(k1, 1);
  assert.equal(find(r1, scene.id)!.content, "<p>&lt;b&gt;&amp;erry</p>");
}
{ // the panel and the change give the same number, also with tags inside the result; and the text that the revision deleted does not count
  const con = (content: string) => update(b, scene.id, (n) => ({ ...n, content })), de = (x: Node) => find(x, scene.id)!.content;
  const partido = con('<p>el <span data-c="c1">cuchi<em>llo</em></span> y el <del data-r="a">cuchillo</del><ins data-r="b">faro</ins></p>');
  assert.equal(coincidencias(partido, "el cuchillo").length, 1);
  const [r1, k1] = replaceAll(partido, "el cuchillo", "la daga");
  assert.equal(k1, 1);
  assert.equal(de(r1), '<p>la daga<span data-c="c1"><em></em></span> y el <del data-r="a">cuchillo</del><ins data-r="b">faro</ins></p>');
  const [r2, k2] = replaceAll(con("<p>Ana y An<em>a</em>.</p>"), "Ana", "Eva", {}, () => ({ del: "d1", ins: "i1" }));
  assert.equal(k2, 2);
  assert.equal(de(r2), '<p><del data-r="d1">Ana</del><ins data-r="i1">Eva</ins> y <del data-r="d1">An</del><em><del data-r="d1">a</del><ins data-r="i1">Eva</ins></em>.</p>');
}
assert.equal(mentions(sb, "Ele").length, 0);
assert.equal(mentions(update(b, scene.id, (n) => ({ ...n, content: "<p>dijo A<em>na</em>.</p>" })), "Ana").length, 1, "un nombre con formato dentro también cuenta");
{ // las estadísticas y la barra de estado dan el mismo número; un título no se une a la frase siguiente
  const x = update(b, scene.id, (n) => ({ ...n, content: "<h2>Uno dos</h2><p>— In<em>crei</em>ble&nbsp;7.</p>" }));
  const a = analyze(prosa(x));
  assert.deepEqual([a.words, a.sentences, totalWords(x)], [4, 2, 4]);
}

// plantillas
const tb = applyTemplate(b, TEMPLATES[0]);
assert.equal(tb.children.length, b.children.length + 3);
assert.equal(scenes(tb).length, 1 + 8, "cada capítulo de la plantilla es una unidad de texto");
assert.equal(scenes(tb)[1].scene.kind, "chapter");

// reordenar con teclado
const [b8, ch9] = addChild(b, b.id);
const sh = shift(b8, ch9!.id, -1);
assert.equal(sh.children[0].id, ch9!.id);
assert.deepEqual(shift(sh, ch9!.id, -1), sh, "en el borde no cambia");

// diario
let lg = logWords({}, "2026-01-01", 100);
lg = logWords(lg, "2026-01-01", 160);
assert.equal(writtenOn(lg, "2026-01-01"), 60);
assert.equal(logWords(lg, "2026-01-01", 160), lg, "sin cambios, misma referencia");
assert.equal(writtenOn(logWords(lg, "2026-01-01", 50), "2026-01-01"), -50, "a day with more words deleted than written has its sign");
{ // the words of an import are not of today, but what was written before it still counts (EDI-05)
  const con = (n: number, log = {}) => ({ book: { ...newNode("book", "L"), children: [{ ...newNode("chapter", "C"), content: `<p>${"a ".repeat(n)}</p>` }] }, cards: [], versions: [], dailyGoal: 0, goal: 0, lang: "es", log }) as unknown as Project;
  const antes = con(130, { d: { start: 100, end: 130 }, ayer: { start: 0, end: 90 } }), q = sinEscribir(antes, { ...antes, book: con(5130).book }, "d");
  assert.deepEqual([q.log.d, writtenOn(q.log, "d"), escritas(q.log)], [{ start: 5100, end: 5130 }, 30, 120]);
  assert.equal(writtenOn(sinEscribir(q, { ...q, book: con(10).book }, "d").log, "d"), 30, "nor the ones that the trash takes out");
  assert.deepEqual(sinEscribir(con(10), con(500), "d").log.d, { start: 500, end: 500 }, "the first thing of the day");
  assert.equal(sinEscribir(antes, antes, "d"), antes);
}

// comparar versiones
const d = diffVersions(b3, sb);
assert.equal(d.changed.length, 1);
assert.equal(d.removed.length, 0);
assert.equal(diffVersions(sb, remove(sb, scene.id)).removed.length, 1);

// estilo: nombres excluidos, diálogo, repetición cercana, legibilidad
const st2 = analyze("Elena miraba la ventana. Elena callaba, la ventana temblaba junto a la ventana.", ["Elena"]);
assert.equal(st2.top.some(([w]) => w === "elena"), false);
assert.equal(st2.near[0][0], "ventana");
assert.ok(st2.readability! > 0 && st2.readability! <= 100);
assert.notEqual(analyze("The keeper opened the window and listened to the distant waves for hours.", [], "en").readability, analyze("The keeper opened the window and listened to the distant waves for hours.").readability, "each language has its formula");
assert.equal(analyze("Il gatto dorme.", [], "it").readability, null);
const dl = update(b, scene.id, (n) => ({ ...n, content: "<p>—Hola amigo</p><p>Él sonrió despacio</p>" }));
assert.equal(dialogueShare(dl), 40);
console.log("tree ok");

// ---- sagas y universos ----
{
  const t = await import("./tree.ts");
  const e = await import("./export.ts");
  const libro = sampleBook();
  const saga = t.wrapIn(libro, "saga", "Trilogía");
  assert.equal(saga.kind, "saga");
  assert.equal(saga.children[0], libro, "el libro original es el primero");
  const [s2, l2] = addChild(saga, saga.id);
  assert.equal(l2!.kind, "book", "+ en una saga crea un libro");
  assert.equal(t.books(s2).length, 2);
  const uni = t.wrapIn(saga, "universe", "Mundo");
  const [, hijo] = addChild(uni, uni.id, "book");
  assert.equal(hijo!.kind, "book", "un universo admite libros sueltos");
  assert.equal(addChild(uni, uni.id)[1]!.kind, "saga", "por defecto crea saga");
  assert.equal(addChild(saga, saga.id, "part")[1]!.kind, "book", "una saga no admite partes: crea libro");
  // mover un libro a otra saga
  const [u2, sagaB] = addChild(uni, uni.id, "saga");
  const mov = move(u2, libro.id, sagaB!.id);
  assert.equal(find(mov, sagaB!.id)!.children[0].id, libro.id, "libro -> otra saga");
  // rutas y localización
  const sc = t.firstScene(s2)!;
  assert.equal(t.bookOf(s2, sc.id)!.id, libro.id);
  assert.equal(scenes(s2)[0].path, "Mi historia", "la ruta incluye el libro");
  assert.equal(normalize({ book: saga }).book.kind, "saga", "se guarda y abre una saga");
  const p = t.newProject("saga", "Mi trilogía");
  assert.equal(p.book.title, "Mi trilogía");
  assert.equal(p.book.children[0].kind, "book");
  // exportación: encabezados relativos a la raíz
  assert.ok(toMarkdown(saga).startsWith("# Trilogía\n\n## Mi historia\n\n#### Capítulo 1"), "markdown de saga");
  assert.ok(toMarkdown(libro).startsWith("# Mi historia\n\n### Capítulo 1"), "un libro suelto no cambia");
  assert.ok(e.xhtmlBody(saga).startsWith("<h1>Trilogía</h1><h2>Mi historia</h2>"));
  console.log("saga ok");
}

{
  const b = newProject("blank", "Vacío");
  assert.equal(b.book.kind, "blank");
  assert.equal(b.book.children.length, 0, "en blanco: sin hijos");
  const [r1, s] = addChild(b.book, b.book.id);
  assert.equal(s?.kind, "chapter", "en blanco: «+» crea un capítulo");
  const [, lib] = addChild(r1, b.book.id, "book");
  assert.equal(lib?.kind, "book", "en blanco: admite libro");
  assert.equal(normalize(JSON.parse(JSON.stringify(b))).book.kind, "blank", "normalize conserva blank");
  const t = newProject("book", "X", TEMPLATES[0]);
  assert.equal(t.book.children.length, TEMPLATES[0].parts.length, "plantilla: partes");
  console.log("blank ok");
}

// Tipos de ficha: los proyectos antiguos (español) se migran a ids, también dentro de las versiones
{
  const old = { book: sampleBook(), cards: [{ id: "1", type: "Lugar", name: "A", notes: "" }, { id: "2", type: "Raro", name: "B", notes: "" }], versions: [{ id: "v", at: "", label: "", book: sampleBook(), cards: [{ id: "1", type: "Personaje", name: "A", notes: "" }] }] };
  const p = normalize(old);
  assert.deepEqual(p.cards.map((c) => c.type), ["place", "character"], "tipo antiguo → id; desconocido → character");
  assert.equal(p.versions[0].cards[0].type, "character");
  assert.equal(normalize(p).cards[0].type, "place", "idempotente");
  console.log("cards ok");
}

// Proyectos antiguos: las escenas de cada capítulo se funden en él (separadas con <hr>); los guiones conservan sus escenas.
{
  const sc = (content: string, extra = {}) => ({ id: crypto.randomUUID(), kind: "scene", title: "E", content, children: [], ...extra });
  const old = { book: { id: "b", kind: "book", title: "L", children: [{ id: "p", kind: "part", title: "P", children: [
    { id: "c", kind: "chapter", title: "C", children: [sc("<p>uno</p>", { status: "final", goal: 100 }), sc("<p></p>"), sc("<p>dos</p>", { status: "draft", goal: 50, summary: "s2" })] }] }] } };
  const p = normalize(old);
  const c = find(p.book, "c")!;
  assert.equal(c.children.length, 0);
  const viejas = old.book.children[0].children[0].children;
  assert.equal(c.content, `<p>uno</p><hr data-escena="${viejas[2].id}"><p>dos</p>`, "escenas vacías fuera, separador entre las demás");
  assert.equal(c.inicial, viejas[0].id, "cada escena conserva su id");
  assert.equal(c.status, "draft", "el estado menos avanzado");
  assert.equal(c.goal, 150);
  assert.equal(c.summary, "s2");
  assert.equal(p.versions[0].book, old.book, "copia previa a la migración");
  assert.equal(normalize(p).versions.length, p.versions.length, "idempotente: no vuelve a copiar");
  const guion = newProject("script", "G");
  assert.equal(guion.book.kind, "script");
  assert.equal(guion.book.children[0].kind, "scene", "un guion se escribe por escenas");
  assert.equal(normalize(JSON.parse(JSON.stringify(guion))).book.children[0].kind, "scene", "las escenas del guion no se funden");
  assert.equal(addChild(guion.book, guion.book.id, "act")[1]!.kind, "act");
  assert.ok(toMarkdown(update(b, scene.id, (n) => ({ ...n, content: "<p>a</p><hr><p>b</p>" }))).includes("a\n\n* * *\n\nb"), "separador en Markdown");
  console.log("capítulos ok");
}

// Tipos de obra: nombres de las piezas y estructura inicial
{
  const p = newProject("book", "Versos", undefined, "es", "poetry");
  assert.equal(p.book.meta?.formato, "poetry");
  assert.match(p.book.children[0].title, /^Poema 1$/);
  assert.match(addChild(p.book, p.book.id)[1]!.title, /^Poema 2$/, "«+» crea poemas");
  assert.match(addChild(p.book, p.book.id, "part")[1]!.title, /^Sección/);
  const d = newProject("book", "Diario", undefined, "es", "diary");
  assert.ok(/\d{4}/.test(d.book.children[0].title), "una entrada de diario lleva la fecha");
  const c = newProject("book", "Viñetas", undefined, "es", "comic");
  assert.equal(c.book.kind, "script", "el cómic es de base guion");
  assert.match(c.book.children[0].title, /^Página 1$/);
  const tea = newProject("script", "Obra", undefined, "es", "theatre");
  assert.equal(addChild(tea.book, tea.book.id, "act")[1]!.title, "Acto 2".replace("2", String(tea.book.children.length + 1)));
  const n = newProject("book", "Novela");
  assert.equal(n.book.meta?.formato, undefined, "una novela no guarda formato (el de siempre)");
  console.log("formatos ok");
}

// esProyecto: lo dañado no se confunde con un proyecto, el formato v0 sí.
assert.equal(esProyecto(null), false);
assert.equal(esProyecto({ book: { kind: "otro" } }), false);
assert.equal(esProyecto(newProject()), true);
assert.equal(esProyecto(newProject().book), true);

// podar: 20 recientes, luego 1 por día (14 d), por semana (8 s) y por mes (6 m); las manuales y la ajena a la regla se conservan.
{
  const ahora = Date.parse("2026-06-30T12:00:00Z");
  const v = (dias: number, auto = true, hora = 0) => ({ id: `${dias}-${hora}-${auto}`, at: new Date(ahora - dias * 86_400_000 - hora * 3_600_000).toISOString(), label: "x", auto, book: b, cards: [] as any[] });
  const muchas = [...Array(30)].map((_, i) => v(0, true, i * 0.1)); // 30 copias de hoy
  assert.equal(podar(muchas, ahora).length, 20, "20 recientes; el resto del mismo día sobra");
  const hoy = [...Array(20)].map((_, i) => v(0, true, i * 0.1));
  const viejas = [...hoy, v(1), v(1, true, 2), v(20), v(21), v(100), v(101), v(400), v(5, false), v(500, false)]; // de nuevas a viejas
  const out = podar(viejas, ahora).map((x) => x.id);
  for (const id of ["1-0-true", "20-0-true", "100-0-true"]) assert.equal(out.includes(id), true, id);
  for (const id of ["1-2-true", "21-0-true", "101-0-true", "400-0-true"]) assert.equal(out.includes(id), false, id + " sobra");
  assert.equal(out.includes("5-0-false") && out.includes("500-0-false"), true, "las manuales nunca se podan");
}

// Markdown: citas, listas numeradas (con anidadas) y código conservan su forma
{
  const { htmlToMd } = await import("./markdown.ts");
  assert.equal(htmlToMd("<blockquote><p>Una.</p><p>Dos.</p></blockquote><p>Fuera.</p>"), "> Una.\n>\n> Dos.\n\nFuera.");
  assert.equal(htmlToMd('<ol start="3"><li><p>a</p><ul><li><p>x</p></li></ul></li><li><p>b</p></li></ol>').replace(/\n+/g, "|"), "3. a|   - x|4. b");
  assert.equal(htmlToMd("<pre><code>a &lt; b\n  c</code></pre><p>Fin</p>"), "```\na < b\n  c\n```\n\nFin");
  console.log("markdown ok");
}

// REN-01: an operation gives a new identity only to the nodes on its path. REN-02: the caches follow the identity.
{
  const cap = (i: number): Node => ({ id: `c${i}`, kind: "chapter", title: `C${i}`, content: `<p>Ana ${i}</p>`, children: [] });
  const parte = (k: number): Node => ({ id: `p${k}`, kind: "part", title: `P${k}`, children: [...Array(20)].map((_, i) => cap(k * 20 + i)) });
  const libro: Node = { id: "l", kind: "book", title: "L", children: [0, 1, 2].map(parte) };
  const caps = (n: Node) => new Set(scenes(n).map((s) => s.scene));
  const iguales = (n: Node) => [...caps(n)].filter((x) => caps(libro).has(x)).length;
  const editado = update(libro, "c25", (n) => ({ ...n, content: "<p>Marco dos tres</p>" }));
  assert.equal(iguales(editado), 59, "59 de 60 capítulos conservan su identidad");
  assert.ok(editado.children[0] === libro.children[0] && editado.children[1] !== libro.children[1] && editado.children[2] === libro.children[2]);
  assert.equal(update(libro, "c25", (n) => n), libro, "si nada cambia, el mismo libro");
  assert.equal(update(libro, "nadie", (n) => ({ ...n })), libro);
  assert.equal(remove(libro, "nadie"), libro);
  assert.ok(remove(libro, "c25").children[0] === libro.children[0] && iguales(remove(libro, "c25")) === 59);
  const movido = move(libro, "c1", "p1");
  assert.ok(movido.children[2] === libro.children[2] && iguales(movido) === 60, "mover no toca el texto de nadie");
  assert.equal(shift(libro, "c0", -1), libro, "en el borde, el mismo libro");
  assert.ok(shift(libro, "c1", -1).children[1] === libro.children[1]);
  const [cambiado, n] = replaceAll(libro, "Ana 7", "Eva 7");
  assert.ok(n === 1 && iguales(cambiado) === 59, "reemplazar solo toca los capítulos con coincidencias");
  assert.equal(totalWords(libro), 120);
  assert.equal(totalWords(editado), 121);
  assert.equal(totalWords(libro), 120, "la caché no mezcla dos libros");
  assert.equal(mentions(libro, "Ana").length, 60);
  assert.equal(mentions(editado, "Ana").length, 59);
  assert.equal(mentions(editado, "Marco").length, 1);
  assert.equal(mentions(libro, "Ana").length, 60);
}

// REN-03: the words of the day go with each change of the text, and the tree on the left ignores the text.
{
  const hoja = (id: string, content: string): Node => ({ id, kind: "chapter", title: id, content, children: [] });
  const con = (texto: string) => ({ ...newProject(), book: { id: "b", kind: "book", title: "B", children: [hoja("c1", texto)] } as Node, log: {} });
  const antes = con("<p>una dos</p>"), dia = "2026-01-02";
  const primero = conDia({ ...antes, book: con("<p>una dos tres</p>").book }, antes, dia);
  assert.deepEqual(primero.log, { [dia]: { start: 2, end: 3 } }, "el día empieza con las palabras que había antes del primer cambio");
  assert.deepEqual(conDia({ ...primero, book: con("<p>una</p>").book }, primero, dia).log, { [dia]: { start: 2, end: 1 } });
  assert.equal(conDia(primero, primero, dia), primero, "sin cambios, el mismo proyecto");
  assert.ok(mismoArbol(antes.book, primero.book) && !mismoArbol(antes.book, update(antes.book, "c1", (n) => ({ ...n, title: "otro" }))));
}
