// The metre of a poem in the editor (FMT-02): the number of syllables and the letter of the rhyme in the margin, and the synalephas. A click on one
// breaks it or joins it again: the mark `hiato` on its space keeps that choice in the text. The numbers come from `metrica.ts`.
import { Extension } from "@tiptap/react";
import type { Node as PMNode } from "@tiptap/pm/model";
import { Plugin, PluginKey, type EditorState } from "@tiptap/pm/state";
import { Decoration, DecorationSet, type EditorView } from "@tiptap/pm/view";
import { apagada, pideRecalcular, recalcular } from "./comun/decorar";
import { t } from "./i18n";
import { HIATO, conMedida, enEstrofas, esquema, medir } from "./metrica";

interface Verso { texto: string; de: number }
// The verses of the text. A text that the revision deleted is not there: one sign for each position keeps the numbers correct.
function versosDoc(doc: PMNode): Verso[][] {
  const parrafos: (Verso[] | null)[] = [];
  doc.descendants((n, pos) => {
    if (n.type.name !== "paragraph") { if (n.isTextblock || n.isAtom) parrafos.push(null); return !n.isTextblock; }
    const vs: Verso[] = [{ texto: "", de: pos + 1 }];
    n.forEach((h, en) => {
      if (h.type.name === "hardBreak") { vs.push({ texto: "", de: pos + 2 + en }); return; }
      const fuera = !h.isText || h.marks.some((m) => m.type.name === "borrado");
      vs[vs.length - 1].texto += fuera ? "\ufffc".repeat(h.nodeSize) : h.marks.some((m) => m.type.name === "hiato") ? HIATO.repeat(h.nodeSize) : h.text;
    });
    parrafos.push(vs);
    return false;
  });
  return enEstrofas(parrafos, (v) => !/[^\s\ufffc]/.test(v.texto));
}

// `antes`: the marks that are there. Only the ones that changed are made again: ProseMirror takes much more time to make the whole set.
function marcas(doc: PMNode, lang: string, antes: DecorationSet): DecorationSet {
  if (apagada("metrica")) return DecorationSet.empty;
  const inline = (de: number, attrs: Record<string, string>, sinalefa = false) => Decoration.inline(de, de + 1, attrs, { sinalefa, dice: Object.values(attrs).join() }), nombre = (d: Decoration) => `${d.from} ${d.to} ${d.spec.dice}`;
  const estrofas = versosDoc(doc), { rima } = esquema(estrofas.flatMap((e, i) => [...(i ? [""] : []), ...e.map((v) => v.texto)]), lang), letras = rima.replace(/ /g, "");
  const out = estrofas.flat().flatMap(({ texto, de }, i) => {
    const m = medir(texto, lang), letra = letras[i] ?? "", inicio = texto.search(/\S/);
    const union = (en: number, junta: boolean) => inline(de + en, { class: junta ? "sinalefa" : "sinalefa rota", title: t(junta ? "met.romper" : "met.unir") }, true);
    return [inline(de + inicio, { class: "metro", "data-metro": `${m.silabas}${letra ? ` ${letra === "-" ? "–" : letra}` : ""}` }), ...m.sinalefas.map((x) => union(x, true)), ...m.rotas.map((x) => union(x, false))];
  });
  const viejas = new Map(antes.find().map((d) => [nombre(d), d])), nuevas = out.filter((d) => !viejas.delete(nombre(d)));
  return antes.remove([...viejas.values()]).add(doc, nuevas);
}

const clave = new PluginKey<DecorationSet>("metrica");
const uniones = (s: EditorState, de?: number, a?: number) => clave.getState(s)?.find(de, a, (x) => x.sinalefa) ?? [];
// Breaks or joins the synalepha that is nearest to `pos`, in the same paragraph. false: there is none.
export function alternarSinalefa(view: EditorView, pos = view.state.selection.from): boolean {
  const { state } = view, $p = state.doc.resolve(pos), hiato = state.schema.marks.hiato, [x] = uniones(state, $p.start(), $p.end()).sort((a, b) => Math.abs(a.from - pos) - Math.abs(b.from - pos));
  if (!x) return false;
  view.dispatch(state.doc.rangeHasMark(x.from, x.to, hiato) ? state.tr.removeMark(x.from, x.to, hiato) : state.tr.addMark(x.from, x.to, hiato.create({ id: "1" })));
  return true;
}

// The marks move with the text at each key, and they are calculated again when the user stops: a rhyme can change the letters of the whole poem.
export const Metrica = (lang: string, activo: () => boolean) => Extension.create({
  name: "metrica",
  addProseMirrorPlugins() {
    const sirve = () => activo() && conMedida(lang), ver = (doc: PMNode, antes: DecorationSet) => (sirve() ? marcas(doc, lang, antes) : DecorationSet.empty);
    return [new Plugin({
      key: clave,
      state: { init: (_, s) => ver(s.doc, DecorationSet.empty), apply: (tr, x) => { const y = tr.docChanged ? x.map(tr.mapping, tr.doc) : x; return pideRecalcular(tr, "metrica") ? ver(tr.doc, y) : y; } },
      view: () => {
        let espera: ReturnType<typeof setTimeout> | undefined;
        return { update: (v, antes) => { if (v.state.doc === antes.doc || !sirve()) return; clearTimeout(espera); espera = setTimeout(() => recalcular(v, "metrica"), 150); }, destroy: () => clearTimeout(espera) };
      },
      props: {
        decorations: (s) => clave.getState(s),
        attributes: (s): Record<string, string> => (clave.getState(s) !== DecorationSet.empty ? { class: "con-metro" } : {}),
        handleClick: (view, pos, e) => view.editable && !!(e.target as Element).closest?.(".sinalefa") && alternarSinalefa(view, pos),
      },
    })];
  },
});
