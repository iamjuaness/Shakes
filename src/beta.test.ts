import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { aComentarios, htmlLectores, leerRespuesta, resumen } from "./beta.ts";
import { addChild, newProject, update } from "./tree.ts";

let p = newProject("book", "Mi <novela>", undefined, "es");
p = { ...p, book: addChild(p.book, p.book.id)[0] };
p = { ...p, book: addChild(p.book, p.book.id)[0] };
const [c1, c2] = p.book.children;
p = { ...p, book: update(update(p.book, c1.id, (n) => ({ ...n, title: "Uno", content: '<p>Había una vez<span data-pie="una%20nota"></span>.</p>' })), c2.id, (n) => ({ ...n, title: "Dos", content: "<p>Y colorín.</p>" })) };

const html = htmlLectores(p.book, "es", "Ana");
assert.ok(html.includes("Mi &lt;novela&gt;"), "título escapado");
assert.ok(html.includes('<sup title="una nota">*</sup>'), "nota al pie legible");
assert.ok(!/<\/script>[\s\S]*<\/script>/.test(html.replace(/<script>[\s\S]*?<\/script>/, "")), "un solo script");

// La copia funciona en un navegador: nombre, «dejé de leer», comentario general y descarga.
const dom = new JSDOM(html, { runScripts: "dangerously", url: "http://localhost/" });
const w = dom.window;
let blob: any = null;
w.URL.createObjectURL = (b: any) => { blob = b; return "blob:x"; };
w.HTMLAnchorElement.prototype.click = () => {};
w.alert = () => {};
const doc = w.document;
const lector = doc.getElementById("lector") as any;
lector.value = "Luis";
lector.dispatchEvent(new w.Event("input"));
(doc.querySelector(`section[data-cap="${c2.id}"] .paro`) as any).click();
const ta = doc.querySelector(`section[data-cap="${c1.id}"] textarea`) as any;
ta.value = "Me encantó el arranque";
ta.dispatchEvent(new w.Event("input"));
(doc.getElementById("enviar") as any).click();
assert.ok(blob, "descarga el json");
const datos = JSON.parse(await new Response(await blob.text()).text());
assert.equal(datos.lector, "Luis");
assert.equal(datos.comentarios.length, 2);

// Respuesta: validación, capítulos y sin duplicados
assert.equal(leerRespuesta({ nada: 1 }), null);
assert.equal(leerRespuesta({ shakesBeta: 1, lector: " ", comentarios: [] }), null, "sin lector");
const r = leerRespuesta(datos)!;
const cs = aComentarios(r, p.book, []);
assert.deepEqual(cs.map((c) => [c.cap, c.tipo, c.autor]), [[c2.id, "paro", "Luis"], [c1.id, undefined, "Luis"]]);
assert.equal(aComentarios(r, p.book, cs).length, 0, "cargar dos veces no duplica");
const porTitulo = leerRespuesta({ shakesBeta: 1, lector: "Eva", comentarios: [{ id: "1", cap: "borrado", capitulo: "dos", cita: "", texto: "x", tipo: "raro", fecha: "mal" }] })!;
const [e] = aComentarios(porTitulo, p.book, []);
assert.equal(e.cap, c2.id, "por título si el id ya no existe");
assert.equal(e.tipo, undefined, "tipo desconocido fuera");
const res = resumen([...cs, e], p.book);
assert.deepEqual(res.filter((x) => x.n).map((x) => [x.titulo, x.n, x.paro]), [["Uno", 1, 0], ["Dos", 2, 1]]);
console.log("beta ok");
