// Registro local de fallos (NUC-02): los últimos 200, en localStorage. Se ve en Ajustes › Recuperación y no se envía.
// Un suceso nunca lleva texto del manuscrito, títulos, nombres ni rutas: los quita `limpiar`. Test: node src/diagnostico.test.ts
import { APP_VERSION } from "./core/format/archivo.ts";

export interface Suceso { fecha: string; version: string; origen: string; mensaje: string }
const CLAVE = "shakes.diagnostico", MAX = 200;

// El motor cita el texto que no pudo leer (`"Había una vez"... is not valid JSON`) y el sistema, la ruta del archivo.
// De una ruta se quita todo lo que sigue: puede llevar espacios. Entre comillas solo queda el nombre de una propiedad del código.
export const limpiar = (m: string): string => m
  .replace(/(?:[A-Za-z]:[\\/]|[a-z]+:\/\/|\\\\|~?\/[^\s/]+\/).*/s, "…")
  .replace(/["“«`].*["”»`]/s, "«…»")
  .replace(/((?:reading|setting) '[a-z]\w{0,30}')|'.*'/gs, (_, propiedad) => propiedad ?? "«…»")
  .slice(0, 200);

export function sucesos(): Suceso[] {
  try {
    const x = JSON.parse(localStorage.getItem(CLAVE) ?? "[]");
    return Array.isArray(x) ? x : [];
  } catch { return []; }
}
const escribir = (l: Suceso[]) => { try { localStorage.setItem(CLAVE, JSON.stringify(l)); } catch { /* sin almacenamiento no hay registro, y la app sigue */ } };
export const borrarSucesos = () => escribir([]);
export const comoTexto = (l: Suceso[]): string => l.map((s) => `${s.fecha} · ${s.version} · ${s.origen} · ${s.mensaje}`).join("\n");

// `origen`: un texto fijo del código, nunca un dato del usuario.
export function anotar(origen: string, error: unknown): void {
  const e = error as { name?: unknown; message?: unknown; stack?: unknown } | null;
  if (e?.name === "AbortError") return; // el usuario cerró un selector: no es un fallo
  const sitio = /[\w.-]+\.[jt]sx?(?:\?[^\s:]*)?:\d+:\d+/.exec(typeof e?.stack === "string" ? e.stack : "")?.[0].replace(/\?[^:]*/, "");
  const mensaje = `${typeof e?.name === "string" ? e.name + ": " : ""}${limpiar(String(e?.message ?? error))}${sitio ? ` (${sitio})` : ""}`;
  const l = sucesos(), u = l[l.length - 1];
  if (u?.origen === origen && u.mensaje === mensaje) l.pop(); // un fallo que se repite en cada guardado no expulsa a los demás
  escribir([...l, { fecha: new Date().toISOString(), version: APP_VERSION, origen, mensaje }].slice(-MAX));
}
