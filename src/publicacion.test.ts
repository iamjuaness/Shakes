// Ejecutar: node src/publicacion.test.ts
import assert from "node:assert/strict";
import { PERFILES_BASE, controlPrevio, guardarPerfil, leerPerfiles, perfilesPara, quitarPerfil } from "./publicacion.ts";
import { FORMATOS, sampleBook, update, type Formato } from "./tree.ts";
import { PREAJUSTES } from "./maqueta/ajustes.ts";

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
assert.match(controlPrevio(img, "pdf", true).find((x) => x.id === "sin-alt")!.mensaje, /without alt/);
console.log("publicacion ok");
