// Compares two versions of a chapter (REV-05). The result is the own text with the marks of the recorded changes (REV-01), so one system is
// enough to compare, to review what a reader sends back and to record. First by blocks (paragraphs, lists, tables…) and, in a paragraph that
// changed, word by word. This file works on ProseMirror documents and does not know the app: `cambios.ts` has the operations on a project.
// Test: node src/revision.test.ts
import { Fragment, type Mark, type Node as PMNode } from "@tiptap/pm/model";
import { entero, esFormato, formatosDe, idNuevo, textoDoc, type Cambio } from "./registro.ts";
import { scenes, type Node } from "./tree.ts";

// The parts that differ between two lists (the longest common subsequence).
// shortcut: above 40 million cells (160 MB), all of it is one difference. It takes two texts of 6000 different paragraphs.
export function diferencias(a: string[], b: string[], tope = 40e6): { a: [number, number]; b: [number, number] }[] {
  let ini = 0;
  while (ini < a.length && ini < b.length && a[ini] === b[ini]) ini++;
  let fa = a.length, fb = b.length;
  while (fa > ini && fb > ini && a[fa - 1] === b[fb - 1]) { fa--; fb--; }
  const n = fa - ini, m = fb - ini, an = m + 1;
  if (n * m > tope) return [{ a: [ini, fa], b: [ini, fb] }];
  const L = new Uint32Array((n + 1) * an);
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--)
    L[i * an + j] = a[ini + i] === b[ini + j] ? L[(i + 1) * an + j + 1] + 1 : Math.max(L[(i + 1) * an + j], L[i * an + j + 1]);
  const out: { a: [number, number]; b: [number, number] }[] = [];
  let i = 0, j = 0, di = 0, dj = 0;
  const cerrar = () => { if (i > di || j > dj) out.push({ a: [ini + di, ini + i], b: [ini + dj, ini + j] }); };
  while (i < n && j < m) {
    if (a[ini + i] === b[ini + j]) { cerrar(); i++; j++; di = i; dj = j; }
    else if (L[(i + 1) * an + j] >= L[i * an + j + 1]) i++;
    else j++;
  }
  i = n; j = m; cerrar();
  return out;
}

// `de`: the version or the file. `entrante`: a reader sends it, and to accept takes the change into the text. If not, it is an earlier version:
// to accept keeps the text of now. `parcial`: the file cannot bring images, tables and links (a .docx or a .md). They are not a deletion.
export interface Origen { autor: string; fecha: string; de: string; entrante: boolean; parcial?: boolean }
export interface Comparacion { doc: PMNode; cambios: Cambio[] }

const PROPIOS = new Set(["escena", "rp", "colwidth"]); // attributes that are not a difference
const atributos = (n: PMNode) => JSON.stringify(Object.entries(n.attrs).filter(([k, v]) => !PROPIOS.has(k) && v !== null));
const palabrasDe = (n: PMNode) => new Set(n.textBetween(0, n.content.size, " ", " ").toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []);
const MOVIDO = 3; // words that a paragraph needs to be the same one in another place. «—Sí.» can be in a chapter ten times.

