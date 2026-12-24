// Run: node src/registro.test.ts
import assert from "node:assert/strict";
import { Schema, Slice, Fragment, type Node as PMNode } from "@tiptap/pm/model";
import { EditorState, Plugin, TextSelection, type Transaction } from "@tiptap/pm/state";
import { grupos, limpiarNuevo, registrar, resolver, textoDoc, type Cambio, type Registro } from "./registro.ts";

const rp = { rp: { default: null } };
const schema = new Schema({
  nodes: {
    doc: { content: "block+" }, paragraph: { group: "block", content: "inline*", attrs: rp }, heading: { group: "block", content: "inline*", attrs: rp },
    blockquote: { group: "block", content: "block+" }, bulletList: { group: "block", content: "listItem+" }, listItem: { content: "paragraph block*" },
    horizontalRule: { group: "block", attrs: rp }, codeBlock: { group: "block", content: "text*", marks: "", attrs: rp },
    table: { group: "block", content: "tableRow+", attrs: rp, tableRole: "table" }, tableRow: { content: "tableCell+", tableRole: "row" }, tableCell: { content: "paragraph+", tableRole: "cell", isolating: true },
    text: { group: "inline" }, hardBreak: { group: "inline", inline: true },
  },
  marks: { insertado: { attrs: { id: {} } }, borrado: { attrs: { id: {} }, inclusive: false }, formato: { attrs: { id: {} }, inclusive: false }, bold: {}, italic: {} },
});
const p = (...x: (string | PMNode)[]) => schema.node("paragraph", null, x.map((y) => (typeof y === "string" ? schema.text(y) : y)));
const t = (s: string, ...m: string[]) => schema.text(s, m.map((x) => schema.mark(x)));
const doc = (...x: PMNode[]) => schema.node("doc", null, x);
const li = (...x: PMNode[]) => schema.node("listItem", null, x);

function abrir(d: PMNode, autor = "yo") {
  const cambios = new Map<string, Cambio>(), r: Registro = { autor, cambios, alta: (c) => void cambios.set(c.id, c) };
  const v = { limites: 0, activo: true, r, cambios, s: null as unknown as EditorState, hacer: (f: (tr: Transaction, s: EditorState) => unknown) => { const tr = v.s.tr; f(tr, v.s); v.s = v.s.apply(tr); } };
  v.s = EditorState.create({ doc: d, plugins: [new Plugin({ appendTransaction: (trs, a, b) => { if (!v.activo) return limpiarNuevo(trs, b); const x = registrar(trs, a, b, r); if (x.limite) v.limites++; return x.tr; } })] });
  return v;
}
type V = ReturnType<typeof abrir>;
// «viejo[-borrado-]{+nuevo+}», with ¶ for a break
const ver = (v: V) => { let out = ""; v.s.doc.descendants((n) => { if (n.isText) { const m = n.marks.map((x) => x.type.name); out += m.includes("borrado") ? `[-${n.text}-]` : m.includes("insertado") ? `{+${n.text}+}` : m.includes("formato") ? `~${n.text}~` : n.text; } else if (n.isTextblock || n.isLeaf) out += (n.attrs.rp ? ("" + n.attrs.rp).replace(/(ins|del):\w+/g, (_, o) => (o === "ins" ? "+" : "-")) : "") + "¶"; }); return out.slice(out.startsWith("¶") ? 1 : 0); };
const acepta = (v: V, si = true, ids?: Set<string>) => resolver(v.s.tr, si, v.cambios, ids).doc;
const igual = (a: PMNode, b: PMNode, m = "") => assert.equal(JSON.stringify(a), JSON.stringify(b), m);

