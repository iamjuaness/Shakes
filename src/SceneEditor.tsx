// The editor of a chapter. The text lives here while you write; `textoVivo.ts` moves it to the project (REN-03).
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Editor, EditorContent, Extension, createDocument, useEditorState } from "@tiptap/react";
import { closeHistory } from "@tiptap/pm/history";
import type { Node as PMNode } from "@tiptap/pm/model";
import { EditorState, Selection } from "@tiptap/pm/state";
import { FORMATOS, type Card, type Formato } from "./tree";
import { contar } from "./texto";
import { comoFichas, leerTerminos } from "./estilo";
import { Resaltar } from "./Buscar";
import { apagarMarcas, recalcular } from "./comun/decorar";
import { LEER_TEXTO, NUCLEO, ParrafoActual, filaTabla, insertarImagen, insertarNota, insertarTabla } from "./editorExtra";
import { Cortes, Registrado, comentariosEnTexto, comentarSeleccion, type Registrador } from "./marcas";
import { SIN_REGISTRO, textoDoc } from "./registro";
import type { Comentario } from "./revision";
import { LimiteHerramienta, extensionesDe, hostPara, refrescar } from "./herramientas";
import type { AppHost, Herramienta } from "./pluginApi";
import { MARCAS, type Marca } from "./resaltar";
import type { ProyectoVivo, Vivo } from "./textoVivo";
import { ortografia } from "./spell";
import { Icon } from "./ui/Icon";
import type { IconName } from "./ui/Icon";
import { Menu } from "./ui/Menu";
import { t } from "./i18n";

const TOPE = 20; // chapters that keep their undo history (EDI-01)

// What the extensions read when they run. It changes with each render, and the editor stays the same.
interface Contexto { host: AppHost; fichas: Card[]; notas: Comentario[]; pendientes: Comentario[]; registro: Registrador; lang: string | null; formato?: Formato; alMover?: (id: string, sel: { from: number; to: number }) => void }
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

// Puts a text from outside (replace, restore, undo in the tree) in the editor. Only the part that changed, and Ctrl+Z reverses it.
function poner(e: Editor, html: string) {
  const { doc } = e.state, nuevo = leerDoc(e, html), desde = doc.content.findDiffStart(nuevo.content);
  if (desde === null) return;
  let { a, b } = doc.content.findDiffEnd(nuevo.content)!;
  const solapa = desde - Math.min(a, b);
  if (solapa > 0) { a += solapa; b += solapa; }
  let tr = e.state.tr.replace(desde, a, nuevo.slice(desde, b));
  if (!tr.doc.eq(nuevo)) tr = e.state.tr.replaceWith(0, doc.content.size, nuevo.content);
  e.view.dispatch(closeHistory(tr).setMeta("preventUpdate", true).setMeta(SIN_REGISTRO, true)); // the project already has this text
}

