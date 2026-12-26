// Lo que puede haber dentro del texto: el núcleo lo declara siempre (SEG-08), porque el editor borra al abrir lo que no conoce.
// El HTML que guardan estas piezas es el que leen los exportadores (export.ts). Prueba de contrato: scripts/ui.test.mjs
import { Extension, Mark, Node, getMarkRange, mergeAttributes } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import type { Editor } from "@tiptap/react";
import { closeHistory } from "@tiptap/pm/history";
import { Fragment, Slice, type Node as PMNode } from "@tiptap/pm/model";
import { NodeSelection, Plugin } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import { addColumnAfter, addRowAfter, deleteColumn, deleteRow, deleteTable, goToNextCell, tableEditing } from "@tiptap/pm/tables";
import { ask, formulario, type Campo } from "./dialog";
import { DE_FABRICA } from "./atajos";
import { ocultosEn } from "./caracteres";
import { decorar } from "./comun/decorar";
import { elegirImagen, reducir } from "./imagen";
import { MARCAS, atributo } from "./marcas";
import { esCorteEscena, limpiarPegado } from "./pegado";
import { nfc } from "./texto";
import { alTeclear, type Estilo } from "./tipografia";
import { textoNota } from "./tree";
import { t, type Key } from "./i18n";

// Clic (o Intro con el elemento seleccionado) abre sus opciones.
const alAbrir = (nombre: string, abrir: (editor: Editor, pos: number) => void) => ({
  plugin: (editor: Editor) => new Plugin({ props: { handleClickOn: (_v, _p, nodo, pos, _e, directo) => { if (directo && nodo.type.name === nombre) { abrir(editor, pos); return true; } return false; } } }),
  intro: (editor: Editor) => {
    const s = editor.state.selection;
    if (!(s instanceof NodeSelection) || s.node.type.name !== nombre) return false;
    abrir(editor, s.from);
    return true;
  },
});
const cambiar = (editor: Editor, pos: number, attrs: object) => editor.view.dispatch(editor.state.tr.setNodeMarkup(pos, undefined, { ...editor.state.doc.nodeAt(pos)!.attrs, ...attrs }));
const quitar = (editor: Editor, pos: number) => editor.view.dispatch(editor.state.tr.delete(pos, pos + editor.state.doc.nodeAt(pos)!.nodeSize));

const nota = alAbrir("pie", async (editor, pos) => {
  const x = await ask(t("nota.editar"), editor.state.doc.nodeAt(pos)?.attrs.texto ?? "", { largo: true });
  if (x === null || editor.isDestroyed) return;
  if (x.trim()) cambiar(editor, pos, { texto: x.trim() });
  else quitar(editor, pos);
  editor.commands.focus();
});
export const Nota = Node.create({
  name: "pie", group: "inline", inline: true, atom: true, // «nota» ya es la marca de las notas al margen
  addAttributes: () => ({ texto: { default: "", parseHTML: (el) => textoNota(el.getAttribute("data-pie") ?? ""), renderHTML: (a) => ({ "data-pie": encodeURIComponent(a.texto) }) } }),
  parseHTML: () => [{ tag: "span[data-pie]" }],
  renderHTML: ({ node, HTMLAttributes }) => ["span", mergeAttributes(HTMLAttributes, { title: node.attrs.texto })],
  addProseMirrorPlugins() { return [nota.plugin(this.editor)]; },
  addKeyboardShortcuts() { return { Enter: () => nota.intro(this.editor) }; },
});

const limpio = (s: string) => s.replace(/[<>]/g, ""); // la descripción va en un atributo HTML

