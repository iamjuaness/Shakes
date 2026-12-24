// Recorded changes (REV-01). While the record is on, the deleted text stays in the document with the mark `borrado`, the new text gets the mark
// `insertado`, and a change of format gets the mark `formato`. The attribute `rp` of a block is for its structure: «ins:<id>» means that the
// break before the paragraph is new, and «del:<id>» that it is deleted. An image, a table or a cut uses `rp` for the full block.
// This file works on ProseMirror documents and does not know the app. For the HTML, «accept all» is `htmlFinal` (texto.ts).
// Test: node src/registro.test.ts
import { Fragment, Slice, type Mark, type MarkType, type Node as PMNode, type ResolvedPos } from "@tiptap/pm/model";
import { NodeSelection, TextSelection, type EditorState, type Transaction } from "@tiptap/pm/state";
import { AddMarkStep, Mapping, RemoveMarkStep, ReplaceAroundStep, ReplaceStep, type Step, type Transform } from "@tiptap/pm/transform";

// `antes`: the format that the text had. `de`: the version or the file of a comparison (REV-05). `entrante`: the change comes from that file; if
// not, it is what the user did after that version.
export interface Cambio { id: string; tipo: "ins" | "del" | "formato" | "parrafo" | "movido"; autor: string; fecha: string; antes?: string[]; de?: string; entrante?: boolean }
export interface Registro { autor: string; cambios: Map<string, Cambio>; alta(c: Cambio): void } // `alta` gets each new record
type Op = "ins" | "del";

export const SIN_REGISTRO = "sinRegistro"; // a transaction with this meta is not recorded
const FORMATOS = ["bold", "code", "italic", "link", "strike", "underline"]; // in alphabetical order: `antes` is compared as text
export const esFormato = (m: Mark) => FORMATOS.includes(m.type.name);
export function idNuevo(usados: { has(id: string): boolean }): string { let id = ""; do id = crypto.randomUUID().slice(0, 8); while (usados.has(id)); return id; }

export const flags = (n: PMNode) => String(n.attrs.rp ?? "").split(" ").filter(Boolean).map((x) => ({ op: x.slice(0, 3) as Op, id: x.slice(4) }));
const tiene = (n: PMNode, op: Op) => typeof n.attrs.rp === "string" && n.attrs.rp.includes(op + ":");
const conRp = (n: PMNode, op: Op, id: string) => (tiene(n, op) ? n : n.type.create({ ...n.attrs, rp: [n.attrs.rp, `${op}:${id}`].filter(Boolean).join(" ") }, n.content, n.marks));
export const entero = (n: PMNode) => n.isBlock && (n.isLeaf || n.type.name === "table"); // a block that goes in or out as one piece
// The names of the formats. A link also has its address: «link:https://…».
export const formatosDe = (n: PMNode) => n.marks.filter(esFormato).map((m) => (m.type.name === "link" ? `link:${m.attrs.href}` : m.type.name)).sort();
const igual = (a: string[], b: string[]) => a.join() === b.join();

// The text without what the revision deleted («del», the final text) or without what it inserted («ins», the original text).
export function textoDoc(doc: PMNode, sin: Op = "del"): string {
  const fuera = doc.type.schema.marks[sin === "del" ? "borrado" : "insertado"];
  let out = "", hay = false; // hay: a block that stays came before
  doc.descendants((n) => {
    if (n.isInline) { if (!fuera?.isInSet(n.marks)) out += n.isText ? n.text : n.type.name === "hardBreak" ? "\n" : ""; return false; }
    if (entero(n)) return !tiene(n, sin);
    if (n.isTextblock && !tiene(n, sin)) { if (hay || out) out += "\n"; hay = true; }
    return true;
  });
  return out;
}

