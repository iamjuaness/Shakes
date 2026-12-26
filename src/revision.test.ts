// Run: node src/revision.test.ts
import assert from "node:assert/strict";
import { Transform } from "@tiptap/pm/transform";
import type { Node as PMNode } from "@tiptap/pm/model";
import { EditorState } from "@tiptap/pm/state";
import { corte, doc, li, lista, p, schema, t, tabla } from "./esquemaPrueba.ts";
import { leerWord } from "./leerWord.ts";
import { enSeleccion, grupos, resolver, seleccionar, textoDoc, vecino, type Cambio } from "./registro.ts";
import { comparar, emparejar } from "./revision.ts";
import { addChild, sampleBook, update } from "./tree.ts";

const origen = (entrante: boolean, parcial = false) => ({ autor: "Eva", fecha: "2026-12-23T10:00:00Z", de: "novela.docx", entrante, parcial });
const mapa = (l: Cambio[]) => new Map(l.map((c) => [c.id, c]));
const abrir = (mio: PMNode, otro: PMNode, entrante = true, parcial = false) => {
  const { doc: d, cambios } = comparar(mio, otro, origen(entrante, parcial)), m = mapa(cambios);
  return { d, cambios, m, g: grupos(d, m), con: (si: boolean, ids?: string[]) => resolver(new Transform(d), si, m, ids && new Set(ids)).doc };
};
const json = (d: PMNode) => JSON.stringify(d);
// The two directions: all accepted and all rejected give the two texts back. The own marks stay in the own text.
const vuelve = (mio: PMNode, otro: PMNode, m = "") => {
  const a = abrir(mio, otro), b = abrir(mio, otro, false);
  assert.equal(json(a.con(false)), json(mio), `rechazar lo que llega deja el texto propio ${m}`);
  assert.equal(json(b.con(true)), json(mio), `aceptar lo hecho desde una versión deja el texto propio ${m}`);
  return [a, b] as const;
};

