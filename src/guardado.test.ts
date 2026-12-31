import assert from "node:assert/strict";
import { copiaEn, escribirHistorial, esperaAutoguardado, guardador, leerHistorial, nombreCopia, podarCopias, sobran, ultimaCopia, type Marca } from "./guardado.ts";
import { leerProyecto, leerVersiones } from "./core/format/archivo.ts";
import { newProject, snapshot } from "./tree.ts";

const disco = () => {
  const a: { texto: string; m?: number } = { texto: "", m: 100 };
  const h = {
    getFile: async () => ({ lastModified: a.m, text: async () => a.texto }),
    createWritable: async () => { let t = ""; return { write: async (x: string) => { t += x; }, close: async () => { a.texto = t; if (a.m !== undefined) a.m++; } }; },
  };
  return { a, h };
};
const p = newProject("book", "Mi: libro", undefined, "es");
const revs = { m: new Map<string, unknown>(), get: async (k: string) => revs.m.get(k), set: async (k: string, v: unknown) => { revs.m.set(k, v); } };

const { a, h } = disco();
const anotadas: (number | undefined)[] = [];
const g = guardador(h, undefined, (m) => anotadas.push(m.m));
// dos escrituras seguidas no se ven una a otra como cambio externo
assert.deepEqual(await Promise.all([g.guardar(p), g.guardar(p)]), [true, true]);
assert.deepEqual(anotadas, [100, 100, 101, 101, 102]); // la primera es la marca al abrir; antes de cada escritura se anota lo que se va a escribir
a.m = 500; a.texto = "otro equipo";
assert.equal(await g.guardar(p), false, "cambió fuera: no se pisa");
assert.equal(a.texto, "otro equipo");
assert.equal(await g.guardar(p, true), true);
assert.equal(await g.guardar(p), true, "tras forzar vuelve a la normalidad");

// al reabrir la app: la fecha de la sesión anterior no coincide
const d2 = disco();
assert.equal(await guardador(d2.h, Promise.resolve({ m: 7 })).guardar(p), false);

// solo cambió la fecha (nube, antivirus): el contenido es el mismo y no hay conflicto
const d4 = disco();
const g4 = guardador(d4.h);
assert.equal(await g4.guardar(p), true);
d4.a.m = 900;
assert.equal(await g4.guardar(p), true, "misma huella: no es un cambio externo");
// un sistema sin fechas también detecta el cambio, por el contenido
const d5 = disco();
d5.a.m = undefined;
const g5 = guardador(d5.h);
assert.equal(await g5.guardar(p), true);
assert.equal(await g5.guardar(p), true);
d5.a.texto = "otro equipo";
assert.equal(await g5.guardar(p), false, "sin fecha: decide el contenido");
// el archivo cambia después de abrirlo y antes del primer guardado
const d6 = disco();
let abierto: () => void = () => {};
const listo = new Promise<void>((r) => { abierto = r; });
const g6 = guardador(d6.h, undefined, () => abierto());
await listo;
d6.a.m = 300; d6.a.texto = "otro equipo";
assert.equal(await g6.guardar(p), false, "cambio entre abrir y el primer guardado");

assert.equal(nombreCopia("Mi: libro", "2026-11-27"), "Mi libro 2026-11-27.shks");
const escritos = new Map<string, ReturnType<typeof disco>>();
const dir = {
  getFileHandle: async (n: string, o?: { create?: boolean }) => { if (!escritos.has(n)) { if (!o?.create) throw new DOMException("", "NotFoundError"); escritos.set(n, disco()); } return escritos.get(n)!.h; },
  removeEntry: async (n: string) => { escritos.delete(n); },
  async *values() { for (const name of escritos.keys()) yield { kind: "file", name }; },
};
await copiaEn(dir, p, "2026-11-27");
await copiaEn(dir, p, "2026-11-27");
assert.equal(escritos.size, 1);
assert.match(escritos.get("Mi libro 2026-11-27.shks")!.a.texto, /"title":"Mi: libro"/);
// otro proyecto con el mismo título no pisa esa copia
const gemelo = newProject("book", "Mi: libro", undefined, "es"), marca = gemelo.file!.projectId.slice(0, 8);
await copiaEn(dir, gemelo, "2026-11-27");
assert.deepEqual([...escritos.keys()], ["Mi libro 2026-11-27.shks", `Mi libro ${marca} 2026-11-27.shks`]);
assert.equal((await ultimaCopia(dir, "Mi: libro", gemelo.file!.projectId))?.nombre, `Mi libro ${marca} 2026-11-27.shks`);
assert.equal(await ultimaCopia(dir, "Mi: libro", "otro"), null);

// límite de copias: 30 días y una por mes; solo se borran las de este proyecto con el nombre exacto
assert.deepEqual(sobran(["2026-12-20", "2026-11-22", "2026-11-20", "2026-11-19", "2026-10-31", "2026-10-02"], "2026-12-21"), ["2026-11-19", "2026-10-02"]);
for (const dia of ["2026-08-30", "2026-08-02", "2026-08-01"]) await copiaEn(dir, p, dia);
await copiaEn(dir, gemelo, "2026-08-03");
escritos.set("Mi libro final 2026-08-01.shks", disco()); // del usuario
escritos.set("Mi libro 2026-07-01.shks", disco()); // con ese nombre, pero no es una copia de Shakes
assert.equal(await podarCopias(dir, p, "2026-11-28"), 2);
assert.deepEqual([...escritos.keys()].sort(), ["Mi libro 2026-07-01.shks", "Mi libro 2026-08-03.shks", "Mi libro 2026-08-30.shks", "Mi libro 2026-11-27.shks", `Mi libro ${marca} 2026-11-27.shks`, "Mi libro final 2026-08-01.shks"].sort());