// From the document of the step `i` to the first one. (`Mapping.slice().invert()` ignores the limits of the slice.)
const haciaAtras = (maps: Mapping, i: number) => new Mapping(maps.maps.slice(0, i)).invert();
interface Region { a: number; b: number; c: number; d: number } // [a, b) of the old document is now [c, d)
function regiones(pasos: Step[], maps: Mapping, docs: PMNode[]): Region[] {
  const out: Region[] = [];
  pasos.forEach((s, i) => {
    if (!(s instanceof ReplaceStep || s instanceof ReplaceAroundStep)) return;
    const antes = haciaAtras(maps, i), luego = maps.slice(i + 1);
    // A `ReplaceAroundStep` changes containers and types of paragraph. Only the part that deletes text is a change of the text.
    maps.maps[i].forEach((a, b, c, d) => (s instanceof ReplaceStep || dentro(docs[i], a, b).trozos.length) && out.push({ a: antes.map(a, -1), b: antes.map(b, 1), c: luego.map(c, -1), d: luego.map(d, 1) }));
  });
  return out.sort((x, y) => x.a - y.a || x.c - y.c).reduce<Region[]>((u, x) => {
    const ult = u[u.length - 1];
    if (ult && (x.a <= ult.b || x.c <= ult.d)) { ult.b = Math.max(ult.b, x.b); ult.d = Math.max(ult.d, x.d); } else u.push(x);
    return u;
  }, []);
}

const docsDe = (trs: readonly Transaction[]) => trs.flatMap((tr) => tr.docs); // the document before each step
const pasosDe = (trs: readonly Transaction[]) => trs.flatMap((tr) => tr.steps);
const mapaDe = (pasos: Step[]) => new Mapping(pasos.map((s) => s.getMap()));

// The blocks that start in [c, d) and the pieces of text that are in it. The content of a full block is not text of the change.
function dentro(doc: PMNode, c: number, d: number) {
  const bloques: number[] = [], trozos: { de: number; a: number; n: PMNode; padre: PMNode | null }[] = [];
  doc.nodesBetween(c, d, (n, pos, padre) => {
    if (n.isInline) { const de = Math.max(pos, c), a = Math.min(pos + n.nodeSize, d); if (de < a) trozos.push({ de, a, n, padre }); return false; }
    const empieza = pos >= c && pos < d;
    if (empieza && (n.isTextblock || entero(n))) bloques.push(pos);
    return !(empieza && entero(n));
  });
  return { bloques, trozos };
}

// Text typed in the middle of a deleted text gets its marks, and half of a divided paragraph gets its `rp`. New text is never deleted text.
function limpiar(tr: Transaction, doc: PMNode, rs: Region[]): Transaction {
  const { borrado, insertado, formato } = doc.type.schema.marks;
  for (const { c, d } of rs) if (d > c) {
    const { bloques, trozos } = dentro(doc, c, d);
    for (const { de, a, n } of trozos) for (const tipo of [borrado, insertado, formato]) if (tipo.isInSet(n.marks)) tr.removeMark(de, a, tipo);
    for (const p of bloques) if (doc.nodeAt(p)!.attrs.rp) tr.setNodeAttribute(p, "rp", null);
  }
  return tr;
}
// The same when the record is off.
export function limpiarNuevo(trs: readonly Transaction[], estado: EditorState): Transaction | null {
  const pasos = pasosDe(trs), tr = limpiar(estado.tr, estado.doc, regiones(pasos, mapaDe(pasos), docsDe(trs)));
  return tr.docChanged ? tr : null;
}

const intenta = (tr: Transform, c: number, s: Slice) => { try { return !tr.maybeStep(new ReplaceStep(c, c, s)).failed; } catch { return false; } };

