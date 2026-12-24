// The metre of a poem (FMT-02): syllables, synalephas, type of ending, rhyme and form. Pure. Test: node src/metrica.test.ts
// Spanish, Portuguese and French have a full measure. The other languages have an estimate of the syllables, without rhyme.
// Spanish counts one more syllable after a stressed ending and one less after a word like «pájaro». Portuguese and French stop at the last stress.
import { formulaDe, silabas as aproximadas } from "./metricas.ts";
import { htmlFinal, textoDe } from "./texto.ts";

export type Final = "aguda" | "llana" | "esdrujula";
export interface VersoMedido {
  silabas: number; // of the verse, with its rules
  gramaticales: number; // of each word alone
  sinalefas: number[]; // the position of the space of each synalepha
  rotas: number[]; // the position of each one that the user broke
  final: Final;
  rima?: string; // the sounds after the last stress; the vowels go after «|»
}
// The user breaks a synalepha with a mark on the space (`data-hiato`). In a plain verse, this sign is in place of that space.
export const HIATO = "\u241f";
const MEDIDOS = ["es", "pt", "fr"] as const;
export type IdiomaVerso = (typeof MEDIDOS)[number];
export const idiomaVerso = (lang: string): IdiomaVerso | null => MEDIDOS.find((x) => x === lang.toLowerCase().split(/[-_]/)[0]) ?? null;

// The languages with a number of syllables in the margin: the three above, English and German.
export const conMedida = (lang: string) => !!formulaDe(lang);