// The data of an image in one form (MAQ-05). The size is one list: a part of the column, all the width, or a page.
const ANCHOS = ["100", "75", "50", "33"], deImagen = (a: Record<string, any>): Campo[] => [
  { id: "alt", nombre: t("img.altAsk"), valor: a.alt ?? "" },
  { id: "leyenda", nombre: t("img.leyenda"), valor: a.leyenda ?? "", ayuda: t("img.leyenda.ayuda") },
  { id: "tam", nombre: t("img.tam"), valor: a.tam ?? String(a.ancho ?? 100), opciones: [...new Set([...ANCHOS, String(a.ancho ?? 100)])].map((n): [string, string] => [n, t("img.ancho", { n })]).concat([["ancho", t("img.tam.ancho")], ["pagina", t("img.tam.pagina")]]) },
  { id: "donde", nombre: t("img.donde"), valor: a.donde ?? "", opciones: [["", t("img.donde.aqui")], ["arriba", t("img.donde.arriba")], ["abajo", t("img.donde.abajo")]] },
];
const aAttrs = (x: Record<string, string>) => ({ alt: limpio(x.alt).trim(), leyenda: limpio(x.leyenda).trim() || null, donde: x.donde || null, ...(Number(x.tam) ? { ancho: Number(x.tam), tam: null } : { ancho: 100, tam: x.tam }) });
const imagen = alAbrir("imagen", async (editor, pos) => {
  const x = await formulario(t("img.opciones"), deImagen(editor.state.doc.nodeAt(pos)?.attrs ?? {}), t("img.quitar"));
  if (!x || editor.isDestroyed) return;
  if (x === "quitar") quitar(editor, pos);
  else cambiar(editor, pos, aAttrs(x));
  editor.commands.focus();
});
// The caption is an attribute of the image: the editor shows it below. An image is almost always a block of the first level.
const leyendas = (doc: PMNode) => {
  const out: Decoration[] = [];
  doc.forEach((n, pos) => { if (n.attrs.leyenda) out.push(Decoration.widget(pos + n.nodeSize, () => { const p = document.createElement("p"); p.className = "leyenda"; p.contentEditable = "false"; p.textContent = n.attrs.leyenda; return p; }, { side: -1, key: n.attrs.leyenda })); });
  return out.length ? DecorationSet.create(doc, out) : DecorationSet.empty;
};
const dato = (nombre: string, html: string, def: number) => ({ default: def, parseHTML: (el: HTMLElement) => Number(el.getAttribute(html)) || def, renderHTML: (a: Record<string, any>) => ({ [html]: a[nombre] }) });
export const Imagen = Node.create({
  name: "imagen", group: "block", atom: true, draggable: true,
  addAttributes: () => ({ src: { default: "" }, alt: { default: "" }, w: dato("w", "data-w", 600), h: dato("h", "data-h", 400), ancho: dato("ancho", "data-ancho", 100), ...atributo("leyenda", "data-leyenda"), ...atributo("tam", "data-tam"), ...atributo("donde", "data-donde") }),
  parseHTML: () => [{ tag: 'img[src^="data:image/jpeg"]' }], // solo las que guarda Shakes (nada remoto)
  renderHTML: ({ node, HTMLAttributes }) => ["img", mergeAttributes(HTMLAttributes, { style: `width:${node.attrs.ancho}%` })],
  addProseMirrorPlugins() {
    const pies: Plugin<DecorationSet> = new Plugin<DecorationSet>({ state: { init: (_, s) => leyendas(s.doc), apply: (tr, x) => (tr.docChanged ? leyendas(tr.doc) : x) }, props: { decorations: (s) => pies.getState(s) } });
    return [imagen.plugin(this.editor), pies];
  },
  addKeyboardShortcuts() { return { Enter: () => imagen.intro(this.editor) }; },
});

const celda = (name: string, tag: "td" | "th") => Node.create({
  name, content: "paragraph+", isolating: true,
  addAttributes: () => ({ colspan: { default: 1 }, rowspan: { default: 1 }, colwidth: { default: null, rendered: false } }),
  parseHTML: () => [{ tag }],
  renderHTML: ({ HTMLAttributes }) => [tag, HTMLAttributes, 0],
});
const Fila = Node.create({ name: "tableRow", content: "(tableCell | tableHeader)*", parseHTML: () => [{ tag: "tr" }], renderHTML: () => ["tr", 0] });
const Tabla = Node.create({
  name: "table", group: "block", content: "tableRow+", isolating: true,
  parseHTML: () => [{ tag: "table" }],
  renderHTML: ({ HTMLAttributes }) => ["table", HTMLAttributes, ["tbody", 0]],
  addProseMirrorPlugins: () => [tableEditing()],
  addKeyboardShortcuts() {
    const ir = (d: 1 | -1) => goToNextCell(d)(this.editor.state, this.editor.view.dispatch);
    return {
      Tab: () => ir(1) || (this.editor.isActive("table") && filaTabla(this.editor, "mas") && ir(1)),
      "Shift-Tab": () => ir(-1),
    };
  },
});
const Papeles = Extension.create({
  name: "papelesDeTabla",
  extendNodeSchema: (ext) => {
    const tableRole = ({ table: "table", tableRow: "row", tableCell: "cell", tableHeader: "header_cell" } as Record<string, string>)[ext.name];
    return tableRole ? { tableRole } : {};
  },
});