// `mio` is the text of the project, with its comments and the ids of its cuts: they stay. `otro` is the other one. The two are final texts,
// without changes to resolve. `usados`: the ids that exist.
export function comparar(mio: PMNode, otro: PMNode, origen: Origen, usados: { has(id: string): boolean } = new Set<string>()): Comparacion {
  const { schema } = mio.type, { insertado, borrado, formato } = schema.marks, { entrante, parcial } = origen, cambios = new Map<string, Cambio>();
  const alta = (tipo: Cambio["tipo"], antes?: string[]) => {
    const id = idNuevo({ has: (x) => usados.has(x) || cambios.has(x) });
    cambios.set(id, { id, tipo, autor: origen.autor, fecha: origen.fecha, de: origen.de, ...(entrante ? { entrante } : {}), ...(antes ? { antes } : {}) });
    return id;
  };
  type Lado = "mio" | "otro";
  const op = (l: Lado) => ((l === "mio") === entrante ? "del" : "ins"); // the first text has what goes away, and the second one what comes
  const marcaDe = (l: Lado, id: string) => (op(l) === "del" ? borrado : insertado).create({ id });
  const enlaces = (fs: string[]) => (parcial ? fs.filter((x) => !x.startsWith("link:")) : fs);
  const ajenas = new Set(["comentario", "indice", "nota"]);
  // An inline node of the other text does not bring a comment or an entry of the index.
  const limpio = (n: PMNode) => (n.marks.some((m) => ajenas.has(m.type.name)) ? n.mark(n.marks.filter((m) => !ajenas.has(m.type.name))) : n);
  const claves = new Map<PMNode, string>();
  const clave = (n: PMNode): string => {
    let k = claves.get(n);
    if (k === undefined) {
      const hijos: string[] = [];
      let texto = "", marcas = ""; // text with the same format can come in two nodes, if one of them has a comment
      const cerrar = () => { if (texto) hijos.push(`${marcas}"${texto}"`); texto = ""; };
      n.forEach((h) => { if (!h.isText) { cerrar(); hijos.push(clave(h)); return; } const m = enlaces(formatosDe(h)).join(); if (m !== marcas) cerrar(); marcas = m; texto += h.text; });
      cerrar();
      claves.set(n, (k = `${n.type.name}${atributos(n)}${n.isInline ? enlaces(formatosDe(n)).join() : ""}(${hijos.join("\u0000")})`));
    }
    return k;
  };
  const palabras = new Map<PMNode, Set<string>>();
  const vocablos = (n: PMNode) => { let s = palabras.get(n); if (!s) palabras.set(n, (s = palabrasDe(n))); return s; };
  // 0..1: how much two blocks look the same, by their words
  const parecido = (a: PMNode, b: PMNode) => { const x = vocablos(a), y = vocablos(b); let n = 0; for (const p of x) if (y.has(p)) n++; return x.size && y.size ? (2 * n) / (x.size + y.size) : 0; };
  const marcable = (n: PMNode) => n.type.allowsMarkType(insertado);

  // A full block that goes away or comes. `id`: the one of its container, or of the paragraph that moved.
  const suelto = (n: PMNode, l: Lado, id: string): PMNode => {
    const rp = `${op(l)}:${id}`;
    if (entero(n)) return n.type.create({ ...n.attrs, rp, ...(l === "otro" && "escena" in n.attrs ? { escena: null } : {}) }, n.content, n.marks);
    if (!n.isTextblock) return n.copy(Fragment.from(hijosDe(n).map((h) => suelto(h, l, id))));
    // shortcut: a block of code cannot have marks. The one that comes is a paragraph, and the own one stays without a mark (`poner`). Give `rp` its
    // full content if someone writes books about code.
    if (!marcable(n)) return schema.nodes.paragraph.create({ rp }, n.textContent.split("\n").flatMap((x, i) => [...(i ? [schema.nodes.hardBreak.create(null, null, [marcaDe(l, id)])] : []), ...(x ? [schema.text(x, [marcaDe(l, id)])] : [])]));
    return n.type.create({ ...n.attrs, rp }, Fragment.from(hijosDe(n).map((h) => { const x = l === "otro" ? limpio(h) : h; return x.mark(marcaDe(l, id).addToSet(x.marks)); })), n.marks);
  };
  let falta = false; // a difference that the marks do not have
  const nuevoBloque = (n: PMNode, l: Lado) => suelto(n, l, alta(op(l)));

  // A paragraph that changed: its words, and then the format of the words that stay.
  const retocado = (m: PMNode, o: PMNode): PMNode => {
    const a = fichas(m), b = fichas(o), out: PMNode[] = [];
    const difs = diferencias(a.map((f) => f.k), b.map((f) => f.k)).reduce<ReturnType<typeof diferencias>>((u, d) => {
      const ult = u[u.length - 1]; // two changes with only a space between them are one
      if (ult && d.a[0] - ult.a[1] <= 1 && a.slice(ult.a[1], d.a[0]).every((f) => /^\s+$/.test(f.k))) { ult.a[1] = d.a[1]; ult.b[1] = d.b[1]; }
      else u.push(d);
      return u;
    }, []);
    const sale = (fs: Ficha[], l: Lado) => { if (!fs.length) return; const x = marcaDe(l, alta(op(l))); for (const f of fs) for (const n of f.ns) { const y = l === "otro" ? limpio(n) : n; out.push(y.mark(x.addToSet(y.marks))); } };
    let ultimo: { clave: string; marca: Mark } | null = null; // the last change of format: the next word can be in it
    const queda = (x: Ficha[], y: Ficha[]) => { for (const [p, q] of alinear(x.flatMap((f) => f.ns), y.flatMap((f) => f.ns))) {
      const fm = enlaces(formatosDe(p)), fo = enlaces(formatosDe(q)), antes = entrante ? fm : fo, ahora = entrante ? fo : fm;
      if (antes.join() === ahora.join()) { ultimo = null; out.push(p); continue; }
      const suyos = p.marks.filter((k) => !esFormato(k) || (parcial && k.type.name === "link")), k = `${antes.join()}>${ahora.join()}`, link = parcial ? p.marks.filter((z) => z.type.name === "link").map((z) => `link:${z.attrs.href}`) : [];
      if (ultimo?.clave !== k) ultimo = { clave: k, marca: formato.create({ id: alta("formato", [...antes, ...link].sort()) }) };
      const base = entrante ? q.marks.filter((z) => esFormato(z) && !(parcial && z.type.name === "link")).reduce((s, z) => z.addToSet(s), suyos as readonly Mark[]) : p.marks;
      out.push(p.mark(ultimo.marca.addToSet(base)));
    } };
    let i = 0, j = 0;
    for (const d of difs) {
      queda(a.slice(i, d.a[0]), b.slice(j, d.b[0]));
      ultimo = null;
      if (entrante) { sale(a.slice(...d.a), "mio"); sale(b.slice(...d.b), "otro"); } else { sale(b.slice(...d.b), "otro"); sale(a.slice(...d.a), "mio"); }
      i = d.a[1];
      j = d.b[1];
    }
    queda(a.slice(i), b.slice(j));
    return m.copy(Fragment.from(out));
  };

  const casa = (x: PMNode, y: PMNode) => x.type === y.type && atributos(x) === atributos(y);
  const mismaTabla = (x: PMNode, y: PMNode) => x.childCount === y.childCount && hijosDe(x).every((f, i) => f.childCount === y.child(i).childCount && hijosDe(f).every((c, k) => atributos(c) === atributos(y.child(i).child(k))));
  // The same block with another text? A block that is not marked goes as a full block.
  const retocable = (x: PMNode, y: PMNode) => casa(x, y) && !x.isLeaf && (x.type.name === "table" ? mismaTabla(x, y) : !x.isTextblock || marcable(x)) && parecido(x, y) > 0.35;
  const fundir = (x: PMNode, y: PMNode): PMNode => {
    if (clave(x) === clave(y)) return x;
    if (x.isTextblock) return retocado(x, y);
    if (x.type.name === "table" || x.type.spec.tableRole === "row") return x.copy(Fragment.from(hijosDe(x).map((h, i) => fundir(h, y.child(i)))));
    return x.copy(Fragment.from(bloques(hijosDe(x), hijosDe(y))));
  };

  // The blocks of the two texts, in one list.
  const bloques = (A: PMNode[], B: PMNode[]): PMNode[] => {
    const ka = A.map(clave), kb = B.map(clave), difs = diferencias(ka, kb), out: PMNode[] = [];
    // The same block in another place: it moved.
    const movidos = new Map<PMNode, string>(), libres = new Map<string, PMNode[]>();
    for (const d of difs) for (let j = d.b[0]; j < d.b[1]; j++) if (vocablos(B[j]).size >= MOVIDO) libres.set(kb[j], [...(libres.get(kb[j]) ?? []), B[j]]);
    for (const d of difs) for (let i = d.a[0]; i < d.a[1]; i++) { const par = libres.get(ka[i])?.shift(); if (par) { const id = alta("movido"); movidos.set(A[i], id); movidos.set(par, id); } }
    // A file that brings a table as paragraphs: the cells are not new text.
    const celdas = new Set<string>();
    if (parcial) for (const d of difs) for (const n of A.slice(...d.a)) if (n.type.name === "table") n.descendants((c) => { if (c.isTextblock) celdas.add(c.textContent); return !c.isTextblock; });
    const poner = (n: PMNode, l: Lado) => {
      if (l === "mio" && ((parcial && /^(?:imagen|table)$/.test(n.type.name)) || (n.isTextblock && !marcable(n)))) { out.push(n); falta = true; }
      else if (parcial && l === "otro" && n.isTextblock && celdas.has(n.textContent)) return;
      else if (movidos.has(n)) out.push(suelto(n, l, movidos.get(n)!));
      else out.push(nuevoBloque(n, l));
    };
    let hecho = 0;
    for (const d of difs) {
      out.push(...A.slice(hecho, d.a[0]));
      hecho = d.a[1];
      let j = d.b[0];
      const salen: PMNode[] = [], entran = (hasta: number) => { // what goes away comes before what takes its place
        const nuevos = B.slice(j, hasta), [ls, x, lx, y]: [Lado, PMNode[], Lado, PMNode[]] = entrante ? ["mio", salen, "otro", nuevos] : ["otro", nuevos, "mio", salen];
        for (const n of x) poner(n, ls);
        for (const n of y) poner(n, lx);
        salen.length = 0;
        j = hasta;
      };
      for (let i = d.a[0]; i < d.a[1]; i++) {
        let k = movidos.has(A[i]) ? d.b[1] : j;
        while (k < d.b[1] && (movidos.has(B[k]) || !retocable(A[i], B[k]))) k++;
        if (k < d.b[1]) { entran(k); out.push(fundir(A[i], B[k])); j = k + 1; } else salen.push(A[i]);
      }
      entran(d.b[1]);
    }
    out.push(...A.slice(hecho));
    return out;
  };

  const fin = (doc: PMNode): Comparacion => { const usado = new Set<string>(); doc.descendants((n) => { for (const m of n.marks) if (m.attrs.id) usado.add(m.attrs.id); for (const x of String(n.attrs.rp ?? "").split(" ")) usado.add(x.slice(4)); }); return { doc, cambios: [...cambios.values()].filter((c) => usado.has(c.id)) }; };
  if (clave(mio) === clave(otro)) return { doc: mio, cambios: [] };
  const propio = entrante ? "ins" : "del", ajeno = entrante ? "del" : "ins"; // what `textoDoc` leaves out, for each side
  try {
    const doc = mio.copy(Fragment.from(bloques(hijosDe(mio), hijosDe(otro))));
    doc.check();
    // The text of the project is never lost: it is one of the two sides, letter by letter. The other side is the other text, if all of it can be here.
    if (textoDoc(doc, propio) === textoDoc(mio) && (parcial || falta || textoDoc(doc, ajeno) === textoDoc(otro))) return fin(doc);
  } catch { /* the two texts do not fit in one: the full text goes away and comes */ }
  cambios.clear();
  const suyo = hijosDe(mio).map((n) => nuevoBloque(n, "mio")), llega = hijosDe(otro).map((n) => nuevoBloque(n, "otro"));
  return fin(mio.copy(Fragment.from(entrante ? [...suyo, ...llega] : [...llega, ...suyo])));
}