{ // A substitution, and the changes of the same author together
  const d = doc(p("El viejo faro."));
  const v = abrir(d);
  v.hacer((tr) => tr.insertText("a", 4, 9));
  for (const [i, x] of [..."ntiguo"].entries()) v.hacer((tr) => tr.insertText(x, 10 + i, 10 + i));
  assert.equal(ver(v), "El [-viejo-]{+antiguo+} faro.");
  assert.equal(v.cambios.size, 2);
  assert.deepEqual([...v.cambios.values()].map((c) => [c.tipo, c.autor]).sort(), [["del", "yo"], ["ins", "yo"]]);
  assert.equal(textoDoc(v.s.doc), "El antiguo faro.");
  assert.equal(textoDoc(v.s.doc, "ins"), "El viejo faro.");
  const g = grupos(v.s.doc, v.cambios);
  assert.deepEqual(g.map((x) => [x.ids.length, x.previo, x.antes, x.despues, x.siguiente]), [[2, "El ", "viejo", "antiguo", " faro."]]);
  igual(acepta(v), doc(p("El antiguo faro.")));
  igual(acepta(v, false), d);
  // To delete what this revision inserted: it goes away
  v.hacer((tr) => tr.delete(14, 16));
  assert.equal(ver(v), "El [-viejo-]{+antig+} faro.");
}
{ // Backspace goes over the deleted text, and Delete too
  const v = abrir(doc(p("abcd")));
  const cursor = (n: number) => v.hacer((tr) => tr.setSelection(TextSelection.create(tr.doc, n)));
  const atras = () => v.hacer((tr, s) => tr.delete(s.selection.head - 1, s.selection.head));
  const supr = () => v.hacer((tr, s) => tr.delete(s.selection.head, s.selection.head + 1));
  cursor(4); atras(); assert.equal(v.s.selection.head, 3); atras();
  assert.deepEqual([ver(v), v.s.selection.head, v.cambios.size], ["a[-bc-]d", 2, 1]);
  supr(); assert.deepEqual([ver(v), v.s.selection.head], ["a[-bc-]d", 3], "lo ya borrado no cambia: el cursor lo pasa");
  supr(); supr();
  assert.deepEqual([ver(v), v.s.selection.head, v.cambios.size], ["a[-bcd-]", 5, 1]);
  v.hacer((tr) => tr.insertText("x", 3)); // in the middle of the deleted text
  assert.equal(ver(v), "a[-b-]{+x+}[-cd-]");
  assert.equal(textoDoc(v.s.doc), "ax");
}
{ // Paragraphs: join, divide, delete a selection of more than one
  const d = doc(p("uno"), p("dos"), p("tres"));
  const v = abrir(d);
  v.hacer((tr) => tr.join(5));
  assert.equal(ver(v), "uno-¶dos¶tres");
  igual(acepta(v), doc(p("unodos"), p("tres")));
  igual(acepta(v, false), d);
  const w = abrir(d);
  w.hacer((tr) => tr.split(3));
  assert.equal(ver(w), "un+¶o¶dos¶tres");
  igual(acepta(w), doc(p("un"), p("o"), p("dos"), p("tres")));
  igual(acepta(w, false), d);
  w.hacer((tr) => tr.join(4));
  igual(w.s.doc, d, "unir lo que se dividió en la misma revisión no deja marca");
  const x = abrir(d);
  x.hacer((tr) => tr.insertText("X", 3, 13));
  assert.equal(ver(x), "un[-o-]-¶[-dos-]-¶[-tr-]{+X+}es");
  igual(acepta(x), doc(p("unXes")));
  igual(acepta(x, false), d);
  assert.deepEqual(grupos(x.s.doc, x.cambios).map((g) => [g.antes, g.despues, g.previo, g.siguiente]), [["o¶dos¶tr", "X", "un", "es"]]);
}
{ // All the text, cuts, lists and quotes
  const d = doc(p("a"), schema.node("horizontalRule"), p("b"));
  const v = abrir(d);
  v.hacer((tr) => tr.replaceWith(0, tr.doc.content.size, p()));
  igual(acepta(v), doc(p()));
  igual(acepta(v, false), d);
  const w = abrir(d);
  w.hacer((tr) => tr.delete(3, 4));
  assert.equal(ver(w), "a-¶¶b");
  igual(acepta(w), doc(p("a"), p("b")));
  igual(acepta(w, false), d);
  const l = doc(schema.node("bulletList", null, [li(p("uno")), li(p("dos")), li(p("tres"))]));
  const x = abrir(l);
  x.hacer((tr) => tr.delete(5, 11)); // from «un» to «os» in the next item
  assert.equal(x.limites, 0);
  igual(acepta(x, false), l, "una lista vuelve a ser la misma lista");
  igual(acepta(x), doc(schema.node("bulletList", null, [li(p("unos")), li(p("tres"))])));
  const m = doc(p("fuera"), schema.node("bulletList", null, [li(p("uno")), li(p("dos"))]));
  const y = abrir(m);
  y.hacer((tr) => tr.delete(4, 12)); // from the paragraph into the list
  assert.equal(y.limites, 1, "una lista cortada por la mitad: el texto se conserva y la app avisa");
  assert.equal(textoDoc(acepta(y, false)), textoDoc(m));
}
{ // Tables: the structure is not recorded, the text of a cell is
  const c = (s: string) => schema.node("tableCell", null, [p(s)]), fila = (...x: string[]) => schema.node("tableRow", null, x.map(c));
  const d = doc(p("a"), schema.node("table", null, [fila("1", "2"), fila("3", "4")]), p("z"));
  const v = abrir(d);
  v.hacer((tr) => tr.insertText("X", 7));
  assert.ok(ver(v).includes("{+X+}1") && !v.limites);
  v.hacer((tr) => tr.insert(4, fila("n", "n")));
  assert.equal(v.limites, 1);
  assert.equal(v.s.doc.child(1).childCount, 3, "el cambio sí se hace");
  const w = abrir(d);
  w.hacer((tr) => tr.delete(3, 3 + tr.doc.child(1).nodeSize));
  assert.equal(w.s.doc.child(1).attrs.rp?.slice(0, 4), "del:");
  assert.equal(textoDoc(w.s.doc), "a\nz");
  igual(acepta(w), doc(p("a"), p("z")));
  igual(acepta(w, false), d);
}
{ // Format: the previous one comes back, and a format that goes back to it leaves no mark
  const d = doc(p("uno ", t("dos", "italic"), " tres"));
  const v = abrir(d), bold = schema.mark("bold");
  v.hacer((tr) => tr.addMark(1, 10, bold));
  assert.equal(ver(v), "~uno ~~dos~~ t~res");
  assert.deepEqual([...v.cambios.values()].map((c) => c.antes), [[], ["italic"]]);
  igual(acepta(v, false), d);
  igual(acepta(v), doc(p(t("uno ", "bold"), t("dos", "bold", "italic"), t(" t", "bold"), "res")));
  v.hacer((tr) => tr.insertText("nuevo", 1));
  v.hacer((tr) => tr.removeMark(1, 18, bold));
  assert.equal(ver(v), "{+nuevo+}uno dos tres");
}
{ // With the record off, new text is never deleted text. Another author does not delete the insertion of the first one.
  const v = abrir(doc(p("abcd")));
  v.hacer((tr) => tr.delete(2, 4));
  v.activo = false;
  v.hacer((tr) => tr.insertText("x", 3));
  assert.equal(ver(v), "a[-b-]x[-c-]d");
  v.activo = true;
  v.hacer((tr) => tr.insertText("Z", 1));
  v.r.autor = "otra";
  v.hacer((tr) => tr.delete(1, 2));
  assert.equal(ver(v), "[-Z-]a[-b-]x[-c-]d");
  assert.equal(textoDoc(acepta(v)), "axd");
  assert.equal(textoDoc(acepta(v, false)), "abxcd");
}
{ // Only some changes
  const v = abrir(doc(p("uno dos")));
  v.hacer((tr) => tr.insertText("X", 1, 4));
  v.hacer((tr) => tr.insertText("Y", 6 , 9));
  const [g] = grupos(v.s.doc, v.cambios);
  assert.equal(textoDoc(acepta(v, false, new Set(g.ids))), "uno Y");
}
{ // Code does not have marks: the change stays, and the app says that it is not in the record
  const v = abrir(doc(schema.node("codeBlock", null, [schema.text("a b")]), p("x")));
  v.hacer((tr) => tr.insertText("Z", 2));
  assert.ok(v.limites === 1 && v.s.doc.child(0).textContent === "aZ b");
  v.hacer((tr) => tr.delete(1, 3));
  assert.ok(v.limites === 2 && v.s.doc.child(0).textContent === " b");
}

