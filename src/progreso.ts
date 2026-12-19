// Puro: en qué punto está el libro y cuál es el siguiente paso; y los cuatro modos que agrupan las pestañas.
// Test: node src/progreso.test.ts
import { scenes, totalWords, writtenOn } from "./tree.ts";
import type { DayLog, Node, Project } from "./tree.ts";

export const MODOS = [
  { id: "planificar", tabs: ["cards", "map", "cork", "timeline", "historia"] },
  { id: "escribir", tabs: ["book", "search", "versions"] },
  { id: "editar", tabs: ["style", "review", "mesa-edicion"] },
  { id: "publicar", tabs: ["layout", "kit-publicacion", "envios", "serial", "proceso"] },
] as const;
export type Modo = (typeof MODOS)[number]["id"];
export const modoDe = (tab: string): Modo | undefined => MODOS.find((m) => (m.tabs as readonly string[]).includes(tab))?.id;

export type PasoId = "datos" | "personajes" | "estructura" | "escribir" | "revisar" | "maquetar" | "publicar";
export interface Paso { id: PasoId; tab: string; hecho: boolean; n: number; de: number } // n de de: avance, para mostrarlo

export function pasos(p: Project, obra: Node): Paso[] {
  const caps = scenes(obra).map((s) => s.scene);
  const palabras = totalWords(obra);
  const meta = p.goal > 0 ? p.goal : 1000;
  const revisados = caps.filter((c) => c.status === "revised" || c.status === "final").length;
  const personajes = p.cards.filter((c) => c.type === "character").length;
  const paso = (id: PasoId, tab: string, n: number, de: number): Paso => ({ id, tab, n: Math.min(n, de), de, hecho: n >= de });
  return [
    paso("datos", "datos", Number(!!obra.meta?.author) + Number(!!obra.title.trim()), 2),
    paso("personajes", "cards", personajes, 1),
    paso("estructura", "cork", caps.length, 3),
    paso("escribir", "book", palabras, meta),
    paso("revisar", "mesa-edicion", revisados, Math.max(1, caps.length)),
    paso("maquetar", "layout", Number(!!p.ext?.maqueta?.[obra.id]), 1),
    paso("publicar", "kit-publicacion", Number(!!p.ext?.publicacion?.[obra.id]), 1),
  ];
}
export const siguiente = (lista: Paso[]) => lista.find((x) => !x.hecho);

// ---------- Constancia: rachas y fecha límite ----------
// Días con fecha AAAA-MM-DD (la de `today()`); se opera a mediodía para que el cambio de hora no salte ni repita días.
const dia = (s: string) => new Date(s + "T12:00:00");
const fecha = (d: Date) => d.toLocaleDateString("sv");
export const sumarDias = (s: string, n: number) => { const d = dia(s); d.setDate(d.getDate() + n); return fecha(d); };
export const diaSemana = (s: string) => dia(s).getDay(); // 0 = domingo

// Metas de constancia del proyecto (en project.ext.metas): fecha límite y días de la semana que no se escribe.
export interface Metas { fecha?: string; libres?: number[] }

// Un día cuenta si llega a la meta diaria (o, sin meta, si se escribió algo). Los días libres no cuentan ni rompen la racha.
const cumple = (log: Record<string, DayLog>, d: string, meta: number) => writtenOn(log, d) >= Math.max(1, meta);

// Racha actual: días seguidos cumplidos hasta hoy. Hoy sin cumplir aún no la rompe (el día no ha terminado).
export function racha(log: Record<string, DayLog>, meta: number, libres: number[] = [], hoy: string): number {
  let n = 0, d = hoy;
  if (!cumple(log, d, meta)) d = sumarDias(d, -1);
  for (let i = 0; i < 3660; i++, d = sumarDias(d, -1)) {
    if (libres.includes(diaSemana(d)) && !cumple(log, d, meta)) continue;
    if (!cumple(log, d, meta)) break;
    n++;
  }
  return n;
}

// La racha más larga desde el primer día anotado.
export function mejorRacha(log: Record<string, DayLog>, meta: number, libres: number[] = [], hoy: string): number {
  const dias = Object.keys(log).sort();
  if (!dias.length) return 0;
  let mejor = 0, n = 0;
  for (let d = dias[0]; d <= hoy; d = sumarDias(d, 1)) {
    if (cumple(log, d, meta)) mejor = Math.max(mejor, ++n);
    else if (!libres.includes(diaSemana(d)) && d !== hoy) n = 0;
  }
  return mejor;
}

// Días de escritura (sin los libres) de `desde` a `hasta`, ambos incluidos.
export function diasDeEscritura(desde: string, hasta: string, libres: number[] = []): number {
  let n = 0;
  for (let d = desde; d <= hasta; d = sumarDias(d, 1)) if (!libres.includes(diaSemana(d))) n++;
  return n;
}

// Cuánto hay que escribir por día para llegar a `meta` palabras en `limite`. Hoy cuenta entero: se suma lo ya escrito hoy.
// null: sin fecha o ya pasada. 0: meta alcanzada.
export function cuota(palabras: number, hoyEscritas: number, meta: number, limite: string | undefined, hoy: string, libres: number[] = []): { diaria: number; dias: number } | null {
  if (!limite || limite < hoy) return null;
  const dias = diasDeEscritura(hoy, limite, libres);
  const faltan = Math.max(0, meta - (palabras - hoyEscritas)); // lo que faltaba al empezar el día
  if (!dias) return { diaria: faltan ? Infinity : 0, dias: 0 };
  return { diaria: Math.ceil(faltan / dias), dias };
}
