// The citations in the editor (INV-05). The text keeps the source and the page; each citation shows what the book will say. Also: how a citation
// and a research note go in the text (INV-04). The document never has the words of the style.
import { Extension, type Content, type Editor } from "@tiptap/react";
import { NodeSelection, Plugin } from "@tiptap/pm/state";
import type { EditorView } from "@tiptap/pm/view";
import { t } from "../i18n";
import { aHtml } from "../bloques";
import { textoDe } from "../texto";
import type { Estilo } from "../tipografia";
import { enBloque, type NotaInv } from "./fuentes";

// `titulo`: null if the source is not in the project.
export interface VerCitas { texto: (fuente: string, paginas: string) => string; titulo: (fuente: string) => string | null }
export interface CitaPuesta { pos: number; fuente: string; paginas: string }

const vistas = new WeakMap<EditorView, Set<() => void>>();
// A source, the style or the order of the citations changed: the ones that are on the screen say it. The document does not change.
export const repintarCitas = (view: EditorView) => vistas.get(view)?.forEach((f) => f());

export const Citas = (ver: () => VerCitas, abrir: (e: Editor, c: CitaPuesta) => void) => Extension.create({
  name: "citas",
  addProseMirrorPlugins() {
    const { editor } = this;
    return [new Plugin({ props: {
      nodeViews: {
        fuente: (inicial, view) => {
          let nodo = inicial;
          const dom = document.createElement("cite"), todas = vistas.get(view) ?? new Set();
          vistas.set(view, todas);
          dom.contentEditable = "false";
          const pintar = () => {
            const { texto, titulo } = ver(), nombre = titulo(nodo.attrs.fuente);
            dom.textContent = texto(nodo.attrs.fuente, nodo.attrs.paginas ?? "");
            dom.title = nombre ?? t("ci.falta");
            dom.className = nombre === null ? "cita falta" : "cita";
          };
          pintar();
          todas.add(pintar);
          return { dom, ignoreMutation: () => true, destroy: () => { todas.delete(pintar); }, update: (n) => { if (n.type !== nodo.type) return false; nodo = n; pintar(); return true; } };
        },
      },
      handleClickOn: (_v, _p, nodo, pos, _e, directo) => { if (!directo || nodo.type.name !== "fuente" || !editor.isEditable) return false; abrir(editor, { pos, fuente: nodo.attrs.fuente, paginas: nodo.attrs.paginas ?? "" }); return true; },
    } })];
  },
  addKeyboardShortcuts() {
    return { Enter: () => {
      const s = this.editor.state.selection;
      if (!(s instanceof NodeSelection) || s.node.type.name !== "fuente") return false;
      abrir(this.editor, { pos: s.from, fuente: s.node.attrs.fuente, paginas: s.node.attrs.paginas ?? "" });
      return true;
    } };
  },
});

// The same words in a view that is only to read: it is HTML without the editor.
export const citasEnHtml = (html: string, ver: VerCitas) => html.replace(/<cite\b([^>]*)>(?:<\/cite>)?/g, (todo, a: string) => {
  const dato = (k: string) => textoDe(a.match(new RegExp(`data-${k}="([^"]*)"`))?.[1] ?? "");
  return dato("f") ? `<cite class="${ver.titulo(dato("f")) === null ? "cita falta" : "cita"}">${aHtml(ver.texto(dato("f"), dato("p")))}</cite>` : todo;
});

const cita = (fuente: string, paginas = "") => ({ type: "fuente", attrs: { fuente, paginas: paginas.trim() || null } });
// Whether the text at the cursor needs a space before what goes in.
const junta = (e: Editor, pos: number) => { const { parent, parentOffset: i } = e.state.doc.resolve(pos); return parent.isTextblock && i > 0 && !/[\s([{¿¡«“„‘]/.test(parent.textBetween(i - 1, i, undefined, "\ufffc")); };

// The citation goes after what is selected and does not replace it.
export function insertarCita(e: Editor, fuente: string, paginas: string) {
  const { to } = e.state.selection;
  e.chain().focus().insertContentAt(to, [...(junta(e, to) ? [{ type: "text", text: " " }] : []), cita(fuente, paginas)]).run();
}
export function cambiarCita(e: Editor, pos: number, fuente: string | null, paginas = "") {
  const nodo = e.state.doc.nodeAt(pos);
  if (nodo?.type.name !== "fuente") return; // the text changed while the window was open
  e.view.dispatch(fuente === null ? e.state.tr.delete(pos, pos + nodo.nodeSize) : e.state.tr.setNodeMarkup(pos, undefined, { ...nodo.attrs, ...cita(fuente, paginas).attrs }));
  e.commands.focus();
}

// A note in the text (INV-04): a literal quote with the quotation marks of the language, or as a block if it is long for the style. The other
// notes go in as they are. Then, the citation with its page.
export function insertarNota(e: Editor, n: NotaInv, { comillas }: Estilo, limite: number) {
  const { to } = e.state.selection, texto = n.tipo === "cita" ? n.texto.trim().replace(/^([«“„"])([^«“„"»”]*)[»”“"]$/su, "$2") : n.texto.trim(), fin = n.fuenteId ? [{ type: "text", text: " " }, cita(n.fuenteId, n.pagina)] : [];
  let que: Content;
  if (n.tipo === "cita" && enBloque(texto, limite)) {
    const ps = texto.split(/\n+/).filter((s) => s.trim());
    que = [{ type: "blockquote", content: ps.map((s, i) => ({ type: "paragraph", content: [{ type: "text", text: s.trim() }, ...(i === ps.length - 1 ? fin : [])] })) }];
  } else {
    const linea = texto.replace(/\s*\n\s*/g, " "), [abre, cierra] = n.tipo === "cita" ? [comillas[0] || "“", comillas[1] || "”"] : ["", ""];
    que = [{ type: "text", text: `${junta(e, to) ? " " : ""}${abre}${linea}${cierra}` }, ...fin];
  }
  e.chain().focus().insertContentAt(to, que).run();
}
