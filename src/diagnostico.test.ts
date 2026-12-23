// Ejecutar: node src/diagnostico.test.ts
import assert from "node:assert/strict";
import { anotar, borrarSucesos, comoTexto, limpiar, sucesos } from "./diagnostico.ts";

anotar("sin-almacen", new Error("x")); // sin localStorage no lanza
const datos = new Map<string, string>();
Object.defineProperty(globalThis, "localStorage", { configurable: true, value: { getItem: (k: string) => datos.get(k) ?? null, setItem: (k: string, v: string) => void datos.set(k, v) } });

// Nada del usuario entra en el registro: texto, títulos, nombres ni rutas.
const secreto = /Ana|Había|casa|novela|persona|hola/i;
for (const m of [
  "failed to open file at path: C:\\Users\\persona\\Mi novela.shks with error: denied", "ENOENT: open '/home/ana/Mi novela.shks'", "open \\\\nas\\Ana\\novela.shks",
  "GET https://ejemplo.com/Ana/novela falló", "No existe «La casa de Ana»", "Ya existe “La casa”", "Cannot read properties of undefined (reading 'Ana')", "no hay 'La casa de Ana' ni 'Había'",
]) assert.doesNotMatch(limpiar(m), secreto, m);
for (const roto of ["Había una vez", '{"a": "Ana dijo "hola" y se fue"}', "'Ana'"]) {
  try { JSON.parse(roto); assert.fail("debía fallar"); } catch (e: any) { assert.equal(e.name, "SyntaxError"); assert.doesNotMatch(limpiar(e.message), secreto, e.message); }
}
assert.equal(limpiar("Cannot read properties of null (reading 'trim')"), "Cannot read properties of null (reading 'trim')", "lo útil se queda");

try { (null as any).trim(); } catch (e) { anotar("prueba", e); }
assert.match(sucesos()[0].mensaje, /^TypeError: .*\(reading 'trim'\) \(diagnostico\.test\.ts:\d+:\d+\)$/);
anotar("selector", Object.assign(new Error("x"), { name: "AbortError" }));
anotar("tauri", "failed to write C:\\Users\\persona\\x.shks"); // Tauri rechaza con un texto, no con un Error
anotar("nada", undefined);
assert.deepEqual(sucesos().map((s) => s.origen), ["prueba", "tauri", "nada"], "una cancelación no es un fallo");
for (let i = 0; i < 5; i++) anotar("guardar", new Error("lleno"));
assert.equal(sucesos().length, 4, "un fallo seguido de sí mismo se guarda una vez");
for (let i = 0; i < 300; i++) anotar(`o${i}`, "x");
assert.equal(sucesos().length, 200);
assert.equal(sucesos()[199].origen, "o299");
assert.equal(comoTexto(sucesos()).split("\n").length, 200);
datos.set("shakes.diagnostico", "{roto");
assert.deepEqual(sucesos(), []);
borrarSucesos();
assert.deepEqual(sucesos(), []);
console.log("diagnostico ok");