interface Opciones { clave: string; proyecto: ProyectoVivo; tools: Herramienta[]; bookLang: string; lectura?: boolean; alFinal: boolean }
export function crearVivo(id: string, ctx: Contexto, { clave, proyecto, tools, bookLang, lectura, alFinal }: Opciones): EditorVivo {
  const html = proyecto.texto(id);
  const v = { id, html, sucio: false, clave, ctx, estados: new Map(), leer: () => v.editor.getHTML(), poner: (h) => poner(v.editor, h) } as EditorVivo;
  v.editor = new Editor({
    extensions: [...NUCLEO, Resaltar, ParrafoActual, comentariosEnTexto(() => v.ctx.pendientes), Cortes(() => v.ctx.notas), Registrado(() => v.ctx.registro), Verso(() => v.ctx.formato === "poetry"), ortografia(() => v.ctx.lang, () => v.ctx.fichas, (m) => v.ctx.host.notify(m)), ...tools.flatMap((x) => extensionesDe(x, () => v.ctx.host))],
    content: html,
    parseOptions: LEER_TEXTO,
    editable: !lectura,
    editorProps: { attributes: { spellcheck: "false", lang: bookLang, role: "textbox", "aria-multiline": "true", "aria-label": t("a11y.texto") } }, // el corrector del navegador se apaga: lo sustituye el nuestro, en el idioma del libro
    onUpdate: () => proyecto.ensuciar(v),
    onSelectionUpdate: ({ editor }) => { const { from, to } = editor.state.selection; v.ctx.alMover?.(v.id, { from, to }); },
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

// The format bar follows the cursor without the help of the app: a letter does not draw the app again.
function BarraFormato({ editor, formato, host, marcas, disponibles, onMarca, onComentario, registrando, onRegistrar }: { editor: Editor; formato?: Formato; host: AppHost; marcas: Marca[]; disponibles: Marca[]; onMarca: (m: Marca, on: boolean) => void; onComentario: (id: string, cita: string, texto: string) => void; registrando: boolean; onRegistrar: () => void }) {
  const en = useEditorState({ editor, selector: ({ editor: e }) => ({ bold: e.isActive("bold"), italic: e.isActive("italic"), h1: e.isActive("heading", { level: 1 }), h2: e.isActive("heading", { level: 2 }), lista: e.isActive("bulletList"), cita: e.isActive("blockquote"), tabla: e.isActive("table") }) });
  // `onClick` y no `onMouseDown`: así también funcionan con el teclado. El ratón no quita el foco del texto.
  const btn = (label: React.ReactNode, title: string, active: boolean, run: () => void) => (
    <button key={title} type="button" title={title} aria-label={title} aria-pressed={active} className={active ? "on" : ""} onMouseDown={(e) => e.preventDefault()} onClick={run}>{label}</button>
  );
  const icon = (name: IconName) => <Icon name={name} />;
  const c = () => editor.chain().focus();
  return (
    <div className="format" role="toolbar" aria-label={t("fmt.barra")}>
      {btn(<b>B</b>, t("fmt.bold"), en.bold, () => c().toggleBold().run())}
      {btn(<i>I</i>, t("fmt.italic"), en.italic, () => c().toggleItalic().run())}
      <span className="sep" />
      {btn("H1", t("fmt.h1"), en.h1, () => c().toggleHeading({ level: 1 }).run())}
      {btn("H2", t("fmt.h2"), en.h2, () => c().toggleHeading({ level: 2 }).run())}
      <span className="sep" />
      {btn(icon("list"), t("fmt.list"), en.lista, () => c().toggleBulletList().run())}
      {btn(icon("quote"), t("fmt.quote"), en.cita, () => c().toggleBlockquote().run())}
      {btn("* * *", t("fmt.sep"), false, () => c().setHorizontalRule().run())}
      {!guion(formato) && <>
        <span className="sep" />
        {btn(<span>a<sup>1</sup></span>, t("fmt.nota"), false, () => void insertarNota(editor))}
        {btn(icon("image"), t("fmt.img"), false, () => void insertarImagen(editor, host.notify))}
        {btn(icon("table"), t("fmt.tabla"), false, () => insertarTabla(editor))}
        {en.tabla && <>
          {btn(t("fmt.t.mas"), t("fmt.t.mas"), false, () => filaTabla(editor, "mas"))}
          {btn(t("fmt.t.menos"), t("fmt.t.menos"), false, () => filaTabla(editor, "menos"))}
          {btn(t("fmt.t.masCol"), t("fmt.t.masCol"), false, () => filaTabla(editor, "masCol"))}
          {btn(t("fmt.t.menosCol"), t("fmt.t.menosCol"), false, () => filaTabla(editor, "menosCol"))}
          {btn(t("fmt.t.quitar"), t("fmt.t.quitar"), false, () => filaTabla(editor, "quitar"))}
        </>}
      </>}
      {btn(icon("comment"), t("fmt.comentar"), false, () => void comentarSeleccion(editor, onComentario, host.notify))}
      {btn(icon("pen"), t(registrando ? "reg.parar" : "reg.registrar"), registrando, onRegistrar)}
      <span className="sep" />
      {btn(icon("undo"), t("fmt.undo"), false, () => c().undo().run())}
      {btn(icon("redo"), t("fmt.redo"), false, () => c().redo().run())}
      <span className="sep" />
      <Menu className="resaltar" label={t("res.titulo")}>
        <span className="grupo">{t("res.ayuda")}</span>
        {disponibles.map((m) => <label key={m} className="check"><input type="checkbox" checked={marcas.includes(m)} onChange={(e) => onMarca(m, e.target.checked)} />{t(`res.${m}`)}</label>)}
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
  lang: string | null; // idioma del corrector; null = apagado
  formato?: Formato; // tipo de obra (la poesía cambia el Intro; el resto lo usan los plugins y el CSS)
  comentarios: Comentario[]; onComentario: (id: string, cita: string, texto: string) => void; // all the ones of the chapter. The ones that are not done are on the screen.
  registro: Registrador; onRegistrar: () => void; // the recorded changes (REV-01)
  compacto?: boolean; // en vista continua o dividida, sin paneles laterales de herramientas ni foco automático
  lectura?: boolean;
  onEditor?: (e: Editor | null) => void; // avisa del capítulo que se muestra (y con null, de que el editor se cierra); lo usa el panel Buscar
  alMover?: Contexto["alMover"];
  head?: React.ReactNode; // the head of the chapter. It goes on the page, above the text, and scrolls with it.
}
export function SceneEditor({ id, clave, proyecto, principal, tools, host, marcas, disponibles, onMarca, lang, formato, comentarios, onComentario, registro, onRegistrar, compacto, lectura, onEditor, alMover, head }: SceneEditorProps) {
  // Fichas y términos de la hoja de estilo: el corrector no los marca. Se recalcula solo si cambian.
  const fichas = useMemo(() => [...host.project.cards, ...comoFichas(leerTerminos(host.project.ext))], [host.project.cards, host.project.ext?.estilo]);
  const claveNotas = comentarios.map((c) => `${c.id}${c.hecho ? 1 : 0}`).join();
  const verNotas = marcas.includes("comentarios"), pendientes = useMemo(() => (verNotas ? comentarios.filter((c) => !c.hecho) : []), [claveNotas, verNotas]); // eslint-disable-line react-hooks/exhaustive-deps
  const ctx: Contexto = { host, fichas, notas: comentarios, pendientes, registro, lang, formato, alMover };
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

  if (!v) return null;
  return (
    <>
      {!lectura && <BarraFormato editor={v.editor} formato={formato} host={host} marcas={marcas} disponibles={disponibles} onMarca={onMarca} onComentario={onComentario} registrando={registro.activo} onRegistrar={onRegistrar} />}
      <div className={`editor-row fmt-${formato ?? "novel"}`}>
        <div className="editor">{head}<EditorContent editor={v.editor} /></div>
        {visto === id && !compacto && tools.map((x) => x.Overlay && <LimiteHerramienta key={x.id + id} x={x}><x.Overlay editor={v.editor} host={hostPara(host, x.ficha)} /></LimiteHerramienta>)}
      </div>
    </>
  );
}