// Makes the marks of the changes of `trs`. `limite`: a change is not in the record, or not all of it (the structure of a table, a list that a
// selection cut in two). The app then says so and keeps a version of the text.
export function registrar(trs: readonly Transaction[], anterior: EditorState, estado: EditorState, r: Registro): { tr: Transaction | null; limite: boolean } {
  const { borrado, insertado, formato } = estado.schema.marks, viejo = anterior.doc, { doc } = estado, tr = estado.tr;
  const pasos = pasosDe(trs), maps = mapaDe(pasos), rs = regiones(pasos, maps, docsDe(trs)), altas: Cambio[] = [];
  const enTabla = (x: PMNode, ...ps: number[]) => ps.some((p) => ["table", "row"].includes(x.resolve(p).parent.type.spec.tableRole));
  const sinRegistrar = () => { const x = limpiar(estado.tr, doc, rs); return { tr: x.docChanged ? x : null, limite: true }; };
  if (rs.some((x) => enTabla(viejo, x.a, x.b) || enTabla(doc, x.c, x.d))) return sinRegistrar();

  const propio = (id?: string) => !!id && (r.cambios.get(id)?.autor ?? r.autor) === r.autor;
  const nuevo = (tipo: Cambio["tipo"], antes?: string[]) => {
    const id = idNuevo({ has: (x) => r.cambios.has(x) || altas.some((y) => y.id === x) });
    altas.push({ id, tipo, autor: r.autor, fecha: new Date().toISOString(), ...(antes ? { antes } : {}) });
    return id;
  };
  const idDe = (n: PMNode | null | undefined, tipo: MarkType) => (n ? (tipo.isInSet(n.marks) as Mark | undefined)?.attrs.id : undefined) as string | undefined;

  // What stays of the deleted text, with its marks. What this author inserted before goes away: it never was in the original.
  const tachar = (s: Slice, id: () => string): Slice => {
    const ir = (f: Fragment, abiertos: number): Fragment => {
      const out: PMNode[] = [];
      f.forEach((n, _, i) => {
        const abierto = i === 0 && abiertos > 0; // it starts before the change
        if (n.isInline) {
          if (!propio(idDe(n, insertado))) out.push(idDe(n, borrado) ? n : n.mark(borrado.create({ id: id() }).addToSet(n.marks)));
          return;
        }
        const mio = !abierto && flags(n).some((x) => x.op === "ins" && propio(x.id));
        if (entero(n)) { if (!mio) out.push(conRp(n, "del", id())); return; }
        const m = n.copy(ir(n.content, abierto ? abiertos - 1 : 0)), ult = out[out.length - 1];
        if (!n.isTextblock || abierto) out.push(m);
        else if (mio && ult?.isTextblock) out[out.length - 1] = ult.copy(ult.content.append(m.content));
        else out.push(conRp(m, "del", id()));
      });
      return Fragment.from(out);
    };
    return new Slice(ir(s.content, s.openStart), s.openStart, s.openEnd);
  };

  let limite = false, simple = !pasos.some((s) => s instanceof ReplaceAroundStep);
  for (const { a, b, c, d } of [...rs].reverse()) {
    const $c = doc.resolve(c), $d = doc.resolve(d), $a = viejo.resolve(a);
    simple &&= $a.parent.isTextblock && $a.sameParent(viejo.resolve(b)) && $c.parent.isTextblock && $c.sameParent($d);
    const vecino = (tipo: MarkType) => [idDe($c.nodeBefore, tipo), idDe($d.nodeAfter, tipo)].find(propio);
    if (d > c) {
      const { bloques, trozos } = dentro(doc, c, d), abre = $c.parentOffset === 0 ? flags($c.parent).find((x) => x.op === "ins" && propio(x.id))?.id : undefined;
      let suyo = vecino(insertado) ?? abre;
      const id = () => (suyo ??= nuevo(trozos.length ? "ins" : "parrafo"));
      for (const { de, a: hasta, n, padre } of trozos) {
        if (!padre?.type.allowsMarkType(insertado)) limite = true;
        for (const tipo of [borrado, formato]) if (tipo.isInSet(n.marks)) tr.removeMark(de, hasta, tipo);
        if (!propio(idDe(n, insertado))) tr.addMark(de, hasta, insertado.create({ id: id() }));
      }
      for (const p of bloques) tr.setNodeAttribute(p, "rp", `ins:${id()}`);
    }
    if (b > a) {
      let suyo = vecino(borrado);
      const s = tachar(viejo.slice(a, b), () => (suyo ??= nuevo(dentro(viejo, a, b).trozos.length ? "del" : "parrafo")));
      if (s.size > 0 && textoOBloques(s) && !(s.openStart === s.openEnd && intenta(tr, c, s))) {
        // The change cut a list or a quote in two: its paragraphs come back at the level of the cursor.
        limite = true;
        const sueltos: PMNode[] = [], padre = $c.parent;
        s.content.descendants((n) => { if (n.isTextblock || entero(n)) { sueltos.push(n.isTextblock && padre.isTextblock ? padre.type.create({ ...padre.attrs, rp: n.attrs.rp }, n.content) : n); return false; } return true; });
        const abre = padre.isTextblock && sueltos[0]?.isTextblock && sueltos[sueltos.length - 1].isTextblock ? 1 : 0;
        if (!intenta(tr, c, new Slice(Fragment.from(sueltos), abre, abre))) return sinRegistrar();
      }
    }
  }

  // Bold, italics and the others, on text that this revision did not insert
  const ids = new Map<string, string>(), todo = new Mapping([...maps.maps, ...tr.mapping.maps]);
  pasos.forEach((s, i) => {
    if (!(s instanceof AddMarkStep || s instanceof RemoveMarkStep) || !esFormato(s.mark)) return;
    const atras = haciaAtras(maps, i), ini = atras.map(s.from, 1), fin = atras.map(s.to, -1);
    viejo.nodesBetween(ini, fin, (n, pos) => {
      const x = Math.max(pos, ini), y = Math.min(pos + n.nodeSize, fin);
      if (!n.isInline || x >= y) return;
      const suya = idDe(n, formato), antes = (suya && r.cambios.get(suya)?.antes) || formatosDe(n), de = todo.map(x, 1), a = todo.map(y, -1);
      if (de < a) tr.doc.nodesBetween(de, a, (m, p) => {
        if (!m.isInline || insertado.isInSet(m.marks)) return;
        const u = Math.max(p, de), v = Math.min(p + m.nodeSize, a), clave = antes.join();
        if (igual(formatosDe(m), antes)) { if (formato.isInSet(m.marks)) tr.removeMark(u, v, formato); return; }
        if (formato.isInSet(m.marks)) return;
        if (!ids.has(clave)) ids.set(clave, nuevo("formato", antes));
        tr.addMark(u, v, formato.create({ id: ids.get(clave) }));
      });
    });
  });

  // A change of one paragraph is always correct. For the others: the final text is the one on the screen, and the original is still there.
  if (!simple && (textoDoc(tr.doc) !== textoDoc(limpiar(estado.tr, doc, rs).doc) || textoDoc(tr.doc, "ins") !== textoDoc(viejo, "ins"))) return sinRegistrar();
  if (!tr.docChanged) return { tr: null, limite };
  // Backspace: the cursor goes to the left of the text that it deleted. With the key Delete, it goes to the right.
  const { head, empty } = estado.selection, borra = rs.find((x) => x.c === x.d && x.c === head);
  if (empty && borra && !(anterior.selection.empty && anterior.selection.head === borra.a)) {
    const p = tr.mapping.map(head, -1);
    if (tr.doc.resolve(p).parent.inlineContent) tr.setSelection(TextSelection.create(tr.doc, p));
  }
  const usado = JSON.stringify(altas.length ? tr.steps : []);
  for (const x of altas) if (usado.includes(x.id)) r.alta(x);
  return { tr, limite };
}
// A slice with only containers (the end of a list and the start of the next one) has nothing to keep.
const textoOBloques = (s: Slice) => { let hay = false; s.content.descendants((n) => { hay ||= n.isInline || entero(n) || tiene(n, "del"); return !hay; }); return hay; };

