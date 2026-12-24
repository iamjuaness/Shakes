// Agreement with the lexicon (LEN-03): determiner with noun, noun with adjective, and subject with verb.
// Two words agree when they share a cell. If a word has a second reading that changes the result, the rule says nothing.
import { ADJETIVO, CELDAS, FP, FS, INFINITIVO, MP, MS, NOMBRE, OTRA, P1P, P1S, P2P, P2S, P3P, P3S, PARTICIPIO, PERSONAS, type Lexico } from "./lexico.ts";
import { conCaso, empieza, empiezaFrase, type Contexto, type Palabra, type Parrafo } from "./motor.ts";

export const SING = MS | FS, PLUR = MP | FP;
type Encontrado = { from: number; to: number; sug?: string[] };
export const lista = (s: string) => new Set(s.split(" "));
// «el:1 la:2» -> the cells of each word
export const celdas = (s: string): Map<string, number> => new Map(s.split(" ").map((x) => { const i = x.lastIndexOf(":"); return [x.slice(0, i), Number(x.slice(i + 1))]; }));

export interface Tabla {
  det: Map<string, number>; // determiners, with their cells
  grupos: string[][]; // the determiners that change with the noun: [masculine, feminine, plural, plural]
  pronombres: Set<string>; // determiners that are also a pronoun before a verb: «la miraba»
  preposiciones: Set<string>; // after one of them, that word is not a pronoun
  de: Set<string>; // what joins a noun to another: in «el techo de la casa blanco», the adjective is of the first one
  excepto: (det: string, nombre: string) => boolean; // «el agua»
  sujetos: Map<string, number>; // pronouns, with the persons of the verb that they take
  entre: Set<string>; // what can go between the subject and the verb
  copulas: Set<string>; intensos: Set<string>;
  noSujeto: Set<string>; // «los lunes», «la mayoría»: the verb does not have to agree with them
  ser: Set<string>; // «el problema son los niños»
  variantes: (nombre: string) => string[]; // other forms of a noun or an adjective, to suggest one
  verbos?: (verbo: string, persona: number, lex: Lexico) => string[];
  soloInicio?: Set<string>; // it only counts at the start of a sentence: «a» is also a preposition in Portuguese, and «nous» is also an object
  oblicuos?: Set<string>; // a determiner that has a preposition in it: «del», «na». Its noun is never the subject
  claros?: Set<string>; // frequent adjectives that the lexicon also gives as nouns: «blanco», «vert»
}

// «Os porta estavam»: a pronoun and two verbs in a row cannot start a sentence, so the word between them is a noun.
const nombreSeguro = (p: Parrafo, i: number, j = i + 2) => empiezaFrase(p, i) && !!p.palabras[j - 1]?.pega && !!((p.palabras[j]?.m ?? 0) & PERSONAS) && !(p.palabras[j].m & (NOMBRE | ADJETIVO | OTRA));
const mayus = (w: Palabra) => /^\p{Lu}/u.test(w.t);
const conforme = (t: Tabla, nombre: string, lex: Lexico, quiere: number) => t.variantes(nombre).filter((v) => { const m = lex(v); return m & (NOMBRE | ADJETIVO) && m & quiere; });
const SIN_ADJETIVO = /^(?:vez|veces|vezes|fois|part)$/; // «una vez casados», «pour sa part dégelé»
const TODOS = /^(?:todos|todas|tous|toutes)$/;
const seguido = (p: Parrafo, i: number, n: number) => { for (let k = i; k < i + n; k++) if (!p.palabras[k]?.pega) return false; return !!p.palabras[i + n]; };
const trasPreposicion = (p: Parrafo, i: number, set: Set<string>) => i > 0 && p.palabras[i - 1].pega && set.has(p.palabras[i - 1].min);

export function determinante(p: Parrafo, { lex }: Contexto, t: Tabla): Encontrado[] {
  const out: Encontrado[] = [];
  p.palabras.forEach((d, i) => {
    const c = t.det.get(d.min), n = p.palabras[i + 1];
    if (/^(?:un|une|una|uma)$/.test(d.min) && /^(?:y|et|e)$/.test(p.palabras[i - 1]?.min ?? "") && /(?:nta|nte|nt)$/.test(p.palabras[i - 2]?.min ?? "")) return; // «cuarenta y un años»
    if (!c || !d.pega || !n || mayus(n) || n.min.length < 3 || (t.soloInicio?.has(d.min) && !empiezaFrase(p, i))) return;
    const m = n.m;
    if (!(m & (NOMBRE | ADJETIVO)) || m & (OTRA | INFINITIVO) || m & c || t.excepto(d.min, n.min)) return;
    if (m & PERSONAS && t.pronombres.has(d.min) && !nombreSeguro(p, i) && !trasPreposicion(p, i, t.preposiciones) && !(empiezaFrase(p, i) && !(m & (P1S | P3S | P1P | P3P)))) return;
    if (!(m & NOMBRE) && t.pronombres.has(d.min)) return; // «la cansado»: without a noun reading, it can be anything
    const grupo = t.grupos.find((g) => g.includes(d.min)), otros = (grupo ?? []).filter((x) => x !== d.min && (t.det.get(x) ?? 0) & m).slice(0, 1);
    out.push({ from: d.from, to: n.to, sug: [...conforme(t, n.min, lex, c).slice(0, 2).map((v) => `${d.t} ${v}`), ...otros.map((x) => `${conCaso(d.t, x)}${/'$/.test(x) ? "" : " "}${n.t}`)] });
  });
  return out;
}

