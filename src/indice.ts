// The proposals for the index of names and subjects (MAQ-10): the cards and the terms that the text names. The user chooses, and each paragraph
// that has the name gets one mark, `<span data-idx="entry">`. Test: node src/indice.test.ts
import { marcar, type Rango } from "./anclas.ts";
import { mapaDe } from "./texto.ts";
import { scenes, update, type Card, type Node } from "./tree.ts";

export interface Propuesta { entrada: string; formas: string[]; n: number } // formas: the name and its other names. n: the paragraphs without a mark

const escapar = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), alto = (s: string) => s[0].toLocaleUpperCase() + s.slice(1);
const atributo = (id: string) => ` data-idx="${id.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;")}"`;
// A name with its capitals: «Sol» is not «sol». At the start of a sentence, a term in small letters has a capital.
const patron = (formas: string[]) => new RegExp(`(?<![\\p{L}\\p{N}])(?:${[...new Set(formas.flatMap((x) => [x, alto(x)]))].sort((a, b) => b.length - a.length).map(escapar).join("|")})(?![\\p{L}\\p{N}])`, "u");

// The first place of the name in each paragraph that does not have the entry.
function lugares(html: string, { entrada, formas }: Pick<Propuesta, "entrada" | "formas">): Rango[] {
  const { texto, origen } = mapaDe(html), re = patron(formas), suya = atributo(entrada), out: Rango[] = [];
  for (let en = 0; en < texto.length; ) {
    const salto = texto.indexOf("\n", en), fin = salto < 0 ? texto.length : salto, m = re.exec(texto.slice(en, fin));
    if (m && !html.slice(en ? origen[en - 1] : 0, origen[fin - 1]).includes(suya)) {
      const ultimo = origen[en + m.index + m[0].length - 1]; // the last character can be an entity
      out.push({ id: entrada, desde: origen[en + m.index], hasta: ultimo + (html.slice(ultimo).match(/^&[#\w]+;/)?.[0].length ?? 1) });
    }
    en = fin + 1;
  }
  return out;
}

export function propuestas(obra: Node, cards: Card[], terminos: { texto: string }[]): Propuesta[] {
  const todas = new Map<string, string[]>();
  for (const [nombre, ...otros] of [...cards.map((c) => [c.name, ...(c.alias ?? "").split(",")]), ...terminos.map((x) => [x.texto])]) {
    const entrada = nombre.replace(/!/g, "").trim();
    if (entrada) todas.set(entrada, [...(todas.get(entrada) ?? []), nombre, ...otros].map((x) => x.trim()).filter(Boolean));
  }
  const caps = scenes(obra).map((s) => s.scene.content ?? "");
  return [...todas].map(([entrada, formas]) => ({ entrada, formas, n: caps.reduce((n, html) => n + lugares(html, { entrada, formas }).length, 0) })).filter((x) => x.n).sort((a, b) => b.n - a.n);
}

// The book does not change if there is nothing to mark.
export function marcarEntradas(book: Node, obra: Node, elegidas: Propuesta[]): Node {
  return scenes(obra).reduce((b, { scene }) => {
    const rangos = elegidas.flatMap((x) => lugares(scene.content ?? "", x));
    return rangos.length ? update(b, scene.id, (n) => ({ ...n, content: marcar(n.content!, rangos, atributo) })) : b;
  }, book);
}
