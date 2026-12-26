// The one table of the actions that have a key (EDI-13). The keyboard, the palette, the menus, the bar of the text and the help read it.
// `Settings.atajos` keeps only what the user changed. In the texts of `i18n.ts`, `{k_guardar}` is the key of the action `guardar`.
// Test: node src/atajos.test.ts
import type { Key } from "./i18n.ts";

export type Zona = "app" | "editor" | "arbol";
// `atajo`: "" for none. A second one, after a space, is a second way that is not on the screen.
interface Accion { id: string; nombre: Key; atajo: string; zona: Zona }
export const ACCIONES = [
  { id: "nuevo", nombre: "file.new", atajo: "Ctrl+N", zona: "app" },
  { id: "abrir", nombre: "file.open", atajo: "Ctrl+O", zona: "app" },
  { id: "guardar", nombre: "file.save", atajo: "Ctrl+S", zona: "app" },
  { id: "guardarComo", nombre: "file.saveas", atajo: "Ctrl+Shift+S", zona: "app" },
  { id: "buscar", nombre: "se.title", atajo: "Ctrl+F", zona: "app" },
  { id: "reemplazar", nombre: "se.replace", atajo: "Ctrl+H", zona: "app" },
  { id: "operaciones", nombre: "op.titulo", atajo: "", zona: "app" },
  { id: "paleta", nombre: "pal.btn", atajo: "Ctrl+K", zona: "app" },
  { id: "idea", nombre: "idea.titulo", atajo: "Ctrl+Shift+I", zona: "app" },
  { id: "cambioSig", nombre: "at.cambioSig", atajo: "F7", zona: "app" },
  { id: "cambioAnt", nombre: "at.cambioAnt", atajo: "Shift+F7", zona: "app" },
  { id: "concentrar", nombre: "view.focus", atajo: "", zona: "app" },
  { id: "ajustes", nombre: "tab.settings", atajo: "Ctrl+,", zona: "app" },
  { id: "negrita", nombre: "fmt.bold", atajo: "Ctrl+B", zona: "editor" },
  { id: "cursiva", nombre: "fmt.italic", atajo: "Ctrl+I", zona: "editor" },
  { id: "subrayado", nombre: "fmt.sub", atajo: "Ctrl+U", zona: "editor" },
  { id: "tachado", nombre: "fmt.tach", atajo: "Ctrl+Shift+X", zona: "editor" },
  { id: "titulo1", nombre: "fmt.h1", atajo: "Ctrl+Shift+1 Ctrl+Alt+1", zona: "editor" },
  { id: "titulo2", nombre: "fmt.h2", atajo: "Ctrl+Shift+2 Ctrl+Alt+2", zona: "editor" },
  { id: "lista", nombre: "fmt.list", atajo: "Ctrl+Shift+8", zona: "editor" },
  { id: "numerada", nombre: "fmt.num", atajo: "Ctrl+Shift+7", zona: "editor" },
  { id: "cita", nombre: "fmt.quote", atajo: "Ctrl+Shift+B", zona: "editor" },
  { id: "corte", nombre: "fmt.sep", atajo: "", zona: "editor" },
  { id: "dividir", nombre: "at.dividir", atajo: "Ctrl+Shift+Enter", zona: "editor" },
  { id: "enlace", nombre: "fmt.enlace", atajo: "Ctrl+Shift+K", zona: "editor" },
  { id: "nota", nombre: "fmt.nota", atajo: "Ctrl+Shift+F", zona: "editor" },
  { id: "citar", nombre: "ci.titulo", atajo: "Ctrl+Alt+F", zona: "editor" },
  { id: "imagen", nombre: "fmt.img", atajo: "", zona: "editor" },
  { id: "tabla", nombre: "fmt.tabla", atajo: "", zona: "editor" },
  { id: "salto", nombre: "fmt.salto", atajo: "", zona: "editor" },
  { id: "indice", nombre: "fmt.indice", atajo: "", zona: "editor" },
  { id: "idioma", nombre: "fmt.idioma", atajo: "", zona: "editor" },
  { id: "sinalefa", nombre: "fmt.sinalefa", atajo: "", zona: "editor" },
  { id: "comentar", nombre: "fmt.comentar", atajo: "Ctrl+Shift+M", zona: "editor" },
  { id: "deshacer", nombre: "fmt.undo", atajo: "Ctrl+Z", zona: "editor" },
  { id: "rehacer", nombre: "fmt.redo", atajo: "Ctrl+Y Ctrl+Shift+Z", zona: "editor" },
  { id: "renombrar", nombre: "at.renombrar", atajo: "F2", zona: "arbol" },
  { id: "eliminar", nombre: "tree.delete", atajo: "Delete", zona: "arbol" },
  { id: "subir", nombre: "at.subir", atajo: "Alt+ArrowUp", zona: "arbol" },
  { id: "bajar", nombre: "at.bajar", atajo: "Alt+ArrowDown", zona: "arbol" },
] as const satisfies readonly Accion[];
type Fila = (typeof ACCIONES)[number];
export type IdAccion = Fila["id"];
export type IdDe<Z extends Zona> = Extract<Fila, { zona: Z }>["id"];
export type Cambios = Record<string, string>;

