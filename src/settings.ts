// Ajustes de la app (globales, no van en el .shks). Se guardan en IndexedDB (clave "settings"); la carpeta predeterminada
// de proyectos sigue en su clave "projectsDir" porque es un handle del sistema de archivos.
import { useSyncExternalStore } from "react";
import { Lang, detectLang, ponerTeclas, setLang } from "./i18n";
import { idbGet, idbSet } from "./store";
import { anotar } from "./diagnostico";
import { ACCIONES, atajoDe, verAtajo, type Cambios, type IdAccion } from "./atajos";
import { ESPACIOS } from "./espacios";
import { INICIAL, MARCAS, MARCA_DE, leerResaltar, poner, type Resaltar } from "./resaltar";

export interface Settings {
  lang: Lang;
  theme: "auto" | "light" | "dark";
  copyMinutes: number; // copia automática del proyecto; 0 = desactivada
  copiasTodas: boolean; // conservar todas las copias diarias; si no, las de 30 días y una por mes de las anteriores
  checkUpdates: boolean; // buscar versión nueva en GitHub al abrir
  diccionarios: boolean; // the app can download the dictionary of a language (PRI-01)
  doi: boolean; // the app can ask Crossref for a DOI that the user writes
  resaltar: Resaltar; // what the text shows in each workspace: spelling, cards, repetitions… (UNI-08)
  descanso: boolean; // a session has a rest of 5 minutes each 25 (UNI-03)
  verTodas: boolean; // also the tools that are for other types of work (FMT-01)
  fontSize: number; // px del texto del editor
  width: number; // ancho máximo de la columna de texto, en px
  tour: boolean; // el recorrido de la primera vez ya se vio
  sencillo: boolean; // interfaz reducida a escribir (manuscrito, fichas, escaleta, progreso); el resto, con «Todas las herramientas»
  letra: Letra; // tipografía del editor (las dos últimas, pensadas para leer con dificultad)
  interlineado: number; // alto de línea del editor
  espaciado: number; // espacio entre letras, en em
  foco: boolean; // atenúa todo menos el párrafo en que se escribe
  arbol: boolean; // muestra el árbol del manuscrito a la izquierda (WRT-02: paneles a gusto del escritor)
  anchoArbol: number; // ancho del árbol, en px
  densidad: (typeof DENSIDADES)[number]; // espacio entre los elementos de la interfaz
  tipografia: boolean; // the quotes, dashes and spaces of the language, while you write (EDI-11)
  atajos: Cambios; // the keys that the user changed (EDI-13)
  caracteres: string[]; // the last ones of the menu «Insert a character» (EDI-12)
  escala: number; // tamaño de la interfaz (1 = normal); el texto del manuscrito tiene el suyo en `fontSize`
}
export const DENSIDADES = ["comfortable", "default", "compact"] as const;
export type Letra = "auto" | "serif" | "sans" | "atkinson" | "opendyslexic";
export const LETRAS: Record<Letra, string | null> = {
  auto: null, // la del tema
  serif: 'Georgia, "Iowan Old Style", "Palatino Linotype", serif',
  sans: 'system-ui, -apple-system, "Segoe UI", sans-serif',
  atkinson: '"Atkinson Hyperlegible", system-ui, sans-serif',
  opendyslexic: '"OpenDyslexic", system-ui, sans-serif',
};

export const DEFAULTS: Settings = { lang: detectLang(), theme: "auto", copyMinutes: 10, copiasTodas: false, checkUpdates: true, diccionarios: true, doi: true, resaltar: INICIAL, tipografia: true, atajos: {}, caracteres: [], descanso: false, verTodas: false, fontSize: 19, width: 700, tour: false, sencillo: true, letra: "auto", interlineado: 1.75, espaciado: 0, foco: false, arbol: true, anchoArbol: 280, densidad: "default", escala: 1 };

// The keys of an action, as the screen shows them. "": it has none.
const MAC = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);
export const verTecla = (combo: string) => verAtajo(combo, cur.lang === "es", MAC);
export const teclaDe = (id: IdAccion) => verTecla(atajoDe(id, cur.atajos));

let cur: Settings = DEFAULTS;
const subs = new Set<() => void>();
const apply = (s: Settings) => { cur = s; ponerTeclas((id) => teclaDe(id as IdAccion)); setLang(s.lang); subs.forEach((f) => f()); };

export const getSettings = () => cur;
export async function loadSettings(): Promise<void> {
  try {
    const { quiet, ocultar, spell, ...guardados } = (await idbGet<Partial<Settings> & { quiet?: boolean; ocultar?: string[]; spell?: boolean }>("settings")) ?? {};
    // Quien ya usaba Shakes (vio el recorrido) sigue con la interfaz completa; quien llega nuevo empieza en la sencilla.
    const sencillo = guardados.sencillo ?? !guardados.tour;
    apply({ ...DEFAULTS, ...guardados, atajos: Object.fromEntries(Object.entries(guardados.atajos ?? {}).filter(([id, k]) => typeof k === "string" && ACCIONES.some((a) => a.id === id))), sencillo, resaltar: leerResaltar({ ...guardados, quiet, ocultar, spell }) });
  } catch (e) { anotar("ajustes.leer", e); apply(DEFAULTS); }
}
export function saveSettings(patch: Partial<Settings>) {
  apply({ ...cur, ...patch });
  idbSet("settings", cur).catch((e) => anotar("ajustes.guardar", e));
}
// A tool that the user turns on shows its marks in each workspace. Without this, it would look as if the tool did nothing.
export const mostrarMarcas = (herramienta: string) => saveSettings({ resaltar: poner(cur.resaltar, ESPACIOS, MARCAS.filter((m) => MARCA_DE[m] === herramienta), true) });
export const useSettings = (): Settings => useSyncExternalStore((f) => { subs.add(f); return () => void subs.delete(f); }, getSettings);

export const getProjectsDir = () => idbGet<any>("projectsDir").catch((e) => anotar("carpeta.leer", e));
export const setProjectsDir = (d: any) => idbSet("projectsDir", d).catch((e) => anotar("carpeta.guardar", e));

export const getBackupDir = () => idbGet<any>("backupDir").catch((e) => anotar("copias.leer", e));
export const setBackupDir = (d: any) => idbSet("backupDir", d).catch((e) => anotar("copias.guardar", e));

// Tema: «auto» sigue al sistema y cambia en vivo si el sistema cambia. Lo aplica Root en <html data-theme>.
const oscuro = typeof matchMedia === "function" ? matchMedia("(prefers-color-scheme: dark)") : null;
export const prefersDark = () => !!oscuro?.matches;
const alCambiarSistema = (f: () => void) => { oscuro?.addEventListener("change", f); return () => oscuro?.removeEventListener("change", f); };
export const useSystemDark = (): boolean => useSyncExternalStore(alCambiarSistema, prefersDark);
export const isDark = (s: Settings, sistema = prefersDark()) => (s.theme === "auto" ? sistema : s.theme === "dark");