// Tipo de párrafo de guion (data-sp="heading|action|character|…"). El formato y las teclas los pone el plugin Guion.
const SpAttr = Extension.create({
  name: "spAttr",
  addGlobalAttributes: () => [{ types: ["paragraph"], attributes: { sp: { default: null, parseHTML: (el) => el.getAttribute("data-sp"), renderHTML: (a) => (a.sp ? { "data-sp": a.sp } : {}) } } }],
});
// Nota al margen sobre un tramo de texto (las exportaciones la ignoran). La herramienta que las ponía se retiró: al abrir el proyecto pasan a
// comentarios (UNI-04, anclas.ts). La marca se declara para no perder las de una versión antigua.
const NotaMargen = Mark.create({
  name: "nota", inclusive: false,
  addAttributes: () => ({ text: { default: "" } }),
  parseHTML: () => [{ tag: "span[data-nota]", getAttrs: (el) => ({ text: (el as HTMLElement).getAttribute("data-nota") ?? "" }) }],
  renderHTML: ({ HTMLAttributes }) => ["span", { "data-nota": HTMLAttributes.text, class: "nota", title: HTMLAttributes.text }, 0],
});

// In TipTap, the text with the format «code» accepts no other mark: a comment on it, or its deletion with the record on, would not stay.
// The keys that `atajos.ts` has are not of TipTap: the user can change them, and Ctrl+Shift+S is «Save as» and not the strikethrough (EDI-13).
const enTabla = (k: string) => { const p = k.split("-"), letra = p.pop()!.toUpperCase(); return DE_FABRICA.has(["Mod", "Alt", "Shift"].filter((m) => p.includes(m)).map((m) => (m === "Mod" ? "Ctrl" : m) + "+").join("") + letra); };
const Basico = StarterKit.extend({
  addExtensions() {
    return this.parent!().map((x) => (x as Mark).extend({
      ...(x.name === "code" ? { excludes: "bold italic strike underline link" } : {}),
      addKeyboardShortcuts() { return Object.fromEntries(Object.entries(this.parent?.() ?? {}).filter(([k]) => !enTabla(k))); },
    }));
  },
}).configure({ link: { openOnClick: false } }); // a click puts the cursor: `Teclas` opens the link with Ctrl
export const NUCLEO = [Basico, ...MARCAS, SpAttr, NotaMargen, Nota, Imagen, Tabla, Fila, celda("tableCell", "td"), celda("tableHeader", "th"), Papeles];
export const LEER_TEXTO = { preserveWhitespace: true } as const; // sin esto, el espacio al final de un párrafo se pierde al reabrir

// ---------- Acciones de la barra de formato ----------
export async function insertarNota(editor: Editor) {
  const x = await ask(t("nota.ask"), "", { largo: true });
  // la llamada va detrás de lo seleccionado, sin reemplazarlo
  if (x?.trim() && !editor.isDestroyed) editor.chain().focus().insertContentAt(editor.state.selection.to, { type: "pie", attrs: { texto: x.trim() } }).run();
}
const ponerImagen = (editor: Editor, r: { url: string; w: number; h: number }, attrs: object) => editor.chain().focus().insertContent({ type: "imagen", attrs: { src: r.url, w: r.w, h: r.h, ...attrs } }).run();
// `ancho`: the pixels that the page of the book needs. Without an answer to the form, the image goes in with the name of its file.
export async function insertarImagen(editor: Editor, error: (m: string) => void, ancho: number) {
  try {
    const r = await elegirImagen(ancho, true);
    if (!r || editor.isDestroyed) return;
    const x = await formulario(t("fmt.img"), deImagen({ alt: r.nombre }));
    if (!editor.isDestroyed) ponerImagen(editor, r, x && x !== "quitar" ? aAttrs(x) : { alt: limpio(r.nombre) });
  } catch { error(t("img.bad")); }
}
// A mark on the selection, or on the words that already have it. «» takes it away.
export function ponerMarca(editor: Editor, marca: "indice" | "idioma", id: string) {
  const { schema, selection, tr } = editor.state, tipo = schema.marks[marca], previa = editor.getAttributes(marca).id as string | undefined;
  let { from, to } = selection;
  if (selection.empty && previa) ({ from, to } = getMarkRange(selection.$from, tipo, { id: previa }) ?? selection);
  if (previa) tr.removeMark(from, to, tipo.create({ id: previa }));
  if (id) tr.addMark(from, to, tipo.create({ id }));
  editor.view.dispatch(tr);
  editor.view.focus();
}
export function insertarTabla(editor: Editor) {
  const fila = (tipo: string) => ({ type: "tableRow", content: Array.from({ length: 3 }, () => ({ type: tipo, content: [{ type: "paragraph" }] })) });
  editor.chain().focus().insertContent({ type: "table", content: [fila("tableHeader"), fila("tableCell"), fila("tableCell")] }).run();
}
const ORDENES = { mas: addRowAfter, menos: deleteRow, masCol: addColumnAfter, menosCol: deleteColumn, quitar: deleteTable };
export function filaTabla(editor: Editor, que: keyof typeof ORDENES) {
  const ok = ORDENES[que](editor.state, editor.view.dispatch);
  editor.view.focus();
  return ok;
}

