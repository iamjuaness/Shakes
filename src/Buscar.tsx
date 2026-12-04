// Buscar como en Word: panel lateral con los resultados de todo el libro y las coincidencias resaltadas en el texto.
import { useEffect, useMemo, useRef, useState } from "react";
import { Extension } from "@tiptap/react";
import type { Editor } from "@tiptap/react";
import { Plugin, TextSelection } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import type { Node as PMNode } from "@tiptap/pm/model";
import { coincidencias, patron } from "./tree";
import type { BuscarOpc, Node } from "./tree";
import { t } from "./i18n";

// Lo que se resalta en los editores abiertos: lo fija el panel; `activo` = nº de la coincidencia elegida en el capítulo actual.
export const resaltado = { re: null as RegExp | null, activo: -1 };

// Posiciones de cada coincidencia en el documento, bloque a bloque (igual que `bloquesTexto` sobre el HTML).
export function posiciones(doc: PMNode, re: RegExp | null): { from: number; to: number }[] {
  const out: { from: number; to: number }[] = [];
  if (!re) return out;
  doc.descendants((nodo, pos) => {
    if (!nodo.isTextblock) return true;
    let texto = "";
    nodo.forEach((h) => { texto += h.isText ? h.text! : h.type.name === "hardBreak" ? "\n" : "￼"; }); // cada hoja en línea ocupa 1 posición
    for (const m of texto.matchAll(re)) if (m[0]) out.push({ from: pos + 1 + m.index!, to: pos + 1 + m.index! + m[0].length });
    return false;
  });
  return out;
}

let cache: { doc: PMNode; re: RegExp | null; activo: number; set: DecorationSet } | null = null;
export const Resaltar = Extension.create({
  name: "resaltarBusqueda",
  addProseMirrorPlugins: () => [new Plugin({
    props: {
      decorations(state) {
        const { re, activo } = resaltado;
        if (!re) return null;
        if (cache?.doc !== state.doc || cache.re !== re || cache.activo !== activo) {
          cache = { doc: state.doc, re, activo, set: DecorationSet.create(state.doc, posiciones(state.doc, re).map((p, i) => Decoration.inline(p.from, p.to, { class: i === activo ? "hallado activo" : "hallado" }))) };
        }
        return cache.set;
      },
    },
  })],
});
export const repintar = (e: Editor | null) => { if (e && !e.isDestroyed) e.view.dispatch(e.state.tr.setMeta("resaltarBusqueda", true)); };

// Selecciona la n-ésima coincidencia y la lleva a la vista (sin quitar el foco del panel).
export function irA(e: Editor, n: number) {
  const p = posiciones(e.state.doc, resaltado.re)[n];
  resaltado.activo = n;
  if (!p) return repintar(e);
  e.view.dispatch(e.state.tr.setSelection(TextSelection.create(e.state.doc, p.from, p.to)));
  const el = e.view.domAtPos(p.from).node;
  (el instanceof Element ? el : el.parentElement)?.scrollIntoView({ block: "center" });
}

