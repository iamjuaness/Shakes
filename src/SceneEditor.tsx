// The editor of a chapter. The text lives here while you write; `textoVivo.ts` moves it to the project (REN-03).
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Editor, EditorContent, Extension, createDocument, useEditorState } from "@tiptap/react";
import { closeHistory } from "@tiptap/pm/history";
import type { Node as PMNode } from "@tiptap/pm/model";
import { EditorState, Selection } from "@tiptap/pm/state";
import { FORMATOS, type Card, type Formato } from "./tree";
import { contar } from "./texto";
import { anadirTermino, comoFichas, leerTerminos } from "./estilo";
import { Resaltar } from "./Buscar";
import { apagarMarcas, recalcular } from "./comun/decorar";
import { LEER_TEXTO, NUCLEO, Ocultos, ParrafoActual, Pegado, Tipografia, filaTabla } from "./editorExtra";
import { ACCIONES, type IdDe } from "./atajos";
import { COMILLAS, CON_NOMBRE, SIMBOLOS, usado } from "./caracteres";
import { Cortes, Registrado, comentariosEnTexto, escenaEn, type Registrador } from "./marcas";
import { ORDENES, Teclas, type Mando } from "./ordenes";
import { getSettings, saveSettings, teclaDe, useSettings } from "./settings";
import { estiloDe, type Estilo } from "./tipografia";
import { SIN_REGISTRO, textoDoc } from "./registro";
import { hayCambios } from "./cambios";
import { BarraRevision, VistaResuelta } from "./BarraRevision";
import type { Revisar } from "./useRegistro";
import type { Comentario } from "./revision";
import { LimiteHerramienta, extensionesDe, hostPara, refrescar } from "./herramientas";
import type { AppHost, Herramienta } from "./pluginApi";
import { MARCAS, type Marca } from "./resaltar";
import type { ProyectoVivo, Vivo } from "./textoVivo";
import { ortografia } from "./spell";
import { MARCAS_LENGUA, marcasLengua } from "./marcasLengua";
import { anchoDeImagenes } from "./imagen";
import { verCitas } from "./investigacion/citas";
import { Citas, repintarCitas, type VerCitas } from "./investigacion/enTexto";
import { Metrica } from "./versoEnTexto";
import { citadasDe, conInvestigacion, leerFuentes, resumenDe } from "./investigacion/fuentes";
import { Icon } from "./ui/Icon";
import type { IconName } from "./ui/Icon";
import { Menu, Submenu } from "./ui/Menu";
import { t } from "./i18n";

const TOPE = 20; // chapters that keep their undo history (EDI-01)

// What the extensions read when they run. It changes with each render, and the editor stays the same.
interface Contexto { host: AppHost; fichas: Card[]; notas: Comentario[]; pendientes: Comentario[]; registro: Registrador; lang: string | null; estilo: Estilo; mando: Mando; citas: VerCitas; formato?: Formato; alMover?: (id: string, sel: { from: number; to: number }, escena?: string) => void }
export interface EditorVivo extends Vivo { clave: string; editor: Editor; ctx: Contexto; estados: Map<string, { estado: EditorState; html: string }> }

// Poesía: Intro = verso nuevo (salto de línea); Intro en un verso vacío = estrofa nueva (párrafo).
const Verso = (activo: () => boolean) => Extension.create({
  name: "verso",
  addKeyboardShortcuts() {
    return {
      Enter: () => {
        const { $from, empty } = this.editor.state.selection;
        if (!activo() || !empty || $from.parent.type.name !== "paragraph" || !$from.parent.textContent) return false;
        if ($from.nodeBefore?.type.name === "hardBreak") return this.editor.chain().deleteRange({ from: $from.pos - 1, to: $from.pos }).splitBlock().run();
        return this.editor.commands.setHardBreak();
      },
    };
  },
});

// The words of the open chapter come from the document of the editor. The result is the same as `countWords` on its HTML.
const cuentas = new WeakMap<PMNode, number>();
export function palabrasDoc(doc: PMNode): number {
  let n = cuentas.get(doc);
  if (n === undefined) cuentas.set(doc, (n = contar(textoDoc(doc))));
  return n;
}

