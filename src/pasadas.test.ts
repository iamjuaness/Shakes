// Run: node src/pasadas.test.ts
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { editar } from "./bloques.ts";
import { cargarLengua, ponerLector } from "./lengua/idiomas.ts";
import { INTEGRADOS, alternar, anadirGrafia, borrarPerfil, claveDe, crearPerfil, elegirPerfil, estructura, gravedadDe, ignorar, leerEditorial, reglasDe, resumir, revisarCapitulo, seguras, visibles, type DatosRevision, type Editorial, type HallazgoEd } from "./pasadas.ts";
import { absorberMesa } from "./core/format/migrar.ts";
import type { Node } from "./tree.ts";

ponerLector(async (i) => new Uint8Array(readFileSync(`public/lexico-${i}.bin`)));
const es = await cargarLengua("es"), en = await cargarLengua("en"), it = await cargarLengua("it");
const cap = (id: string, content: string): Node => ({ id, kind: "chapter", title: id, content, children: [] });
const D: DatosRevision = { lang: "es", grafias: [], numeros: 0, personajes: [["Ana"], ["Luis", "Lucho"]] };
const vacio = leerEditorial(undefined), reglas = new Map(reglasDe(es).map((r) => [r.id, r]));
const ver = (html: string, e: Editorial = vacio, d: Partial<DatosRevision> = {}, id = "a") => visibles(revisarCapitulo(cap(id, html), es, { ...D, grafias: e.grafias, numeros: e.numeros, ...d }), reglas, e);
const de = (hs: HallazgoEd[], regla: string) => hs.filter((h) => h.regla === regla);

assert.deepEqual(leerEditorial({ editorial: { ignorados: 3, gravedad: { x: "enorme" }, grafias: [null, { id: "1", de: "" }], numeros: 7, perfil: { actual: "z", propios: [1] }, notas: 2 } }), vacio, "a damaged configuration does not fail");
for (const l of [es, en, it]) { const ids = reglasDe(l).map((r) => r.id); assert.equal(new Set(ids).size, ids.length, "one rule for each id"); }