// ---------- Words ----------
// A nucleus is one syllable. `en`: the position of its main vowel in the text of the word.
interface Nucleo { en: number }
interface Palabra {
  texto: string; en: number; nucleos: Nucleo[]; tonica: number; // the index of the stressed nucleus
  abre: number; cierra: number; // how open the first and the last sound are: 3 = a, 2 = e, o; 1 = i, u; 0 = a consonant
  cae: boolean; // it ends in a diphthong that closes: «voy», «ley», «dei». It does not join the next vowel.
  mudo?: "e" | "es"; // French: it ends in a silent e, and only the first type goes away before a vowel
}
const PALABRA = /\p{L}+(?:['’]\p{L}+)*/gu;
const sinTilde = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").normalize("NFC");
const abertura = (v: string) => { const x = sinTilde(v); return x === "a" ? 3 : x === "e" || x === "o" ? 2 : 1; };

// `une(a, b)`: two vowels next to each other are in the same syllable. A nucleus takes the most open vowel, or the one with an accent.
function agrupar(vs: { v: string; en: number }[], une: (a: string, b: string, i: number) => boolean): Nucleo[] {
  const out: Nucleo[] = [];
  let grupo: { v: string; en: number }[] = [];
  const cerrar = () => {
    if (!grupo.length) return;
    const fuerte = grupo.find((x) => /[áéíóúâêôãõ]/.test(x.v)) ?? grupo.reduce((a, b) => (abertura(b.v) > abertura(a.v) || (abertura(b.v) === 1 && abertura(a.v) === 1) ? b : a));
    out.push({ en: fuerte.en });
    grupo = [];
  };
  vs.forEach((x, i) => { if (i && !une(vs[i - 1].v, x.v, i)) cerrar(); grupo.push(x); });
  cerrar();
  return out;
}

// Two vowels that speech keeps apart, although the spelling joins them: «hu-ir», «constru-ido», «su-a-ve». For a word with two uses
// («ruido», «viaje»), the poet writes the diaeresis, as in the old editions: «rüido».
const APARTE = /(?<=(?:^|[^aeiouc])h|(?:^|[^aeiouqgch]))u(?=ir(?:[mtsl]e)?$|id[oa]s?$)(?<!^(?:r|fl|dr)u)|(?<=^s)u(?=av)/;
const CERRADA = /[iuüy]/, TILDE = /[áéíóúâêôãõà]/;
function palabraIberica(texto: string, en: number, pt: boolean): Palabra {
  const w = texto.toLowerCase();
  // The u of «que» and «guerra» has no sound. An h has none either, and a y is a vowel only at the end.
  const vs: { v: string; en: number }[] = [];
  for (let i = 0; i < w.length; i++) {
    const c = w[i], sig = w[i + 1] ?? "";
    if (c === "u" && /[qg]/.test(w[i - 1] ?? "") && /[eiéíê]/.test(sig)) continue;
    if (/[aeiouáéíóúâêôãõàüï]/.test(c) || (c === "y" && !pt && !/[aeiouáéíóú]/.test(sig))) vs.push({ v: c, en: i });
  }
  const aparte = pt ? -1 : w.search(APARTE);
  const juntas = (i: number) => /^h?$/.test(w.slice(vs[i - 1].en + 1, vs[i].en));
  const acentuada = vs.findIndex((x) => TILDE.test(x.v) && x.v !== "à" && x.v !== "ã" && x.v !== "õ"), graves = pt && acentuada >= 0;
  const une = (a: string, b: string, i: number): boolean => {
    if (!juntas(i) || /[íúï]/.test(a + b) || (/ü/.test(a + b) && !/[gq]/.test(w[vs[i - 1].en - 1] ?? ""))) return !!juntas(i) && !/[ï]/.test(a + b) && /^[íú][iu]$|^[iu][íú]$/.test(a + b) && !pt;
    if (!pt) return (CERRADA.test(a) || CERRADA.test(b)) && vs[i - 1].en !== aparte;
    const resto = w.slice(vs[i].en + 1);
    if (/[ãõ]/.test(a)) return /[eoi]/.test(b);
    if (/[iu]/.test(b) && !(a === b)) return !/^(?:nh|[nm](?:[^aeiouáéíóúâêôãõ]|$)|[lrz]$)/.test(resto); // «ra-i-nha», «a-in-da», «ra-iz»
    if (/[qg]/.test(w[vs[i - 1].en - 1] ?? "") && a === "u") return true; // «quatro», «água»
    return CERRADA.test(a) && graves && acentuada < i - 1 && /^s?$/.test(resto); // «história»: the end of a word with its stress before
  };
  let nucleos = agrupar(vs, une);
  if (!pt && /^cr[uü]el/.test(w) && nucleos.length && nucleos[0].en === 3) nucleos = [{ en: 2 }, ...nucleos]; // always two syllables in a verse
  const n = nucleos.length, conTilde = nucleos.findIndex((x) => TILDE.test(w[x.en]) && !/[àãõ]/.test(w[x.en]));
  const agudaPt = /(?:[iu]s?|[lrzx]|[iu]ns?|[iu]m|[ãõ]|ãos?|ães|ões|ãe)$/.test(w);
  const tonica = conTilde >= 0 ? conTilde : Math.max(0, (pt ? agudaPt : !/[aeiouáéíóúns]$/.test(w)) ? n - 1 : n - 2);
  const primera = vs[0], ultima = vs[vs.length - 1], grupoFinal = vs.slice(-2);
  const empieza = primera && /^h?$/.test(w.slice(0, primera.en)) && !(!pt && /^h?(?:u[eéa]|i[eéa])/.test(w)); // «hierba» and «huerto» start with a consonant sound
  const acaba = ultima && ultima.en === w.length - 1;
  const cae = !!acaba && vs.length > 1 && juntas(vs.length - 1) && une(grupoFinal[0].v, grupoFinal[1].v, vs.length - 1) && (/[iuy]/.test(grupoFinal[1].v) || /[ãõ]/.test(grupoFinal[0].v)) && !(w.length > 2 && /[iu]/.test(grupoFinal[0].v));
  return { texto: w, en, nucleos, tonica, abre: empieza ? abertura(primera.v) : 0, cierra: acaba ? (pt && w === "e" ? 1 : abertura(ultima.v)) : 0, cae };
}

// French comes from the spelling: groups of letters that are one sound, and the vowels that do not join («di-amant», «nu-age», «passi-on»).
const H_ASPIRADA = /^h(?:a(?:ch|i(?:n|r|ss|ll)|ï|l[eltè]|m[ep]|n[cdgt]|r[acdenp]|s[ae]|t|u|v)|e(?:ur|rs)|é(?:r[io](?:s(?!m)|ss)|ron)|ê|i(?:bou|de|ss)|o(?:ch|l|n[tg]|rs|u)|u(?:it|ée|r|tt|pp))/;
const GRUPO = /[bcdfgpt]h?[lr]$|vr$/;
const UNIDADES = /eau|[œo]eu|ieu|œu|aî|a[iu]|e[iu]|eû|o[iuùûî]|ouï|u[iî]|[aàâeéèêëiîïoôuùûüyœæ]/g;
function palabraFrancesa(original: string, en: number): Palabra {
  const texto = original.toLowerCase().replace(/['’]/g, "");
  let w = texto.replace(/qu/g, "k").replace(/gu(?=[eiéèêy])/g, "g").replace(/ge(?=[aoâôu])/g, "j").replace(/(?<=[aeou])ill/g, "ll").replace(/(?<=[aeou])il$/, "l");
  w = w.replace(/(?<=[aeouâ])y(?=[aeiouéèê])/g, "j"); // «voyage»: the y is a consonant
  const verbo = /[^m]ent$|(?:ai|oi)ent$/.test(w) && !/^(?:.{0,3}(?:v|d|c|l)ent|.*(?:g|cid|ser|ses|pés|bs|soul?v|cont|cc?|ti|cli|ori|ta?l|pru?d|rd|par|pr)ent)$/.test(w); // «prennent» and not «vent» or «argent»
  const m = w.match(verbo ? /ent$/ : /es?$/), queda = m ? w.slice(0, -m[0].length) : w, otras = /[aàâeéèêëiîïoôuùûüyœæ]/.test(queda);
  let mudo: Palabra["mudo"];
  if (m && otras) { if (!/[aàâeéèêëiîïoôuùûüy]$/.test(queda)) mudo = m[0] === "e" ? "e" : "es"; else mudo = undefined; w = queda; }
  w = w.replace(/(?<=[iuéaoy])e(?=ment)/, "");
  const nucleos: Nucleo[] = [];
  let fin = -9, previa = "";
  for (const u of w.matchAll(UNIDADES)) {
    const i = u.index!, antes = w.slice(0, i), tras = w.slice(i + u[0].length), pegada = fin === i;
    const abre = pegada && ((): boolean => { // is it in the same syllable as the vowel before?
      const onset = w.slice(0, i - previa.length);
      if (previa !== "i" && previa !== "y") return false;
      if (!onset && previa === "y") return true; // «yeux»
      if (GRUPO.test(onset)) return false;
      if (u[0] === "eu") return false;
      if (/^(?:en|enn)/.test(u[0] + tras)) return /^(?:|.*[^aeiouéè])(?:b|r|m|t|s|v|ch)$/.test(onset) && onset.length < 5;
      if (/^on/.test(u[0] + tras)) return false;
      return /^[eéèê]/.test(u[0]) || (/^[ao]/.test(u[0]) && /^(?:d|f)$/.test(onset) && /^[bc][lr]/.test(tras));
    })();
    if (!abre) nucleos.push({ en: i });
    if (u[0] === "ieu" && (GRUPO.test(antes) || (/^(?:x$|s)/.test(tras) && !/^(?:.?|v|c|m|ad|dél|mil|ess|ép)$/.test(antes)))) nucleos.push({ en: i + 1 }); // «préci-eux», but «cieux»
    fin = i + u[0].length;
    previa = u[0];
  }
  const vocal = /^[aàâeéèêëiîïoôuùûüœæ]/.test(w) || /^y$/.test(w) || (w[0] === "h" && !H_ASPIRADA.test(texto));
  return { texto, en, nucleos, tonica: nucleos.length - 1, abre: vocal ? 1 : 0, cierra: 0, cae: false, mudo };
}

// ---------- Rhyme ----------
function sonidos(p: Palabra, lang: IdiomaVerso): string {
  if (lang === "fr") {
    let s = p.texto.replace(/qu/g, "k").replace(/gu(?=[eiéè])/g, "g").replace(/ph/g, "f").replace(/y(?=[^aeiou]|$)/g, "i");
    if (/(?:ai|oi)ent$/.test(s)) s = s.replace(/ent$/, "");
    else if (p.mudo === "es") s = s.replace(/(?:es|ent)$/, "");
    const muda = !!p.mudo || /[éiuyoa]es?$/.test(s);
    s = s.replace(/s$/, "").replace(/(.)e$/, "$1");
    if (!muda) s = s.replace(/(?:er|ez)$/, "é").replace(/et$/, "ê").replace(/[dtpsxzg]+$/, "");
    s = s.replace(/eaux?|aux?$|au|ô/g, "O").replace(/o$/, "O").replace(/ou|où|oû/g, "U").replace(/oi|oî/g, "WA").replace(/œu|eu|eû/g, "Q").replace(/ei(?=[nm])|ai(?=[nm](?:[^aeiou]|$))/g, "i")
      .replace(/ai|aî|ei|è|ê|e(?=(.)\1|[^aeiouéOUAQ]{2}|[lrcf]$)/g, "E").replace(/[ae]n(?=[^aeiouén]|$)|[ae]m(?=[bp]|$)/g, "Ã").replace(/[iu]n(?=[^aeiouén]|$)|im(?=[bp]|$)/g, "Ĩ").replace(/on(?=[^aeiouén]|$)|om(?=[bp]|$)/g, "Õ")
      .replace(/c(?=[eiéE])|ç|ss/g, "s").replace(/(.)\1/g, "$1").replace(/[ûù]/g, "u").replace(/[îï]/g, "i").replace(/[âà]/g, "a").replace(/A[nm](?=$)/, "Ã");
    const genero = muda ? "'" : ""; // «nuée» and «archer» do not rhyme in a classic poem: one is feminine
    const k = s.search(/(?:WA|[aeiouéOUEQÃĨÕ])[^aeiouéOUEQÃĨÕ]*$/);
    return (k < 0 ? s : s.slice(k > 0 && s[k] === "A" && s[k - 1] === "W" ? k - 1 : k)) + genero;
  }
  const desde = p.nucleos[p.tonica]?.en ?? 0;
  let s = p.texto.slice(desde);
  if (lang === "es") s = sinTilde(s.replace(/ñ/g, "N")).replace(/gu(?=[ei])/g, "G").replace(/qu/g, "k").replace(/g(?=[ei])/g, "j").replace(/ch/g, "C").replace(/h/g, "").replace(/v/g, "b").replace(/ll/g, "y").replace(/c(?=[ei])|z/g, "s").replace(/y$/, "i").replace(/c/g, "k"); // «casa» and «caza» rhyme for most of the speakers
  else s = s.replace(/[áâà]/g, "a").replace(/[éê]/g, "e").replace(/[óô]/g, "o").replace(/í/g, "i").replace(/ú/g, "u").replace(/gu(?=[ei])/g, "G").replace(/qu/g, "k").replace(/g(?=[ei])/g, "j").replace(/ç|ss|c(?=[ei])/g, "s").replace(/z$/, "s").replace(/ch/g, "x").replace(/m$/, "n");
  const vocal = (k: number) => { const x = sinTilde(p.texto[p.nucleos[k].en]); return x === "y" ? "i" : x; }, ult = p.nucleos.length - 1;
  const debil = (x: string) => (x === "i" ? "e" : x === "u" ? "o" : x); // «Venus» rhymes with «pecho» if only the vowels do
  return `${s}|${vocal(p.tonica)}${ult > p.tonica ? debil(vocal(ult)) : ""}`;
}

// ---------- A verse ----------
// The margin asks for the whole poem at each key, and only one verse is new.
const hechos = new Map<string, VersoMedido>();
export function medir(verso: string, lang: string): VersoMedido {
  const clave = `${lang}|${verso}`;
  let r = hechos.get(clave);
  if (!r) { if (hechos.size > 20000) hechos.clear(); hechos.set(clave, (r = medirVerso(verso, lang))); }
  return r;
}
function medirVerso(verso: string, lang: string): VersoMedido {
  const idioma = idiomaVerso(lang), limpio = verso.normalize("NFC");
  if (!idioma) {
    const ws = limpio.match(PALABRA) ?? [], corto = lang.toLowerCase().split(/[-_]/)[0], n = ws.reduce((s, w) => s + aproximadas(w, corto), 0);
    return { silabas: n, gramaticales: n, sinalefas: [], rotas: [], final: "llana" };
  }
  const ps = [...limpio.matchAll(PALABRA)].map((m) => (idioma === "fr" ? palabraFrancesa(m[0], m.index!) : palabraIberica(m[0], m.index!, idioma === "pt"))).filter((p) => p.nucleos.length || p.mudo);
  const gramaticales = ps.reduce((n, p) => n + p.nucleos.length + (idioma === "fr" && p.mudo ? 1 : 0), 0), ult = ps[ps.length - 1];
  if (!ult) return { silabas: 0, gramaticales, sinalefas: [], rotas: [], final: "llana" };
  const sinalefas: number[] = [], rotas: number[] = [];
  let n = 0;
  if (idioma === "fr") {
    ps.forEach((p, i) => { n += p.nucleos.length; const sig = ps[i + 1]; if (p.mudo && sig && !(p.mudo === "e" && sig.abre)) n++; });
    return { silabas: n, gramaticales, sinalefas, rotas, final: ult.mudo || /[éiu]es?$/.test(ult.texto) ? "llana" : "aguda", rima: sonidos(ult, idioma) };
  }
  let pegada = false; // the word before is joined to the one before it
  ps.forEach((p, i) => {
    n += p.nucleos.length;
    const a = ps[i - 1];
    if (!a) return;
    const antes = pegada;
    pegada = false;
    if (!a.cierra || !p.abre || a.cae) return;
    // «rosa y azucena»: a closed sound between two open ones joins only one of them.
    if (antes && a.texto === "y") return; // «tú y ello»: it is a consonant for the next vowel
    if (antes && a.nucleos.length === 1 && a.texto.replace("h", "").length === 1 && a.cierra < p.abre && ps[i - 2].cierra > a.cierra) return;
    // Two stresses in contact stay apart: «está hecho». The Portuguese verb «é» at the start of a verse also does.
    if (i === 1 && a.texto === "é") return;
    if (a.nucleos.length > 1 && a.tonica === a.nucleos.length - 1 && !p.tonica && p.nucleos.length > 1) return;
    const hueco = limpio.slice(a.en + a.texto.length, p.en), roto = hueco.indexOf(HIATO);
    if (roto >= 0) { rotas.push(a.en + a.texto.length + roto); return; }
    const donde = hueco.search(/\s(?!.*\s)/);
    if (donde < 0) return;
    sinalefas.push(a.en + a.texto.length + donde);
    pegada = true;
    n--;
  });
  const tras = ult.nucleos.length - 1 - ult.tonica;
  return { silabas: idioma === "es" ? n - tras + 1 : n - tras, gramaticales, sinalefas, rotas, final: tras === 0 ? "aguda" : tras === 1 ? "llana" : "esdrujula", rima: sonidos(ult, idioma) };
}

// ---------- A poem ----------
// The stanzas of a text. A paragraph with more than one verse is a stanza. Paragraphs of one verse are together until an empty one, which is
// how a poem comes from another program. `null`: something that is not a paragraph is there.
export function enEstrofas<T>(parrafos: (T[] | null)[], vacio: (v: T) => boolean): T[][] {
  const out: T[][] = [];
  let suelta: T[] | null = null; // the stanza of the paragraphs of one verse
  for (const p of parrafos) {
    const vs = (p ?? []).filter((v) => !vacio(v));
    if (!vs.length) suelta = null;
    else if (vs.length > 1) { out.push(vs); suelta = null; }
    else if (suelta) suelta.push(vs[0]);
    else out.push((suelta = [vs[0]]));
  }
  return out;
}
// The verses of the HTML of a chapter, with "" between two stanzas.
export function versosDe(html = ""): string[] {
  const h = htmlFinal(html, true).replace(/<span data-hiato="[^"]*">\s<\/span>/g, HIATO), parrafos: (string[] | null)[] = [];
  for (const m of h.matchAll(/<(p|h[1-6]|hr|pre|table|img)\b[^>]*>(?:([\s\S]*?)<\/\1>)?/gi)) parrafos.push(m[1].toLowerCase() === "p" ? textoDe(m[2]).split("\n") : null);
  return enEstrofas(parrafos, (v) => !v.trim()).flatMap((e, i) => (i ? ["", ...e] : e));
}
export interface Resumen extends Esquema { versos: number; medida?: number } // medida: the number of syllables of most of the verses
export function resumenDe(versos: string[], lang: string): Resumen {
  const ns = versos.filter((v) => v.trim()).map((v) => medir(v, lang).silabas), veces = new Map<number, number>();
  ns.forEach((n) => veces.set(n, (veces.get(n) ?? 0) + 1));
  const [medida, n] = [...veces].sort((a, b) => b[1] - a[1])[0] ?? [];
  return { ...esquema(versos, lang), versos: ns.length, ...(n && n >= ns.length * 0.6 && ns.length > 1 ? { medida } : {}) };
}

export type TipoRima = "consonante" | "asonante" | "libre";
export const FORMAS = ["soneto", "decima", "octava", "lira", "sextilla", "quintilla", "redondilla", "cuarteta", "cuarteto", "serventesio", "cuaderna", "seguidilla", "copla", "encadenados", "terceto", "solea", "pareado", "romance", "romancillo", "heroico", "silva", "haiku"] as const;
export type Forma = (typeof FORMAS)[number];
export interface Esquema { rima: string; tipo: TipoRima; forma?: Forma } // rima: one sign for each verse and a space between two stanzas; «-» does not rhyme

const CERCA = 8; // two verses with more verses between them do not rhyme for the ear
// The letters of a list of rhymes. A rhyme that is there one time gets «-».
function letras(claves: (string | undefined)[]): string[] {
  const de = claves.map((_, i) => i);
  claves.forEach((k, i) => { if (k) for (let j = i - 1; j >= Math.max(0, i - CERCA); j--) if (claves[j] === k) { de[i] = de[j]; break; } });
  const usos = new Map<number, number>(), nombres = new Map<number, string>();
  de.forEach((x) => usos.set(x, (usos.get(x) ?? 0) + 1));
  return de.map((x) => { if (usos.get(x)! < 2) return "-"; if (!nombres.has(x)) nombres.set(x, nombres.size < 26 ? String.fromCharCode(97 + nombres.size) : "?"); return nombres.get(x)!; });
}

// `versos`: the verses of a stanza, or of a poem with "" between two stanzas.
// The margin and the head of the chapter ask for the same poem one after the other.
let ultimo: { clave: string; esquema: Esquema } | undefined;
export function esquema(versos: string[], lang: string): Esquema {
  const clave = `${lang}|${versos.join("\n")}`;
  if (ultimo?.clave !== clave) ultimo = { clave, esquema: calcular(versos, lang) };
  return ultimo.esquema;
}
function calcular(versos: string[], lang: string): Esquema {
  const idioma = idiomaVerso(lang), estrofas: VersoMedido[][] = [[]];
  for (const v of versos) { if (v.trim()) estrofas[estrofas.length - 1].push(medir(v, lang)); else if (estrofas[estrofas.length - 1].length) estrofas.push([]); }
  if (!estrofas[estrofas.length - 1].length) estrofas.pop();
  const todos = estrofas.flat(), nada = { rima: "", tipo: "libre" as const };
  if (!todos.length) return nada;
  const partir = (l: string[]) => { let i = 0; return estrofas.map((e) => l.slice(i, (i += e.length)).join("")); };
  const poner = (clave: (v: VersoMedido) => string | undefined) => { // the letters go on through the poem. In a long one, each stanza starts again.
    const l = letras(todos.map(clave));
    return l.includes("?") ? estrofas.map((e) => letras(e.map(clave)).join("")) : partir(l);
  };
  const cubre = (e: string[]) => e.join("").replace(/-/g, "").length / todos.length;
  const consonante = poner((v) => v.rima?.split("|")[0]), asonante = idioma === "fr" ? consonante : poner((v) => v.rima?.split("|")[1]);
  const vocales = estrofas.map((e) => e.map((v) => v.rima?.split("|")[1])), sueltas = vocales.map((e) => letras(e).join("")), una = (l: unknown[]) => l.every((x) => x && x === l[0]);
  // The same vowels at the end of two verses happen by chance. It is a rhyme if it has a pattern: all the even verses, or the same one in each stanza.
  const pares = vocales.every((e) => e.length > 3 && una(e.filter((_, i) => i % 2))), iguales = sueltas.length > 1 && sueltas.every((e) => e === sueltas[0]) && /a/.test(sueltas[0]);
  const regular = pares || iguales || (sueltas.length === 1 && /^(?:abba|abab|aabb|aa|a-a|aba)$/.test(sueltas[0]));
  const tipo: TipoRima = !idioma ? "libre" : cubre(consonante) >= 0.6 ? "consonante" : regular ? "asonante" : "libre";
  let elegida = tipo === "consonante" ? consonante
    : pares ? asonante.map((e, k) => (una(vocales[k].filter((_, i) => !(i % 2))) ? e : e.replace(/./g, (l, i: number) => (i % 2 ? l : "-")))) : asonante; // in a romance, the odd verses do not rhyme
  if (tipo !== "libre" && !elegida.join("").includes("?")) elegida = seguidas(elegida);
  const mas = idioma === "es" ? 0 : 1, medidas = estrofas.map((e) => e.map((v) => v.silabas + mas)); // Spanish counts the syllable after the stress
  const forma = idioma ? formaDe(tipo === "libre" ? estrofas.map((e) => "-".repeat(e.length)) : elegida, medidas, tipo, idioma) : undefined;
  let i = 0;
  const rima = tipo === "libre" ? "" : elegida.map((e) => [...e].map((l) => (todos[i++].silabas > 8 ? l.toUpperCase() : l)).join("")).join(" "); // the long verses have a capital
  return { rima, tipo, ...(forma ? { forma } : {}) };
}

// The letters in the order of the poem: the odd verses of a romance can leave a gap.
const seguidas = (estrofas: string[]) => { const m = new Map<string, string>(); return estrofas.map((e) => e.replace(/[a-z]/g, (l) => m.get(l) ?? (m.set(l, String.fromCharCode(97 + m.size)), m.get(l)!))); };
// The letters of one stanza from its start: «cddc» is «abba».
const desdeA = (e: string) => { const m = new Map<string, string>(); return [...e].map((l) => (l === "-" ? l : (m.has(l) || m.set(l, String.fromCharCode(97 + m.size)), m.get(l)!))).join(""); };
function formaDe(estrofas: string[], medidas: number[][], tipo: TipoRima, idioma: IdiomaVerso): Forma | undefined {
  const todo = estrofas.join(""), ns = medidas.flat(), casi = (f: (n: number, i: number) => boolean, l = ns) => l.filter(f).length >= l.length * 0.8; // one difficult verse does not hide the form
  const de = (...x: number[]) => casi((n) => x.includes(n)), patron = (p: number[]) => medidas.every((e) => e.length === p.length) && casi((n, i) => n === p[i % p.length]);
  if (todo.length === 14 && tipo !== "libre" && casi((n) => n > 8) && /^(?:abba|abab)(?:abba|abab|cddc|cdcd)/.test(todo)) return "soneto";
  if (tipo === "libre") return todo.length % 3 === 0 && patron([5, 7, 5]) ? "haiku" : undefined;
  const una = estrofas.map(desdeA), todas = (re: RegExp) => una.every((e) => re.test(e)), larga = casi((n) => n > 8);
  if (estrofas.length > 1 && /^(?:aba){2,}|^aba bcb/.test(estrofas.join(" ")) && estrofas.slice(0, -1).every((e, i) => e.length >= 3 && e[1] === estrofas[i + 1][0])) return "encadenados";
  if (tipo === "asonante") {
    if (todas(/^-a-a$|^abab$/) && patron([7, 5, 7, 5])) return "seguidilla";
    if (/^(?:-(.))(?:-\1)*-?$/.test(todo)) return todo.length <= 4 && de(8) ? "copla" : de(8) ? "romance" : de(5, 6, 7) ? "romancillo" : de(11) ? "heroico" : undefined;
    if (todas(/^-a-a$/) && de(8)) return "copla";
    if (todas(/^a-a$/) && de(8)) return "solea";
  }
  if (todas(/^abbaaccddc$/) && de(8)) return "decima";
  if (todas(/^abababcc$/) && de(11)) return "octava";
  if (todas(/^ababb$/) && patron([7, 11, 7, 7, 11])) return "lira";
  if (todas(/^(?:[a-]bbccb|-aabba|aabccb|ababab)$/) && de(8)) return "sextilla";
  if (todas(/^(?:ababa|abbab|abaab|aabab|aabba)$/) && de(8)) return "quintilla";
  if (todas(/^abba$/)) return larga ? "cuarteto" : "redondilla";
  if (todas(/^abab$/)) return larga ? "serventesio" : "cuarteta";
  if (idioma === "es" && todas(/^aaaa$/) && de(14)) return "cuaderna";
  if (todas(/^(?:aba|a-a|aaa)$/) && larga) return "terceto";
  if (todas(/^(?:aabbccdd|aabb|aa)$/)) return "pareado";
  return todo.length > 7 && estrofas.length < 3 && de(7, 11) && ns.includes(7) && ns.includes(11) ? "silva" : undefined;
}