const hijosDe = (n: PMNode): PMNode[] => { const out: PMNode[] = []; n.forEach((h) => { out.push(h); }); return out; };

// The words of a paragraph. `ns`: the nodes of each one, because the format can change inside a word.
interface Ficha { k: string; ns: PMNode[] }
function fichas(n: PMNode): Ficha[] {
  const nodos = hijosDe(n), out: Ficha[] = [];
  let texto = "", cola: PMNode[] = [];
  const cerrar = () => {
    let i = 0, usado = 0; // the node, and what is used of it
    for (const t of texto.match(/\s+|[\p{L}\p{N}]+|[^\s\p{L}\p{N}]/gu) ?? []) {
      const ns: PMNode[] = [];
      for (let falta = t.length; falta; ) {
        const x = cola[i], hasta = Math.min(x.text!.length, usado + falta);
        ns.push(x.cut(usado, hasta));
        falta -= hasta - usado;
        if (hasta === x.text!.length) { i++; usado = 0; } else usado = hasta;
      }
      out.push({ k: t, ns });
    }
    texto = "";
    cola = [];
  };
  for (const x of nodos) if (x.isText) { texto += x.text; cola.push(x); } else { cerrar(); out.push({ k: `\u0000${x.type.name}${atributos(x)}`, ns: [x] }); }
  cerrar();
  return out;
}
// Two lists of nodes with the same text, cut in the same places.
function* alinear(x: PMNode[], y: PMNode[]): Generator<[PMNode, PMNode]> {
  let i = 0, j = 0, a = 0, b = 0;
  while (i < x.length && j < y.length) {
    const p = x[i], q = y[j];
    if (!p.isText || !q.isText) { yield [p, q]; i++; j++; continue; }
    const n = Math.min(p.text!.length - a, q.text!.length - b);
    yield [p.cut(a, a + n), q.cut(b, b + n)];
    a += n; b += n;
    if (a === p.text!.length) { i++; a = 0; }
    if (b === q.text!.length) { j++; b = 0; }
  }
}

const normal = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");
// Which chapter of the other version is each one: by the id, by the title and, if the two have the same number of chapters, by the order.
// `nuevos`: the ones of the other version that this one does not have.
export function emparejar(mio: Node, otro: Node): { pares: Map<string, Node>; nuevos: Node[] } {
  const mios = scenes(mio).map((s) => s.scene), suyos = scenes(otro).map((s) => s.scene), pares = new Map<string, Node>(), libres = new Set(suyos);
  const casar = (criterio: (a: Node, b: Node) => boolean) => {
    for (const a of mios) {
      if (pares.has(a.id)) continue;
      const b = [...libres].find((x) => criterio(a, x));
      if (b) { pares.set(a.id, b); libres.delete(b); }
    }
  };
  casar((a, b) => a.id === b.id);
  casar((a, b) => normal(a.title) === normal(b.title));
  if (mios.length === suyos.length) casar((a, b) => mios.indexOf(a) === suyos.indexOf(b));
  return { pares, nuevos: [...libres].filter((n) => n.content) };
}

// ---------- Comments ----------
export interface Comentario { id: string; cap: string; cita: string; texto: string; autor: string; fecha: string; hecho?: boolean }
