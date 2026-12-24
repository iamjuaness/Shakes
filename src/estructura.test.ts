// Run: node src/estructura.test.ts
import assert from "node:assert/strict";
import { crear, desplazar, destinoDe, dividir, duplicar, duplicarPieza, elegidos, heredar, moverFila, moverTramo, moverVarios, pasoFila, pasoTramo, seguirAnclas, siguiente, sitioNuevo, unir, unirCapitulos } from "./estructura.ts";
import { primera, tramos, tramosDe } from "./tramos.ts";
import { find, newProject, scenes, type Node, type Project } from "./tree.ts";

const cap = (id: string, content = `<p>${id}</p>`, mas: Partial<Node> = {}): Node => ({ id, kind: "chapter", title: "T" + id, content, children: [], ...mas });
const parte = (id: string, ...children: Node[]): Node => ({ id, kind: "part", title: id, children });
const obra = (...children: Node[]): Node => ({ id: "B", kind: "book", title: "Libro", children });
const libro = obra(parte("P1", cap("a"), cap("b"), cap("c")), parte("P2", cap("d")), parte("P3"));
const orden = (n: Node) => n.children.map((p) => p.children.map((c) => c.id).join("")).join("|");
const mapa = (n: Node) => scenes(n).map(({ scene }) => tramos(scene).map((x) => `${x.id}:${x.html.replace(/<[^>]+>/g, "")}`).join(" ")).join(" | ");

// Move several nodes: they keep their order, and an impossible place changes nothing
assert.deepEqual(elegidos(libro, ["c", "a", "P2", "d", "x"]).map((n) => n.id), ["a", "c", "P2"], "the chapter goes with its part");
const soltar = (ids: string[], sobre: string, z: "antes" | "dentro" | "despues") => { const d = destinoDe(libro, ids, sobre, z); return d && orden(moverVarios(libro, ids, d)); };
assert.equal(soltar(["c", "a"], "d", "antes"), "b|acd|");
assert.equal(soltar(["a"], "b", "despues"), "bac|d|");
assert.equal(soltar(["a", "b"], "c", "despues"), "cab|d|");
assert.equal(soltar(["a", "c"], "b", "antes"), "acb|d|");
assert.equal(soltar(["b", "d"], "P3", "dentro"), "ac||bd");
assert.deepEqual([soltar(["a"], "a", "antes"), soltar(["P1"], "a", "antes"), soltar(["P1"], "P2", "dentro"), soltar(["a", "P2"], "d", "antes"), soltar(["a"], "B", "antes"), soltar(["zz"], "a", "antes")], [null, null, null, null, null, null]);
assert.equal(moverVarios(libro, ["P1"], { padreId: "P1", indice: 0 }), libro);
// One place, all together
assert.equal(orden(desplazar(libro, ["b", "c"], -1)), "bca|d|");
assert.equal(orden(desplazar(libro, ["a", "b"], 1)), "cab|d|");
assert.equal(orden(desplazar(libro, ["a", "b"], -1)), "abc|d|", "at the edge they do not change places");
assert.equal(orden(desplazar(libro, ["a", "c"], -1)), "acb|d|");

// «+» puts the new piece after the chosen one
const nuevo = (cont: string, sel: string, k: "part" | "chapter" = "chapter") => { const [r, n] = crear(libro, sitioNuevo(libro, cont, sel, k), k); return orden(r).replace(n.id, "+"); };
assert.deepEqual([nuevo("P1", "a"), nuevo("P1", "d"), nuevo("P1", "P1")], ["a+bc|d|", "abc+|d|", "abc+|d|"]);
assert.deepEqual(sitioNuevo(libro, "B", "a", "part"), { padreId: "B", indice: 1 }, "a part goes after the part of the chosen chapter");
assert.deepEqual(sitioNuevo(libro, "B", "b", "chapter"), { padreId: "P1", indice: 2 });
assert.deepEqual(sitioNuevo(obra(cap("x"), cap("y")), "B", "x", "chapter"), { padreId: "B", indice: 1 });

