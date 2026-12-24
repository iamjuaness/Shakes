// The history of the decisions on the recorded changes (REV-03): `ext.decisiones`, the oldest first.
// Test: node src/decisiones.test.ts
import { fold } from "./comun/sinonimos.ts";
import type { Grupo } from "./registro.ts";
import type { Project } from "./tree.ts";

// `formato`: only the format changed. `titulo`: the name that the chapter had. `de`: the version or the file of the comparison.
export interface Decision { id: string; fecha: string; cap: string; titulo: string; autor: string; antes: string; despues: string; resultado: "aceptado" | "rechazado"; formato?: Grupo["formato"]; movido?: boolean; de?: string }
export const TOPE = 5000; // the oldest go away
// shortcut: of a very long text, only the start stays here: a deleted chapter does not go to the file two times. The full text is in Versions.
const LARGO = 1000;
const corto = (s: string) => (s.length > LARGO ? s.slice(0, LARGO - 1) + "…" : s);

export const decision = (g: Grupo, cap: { id: string; title: string }, acepta: boolean, fecha: string): Decision => ({
  id: crypto.randomUUID(), fecha, cap: cap.id, titulo: cap.title, autor: g.autor, antes: corto(g.antes), despues: corto(g.despues), resultado: acepta ? "aceptado" : "rechazado",
  ...(g.formato ? { formato: g.formato } : {}), ...(g.movido ? { movido: true } : {}), ...(g.de ? { de: g.de } : {}),
});
export const leerHistorial = (ext: Record<string, any> | undefined): Decision[] => (Array.isArray(ext?.decisiones) ? ext!.decisiones.filter((d: any) => d && typeof d.id === "string" && typeof d.antes === "string" && typeof d.despues === "string") : []);
export const conDecisiones = (p: Project, mas: Decision[]): Project => (mas.length ? { ...p, ext: { ...p.ext, decisiones: [...leerHistorial(p.ext), ...mas].slice(-TOPE) } } : p);

export interface Filtro { texto: string; resultado: "" | Decision["resultado"]; autor: string | null }
// The newest first. The search does not see the accents or the capital letters.
export function filtrar(lista: Decision[], { texto, resultado, autor }: Filtro): Decision[] {
  const q = fold(texto.trim());
  return lista.filter((d) => (!resultado || d.resultado === resultado) && (autor === null || d.autor === autor) && (!q || fold([d.antes, d.despues, d.titulo, d.autor, d.de ?? ""].join("\n")).includes(q))).reverse();
}

// A program of sheets runs a cell that starts with one of these signs. The apostrophe makes it a text.
const celda = (s: string) => { const x = /^[=+\-@\t\r]/.test(s) ? "'" + s : s; return /[",;\n\r]/.test(x) ? `"${x.replace(/"/g, '""')}"` : x; };
// The mark at the start says that it is UTF-8: without it, Excel breaks the accents.
export const csv = (cabecera: string[], filas: string[][]) => "\ufeff" + [cabecera, ...filas].map((f) => f.map(celda).join(",")).join("\r\n") + "\r\n";
