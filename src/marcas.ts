// What the format 3 puts in the text besides the letters: the id of each cut (ESC-01), the anchor of a comment (COM-01), the recorded changes
// (REV-01), and the marks for sources (INV-05), page breaks (MAQ-03) and the index (MAQ-10). The core always declares them (SEG-08): the editor
// deletes what it does not know. In the HTML, `texto.ts` and `anclas.ts` read them.
import { Extension, Mark, Node, createDocument, getHTMLFromFragment, getSchema } from "@tiptap/react";
import type { Editor, Extensions } from "@tiptap/react";
import { Fragment, Slice, type Node as PMNode } from "@tiptap/pm/model";
import { Plugin, PluginKey, Selection, type Transaction } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import { ancla } from "./anclas";
import { SIN_REGISTRO, limpiarNuevo, registrar, textoDoc, type Registro } from "./registro";
import type { Comentario } from "./revision";
import { ask } from "./dialog";
import { t } from "./i18n";

const atributo = (nombre: string, html: string) => ({ [nombre]: { default: null as string | null, parseHTML: (el: HTMLElement) => el.getAttribute(html), renderHTML: (a: Record<string, any>) => (a[nombre] ? { [html]: a[nombre] } : {}) } });
// A high priority puts a mark outside bold and italics: a comment on three formats is one `span`, not three.
const marca = (name: string, tag: "span" | "ins" | "del", html: string, mas: { inclusive?: boolean; excludes?: string } = {}) => Mark.create({
  name, priority: 1100, inclusive: false, ...mas,
  addAttributes: () => atributo("id", html),
  parseHTML: () => [{ tag: `${tag}[${html}]`, priority: 60 }], // before the rule of the strikethrough, which also reads <del>
  renderHTML: ({ HTMLAttributes }) => [tag, HTMLAttributes, 0],
});
const Fuente = Node.create({
  name: "fuente", group: "inline", inline: true, atom: true,
  addAttributes: () => ({ ...atributo("fuente", "data-f"), ...atributo("paginas", "data-p") }),
  parseHTML: () => [{ tag: "cite[data-f]" }],
  renderHTML: ({ HTMLAttributes }) => ["cite", HTMLAttributes],
});
const Atributos = Extension.create({
  name: "atributosDeBloque",
  addGlobalAttributes: () => [
    { types: ["horizontalRule"], attributes: { ...atributo("escena", "data-escena"), salto: { default: false, parseHTML: (el) => el.hasAttribute("data-salto"), renderHTML: (a) => (a.salto ? { "data-salto": "" } : {}) } } },
    { types: ["paragraph", "heading", "codeBlock", "horizontalRule", "imagen", "table"], attributes: { rp: { ...atributo("rp", "data-rp").rp, keepOnSplit: false } } },
  ],
});
export const MARCAS = [
  marca("comentario", "span", "data-c", { excludes: "" }), // one text can have more than one comment
  marca("indice", "span", "data-idx", { excludes: "" }),
  marca("insertado", "ins", "data-r", { inclusive: true }), marca("borrado", "del", "data-r"), marca("formato", "span", "data-rf"),
  Fuente, Atributos,
];

// ---------- Scene cuts ----------
const esCorte = (n: PMNode) => n.type.name === "horizontalRule" && !n.attrs.salto;
const recorrer = (x: PMNode | Fragment, f: (n: PMNode, pos: number) => void) => x.descendants((n, pos) => { if (esCorte(n)) f(n, pos); return !n.isTextblock; });
const traeCortes = (tr: Transaction) => tr.steps.some((s) => { let hay = false; const { slice } = s as unknown as { slice?: Slice }; if (slice) recorrer(slice.content, () => { hay = true; }); return hay; });
const idsDe = (doc: PMNode) => { const ids = new Set<string>(); recorrer(doc, (n) => { if (n.attrs.escena) ids.add(n.attrs.escena); }); return ids; };
// Puts the cursor at the start of a scene. false: the cut is not in this text.
export function irAEscena(e: Editor, { id, indice }: { id: string; indice: number }): boolean {
  let en = indice ? -1 : 0;
  if (indice) recorrer(e.state.doc, (n, pos) => { if (n.attrs.escena === id) en = pos + n.nodeSize; });
  if (en < 0) return false;
  e.view.dispatch(e.state.tr.setSelection(Selection.near(e.state.doc.resolve(en))));
  const el = e.view.nodeDOM(en) ?? e.view.domAtPos(en).node;
  (el instanceof Element ? el : el.parentElement)?.scrollIntoView({ block: "start" });
  return true;
}
const mapear = (f: Fragment, g: (n: PMNode) => PMNode | null): Fragment => { const out: PMNode[] = []; f.forEach((n) => { const x = g(n); if (x) out.push(x.isText || x.isLeaf ? x : x.copy(mapear(x.content, g))); }); return Fragment.from(out); };

