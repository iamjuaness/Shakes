// Motor de continuidad (STO-08, spec 15.4): reglas independientes y puras. Cada hallazgo dice «posible», no «hay un error»:
// los datos pueden ser incompletos. Cada hallazgo lleva evidencia navegable (escena o ficha). Test: node src/reglas.test.ts
import { diaDe, iso, orden as enTiempo, textoFecha, type Calendario, type Epocas } from "./fecha.ts";
import { textoDe } from "./texto.ts";
import { listaEscenas, type EnLista } from "./tramos.ts";
import { CHAR_LONG, namesOf } from "./tree.ts";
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
// ---------- Eyes and hair, in Spanish and English (CON-009) ----------
// Each word gives a value of a group. Two values of the same group do not agree; «pelo negro» and «pelo largo» do.
const VALORES: [grupo: string, valor: string, palabras: RegExp][] = [
  ["color", "azul", /^(?:azul(?:es)?|celestes?|blue)$/], ["color", "verde", /^(?:verdes?|green)$/], ["color", "gris", /^(?:gris(?:es)?|gr[ea]y)$/],
  ["color", "marrón", /^(?:marron(?:es)?|castan[oa]s?|cafes?|pard[oa]s?|avellana|miel|brown|hazel)$/], ["color", "negro", /^(?:negr[oa]s?|azabache|black)$/],
  ["color", "rubio", /^(?:rubi[oa]s?|dorad[oa]s?|blonde?|golden)$/], ["color", "rojo", /^(?:pelirroj[oa]s?|roj[oa]s?|cobriz[oa]s?|red|ginger)$/],
  ["color", "blanco", /^(?:blanc[oa]s?|canos[oa]s?|platead[oa]s?|white|silver)$/], ["color", "violeta", /^(?:violetas?|violet|purple)$/],
  ["largo", "largo", /^(?:larg[oa]s?|larguisim[oa]s?|long)$/], ["largo", "corto", /^(?:cort[oa]s?|cortisim[oa]s?|rapad[oa]s?|short|shaved)$/],
  ["forma", "liso", /^(?:lis[oa]s?|laci[oa]s?|straight)$/], ["forma", "rizado", /^(?:rizad[oa]s?|cresp[oa]s?|curly)$/], ["forma", "ondulado", /^(?:ondulad[oa]s?|wavy)$/],
];
const ENLACE = "de|color|un|una|unos|unas|muy|tan|eran?|es|son|the|an?|is|are|was|were|very|so";
const RASGOS: [rasgo: "ojos" | "pelo", re: RegExp][] = [["ojos", "ojos|eyes"], ["pelo", "pelo|cabellos?|cabellera|melena|hair"]]
  .map(([r, que]) => [r as "ojos", new RegExp(`((?:(?<!\\p{L})\\p{L}+,?\\s+){0,2})(?<!\\p{L})(?:${que})(?!\\p{L})(?:,?\\s+(?:${ENLACE})(?!\\p{L}))*((?:,?\\s+\\p{L}+){0,3})`, "giu")]);
// What a text says about the eyes and the hair: «ojos color» -> ["azul"]
function rasgosDe(texto: string): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const [rasgo, re] of RASGOS) for (const m of texto.matchAll(re)) for (const w of sinTilde(`${m[1]} ${m[2]}`).match(/\p{L}+/gu) ?? []) {
    const v = VALORES.find(([, , p]) => p.test(w));
    if (v) out.set(`${rasgo} ${v[0]}`, [...(out.get(`${rasgo} ${v[0]}`) ?? []), v[1]]);
  }
  return out;
}
const TRAMA_SIN_ACTIVIDAD = 5; // escenas finales sin tocar la trama (CON-007)

