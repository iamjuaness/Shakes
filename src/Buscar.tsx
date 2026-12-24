// Buscar como en Word: panel lateral con los resultados de todo el libro y las coincidencias resaltadas en el texto.
import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { Extension } from "@tiptap/react";
import type { Editor } from "@tiptap/react";
import { Plugin, PluginKey, TextSelection, type EditorState } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import type { Node as PMNode } from "@tiptap/pm/model";
import { buscarAparte } from "./aparte";
import { antesDe, coincidencias, hallar, patron, reemplazoDe, scenes } from "./tree";
import type { BuscarOpc, Coincidencia, Node, Rango } from "./tree";
import { t } from "./i18n";
import { Icon } from "./ui/Icon";
import { useFocusBack } from "./ui/keyboard";

// Lo que se resalta en los editores abiertos: lo fija el panel. `activo`: la coincidencia elegida en el capítulo actual.
export type Lugar = Pick<Coincidencia, "bloque" | "ini" | "fin">;
const resaltado = { re: null as RegExp | null, o: {} as BuscarOpc, activo: null as Lugar | null };

// The blocks of the document, with the same text as `bloquesDe` gives for its HTML. `trozos`: where each piece is in the text and in the document.
// What a revision deleted is not there, and a note has no text. A deleted break joins two paragraphs.
export interface BloqueDoc { texto: string; trozos: [en: number, pos: number, largo: number][] }
export function bloquesDoc(doc: PMNode): BloqueDoc[] {
  const out: BloqueDoc[] = [];
  let sigue = false; // nothing, only a break, is between the last block and this one
  doc.descendants((nodo, pos) => {
    const borrado = nodo.attrs.rp?.includes("del:");
    if (!nodo.isTextblock) { if (borrado || nodo.isLeaf) sigue = false; return !borrado; }
    if (!borrado || !sigue) out.push({ texto: "", trozos: [] });
    sigue = true;
    const b = out[out.length - 1];
    nodo.forEach((h, en) => {
      const s = h.marks.some((m) => m.type.name === "borrado") ? "" : h.isText ? h.text! : h.type.name === "hardBreak" ? "\n" : "";
      if (s) { b.trozos.push([b.texto.length, pos + 1 + en, s.length]); b.texto += s; }
    });
    return false;
  });
  return out;
}
// The pieces of the document that hold a part of a block, in order.
const trozosDe = (b: BloqueDoc | undefined, { ini, fin }: { ini: number; fin: number }) =>
  (b?.trozos ?? []).flatMap(([en, pos, largo]) => { const a = Math.max(ini, en), z = Math.min(fin, en + largo); return a < z ? [{ from: pos + a - en, to: pos + z - en }] : []; });
const tramoEn = (b: BloqueDoc | undefined, l: Lugar) => { const ts = trozosDe(b, l); return ts.length ? { from: ts[0].from, to: ts[ts.length - 1].to } : null; };
// A selection of the document, as a part of the chapter. null: it has no text.
export function rangoDe(doc: PMNode, from: number, to: number): Rango | null {
  let r = null as Rango | null;
  for (const [k, { trozos }] of bloquesDoc(doc).entries()) for (const [en, pos, largo] of trozos) {
    const a = Math.max(from, pos), z = Math.min(to, pos + largo);
    if (a < z) r = { ini: r?.ini ?? [k, en + a - pos], fin: [k, en + z - pos] };
  }
  return r;
}

