// The actions of the text: what the bar, the menu «Más», the palette and the keyboard run (EDI-06, EDI-13). Their names and keys are in `atajos.ts`.
import { Extension } from "@tiptap/react";
import type { Editor } from "@tiptap/react";
import { Plugin } from "@tiptap/pm/state";
import { accionDe, comboDe, type IdDe } from "./atajos";
import { ask, formulario } from "./dialog";
import { insertarImagen, insertarNota, insertarTabla, ponerMarca } from "./editorExtra";
import { abrirFuera, enlaceDe, esEnlace } from "./enlaces";
import type { CitaPuesta } from "./investigacion/enTexto";
import { t } from "./i18n";
import { comentarSeleccion, htmlDe, partir } from "./marcas";
import { entradaDe } from "./maqueta/preliminares";
import { getSettings } from "./settings";
import { langName } from "./spell";
import { alternarSinalefa } from "./versoEnTexto";

export interface Mando { avisar: (m: string) => void; comentar: (id: string, cita: string, texto: string) => void; dividir: (antes: string, despues: string) => void; citar: (e: Editor, previa?: CitaPuesta) => void; anchoImagen: number } // anchoImagen: the pixels that an image needs for the page of the book

// The address goes on the selection, or on the link where the cursor is. Without a text, the address is the text.
async function enlazar(e: Editor, { avisar }: Mando) {
  const previo: string = e.getAttributes("link").href ?? "", x = await ask(t(previo ? "enl.editar" : "enl.ask"), previo);
  if (x === null || e.isDestroyed) return;
  const href = enlaceDe(x), c = e.chain().focus();
  if (!x.trim()) return c.extendMarkRange("link").unsetLink().run();
  if (!href) return avisar(t("enl.mal"));
  if (e.state.selection.empty && !previo) c.insertContent({ type: "text", text: x.trim(), marks: [{ type: "link", attrs: { href } }] }).run();
  else (previo ? c.extendMarkRange("link") : c).setLink({ href }).run();
}

// An entry of the index on the selection (MAQ-10). With the cursor in one, its text changes, and an empty text takes it away.
async function marcarEntrada(e: Editor, { avisar }: Mando) {
  const previa: string = e.getAttributes("indice").id ?? "", { from, to } = e.state.selection, elegido = e.state.doc.textBetween(from, to, " ").trim();
  if (!previa && !elegido) return avisar(t("idx.selecciona"));
  const x = await ask(t("idx.ask"), previa || elegido);
  if (x !== null && !e.isDestroyed) ponerMarca(e, "indice", entradaDe(x).replace(/[<>]/g, ""));
}
const LENGUAS = ["es", "en", "fr", "de", "it", "pt", "ca", "gl", "eu", "la", "el", "ru", "ar", "he", "ja", "zh"];
// The language of a passage: a screen reader and a reader of an EPUB pronounce and hyphenate it well (MAQ-09).
async function marcarIdioma(e: Editor, { avisar }: Mando) {
  const previo: string = e.getAttributes("idioma").id ?? "";
  if (!previo && e.state.selection.empty) return avisar(t("idi.selecciona"));
  const nombres = [...new Set([previo, ...LENGUAS])].filter(Boolean).map((c): [string, string] => [c, langName(c)]).sort((a, b) => a[1].localeCompare(b[1]));
  const x = await formulario(t("fmt.idioma"), [{ id: "id", nombre: t("idi.cual"), valor: previo, opciones: [["", t("idi.obra")], ...nombres] }]);
  if (x && x !== "quitar" && !e.isDestroyed) ponerMarca(e, "idioma", x.id);
}

export const ORDENES: Record<IdDe<"editor">, (e: Editor, m: Mando) => unknown> = {
  negrita: (e) => e.chain().focus().toggleBold().run(),
  cursiva: (e) => e.chain().focus().toggleItalic().run(),
  subrayado: (e) => e.chain().focus().toggleUnderline().run(),
  tachado: (e) => e.chain().focus().toggleStrike().run(),
  titulo1: (e) => e.chain().focus().toggleHeading({ level: 1 }).run(),
  titulo2: (e) => e.chain().focus().toggleHeading({ level: 2 }).run(),
  lista: (e) => e.chain().focus().toggleBulletList().run(),
  numerada: (e) => e.chain().focus().toggleOrderedList().run(),
  cita: (e) => e.chain().focus().toggleBlockquote().run(),
  corte: (e) => e.chain().focus().setHorizontalRule().run(),
  dividir: (e, m) => { const [a, b] = partir(e.state.doc, e.state.selection.from); m.dividir(htmlDe(a), htmlDe(b)); },
  enlace: enlazar,
  nota: (e) => insertarNota(e),
  citar: (e, m) => m.citar(e),
  imagen: (e, m) => insertarImagen(e, m.avisar, m.anchoImagen),
  tabla: (e) => insertarTabla(e),
  salto: (e) => e.chain().focus().insertContent({ type: "horizontalRule", attrs: { salto: true } }).run(),
  indice: marcarEntrada,
  idioma: marcarIdioma,
  sinalefa: (e, m) => { if (!alternarSinalefa(e.view)) m.avisar(t("met.ninguna")); },
  comentar: (e, m) => comentarSeleccion(e, m.comentar, m.avisar),
  deshacer: (e) => e.chain().focus().undo().run(),
  rehacer: (e) => e.chain().focus().redo().run(),
};

// It goes before the keys of the other extensions. A shortcut of the app does nothing in the text: the window gets it (`useAtajos`).
export const Teclas = (mando: () => Mando) => Extension.create({
  name: "teclas", priority: 2000,
  addProseMirrorPlugins() {
    const { editor } = this;
    return [new Plugin({ props: {
      handleKeyDown(_, ev) {
        const combo = comboDe(ev), { atajos } = getSettings(), id = accionDe(combo, atajos, "editor");
        if (id) void ORDENES[id](editor, mando());
        return !!id || !!accionDe(combo, atajos, "app");
      },
      // In a text that you write, a click puts the cursor. With Ctrl, it opens the link.
      handleClick(_, _p, ev) {
        const href = (ev.ctrlKey || ev.metaKey) && (ev.target as Element).closest?.("a")?.getAttribute("href");
        if (!href || !esEnlace(href)) return false;
        void abrirFuera(href);
        return true;
      },
    } })];
  },
});