// Each finding has the place, the text, the pass and what a fix needs
const H = "<p>Caminó <b>lentamente</b>. Salió de de casa...</p><p>Quizás volvió.</p>";
{
  const x = de(ver(H), "ED-ADVERBIO")[0];
  assert.deepEqual([x.escenaId, x.bloque, x.cita, x.antes, x.despues, x.gravedad, x.clave], ["a", 0, "lentamente", "Caminó ", ". Salió de de casa...", "baja", "ED-ADVERBIO@1:a:lentamente"], "the key of 2.x");
  assert.deepEqual(de(ver(H), "palabra-doble").map((h) => [h.cita, h.sug]), [["de de", ["de"]]]);
  assert.deepEqual(ver("<pre>Salió de de casa</pre>"), [], "code is not text to correct");
  assert.equal(de(ver('<p>Salió <ins data-r="1">de</ins> <del data-r="2">de </del>casa.</p>'), "palabra-doble").length, 0, "a deleted text does not count");
  const [html] = editar(H, (_, n) => seguras(ver(H)).filter((h) => h.bloque === n).map((h) => ({ ini: h.from, fin: h.to, por: h.sug![0] })));
  assert.equal(html, "<p>Caminó <b>lentamente</b>. Salió de de casa…</p><p>Quizás volvió.</p>", "only the safe fixes, and the tags stay");
}
// Structure: it compares the chapters
{
  const largo = "Este es un párrafo suficientemente largo como para que nadie lo escriba dos veces igual sin querer, y sin embargo aquí está otra vez.";
  const caps = [cap("a", `<p>Caminó.</p><p>${largo}</p>`), cap("c", `<p>${largo}</p>`), cap("v", "")];
  assert.deepEqual(estructura(caps.map((c) => ({ id: c.id, r: resumir(c) }))).map((h) => [h.regla, h.escenaId, h.bloque]), [["ED-REPETIDO", "c", 0], ["ED-VACIO", "v", 0]]);
}
// Ignore: here, in the chapter, in the work. It stays after a change in another part, and comes back with a new version of the rule
{
  const dos = "<p>Caminó lentamente. Luego comió lentamente.</p>", r = reglas.get("ED-ADVERBIO")!, hs = de(ver(dos), r.id), n = (e: Editorial, html = dos, id = "a") => de(ver(html, e, {}, id), r.id).length;
  assert.deepEqual(hs.map((h) => h.clave), ["ED-ADVERBIO@1:a:lentamente", "ED-ADVERBIO@1:a:lentamente#2"]);
  const con = (donde: "aqui" | "capitulo" | "obra") => ignorar(vacio, claveDe(r, hs[0], donde));
  assert.deepEqual([n(con("aqui")), n(con("capitulo")), n(con("capitulo"), dos, "b"), n(con("obra"), dos.replace("Caminó lentamente", "Lentamente"), "b")], [1, 0, 2, 0]);
  assert.equal(n(con("aqui"), "<p>Nuevo comienzo.</p><p>Caminó lentamente.</p>"), 0);
  const antes = con("obra");
  r.version++;
  assert.equal(n(antes), 2, "a rule that changed shows its findings again");
  r.version--;
}
// UNI-06: the data of the tool «Mesa de edición». What was ignored there stays ignored, with the old id of the rule and with a thin space
{
  const viejos = ["a|lint-adverbio|Caminó |lentamente", "a|haber-si|Salió |haber si", "a|repeticion|lla y otra |puerta"], ext = { otra: 1, editorial: { ignorados: ["k"], apagadas: ["ED-VAGO"] }, edicion: { ignorados: viejos, hechos: ["b:estructura:0"], notas: { "b:linea": "ojo" } } }, copia = structuredClone(ext);
  const r = absorberMesa(ext, "2026-12-23T00:00:00Z"), e = leerEditorial(r);
  assert.deepEqual(ext, copia, "the input does not change");
  assert.ok(!("edicion" in r) && r.otra === 1 && r.migrado.edicion === "2026-12-23T00:00:00Z");
  assert.deepEqual([r.legado.edicion, e.hechos, e.notas, e.apagadas, e.ignorados], [copia.edicion, ["b:estructura:0"], { "b:linea": "ojo" }, ["ED-VAGO"], ["k", ...viejos]]);
  assert.equal(absorberMesa(r, "otra"), r, "the second time does nothing");
  for (const [html, regla] of [["<p>Caminó lentamente.</p>", "ED-ADVERBIO"], ["<p>Salió haber si llega.</p>", "a-ver"], ["<p>La silla y otra silla más: ni la silla y otra&nbsp;puerta, ni esa puerta.</p>", "ninguna"]]) assert.equal(de(ver(html, e), regla).length, 0, html);
  assert.equal(de(ver("<p>Salió haber si llega.</p>"), "a-ver").length, 1);
}
// The style sheet: spellings, capitals and numbers
{
  const e = anadirGrafia(anadirGrafia(vacio, "quizás", "quizá"), "reino", "Reino");
  assert.deepEqual(de(ver("<p>Quizás el reino caiga. El Reino, quizá. ¿Reino? QUIZÁS.</p>", e), "ED-GRAFIA").map((h) => [h.cita, h.sug]), [["Quizás", ["Quizá"]], ["reino", ["Reino"]], ["QUIZÁS", ["Quizá"]]]);
  assert.deepEqual(de(ver("<p>Estado y estado. —Estado.</p>", anadirGrafia(vacio, "Estado", "estado")), "ED-GRAFIA"), [], "a capital that starts a sentence is correct");
  assert.equal(anadirGrafia(e, "Quizás", "tal vez").grafias.length, 2, "one form for each spelling");
  const n = (t: string) => de(ver(`<p>${t}</p>`, { ...vacio, numeros: 10 }), "ED-NUMERO").map((h) => h.cita);
  assert.deepEqual(n("Vio 3 barcos y 12 botes."), ["3"]);
  for (const t of ["Capítulo 3.", "El 3 de mayo.", "A las 9:30 h.", "Costó 4,5 €.", "Un 5 % menos.", "La página 7.", "En 1905.", "La A-6."]) assert.deepEqual(n(t), [], t);
}
// Profiles: a change belongs to the profile that is on, and nothing is lost when the writer changes it
{
  const r = (id: string) => reglas.get(id)!, on = (e: Editorial, id: string) => gravedadDe(r(id), e);
  const b = elegirPerfil(alternar(vacio, r("ED-VAGO")), "borrador");
  assert.deepEqual([on(b, "tu-tilde"), on(b, "ED-ADVERBIO"), on(b, "comillas"), on(b, "ED-VAGO")], ["alta", null, null, null]);
  const c = alternar(b, r("ED-ADVERBIO"));
  assert.equal(on(c, "ED-ADVERBIO"), "baja", "a rule that the profile has off can be on");
  const n = elegirPerfil(c, "narrativa");
  assert.deepEqual([on(n, "ED-VAGO"), on(n, "ED-ADVERBIO"), on(elegirPerfil(n, "borrador"), "ED-ADVERBIO"), on(alternar(n, r("ED-VAGO")), "ED-VAGO")], [null, "baja", "baja", "baja"]);
  const m = crearPerfil(c, " Mío ", "m"), m2 = alternar(m, r("tu-tilde"));
  assert.deepEqual([m.perfil.propios, on(m, "ED-ADVERBIO"), on(m2, "tu-tilde"), on(elegirPerfil(m2, "borrador"), "tu-tilde")], [[{ id: "m", nombre: "Mío", base: "borrador" }], "baja", null, "alta"]);
  assert.deepEqual(leerEditorial({ editorial: JSON.parse(JSON.stringify(m2)) }), m2, "it is the same after a save");
  const sin = borrarPerfil(m2, "m");
  assert.deepEqual([sin.perfil.actual, sin.perfil.propios, "m" in sin.perfil.guardados, on(sin, "tu-tilde")], ["borrador", [], false, "alta"]);
  for (const id in INTEGRADOS) assert.ok([...reglas.values()].some((x) => INTEGRADOS[id](x)), id);
  assert.equal(gravedadDe(r("filtro"), elegirPerfil(vacio, "academico")), null);
}
// The scene rules know the cuts of the chapter, and other languages have only what is theirs
{
  const dentro = "<p>Ana pensó en irse.</p>", otro = "<p>Lucho sintió frío.</p>";
  assert.deepEqual(de(ver(dentro + otro), "cabeza").map((h) => [h.bloque, h.cita]), [[1, "Lucho sintió"]]);
  assert.deepEqual(de(ver(`${dentro}<hr data-escena="s">${otro}`), "cabeza"), []);
  assert.deepEqual([...new Set(revisarCapitulo(cap("a", "<p>Camminò lentamente. Uscì di di casa .</p>"), it, { ...D, lang: "it" }).map((h) => h.regla))], ["palabra-doble", "ED-TIPOGRAFIA"]);
  assert.ok(!reglasDe(it).some((x) => x.id === "tiempo") && reglasDe(en).some((x) => x.id === "tiempo"));
}
console.log("pasadas ok");
