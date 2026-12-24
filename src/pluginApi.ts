// The contract of a tool (PLU-04). The core defines it, and the tools import it through plugins/herramientas/types.ts.
// A tool is a folder `plugins/herramientas/<id>/` with `manifiesto.ts` (what it is) and `index.tsx` (what it does; default export).
// The app has the manifest from the start. It loads the code when the tool is on. How to make one: docs/plugins-oficiales.md.
import type { ComponentType } from "react";
import type { AnyExtension, Editor } from "@tiptap/react";
import type { Card, Formato, Node, Project } from "./tree";

export type Zona = "planificar" | "escribir" | "editar" | "publicar"; // the workspace that shows the tool
export type Permiso =
  | "leer" // the project, the cards and the open chapter
  | "texto" // changes the manuscript
  | "fichas" // creates and changes cards
  | "datos" // writes its own data, in project.ext[clave]
  | "red" // asks a server. The text of the user never goes out.
  | "archivos"; // reads or writes a file that the user chooses
export interface Bilingue { es: string; en: string }
export interface Manifiesto {
  api: 1; // the version of this contract. When it changes, `tsc` finds each tool that is not up to date.
  id: string; // the name of the folder
  version: string;
  zona: Zona;
  nombre: Bilingue;
  descripcion: Bilingue;
  formatos?: Formato[]; // the types of work that it serves; without it, all of them (FMT-01)
  permisos: Permiso[];
  clave?: string; // the key of its data in project.ext, if it is not the id. Do not change it: the projects of the users have it.
}

// What a tool gets. A function without its permission throws an error: see `hostPara` in herramientas.ts.
export interface ToolHost {
  project: Project;
  scope: Node; // lo que se está exportando/mirando: el libro actual de una saga, o la raíz entera
  cards: Card[];
  current?: Node; // lo que está abierto en el editor
  setTexto: (f: (p: Project) => Project) => void; // of the result, only the manuscript and the versions go to the project
  setDatos: (f: (datos: any) => unknown) => void; // `datos`: what project.ext[clave] has now, or undefined
  addCard: (c: Card) => void;
  patchCard: (id: string, patch: Partial<Card>) => void;
  openCard: (id: string) => void; // abre la ficha completa en la pestaña Fichas
  openScene: (id: string) => void;
  notify: (msg: string) => void; // mensaje en la barra de estado
  t: (key: string, vars?: Record<string, string | number>) => string; // textos de la interfaz en el idioma activo (p. ej. «type.character»)
  lang: "es" | "en"; // idioma de la interfaz
  bookLang: string; // idioma en que está escrita la obra (BCP 47: "es", "fr", "pt-PT"…)
}
// What the app has. Each tool gets a part of it.
export interface AppHost extends Omit<ToolHost, "setTexto" | "setDatos"> { setProject: (f: (p: Project) => Project) => void }

export interface Accion<H = ToolHost> { label: string; exporta?: boolean; run: (host: H) => unknown }
export interface ToolPlugin {
  extensions?: (host: () => ToolHost) => AnyExtension[]; // se añaden al editor al abrir la escena
  refresh?: (editor: Editor) => void; // el host lo llama cuando cambian las fichas
  Overlay?: ComponentType<{ editor: Editor; host: ToolHost }>; // UI junto al editor (paneles, modales, listas)
  Panel?: ComponentType<{ host: ToolHost }>; // pestaña propia (con el nombre de la herramienta)
  // `exporta`: la acción sale en Archivo › Exportar a; las demás, en el menú Herramientas.
  actions?: Accion[];
}
// A tool that is on: its code with its manifest. The app only uses it through the functions of herramientas.tsx.
export interface Herramienta extends ToolPlugin { id: string; ficha: Manifiesto }