// «La casa blanco»: a determiner and a noun that agree, and an adjective that does not.
export function adjetivo(p: Parrafo, { lex }: Contexto, t: Tabla): Encontrado[] {
  const out: Encontrado[] = [];
  p.palabras.forEach((d, i) => {
    const c = t.det.get(d.min), [n, a] = [p.palabras[i + 1], p.palabras[i + 2]];
    if (!c || !seguido(p, i, 2) || mayus(n) || mayus(a) || SIN_ADJETIVO.test(n.min) || trasPreposicion(p, i, t.de) || (TODOS.test(p.palabras[i - 1]?.min ?? "") && trasPreposicion(p, i - 1, t.preposiciones)) || t.excepto(d.min, n.min)) return;
    const son = n.m & c;
    if (!son || !(n.m & NOMBRE) || n.m & (OTRA | (t.pronombres.has(d.min) && !nombreSeguro(p, i, i + 3) ? P1S | P3S | P1P | P3P : 0))) return;
    const claro = !!t.claros?.has(a.min) || !!t.claros?.has(conforme(t, a.min, lex, CELDAS)[0] ?? "");
    if (!(claro ? a.m & ADJETIVO : soloAdjetivo(a.m)) || a.m & son) return;
    if (n.m & ADJETIVO && a.m & NOMBRE && !claro) return; // «los pobres viejo»: which one is the noun?
    out.push({ from: n.from, to: a.to, sug: conforme(t, a.min, lex, son).slice(0, 2).map((v) => `${n.t} ${v}`) });
  });
  return out;
}
const soloAdjetivo = (m: number) => !!(m & ADJETIVO) && !(m & (OTRA | INFINITIVO | P3S | P3P)) && (!(m & NOMBRE) || !!(m & PARTICIPIO));

// «Estaban cansado», «La puerta estaba cerrado»
export function atributo(p: Parrafo, { lex }: Contexto, t: Tabla): Encontrado[] {
  const out: Encontrado[] = [];
  p.palabras.forEach((v, i) => {
    if (!t.copulas.has(v.min) || !v.pega) return;
    let j = i + 1;
    while (p.palabras[j]?.pega && t.intensos.has(p.palabras[j].min)) j++;
    const a = p.palabras[j];
    if (!a || !(a.m & ADJETIVO) || a.m & (OTRA | INFINITIVO) || (a.m & NOMBRE && !(a.m & PARTICIPIO) && !t.claros?.has(a.min))) return;
    const [d, n] = [p.palabras[i - 2], p.palabras[i - 1]], c = d && t.det.get(d.min);
    // The noun gives the gender, but only if it starts the clause: in «el cuarto de la casa estaba cerrado» it is not the subject.
    const son = c && seguido(p, i - 2, 2) && empieza(p, i - 2) && !(n.m & (OTRA | (nombreSeguro(p, i - 2) ? 0 : PERSONAS))) && !t.noSujeto.has(n.min) ? n.m & c : 0;
    const quiere = son && n.m & NOMBRE ? son : v.m & P3P && !(v.m & P3S) ? PLUR : 0;
    if (!quiere || a.m & quiere) return;
    out.push({ from: v.from, to: a.to, sug: conforme(t, a.min, lex, quiere).slice(0, 2).map((x) => p.texto.slice(v.from, a.from) + x) });
  });
  return out;
}