const combosDe = (a: Accion, cambios: Cambios) => (cambios[a.id] ?? a.atajo).split(" ").filter(Boolean);
export const atajoDe = (id: IdAccion, cambios: Cambios): string => combosDe(ACCIONES.find((a) => a.id === id)!, cambios)[0] ?? "";
export const accionDe = <Z extends Zona>(combo: string, cambios: Cambios, zona: Z): IdDe<Z> | undefined =>
  combo ? (ACCIONES.find((a) => a.zona === zona && combosDe(a, cambios).includes(combo))?.id as IdDe<Z> | undefined) : undefined;
export const DE_FABRICA: ReadonlySet<string> = new Set(ACCIONES.flatMap((a) => combosDe(a, {})));

// The keys of an event, as «Ctrl+Shift+K». On a Mac, Cmd is Ctrl. A number, and a letter that is not Latin, come from the place of the key: so
// a shortcut works with the keyboards of all the languages. "": a key alone that only modifies, or AltGr, which writes a character.
type Tecla = Pick<KeyboardEvent, "key" | "code" | "ctrlKey" | "metaKey" | "altKey" | "shiftKey"> & { getModifierState?: (k: string) => boolean };
export function comboDe(e: Tecla): string {
  if (/^(?:Control|Shift|Alt|AltGraph|Meta|OS|CapsLock|Dead|Process|Unidentified)$/.test(e.key) || e.getModifierState?.("AltGraph")) return "";
  const ctrl = e.ctrlKey || e.metaKey, lugar = /^(?:Key|Digit|Numpad)([A-Z\d])$/.exec(e.code)?.[1];
  const k = e.key === " " ? "Space" : e.key.length > 1 ? e.key : lugar && (ctrl || e.altKey) && (/\d/.test(lugar) || !/[a-z]/i.test(e.key)) ? lugar : e.key.toUpperCase();
  return (ctrl ? "Ctrl+" : "") + (e.altKey ? "Alt+" : "") + (e.shiftKey ? "Shift+" : "") + k;
}

// Why a shortcut is not possible: the text needs those keys, or another action has them. The tree and the text never have the focus together.
const DEL_TEXTO = /^(?:Ctrl\+(?:[ACVX]|Shift\+V|(?:Shift\+)?(?:Arrow\w+|Home|End|Backspace|Delete))|(?:Shift\+)?(?:.|Space|Enter|Tab|Escape|Backspace|Arrow\w+|Home|End|PageUp|PageDown)|Shift\+(?:Insert|Delete))$/;
export type Choque = { tipo: "reservado" } | { tipo: "usado"; por: Fila };
export function choque(id: IdAccion, combo: string, cambios: Cambios): Choque | null {
  const { zona } = ACCIONES.find((a) => a.id === id)!;
  if (DEL_TEXTO.test(combo) || (combo === "Delete" && zona !== "arbol")) return { tipo: "reservado" };
  const por = ACCIONES.find((a) => a.id !== id && (a.zona === zona || a.zona === "app" || zona === "app") && combosDe(a, cambios).includes(combo));
  return por ? { tipo: "usado", por } : null;
}

const NOMBRES: Record<string, string> = { ArrowUp: "↑", ArrowDown: "↓", ArrowLeft: "←", ArrowRight: "→" };
export function verAtajo(combo: string, es = true, mac = false): string {
  const s = combo.replace(/Arrow\w+$/, (k) => NOMBRES[k]).replace(/Delete$/, es ? "Supr" : "Delete").replace(/Space$/, es ? "Espacio" : "Space").replace("Shift+", es ? "Mayús+" : "Shift+");
  return mac ? s.replace("Ctrl+", "⌘").replace("Alt+", "⌥").replace(/(?:Mayús|Shift)\+/, "⇧") : s;
}
