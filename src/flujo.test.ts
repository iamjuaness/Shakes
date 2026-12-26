// Flujo esencial de punta a punta, sin pantalla: crear, escribir, guardar, reabrir, revisar y exportar. Todo local, sin red.
// Es la parte de la suite E2E (criterio 2.0) que corre en Node; el flujo con pantalla está en scripts/ui.test.mjs.
// Ejecutar: node src/flujo.test.ts
import assert from "node:assert/strict";
import { leerProyecto, serializar } from "./core/format/archivo.ts";
import { Transform } from "@tiptap/pm/transform";
import { doc, p as parrafo } from "./esquemaPrueba.ts";
import { resolver, textoDoc } from "./registro.ts";
import { comparar } from "./revision.ts";
import { toDocxFiles, toEpubFiles } from "./export.ts";
import { validarDocx, validarEpub } from "./validar.ts";
import { controlPrevio } from "./publicacion.ts";
import { newProject, update, scenes } from "./tree.ts";
import { toMarkdown } from "./markdown.ts";

// 1. Crear y escribir
let p = newProject("book", "El faro");
const cap = scenes(p.book)[0].scene;
p = { ...p, book: update(p.book, cap.id, (n) => ({ ...n, content: "<p>Ana llegó al faro.</p><p>Nadie la esperaba.</p>" })) };
p.book.meta = { author: "A. Autora" };

// 2. Guardar y reabrir: el texto sobrevive y el archivo es 2.x
const texto = await serializar(p, 1);
const abierto = await leerProyecto(texto);
assert.ok(abierto.ok);
assert.equal(abierto.value.previa, null);
assert.equal(scenes(abierto.value.project.book)[0].scene.content, "<p>Ana llegó al faro.</p><p>Nadie la esperaba.</p>");
assert.equal(abierto.value.project.file?.projectId, p.file?.projectId, "misma identidad de proyecto");

// 3. Revisar: aceptar un cambio devuelve el texto nuevo; rechazarlo conserva el original
const antes = "<p>Ana llegó al faro.</p><p>Nadie la esperaba.</p>";
const revisado = comparar(doc(parrafo("Ana llegó al faro."), parrafo("Nadie la esperaba.")), doc(parrafo("Ana llegó al faro."), parrafo("Todos la esperaban.")), { autor: "Eva", fecha: "", de: "eva.docx", entrante: true });
const decidido = (si: boolean) => textoDoc(resolver(new Transform(revisado.doc), si, new Map(revisado.cambios.map((c) => [c.id, c]))).doc);
assert.equal(decidido(true), "Ana llegó al faro.\nTodos la esperaban.", "aceptar");
assert.equal(decidido(false), "Ana llegó al faro.\nNadie la esperaba.", "rechazar no destruye el original");

// 4. Exportar: control previo sin errores, y archivos válidos
assert.equal(controlPrevio(p.book, "epub").some((x) => x.gravedad === "error"), false);
assert.deepEqual(validarEpub(toEpubFiles(p.book, "es")), []);
assert.deepEqual(validarDocx(toDocxFiles(p.book, "A4", undefined, "es")), []);
assert.ok(toMarkdown(p.book).includes("Ana llegó al faro"), "Markdown conserva el texto");

// 5. Un proyecto 1.x (sin `format`) se abre, se marca como 1.x y no pierde texto
const viejo = JSON.stringify({ book: p.book, cards: [], goal: 0, versions: [], log: {}, dailyGoal: 0 });
const v1 = await leerProyecto(viejo);
assert.ok(v1.ok && v1.value.previa === "1.x", "1.x abierto");
assert.equal(scenes(v1.value.project.book)[0].scene.content, antes);

// 6. Un archivo de un futuro esquema o que no es un proyecto da un error explícito, no una pérdida silenciosa
const futuro = await leerProyecto(JSON.stringify({ ...JSON.parse(texto), schemaVersion: 99 }));
assert.ok(!futuro.ok && futuro.error.code === "TOO_NEW");
const basura = await leerProyecto("no es json");
assert.ok(!basura.ok && basura.error.code === "NOT_PROJECT");
console.log("flujo ok");
