// Loads the rules and the lexicon of one language. A work in Spanish never downloads the German file (LEN-02).
import { abrir, NADA, type Lexico } from "./lexico.ts";
import { contexto, IDIOMAS, type Contexto, type Idioma, type ReglaLengua } from "./motor.ts";
import { COMUNES } from "./comunes.ts";
import type { Estilo } from "../tipografia.ts";

const PROPIAS: Record<Idioma, () => Promise<{ REGLAS: ReglaLengua[] }>> = {
  es: () => import("./es.ts"), en: () => import("./en.ts"), pt: () => import("./pt.ts"), fr: () => import("./fr.ts"), de: () => import("./de.ts"),
};
// null: the language has no file of its own. Then only the shared rules work, and the app says so.
export const idiomaDe = (lang: string): Idioma | null => IDIOMAS.find((x) => x === lang.toLowerCase().split(/[-_]/)[0]) ?? null;

export interface Lengua { idioma: Idioma | null; reglas: ReglaLengua[]; lex: Lexico; completa: boolean } // completa: the lexicon is there
let leer = async (idioma: Idioma): Promise<Uint8Array> => {
  const r = await fetch(`lexico-${idioma}.bin`);
  if (!r.ok) throw new Error(`lexico-${idioma}.bin: ${r.status}`);
  return new Uint8Array(await r.arrayBuffer());
};
export const ponerLector = (f: typeof leer) => { leer = f; }; // the tests and the Worker read the file in another way

const SOLO_COMUNES: Lengua = { idioma: null, reglas: COMUNES, lex: NADA, completa: true };
const listas = new Map<Idioma, Lengua>(), pedidas = new Map<Idioma, Promise<Lengua>>();
export function cargarLengua(lang: string): Promise<Lengua> {
  const idioma = idiomaDe(lang);
  if (!idioma) return Promise.resolve(SOLO_COMUNES);
  const ya = pedidas.get(idioma);
  if (ya) return ya;
  const p = (async () => {
    // Without the lexicon, the rules that need it say nothing and the others work. The next request tries again.
    const [{ REGLAS }, lex] = await Promise.all([PROPIAS[idioma](), leer(idioma).then(abrir).catch((e) => { console.error("Lexicon not available:", e); return null; })]);
    const l: Lengua = { idioma, reglas: [...COMUNES, ...REGLAS], lex: lex ?? NADA, completa: !!lex };
    if (lex) listas.set(idioma, l); else pedidas.delete(idioma);
    return l;
  })();
  pedidas.set(idioma, p);
  p.catch(() => pedidas.delete(idioma));
  return p;
}
// The language, if it is in memory already. The marks of the editor use it, because they cannot wait.
export const lenguaLista = (lang: string): Lengua | null => { const i = idiomaDe(lang); return i ? listas.get(i) ?? null : SOLO_COMUNES; };
export const contextoDe = (lang: string, l: Lengua, estilo?: Estilo): Contexto => contexto(lang, l.idioma, l.lex, estilo);