// Each cut has its own id. The state keeps the ids that this chapter had: if you cut a scene and paste it again, it is the same scene, with its
// data. A copy, or a text from another chapter, is a new scene. The comments do the same. `comentarios`: the ids of the ones of this chapter.
const cortes = new PluginKey<Set<string>>("cortes");
export const Cortes = (comentarios: () => { id: string }[]) => Extension.create({
  name: "cortes",
  addProseMirrorPlugins: () => [new Plugin<Set<string>>({
    key: cortes,
    state: { init: (_, s) => idsDe(s.doc), apply: (tr, ids) => (traeCortes(tr) ? new Set([...ids, ...idsDe(tr.doc)]) : ids) },
    appendTransaction(trs, _, s) {
      if (!trs.some(traeCortes)) return null;
      const tr = s.tr, vistos = new Set<string>();
      recorrer(s.doc, (n, pos) => {
        if (n.attrs.escena && !vistos.has(n.attrs.escena)) vistos.add(n.attrs.escena);
        else tr.setNodeAttribute(pos, "escena", crypto.randomUUID());
      });
      return tr.docChanged ? tr : null;
    },
    props: {
      transformPasted(slice, view) {
        if (view.dragging) return slice; // the text moves: it is the same one
        const { doc, schema } = view.state, aqui = idsDe(doc), eran = cortes.getState(view.state)!, mias = new Set(comentarios().map((c) => ancla(c.id))), ya = new Set<string>();
        doc.descendants((n) => { for (const m of n.marks) if (m.type === schema.marks.comentario) ya.add(m.attrs.id); });
        return new Slice(mapear(slice.content, (n) => {
          if (esCorte(n)) return n.attrs.escena && eran.has(n.attrs.escena) && !aqui.has(n.attrs.escena) ? n : n.type.create({ ...n.attrs, escena: null });
          const marks = n.marks.filter((m) => m.type !== schema.marks.comentario || (mias.has(m.attrs.id) && !ya.has(m.attrs.id)));
          return marks.length === n.marks.length ? n : n.mark(marks);
        }), slice.openStart, slice.openEnd);
      },
    },
  })],
});

// ---------- Comments ----------
// The mark is in the text. The underline is a decoration, and only for the comments that `lista` gives: the others are not on the screen.
// If the list changes: `recalcular(view, "comentarios")`.
export const comentariosEnTexto = (lista: () => Comentario[]) => Extension.create({
  name: "comentarios",
  addProseMirrorPlugins: () => {
    let visto: { doc: PMNode; lista: Comentario[]; set: DecorationSet } | null = null;
    return [new Plugin({ props: { decorations({ doc, schema }) {
      const l = lista();
      if (!l.length) return null;
      if (visto?.doc !== doc || visto.lista !== l) {
        const por = new Map(l.map((c) => [ancla(c.id), c])), out: Decoration[] = [];
        doc.descendants((n, pos) => {
          const cs = n.marks.flatMap((m) => (m.type === schema.marks.comentario && por.get(m.attrs.id)) || []);
          if (cs.length) out.push(Decoration.inline(pos, pos + n.nodeSize, { class: "comentario", title: cs.map((c) => `${c.autor ? c.autor + ": " : ""}${c.texto}`).join("\n\n") }));
        });
        visto = { doc, lista: l, set: DecorationSet.create(doc, out) };
      }
      return visto.set;
    } } })];
  },
});
// Comment on the selection, of one paragraph or more.
export async function comentarSeleccion(editor: Editor, anadir: (id: string, cita: string, texto: string) => void, aviso: (m: string) => void) {
  const { from, to } = editor.state.selection, cita = textoDoc(editor.state.doc.cut(from, to)).trim();
  if (!cita) return aviso(t("com.selecciona"));
  const texto = await ask(t("com.ask", { c: cita.slice(0, 60) }));
  if (!texto?.trim() || editor.isDestroyed) return;
  const id = crypto.randomUUID(), { tr, schema } = editor.state;
  editor.view.dispatch(tr.addMark(from, to, schema.marks.comentario.create({ id })).setMeta("addToHistory", false)); // Ctrl+Z is for the text
  anadir(id, cita, texto.trim());
}

// ---------- Recorded changes ----------
export interface Registrador extends Registro { activo: boolean; alLimite(antes: string): void } // `alLimite` gets the text from before a change that is not in the record
const HISTORIA = "history$"; // the key of the undo history: what it puts back already has its marks
export const Registrado = (con: () => Registrador) => Extension.create({
  name: "registrado", priority: 1000,
  addProseMirrorPlugins: () => [new Plugin({
    appendTransaction(todas, antes, ahora) {
      const trs = todas.filter((x) => x.docChanged), r = con();
      if (!trs.length || trs.some((x) => [x, x.getMeta("appendedTransaction") as Transaction | undefined].some((y) => y?.getMeta(SIN_REGISTRO) || y?.getMeta(HISTORIA)))) return null;
      if (!r.activo) return limpiarNuevo(trs, ahora);
      const x = registrar(trs, antes, ahora, r);
      if (x.limite) r.alLimite(htmlDe(antes.doc));
      return x.tr;
    },
    props: {
      // Outside the text, a copy is the final text.
      transformCopied(slice, view) {
        const { borrado, insertado, formato } = view.state.schema.marks, cerrado = !slice.openStart && !slice.openEnd;
        return new Slice(mapear(slice.content, (n) => {
          if (borrado.isInSet(n.marks) || (n.isBlock && n.attrs.rp?.includes("del:") && (n.isLeaf || (cerrado && n.type.name === "table")))) return null;
          const m = n.marks.filter((x) => x.type !== insertado && x.type !== formato);
          return n.attrs.rp ? n.type.create({ ...n.attrs, rp: null }, n.content, m) : m.length === n.marks.length ? n : n.mark(m);
        }), slice.openStart, slice.openEnd);
      },
      clipboardTextSerializer: (slice, { state: { doc, selection: { from, to }, schema } }) => (doc.rangeHasMark(from, to, schema.marks.borrado) ? slice.content.textBetween(0, slice.content.size, "\n\n", (n) => (n.type.name === "hardBreak" ? "\n" : "")) : ""),
    },
  })],
});

// ---------- A chapter that is not open ----------
let esquema: ReturnType<typeof getSchema> | null = null;
export const docDe = (html: string, nucleo: Extensions) => createDocument(html, (esquema ??= getSchema(nucleo)), { preserveWhitespace: true });
export const htmlDe = (doc: PMNode) => getHTMLFromFragment(doc.content, doc.type.schema);