// Duplicate: new ids for all, the text of now, and nothing of the revision
const rico = cap("r", '<p>Uno <del data-r="k1">viejo</del><ins data-r="k2">nuevo</ins> <span data-c="n1">ancla</span> <span data-idx="Faros">faro</span>.</p><hr data-escena="s2"><p>Dos.</p><hr data-salto=""><p>Tres.</p>', { summary: "Sin", escenas: { r: { pov: "ana" }, s2: { titulo: "El alba" }, muerta: { titulo: "x" } } });
{
  const [r, c] = duplicar(obra(parte("P", rico, cap("z"))), "r"), [t1, t2] = tramos(c!);
  assert.deepEqual(r.children[0].children.map((n) => n.id), ["r", c!.id, "z"]);
  assert.equal(c!.title, "Tr (copia)");
  assert.equal(c!.content, `<p>Uno nuevo ancla <span data-idx="Faros">faro</span>.</p><hr data-escena="${t2.id}"><p>Dos.</p><hr data-salto=""><p>Tres.</p>`);
  assert.ok(t1.id === c!.id && t2.id !== "s2" && !("inicial" in c!));
  assert.deepEqual([t1.datos, t2.datos, Object.keys(c!.escenas!).length, c!.summary], [{ pov: "ana" }, { titulo: "El alba" }, 2, "Sin"]);
  const [r2, p2] = duplicar(r, "P"), ids = tramosDe(r2).map((x) => x.id);
  assert.equal(new Set([...ids, ...r2.children.map((n) => n.id)]).size, ids.length + 2);
  assert.deepEqual(p2!.children.map((n) => n.title), ["Tr", "Tr (copia)", "Tz"], "only the top one says that it is a copy");
  assert.deepEqual(duplicar(libro, "B"), [libro, null]);
  const [q, z] = duplicarPieza({ ...newProject("book", "x"), book: libro, ext: { menciones: { "b|ana": "no" } } }, "P1");
  assert.equal(q.ext!.menciones[`${z!.children[1].id}|ana`], "no");
}

// Divide in the middle of a scene, and at a cut
{
  const c = cap("c", '<p>A.</p><p>B.</p><hr data-escena="s2"><p>C.</p><p>D.</p>', { status: "revised", summary: "Todo", goal: 900, escenas: { c: { pov: "ana", lugar: "faro", objetivo: "x" }, s2: { titulo: "El alba", resumen: "Sale el sol", pov: "leo", meta: 300 } } });
  let [r, n] = dividir(obra(c, cap("z")), "c", "<p>A.</p>", '<p>B.</p><hr data-escena="s2"><p>C.</p><p>D.</p>');
  assert.equal(mapa(r), `c:A. | ${n!.id}:B. s2:C.D. | z:z`);
  assert.deepEqual([r.children[0].summary, r.children[0].goal, n!.summary, n!.status, n!.title], ["Todo", 900, undefined, "revised", "Capítulo 3"]);
  assert.deepEqual([r.children[0].escenas, n!.escenas], [{ c: { pov: "ana", lugar: "faro", objetivo: "x" } }, { [n!.id]: { pov: "ana", lugar: "faro" }, s2: c.escenas!.s2 }]);
  for (const [a, d] of [['<p>A.</p><p>B.</p><hr data-escena="s2">', "<p>C.</p><p>D.</p>"], ["<p>A.</p><p>B.</p>", '<hr data-escena="s2"><p>C.</p><p>D.</p>']]) {
    [r, n] = dividir(obra(c), "c", a, d);
    assert.equal(mapa(r), "c:A.B. | s2:C.D.");
    assert.deepEqual([n!.title, n!.summary, n!.goal, n!.inicial, n!.escenas], ["El alba", "Sale el sol", 300, "s2", { s2: { pov: "leo" } }]);
  }
  [r, n] = dividir(obra(c), "c", '<p>A.</p><p>B.</p><hr data-escena="s2"><p>C.</p>', "<p>D.</p>");
  assert.deepEqual([mapa(r), n!.escenas], [`c:A.B. s2:C. | ${n!.id}:D.`, { [n!.id]: { pov: "leo" } }]);
  assert.deepEqual(dividir(libro, "P1", "", ""), [libro, null]);
  // A page break and a cut that the revision deleted are not the start of a scene
  [r, n] = dividir(obra(cap("c")), "c", "<p>A.</p><hr data-salto=\"\">", '<hr data-escena="s9" data-rp="del:k"><p>B.</p>');
  assert.deepEqual([r.children[0].content, n!.content, "inicial" in n!], ['<p>A.</p><hr data-salto="">', '<hr data-escena="s9" data-rp="del:k"><p>B.</p>', false]);
}

