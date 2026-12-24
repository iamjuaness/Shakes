// The dates of the world of the book (CRO-01). A date can have only the year, or the year and the month.
// Without a calendar of its own, a project uses the Gregorian one. A calendar of its own has no leap years.
// Test: node src/fecha.test.ts
export interface FechaMundo { año: number; mes?: number; dia?: number; hora?: string }
export interface Calendario { nombre: string; meses: { nombre: string; dias: number }[]; semana: string[] }
export interface Epocas { antes: string; despues: string } // the labels of the negative and of the positive years: «a. C.», «d. C.»

const LARGOS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const bisiesto = (a: number) => (a % 4 === 0 && a % 100 !== 0) || a % 400 === 0;
const usable = (c?: Calendario): c is Calendario => !!c?.meses.length;
export const mesesDe = (c?: Calendario) => (usable(c) ? c.meses.length : 12);
export const diasDe = (año: number, mes: number, c?: Calendario) => (usable(c) ? c.meses[mes - 1]?.dias ?? 30 : mes === 2 && bisiesto(año) ? 29 : LARGOS[mes - 1] ?? 31);

const entero = (x: unknown, min: number, max: number): x is number => Number.isInteger(x) && (x as number) >= min && (x as number) <= max;
export const esHora = (s: unknown): s is string => typeof s === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
// A date from a file: what is not correct goes away, and without a year there is no date. The same object if it is correct.
// The month and the day are not compared with the calendar: the project can change its calendar later.
export function sanearFecha(x: any): FechaMundo | undefined {
  if (!x || typeof x !== "object" || !Number.isInteger(x.año)) return undefined;
  const mes = entero(x.mes, 1, 99), dia = mes && entero(x.dia, 1, 999), hora = esHora(x.hora);
  if ((mes || x.mes === undefined) && (dia || x.dia === undefined) && (hora || x.hora === undefined)) return x;
  return { año: x.año, ...(mes ? { mes: x.mes } : {}), ...(dia ? { dia: x.dia } : {}), ...(hora ? { hora: x.hora } : {}) };
}

// ISO text («1810», «1810-05», «1810-05-25», «1810-05-25T14:30»). null: it is not a date of the Gregorian calendar.
export function leerFecha(s: string): FechaMundo | null {
  const m = s.trim().match(/^(-?\d{4,6})(?:-(\d\d)(?:-(\d\d)(?:[T ](\d\d:\d\d)(?::\d\d(?:\.\d+)?)?Z?)?)?)?$/);
  if (!m) return null;
  const año = Number(m[1]), mes = Number(m[2] ?? 1), dia = Number(m[3] ?? 1);
  if (mes < 1 || mes > 12 || dia < 1 || dia > diasDe(año, mes) || (m[4] && !esHora(m[4]))) return null;
  return { año, ...(m[2] ? { mes } : {}), ...(m[3] ? { dia } : {}), ...(m[4] ? { hora: m[4] } : {}) };
}
const dos = (n: number) => String(n).padStart(2, "0");
export const iso = (f: FechaMundo): string => `${f.año < 0 ? "-" : ""}${String(Math.abs(f.año)).padStart(4, "0")}${f.mes ? "-" + dos(f.mes) : ""}${f.mes && f.dia ? "-" + dos(f.dia) : ""}${f.hora ? "T" + f.hora : ""}`;

// Days since the start of year 0. The hour is the fraction. What is missing counts as the first month or the first day.
export function orden(f: FechaMundo, c?: Calendario): number {
  const mes = f.mes ?? 1, dia = f.dia ?? 1, [h, min] = (f.hora ?? "0:0").split(":").map(Number), fraccion = (h * 60 + min) / 1440;
  if (usable(c)) return f.año * c.meses.reduce((n, m) => n + m.dias, 0) + c.meses.slice(0, mes - 1).reduce((n, m) => n + m.dias, 0) + dia - 1 + fraccion;
  // Days of the Gregorian calendar for any year: `Date` stops at the year 275760, and a world can be older.
  const a = f.año - (mes <= 2 ? 1 : 0), siglo = Math.floor(a / 400), resto = a - siglo * 400;
  return siglo * 146097 + resto * 365 + Math.floor(resto / 4) - Math.floor(resto / 100) + Math.floor((153 * (mes + (mes > 2 ? -3 : 9)) + 2) / 5) + dia - 1 + 60 + fraccion;
}
// The order of two things that can have no date: the ones without a date go last. Things of the same day keep their order.
export const porFecha = (a?: FechaMundo, b?: FechaMundo, c?: Calendario): number => (a && b ? orden(a, c) - orden(b, c) : a ? -1 : b ? 1 : 0);
// The same complete day, or undefined: two dates without a day are not «the same day».
export const diaDe = (f?: FechaMundo, c?: Calendario): number | undefined => (f?.mes && f.dia ? Math.floor(orden(f, c)) : undefined);

// The day of the week (0 = the first one). The Gregorian week starts on Monday.
export const diaSemana = (f: FechaMundo, c?: Calendario): number => { const n = usable(c) ? c.semana.length || 1 : 7, d = Math.floor(orden(f, c)) + (usable(c) ? 0 : 5); return ((d % n) + n) % n; };

// ---------- Dates as text ----------
const meses = new Map<string, string[]>(); // by language: the browser takes 0.2 ms for each name, and a selector asks for all of them
const mesesEn = (lang: string) => { let l = meses.get(lang); if (!l) meses.set(lang, (l = Array.from({ length: 12 }, (_, i) => new Date(Date.UTC(2001, i, 1)).toLocaleDateString(lang, { month: "long", timeZone: "UTC" })))); return l; };
export const nombreMes = (mes: number, lang: string, c?: Calendario): string => (usable(c) ? c.meses[mes - 1]?.nombre : mesesEn(lang)[mes - 1]) || String(mes);
export const nombresSemana = (lang: string, c?: Calendario): string[] => (usable(c) ? c.semana : Array.from({ length: 7 }, (_, i) => new Date(Date.UTC(2001, 0, i + 1)).toLocaleDateString(lang, { weekday: "short", timeZone: "UTC" })));
// «120 a. C.» or «45 d. C.». Without labels, the number with its sign.
export function textoAño(año: number, e?: Partial<Epocas>): string {
  if (año < 0 && e?.antes?.trim()) return `${-año} ${e.antes.trim()}`;
  return e?.despues?.trim() ? `${año} ${e.despues.trim()}` : String(año);
}
export function textoFecha(f: FechaMundo, lang: string, crono: Partial<Epocas> & { calendario?: Calendario } = {}): string {
  const año = textoAño(f.año, crono), mes = f.mes && nombreMes(f.mes, lang, crono.calendario), en = lang === "en";
  const s = !mes ? año : !f.dia ? (en ? `${mes} ${año}` : `${mes} de ${año}`) : en ? `${mes} ${f.dia}, ${año}` : `${f.dia} de ${mes} de ${año}`;
  return f.hora ? `${s}, ${f.hora}` : s;
}
