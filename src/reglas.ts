// Motor de continuidad (STO-08, spec 15.4): reglas independientes y puras. Cada hallazgo dice «posible», no «hay un error»:
// los datos pueden ser incompletos. Cada hallazgo lleva evidencia navegable (escena o ficha). Test: node src/reglas.test.ts
import { namesOf, scenes } from "./tree.ts";
import type { Card, Node } from "./tree.ts";
import type { Historia } from "./relato.ts";

export type Severidad = "error" | "advertencia" | "info";
export interface Evidencia { escenaId?: string; fichaId?: string }
export interface Hallazgo { clave: string; regla: string; severidad: Severidad; mensaje: string; evidencia: Evidencia[] }

// ¿A una sola letra (cambiada, de más, de menos o dos vecinas cruzadas) o solo distintas en la tilde?
const sinTilde = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
export function casiIgual(a: string, b: string): boolean {
  const x = sinTilde(a), y = sinTilde(b);
  if (x === y) return a !== b;
  if (Math.abs(x.length - y.length) > 1 || Math.min(x.length, y.length) < 5) return false;
  let i = 0;
  while (i < x.length && x[i] === y[i]) i++;
  const r = x.slice(i), s = y.slice(i);
  return r.slice(1) === s.slice(1) || r.slice(1) === s || r === s.slice(1) || (r[0] === s[1] && r[1] === s[0] && r.slice(2) === s.slice(2));
}

// ---------- Edades: en cifras o en letra, en español e inglés (0 a 199) ----------
const NUMEROS: Record<string, number> = {};
`cero un uno dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce quince dieciseis diecisiete dieciocho diecinueve`.split(" ").forEach((w, i) => (NUMEROS[w] = Math.max(0, i - (i > 1 ? 1 : 0))));
`veinte veintiuno veintidos veintitres veinticuatro veinticinco veintiseis veintisiete veintiocho veintinueve`.split(" ").forEach((w, i) => (NUMEROS[w] = 20 + i));
`zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen`.split(" ").forEach((w, i) => (NUMEROS[w] = i));
"treinta cuarenta cincuenta sesenta setenta ochenta noventa cien".split(" ").forEach((w, i) => (NUMEROS[w] = 30 + i * 10));
"twenty thirty forty fifty sixty seventy eighty ninety hundred".split(" ").forEach((w, i) => (NUMEROS[w] = 20 + i * 10));
Object.assign(NUMEROS, { veintiun: 21, ciento: 100 });
// Las tildes pueden faltar o sobrar: cada vocal admite las dos formas.
const PALABRA = `(?:${Object.keys(NUMEROS).sort((a, b) => b.length - a.length).join("|").replace(/[aeiou]/g, (v) => `[${v}${"áéíóú"["aeiou".indexOf(v)]}]`)})(?!\\p{L})`;
const NUMERO = `\\d{1,3}|${PALABRA}(?:(?:\\s+(?:y|and)\\s+|\\s+|-)${PALABRA}){0,4}`;
export function numero(s: string): number {
  const c = s.trim();
  if (/^\d+$/.test(c)) return Number(c);
  let n = 0;
  for (const w of sinTilde(c).split(/[\s-]+/)) if (w === "hundred") n = (n || 1) * 100; else n += NUMEROS[w] ?? 0;
  return n;
}
// «treinta años de casada» no es una edad; «de edad», sí. «unos treinta años» es aproximado: no se compara.
const EDAD = `(${NUMERO})(?:\\s+años?(?!\\p{L})(?!\\s+(?:de(?!\\s+edad)|en|sin|con|atrás|antes|después|más|menos|esperando)(?!\\p{L}))|[ -]years?[ -]old|(?<=aged\\s+(?:${NUMERO}))(?!\\p{L}))`;
const APROX = "unos|unas|casi|apenas|alrededor|cerca|más|menos|aproximadamente|quizá|quizás|about|around|almost|nearly|over|under|barely|some";
const edadDe = (s = "") => { const m = s.match(new RegExp(`^\\s*(${NUMERO})(?![\\p{L}\\d])`, "iu")); return m ? numero(m[1]) : NaN; };
const TRAMA_SIN_ACTIVIDAD = 5; // escenas finales sin tocar la trama (CON-007)