// historial junto al archivo
{
  let b: Uint8Array | null = null;
  const archivo = { leer: async () => b, escribir: async (x: Uint8Array) => { b = x; } }, v = snapshot(p, "copia").versions;
  assert.deepEqual(await leerHistorial(archivo, "x"), [], "sin archivo no hay error");
  await escribirHistorial(archivo, "x", v);
  assert.deepEqual((await leerHistorial(archivo, "x")).map((y) => y.id), v.map((y) => y.id));
  assert.deepEqual(await leerHistorial(archivo, "otro"), [], "el de otro proyecto no se mezcla");
  b = new Uint8Array([1, 2, 3]);
  await assert.rejects(leerHistorial(archivo, "x"));
}

// con almacén: el archivo no lleva versiones, el almacén sí, y la revisión sube
const d3 = disco();
const pv = snapshot(p, "copia");
const g3 = guardador(d3.h, undefined, undefined, revs);
assert.equal(await g3.guardar(pv), true);
assert.ok(!("versions" in JSON.parse(d3.a.texto)));
assert.equal((await leerVersiones(revs, p.file!.projectId)).length, 1);
assert.equal(JSON.parse(d3.a.texto).revision, 1);
await g3.guardar(pv);
assert.equal(JSON.parse(d3.a.texto).revision, 2);
{ // D2: if the store has no space, the file gets the text and the versions. When the store works again, the versions go back to it.
  let lleno = true;
  const m = new Map<string, unknown>(), otra = snapshot(pv, "otra"), g = guardador(d3.h, undefined, undefined, { get: async (k) => m.get(k), set: async (k, v) => { if (lleno) throw new Error("sin espacio"); m.set(k, v); } });
  assert.equal(await g.guardar(otra), true);
  const r = await leerProyecto(d3.a.texto);
  assert.deepEqual(r.ok && r.value.project.versions.map((v) => v.id), otra.versions.map((v) => v.id));
  lleno = false;
  assert.equal(await g.guardar(otra), true);
  assert.ok(!("versions" in JSON.parse(d3.a.texto)) && m.size === 1);
}
{ // D5: a file that cannot be read now is not a file that does not exist
  const error = (n: string) => async () => { throw new DOMException("", n); }, d = disco(), g = guardador(d.h), leer = d.h.getFile;
  await g.guardar(p);
  d.a.m = 900; d.a.texto = "otro equipo";
  d.h.getFile = error("NotReadableError");
  await assert.rejects(g.guardar(p), { name: "NotReadableError" });
  assert.equal(d.a.texto, "otro equipo");
  d.h.getFile = leer;
  assert.equal(await g.guardar(p), false, "the next save sees the change");
  d.h.getFile = error("NotFoundError");
  assert.equal(await g.guardar(p), true, "the user deleted the file: the app writes it again");
  assert.notEqual(d.a.texto, "otro equipo");
  // It could not be read when it opened: the app does not know what it had
  const e = disco(), bien = e.h.getFile;
  e.a.texto = "otro equipo";
  e.h.getFile = error("NotReadableError");
  const g2 = guardador(e.h);
  await new Promise((r) => setTimeout(r, 5));
  e.h.getFile = bien;
  assert.equal(await g2.guardar(p), false);
  // The copy of a file of an older format needs its text
  const v = disco(), g3 = guardador(v.h, undefined, undefined, undefined, async () => {}), lee = v.h.getFile;
  let n = 0;
  v.h.getFile = async () => { if (++n > 2) throw new DOMException("", "NotReadableError"); return lee(); };
  await assert.rejects(g3.guardar(p), { name: "NotReadableError" });
  assert.equal(v.a.texto, "");
}
{ // D12: the app closes after the file is written and before its mark is saved. That is not a change from outside.
  const d = disco();
  let marca: Marca | undefined, cerrada = false;
  const g = guardador(d.h, undefined, async (m) => { if (!cerrada) marca = m; });
  await g.guardar(p);
  const abrir = d.h.createWritable;
  d.h.createWritable = async () => { const w = await abrir(); return { ...w, close: async () => { await w.close(); cerrada = true; } }; };
  await g.guardar({ ...p, goal: 5 });
  d.h.createWritable = abrir;
  assert.equal(await guardador(d.h, marca).guardar(p), true);
  d.a.m = 900; d.a.texto = "otro equipo";
  assert.equal(await guardador(d.h, marca).guardar(p), false, "a real change is still a change");
}
// tope de 3 s: seguir escribiendo no aplaza el guardado para siempre
assert.equal(esperaAutoguardado(1000, 1000), 600);
assert.equal(esperaAutoguardado(1000, 3700), 300);
assert.equal(esperaAutoguardado(1000, 4000), 0);
assert.equal(esperaAutoguardado(1000, 9000), 0);
console.log("guardado ok");