const leerDoc = (e: Editor, html: string) => createDocument(html, e.schema, LEER_TEXTO);

// Puts a text from outside (replace, restore, undo in the tree) in the editor. Only the part that changed, and Ctrl+Z reverses it. `fijo`: it
// does not, because that text is now in another chapter (ESC-03).
function poner(e: Editor, html: string, fijo?: boolean) {
  const { doc } = e.state, nuevo = leerDoc(e, html), desde = doc.content.findDiffStart(nuevo.content);
  if (desde === null) return;
  let { a, b } = doc.content.findDiffEnd(nuevo.content)!;
  const solapa = desde - Math.min(a, b);
  if (solapa > 0) { a += solapa; b += solapa; }
  let tr = e.state.tr.replace(desde, a, nuevo.slice(desde, b));
  if (!tr.doc.eq(nuevo)) tr = e.state.tr.replaceWith(0, doc.content.size, nuevo.content);
  e.view.dispatch((fijo ? tr.setMeta("addToHistory", false) : closeHistory(tr)).setMeta("preventUpdate", true).setMeta(SIN_REGISTRO, true)); // the project already has this text
}

interface Opciones { clave: string; proyecto: ProyectoVivo; tools: Herramienta[]; bookLang: string; lectura?: boolean; alFinal: boolean }
export function crearVivo(id: string, ctx: Contexto, { clave, proyecto, tools, bookLang, lectura, alFinal }: Opciones): EditorVivo {
  const html = proyecto.texto(id);
  const v = { id, html, sucio: false, clave, ctx, estados: new Map(), leer: () => v.editor.getHTML(), poner: (h, fijo) => poner(v.editor, h, fijo) } as EditorVivo;
  v.editor = new Editor({
    extensions: [...NUCLEO, Teclas(() => v.ctx.mando), Tipografia(() => (getSettings().tipografia ? v.ctx.estilo : null)), Pegado(() => v.ctx.mando), Ocultos, Resaltar, ParrafoActual, Citas(() => v.ctx.citas, (e, c) => v.ctx.mando.citar(e, c)), comentariosEnTexto(() => v.ctx.pendientes), Cortes(() => v.ctx.notas), Registrado(() => v.ctx.registro), Verso(() => v.ctx.formato === "poetry"), Metrica(bookLang, () => v.ctx.formato === "poetry"), ortografia(() => v.ctx.lang, () => v.ctx.fichas, (m) => v.ctx.host.notify(m), (w) => v.ctx.host.setProject((p) => ({ ...p, ext: { ...p.ext, estilo: anadirTermino(leerTerminos(p.ext), w, "inventado") } }))),
      ...marcasLengua(bookLang, () => ({ lang: bookLang, capId: v.id, estilo: v.ctx.estilo, ext: v.ctx.host.project.ext, cambiar: v.ctx.host.setProject })), ...tools.flatMap((x) => extensionesDe(x, () => v.ctx.host))],
    content: html,
    parseOptions: LEER_TEXTO,
    editable: !lectura,
    editorProps: { attributes: { spellcheck: "false", lang: bookLang, role: "textbox", "aria-multiline": "true", "aria-label": t("a11y.texto") } }, // el corrector del navegador se apaga: lo sustituye el nuestro, en el idioma del libro
    onUpdate: () => proyecto.ensuciar(v),
    onSelectionUpdate: ({ editor }) => { const { from, to } = editor.state.selection; v.ctx.alMover?.(v.id, { from, to }, escenaEn(editor.state.doc, from)); },
  });
  if (alFinal) v.editor.commands.setTextSelection(v.editor.state.doc.content.size); // `SceneEditor` gives the focus
  return v;
}