const NUMERO = P3S | P3P;
export function sujeto(p: Parrafo, { lex }: Contexto, t: Tabla): Encontrado[] {
  const out: Encontrado[] = [], ps = p.palabras;
  const verboTras = (j: number) => { while (ps[j]?.pega && t.entre.has(ps[j].min)) j++; return j; };
  const avisa = (ini: number, j: number, quiere: number) => {
    const v = ps[j];
    out.push({ from: ps[ini].from, to: v.to, sug: (t.verbos?.(v.min, quiere, lex) ?? []).map((x) => p.texto.slice(ps[ini].from, v.from) + x) });
  };
  for (let i = 0; i < ps.length; i++) {
    const s = ps[i], persona = t.sujetos.get(s.min);
    if (persona && s.pega) {
      const antes = ps[i - 1];
      if (antes?.pega && (t.preposiciones.has(antes.min) || antes.m & PERSONAS || /^(?:y|e|o|u|ou|et|ni|nem|and|or|nor|und|oder|como|than|as|comme|que|wie|als)$/.test(antes.min))) continue;
      if (t.soloInicio?.has(s.min) && !empiezaFrase(p, i)) continue;
      const j = verboTras(i + 1), v = ps[j];
      if (v?.pega && ps[j + 1].min === "que" && /^(?:é|era|foi|es|est|fue)$/.test(v.min)) continue; // «eles é que sabem»
      if (v && v.m & PERSONAS && !(v.m & (OTRA | INFINITIVO)) && !(v.m & ADJETIVO && !(v.m & PARTICIPIO)) && !(v.m & persona)) avisa(i, j, persona);
      continue;
    }
    // A noun: only at the start of a sentence, where it cannot be the object.
    const c = t.det.get(s.min), n = ps[i + 1];
    if (!c || t.oblicuos?.has(s.min) || !s.pega || !n?.pega || !empiezaFrase(p, i) || mayus(n) || n.m & (OTRA | (t.pronombres.has(s.min) && !nombreSeguro(p, i) ? P1S | P3S | P1P | P3P : 0)) || !(n.m & NOMBRE) || t.noSujeto.has(n.min) || t.excepto(s.min, n.min)) continue;
    const son = n.m & c, plural = !!(son & PLUR);
    if (!son || (son & SING && plural)) continue;
    let j = i + 2;
    if (ps[j].pega && ps[j].m & ADJETIVO && ps[j].m & son && !(ps[j].m & (PERSONAS | OTRA))) j++;
    const antes = j;
    j = verboTras(j);
    if (ps.slice(antes, j).some((x) => /^(?:l[oae]s?|os?|as?|l'|les|lui|leur|lhes?)$/.test(x.min))) continue; // «el coche lo conducen ellos»: the noun is the object
    const v = ps[j];
    if (!v || !(v.m & NUMERO) || v.m & (OTRA | NOMBRE | ADJETIVO | INFINITIVO)) continue;
    if (plural ? v.m & P3P : v.m & P3S || t.ser.has(v.min)) continue;
    avisa(i, j, plural ? P3P : P3S);
  }
  return out;
}

// «Los vecinos del tercero, llamaron»: one comma between the subject and its verb.
export function comaSujeto(p: Parrafo, _: Contexto, t: Tabla, absolutos: Set<string>, deHabla: RegExp): Encontrado[] {
  const out: Encontrado[] = [], ps = p.palabras;
  for (let i = 0; i + 2 < ps.length; i++) {
    const c = t.det.get(ps[i].min), n = ps[i + 1];
    if (!c || t.oblicuos?.has(ps[i].min) || !ps[i].pega || !empiezaFrase(p, i) || mayus(n) || !(n.m & NOMBRE) || n.m & OTRA || t.noSujeto.has(n.min) || absolutos.has(n.min)) continue;
    const son = n.m & c, plural = !!(son & PLUR);
    if (!son || (son & SING && plural)) continue;
    let j = i + 1; // the last word before the comma
    while (ps[j].pega && j < i + 8 && !/^(?:que|quien|quienes|donde|cuando|onde|quem|y|e|o|ou|con|com|sin|sem|como)$/.test(ps[j + 1].min) && !(ps[j + 1].m & NUMERO && !(ps[j + 1].m & (NOMBRE | ADJETIVO | OTRA)))) j++;
    const v = ps[j + 1];
    if (!v || !/^,\s+$/.test(p.texto.slice(ps[j].to, v.from)) || (j > i + 1 && ps[j].m & (PARTICIPIO | ADJETIVO) && !(ps[j].m & NOMBRE))) continue; // «Los ojos cerrados, escuchaba»
    if (!(v.m & (plural ? P3P : P3S)) || v.m & (NOMBRE | ADJETIVO | OTRA | INFINITIVO | P2S) || deHabla.test(v.min)) continue;
    if (/^[^.!?…]{0,40},/.test(p.texto.slice(v.to)) && j - i < 2) continue; // «El silencio, pensó, también…»
    out.push({ from: ps[j].from, to: v.to, sug: [`${ps[j].t} ${v.t}`] });
  }
  return out;
}

export const MASC = MS | MP, FEM = FS | FP;
export { P1P, P1S, P2P, P2S, P3P, P3S };
// The other forms of a verb, by its ending. Only the ones that the lexicon knows with that person.
export const porTerminacion = (pares: [RegExp, string][]) => (verbo: string, persona: number, lex: Lexico): string[] =>
  [...new Set(pares.filter(([re]) => re.test(verbo)).map(([re, r]) => verbo.replace(re, r)))].filter((v) => v !== verbo && lex(v) & persona).slice(0, 2);
export { CELDAS };