// Accepts or rejects the changes of `ids`. Without `ids`, all.
export function resolver<T extends Transform>(tr: T, acepta: boolean, cambios: Map<string, Cambio>, ids?: Set<string>): T {
  const { marks } = tr.doc.type.schema, si = (id: string) => !ids || ids.has(id);
  // From the end: a change does not move what comes before it.
  const alReves = (f: (n: PMNode, pos: number) => void) => { const nodos: [PMNode, number][] = []; tr.doc.descendants((n, p) => { nodos.push([n, p]); }); for (const [n, p] of nodos.reverse()) f(n, p); };
  const suyas = (n: PMNode) => flags(n).filter((x) => si(x.id)), sobra = (n: PMNode) => suyas(n).some((x) => (x.op === "del") === acepta);
  const limpio = (n: PMNode, pos: number) => tr.setNodeAttribute(pos, "rp", flags(n).filter((x) => !si(x.id)).map((x) => `${x.op}:${x.id}`).join(" ") || null);
  alReves((n, pos) => {
    const fin = pos + n.nodeSize;
    if (n.isInline) {
      const [b, i, f] = [marks.borrado, marks.insertado, marks.formato].map((x) => { const m = x.isInSet(n.marks) as Mark | undefined; return m && si(m.attrs.id) ? m : undefined; });
      if ((b && acepta) || (i && !acepta)) { tr.delete(pos, fin); return; }
      for (const m of [b, i, f]) if (m) tr.removeMark(pos, fin, m);
      if (f && !acepta) {
        for (const x of FORMATOS) if (marks[x]?.isInSet(n.marks)) tr.removeMark(pos, fin, marks[x]);
        for (const x of cambios.get(f.attrs.id)?.antes ?? []) { const [tipo, ...href] = x.split(":"); if (marks[tipo]) tr.addMark(pos, fin, marks[tipo].create(href.length ? { href: href.join(":") } : null)); }
      }
    } else if (entero(n) && sobra(n)) tr.delete(pos, fin);
    else if (suyas(n).length && !sobra(n)) limpio(n, pos);
  });
  // A break goes away: the paragraph joins the text before it, also when that is in a list or in a quote. The deleted cuts between them are not there now.
  alReves((n, pos) => {
    if (!n.isTextblock || !sobra(n)) return;
    let $p = tr.doc.resolve(pos), donde = pos;
    const sube = ($x: ResolvedPos) => $x.depth > 0 && !$x.parent.type.spec.isolating; // never out of a cell
    while (!$p.nodeBefore && sube($p)) $p = tr.doc.resolve((donde = $p.before()));
    let previo = $p.nodeBefore;
    while (previo && !previo.isTextblock && !entero(previo) && previo.lastChild) { previo = previo.lastChild; donde--; }
    if (previo?.isTextblock) tr.delete(donde - 1, pos + 1);
    else if (!tr.doc.nodeAt(pos)!.content.size) { // nothing comes before: the paragraph goes away, with the list that had only it
      let $a = tr.doc.resolve(pos), de = pos, a = pos + 2;
      while (sube($a) && $a.parent.childCount === 1) { de = $a.before(); a = $a.after(); $a = tr.doc.resolve(de); }
      tr.delete(de, a);
    }
    else limpio(n, pos);
  });
  return tr;
}

