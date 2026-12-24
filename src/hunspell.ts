// A Hunspell dictionary without the list of all its forms (PRI-03). `nspell` writes each form of each word before the first check. In Portuguese
// they are millions, and it does not end. Here the rules of `nspell` stay, but its table of words is calculated: a form is good if a word of the
// dictionary is there after the ending and the beginning go away. The answers are the same: src/hunspell.test.ts compares the two.
// The exception is eight forms of the German dictionary with a hyphen at the two ends («-Lymf-»): the editor never asks for them. Pure.
import nspell from "nspell";

type Tipo = "PFX" | "SFX";
interface Entrada { add: string; remove: RegExp | string; match: RegExp | string; continuation: string[] }
interface Regla { type: Tipo; combineable: boolean; entries: Entrada[] }
interface Paso { codigo: string; e: Entrada }
interface Grupo { quita: string; sigue: boolean; pasos: Paso[] } // rules that add the same letters and take away the same letters
interface Interno { data: Record<string, string[] | undefined>; rules: Record<string, Regla>; flags: Record<string, any>; dictionary(dic: string): void }
type Base = [palabra: string, codigo: string]; // the form comes from this word with this rule

const HONDO = 4; // shortcut: more endings than this, one after another, are not read. No dictionary of the list needs them.
const CABEZA = 7; // letters of the beginning of each word that are kept, to discard fast a form that comes from no word

export function abrirDiccionario(aff: string, dic: string): ReturnType<typeof nspell> {
  const sp = nspell({ aff } as any) as unknown as Interno, { rules, flags } = sp;

  // `nspell` reads the words, without the rules, and makes the expressions of the compound words. A word can be there more than one time, and each
  // time has its own codes. Many words have the same codes: they share the list.
  const palabras = new Map<string, string[][]>(), listas = new Map<string, string[][]>(), cabezas = new Set<string>(), { NEEDAFFIX } = flags;
  const poner = (w: string, codigos: string[]) => {
    const k = codigos.join("\n"), antes = palabras.get(w), una = listas.get(k) ?? [codigos];
    listas.set(k, una);
    palabras.set(w, antes ? [...antes, ...una] : una);
    for (let n = Math.min(w.length, CABEZA); n >= 0 && !cabezas.has(w.slice(0, n)); n--) cabezas.add(w.slice(0, n));
    return true;
  };
  delete flags.NEEDAFFIX;
  sp.rules = Object.create(null);
  sp.data = new Proxy(Object.create(null), { has: () => false, set: (_, w, codigos) => poner(w as string, codigos) });
  sp.dictionary(dic);
  sp.rules = rules;
  if (NEEDAFFIX !== undefined) flags.NEEDAFFIX = NEEDAFFIX;

  // The rules, by the letters that they add. A part of those letters has its own empty list: the search stops when there is no list. `siguen`: the ones that can go after
  // a rule of each type.
  const por = { PFX: new Map<string, Grupo[]>(), SFX: new Map<string, Grupo[]>() }, siguen = { PFX: new Set<string>(), SFX: new Set<string>() };
  for (const r of Object.values(rules)) for (const e of r.entries) for (const c of e.continuation) siguen[r.type].add(c);
  for (const [codigo, r] of Object.entries(rules)) for (const e of r.entries) {
    const quita = typeof e.remove === "string" ? e.remove : e.remove.source.slice(0, -1), grupos = por[r.type].get(e.add) ?? [];
    let g = grupos.find((x) => x.quita === quita);
    if (!g) grupos.push((g = { quita, sigue: false, pasos: [] }));
    g.pasos.push({ codigo, e });
    g.sigue ||= siguen.PFX.has(codigo) || siguen.SFX.has(codigo);
    por[r.type].set(e.add, grupos);
    for (let n = 0; n < e.add.length; n++) { const parte = r.type === "SFX" ? e.add.slice(e.add.length - n) : e.add.slice(0, n); if (!por[r.type].has(parte)) por[r.type].set(parte, []); }
  }
  // Each rule that can make `w`, and what `w` was before it
  function* pasos(w: string, tipo: Tipo): Generator<[string, Paso]> {
    for (let n = 0; n <= w.length; n++) {
      const k = w.length - n, grupos = por[tipo].get(tipo === "SFX" ? w.slice(k) : w.slice(0, n));
      if (!grupos) return;
      if (!grupos.length) continue;
      const resto = tipo === "SFX" ? w.slice(0, k) : w.slice(n), nada = tipo === "SFX" && !cabezas.has(resto.slice(0, CABEZA));
      for (const g of grupos) {
        if (nada && !g.sigue) continue;
        const x = tipo === "SFX" ? resto + g.quita : g.quita + resto;
        if (!x || (tipo === "SFX" && !g.sigue && !palabras.has(x))) continue;
        for (const p of g.pasos) if (!p.e.match || (p.e.match as RegExp).test(x)) yield [x, p];
      }
    }
  }
  // `x` got the rule `c` after another rule: which one, and on which word?
  function* antes(x: string, c: string, n = 1): Generator<Base> {
    if (n > HONDO) return;
    for (const tipo of ["SFX", "PFX"] as const) if (siguen[tipo].has(c)) for (const [y, p] of pasos(x, tipo)) if (p.e.continuation.includes(c)) { yield [y, p.codigo]; yield* antes(y, p.codigo, n + 1); }
  }
  function* bases(w: string, tipo: Tipo): Generator<Base> {
    for (const [x, p] of pasos(w, tipo)) { yield [x, p.codigo]; yield* antes(x, p.codigo); }
  }
  const tiene = (w: string, ...codigos: string[]) => !!palabras.get(w)?.some((l) => codigos.every((c) => l.includes(c)));
  const esForma = (w: string) => {
    const finales = [...bases(w, "SFX")], dos = new Map<string, Set<string>>(); // `dos`: what is left without the beginning (it can have an ending too), and the rules of that beginning
    for (const lista of [finales, bases(w, "PFX")]) for (const [x, c] of lista) {
      if (tiene(x, c)) return true;
      if (rules[c].type === "PFX" && rules[c].combineable) dos.set(x, (dos.get(x) ?? new Set()).add(c));
    }
    for (const [x, cs] of dos) for (const [y, d] of x === w ? finales : bases(x, "SFX")) if (rules[d].combineable && rules[d].type === "SFX") for (const c of cs) if (tiene(y, c, d)) return true;
    return false;
  };
  const NINGUNO: string[] = [];
  sp.data = new Proxy(Object.create(null), { get: (_, w) => {
    const suyas = palabras.get(w as string)?.filter((l) => NEEDAFFIX === undefined || !l.includes(NEEDAFFIX));
    return suyas?.length ? suyas.flat() : esForma(w as string) ? NINGUNO : undefined;
  } });
  return sp as any;
}