// Join: each scene keeps its id and its data, and the cut has the id of the first scene of the second chapter
{
  const a = cap("a", "<p>A.</p>", { summary: "Uno", status: "final", goal: 100 }), b = cap("b", '<p>B.</p><hr data-escena="s2"><p>C.</p>', { inicial: "s1", summary: "Dos", status: "draft", goal: 50, escenas: { s1: { pov: "ana" }, s2: { titulo: "Fin" } } });
  const r = unir(obra(a, b), "a"), n = r.children[0];
  assert.equal(mapa(r), "a:A. s1:B. s2:C.");
  assert.deepEqual([n.title, n.status, n.summary, n.goal, n.escenas], ["Ta", "draft", "Uno\nDos", 150, { a: { resumen: "Uno", estado: "final", meta: 100 }, s1: { titulo: "Tb", pov: "ana" }, s2: { titulo: "Fin" } }]);
  assert.equal(unir(obra(a, { ...b, title: "Capítulo 7" }), "a").children[0].escenas!.s1.titulo, undefined, "a name with only a number says nothing");
  assert.equal(unir(obra(a), "a").children.length, 1);
  assert.deepEqual([mapa(unir(obra(a, cap("v", "<p></p>")), "a")), mapa(unir(obra(cap("v", ""), b), "v")), mapa(unir(obra(cap("v", ""), cap("w", "")), "v"))], ["a:A.", "s1:B. s2:C.", "v:"], "an empty chapter leaves no empty scene");
  assert.equal(siguiente(libro, "c"), undefined, "the next chapter is in another part");
  const h = { tramas: [{ id: "t", beats: [{ id: "x", texto: "", escenaId: "b" }] }], eventos: [{ id: "e", escenaId: "s2" }], conocimiento: [] };
  const p: Project = { ...newProject("book", "x"), book: obra(a, b), ext: { historia: h, comentarios: [{ id: "k", cap: "b" }], menciones: { "b|ana": "no", "a|leo": "si" }, editorial: { ignorados: ["R@1:b:muy", "R@1:*:otro#*"], perfil: "x" } } }, q = unirCapitulos(p, "a");
  assert.deepEqual([q.ext!.historia.tramas[0].beats[0].escenaId, q.ext!.historia.eventos[0].escenaId, q.ext!.comentarios[0].cap], ["s1", "s2", "a"]);
  assert.deepEqual([q.ext!.menciones["a|ana"], q.ext!.menciones["a|leo"], q.ext!.editorial.ignorados[2], q.ext!.editorial.perfil], ["no", "si", "R@1:a:muy", "x"]);
  assert.equal(heredar(p, "zz", "a"), p);
}

// Move a scene: in its chapter, to another one, and the only one of a chapter
{
  const dos = obra(cap("a", '<p>A.</p><hr data-escena="a2" class="x"><p>B.</p><hr data-escena="a3"><p>C.</p>', { escenas: { a: { pov: "1" }, a2: { pov: "2" } } }), cap("b", "<p>D.</p>", { escenas: { b: { pov: "4" } } }));
  assert.equal(mapa(moverTramo(dos, "a3", "a", 0)), "a3:C. a:A. a2:B. | b:D.");
  assert.equal(mapa(moverTramo(dos, "a", "a", 3)), "a2:B. a3:C. a:A. | b:D.");
  assert.ok(moverTramo(dos, "a2", "a", 1) === dos && moverTramo(dos, "a2", "a", 2) === dos, "the same place");
  let r = moverTramo(dos, "a", "b", 0);
  assert.equal(mapa(r), "a2:B. a3:C. | a:A. b:D.");
  assert.deepEqual([r.children[0].escenas, r.children[1].escenas, r.children[0].inicial, r.children[1].inicial], [{ a2: { pov: "2" } }, { b: { pov: "4" }, a: { pov: "1" } }, "a2", "a"]);
  r = moverTramo(r, "a", "a", 0);
  assert.equal(mapa(r), "a:A. a2:B. a3:C. | b:D.");
  assert.ok(r.children[0].inicial === undefined && r.children[1].inicial === undefined, "back in its place, the chapter is as before");
  r = moverTramo(dos, "b", "a", 1);
  assert.equal(mapa(r).replace(/\| \S+:$/, "|"), "a:A. b:D. a2:B. a3:C. |");
  assert.ok(primera(r.children[1]) !== "b", "the id left with its scene");
  assert.equal(mapa(pasoTramo(dos, "a3", 1)), "a:A. a2:B. | a3:C. b:D.");
  assert.equal(mapa(pasoTramo(pasoTramo(dos, "a3", 1), "a3", -1)), mapa(dos));
  assert.equal(pasoTramo(dos, "a", -1), dos);
  assert.equal(mapa(pasoTramo(dos, "a2", -1)), "a2:B. a:A. a3:C. | b:D.");
  r = moverTramo(obra(dos.children[0], cap("e", "<p></p>")), "a2", "e", 0);
  assert.deepEqual([mapa(r), r.children[1].content], ["a:A. a3:C. | a2:B.", "<p>B.</p>"], "an empty chapter gets the scene, and nothing else");
  // A row of the outline
  assert.equal(mapa(moverFila(dos, "b", "a", false)), "b:D. | a:A. a2:B. a3:C.");
  assert.equal(mapa(moverFila(dos, "a2", "b", true)), "a:A. a3:C. | b:D. a2:B.");
  assert.deepEqual([orden(moverFila(libro, "a", "d", true)), orden(pasoFila(libro, "c", 1)), orden(pasoFila(libro, "d", -1)), orden(pasoFila(libro, "b", 1)), orden(pasoFila(libro, "d", 1))], ["bc|da|", "ab|cd|", "abcd||", "acb|d|", "abc|d|"]);
}