// ---------- The changes as a list ----------
// A deletion and an insertion together, of the same author, are one change: a substitution. A paragraph that moved is one change in two places.
// `lugares`: the positions [from, to] of each piece. A break between two paragraphs has no length.
export interface Grupo { ids: string[]; autor: string; fecha: string; de?: string; antes: string; despues: string; formato?: { antes: string[]; ahora: string[] }; movido?: boolean; previo: string; siguiente: string; lugares: [number, number][] }
export function grupos(doc: PMNode, cambios: Map<string, Cambio>): Grupo[] {
  const { borrado, insertado, formato } = doc.type.schema.marks, por = new Map<string, Grupo>(), piezas: { t: string; g?: Grupo; fuera?: boolean }[] = [];
  let ult: { g: Grupo; lado: string } | null = null, primero = true;
  const autor = (id: string) => cambios.get(id)?.autor ?? "", movido = (id: string) => cambios.get(id)?.tipo === "movido";
  const poner = (t: string, id: string, lado: "antes" | "despues" | "formato", desde: number, hasta: number) => {
    let g = por.get(id);
    if (!g && ult && ult.lado !== lado && lado !== "formato" && ult.lado !== "formato" && ult.g.autor === autor(id) && !movido(id) && !ult.g.movido) { g = ult.g; g.ids.push(id); }
    if (!g) { const c = cambios.get(id); g = { ids: [id], autor: autor(id), fecha: c?.fecha ?? "", ...(c?.de ? { de: c.de } : {}), antes: "", despues: "", ...(movido(id) ? { movido: true } : {}), previo: "", siguiente: "", lugares: [] }; }
    por.set(id, g);
    if (piezas[piezas.length - 1]?.g === g) g.lugares[g.lugares.length - 1][1] = hasta; else g.lugares.push([desde, hasta]);
    if (lado === "formato") g.antes = g.despues += t; else g[lado] += t;
    piezas.push({ t, g, fuera: lado === "antes" });
    ult = { g, lado };
  };
  const suelto = (t: string) => { piezas.push({ t }); ult = null; };
  doc.descendants((n, pos) => {
    const fin = pos + n.nodeSize;
    if (n.isInline) {
      const t = n.isText ? n.text! : n.type.name === "hardBreak" ? "\n" : "[*]", id = (x: MarkType) => (x.isInSet(n.marks) as Mark | undefined)?.attrs.id as string | undefined;
      const b = id(borrado), i = id(insertado), f = id(formato);
      if (b) poner(t, b, "antes", pos, fin);
      else if (i) poner(t, i, "despues", pos, fin);
      else if (f) { poner(t, f, "formato", pos, fin); por.get(f)!.formato ??= { antes: cambios.get(f)?.antes ?? [], ahora: formatosDe(n) }; }
      else suelto(t);
      return false;
    }
    const fs = flags(n), marca = n.type.name === "horizontalRule" ? "* * *" : entero(n) ? "▦" : "¶";
    if (fs.length) fs.forEach((x) => (entero(n) ? poner(marca, x.id, x.op === "del" ? "antes" : "despues", pos, fin) : poner(marca, x.id, x.op === "del" ? "antes" : "despues", pos + 1, pos + 1)));
    else if (n.isTextblock && !primero) suelto(" ");
    if (n.isTextblock) primero = false;
    return !(entero(n) && fs.length);
  });
  const lista = [...new Set(por.values())];
  for (const g of lista) {
    const a = piezas.findIndex((x) => x.g === g);
    let b = a;
    while (piezas[b + 1]?.g === g) b++;
    for (let i = a - 1; i >= 0 && g.previo.length < 60; i--) if (!piezas[i].fuera) g.previo = piezas[i].t + g.previo;
    for (let i = b + 1; i < piezas.length && g.siguiente.length < 60; i++) if (!piezas[i].fuera) g.siguiente += piezas[i].t;
    g.previo = g.previo.slice(-60);
    g.siguiente = g.siguiente.slice(0, 60);
  }
  return lista;
}