// `terminos`: grafías que la hoja de estilo da por buenas.
export function analizar(book: Node, cards: Card[], h: Historia, terminos: string[] = []): Hallazgo[] {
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

  // CON-003 (personajes) y CON-005 (objetos): lo mismo, el mismo día, en escenas con lugares distintos.
  const porDia = new Map<string, Node[]>();
  for (const e of esc) if (e.date && e.escena?.lugar) porDia.set(e.date, [...(porDia.get(e.date) ?? []), e]);
  for (const [dia, lista] of porDia) {
    const vistos = new Map<string, Node>(); // personaje -> primera escena del día
    for (const e of lista) for (const p of [e.escena!.pov, ...(e.escena!.presentes ?? [])].filter((x): x is string => !!x)) {
      const antes = vistos.get(p);
      if (antes && antes.escena!.lugar !== e.escena!.lugar) add(fichas.get(p)?.type === "object" ? "CON-005" : "CON-003", "advertencia", `${dia}:${p}:${antes.id}:${e.id}`, `Posible inconsistencia: ${nombre(p)} está en dos lugares el ${dia} («${antes.title}» y «${e.title}»).`, [{ escenaId: antes.id }, { escenaId: e.id }, { fichaId: p }]);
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

  // CON-002: un nombre del texto a una letra de un nombre de ficha («Matteo» / «Mateo») que no es de nadie.
  const texto = esc.map((e) => (e.content ?? "").replace(/<[^>]+>/g, " ").normalize("NFC"));
  const buenas = new Set([...cards.flatMap(namesOf), ...terminos].flatMap((n) => n.normalize("NFC").match(/\p{L}+/gu) ?? []).map((w) => w.toLowerCase()));
  const nombres = cards.flatMap((c) => namesOf(c).flatMap((n) => n.normalize("NFC").match(/\p{Lu}\p{Ll}{3,}/gu) ?? []).map((w): [string, Card] => [w, c]));
  if (nombres.length) {
    const donde = new Map<string, number>(), comunes = new Set<string>();
    texto.forEach((t, i) => { for (const [w] of t.matchAll(/(?<!\p{L})\p{L}\p{Ll}{3,}(?!\p{L})/gu)) if (w[0] === w[0].toLowerCase()) comunes.add(w); else if (!donde.has(w)) donde.set(w, i); });
    for (const [w, i] of donde) {
      if (buenas.has(w.toLowerCase()) || comunes.has(w.toLowerCase())) continue;
      const parecido = nombres.find(([n]) => casiIgual(w, n));
      if (parecido) add("CON-002", "info", `${w}:${parecido[1].id}`, `«${w}» se parece a «${parecido[0]}». ¿Es la misma persona o cosa?`, [{ escenaId: esc[i].id }, { fichaId: parecido[1].id }]);
    }
  }

  // CON-006: la edad que dice una escena no cuadra con la de la ficha. Se admite el tiempo que abarca la historia, si hay fechas.
  const anos = esc.map((e) => Number(e.date?.match(/^(\d{4})-/)?.[1])).filter(Boolean), margen = anos.length ? Math.max(...anos) - Math.min(...anos) + 1 : 0;
  for (const c of cards) {
    const edad = c.type === "character" ? edadDe(c.age) : NaN;
    if (Number.isNaN(edad)) continue;
    const quien = namesOf(c).map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|");
    const re = new RegExp(`(?<!\\p{L})(?:${quien})(?!\\p{L})(?:\\s+\\p{L}+){0,2}?,?\\s+(?:de|tiene|tenía|cumple|cumplió|cumplía|was|is|aged|turned|had been)\\s+(?:(?!(?:${APROX})\\s)\\p{L}+\\s+)?${EDAD}`, "iu");
    texto.forEach((t, i) => {
      const m = t.match(re);
      if (m && Math.abs(numero(m[1]) - edad) > margen) add("CON-006", "advertencia", `${c.id}:${esc[i].id}`, `Posible inconsistencia: «${esc[i].title}» da a ${c.name} ${numero(m[1])} años y su ficha dice ${edad}.`, [{ escenaId: esc[i].id }, { fichaId: c.id }]);
    });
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
