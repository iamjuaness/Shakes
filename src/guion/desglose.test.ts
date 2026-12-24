// Test: node src/guion/desglose.test.ts
import assert from "node:assert/strict";
import type { Node } from "../tree.ts";
import { duracion, elenco, escenasAudio, leerEncabezado, MAX_VINETA, paginasComic, reloj, sitios } from "./desglose.ts";
import { guionPdf } from "./pdf.ts";

const p = (sp: string, t: string) => `<p data-sp="${sp}">${t}</p>`, esc = (id: string, content: string): Node => ({ id, kind: "scene", title: id, content, children: [] });
const obra = (formato: string, children: Node[], meta = {}): Node => ({ id: "o", kind: "script", title: "O", meta: { formato, ...meta } as Node["meta"], children });

// ---------- Theatre ----------
const teatro = obra("theatre", [
  { id: "a1", kind: "act", title: "Acto I", children: [esc("e1", p("character", "ANA") + p("paren", "(en voz muy baja)") + p("dialogue", "Hola, Leo.") + p("dialogue", "¿Vienes?") + p("character", "Leo (dentro)") + p("dialogue", "Voy.") + "<p>Sale.</p>" + p("dialogue", "Suelto sin nombre")), esc("e2", p("character", "ANA") + p("dialogue", "Tom &amp; yo &lt; tú") + p("character", "MUDO"))] },
  { id: "a2", kind: "act", title: "Acto II", children: [esc("e3", p("character", "LEO") + p("dialogue", "Uno dos tres cuatro cinco seis siete ocho nueve"))] },
]);
const { actos, voces } = elenco(teatro);
assert.deepEqual(actos, ["Acto I", "Acto II"]);
assert.deepEqual(voces.map((v) => [v.nombre, v.parlamentos, v.palabras, v.escenas, v.actos.map((x) => [x.parlamentos, x.palabras])]), [["LEO", 2, 10, 2, [[1, 1], [1, 9]]], ["ANA", 2, 6, 2, [[2, 6], [0, 0]]]], "dos párrafos seguidos son un parlamento; la acotación no cuenta, y quien no habla no sale");
assert.deepEqual(elenco(obra("theatre", [])), { actos: [], voces: [] });
// The cast of the PDF: only with a description, in the order of who speaks more, and the text starts on the next page.
const pdf = (o: Node) => new TextDecoder("latin1").decode(guionPdf(o, "A4", "es"));
const con = pdf({ ...teatro, meta: { ...teatro.meta, reparto: { ANA: "la farera, 40 años", LEO: " ", OTRA: "ya no está" } } });
assert.ok(con.includes("(PERSONAJES) Tj") && con.includes("(ANA) Tj") && con.includes("la farera, 40 a") && !con.includes("OTRA") && con.includes("/Count 3"));
assert.ok(!pdf(teatro).includes("PERSONAJES") && pdf(teatro).includes("/Count 2"), "sin descripciones, el PDF es el de siempre");
assert.ok(con.includes("(LEO) Tj"), "si hay lista, salen todos");
const muchos = Object.fromEntries(Array.from({ length: 60 }, (_, i) => [`P${i}`, "una descripción que ocupa más de una línea de la página del reparto, y sigue un poco más"]));
assert.ok(pdf({ ...obra("theatre", Object.keys(muchos).map((k) => esc(k, p("character", k) + p("dialogue", "sí")))), meta: { formato: "theatre", reparto: muchos } }).includes("(P59) Tj"), "una lista larga pasa a otra página");

// ---------- Film ----------
assert.deepEqual(["int. casa de ana - noche", "INT./EXT. COCHE – DÍA", "I/E. COCHE - DÍA", "EXT. CASA - COCINA - TARDE", "EXT. SAN-JUAN", "Ana sube"].map((x) => { const e = leerEncabezado(x); return e && [e.tipo, e.lugar, e.momento].join("|"); }),
  ["INT|CASA DE ANA|NOCHE", "INT/EXT|COCHE|DÍA", "INT/EXT|COCHE|DÍA", "EXT|CASA - COCINA|TARDE", "EXT|SAN-JUAN|", null]);
const cine = obra("film", [esc("s1", p("heading", "INT. FARO - NOCHE") + "<p>Ana.</p>" + p("heading", "EXT. PLAYA - DÍA")), esc("s2", p("heading", "int. faro - día")), esc("s3", "<p>Nada</p>")]);
assert.deepEqual(sitios(cine).map((x) => [x.lugar, x.escenas.map((y) => `${y.id} ${y.tipo} ${y.momento}`)]), [["FARO", ["s1 INT NOCHE", "s2 INT DÍA"]], ["PLAYA", ["s1 EXT DÍA"]]]);

// ---------- Comic ----------
const comic = paginasComic(obra("comic", [esc("p1", p("heading", "Viñeta 1") + "<p>Un faro enorme y solo.</p>" + p("caption", "Hace años") + p("character", "ANA") + p("dialogue", Array(34).fill("no").join(" ")) + p("sfx", "bum") + p("heading", "Viñeta 2")), esc("p2", p("dialogue", "sin viñeta"))]));
assert.deepEqual(comic.map((x) => [x.palabras, x.vinetas.map((v) => v.palabras)]), [[36, [36, 0]], [2, [2]]], "cuentan los globos y las cartelas; ni la descripción ni la onomatopeya");
assert.ok(comic[0].vinetas[0].palabras > MAX_VINETA);

// ---------- Audio ----------
const tiempos: [string, number][] = [["Viento (10 s)", 10], ["Pasos, 5 segundos", 5], ["Música: piano, 1 min 30 s", 90], ["(1:30) cortina", 90], ["1,5 minutos de lluvia", 90], ["Sintonía 1'30\"", 90], ["Un golpe a 5 m de la puerta", 0], ["El reloj da las 10:30", 0], ["3 sillas caen", 0], ["2 secretos", 0], ["20 seconds of rain", 20], ["", 0]];
for (const [t, n] of tiempos) assert.equal(duracion(t), n, t);
const [radio] = escenasAudio(obra("audio", [esc("r1", p("music", "Música: piano (20 s)") + "<p>SFX: puerta</p>" + p("character", "ANA") + p("paren", "(ríe un rato)") + p("dialogue", Array(75).fill("no").join(" ")))]));
assert.deepEqual([radio.segundos, radio.sonidos.map((x) => [x.tipo, x.segundos])], [50, [["music", 20], ["action", 0]]], "75 palabras son 30 segundos");
assert.deepEqual([reloj(50), reloj(125), reloj(0)], ["0:50", "2:05", "0:00"]);
console.log("desglose ok");
