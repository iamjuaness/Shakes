// The rules that all the languages share: signs, spaces, double words and near repetitions (LEN-02).
// A language without its own file has only these ones. The style of the language (`tipografia.ts`) says which signs are correct.
import { corregir } from "../tipografia.ts";
import { reglero, type Contexto, type Hallazgo, type Parrafo, type ReglaLengua } from "./motor.ts";
import { repeticiones } from "./repeticiones.ts";

type Encontrado = Omit<Hallazgo, "regla">;
const r = reglero("es", "en", "pt", "fr", "de");

// What the typography of the language would change, by the sign that is in the text.
const signos = (de: RegExp) => (p: Parrafo, ctx: Contexto): Encontrado[] =>
  corregir(p.texto, ctx.estilo).filter((x) => de.test(p.texto.slice(x.ini, x.fin))).map((x) => ({ from: x.ini, to: x.fin, sug: [x.por], segura: true }));
// The pairs that are also correct in each language. They are a mistake only if the writer chose another pair for the work.
const VALEN: Record<string, RegExp> = { es: /[«»“”]/, pt: /[«»“”]/, fr: /[«»“”]/, de: /[„“»«]/, en: /[“”]/ };
// A pair of quotes is one finding, with the text that it covers.
function comillas(p: Parrafo, ctx: Contexto): Encontrado[] {
  const e = corregir(p.texto, ctx.estilo).filter((x) => { const s = p.texto.slice(x.ini, x.fin).trim(); return /["“”„«»]/.test(s) && s !== x.por.trim() && (ctx.estilo.fijas || !VALEN[ctx.idioma ?? ""]?.test(s)); }), out: Encontrado[] = [];
  for (let i = 0; i < e.length; i++) {
    const a = e[i], b = e[i + 1], abre = !/[»”]$/.test(a.por.trim()) || a.por.trim() === ctx.estilo.comillas[0];
    if (b && abre) { out.push({ from: a.ini, to: b.fin, sug: [a.por + p.texto.slice(a.fin, b.ini) + b.por], segura: true }); i++; }
    else out.push({ from: a.ini, to: a.fin, sug: [a.por], segura: true });
  }
  return out;
}

// Words that a correct sentence can have two times: «muy muy», «vous vous», «die Frau, die die Tür…».
const DOBLES: Record<string, RegExp> = {
  es: /^(?:muy|casi|luego|ya|bien|poco|poquito|sí|todo|bla|ja|je|ay|no)$/, en: /^(?:had|that|very|really|etc|bye|ha|now|there|no|so|blah)$/,
  pt: /^(?:muito|já|quase|bem|sim|não|logo|ha|se|nos|blá)$/, fr: /^(?:nous|vous|très|oui|non|bla|ha|tout|bien|couvent)$/, de: /^(?:sie|ihr|viele|sehr|ja|nein|ganz|bla|ha|viel|so)$/,
};
const ARTICULO = /^(?:der|die|das|den|dem|deren|was)$/;
function doble(p: Parrafo, { idioma }: Contexto): Encontrado[] {
  return p.palabras.flatMap((a, i) => {
    const b = p.palabras[i + 1];
    if (!a.pega || b?.min !== a.min || /^\d/.test(a.min) || (a.min.length < 2 && !(idioma === "pt" && /^[oa]$/.test(a.min))) || DOBLES[idioma ?? ""]?.test(a.min)) return [];
    if (idioma === "de" && ARTICULO.test(a.min) && /,\s*(?:\p{L}+\s+)?$/u.test(p.texto.slice(0, a.from))) return [];
    if (/^\p{Lu}/u.test(b.t) && (!/^\p{Ll}/u.test(a.t) || idioma !== "de")) return []; // «Duran Duran», «de De la Rosa»
    return [{ from: a.from, to: b.to, sug: [a.t] }];
  });
}

const VACIAS = new Set("about after again because before between could every other should their there these thing think through under where which while would porque quando também muito mesma mesmo ainda depois antes sobre outra outro todas todos nunca sempre comme cette leurs toujours encore jamais avant après depuis pendant parce quand autre autres même mêmes entre nicht einen einer einem eines keine keiner wieder schon immer diese dieser dieses jetzt waren wurde werden haben hatte hatten sollte konnte wollte ihrer ihren seine seinen seiner nichts etwas wenn dann".split(" "));
// Near repetitions for the languages that have no list of synonyms: a long word that comes back in a few words.
export function repetidas(texto: string, largo = 6, ventana = 20): { from: number; to: number; palabra: string; distancia: number }[] {
  const out: ReturnType<typeof repetidas> = [], visto = new Map<string, number>();
  let i = 0;
  for (const m of texto.matchAll(/\p{L}+/gu)) {
    const p = m[0].toLowerCase();
    i++;
    if (p.length < largo || VACIAS.has(p) || m[0][0] !== p[0]) continue;
    const antes = visto.get(p);
    if (antes !== undefined && i - antes <= ventana) out.push({ from: m.index!, to: m.index! + m[0].length, palabra: p, distancia: i - antes });
    visto.set(p, i);
  }
  return out;
}

export const COMUNES: ReglaLengua[] = [
  r("comillas", "tipografia", "media", comillas, "Las comillas no son las de este idioma.", "These are not the quotes of this language.", 'Dijo "basta" y colgó.', "Dijo «basta» y colgó.", { viejas: ["en-comillas"] }),
  r("suspensivos", "tipografia", "baja", signos(/^\.\.\.$/), "Los puntos suspensivos son un solo signo (…).", "The ellipsis is one character (…).", "No sé...", "No sé…"),
  r("raya-inicio", "tipografia", "media", (p, c) => signos(/^[-–—]+\s?$/)(p, c).filter((h) => !p.texto.slice(0, h.from).trim() && !(c.idioma === "pt" && p.texto[h.from] === c.estilo.dialogo)), "El diálogo se abre con la raya del idioma, pegada a la primera palabra.", "Dialogue starts with the dash of the language, next to the first word.", "- Hola.", "—Hola."),
  r("raya", "tipografia", "media", (p, c) => signos(/^[-–—]+\s?$/)(p, c).filter((h) => p.texto.slice(0, h.from).trim()).map((h) => ({ ...h, segura: false })), "Aquí va una raya, no un guion.", "This takes a dash, not a hyphen.", "Se paró - y corrió.", "Se paró — y corrió.", { viejas: ["en-raya"] }),
  r("ED-TIPOGRAFIA", "tipografia", "media", (p, { idioma }) => {
    const out: Encontrado[] = [], add = (re: RegExp, sug: (s: string) => string[], segura = false) => { for (const m of p.texto.matchAll(re)) out.push({ from: m.index!, to: m.index! + m[0].length, sug: sug(m[0]), segura }); };
    add(/(?<=\S)[ \t]{2,}(?=\S)/g, () => [" "], true);
    add(idioma === "fr" ? /(?<=[\p{L}\d])[ \t]+[,.](?![.\p{L}\d])/gu : /(?<=[\p{L}\d])[ \t]+[,;:.!?](?![.\p{L}\d])/gu, (s) => [s.trim()], true);
    add(/,{2,}|;{2,}|(?<!\.)\.\.(?!\.)|¿¿|\?\?\?+|!!!+/g, (s) => (s.startsWith(".") ? ["…", "."] : [s[0]]));
    return out;
  }, "Espacio de más, espacio antes de un signo o signo repetido.", "Extra space, space before a sign, or repeated sign.", "Llegó tarde , como siempre..", "Llegó tarde, como siempre.", { viejas: ["lint-tipografia", "espacios", "puntuacion-repetida", "espacio-signo", "en-espacio-signo"] }),
  r("falta-espacio", "tipografia", "media", /(?<=\p{L})([,;])(?=\p{L})/gu, "Falta un espacio después del signo.", "Missing space after the sign.", "Pan,queso y vino.", "Pan, queso y vino.", { fix: (m) => `${m[1]} `, segura: true, viejas: ["en-falta-espacio"] }),
  r("espacio-fino", "tipografia", "baja", (p, c) => (c.idioma === "fr" ? signos(/^«?[ \u00a0\u202f]?»?$/)(p, c).filter((h) => h.sug![0].trim() === p.texto.slice(h.from, h.to).trim() || h.from === h.to) : []), "En francés va un espacio fino antes de este signo.", "French takes a thin space before this sign.", "Tu viens?", "Tu viens ?"),
  r("palabra-doble", "doble", "alta", doble, "La palabra está dos veces.", "The word is there two times.", "Salió de de la casa.", "Salió de la casa."),
  r("repeticion", "repeticion", "baja", (p, { lang }) => (/^es(-|$)/i.test(lang) ? repeticiones(p.texto, p.previo) : repetidas(p.texto)).map((x) => ({ from: x.from, to: x.to, detalle: { es: `«${x.palabra}» ya salió hace ${x.distancia} palabras.`, en: `“${x.palabra}” appeared ${x.distancia} words before.` } })),
    "La misma palabra se repite cerca.", "The same word comes back near.", "Miró la puerta y tocó la puerta.", "Miró la puerta y la tocó."),
];
