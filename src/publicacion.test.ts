// Ejecutar: node src/publicacion.test.ts
import assert from "node:assert/strict";
import { setLang } from "./i18n.ts";
import { PERFILES_BASE, controlDiseno, controlPrevio, isbnValido, lineaDe, ordenados, guardarPerfil, leerPerfiles, perfilesPara, quitarPerfil } from "./publicacion.ts";
import { FORMATOS, sampleBook, update, type Formato } from "./tree.ts";
import { PREAJUSTES, ajustesDe } from "./maqueta/ajustes.ts";

// perfiles
assert.deepEqual(leerPerfiles(undefined), []);
assert.deepEqual(leerPerfiles({ perfiles: [null, { id: "1", nombre: "x", salida: "zip" }, { id: "2", nombre: "Mío", salida: "pdf" }] }).map((p) => p.id), ["2"], "descarta lo dañado");
let ps = guardarPerfil([], " Mi PDF ", "pdf", "a5", "1");
assert.deepEqual(ps, [{ id: "1", nombre: "Mi PDF", salida: "pdf", preajuste: "a5" }]);
ps = guardarPerfil(ps, "mi pdf", "epub", undefined, "2");
assert.deepEqual(ps, [{ id: "1", nombre: "mi pdf", salida: "epub" }], "mismo nombre: reemplaza");
assert.equal(guardarPerfil(ps, "  ", "pdf"), ps);
assert.deepEqual(quitarPerfil(ps, "1"), []);
assert.ok(PERFILES_BASE.every((p) => p.es && p.en && (!p.preajuste || PREAJUSTES.some((x) => x.id === p.preajuste))), "nombres y preajustes que existen");
for (const f of Object.keys(FORMATOS) as Formato[]) assert.ok(perfilesPara(f).some((p) => p.salida === "pdf" || p.salida === "html"), f + ": tiene perfil propio");
assert.deepEqual(perfilesPara("film").map((p) => p.id), ["guion-pdf", "guion-docx", "guion-fountain"]);
assert.ok(perfilesPara().some((p) => p.id === "novela-pdf") && !perfilesPara("poetry").some((p) => p.id === "novela-pdf"));

// control previo
let b = sampleBook();
const sid = b.children[0].id;
b = update(b, sid, (n) => ({ ...n, content: "<p>Hola</p>" }));
const base = controlPrevio(b, "epub").map((x) => x.id);
assert.ok(base.includes("autor") && base.includes("portada"), "sin autor ni portada");
assert.ok(!controlPrevio(b, "md").some((x) => x.id === "autor"), "Markdown no pide autor");
const vacia = update(b, sid, (n) => ({ ...n, content: "" }));
assert.ok(controlPrevio({ ...vacia, children: [vacia.children[0]] }, "pdf").some((x) => x.id === "sin-texto" && x.gravedad === "error"));
const img = update(b, sid, (n) => ({ ...n, content: '<p>x</p><img src="a.png"><img src="b.png" alt="ok">' }));
assert.match(controlPrevio(img, "pdf").find((x) => x.id === "sin-alt")!.mensaje, /1 imagen/);
setLang("en");
assert.match(controlPrevio(img, "pdf").find((x) => x.id === "sin-alt")!.mensaje, /without alt/);
setLang("es");
// MAQ-11: the pages, the recorded changes, the pictures and the ISBN
assert.deepEqual(["978-84-376-0494-7", "84-376-0494-X", "978-84-376-0494-8", "123"].map(isbnValido), [true, true, false, false]);
const cambio = update(b, sid, (n) => ({ ...n, content: '<p>x <ins data-r="n0">y</ins></p>' }));
assert.equal(controlPrevio(cambio, "epub").find((x) => x.id === "revision")?.nodoId, sid);
assert.ok(!controlPrevio(cambio, "docx").some((x) => x.id === "revision"), "Word asks for the changes");
assert.equal(controlPrevio(img, "epub").filter((x) => x.id === "imagen" && x.gravedad === "error").length, 2);
const fallos = [{ que: "fuera", nodo: sid, dato: "tabla" }, { que: "glifo", dato: "漢" }, { que: "glifo", dato: "字" }, { que: "pobre", nodo: sid, dato: "Mapa" }] as const;
const d = controlDiseno(b, ajustesDe({ int: 5, isbn: "978-84-376-0494-8" }), "ja", { paginas: 200, fallos: [...fallos] });
assert.deepEqual(d.map((x) => [x.id, x.gravedad]), [["isbn", "aviso"], ["rotulos", "aviso"], ["fuera", "error"], ["glifo", "error"], ["ppp", "aviso"], ["margen-int", "aviso"]]);
assert.match(d[3].mensaje, /漢 字/);
assert.deepEqual(d.map((x) => [x.lugar, x.nodoId, x.sitio]), [["maqueta", undefined, undefined], ["maqueta", undefined, undefined], [undefined, sid, undefined], ["maqueta", undefined, undefined], [undefined, sid, 'img[alt="Mapa"]'], ["maqueta", undefined, undefined]]);
assert.deepEqual([ordenados(d).map((x) => x.id).slice(0, 3), lineaDe(d[2]).grave, lineaDe(d[2]).ir], [["fuera", "glifo", "isbn"], true, true], "the errors first");
assert.deepEqual([controlPrevio(img, "epub").find((x) => x.id === "sin-alt")!.sitio, controlPrevio(cambio, "epub").find((x) => x.id === "revision")!.sitio], ['img[alt=""]', "[data-r],[data-rf],[data-rp]"]);
console.log("publicacion ok");