const v1 = doc(p("El gato negro ", t("dormía", "italic"), " en la silla."), p("Nada pasaba."), p("Adiós."));
const v2 = doc(p("El perro ", t("dormía", "italic"), " en la vieja silla."), p("Adiós."), p("Fin del cuento."));
{
  const [a, b] = vuelve(v1, v2);
  assert.deepEqual(a.g.map((x) => [x.antes, x.despues]), [["gato negro", "perro"], ["", " vieja"], ["¶Nada pasaba.", ""], ["", "¶Fin del cuento."]]);
  assert.equal(json(a.con(true)), json(v2));
  assert.equal(json(b.con(false)), json(v2), "rechazar todo recupera la versión");
  assert.deepEqual(b.g.map((x) => [x.antes, x.despues]), [["perro", "gato negro"], [" vieja", ""], ["", "¶Nada pasaba."], ["¶Fin del cuento.", ""]]);
  assert.ok(a.cambios.every((c) => c.autor === "Eva" && c.de === "novela.docx" && c.entrante) && b.cambios.every((c) => !c.entrante));
  assert.equal(a.g[0].de, "novela.docx");
  // One change. The others stay.
  assert.equal(textoDoc(a.con(true, a.g[0].ids)), textoDoc(v2));
  const uno = a.con(false, a.g[0].ids);
  assert.equal(textoDoc(uno), "El gato negro dormía en la vieja silla.\nAdiós.\nFin del cuento.");
  assert.equal(grupos(uno, a.m).length, 3);
  assert.deepEqual(comparar(v1, v1, origen(true)).cambios, []);
}
{ // F57: a change of format says which format it is, and does not repeat the word
  const [a, b] = vuelve(doc(p("Hola mundo cruel.")), doc(p("Hola ", t("mundo", "bold"), " cruel.")));
  assert.deepEqual(a.g.map((x) => [x.despues, x.formato]), [["mundo", { antes: [], ahora: ["bold"] }]]);
  assert.deepEqual(b.g.map((x) => x.formato), [{ antes: ["bold"], ahora: [] }]);
  assert.equal(json(a.con(true)), json(doc(p("Hola ", t("mundo", "bold"), " cruel."))));
  assert.equal(json(b.con(false)), json(doc(p("Hola ", t("mundo", "bold"), " cruel."))));
  // in the middle of a word, on more than one word, with a word that also changes, and on a link
  const [c] = vuelve(doc(p("increíble y raro")), doc(p("in", t("creí", "italic"), "ble y raro")));
  assert.deepEqual(c.g.map((x) => x.despues), ["creí"]);
  const [d] = vuelve(doc(p("uno dos tres cuatro")), doc(p(t("uno dos", "bold"), " tres cinco")));
  assert.deepEqual(d.g.map((x) => [x.antes, x.despues, !!x.formato]), [["uno dos", "uno dos", true], ["cuatro", "cinco", false]]);
  const [e] = vuelve(doc(p(t("web", "link=https://a.es"), " mía")), doc(p(t("web", "link=https://b.es"), " mía")));
  assert.deepEqual(e.g[0].formato, { antes: ["link:https://a.es"], ahora: ["link:https://b.es"] });
  assert.equal(json(e.con(true)), json(doc(p(t("web", "link=https://b.es"), " mía"))));
}
{ // A paragraph that is the same in another place moved: one change, in two places
  const mio = doc(p("La primera frase larga."), p("La segunda frase larga."), p("La tercera frase larga.")), otro = doc(p("La segunda frase larga."), p("La tercera frase larga."), p("La primera frase larga."));
  const [a, b] = vuelve(mio, otro);
  for (const x of [a, b]) {
    assert.deepEqual(x.g.map((g) => [g.movido, g.ids.length, g.antes === g.despues, g.lugares.length]), [[true, 1, true, 2]]);
    assert.equal(x.cambios.length, 1);
  }
  assert.equal(json(a.con(true)), json(otro));
  assert.equal(json(b.con(false)), json(otro));
  // «—Sí.» is not a paragraph that moved
  assert.ok(vuelve(doc(p("—Sí."), p("Uno dos tres.")), doc(p("Uno dos tres."), p("—Sí.")))[0].g.every((g) => !g.movido));
  // next to a substitution, it stays alone
  const [c] = vuelve(doc(p("a b c d"), p("Largo que se mueve."), p("z")), doc(p("otra cosa distinta aquí"), p("z"), p("Largo que se mueve.")));
  assert.deepEqual(c.g.map((g) => [!!g.movido, g.antes, g.despues]).sort(), [[false, "", "¶otra cosa distinta aquí"], [false, "¶a b c d", ""], [true, "¶Largo que se mueve.", "¶Largo que se mueve."]]);
}
{ // Lists, quotes, tables, cuts, notes and headings
  const l1 = doc(p("a"), lista(li(p("uno dos tres")), li(p("cuatro cinco"))), p("z")), l2 = doc(p("a"), lista(li(p("uno dos seis")), li(p("nuevo del todo")), li(p("cuatro cinco"))), p("z"));
  const [a, b] = vuelve(l1, l2);
  assert.deepEqual(a.g.map((x) => [x.antes, x.despues]), [["tres", "seis"], ["", "¶nuevo del todo"]]);
  assert.equal(json(a.con(true)), json(l2));
  assert.equal(json(b.con(false)), json(l2));
  const sin = doc(p("a"), p("z"));
  assert.equal(json(vuelve(l1, sin)[0].con(true)), json(sin), "una lista entera que se quita");
  assert.equal(json(vuelve(sin, l1)[0].con(true)), json(l1), "una lista entera que llega");
  const solo = doc(lista(li(p("uno dos tres"))));
  assert.equal(json(vuelve(solo, doc(p("otra cosa")))[0].con(true)), json(doc(p("otra cosa"))));
  const t1 = doc(p("a"), tabla(["1", "dos"], ["3", "4"]), p("z")), t2 = doc(p("a"), tabla(["1", "dos"], ["3", "5"]), p("z")), t3 = doc(p("a"), tabla(["1", "dos"]), p("z"));
  assert.deepEqual(vuelve(t1, t2)[0].g.map((x) => [x.antes, x.despues]), [["¶4", "¶5"]]);
  assert.deepEqual(vuelve(t1, t3)[0].g.map((x) => [x.antes, x.despues]), [["▦", "▦"]], "otra forma: la tabla entera");
  assert.equal(json(vuelve(t1, t3)[0].con(true)), json(t3));
  const n1 = doc(p("Uno", schema.node("pie", { texto: "a" }), " dos.")), n2 = doc(p("Uno", schema.node("pie", { texto: "b" }), " dos."));
  assert.equal(json(vuelve(n1, n2)[0].con(true)), json(n2));
  const h = doc(schema.node("heading", null, [schema.text("Título")]), p("x")), q = doc(p("Título"), p("x"));
  assert.equal(json(vuelve(h, q)[0].con(true)), json(q));
  const c1 = doc(p("a"), corte("s2"), p("b")), c2 = doc(p("a"), p("b"));
  assert.equal(json(vuelve(c1, c2)[0].con(true)), json(c2));
  assert.equal(json(vuelve(c2, c1)[0].con(true)), json(doc(p("a"), corte(), p("b"))), "un corte que llega no trae el id de otra versión");
  // a block of code has no marks: its text goes in and out as a paragraph
  const k = doc(schema.node("codeBlock", null, [schema.text("a b\nc")]), p("x")), [kk] = [abrir(p2(), k)];
  assert.equal(textoDoc(kk.con(true)), "a b\nc\nx");
  assert.equal(json(kk.con(false)), json(p2()));
}
function p2() { return doc(p("x")); }
{ // The marks of the own version (comments, ids of the cuts) are not a change, and they stay
  const limpia = doc(p("Era de noche en el ", t("faro", "bold"), "."), corte(), p("Fin.")), mia = doc(p("Era ", t("de noche", "comentario=k"), " en el ", t("faro", "bold"), "."), corte("s2"), p(t("Fin.", "comentario=z")));
  assert.deepEqual(comparar(mia, limpia, origen(true)).cambios, []);
  assert.deepEqual(comparar(mia, limpia, origen(false)).cambios, []);
  const otra = doc(p("Era de noche en el ", t("puerto", "bold"), "."), corte("s9"), p(t("Fin.", "comentario=ajeno"))), esperado = doc(p("Era ", t("de noche", "comentario=k"), " en el ", t("puerto", "bold"), "."), corte("s2"), p(t("Fin.", "comentario=z")));
  const [a, b] = vuelve(mia, otra);
  assert.equal(json(a.con(true)), json(esperado));
  assert.equal(json(b.con(false)), json(esperado), "rechazar un cambio contra una versión no pierde las anclas");
}
{ // A .docx or a .md: no images, tables as paragraphs, no links
  const img = schema.node("imagen", { src: "x" }), mio = doc(p(t("Uno", "link=https://a.es"), " dos."), img, tabla(["1", "2"]), p("Fin.")), otro = doc(p("Uno ", t("dos", "bold"), "."), p("1"), p("2"), p("Fin nuevo."));
  const a = abrir(mio, otro, true, true);
  assert.deepEqual(a.g.map((x) => [x.antes, x.despues]), [["dos", "dos"], ["", " nuevo"]]);
  assert.equal(json(a.con(false)), json(mio));
  assert.equal(json(a.con(true)), json(doc(p(t("Uno", "link=https://a.es"), " ", t("dos", "bold"), "."), img, tabla(["1", "2"]), p("Fin nuevo."))));
  const b = abrir(doc(p(t("Uno", "link=https://a.es"))), doc(p(t("Uno", "bold"))), true, true);
  assert.equal(json(b.con(true)), json(doc(p(t("Uno", "link=https://a.es", "bold")))));
  assert.equal(json(b.con(false)), json(doc(p(t("Uno", "link=https://a.es")))));
}
{ // Two very different texts, and an empty one
  vuelve(doc(p()), v1);
  vuelve(v1, doc(p()));
  assert.equal(json(abrir(v1, doc(p())).con(true)), json(doc(p())));
}
{ // From one change to the next, and what the selection has
  const { d, g } = abrir(doc(p("uno dos tres"), p("Se va del todo."), p("fin")), doc(p("uno DOS tres"), p("fin"), p("Nuevo aquí mismo.")));
  let s = EditorState.create({ doc: d });
  const pasa = (atras = false) => { const x = vecino(g, s.selection, atras); if (x) s = s.apply(seleccionar(s.tr, x)); return x && g.indexOf(x); };
  assert.deepEqual([pasa(), pasa(), pasa(), pasa()], [0, 1, 2, undefined]);
  assert.deepEqual(enSeleccion(g, s.selection).map((x) => g.indexOf(x)), [2]);
  assert.deepEqual([pasa(true), pasa(true), pasa(true)], [1, 0, undefined]);
  assert.deepEqual(enSeleccion(g, s.selection), [g[0]]);
  assert.deepEqual(enSeleccion(g, { from: 0, to: d.content.size }), g);
  assert.deepEqual(enSeleccion(g, { from: 2, to: 2 }), []);
}