export function PanelBuscar({ book, actual, editor, onOpen, onReplaceAll, onClose, reemplazo, k }: {
  book: Node;
  actual: string | undefined; // capítulo abierto en el editor
  editor: () => Editor | null;
  onOpen: (id: string, n: number) => void; // abrir otro capítulo y elegir su coincidencia n
  onReplaceAll: (q: string, r: string, o: BuscarOpc) => void;
  onClose: () => void;
  reemplazo: boolean; // abrir con «Reemplazar» desplegado (Ctrl+H)
  k: number; // cambia con cada Ctrl+F: vuelve el foco al campo
}) {
  const [q, setQ] = useState("");
  const [r, setR] = useState("");
  const [o, setO] = useState<BuscarOpc>({});
  const [ver, setVer] = useState(reemplazo);
  const [i, setI] = useState(-1); // resultado elegido (índice en la lista global)
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => { input.current?.focus(); input.current?.select(); }, [k]);
  useEffect(() => { if (reemplazo) setVer(true); }, [k, reemplazo]);
  const lista = useMemo(() => coincidencias(book, q, o), [book, q, o]);
  // Resaltar en el editor al escribir; al cerrar el panel se quita.
  useEffect(() => { resaltado.re = patron(q, o); resaltado.activo = -1; setI(-1); repintar(editor()); }, [q, o]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { resaltado.re = null; resaltado.activo = -1; repintar(editor()); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  function elegir(k: number) {
    if (!lista.length) return;
    const j = (k + lista.length) % lista.length, c = lista[j];
    setI(j);
    const e = editor();
    if (c.scene.id === actual && e) irA(e, c.n);
    else onOpen(c.scene.id, c.n);
  }
  function reemplazarUno() {
    const c = lista[i], e = editor();
    if (!c || !e || c.scene.id !== actual) return elegir(Math.max(i, 0));
    const p = posiciones(e.state.doc, resaltado.re)[c.n];
    if (!p) return;
    e.view.dispatch(e.state.tr.insertText(r, p.from, p.to));
    // la siguiente ocupa ahora el mismo número: se elige tras recalcular la lista
    setTimeout(() => { const ed = editor(); if (ed) irA(ed, c.n); }, 0);
  }
  const caps = new Set(lista.map((c) => c.scene.id)).size;
  let ultimo = "";

  return (
    <aside className="findpane" aria-label={t("se.title")} onKeyDown={(e) => { if (e.key === "Escape") onClose(); }}>
      <header>
        <strong>{t("se.title")}</strong>
        <span className="spacer" />
        <button className="x" aria-label={t("se.close")} title={t("se.close")} onClick={onClose}>×</button>
      </header>
      <div className="campo">
        <input ref={input} type="search" placeholder={t("se.find")} aria-label={t("se.find")} value={q} onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); elegir(e.shiftKey ? i - 1 : i + 1); } }} />
        <button aria-label={t("se.prev")} title={`${t("se.prev")} (Shift+Intro)`} disabled={!lista.length} onClick={() => elegir(i - 1)}>▲</button>
        <button aria-label={t("se.next")} title={`${t("se.next")} (Intro)`} disabled={!lista.length} onClick={() => elegir(i + 1)}>▼</button>
      </div>
      <div className="opts">
        <label><input type="checkbox" checked={!!o.caso} onChange={(e) => setO({ ...o, caso: e.target.checked })} /> {t("se.case")}</label>
        <label><input type="checkbox" checked={!!o.palabra} onChange={(e) => setO({ ...o, palabra: e.target.checked })} /> {t("se.whole")}</label>
      </div>
      <details open={ver} onToggle={(e) => setVer((e.target as HTMLDetailsElement).open)}>
        <summary>{t("se.showReplace")}</summary>
        <div className="campo">
          <input type="text" placeholder={t("se.replaceWith")} aria-label={t("se.replaceWith")} value={r} onChange={(e) => setR(e.target.value)} />
        </div>
        <div className="row">
          <button disabled={!lista.length} onClick={reemplazarUno}>{t("se.replaceOne")}</button>
          <button disabled={!lista.length} onClick={() => onReplaceAll(q, r, o)}>{t("se.replaceAll")}</button>
        </div>
      </details>
      <p className="muted cuenta" role="status">
        {!q ? t("se.hint") : !lista.length ? t("se.none") : i >= 0 ? t("se.count", { i: i + 1, n: lista.length }) : t("se.hits", { n: lista.length, s: caps })}
      </p>
      <ol className="resultados">
        {lista.map((c, k) => {
          const cab = c.scene.id !== ultimo;
          ultimo = c.scene.id;
          return (
            <li key={c.scene.id + c.n}>
              {cab && <div className="cap">{c.path ? `${c.path} › ` : ""}{c.scene.title}</div>}
              <button className={k === i ? "on" : ""} onClick={() => elegir(k)}>{c.antes}<mark>{c.texto}</mark>{c.despues}</button>
            </li>
          );
        })}
      </ol>
    </aside>
  );
}
