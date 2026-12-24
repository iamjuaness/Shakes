// Writes Markdown (EXP-01, EXP-02). `leerMarkdown.ts` reads the same signs, thus a text goes out and comes back (EXP-08).
// Test: node src/export.test.ts
import { parseBlocks, sinUnir, type Block, type Caja, type Run } from "./leerHtml.ts";
import { conTexto, htmlFinal, level, lineaMeta, trozosNota, type Node } from "./tree.ts";

// A sign that Markdown can read as a format gets a «\». The other ones stay as they are, so that the file is easy to read.
const escapar = (s: string, todos = false) => s.replace(todos ? /[\\`[\]]/g : /[\\`]|\[(?=[^\]]*\]\(|\^)|\^(?=\[)/g, "\\$&").replace(/\*(?=\S)|(?<=\S)\*|(?<![\p{L}\p{N}])_(?=\S)|(?<=\S)_(?![\p{L}\p{N}])|~(?=~)|<(?=[a-z/!])/giu, "\\$&");
const alInicio = (l: string) => l.replace(/^(\s*)(?=(?:#{1,6}|[-+*])(?:\s|$)|>|\||```|~~~|=+\s*$|([-*_])(?:\s*\2){2,}\s*$)/, "$1\\").replace(/^(\s*\d{1,9})(?=[.)](?:\s|$))/, "$1\\");

// The signs of a language of plain text. Fountain has others (src/guion/guion.ts). entre: what goes between two groups of «*» that touch.
interface Signos { u: [string, string]; s: [string, string]; b: [string, string]; i: [string, string]; escapar: (s: string) => string; nota: (s: string) => string; salto: string; entre: string }
type Formato = "href" | "u" | "s" | "b" | "i";
const FORMATOS: Formato[] = ["href", "u", "s", "b", "i"], MD: Signos = { u: ["<u>", "</u>"], s: ["~~", "~~"], b: ["**", "**"], i: ["*", "*"], escapar: (s) => escapar(s), nota: (s) => nota(s), salto: "  \n", entre: "<!-- -->" };
const direccion = (u: string) => u.replace(/[()\\]/g, "\\$&");
const codigo = (s: string) => { const n = Math.max(0, ...(s.match(/`+/g) ?? []).map((x) => x.length)), v = "`".repeat(n + 1), e = /^`|`$/.test(s) ? " " : ""; return v + e + s + e + v; };
const nota = (s: string) => `^[${trozosNota(s).map((x) => (x.i ? `*${escapar(x.t, true)}*` : escapar(x.t, true))).join("").replace(/\s*\n\s*/g, "<br>")}]`;

export function enMd(entrada: Run[], signos = MD): string {
  // A space or a line break has a format only if the text before it and the text after it have it too.
  const runs = entrada.map((r, k): Run => (r.nota === undefined && !r.cod && !r.t.trim() ? { ...r, ...Object.fromEntries(FORMATOS.map((f) => [f, entrada[k - 1]?.[f] === r[f] && entrada[k + 1]?.[f] === r[f] ? r[f] : undefined])) } : r));
  let out = "";
  const pila: { f: Formato; v: unknown }[] = [];
  const signo = (x: { f: Formato; v: unknown }, cierra: 0 | 1) => (x.f === "href" ? (cierra ? `](${direccion(String(x.v))})` : "[") : signos[x.f][cierra]);
  const pasar = (r: Run | undefined, k: number, texto: string): string => {
    let n = 0;
    while (n < pila.length && r && r[pila[n].f] === pila[n].v) n++;
    const cierran = pila.splice(n).reverse().map((x) => signo(x, 1)).join("");
    // The longest format opens first, so that the formats are one in the other.
    const largo = (f: Formato) => { let j = k; while (runs[j]?.[f] === r![f]) j++; return j; };
    const nuevas = r ? FORMATOS.filter((f) => r[f] && !pila.some((x) => x.f === f)).sort((a, b) => largo(b) - largo(a)) : [];
    const abren = nuevas.map((f) => { const x = { f, v: r![f] }; pila.push(x); return signo(x, 0); }).join("");
    if (cierran) { const cola = /\s*$/.exec(out)![0]; out = out.slice(0, out.length - cola.length) + cierran + cola; }
    if (!abren) return texto;
    const antes = /^\s*/.exec(texto)![0];
    // Two groups of «*» that touch are one group for Markdown. A comment is between them.
    return antes + (!antes && /\*$/.test(out) && abren.startsWith("*") && !/\\\*$/.test(out) ? signos.entre : "") + abren + texto.slice(antes.length);
  };
  // `pasar` also changes the end of `out`, thus it goes first.
  const poner = (r: Run | undefined, k: number, texto: string) => { const x = pasar(r, k, texto); out += x; };
  runs.forEach((r, k) => {
    if (r.nota !== undefined) { poner({ ...r, b: false, i: false }, k, signos.nota(r.nota)); return; }
    if (r.cod && runs[k - 1]?.cod) return; // it went out with the one before it
    let s = r.t;
    if (r.cod) for (let j = k + 1; runs[j]?.cod; j++) s += runs[j].t;
    poner(r, k, r.cod ? codigo(s.replace(/\n/g, " ")) : r.t === "\n" ? signos.salto : signos.escapar(s));
  });
  poner(undefined, runs.length, "");
  return out;
}
const lineas = (runs: Run[]) => enMd(runs).split("\n").map(alInicio).join("\n");

function tabla(b: Block): string {
  const cab = b.filas![0]?.cab, filas = sinUnir(b.filas!), cols = filas[0]?.length ?? 1;
  const celda = (bs: Block[] = []) => bs.map((x) => enMd(x.runs).replace(/ *\n/g, "<br>")).join("<br><br>").replace(/\|/g, "\\|");
  const fila = (cs: (Block[] | undefined)[]) => `| ${Array.from({ length: cols }, (_, k) => celda(cs[k])).join(" | ")} |`;
  // Markdown always has a header. An empty one says that the table has none.
  return [fila(cab ? filas[0] : []), `|${" --- |".repeat(cols)}`, ...(cab ? filas.slice(1) : filas).map(fila)].join("\n");
}

function bloque(b: Block): string {
  if (b.tag === "hr") return "* * *";
  if (b.tag === "salto") return ""; // Markdown has no pages
  if (b.img) return `*[${escapar([b.img.alt || "imagen", b.img.pie].filter(Boolean).join(". "), true)}]*`;
  if (b.filas) return b.filas.length ? tabla(b) : "";
  if (b.tag === "pre") { const s = b.runs.map((r) => r.t).join("").replace(/\n$/, ""), v = /^\s*```/m.test(s) ? "~~~~" : "```"; return `${v}\n${s}\n${v}`; }
  const h = /^h(\d)$/.exec(b.tag);
  return h ? `${"#".repeat(Math.min(6, +h[1] + 4))} ${enMd(b.runs).replace(/\s*\n/g, " ")}` : lineas(b.runs);
}

export function htmlToMd(html = ""): string {
  let out = "", antes: Block | undefined;
  const signos = new Map<Caja, string>();
  for (const b of parseBlocks(htmlFinal(html).replace(/ data-sp="[^"]*"/g, ""))) { // the text of a script goes out as the user wrote it
    const texto = bloque(b).trim(), cajas = b.cajas ?? [], previas = antes?.cajas ?? [];
    if (!texto && b.tag !== "li") continue; // an empty paragraph is only space
    let comun = 0;
    while (comun < cajas.length && cajas[comun] === previas[comun]) comun++;
    let primera = "", resto = "", juntos = "";
    cajas.forEach((c, k) => {
      if (k === comun) juntos = resto;
      if (c.tag === "ul" || c.tag === "ol") {
        // Two lists together: the second one has another sign. If not, they are one list.
        const otra = k === comun && previas[k]?.tag === c.tag ? signos.get(previas[k]) : "";
        if (!signos.has(c)) signos.set(c, c.tag === "ul" ? (otra === "-" ? "*" : "-") : otra === "." ? ")" : ".");
      } else if (c.tag === "blockquote") { primera += "> "; resto += "> "; }
      else { const s = signos.get(cajas[k - 1]) ?? "-", m = c.n === undefined ? `${s} ` : `${c.n}${s} `; primera += k < comun ? " ".repeat(m.length) : m; resto += " ".repeat(m.length); }
    });
    if (comun === cajas.length) juntos = resto;
    const nueva = cajas[comun]; // the first container that is not the one of the block before
    const pegado = antes?.tag === "li" || antes?.lista ? nueva?.tag === "li" || ((nueva?.tag === "ul" || (nueva?.tag === "ol" && nueva.n === 1)) && antes.tag === "li" && comun > 0 && comun === previas.length) : false;
    if (out) out += pegado ? "\n" : `\n${juntos.trimEnd()}\n`;
    out += texto.split("\n").map((l, k) => ((k ? resto : primera) + l).replace(/^\s+$/, "")).join("\n");
    antes = b;
  }
  return out;
}

// The title of the root is #, and the other ones go down with their level. A book alone also starts with #.
export function toMarkdown(n: Node, base = level[n.kind] - 1): string {
  const own = `${"#".repeat(Math.min(6, level[n.kind] - base))} ${n.title}\n\n${n.meta ? [lineaMeta(n.meta) && `*${lineaMeta(n.meta)}*`, n.meta.blurb && "> " + n.meta.blurb.replace(/\n+/g, " ")].filter(Boolean).join("\n\n") + "\n\n" : ""}${conTexto(n.kind) ? htmlToMd(n.content) + "\n\n" : ""}`;
  return own + n.children.map((c) => toMarkdown(c, base)).join("");
}