// The quotes, the dash and the ellipsis of the language, while you write (EDI-11). What you typed goes first, so that Ctrl+Z gives it back.
export const Tipografia = (estilo: () => Estilo | null) => Extension.create({
  name: "tipografia",
  addProseMirrorPlugins: () => [new Plugin({
    props: {
      handleTextInput(view, from, to, text) {
        const e = estilo(), $f = view.state.doc.resolve(from), codigo = view.state.schema.marks.code;
        if (!e || text.length !== 1 || $f.parent.type.spec.code || codigo?.isInSet(view.state.storedMarks ?? $f.marks())) return false;
        const r = alTeclear($f.parent.textBetween(0, $f.parentOffset, undefined, "\ufffc"), text, e);
        if (!r) return false;
        view.dispatch(view.state.tr.insertText(text, from, to));
        view.dispatch(closeHistory(view.state.tr).insertText(r.texto, from - r.borrar, from + 1).scrollIntoView());
        return true;
      },
    },
  })],
});

// What comes from the clipboard (EDI-10): the clean HTML, a cut of scene that is only text, and an image that comes alone. Ctrl+Shift+V pastes only text.
export const Pegado = (con: () => { avisar: (m: string) => void; anchoImagen: number }) => Extension.create({
  name: "pegado",
  addProseMirrorPlugins() {
    const { editor } = this;
    return [new Plugin({
      props: {
        transformPastedHTML: (h) => limpiarPegado(h),
        transformPastedText: nfc,
        clipboardTextParser(texto, $en, plano, view) {
          const lineas = texto.split(/(?:\r\n?|\n)+/), { nodes } = view.state.schema;
          if (plano || !lineas.some(esCorteEscena)) return null as unknown as Slice; // the usual way
          return Slice.maxOpen(Fragment.from(lineas.filter((l) => l.trim()).map((l) => (esCorteEscena(l) ? nodes.horizontalRule.create() : nodes.paragraph.create(null, view.state.schema.text(l, $en.marks()))))));
        },
        handlePaste(_, ev, slice) {
          const fotos = [...(ev.clipboardData?.files ?? [])].filter((f) => f.type.startsWith("image/"));
          if (!fotos.length || slice.content.textBetween(0, slice.content.size, " ", " ").trim()) return false; // Word sends its text and also an image of it
          void (async () => { for (const f of fotos) { const r = await reducir(f, con().anchoImagen, true); if (!editor.isDestroyed) ponerImagen(editor, r, { alt: "" }); } })().catch(() => con().avisar(t("img.bad")));
          return true;
        },
      },
    })];
  },
});

// «Show hidden characters» (EDI-12): one of the marks of the menu «Resaltar».
export const Ocultos = decorar("ocultos", (s) => ocultosEn(s).map(({ from, to, nombre, signo }) => ({ from, to, class: "oculto", title: t(nombre as Key), attrs: { "data-signo": signo } })));

// Marca con «actual» el bloque de primer nivel donde está el cursor: el CSS atenúa los demás (ajuste «Foco en el párrafo»).
export const ParrafoActual = Extension.create({
  name: "parrafoActual",
  addProseMirrorPlugins: () => [new Plugin({
    props: {
      decorations: (state) => {
        const $p = state.selection.$from;
        if ($p.depth < 1) return null;
        const ini = $p.before(1);
        return DecorationSet.create(state.doc, [Decoration.node(ini, ini + $p.node(1).nodeSize, { class: "actual" })]);
      },
    },
  })],
});