// Each editor keeps the part where the user searches («Selección»). It follows the text when the text changes.
const clave = new PluginKey<{ from: number; to: number } | null>("resaltarBusqueda");
export const rangoEn = (s: EditorState): Rango | null => { const r = clave.getState(s); return r ? rangoDe(s.doc, r.from, r.to) : null; };
let cache: { doc: PMNode; re: RegExp; o: BuscarOpc; activo: Lugar | null; rango: unknown; set: DecorationSet } | null = null;
export const Resaltar = Extension.create({
  name: "resaltarBusqueda",
  addProseMirrorPlugins: () => [new Plugin({
    key: clave,
    state: {
      init: () => null as { from: number; to: number } | null,
      apply: (tr, r) => { const m = tr.getMeta(clave); return m !== undefined ? m : r && tr.docChanged ? { from: tr.mapping.map(r.from, 1), to: tr.mapping.map(r.to, -1) } : r; },
    },
    props: {
      decorations(state) {
        const { re, o, activo } = resaltado, rango = clave.getState(state);
        if (!re) return null;
        if (cache?.doc !== state.doc || cache.re !== re || cache.o !== o || cache.activo !== activo || cache.rango !== rango) {
          const parte = { ...o, rango: (rango && rangoEn(state)) ?? undefined };
          const set = DecorationSet.create(state.doc, bloquesDoc(state.doc).flatMap((b, k) => hallar(b, k, re, parte).flatMap((m) => {
            const p = tramoEn(b, { bloque: k, ini: m.index!, fin: m.index! + m[0].length });
            return p ? [Decoration.inline(p.from, p.to, { class: activo?.bloque === k && activo.ini === m.index ? "hallado activo" : "hallado" })] : [];
          })));
          cache = { doc: state.doc, re, o, activo, rango, set };
        }
        return cache.set;
      },
    },
  })],
});
export const repintar = (e: Editor | null) => { if (e && !e.isDestroyed) e.view.dispatch(e.state.tr.setMeta("resaltarBusqueda", true)); };

// Selecciona una coincidencia y la lleva a la vista (sin quitar el foco del panel).
export function irA(e: Editor, c: Lugar) {
  const p = tramoEn(bloquesDoc(e.state.doc)[c.bloque], c);
  resaltado.activo = c;
  if (!p) return repintar(e);
  e.view.dispatch(e.state.tr.setSelection(TextSelection.create(e.state.doc, p.from, p.to)));
  const el = e.view.domAtPos(p.from).node;
  (el instanceof Element ? el : el.parentElement)?.scrollIntoView({ block: "center" });
}

// A regular expression runs in a Worker. The others are fast, and their result is there at once.
const PAUSA = 200, NADA: Coincidencia[] = [];
function useLista(book: Node, q: string, o: BuscarOpc): { lista: Coincidencia[]; error: string; listo: boolean } {
  const [r, setR] = useState<{ q: string; o: unknown; lista: Coincidencia[]; error: string }>({ q: "", o: null, lista: NADA, error: "" });
  const directa = useMemo(() => (o.regex ? null : coincidencias(book, q, o)), [book, q, o]);
  useEffect(() => {
    if (!o.regex) return;
    try { if (!patron(q, o)) return setR({ q, o, lista: NADA, error: "" }); }
    catch (e) { return setR({ q, o, lista: NADA, error: t("se.mala", { e: String((e as Error).message).replace(/^.*\/\w*: /, "") }) }); }
    let parar = () => {};
    const reloj = setTimeout(() => { parar = buscarAparte(book, q, o, (l) => setR({ q, o, lista: l ?? NADA, error: l ? "" : t("se.lenta") })); }, PAUSA);
    return () => { clearTimeout(reloj); parar(); };
  }, [book, q, o]);
  const suya = r.q === q && r.o === o; // the answer to another question is not shown
  return directa ? { lista: directa, error: "", listo: true } : { lista: suya ? r.lista : NADA, error: suya ? r.error : "", listo: suya && !r.error };
}

