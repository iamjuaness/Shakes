// The typography of the language of the book (EDI-11): quotes, dashes, ellipsis, apostrophe and the French spaces.
// It works while you write (`alTeclear`, with `Tipografia` in editorExtra.ts) and on the text that is there (`corregir`, EDI-14).
// Test: node src/tipografia.test.ts
import type { Edicion } from "./bloques.ts";

// `comillas` and `internas`: the two signs of a pair. `dialogo`: the sign that starts what a character says, "" if the language uses quotes.
// `fijas`: the writer chose the quotes in the style sheet, so the other correct pairs of the language are a mistake too.
export interface Estilo { comillas: string; internas: string; dialogo: string; raya: string; frances: boolean; fijas?: boolean }
export const PARES = ["«»", "“”", "‘’", "„“", "‚‘", "»«", "”“", "„”"] as const;
export const DIALOGOS = ["—", "–", ""] as const;
const FINO = "\u202f", DURO = "\u00a0"; // spaces that do not break the line: thin, and normal

const ROMANCE = { comillas: "«»", internas: "“”", dialogo: "—", raya: "—", frances: false }, INGLES = { ...ROMANCE, comillas: "“”", internas: "‘’", dialogo: "" };
const DE_IDIOMA: Record<string, Estilo> = {
  es: ROMANCE, ca: ROMANCE, gl: ROMANCE, eu: ROMANCE, ast: ROMANCE, it: ROMANCE, pt: { ...ROMANCE, comillas: "“”", internas: "‘’" }, fr: { ...ROMANCE, frances: true },
  en: INGLES, de: { comillas: "„“", internas: "‚‘", dialogo: "", raya: "–", frances: false },
};
// The style of a language, with what the style sheet of the project changes. A language without a style only gets the dash and the ellipsis.
export function estiloDe(idioma: string, ext?: Record<string, any>): Estilo {
  const base = DE_IDIOMA[idioma.toLowerCase().split(/[-_]/)[0]] ?? { ...INGLES, comillas: "", internas: "" }, x = ext?.tipografia ?? {};
  const par = (v: unknown, def: string) => (PARES.includes(v as (typeof PARES)[number]) ? (v as string) : def);
  return { ...base, comillas: par(x.comillas, base.comillas), internas: par(x.internas, base.internas), dialogo: DIALOGOS.includes(x.dialogo) ? x.dialogo : base.dialogo, ...(PARES.includes(x.comillas) ? { fijas: true } : {}) };
}

