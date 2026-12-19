import assert from "node:assert/strict";
import { copiaEn, esperaAutoguardado, guardador, nombreCopia } from "./guardado.ts";
import { newProject, snapshot } from "./tree.ts";

const disco = () => {
  const a = { texto: "", m: 100 };
  const h = {
    getFile: async () => ({ lastModified: a.m }),
    createWritable: async () => { let t = ""; return { write: async (x: string) => { t += x; }, close: async () => { a.texto = t; a.m++; } }; },
  };
  return { a, h };
};
const p = newProject("book", "Mi: libro", undefined, "es");
const revs = { m: new Map<string, unknown>(), get: async (k: string) => revs.m.get(k), set: async (k: string, v: unknown) => { revs.m.set(k, v); } };

const { a, h } = disco();
const anotadas: unknown[] = [];
const g = guardador(h, undefined, (m) => anotadas.push(m));
// dos escrituras seguidas no se ven una a otra como cambio externo
assert.deepEqual(await Promise.all([g.guardar(p), g.guardar(p)]), [true, true]);
assert.deepEqual(anotadas, [101, 102]);
a.m = 500; a.texto = "otro equipo";
assert.equal(await g.guardar(p), false, "cambió fuera: no se pisa");
assert.equal(a.texto, "otro equipo");
assert.equal(await g.guardar(p, true), true);
assert.equal(await g.guardar(p), true, "tras forzar vuelve a la normalidad");

// al reabrir la app: la fecha de la sesión anterior no coincide
const d2 = disco();
assert.equal(await guardador(d2.h, Promise.resolve(7)).guardar(p), false);

assert.equal(nombreCopia("Mi: libro", "2026-11-27"), "Mi libro 2026-11-27.shks");
const escritos = new Map<string, ReturnType<typeof disco>>();
const dir = { getFileHandle: async (n: string) => { if (!escritos.has(n)) escritos.set(n, disco()); return escritos.get(n)!.h; } };
await copiaEn(dir, p, "2026-11-27");
await copiaEn(dir, p, "2026-11-27");
assert.equal(escritos.size, 1);
assert.match(escritos.get("Mi libro 2026-11-27.shks")!.a.texto, /"title":"Mi: libro"/);

// con almacén: el archivo no lleva versiones, el almacén sí, y la revisión sube
const d3 = disco();
const pv = snapshot(p, "copia");
const g3 = guardador(d3.h, undefined, undefined, revs);
assert.equal(await g3.guardar(pv), true);
assert.ok(!("versions" in JSON.parse(d3.a.texto)));
assert.equal((revs.m.get("rev:" + p.file!.projectId) as unknown[]).length, 1);
assert.equal(JSON.parse(d3.a.texto).revision, 1);
await g3.guardar(pv);
assert.equal(JSON.parse(d3.a.texto).revision, 2);
// si el almacén falla, el archivo no se toca
const roto = guardador(d3.h, undefined, undefined, { get: async () => undefined, set: async () => { throw new Error("sin espacio"); } });
const antes = d3.a.texto;
await assert.rejects(roto.guardar(snapshot(pv, "otra")), /sin espacio/);
assert.equal(d3.a.texto, antes);
// tope de 3 s: seguir escribiendo no aplaza el guardado para siempre
assert.equal(esperaAutoguardado(1000, 1000), 600);
assert.equal(esperaAutoguardado(1000, 3700), 300);
assert.equal(esperaAutoguardado(1000, 4000), 0);
assert.equal(esperaAutoguardado(1000, 9000), 0);
console.log("guardado ok");