// Random edits (section 11): «accept all» gives the text on the screen, and «reject all» gives the original document.
let semilla = 7;
const azar = (n: number) => { semilla = (semilla * 1103515245 + 12345) % 2147483648; return Math.floor((semilla / 2147483648) * n); };
const frase = () => Array.from({ length: 1 + azar(6) }, () => ["uno", "dos", "tres", "faro", "ñu"][azar(5)]).join(" ");
const original = () => doc(...Array.from({ length: 2 + azar(4) }, () => (azar(6) === 0 ? schema.node("horizontalRule") : azar(4) === 0 ? p(t(frase(), "bold"), " ", frase()) : azar(6) === 0 ? p() : p(frase()))), p(frase()));
const sinMarcas = (d: PMNode) => JSON.stringify(d).replace(/"rp":"[^"]*"/g, '"rp":null');
let hechas = 0;
for (let vuelta = 0; vuelta < 400; vuelta++) {
  const d = original(), v = abrir(d);
  for (let k = 0; k < 25; k++) {
    const largo = v.s.doc.content.size, enTexto = (n: number) => v.s.doc.resolve(n).parent.isTextblock;
    let a = azar(largo), b = Math.min(largo, a + azar(azar(3) ? 6 : 40));
    while (a < largo && !enTexto(a)) a++;
    while (b > a && !enTexto(b)) b--;
    if (!enTexto(a) || !enTexto(b) || b < a) continue;
    const antes = v.s, que = azar(7), dado = azar(6), frases = [frase(), frase(), frase()];
    const edicion = (tr: Transaction) => {
      if (que < 2) tr.insertText(frases[0], a);
      else if (que === 2) tr.insertText("Z", a, b);
      else if (que === 3) tr.delete(a, b);
      else if (que === 4) tr.split(a);
      else if (que === 5) (dado < 3 ? tr.addMark(a, b, schema.mark(dado ? "bold" : "italic")) : tr.removeMark(a, b, schema.mark("bold")));
      else if (dado < 4) tr.replace(a, b, new Slice(Fragment.from(frases.map((x) => p(x))), 1, 1));
      else tr.delete(a, b).split(a); // more than one step
    };
    v.hacer(edicion);
    assert.equal(v.limites, 0, `vuelta ${vuelta}.${k}`);
    // The same edit with the record off gives the same text.
    const con = v.s;
    v.activo = false; v.s = antes; v.hacer(edicion);
    const sin = v.s;
    v.activo = true; v.s = con;
    assert.equal(textoDoc(con.doc), textoDoc(sin.doc), `misma edición, vuelta ${vuelta}.${k} (${que})`);
    assert.equal(textoDoc(acepta(v, false)), textoDoc(d), `rechazar, vuelta ${vuelta}.${k} (${que})`);
    assert.equal(textoDoc(acepta(v)), textoDoc(v.s.doc), `aceptar, vuelta ${vuelta}.${k}`);
    hechas++;
  }
  assert.equal(sinMarcas(acepta(v, false)), sinMarcas(d), `rechazar todo devuelve el documento original (vuelta ${vuelta})`);
}
assert.ok(hechas > 5000);
console.log(`registro ok (${hechas} ediciones al azar)`);
