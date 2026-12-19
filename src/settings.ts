// Ajustes de la app (globales, no van en el .shks). Se guardan en IndexedDB (clave "settings"); la carpeta predeterminada
// de proyectos sigue en su clave "projectsDir" porque es un handle del sistema de archivos.
import { useSyncExternalStore } from "react";
import { Lang, detectLang, setLang } from "./i18n";
import { idbGet, idbSet } from "./store";

export interface Settings {
  lang: Lang;
  theme: "auto" | "light" | "dark";
  copyMinutes: number; // copia automática del proyecto; 0 = desactivada
  checkUpdates: boolean; // buscar versión nueva en GitHub al abrir
  spell: boolean; // corrector ortográfico en el idioma de la obra
  quiet: boolean; // escribir sin subrayados (ortografía, estilo, repeticiones): se revisa después
  fontSize: number; // px del texto del editor
  width: number; // ancho máximo de la columna de texto, en px
  tour: boolean; // el recorrido de la primera vez ya se vio
  sencillo: boolean; // interfaz reducida a escribir (manuscrito, fichas, corcho, progreso); el resto, con «Todas las herramientas»
  letra: Letra; // tipografía del editor (las dos últimas, pensadas para leer con dificultad)
  interlineado: number; // alto de línea del editor
  espaciado: number; // espacio entre letras, en em
  foco: boolean; // atenúa todo menos el párrafo en que se escribe
  arbol: boolean; // muestra el árbol del manuscrito a la izquierda (WRT-02: paneles a gusto del escritor)
  anchoArbol: number; // ancho del árbol, en px
  ocultar: string[]; // categorías de subrayado apagadas: "repe" (repeticiones), "muleti" (muletillas), "lint" (estilo)
}
export type Letra = "auto" | "serif" | "sans" | "atkinson" | "opendyslexic";
export const LETRAS: Record<Letra, string | null> = {
  auto: null, // la del tema
  serif: 'Georgia, "Iowan Old Style", "Palatino Linotype", serif',
  sans: 'system-ui, -apple-system, "Segoe UI", sans-serif',
  atkinson: '"Atkinson Hyperlegible", system-ui, sans-serif',
  opendyslexic: '"OpenDyslexic", system-ui, sans-serif',
};

export const DEFAULTS: Settings = { lang: detectLang(), theme: "auto", copyMinutes: 10, checkUpdates: true, spell: true, quiet: false, fontSize: 19, width: 700, tour: false, sencillo: true, letra: "auto", interlineado: 1.75, espaciado: 0, foco: false, arbol: true, anchoArbol: 280, ocultar: [] };

let cur: Settings = DEFAULTS;
const subs = new Set<() => void>();
const apply = (s: Settings) => { cur = s; setLang(s.lang); subs.forEach((f) => f()); };

export const getSettings = () => cur;
export async function loadSettings(): Promise<void> {
  try {
    const guardados = await idbGet<Partial<Settings>>("settings");
    // Quien ya usaba Shakes (vio el recorrido) sigue con la interfaz completa; quien llega nuevo empieza en la sencilla.
    const sencillo = guardados?.sencillo ?? !guardados?.tour;
    apply({ ...DEFAULTS, ...(guardados ?? {}), sencillo });
  } catch { apply(DEFAULTS); }
}
export function saveSettings(patch: Partial<Settings>) {
  apply({ ...cur, ...patch });
  idbSet("settings", cur).catch(() => {});
}
export const useSettings = (): Settings => useSyncExternalStore((f) => { subs.add(f); return () => void subs.delete(f); }, getSettings);

export const getProjectsDir = () => idbGet<any>("projectsDir").catch(() => undefined);
export const setProjectsDir = (d: any) => idbSet("projectsDir", d).catch(() => {});

export const getBackupDir = () => idbGet<any>("backupDir").catch(() => undefined);
export const setBackupDir = (d: any) => idbSet("backupDir", d).catch(() => {});

// Tema: «auto» sigue al sistema y cambia en vivo si el sistema cambia. Lo aplica Root en <html data-theme>.
const oscuro = typeof matchMedia === "function" ? matchMedia("(prefers-color-scheme: dark)") : null;
export const prefersDark = () => !!oscuro?.matches;
const alCambiarSistema = (f: () => void) => { oscuro?.addEventListener("change", f); return () => oscuro?.removeEventListener("change", f); };
export const useSystemDark = (): boolean => useSyncExternalStore(alCambiarSistema, prefersDark);
export const isDark = (s: Settings, sistema = prefersDark()) => (s.theme === "auto" ? sistema : s.theme === "dark");
