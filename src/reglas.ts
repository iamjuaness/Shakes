// Motor de continuidad (STO-08, spec 15.4): reglas independientes y puras. Cada hallazgo dice «posible», no «hay un error»:
// los datos pueden ser incompletos. Cada hallazgo lleva evidencia navegable (escena o ficha). Test: node src/reglas.test.ts
import { scenes } from "./tree.ts";
import type { Card, Node } from "./tree.ts";
import type { Historia } from "./relato.ts";

export type Severidad = "error" | "advertencia" | "info";
export interface Evidencia { escenaId?: string; fichaId?: string }
export interface Hallazgo { clave: string; regla: string; severidad: Severidad; mensaje: string; evidencia: Evidencia[] }

const TRAMA_SIN_ACTIVIDAD = 5; // escenas finales sin tocar la trama (CON-007)

export function analizar(book: Node, cards: Card[], h: Historia): Hallazgo[] {
  const fichas = new Map(cards.map((c) => [c.id, c]));
  const nombre = (id: string) => fichas.get(id)?.name ?? id;
  const esc = scenes(book).map((s) => s.scene);
  const orden = new Map(esc.map((e, i) => [e.id, i]));
  const out: Hallazgo[] = [];
  const add = (regla: string, severidad: Severidad, clave: string, mensaje: string, evidencia: Evidencia[]) => out.push({ clave: `${regla}:${clave}`, regla, severidad, mensaje, evidencia });

  // CON-008 y CON-001: referencias a fichas o escenas que ya no existen.
  for (const e of esc) {
    const m = e.escena;
    if (m?.pov && !fichas.has(m.pov)) add("CON-008", "error", `${e.id}:pov`, `«${e.title}»: el punto de vista apunta a una ficha borrada.`, [{ escenaId: e.id }]);
    for (const id of [m?.lugar, ...(m?.presentes ?? [])]) if (id && !fichas.has(id)) add("CON-001", "error", `${e.id}:${id}`, `«${e.title}»: nombra una ficha que ya no existe.`, [{ escenaId: e.id }]);
  }
  for (const ev of h.eventos) {
    for (const id of ev.fichas) if (!fichas.has(id)) add("CON-001", "error", `${ev.id}:${id}`, `El acontecimiento «${ev.titulo}» nombra una ficha que ya no existe.`, ev.escenaId ? [{ escenaId: ev.escenaId }] : []);
    if (ev.escenaId && !orden.has(ev.escenaId)) add("CON-001", "error", `${ev.id}:escena`, `El acontecimiento «${ev.titulo}» apunta a una escena que ya no existe.`, []);
  }

  // CON-003: el mismo personaje, el mismo día, en escenas con lugares distintos.
  const porDia = new Map<string, Node[]>();
  for (const e of esc) if (e.date && e.escena?.lugar) porDia.set(e.date, [...(porDia.get(e.date) ?? []), e]);
  for (const [dia, lista] of porDia) {
    const vistos = new Map<string, Node>(); // personaje -> primera escena del día
    for (const e of lista) for (const p of [e.escena!.pov, ...(e.escena!.presentes ?? [])].filter((x): x is string => !!x)) {
      const antes = vistos.get(p);
      if (antes && antes.escena!.lugar !== e.escena!.lugar) add("CON-003", "advertencia", `${dia}:${p}:${antes.id}:${e.id}`, `Posible inconsistencia: ${nombre(p)} está en dos lugares el ${dia} («${antes.title}» y «${e.title}»).`, [{ escenaId: antes.id }, { escenaId: e.id }, { fichaId: p }]);
      else if (!antes) vistos.set(p, e);
    }
  }

  // CON-004: un personaje «conoce» algo en una escena anterior a la escena del acontecimiento que lo revela.
  for (const k of h.conocimiento) {
    const ev = h.eventos.find((x) => x.id === k.acontecimientoId);
    if (k.saber !== "conoce" || !ev?.escenaId || !k.escenaId) continue;
    const a = orden.get(k.escenaId), b = orden.get(ev.escenaId);
    if (a !== undefined && b !== undefined && a < b) add("CON-004", "advertencia", k.id, `Posible inconsistencia: ${nombre(k.personajeId)} conoce «${ev.titulo}» antes de la escena que lo revela.`, [{ escenaId: k.escenaId }, { escenaId: ev.escenaId }, { fichaId: k.personajeId }]);
  }

  // CON-007: trama abierta sin actividad en las últimas escenas.
  const recientes = new Set(esc.slice(-TRAMA_SIN_ACTIVIDAD).map((e) => e.id));
  if (esc.length > TRAMA_SIN_ACTIVIDAD) for (const t of h.tramas) {
    if (t.abierta && t.beats.length && !t.beats.some((b) => b.escenaId && recientes.has(b.escenaId))) add("CON-007", "info", t.id, `La trama «${t.nombre}» sigue abierta y no aparece en las últimas ${TRAMA_SIN_ACTIVIDAD} escenas.`, t.beats.filter((b) => b.escenaId).slice(-1).map((b) => ({ escenaId: b.escenaId })));
  }
  return out;
}

// Los hallazgos vigentes: sin los ignorados ni los resueltos. Los pospuestos se ven aparte.
export const vigentes = (hs: Hallazgo[], estados: Historia["hallazgos"]) => hs.filter((x) => !estados[x.clave]);
