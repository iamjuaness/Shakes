// Run: node src/diccionario.test.ts
import assert from "node:assert/strict";
import { alCambiar, aTexto, aprender, cargarDiccionario, deTexto, leerDiccionario, ponerPropias, propias, sumarDiccionario } from "./diccionario.ts";

let guardado: unknown, avisos = 0;
const almacen = (viejas = {}) => ({ leer: async () => guardado, cambiar: async (f: (v: unknown) => object) => { guardado = f(guardado); }, viejas: () => viejas });
alCambiar(() => avisos++);

await cargarDiccionario(almacen({ es: ["Zorro", "árbol", "zorro"], en: [] }));
assert.deepEqual([propias("es"), propias("fr"), guardado], [["árbol", "zorro"], [], { es: ["árbol", "zorro"] }], "the words of 2.x go to the new place");
await aprender("es", "Brillax");
assert.deepEqual([propias("es"), avisos], [["árbol", "brillax", "zorro"], 3]);
await ponerPropias("es", ["zorro"]);
await cargarDiccionario(almacen({ es: ["árbol"] }));
assert.deepEqual(leerDiccionario(), { es: ["zorro"] }, "a word that the writer deleted does not come back");

guardado = { es: ["zorro", "deotra"] }; // another window
await aprender("es", "mía");
assert.deepEqual(guardado, { es: ["deotra", "mía", "zorro"] }, "the words of the other window stay");
await sumarDiccionario({ fr: ["Mot"], de: [], xx: "roto" as never });
assert.deepEqual([propias("fr"), "de" in leerDiccionario()], [["mot"], false]);
guardado = "roto";
await cargarDiccionario(almacen());
assert.deepEqual(leerDiccionario(), {});

assert.deepEqual(deTexto("\ufeff# mine\r\nZorro\r\n\r\n  árbol \nzorro"), ["árbol", "zorro"]);
assert.deepEqual([aTexto(["a", "b"]), aTexto([]), deTexto(aTexto(["a", "b"]))], ["a\nb\n", "", ["a", "b"]]);
console.log("diccionario ok");