// Whether a quote that comes after `s` opens. After a dash, it closes the one that is open: «“But—” she said».
const abreTras = (s: string, e: Estilo, n = 0) => {
  const x = s[s.length - 1];
  if (!x || /[\s([{/¿¡\ufffc]/.test(x)) return true;
  return /[-–—]/.test(x) ? !n : /[«“„‘‚]/.test(x) && x !== e.comillas[1] && x !== e.internas[1];
};
const URL_ANTES = /(?:\w:\/\/|www\.)\S*$/i;
// The pairs that are open at the end of a text: 0 none, 1 the outer one, 2 the inner one too.
function abiertas(s: string, { comillas: [a, b], internas: [c, d] }: Estilo): number {
  let n = 0;
  for (const x of s) if (x === a && n === 0) n = 1; else if (x === c && n === 1) n = 2; else if (x === d && n === 2) n = 1; else if (x === b && n) n--;
  return n;
}
const conEspacio = (signo: string, abre: boolean, e: Estilo) => (!e.frances || (signo !== "«" && signo !== "»") ? signo : abre ? signo + DURO : DURO + signo);

// What to do with the character that the user writes. `antes`: the paragraph before the cursor. null: nothing changes.
export function alTeclear(antes: string, c: string, e: Estilo): { borrar: number; texto: string } | null {
  const pon = (texto: string, borrar = 0) => ({ borrar, texto });
  if (e.dialogo && antes === "-" && /[\p{L}¿¡«“"…]/u.test(c)) return pon(e.dialogo + (alTeclear(e.dialogo, c, e)?.texto ?? c), 1);
  if (c === '"' && e.comillas) {
    const n = abiertas(antes, e), abre = abreTras(antes, e, n), par = abre ? (n ? e.internas : e.comillas) : n === 2 ? e.internas : e.comillas;
    return pon(conEspacio(par[abre ? 0 : 1], abre, e));
  }
  if (c === "'" && e.comillas) {
    const simple = [e.comillas, e.internas].find((x) => /^[‘‚]/.test(x)) ?? "‘’"; // in the others, the sign is the apostrophe
    if (abreTras(antes, e)) return pon(simple[0]);
    return pon(simple[1] !== "’" && antes.lastIndexOf(simple[0]) > antes.lastIndexOf(simple[1]) && /[.,;:!?…]$/.test(antes) ? simple[1] : "’");
  }
  if (c === "-" && /(?:^|[^-])-$/.test(antes)) return pon(e.raya, 1);
  if (c === "." && /(?:^|[^.])\.\.$/.test(antes)) return pon("…", 2);
  if (e.frances && ";:!?".includes(c) && antes && !URL_ANTES.test(antes)) {
    if (/[;:!?\s\u00a0\u202f([]$/.test(antes) && !/[^\s] $/.test(antes)) return null;
    if (c === ":" && /(?:\d|https?|mailto|ftp)$/i.test(antes)) return null; // an hour, or an address
    return pon((c === ":" ? DURO : FINO) + c, antes.endsWith(" ") ? 1 : 0);
  }
  return null;
}

// The changes that give a paragraph the typography of the language. Without ambiguity: a sign that can be two things stays as it is.
export function corregir(texto: string, e: Estilo): Edicion[] {
  const out: Edicion[] = [], poner = (ini: number, fin: number, por: string) => { if (texto.slice(ini, fin) !== por) out.push({ ini, fin, por }); };
  const letra = (i: number) => /[\p{L}\p{N}]/u.test(texto[i] ?? ""), dialogo = !!e.dialogo && /^\s*[-–—]+\s*[\p{L}¿¡«“"'‘…]/u.test(texto);
  const enUrl = (i: number) => URL_ANTES.test(texto.slice(0, i));
  let n = 0;
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i], antes = texto[i - 1] ?? "", despues = texto[i + 1] ?? "";
    if (e.comillas && /["“”„«»]/.test(c)) {
      const abre = c === "«" || c === "„" || (c !== "»" && abreTras(texto.slice(0, i), e, n) && !!despues && !/\s/.test(despues));
      if (c === "»" && abreTras(texto.slice(0, i), e) && letra(i + 1)) continue; // a paragraph that goes on with a quote starts with «»»
      const par = abre ? (n++ ? e.internas : e.comillas) : n > 1 ? (n--, e.internas) : ((n = 0), e.comillas), signo = par[abre ? 0 : 1];
      const hueco = e.frances && /[«»]/.test(signo), ini = !abre && hueco && /[ \u00a0\u202f]/.test(antes) ? i - 1 : i, fin = abre && hueco && /[ \u00a0\u202f]/.test(despues) ? i + 2 : i + 1;
      poner(ini, fin, conEspacio(signo, abre, e));
      i = fin - 1;
    } else if (e.comillas && c === "'") {
      const cierra = !abreTras(texto.slice(0, i), e) || /\d/.test(despues), simple = [e.comillas, e.internas].find((x) => /^[‘‚]/.test(x)) ?? "‘’";
      const abierta = simple[1] !== "’" && !letra(i + 1) && out.some((x) => x.por === simple[0]);
      if (letra(i - 1) || cierra || letra(i + 1)) poner(i, i + 1, cierra ? (abierta ? simple[1] : "’") : simple[0]);
    } else if (/[-–—]/.test(c)) {
      let j = i;
      while (/[-–—]/.test(texto[j + 1] ?? "")) j++;
      const sola = texto.slice(i, j + 1), primera = !texto.slice(0, i).trim(), tras = texto[j + 1] ?? "";
      if (primera && dialogo && sola.length < 3) {
        const pega = !e.frances && / /.test(tras) ? j + 2 : j + 1; // «- Hola» is «—Hola», but French keeps the space
        poner(i, pega, e.dialogo);
        j = pega - 1;
      } else if (sola === "--") poner(i, j + 1, e.raya);
      else if (sola === "-" && dialogo && ((/\s/.test(antes) && letra(j + 1)) || (/[\p{L}.,;:!?…»”"]/u.test(antes) && /^(?:[\s.,;:!?…]|$)/.test(tras)))) poner(i, j + 1, e.dialogo);
      else if (sola === "-" && antes === " " && tras === " " && !(/\d/.test(texto[i - 2] ?? "") && /\d/.test(texto[j + 2] ?? ""))) poner(i, j + 1, e.raya);
      i = j;
    } else if (c === ".") {
      let j = i;
      while (texto[j + 1] === ".") j++;
      if (j - i === 2) poner(i, j + 1, "…");
      i = j;
    } else if (e.frances && ";:!?".includes(c) && i && !enUrl(i) && !/[;:!?([]/.test(antes)) {
      if (c === ":" && (/\d/.test(antes) || /(?:https?|mailto|ftp)$/i.test(texto.slice(0, i)))) continue;
      const hay = /[ \u00a0\u202f]/.test(antes);
      if (hay && i === 1) continue;
      if (!hay || antes !== (c === ":" ? DURO : FINO)) poner(hay ? i - 1 : i, i, c === ":" ? DURO : FINO);
    }
  }
  return out;
}
