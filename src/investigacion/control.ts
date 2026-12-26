// The control of the citations (INV-06): four lists of what a writer must look at before the book goes out. Pure.
// Test: node src/investigacion/citas.test.ts
import { bloquesDe } from "../bloques.ts";
import { countWords, formatoDe, scenes, type Formato, type Node } from "../tree.ts";
import { htmlFinal } from "../texto.ts";
import { estiloDe } from "../tipografia.ts";
import { citadasDe, leerFuentes, type Fuente } from "./fuentes.ts";

export interface Hallazgo { cap: Node; lugar: { bloque: number; ini: number; fin: number }; texto: string } // the place, as `irA` (Buscar.tsx) wants it
export interface Control { borradas: Hallazgo[]; sinCitar: Fuente[]; sinFuente: Hallazgo[]; sinPagina: Hallazgo[] }
export const PALABRAS_CITA = 8; // from here, a text between quotes in a paragraph of the author is a literal quote

// One sign for each thing that has no letters: a citation, a footnote, and the limits of a block quote.
const CITA = "\ue000", NOTA = "\ue001", ABRE = "\ue002", CIERRA = "\ue003", SIGNOS = /[\ue000-\ue003]/g;
interface Cita { id: string; pagina: boolean }
function marcar(html: string): { html: string; citas: Cita[] } {
  const citas: Cita[] = [];
  const s = html.replace(SIGNOS, "")
    .replace(/<cite\b[^>]*\bdata-f="([^"]*)"[^>]*>(?:<\/cite>)?/g, (x, id) => { citas.push({ id, pagina: /data-p="[^"]*\S[^"]*"/.test(x) }); return CITA; })
    .replace(/<span\b[^>]*data-pie="[^"]*"[^>]*>(?:<\/span>)?/g, NOTA)
    .replace(/<blockquote\b[^>]*>([\s\S]*?)<\/blockquote>/g, (x) => x.replace(/^(<blockquote\b[^>]*>(?:<\w+[^>]*>)*)/, `$1${ABRE}`).replace(/((?:<\/\w+>)+)$/, `${CIERRA}$1`));
  return { html: s, citas };
}

interface Trozo { bloque: number; ini: number; fin: number; texto: string; antes: string; despues: string } // `antes` and `despues`: where its citation can be
// The literal quotes of a chapter. `dialogo`: the characters speak between quotes, so only a block is a quote. `narra`: a paragraph that starts with a quotation mark is dialogue.
function literales(bloques: string[], dialogo: boolean, narra: boolean): Trozo[] {
  const out: Trozo[] = [];
  let ini = -1;
  bloques.forEach((b, i) => {
    if (b.includes(ABRE)) ini = i;
    const dentro = ini >= 0;
    if (dentro && b.includes(CIERRA)) {
      const partes = bloques.slice(ini, i + 1), sigue = bloques[i + 1] ?? "", previo = bloques[ini - 1] ?? "";
      if (partes.join(" ").replace(SIGNOS, "").trim()) out.push({ bloque: ini, ini: 0, fin: bloques[ini].length, texto: partes.join(" "), antes: /:\s*$/.test(previo.replace(SIGNOS, "")) ? previo : "", despues: partes.join(" ") + (/^\s*[([]?\ue000|^\s*\ue001/.test(sigue) ? sigue : "") });
      ini = -1;
    }
    if (dentro || dialogo || /^\s*[—–]|^\s*-\s*[\p{L}¿¡]/u.test(b) || (narra && /^[\s\ue000-\ue003]*[«“"„]/.test(b))) return;
    const qs = [...b.matchAll(/«[^»]*»|“[^”]*”|„[^“”]*[“”]|"[^"]*"/g)].filter((m) => countWords(m[0].replace(SIGNOS, "")) >= PALABRAS_CITA);
    qs.forEach((m, k) => out.push({ bloque: i, ini: m.index!, fin: m.index! + m[0].length, texto: m[0], antes: k ? "" : b.slice(0, m.index), despues: m[0] + b.slice(m.index! + m[0].length, qs[k + 1]?.index) }));
  });
  return out;
}

const CON_PAGINAS = ["libro", "capitulo", "articulo", "tesis", "prensa"];
// `raiz`: the whole project. A part of it can go out alone, and a source that another part cites is not «not cited».
export function controlCitas(obra: Node, ext: Record<string, any> | undefined, lang: string, raiz: Node = obra): Control {
  const fuentes = leerFuentes(ext), mapa = new Map(fuentes.map((f) => [f.id, f])), usadas = new Set(citadasDe(raiz)), out: Control = { borradas: [], sinCitar: fuentes.filter((f) => !usadas.has(f.id)), sinFuente: [], sinPagina: [] };
  for (const { scene: cap } of scenes(obra)) {
    if (!cap.content || !/<cite|<blockquote|[«“„"]/.test(cap.content)) continue;
    const { html, citas } = marcar(htmlFinal(cap.content)), bloques = bloquesDe(html).map((b) => b.texto);
    const formato: Formato = formatoDe(raiz, cap.id) ?? "novel", ensayo = formato === "essay" || formato === "article";
    // The place in the text that the editor has: it has no signs.
    const hallazgo = (bloque: number, ini: number, fin: number, texto: string): Hallazgo => { const real = (n: number) => n - (bloques[bloque].slice(0, n).match(SIGNOS)?.length ?? 0); return { cap, lugar: { bloque, ini: real(ini), fin: real(fin) }, texto: texto.replace(SIGNOS, "").replace(/\s+/g, " ").trim() }; };
    const primera: number[] = []; // the number of the first citation of each block
    let n = 0;
    bloques.forEach((b, i) => {
      primera[i] = n;
      for (const m of b.matchAll(/\ue000/g)) { if (!mapa.has(citas[n]?.id)) out.borradas.push(hallazgo(i, m.index!, m.index!, m.index! > 60 ? "…" + b.slice(m.index! - 60, m.index!).replace(/^\S*\s+/, "") : b.slice(0, m.index!))); n++; }
    });
    for (const q of literales(bloques, !ensayo && !estiloDe(lang, ext).dialogo, !ensayo)) {
      // The first citation after the quote; if there is none, the last one before it.
      const cita = q.despues.includes(CITA) ? donde(q.despues, false) : q.antes.includes(CITA) ? donde(q.antes, true) : null;
      if (!cita) { if (!q.despues.includes(NOTA) && !q.antes.includes(NOTA)) out.sinFuente.push(hallazgo(q.bloque, q.ini, q.fin, q.texto)); continue; }
      if (!cita.pagina && CON_PAGINAS.includes(mapa.get(cita.id)?.tipo ?? "")) out.sinPagina.push(hallazgo(q.bloque, q.ini, q.fin, q.texto));
      function donde(s: string, ultima: boolean): Cita | null {
        // The order of the citation in the chapter: the ones of the blocks before, and the ones of its block that are before `s`.
        const antes = s === q.antes, b0 = antes && q.ini === 0 && s === bloques[q.bloque - 1] ? q.bloque - 1 : q.bloque, base = primera[b0] + (antes ? 0 : (bloques[q.bloque].slice(0, q.ini).match(/\ue000/g)?.length ?? 0));
        return citas[base + (ultima ? s.match(/\ue000/g)!.length - 1 : 0)] ?? null;
      }
    }
  }
  return out;
}
export const usaFuentes = (book: Node, ext: Record<string, any> | undefined) => leerFuentes(ext).length > 0 || citadasDe(book).length > 0;
