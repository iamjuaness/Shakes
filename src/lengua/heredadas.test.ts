// What the retired tools found (UNI-05, UNI-06), the review finds. The cases are the ones of the 2.x. A rule keeps its old names in `viejas`.
// Run: node src/lengua/heredadas.test.ts
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { bloquesDe, editar } from "../bloques.ts";
import { leerEditorial, reglasDe, revisarCapitulo, seguras, visibles } from "../pasadas.ts";
import { cargarLengua, ponerLector } from "./idiomas.ts";
import { revisarEscena, separar, voces } from "./narracion.ts";

ponerLector(async (i) => new Uint8Array(readFileSync(new URL(`../../public/lexico-${i}.bin`, import.meta.url))));
const lenguas = new Map(await Promise.all(["es", "en", "fr", "de"].map(async (l) => [l, await cargarLengua(l)] as const)));
const de = (html: string, lang = "es", personajes: string[][] = []) => {
  const l = lenguas.get(lang)!, reglas = new Map(reglasDe(l).map((r) => [r.id, r]));
  return visibles(revisarCapitulo({ id: "x", content: html.startsWith("<") ? html : `<p>${html}</p>` }, l, { lang, grafias: [], numeros: 0, personajes }), reglas, leerEditorial(undefined)).map((h) => ({ ...h, nombres: [h.regla, ...(reglas.get(h.regla)!.viejas ?? [])], familia: reglas.get(h.regla)!.familia }));
};
const hay = (html: string, regla: string, lang?: string) => de(html, lang).some((h) => h.nombres.includes(regla));
// Puts the safe fixes, and then the ones that they uncover.
const corregir = (html: string) => { let n = 0; for (let k = 0; k < 3; k++) { const s = seguras(de(html)), r = editar(html, (_, b) => s.filter((h) => h.bloque === b).map((h) => ({ ini: h.from, fin: h.to, por: h.sug![0] }))); if (!r[1]) break; html = r[0]; n += r[1]; } return { html, n }; };

{
  const sucio = '<p>- Hola. —Dijo Ana,mirando "la casa".</p><p>Habían muchos perros...</p>', r = corregir(sucio);
  assert.equal(r.html, "<p>—Hola —dijo Ana, mirando «la casa».</p><p>Habían muchos perros…</p>", "only the safe ones: the writer decides on the grammar");
  assert.equal(corregir(r.html).n, 0);
  assert.equal(corregir("<p>—No sé —dijo—. Ya veremos.</p><p>El 3,5 y la web a.b.com</p>").n, 0);
  assert.equal(corregir("<p>Es para mi.</p><p>Si tu quieres.</p>").html, "<p>Es para mí.</p><p>Si tú quieres.</p>");
  const largo = sucio + "<p>Ana estaba triste y vio que llovía, logrando mojarse. —¡Fuera! —espetó.</p>";
  for (const x of ["habian", "emocion", "filtro", "gerundio", "acotacion-recargada", "raya-inicio"]) assert.ok(hay(largo, x), x);
  for (const x of ["habian", "filtro", "concordancia"]) assert.ok(!hay(largo, x, "en"), `${x}: not in English`);
  assert.deepEqual(bloquesDe(largo).length, 3);
}
for (const mal of ["Compró un casa.", "Tenía una perro.", "Miró este ventanas.", "Hablaban de los casas."]) assert.ok(de(mal).some((h) => h.familia === "determinante"), mal);
for (const bien of ["El agua fría del río.", "Un día en el mapa de la ciudad.", "La mano, la foto y un artista.", "Este sistema de la canción y las ciudades.", "La miraba y los tomaba de la mano.", "Un poco de la otra parte, con la mañana.", "Una vez, al final del camino, en esta casa."]) assert.deepEqual(de(bien).filter((h) => h.gravedad === "alta"), [], bien);
assert.ok(de("Ellos tiene miedo.").some((h) => h.familia === "sujeto" && h.sug?.some((s) => /tienen/.test(s))));
for (const r of ["tu-tilde", "mi-tilde", "si-tilde", "interrogativo", "se-tilde"]) assert.ok(hay("Si tu quieres, es para mi. Claro que si. ¿Que haces? No se.", r), r);
assert.deepEqual(de("Ayer le vi en la plaza.").find((h) => h.nombres.includes("leismo"))!.sug, ["lo vi", "la vi"]);
assert.ok(!hay("Le vio la cara.", "leismo") && hay("La dije que no.", "laismo"));
for (const [mal, regla] of [["I could of done it.", "en-of"], ["It was more then enough.", "en-than"], ["She saw a owl.", "en-an"], ["The the end.", "palabra-doble"], ["He walked really slowly.", "en-flojas"]]) assert.ok(hay(mal, regla, "en"), mal);
assert.ok(!hay("A university and a one-off.", "en-an", "en"));
assert.ok(hay("Le chat chat dort.", "palabra-doble", "fr") && !hay("Quoi ? Rien !", "espacio-signo", "fr") && hay("Er kam , sah und ging.", "espacio-signo", "de"));

// Point of view, tense and voices
{
  assert.equal(separar("—Hola —dijo Ana—. Adiós.").dialogo.trim().replace(/\s+/g, " "), "Hola . Adiós.");
  const escena = (ps: string[], nombres: string[][] = []) => revisarEscena(ps.map((texto, bloque) => ({ texto, bloque })), "es", nombres).map((a) => a.regla);
  const base = ["Ella entró y miró la sala. Estaba vacía, como siempre había estado.", "Su hermano llegó tarde y dejó sus cosas. Ellos se sentaron y hablaron."], dos = [["Ana"], ["Luis"]];
  assert.deepEqual(escena(base), []);
  assert.ok(escena([...base, "Nadie dice nada y todos miran el reloj."]).includes("tiempo"));
  assert.ok(escena([...base, "Yo me levanté y recogí mis llaves."]).includes("narrador"));
  assert.deepEqual(escena([...base, "—Yo me voy, es mi turno —dijo."]), [], "the dialogue does not count");
  assert.ok(escena(["Ana pensó en su madre.", "Luis recordó aquel verano."], dos).includes("cabeza"));
  assert.deepEqual(escena(["Ana pensó en su madre.", "Ana recordó aquel verano."], dos), []);
  assert.ok(!de("<p>Ana pensó en ella.</p><hr><p>Luis recordó algo.</p>", "es", dos).some((h) => h.regla === "cabeza"), "another scene can have another character");
  const v = voces(["—¿Vienes? —preguntó Ana.", "—No puedo, de verdad que no puedo —dijo Luis.", "—¡Anda! —insistió Ana.", "—Nada.", "No hay diálogo."], dos);
  assert.deepEqual(v.voces.map((x) => [x.nombre, x.intervenciones]), [["Luis", 1], ["Ana", 2]]);
  assert.deepEqual([v.sinAtribuir, v.voces[1].preguntas], [1, 50]);
}
console.log("reglas heredadas ok");