// Many operations by chance: no word goes away, no id is there two times, the data stay with their scene and the comments with their text
{
  let s = 7;
  const azar = (n: number) => (s = (s * 1103515245 + 12345) % 2147483648) % n, uno = <T,>(l: T[]) => l[azar(l.length)];
  let k = 0;
  const texto = () => Array.from({ length: 1 + azar(4) }, () => `<p>w${++k} <span data-c="n${k}">w${++k}</span></p>`).join("");
  const capitulo = (i: number): Node => { const ids = [`k${i}`, ...Array.from({ length: azar(4) }, (_, j) => `k${i}s${j}`)]; return cap(`k${i}`, ids.map((id, j) => (j ? `<hr data-escena="${id}">` : "") + texto()).join(""), { escenas: Object.fromEntries(ids.map((id) => [id, { notas: "de " + id }])) }); };
  const base = obra(parte("P1", ...[1, 2, 3].map(capitulo)), parte("P2", ...[4, 5, 6].map(capitulo)));
  const palabras = (n: Node) => scenes(n).flatMap((x) => x.scene.content!.match(/w\d+/g) ?? []).sort().join(" "), todas = palabras(base);
  let p: Project = { ...newProject("book", "x"), book: base, ext: { comentarios: scenes(base).flatMap(({ scene }) => [...scene.content!.matchAll(/data-c="([^"]+)"/g)].map((m) => ({ id: m[1], cap: scene.id }))) } };
  for (let i = 0; i < 4000; i++) {
    const caps = scenes(p.book).map((x) => x.scene), c = uno(caps), x = uno(tramosDe(p.book)), y = uno(tramosDe(p.book)), que = azar(8), antes = p.book;
    const bloques = c.content!.match(/<p>.*?<\/p>|<hr[^>]*>/g) ?? [], en = azar(bloques.length + 1);
    if (que === 0 && caps.length < 14) p = { ...p, book: dividir(p.book, c.id, bloques.slice(0, en).join(""), bloques.slice(en).join(""))[0] };
    else if (que === 1 && caps.length > 3) p = unirCapitulos(p, c.id);
    else if (que === 2) p = { ...p, book: moverTramo(p.book, x.id, c.id, azar(tramos(c).length + 1)) };
    else if (que === 3) p = { ...p, book: pasoTramo(p.book, x.id, azar(2) ? 1 : -1) };
    else if (que === 4) p = { ...p, book: moverFila(p.book, x.id, y.id, !!azar(2)) };
    else if (que === 5) p = { ...p, book: pasoFila(p.book, x.id, azar(2) ? 1 : -1) };
    else if (que === 6) { const ids = [c.id, uno(caps).id], d = destinoDe(p.book, ids, uno([...caps, ...p.book.children]).id, uno(["antes", "dentro", "despues"])); if (d) p = { ...p, book: moverVarios(p.book, ids, d) }; }
    else p = { ...p, book: desplazar(p.book, [c.id, uno(caps).id], azar(2) ? 1 : -1) };
    p = seguirAnclas(p);
    const ts = tramosDe(p.book), donde = `paso ${i}, operación ${que}`;
    assert.equal(palabras(p.book), todas, donde);
    assert.equal(new Set(ts.map((t) => t.id)).size, ts.length, donde);
    for (const t of ts) if (t.datos?.notas) assert.equal(t.datos.notas, "de " + t.id, donde);
    for (const { scene } of scenes(p.book)) for (const id of Object.keys(scene.escenas ?? {})) assert.ok(tramos(scene).some((t) => t.id === id), donde);
    if (antes !== p.book) for (const n of p.ext!.comentarios) assert.ok(find(p.book, n.cap)!.content!.includes(`data-c="${n.id}"`), donde);
  }
  assert.equal(seguirAnclas(p), p, "nothing to change: the same project");
}
console.log("estructura ok");
