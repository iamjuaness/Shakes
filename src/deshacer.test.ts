// Ejecutar: node src/deshacer.test.ts
import assert from "node:assert/strict";
import { TOPE, anotarPaso, aplicar, pilaVacia } from "./deshacer.ts";
import { destinoDe, dividir, moverTramo, moverVarios, unir } from "./estructura.ts";
import { addChild, find, remove, replaceAll, scenes, shift, update, type Node } from "./tree.ts";

const move = (r: Node, id: string, a: string) => { const d = destinoDe(r, [id], a, "dentro") ?? destinoDe(r, [id], a, "antes"); return d ? moverVarios(r, [id], d) : r; };
const cap = (id: string): Node => ({ id, kind: "chapter", title: id, content: `<p>texto ${id}</p>`, children: [] });
const libro: Node = { id: "B", kind: "book", title: "Libro", children: [{ id: "P1", kind: "part", title: "P1", children: [cap("a"), cap("b")] }, { id: "P2", kind: "part", title: "P2", children: [cap("c")] }] };
const orden = (n: Node) => scenes(n).map((s) => s.scene.id).join("");
const escribir = (n: Node, id: string, html: string) => update(n, id, (x) => ({ ...x, content: html }));

// Borrar, mover, subir, renombrar y cambiar el estado: vuelve la estructura y se queda el texto escrito después
for (const [nombre, f] of Object.entries<(n: Node) => Node>({
  borrar: (n) => remove(n, "b"), mover: (n) => move(n, "a", "P2"), subir: (n) => shift(n, "b", -1),
  renombrar: (n) => update(n, "a", (x) => ({ ...x, title: "otro" })), estado: (n) => update(n, "a", (x) => ({ ...x, status: "final" })),
})) {
  const despues = f(libro), luego = escribir(despues, "c", "<p>escrito después</p>");
  const r = aplicar(luego, despues, libro)!;
  assert.deepEqual(r.book, escribir(libro, "c", "<p>escrito después</p>"), nombre);
  assert.deepEqual(r.caidos, []);
  const otra = aplicar(r.book, libro, despues)!; // rehacer
  assert.deepEqual(otra.book, luego, "rehacer " + nombre);
  assert.equal(otra.caidos.length, nombre === "borrar" ? 1 : 0, "lo que se vuelve a borrar cae a la papelera");
}

// Un título cambiado después de mover no se pierde al deshacer el movimiento
const movido = move(libro, "a", "P2"), titulado = update(movido, "a", (x) => ({ ...x, title: "Nuevo título" }));
assert.equal(find(aplicar(titulado, movido, libro)!.book, "a")!.title, "Nuevo título");

// Añadir: sin escribir en él, desaparece; con texto escrito después, se queda
const [mas, hijo] = addChild(libro, "P1");
assert.equal(orden(aplicar(mas, libro, libro)!.book).length, orden(mas).length, "lo que no es de la operación se queda");
assert.equal(orden(aplicar(mas, mas, libro)!.book), "abc");
const r = aplicar(escribir(mas, hijo!.id, "<p>nuevo</p>"), mas, libro)!;
assert.equal(find(r.book, hijo!.id)!.content, "<p>nuevo</p>");
assert.deepEqual(r.caidos, []);

// Rehacer un borrado de un capítulo que se ha seguido escribiendo no lo borra
const sin = remove(libro, "b"), vuelto = escribir(aplicar(sin, sin, libro)!.book, "b", "<p>más texto</p>");
assert.equal(find(aplicar(vuelto, libro, sin)!.book, "b")!.content, "<p>más texto</p>");

// Operaciones que cambian texto: se deshacen solo si nadie ha vuelto a tocarlo
const [cambiado] = replaceAll(libro, "texto", "prosa");
assert.deepEqual(aplicar(cambiado, cambiado, libro)!.book, libro);
assert.equal(aplicar(escribir(cambiado, "a", "<p>otra cosa</p>"), cambiado, libro), null);

// Un capítulo creado después dentro de una parte que se deshace no se pierde
const [conParte, parte] = addChild(libro, "B", "part"), [dentro, nuevo] = addChild(conParte, parte!.id);
const q = aplicar(escribir(dentro, nuevo!.id, "<p>x</p>"), conParte, libro)!;
assert.equal(find(q.book, nuevo!.id)!.content, "<p>x</p>");
assert.equal(new Set(scenes(q.book).map((s) => s.scene.id)).size, 4);

// The text goes from one chapter to another: undo puts it back, and never leaves it in two places or in the trash
{
  const [dividido, mitad] = dividir(libro, "a", "<p>texto</p>", "<p>a</p>");
  assert.deepEqual(aplicar(dividido, dividido, libro, true), { book: libro, caidos: [] });
  assert.equal(aplicar(escribir(dividido, mitad!.id, "<p>a y más</p>"), dividido, libro, true), null, "the new chapter has new text");
  assert.equal(aplicar(escribir(dividido, "a", "<p>x</p>"), dividido, libro, true), null);
  const junto = unir(libro, "a");
  assert.deepEqual(aplicar(junto, junto, libro, true)!.book, libro);
  assert.deepEqual(aplicar(libro, libro, junto, true), { book: junto, caidos: [] }, "redo");
  assert.equal(aplicar(escribir(libro, "b", "<p>otra</p>"), libro, junto, true), null);
  const movida = moverTramo(junto, "b", "c", 0);
  assert.deepEqual(aplicar(escribir(movida, "zz", ""), movida, junto, true)!.book, junto);
}

// Pila: tope de 50 y una operación sin efecto no ocupa sitio
let pila = pilaVacia();
for (let i = 0; i < 60; i++) pila = anotarPaso(pila, { nombre: String(i), antes: libro, despues: sin });
assert.deepEqual([pila.hechos.length, pila.hechos[0].nombre], [TOPE, "10"]);
assert.equal(anotarPaso(pila, { nombre: "nada", antes: libro, despues: shift(libro, "a", -1) }), pila);
console.log("deshacer ok");