// ---------- Go from one change to the next (REV-02) ----------
const toca = (g: Grupo, from: number, to: number) => g.lugares.some(([a, b]) => (a === b ? from <= a && a <= to : from === to ? a <= from && from <= b : from < b && to > a));
// The changes of the selection. For a cursor between two changes, the first one.
export const enSeleccion = (lista: Grupo[], { from, to }: { from: number; to: number }): Grupo[] => { const l = lista.filter((g) => toca(g, from, to)); return from === to ? l.slice(0, 1) : l; };
// Where the cursor goes for a change: of a paragraph that moved, the new place.
const lugarDe = (g: Grupo) => g.lugares[g.movido ? g.lugares.length - 1 : 0];
export function vecino(lista: Grupo[], { from, to }: { from: number; to: number }, atras = false): Grupo | undefined {
  const l = [...lista].sort((x, y) => lugarDe(x)[0] - lugarDe(y)[0] || lugarDe(x)[1] - lugarDe(y)[1]), otro = ([a, b]: [number, number]) => a !== from || b !== to;
  return atras ? l.reverse().find((g) => { const x = lugarDe(g); return x[1] <= from && otro(x); }) : l.find((g) => { const x = lugarDe(g); return x[0] >= to && otro(x); });
}
export function seleccionar(tr: Transaction, g: Grupo): Transaction {
  const [a, b] = lugarDe(g), n = tr.doc.nodeAt(a);
  return tr.setSelection(n && entero(n) && a + n.nodeSize === b ? NodeSelection.create(tr.doc, a) : TextSelection.between(tr.doc.resolve(a), tr.doc.resolve(b))).scrollIntoView();
}
