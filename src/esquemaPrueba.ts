// A small schema like the one of the editor, for the tests of the recorded changes that run without a browser.
import { Schema, type Node as PMNode } from "@tiptap/pm/model";

const rp = { rp: { default: null } };
export const schema = new Schema({
  nodes: {
    doc: { content: "block+" }, paragraph: { group: "block", content: "inline*", attrs: rp }, heading: { group: "block", content: "inline*", attrs: rp },
    blockquote: { group: "block", content: "block+" }, bulletList: { group: "block", content: "listItem+" }, listItem: { content: "paragraph block*" },
    horizontalRule: { group: "block", attrs: { ...rp, escena: { default: null } } }, imagen: { group: "block", attrs: { ...rp, src: { default: "" } } }, codeBlock: { group: "block", content: "text*", marks: "", attrs: rp },
    table: { group: "block", content: "tableRow+", attrs: rp, tableRole: "table" }, tableRow: { content: "tableCell+", tableRole: "row" }, tableCell: { content: "paragraph+", tableRole: "cell", isolating: true },
    text: { group: "inline" }, hardBreak: { group: "inline", inline: true }, pie: { group: "inline", inline: true, attrs: { texto: { default: "" } } },
  },
  marks: { comentario: { attrs: { id: {} }, excludes: "", inclusive: false }, insertado: { attrs: { id: {} } }, borrado: { attrs: { id: {} }, inclusive: false }, formato: { attrs: { id: {} }, inclusive: false }, bold: {}, italic: {}, link: { attrs: { href: {} } } },
});
export const p = (...x: (string | PMNode)[]) => schema.node("paragraph", null, x.map((y) => (typeof y === "string" ? schema.text(y) : y)));
export const t = (s: string, ...m: string[]) => schema.text(s, m.map((x) => { const [tipo, v] = x.split("="); return schema.mark(tipo, v ? (tipo === "link" ? { href: v } : { id: v }) : null); }));
export const doc = (...x: PMNode[]) => schema.node("doc", null, x);
export const li = (...x: PMNode[]) => schema.node("listItem", null, x);
export const lista = (...x: PMNode[]) => schema.node("bulletList", null, x);
export const tabla = (...filas: string[][]) => schema.node("table", null, filas.map((f) => schema.node("tableRow", null, f.map((c) => schema.node("tableCell", null, [p(...(c ? [c] : []))])))));
export const corte = (escena: string | null = null) => schema.node("horizontalRule", { escena });