type Ambito = "libro" | "capitulo" | "seleccion";
export function PanelBuscar({ book, actual, editor, onOpen, onReplaceAll, onClose, vaciar, reemplazo, k }: {
  book: Node;
  actual: string | undefined; // capítulo abierto en el editor
  editor: () => Editor | null;
  onOpen: (id: string, c: Lugar) => void; // abrir otro capítulo y elegir su coincidencia
  onReplaceAll: (q: string, r: string, o: BuscarOpc) => void;
  onClose: () => void;
  vaciar: () => void; // moves the last letters from the editor to `book` (REN-03)
  reemplazo: boolean; // abrir con «Reemplazar» desplegado (Ctrl+H)
  k: number; // cambia con cada Ctrl+F: vuelve el foco al campo
}) {
  const caja = useRef<HTMLElement>(null);
  useFocusBack(caja);
  const [q, setQ] = useState("");
  const [r, setR] = useState("");
  const [opc, setOpc] = useState<BuscarOpc>({});
  const [ambito, setAmbito] = useState<Ambito>("libro");
  const [ver, setVer] = useState(reemplazo);
  const [i, setI] = useState(-1); // resultado elegido (índice en la lista global)
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => { input.current?.focus(); input.current?.select(); }, [k]);
  useEffect(() => { if (reemplazo) setVer(true); }, [k, reemplazo]);
  // The part to search in. Its place in the chapter changes with the text, so it is read again when the book changes.
  const rango = ambito === "seleccion" ? editor() && rangoEn(editor()!.state) : null, sitio = JSON.stringify(rango);
  const o = useMemo<BuscarOpc>(() => ({ ...opc, ...(ambito !== "libro" ? { solo: actual } : {}), ...(rango ? { rango } : {}) }), [opc, ambito, ambito !== "libro" && actual, sitio]); // eslint-disable-line react-hooks/exhaustive-deps
  const { lista, error, listo } = useLista(book, q, o);
  const marcar = (from?: number, to?: number) => { const e = editor(); if (e && !e.isDestroyed) e.view.dispatch(e.state.tr.setMeta(clave, from === undefined ? null : { from, to })); };
  function elegirAmbito(a: Ambito) {
    const s = editor()?.state.selection;
    if (a === "seleccion" && s && !s.empty) marcar(s.from, s.to); else marcar();
    setAmbito(a === "seleccion" && (!s || s.empty) ? "capitulo" : a);
  }
  useEffect(() => { if (ambito === "seleccion") elegirAmbito("capitulo"); }, [actual]); // eslint-disable-line react-hooks/exhaustive-deps -- the part belonged to the chapter before
  // Resaltar en el editor al escribir; al cerrar el panel se quita. A regular expression is shown only after the Worker finished it on time.
  useEffect(() => { resaltado.re = listo ? patron(q, opc) : null; resaltado.o = opc; resaltado.activo = null; setI(-1); repintar(editor()); }, [q, opc, ambito, listo]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { resaltado.re = null; resaltado.activo = null; marcar(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  function elegir(k: number) {
    if (!lista.length) return;
    const j = (k + lista.length) % lista.length, c = lista[j];
    setI(j);
    const e = editor();
    if (c.scene.id === actual && e) irA(e, c);
    else onOpen(c.scene.id, c);
  }
  // After a replacement, the next result is the first one after the new text: the new text can contain what the user searches (EDI-04).
  const tras = useRef<[bloque: number, letra: number] | null>(null);
  useEffect(() => {
    const p = tras.current;
    if (!p || !listo) return;
    tras.current = null;
    const caps = scenes(book).map((s) => s.scene.id), aqui = caps.indexOf(actual!);
    const j = lista.findIndex((c) => { const n = caps.indexOf(c.scene.id); return n > aqui || (n === aqui && antesDe(p, [c.bloque, c.ini])); });
    if (j >= 0) elegir(j); else { setI(-1); resaltado.activo = null; repintar(editor()); }
  }, [lista]); // eslint-disable-line react-hooks/exhaustive-deps
  function reemplazarUno() {
    const c = lista[i], e = editor(), re = resaltado.re;
    if (!c || !e || !re || c.scene.id !== actual) return elegir(Math.max(i, 0));
    const b = bloquesDoc(e.state.doc)[c.bloque], m = b && hallar(b, c.bloque, re, opc).find((x) => x.index === c.ini);
    if (!m) return vaciar(); // the text changed after the search: the list comes again
    const por = reemplazoDe(r, m, opc), tr = e.state.tr;
    trozosDe(b, { ini: c.ini, fin: c.ini + m[0].length }).reverse().forEach(({ from, to }, n, ts) => tr.insertText(n === ts.length - 1 ? por : "", from, to)); // a note inside the result stays
    tras.current = [c.bloque, c.ini + por.length];
    e.view.dispatch(tr);
    vaciar();
  }
  const caps = new Set(lista.map((c) => c.scene.id)).size, vistos = useDeferredValue(lista); // a common word has 1000 rows: the letters go first
  let ultimo = "";
  const casilla = (nombre: "caso" | "palabra" | "regex", texto: string) => <label><input type="checkbox" checked={!!opc[nombre]} onChange={(e) => setOpc({ ...opc, [nombre]: e.target.checked })} /> {texto}</label>;

  return (
    <aside ref={caja} className="findpane" aria-label={t("se.title")} onFocus={vaciar} onKeyDown={(e) => { if (e.key === "Escape") onClose(); }}>
      <header className="side-head">
        <h2>{t("se.title")}</h2>
        <button className="icon" aria-label={t("se.close")} title={t("se.close")} onClick={onClose}><Icon name="close" /></button>
      </header>
      <div className="campo">
        <input ref={input} type="search" placeholder={t("se.find")} aria-label={t("se.find")} aria-invalid={!!error} value={q} onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); elegir(e.shiftKey ? i - 1 : i + 1); } }} />
        <button className="icon" aria-label={t("se.prev")} title={`${t("se.prev")} (Shift+Intro)`} disabled={!lista.length} onClick={() => elegir(i - 1)}><Icon name="up" /></button>
        <button className="icon" aria-label={t("se.next")} title={`${t("se.next")} (Intro)`} disabled={!lista.length} onClick={() => elegir(i + 1)}><Icon name="down" /></button>
      </div>
      <div className="opts">
        {casilla("caso", t("se.case"))}{casilla("palabra", t("se.whole"))}{casilla("regex", t("se.regex"))}
        <select aria-label={t("se.ambito")} value={ambito} onChange={(e) => elegirAmbito(e.target.value as Ambito)}>
          {(["libro", "capitulo", "seleccion"] as const).map((a) => <option key={a} value={a}>{t(`se.ambito.${a}`)}</option>)}
        </select>
        <select aria-label={t("se.en")} value={opc.en ?? ""} onChange={(e) => setOpc({ ...opc, en: (e.target.value || undefined) as BuscarOpc["en"] })}>
          <option value="">{t("se.en.todo")}</option><option value="dialogo">{t("se.en.dialogo")}</option><option value="narracion">{t("se.en.narracion")}</option>
        </select>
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
      <p className={error ? "warn cuenta" : "muted cuenta"} role="status">
        {error ? error : !q ? t(opc.regex ? "se.hint.regex" : "se.hint") : !listo ? t("se.buscando") : !lista.length ? t("se.none") : i >= 0 ? t("se.count", { i: i + 1, n: lista.length }) : t("se.hits", { n: lista.length, s: caps })}
      </p>
      <ol className="resultados">
        {vistos.map((c, k) => {
          const cab = c.scene.id !== ultimo;
          ultimo = c.scene.id;
          return (
            <li key={`${c.scene.id} ${c.bloque} ${c.ini}`}>
              {cab && <div className="cap">{c.path ? `${c.path} › ` : ""}{c.scene.title}</div>}
              <button className={k === i ? "on" : ""} onClick={() => { if (vistos === lista) elegir(k); }}>{c.antes}<mark>{c.texto}</mark>{c.despues}</button>
            </li>
          );
        })}
      </ol>
    </aside>
  );
}