// Shows a chapter in an editor that stays. The chapter comes back with its undo history if its text is still the same.
export function mostrar(v: EditorVivo, id: string, proyecto: ProyectoVivo, alFinal: boolean): void {
  const html = proyecto.texto(id), e = v.editor;
  if (v.id === id) { if (v.html !== html) { v.html = html; v.poner(html); } return; }
  v.estados.delete(v.id);
  v.estados.set(v.id, { estado: e.state, html: v.html });
  if (v.estados.size > TOPE) v.estados.delete(v.estados.keys().next().value!);
  const previo = v.estados.get(id), sirve = previo?.html === html, { plugins } = e.state;
  let estado: EditorState;
  if (sirve) estado = previo.estado.reconfigure({ plugins });
  else { const doc = leerDoc(e, html); estado = EditorState.create({ doc, plugins, selection: alFinal ? Selection.atEnd(doc) : undefined }); }
  v.id = id; v.html = html;
  e.view.updateState(estado);
  const hoja = e.view.dom.closest(".editor");
  if (hoja) hoja.scrollTop = 0;
  recalcular(e.view, sirve ? "" : "-"); // old marks are calculated again; and the bars and panels that follow the editor learn about the change
}

const guion = (f?: Formato) => !!f && FORMATOS[f].base === "script"; // la barra de un guion no ofrece notas, imágenes ni tablas; si las hay, se conservan

// The bar has one row. `n`: the button goes to the menu «Más» when the bar is narrow, the 1 first (editor.css has the widths). 0: it always stays.
type IdTexto = IdDe<"editor">;
interface Boton { id: IdTexto; cara: React.ReactNode; n: 0 | 1 | 2 | 3 }
const ico = (name: IconName) => <Icon name={name} />;
const GRUPOS: Boton[][] = [
  [{ id: "negrita", cara: <b>B</b>, n: 0 }, { id: "cursiva", cara: <i>I</i>, n: 0 }, { id: "subrayado", cara: <u>U</u>, n: 2 }, { id: "tachado", cara: <s>S</s>, n: 2 }],
  [{ id: "titulo1", cara: "H1", n: 3 }, { id: "titulo2", cara: "H2", n: 3 }],
  [{ id: "lista", cara: ico("list"), n: 3 }, { id: "numerada", cara: ico("numbered"), n: 3 }, { id: "cita", cara: ico("quote"), n: 3 }, { id: "enlace", cara: ico("link"), n: 2 }, { id: "corte", cara: "* * *", n: 2 }],
  [{ id: "nota", cara: <span>a<sup>1</sup></span>, n: 1 }, { id: "citar", cara: ico("book"), n: 1 }, { id: "imagen", cara: ico("image"), n: 1 }, { id: "tabla", cara: ico("table"), n: 1 }, { id: "comentar", cara: ico("comment"), n: 1 }],
];
const DEL_MENU: IdTexto[] = ["salto", "indice", "idioma"]; // for the page and the EPUB: they are only in the menu «Más»
const DE_POEMA: IdTexto[] = ["sinalefa"];
const SIN_GUION: IdTexto[] = ["nota", "citar", "imagen", "tabla"];
const NODO: Partial<Record<IdTexto, [string, object?]>> = { negrita: ["bold"], cursiva: ["italic"], subrayado: ["underline"], tachado: ["strike"], titulo1: ["heading", { level: 1 }], titulo2: ["heading", { level: 2 }], lista: ["bulletList"], numerada: ["orderedList"], cita: ["blockquote"], enlace: ["link"] };
const FILAS = ["mas", "menos", "masCol", "menosCol", "quitar"] as const;