// Random pairs: what the project has is never lost, and the other text comes complete.
let semilla = 11;
const azar = (n: number) => { semilla = (semilla * 1103515245 + 12345) % 2147483648; return Math.floor((semilla / 2147483648) * n); };
const PAL = ["uno", "dos", "tres", "faro", "ñu", "mar"], frase = () => Array.from({ length: 1 + azar(7) }, () => PAL[azar(6)]).join(" ");
const parrafo = () => (azar(8) === 0 ? p() : azar(3) === 0 ? p(t(frase(), "bold"), " ", frase()) : azar(4) === 0 ? p(frase(), t(frase(), "italic")) : p(frase()));
const bloque = (): PMNode => [parrafo, parrafo, parrafo, parrafo, () => corte(), () => lista(...Array.from({ length: 1 + azar(3) }, () => li(parrafo()))), () => schema.node("blockquote", null, [parrafo(), parrafo()]), () => tabla([frase(), frase()])][azar(8)]();
const tocar = (d: PMNode) => { // some blocks go, some come, some change of place, and some words change
  const bs: PMNode[] = []; d.forEach((n) => { bs.push(n); });
  for (let k = 0; k < 1 + azar(4); k++) {
    const i = azar(bs.length + 1), que = azar(5);
    if (que === 0) bs.splice(i, 1); else if (que === 1) bs.splice(i, 0, bloque()); else if (que === 2 && bs.length > 1) bs.splice(azar(bs.length), 0, ...bs.splice(Math.min(i, bs.length - 1), 1));
    else if (bs[i]?.type.name === "paragraph") { const pal = bs[i].textContent.split(" "); pal.splice(azar(pal.length), 1, frase()); bs[i] = azar(2) ? p(...[pal.join(" ")].filter(Boolean)) : p(t(pal.join(" ") || "x", "bold")); }
  }
  return doc(...(bs.length ? bs : [p()]));
};
const sinId = (d: PMNode) => json(d);
let movidos = 0;
for (let n = 0; n < 3000; n++) {
  const mio = doc(...Array.from({ length: 1 + azar(7) }, bloque)), otro = tocar(mio), [a, b] = vuelve(mio, otro, `(par ${n})`);
  assert.equal(sinId(a.con(true)), sinId(otro), `aceptar todo da el otro texto (par ${n})`);
  assert.equal(sinId(b.con(false)), sinId(otro), `rechazar todo da la versión (par ${n})`);
  movidos += a.g.filter((g) => g.movido).length;
  // One by one, in any order, it is the same as all together.
  let d = a.d;
  for (const g of [...a.g].sort(() => azar(3) - 1)) d = resolver(new Transform(d), true, a.m, new Set(g.ids)).doc;
  assert.equal(textoDoc(d).replace(/\n+/g, "\n").trim(), textoDoc(otro).replace(/\n+/g, "\n").trim(), `aceptar uno a uno (par ${n})`);
}
assert.ok(movidos > 100, String(movidos));