// `terminos`: grafías que la hoja de estilo da por buenas. `crono`: the calendar of the project (CRO-01).
// Each rule works on a scene, not on a chapter: a chapter can have scenes in different places (ESC-01).
export function analizar(book: Node, cards: Card[], h: Historia, terminos: string[] = [], crono: Partial<Epocas> & { calendario?: Calendario } = {}): Hallazgo[] {
  const fichas = new Map(cards.map((c) => [c.id, c]));
  const nombre = (id: string) => fichas.get(id)?.name ?? id;
  const esc = listaEscenas(book);
  const orden = new Map([...esc.map((e, i): [string, number] => [e.capId, i]).reverse(), ...esc.map((e, i): [string, number] => [e.id, i])]); // the id of a chapter is its first scene
  const out: Hallazgo[] = [];
  const add = (regla: string, severidad: Severidad, clave: string, mensaje: string, evidencia: Evidencia[]) => out.push({ clave: `${regla}:${clave}`, regla, severidad, mensaje, evidencia });

  // CON-008 y CON-001: referencias a fichas o escenas que ya no existen.
  for (const e of esc) {
    const m = e.datos;
    if (m?.pov && !fichas.has(m.pov)) add("CON-008", "error", `${e.id}:pov`, `«${e.titulo}»: el punto de vista apunta a una ficha borrada.`, [{ escenaId: e.id }]);
    for (const id of [m?.lugar, ...(m?.presentes ?? [])]) if (id && !fichas.has(id)) add("CON-001", "error", `${e.id}:${id}`, `«${e.titulo}»: nombra una ficha que ya no existe.`, [{ escenaId: e.id }]);
  }
  for (const ev of h.eventos) {
    for (const id of ev.fichas) if (!fichas.has(id)) add("CON-001", "error", `${ev.id}:${id}`, `El acontecimiento «${ev.titulo}» nombra una ficha que ya no existe.`, ev.escenaId ? [{ escenaId: ev.escenaId }] : []);
    if (ev.escenaId && !orden.has(ev.escenaId)) add("CON-001", "error", `${ev.id}:escena`, `El acontecimiento «${ev.titulo}» apunta a una escena que ya no existe.`, []);
  }

  // CON-003 (personajes) y CON-005 (objetos): lo mismo, el mismo día, en escenas con lugares distintos.
  const porDia = new Map<number, EnLista[]>();
  for (const e of esc) { const d = diaDe(e.datos?.fecha, crono.calendario); if (d !== undefined && e.datos?.lugar) porDia.set(d, [...(porDia.get(d) ?? []), e]); }
  for (const lista of porDia.values()) {
    const { hora: _, ...dia } = lista[0].datos!.fecha!, vistos = new Map<string, EnLista>(); // personaje -> primera escena del día
    for (const e of lista) for (const p of [e.datos!.pov, ...(e.datos!.presentes ?? [])].filter((x): x is string => !!x)) {
      const antes = vistos.get(p);
      if (antes && antes.datos!.lugar !== e.datos!.lugar) add(fichas.get(p)?.type === "object" ? "CON-005" : "CON-003", "advertencia", `${iso(dia)}:${p}:${antes.id}:${e.id}`, `Posible inconsistencia: ${nombre(p)} está en dos lugares el ${textoFecha(dia, "es", crono)} («${antes.titulo}» y «${e.titulo}»).`, [{ escenaId: antes.id }, { escenaId: e.id }, { fichaId: p }]);
      else if (!antes) vistos.set(p, e);
    }
  }

  // CON-004: un personaje «conoce» algo en una escena anterior a la escena del acontecimiento que lo revela.
  // The dates of the two scenes decide. Without them, the order of the book does.
  for (const k of h.conocimiento) {
    const ev = h.eventos.find((x) => x.id === k.acontecimientoId);
    if (k.saber !== "conoce" || !ev?.escenaId || !k.escenaId) continue;
    const a = orden.get(k.escenaId), b = orden.get(ev.escenaId);
    if (a === undefined || b === undefined) continue;
    const fa = esc[a].datos?.fecha, fb = esc[b].datos?.fecha, dif = fa && fb ? enTiempo(fa, crono.calendario) - enTiempo(fb, crono.calendario) : 0;
    if (dif < 0 || (!dif && a < b)) add("CON-004", "advertencia", k.id, `Posible inconsistencia: ${nombre(k.personajeId)} conoce «${ev.titulo}» antes de la escena que lo revela.`, [{ escenaId: k.escenaId }, { escenaId: ev.escenaId }, { fichaId: k.personajeId }]);
  }

  // CON-002: un nombre del texto a una letra de un nombre de ficha («Matteo» / «Mateo») que no es de nadie.
  const texto = esc.map((e) => textoDe(e.html).normalize("NFC"));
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
  let min = Infinity, max = -Infinity;
  for (const e of esc) if (e.datos?.fecha) { min = Math.min(min, e.datos.fecha.año); max = Math.max(max, e.datos.fecha.año); }
  const margen = max >= min ? max - min + 1 : 0;
  for (const c of cards) {
    const edad = c.type === "character" ? edadDe(c.age) : NaN;
    if (Number.isNaN(edad)) continue;
    const quien = namesOf(c).map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|");
    const re = new RegExp(`(?<!\\p{L})(?:${quien})(?!\\p{L})(?:\\s+\\p{L}+){0,2}?,?\\s+(?:de|tiene|tenía|cumple|cumplió|cumplía|was|is|aged|turned|had been)\\s+(?:(?!(?:${APROX})\\s)\\p{L}+\\s+)?${EDAD}`, "iu");
    texto.forEach((t, i) => {
      const m = t.match(re);
      if (m && Math.abs(numero(m[1]) - edad) > margen) add("CON-006", "advertencia", `${c.id}:${esc[i].id}`, `Posible inconsistencia: «${esc[i].titulo}» da a ${c.name} ${numero(m[1])} años y su ficha dice ${edad}.`, [{ escenaId: esc[i].id }, { fichaId: c.id }]);
    });
  }

  // CON-009: the color, the length or the shape that a scene gives to the eyes or the hair of a character is not the one of the card.
  const palabra = (c: Card) => new RegExp(`(?<!\\p{L})(?:${namesOf(c).map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})(?!\\p{L})`, "iu");
  const gente = cards.filter((c) => c.type === "character" && namesOf(c).length).map((c) => ({ c, re: palabra(c), suyo: rasgosDe([c.notes, ...CHAR_LONG.map((k) => c[k]), ...Object.values(c.campos ?? {})].filter(Boolean).join(". ")) }));
  if (gente.some((g) => g.suyo.size)) texto.forEach((t, i) => {
    if (!/ojos|eyes|pelo|cabell|melena|hair/i.test(t)) return;
    const visto = new Set<string>();
    for (const frase of t.split(/(?<=[.!?…])\s+|\n/)) {
      const dice = rasgosDe(frase), de = dice.size ? gente.filter((g) => g.re.test(frase)) : [];
      if (de.length !== 1) continue; // with two names, the text does not say whose eyes they are
      for (const [que, valores] of dice) {
        const { c, suyo } = de[0], ficha = suyo.get(que), otro = ficha && !valores.some((v) => ficha.includes(v)) ? valores[0] : undefined;
        if (!otro || visto.has(c.id + que)) continue;
        visto.add(c.id + que);
        add("CON-009", "advertencia", `${c.id}:${esc[i].id}:${que}`, `Posible inconsistencia: «${esc[i].titulo}» da a ${c.name} ${que.split(" ")[0]} «${otro}» y su ficha dice «${ficha!.join(", ")}».`, [{ escenaId: esc[i].id }, { fichaId: c.id }]);
      }
    }
  });

  // CON-007: trama abierta sin actividad en las últimas escenas.
  const recientes = new Set(esc.slice(-TRAMA_SIN_ACTIVIDAD).map((e) => e.id));
  if (esc.length > TRAMA_SIN_ACTIVIDAD) for (const t of h.tramas) {
    if (t.abierta && t.beats.length && !t.beats.some((b) => b.escenaId && recientes.has(b.escenaId))) add("CON-007", "info", t.id, `La trama «${t.nombre}» sigue abierta y no aparece en las últimas ${TRAMA_SIN_ACTIVIDAD} escenas.`, t.beats.filter((b) => b.escenaId).slice(-1).map((b) => ({ escenaId: b.escenaId })));
  }
  return out;
}

// Los hallazgos vigentes: sin los ignorados ni los resueltos. Los pospuestos se ven aparte.
export const vigentes = (hs: Hallazgo[], estados: Historia["hallazgos"]) => hs.filter((x) => !estados[x.clave]);