// The format bar follows the cursor without the help of the app: a letter does not draw the app again.
interface PropsBarra { editor: Editor; formato?: Formato; conCitas: boolean; mando: Mando; marcas: Marca[]; disponibles: Marca[]; onMarca: (m: Marca, on: boolean) => void; onOperaciones: () => void; registrando: boolean; onRegistrar: () => void }
function BarraFormato({ editor, formato, conCitas, mando, marcas, disponibles, onMarca, onOperaciones, registrando, onRegistrar }: PropsBarra) {
  const { caracteres } = useSettings();
  const en = useEditorState({ editor, selector: ({ editor: e }) => ({ tabla: e.isActive("table"), ids: (Object.keys(NODO) as IdTexto[]).filter((id) => e.isActive(...(NODO[id] as [string, object]))) }) });
  const nombre = (id: IdTexto) => t(ACCIONES.find((a) => a.id === id)!.nombre), usar = (id: IdTexto) => void ORDENES[id](editor, mando);
  const alternable = (id: IdTexto) => (NODO[id] ? en.ids.includes(id) : undefined);
  // `onClick` y no `onMouseDown`: así también funcionan con el teclado. El ratón no quita el foco del texto.
  const btn = (key: string, cara: React.ReactNode, titulo: string, run: () => void, n = 0, on?: boolean, tecla = "") => (
    <button key={key} type="button" title={tecla ? `${titulo} (${tecla})` : titulo} aria-label={titulo} aria-pressed={on} className={`${on ? "on" : ""} n${n}`} onMouseDown={(e) => e.preventDefault()} onClick={run}>{cara}</button>
  );
  const enMenu = (key: string, titulo: string, run: () => void, n = 0, on?: boolean, tecla = "") => <button key={key} type="button" className={`n${n}`} aria-pressed={on} onMouseDown={(e) => e.preventDefault()} onClick={run}>{titulo}{tecla && <kbd>{tecla}</kbd>}</button>;
  const poner = (c: string) => { editor.view.dispatch(editor.state.tr.insertText(c).scrollIntoView()); editor.view.focus(); saveSettings({ caracteres: usado(caracteres, c) }); };
  const signo = (c: string) => { const clave = CON_NOMBRE[c as keyof typeof CON_NOMBRE]; return <button key={c} type="button" title={clave && t(clave)} aria-label={clave ? t(clave) : c} onMouseDown={(e) => e.preventDefault()} onClick={() => poner(c)}>{clave && !/[—–…]/.test(c) ? <small>{t(clave)}</small> : c}</button>; };
  const grupos = GRUPOS.map((g) => g.filter((b) => (b.id !== "citar" || conCitas) && (!guion(formato) || !SIN_GUION.includes(b.id)))), registro = t(registrando ? "reg.parar" : "reg.registrar");
  return (
    <div className="format" role="toolbar" aria-label={t("fmt.barra")}>
      {grupos.map((g, i) => <span key={i} className={`juego n${g.some((b) => !b.n) ? 0 : Math.max(...g.map((b) => b.n))}`}>{g.map((b) => btn(b.id, b.cara, nombre(b.id), () => usar(b.id), b.n, alternable(b.id), teclaDe(b.id)))}</span>)}
      {en.tabla && <span className="juego n1">{FILAS.map((f) => btn(f, t(`fmt.t.${f}`), t(`fmt.t.${f}`), () => filaTabla(editor, f), 1))}</span>}
      <span className="juego">
        {btn("registrar", ico("pen"), registro, onRegistrar, 2, registrando)}
        {btn("deshacer", ico("undo"), nombre("deshacer"), () => usar("deshacer"), 0, undefined, teclaDe("deshacer"))}
        {btn("rehacer", ico("redo"), nombre("rehacer"), () => usar("rehacer"), 0, undefined, teclaDe("rehacer"))}
      </span>
      <Menu className="resaltar" label={t("res.titulo")}>
        <span className="grupo">{t("res.ayuda")}</span>
        {disponibles.map((m) => <label key={m} className="check"><input type="checkbox" checked={marcas.includes(m)} onChange={(e) => onMarca(m, e.target.checked)} />{t(`res.${m}`)}</label>)}
      </Menu>
      <Menu className="mas" label={t("fmt.mas")}>
        {en.tabla && FILAS.map((f) => enMenu(f, t(`fmt.t.${f}`), () => filaTabla(editor, f), 1))}
        {grupos.flat().filter((b) => b.n).map((b) => enMenu(b.id, nombre(b.id), () => usar(b.id), b.n, alternable(b.id), teclaDe(b.id)))}
        {formato === "poetry" && DE_POEMA.map((id) => enMenu(id, nombre(id), () => usar(id), 0, undefined, teclaDe(id)))}
        {!guion(formato) && DEL_MENU.map((id) => enMenu(id, nombre(id) + (id === "salto" ? "" : "…"), () => usar(id), 0, undefined, teclaDe(id)))}
        {enMenu("registrar", registro, onRegistrar, 2, registrando)}
        <hr className="n1" />
        <Submenu label={t("car.titulo")}>
          <div className="signos">{[...new Set([...caracteres, ...Object.keys(CON_NOMBRE), ...COMILLAS])].map(signo)}</div>
          <span className="grupo">{t("car.simbolos")}</span>
          <div className="signos">{SIMBOLOS.map(signo)}</div>
        </Submenu>
        {enMenu("operaciones", t("op.titulo") + "…", onOperaciones, 0, undefined, teclaDe("operaciones"))}
      </Menu>
    </div>
  );
}