// The chapters of the two versions: by the id, by the title and by the order
let mio = sampleBook();
mio = addChild(mio, mio.id)[0];
const [c1, c2] = mio.children;
mio = update(update(mio, c1.id, (n) => ({ ...n, content: "<p>Era de noche.</p>" })), c2.id, (n) => ({ ...n, content: "<p>Amaneció.</p>" }));
const suyo = { ...mio, children: [{ ...mio.children[1], id: "otro", content: "<p>Amaneció tarde.</p>" }, { ...mio.children[0], content: "<p>Era de noche.</p>" }, { id: "n", kind: "chapter" as const, title: "Epílogo", content: "<p>Fin</p>", children: [] }] };
const { pares, nuevos } = emparejar(mio, suyo);
assert.equal(pares.get(c2.id)?.content, "<p>Amaneció tarde.</p>");
assert.deepEqual(nuevos.map((n) => n.title), ["Epílogo"]);

// The comments of a .docx
const docx = '<w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t>Capítulo 1</w:t></w:r></w:p><w:p><w:r><w:t xml:space="preserve">Era </w:t></w:r><w:commentRangeStart w:id="3"/><w:r><w:t>de noche</w:t></w:r><w:commentRangeEnd w:id="3"/><w:r><w:t>.</w:t></w:r></w:p>';
const com = '<w:comments><w:comment w:id="3" w:author="Eva &amp; Co"><w:p><w:r><w:t>¿Seguro?</w:t></w:r></w:p></w:comment></w:comments>';
assert.deepEqual(leerWord(docx, { comentarios: com }).comentarios.map(({ id: _, fecha: __, ...c }) => c), [{ autor: "Eva & Co", texto: "¿Seguro?", cita: "de noche", capitulo: "Capítulo 1" }]);
console.log(`revision ok (${movidos} párrafos movidos en 3000 pares)`);
