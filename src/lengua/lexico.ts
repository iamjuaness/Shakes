// The lexicon of a language (LEN-03): what each word form can be. `scripts/lexico.mjs` makes the files `public/lexico-<language>.bin`.
// The file is a word graph, and a query walks it: there is no table to build when it loads. Test: node src/lengua/lexico.test.ts
import { unzlibSync } from "fflate";

// The reading of a form is a set of bits. The first 16 are the cells of agreement: two words agree if they share a cell.
// Romance languages and English use four cells. German uses four for each case: masculine, feminine, neuter and plural.
export const MS = 1, FS = 2, MP = 4, FP = 8, CELDAS = 0xffff;
export const P1S = 1 << 16, P2S = 1 << 17, P3S = 1 << 18, P1P = 1 << 19, P2P = 1 << 20, P3P = 1 << 21, PERSONAS = 0x3f0000;
export const NOMBRE = 1 << 22, ADJETIVO = 1 << 23, OTRA = 1 << 24, INFINITIVO = 1 << 25, PARTICIPIO = 1 << 26; // OTRA: adverb, function word, gerund…

export type Lexico = (forma: string) => number; // 0: the word is not in the lexicon, so no rule can speak about it

export const MAGIA = 0x314c4853; // «SHL1»
export function abrir(bytes: Uint8Array): Lexico {
  const d = unzlibSync(bytes), n = new Uint32Array(d.buffer, d.byteOffset, d.byteLength >> 2);
  if (n[0] !== MAGIA) throw new Error("lexico");
  const [, letras, masc, , raiz] = n, base = 5 + letras, arcos = base + masc;
  const letra = new Map<number, number>(); // code unit -> label of its arc; label 0 is the end of the word
  for (let i = 0; i < letras; i++) letra.set(n[5 + i], i + 1);
  // One arc: 7 bits of label, 1 bit that marks the last arc of the node, and 24 bits of target.
  const ir = (nodo: number, etiqueta: number): number => {
    for (let i = arcos + nodo; ; i++) {
      const a = n[i];
      if ((a & 127) === etiqueta) return a >>> 8;
      if (a & 128) return -1;
    }
  };
  return (forma) => {
    let nodo = raiz;
    for (let i = 0; i < forma.length; i++) {
      const l = letra.get(forma.charCodeAt(i));
      if (l === undefined || (nodo = ir(nodo, l)) < 0) return 0;
    }
    const m = ir(nodo, 0);
    return m < 0 ? 0 : n[base + m];
  };
}
export const NADA: Lexico = () => 0;