export interface SceneEditorProps {
  id: string; // chapter
  clave: string; // language and tools: they are set when the editor is made. The caller also gives it as the React key.
  proyecto: ProyectoVivo;
  principal?: React.RefObject<EditorVivo | null>; // the main editor stays here when its page closes, with the undo history of its chapters
  tools: Herramienta[]; host: AppHost;
  marcas: Marca[]; disponibles: Marca[]; onMarca: (m: Marca, on: boolean) => void; // what the text shows (UNI-08)
  onOperaciones: () => void; // opens the window of EDI-14
  lang: string | null; // idioma del corrector; null = apagado
  formato?: Formato; // tipo de obra (la poesía cambia el Intro; el resto lo usan los plugins y el CSS)
  comentarios: Comentario[]; onComentario: (id: string, cita: string, texto: string) => void; onDividir: Mando["dividir"]; onCitar: Mando["citar"]; // all the ones of the chapter. The ones that are not done are on the screen.
  registro: Registrador; onRegistrar: () => void; revisar: Revisar; // the recorded changes (REV-01), and how the user goes through them (REV-02)
  compacto?: boolean; // en vista continua o dividida, sin paneles laterales de herramientas ni foco automático
  lectura?: boolean;
  onEditor?: (e: Editor | null) => void; // avisa del capítulo que se muestra (y con null, de que el editor se cierra); lo usa el panel Buscar
  alMover?: Contexto["alMover"];
  head?: React.ReactNode; // the head of the chapter. It goes on the page, above the text, and scrolls with it.
}
export function SceneEditor({ id, clave, proyecto, principal, tools, host, marcas, disponibles, onMarca, onOperaciones, lang, formato, comentarios, onComentario, onDividir, onCitar, registro, onRegistrar, revisar, compacto, lectura, onEditor, alMover, head }: SceneEditorProps) {
  // Fichas y términos de la hoja de estilo: el corrector no los marca. Se recalcula solo si cambian.
  const fichas = useMemo(() => [...host.project.cards, ...comoFichas(leerTerminos(host.project.ext))], [host.project.cards, host.project.ext?.estilo]);
  const claveNotas = comentarios.map((c) => `${c.id}${c.hecho ? 1 : 0}`).join();
  const verNotas = marcas.includes("comentarios"), pendientes = useMemo(() => (verNotas ? comentarios.filter((c) => !c.hecho) : []), [claveNotas, verNotas]); // eslint-disable-line react-hooks/exhaustive-deps
  const estilo = useMemo(() => estiloDe(host.bookLang ?? "es", host.project.ext), [host.bookLang, host.project.ext?.tipografia]); // eslint-disable-line react-hooks/exhaustive-deps
  const mando: Mando = { avisar: host.notify, comentar: onComentario, dividir: onDividir, citar: onCitar, anchoImagen: anchoDeImagenes(host.project.ext) };
  // What each citation says depends on the sources, the style and the citations of the other chapters (INV-05).
  const { ext, book } = host.project, citadas = citadasDe(book).join();
  const citas = useMemo((): VerCitas => { const fs = new Map(leerFuentes(ext).map((f) => [f.id, f])); return { texto: verCitas(book, id, ext, host.bookLang), titulo: (x) => { const f = fs.get(x); return f ? [resumenDe(f), f.titulo].filter(Boolean).join(" — ") : null; } }; }, [ext?.fuentes, ext?.citas, citadas, id, host.bookLang]); // eslint-disable-line react-hooks/exhaustive-deps
  const ctx: Contexto = { host, fichas, notas: comentarios, pendientes, registro, lang, estilo, mando, citas, formato, alMover };
  const ctxRef = useRef(ctx);
  ctxRef.current = ctx;
  const [v, setV] = useState<EditorVivo | null>(null);
  const [visto, setVisto] = useState(""); // the chapter that the editor shows: the tools must not read the one before
  if (v) v.ctx = ctx;
  const enfoca = () => !compacto && !document.activeElement?.matches(".tree .item:focus-visible"); // con el teclado se sigue en el árbol

  // Before the editor is made: the marks that are off are never calculated.
  const claveMarcas = marcas.join(), previas = useRef(claveMarcas);
  useLayoutEffect(() => {
    apagarMarcas(MARCAS.filter((m) => !marcas.includes(m)));
    const antes = previas.current.split(",");
    previas.current = claveMarcas;
    if (v) for (const m of MARCAS) if (antes.includes(m) !== marcas.includes(m)) recalcular(v.editor.view, m);
  }, [claveMarcas]); // eslint-disable-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    let x = principal?.current ?? null;
    if (x && x.clave !== clave) { x.editor.destroy(); x = null; }
    if (x) x.ctx = ctxRef.current;
    else x = crearVivo(id, ctxRef.current, { clave, proyecto, tools, bookLang: host.bookLang, lectura, alFinal: enfoca() });
    if (principal) principal.current = x;
    proyecto.abrir(x);
    setV(x);
    const abierto = x;
    return () => { proyecto.cerrar(abierto); if (!principal) abierto.editor.destroy(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    if (!v) return;
    const foco = enfoca();
    mostrar(v, id, proyecto, foco);
    if (foco) v.editor.commands.focus();
    setVisto(id);
    onEditor?.(v.editor);
    return () => onEditor?.(null);
  }, [v, id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (v) tools.forEach((x) => refrescar(x, v.editor)); }, [v, host.cards]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (v) recalcular(v.editor.view, "comentarios"); }, [v, pendientes]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (v) recalcular(v.editor.view, "ortografia"); }, [v, lang, fichas]);
  useEffect(() => { if (v) repintarCitas(v.editor.view); }, [v, citas]);
  // What the review ignores, its profile and the signs of the work change these marks.
  const editorial = host.project.ext?.editorial, vistoEd = useRef({ editorial, estilo });
  useEffect(() => {
    if (!v || (vistoEd.current.editorial === editorial && vistoEd.current.estilo === estilo)) return;
    vistoEd.current = { editorial, estilo };
    for (const m of MARCAS_LENGUA) if (marcas.includes(m)) recalcular(v.editor.view, m);
  }, [v, editorial, estilo]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!v) return null;
  const { vistaRev } = revisar, resuelta = vistaRev !== "marcas" && visto === id && hayCambios(proyecto.texto(id)); // the text with its changes accepted or rejected, only to read
  return (
    <>
      {!lectura && !resuelta && <BarraFormato editor={v.editor} formato={formato} conCitas={conInvestigacion(formato, ext)} mando={mando} marcas={marcas} disponibles={disponibles} onMarca={onMarca} onOperaciones={onOperaciones} registrando={registro.activo} onRegistrar={onRegistrar} />}
      {!lectura && visto === id && <BarraRevision editor={v.editor} id={id} registro={registro} revisar={revisar} />}
      <div className={`editor-row fmt-${formato ?? "novel"}`}>
        <div className="editor">{head}{resuelta && <VistaResuelta doc={v.editor.state.doc} vista={vistaRev} cambios={registro.cambios} citas={citas} />}<EditorContent editor={v.editor} hidden={resuelta} /></div>
        {visto === id && !compacto && !resuelta && tools.map((x) => x.Overlay && <LimiteHerramienta key={x.id + id} x={x}><x.Overlay editor={v.editor} host={hostPara(host, x.ficha)} /></LimiteHerramienta>)}
      </div>
    </>
  );
}
