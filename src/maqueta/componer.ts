// Compone un libro en páginas (puro): el mismo resultado se ve en la vista previa y se escribe en el PDF.
// Rejilla de líneas fija (las páginas enfrentadas cuadran), párrafos justificados por ajuste total (se reparte el
// blanco mirando el párrafo entero), guiones, viudas y huérfanas, aperturas de capítulo, cabeceras, folios e índice.
import { enLinea, parseBlocks, rejilla, vineta } from "../leerHtml.ts";
import { esBibliografia } from "../investigacion/citas.ts";
import { conTexto, esContenedor, esObra, countWords, obraFinal, trozosNota } from "../tree.ts";
import type { Node } from "../tree.ts";
import type { Block, Caja, Run } from "../leerHtml.ts";
import { cortes } from "./silabas.ts";
import type { Cortar } from "./guiones.ts";
import { creditos, entradaDe, finales, ordenarEntradas, rotulos } from "./preliminares.ts";
import { maestraDe, type Ajustes, type Banda, type Maestra, type Seccion } from "./ajustes.ts";
import { letraDe, tieneVersalitas, type Estilo, type Familia, type Letra } from "./fuentes.ts";

// y = línea base desde arriba, en pt. `giro`: se lee de arriba abajo (lomo de la cubierta).
export interface Texto { x: number; y: number; s: string; f: Letra; size: number; color?: string; giro?: boolean }
export interface Foto { src: string; x: number; y: number; w: number; h: number; marco?: { x: number; y: number; w: number; h: number } } // marco: recorte
export interface Rect { x: number; y: number; w: number; h: number; color: string; encima?: boolean } // encima: sobre las imágenes
export interface Enlace { x: number; y: number; w: number; h: number; href: string } // the area of a link
// An address that starts with «#» is a place of the book: the page has it in `anclas`. idx: the entries of the index that are on the page.
export interface Pagina {
  textos: Texto[]; enlaces?: Enlace[]; imagenes?: Foto[]; rects?: Rect[]; anclas?: { id: string; y: number }[]; idx?: Set<string>;
  folio?: number; cuenta?: Seccion["folio"]; reinicia?: boolean; apertura?: boolean; sinAdornos?: boolean; obra?: string; parte?: string; capitulo?: string; nodo?: string;
  g?: Geo; maestra?: Maestra; pie?: Columna[]; fondo?: number; // fondo: rows at the bottom that an image takes
}
interface Columna { notas: Linea[][]; sigue?: boolean } // sigue: the first note started on another page
// The text box of a page, in pt. N: its lines. ancho: the width of a column. total: the width of all the columns.
interface Geo { N: number; ancho: number; total: number; cols: 1 | 2; sup: number; int: number; ext: number }
// What the preflight tells (MAQ-11). nodo: the chapter. dato: the text, the character or the name of the image.
export interface Fallo { que: "fuera" | "larga" | "glifo" | "imagen" | "pobre"; nodo?: string; dato: string }
export interface Entrada { titulo: string; nivel: number; hondo: number; pagina: number; y: number } // nivel: 0 for a part. hondo: its place in the bookmarks
export interface Maqueta { w: number; h: number; paginas: Pagina[]; faltan: string[]; sobran: number; lineas: number; palabras: number; pobres: number; indice?: Entrada[]; fallos?: Fallo[]; sangre?: number } // pobres: imágenes de poca resolución. sangre: the bleed that the page already has, in pt (the cover)

export const PT = 72 / 25.4; // puntos por milímetro

// k: factor de cuerpo (versalitas, llamadas de nota); alza: cuánto sube, en cuerpos; nota: la nota ya compuesta
interface Trozo { s: string; f: Letra; k: number; alza?: number; nota?: Linea[]; u?: boolean; tacha?: boolean; href?: string; idx?: string[]; ancla?: string }
interface Pieza { t: Trozo[]; w: number; fin: "espacio" | "guion" | "junto" | "salto" }
export interface Linea { textos: { x: number; s: string; f: Letra; size: number; dy?: number }[]; notas?: Linea[][]; reglas?: { x: number; w: number; dy: number }[]; enlaces?: { x: number; w: number; href: string }[]; idx?: string[]; anclas?: string[] }
interface Figura { src: string; w: number; h: number; filas: number; leyenda: Linea[]; caja: number; donde: "aqui" | "arriba" | "abajo" | "pagina" }

const MIN_TEXTO = 4; // lines of text that a page keeps when a long note or an image fills it
const PPP = 299; // an image with less points per inch does not print sharp (300, and the size is rounded)
const JPEG = /^data:image\/jpeg;base64,\/9j\//;
export const romano = (n: number) => ([[1000, "m"], [900, "cm"], [500, "d"], [400, "cd"], [100, "c"], [90, "xc"], [50, "l"], [40, "xl"], [10, "x"], [9, "ix"], [5, "v"], [4, "iv"], [1, "i"]] as const).reduce((s, [v, x]) => { while (n >= v) { s += x; n -= v; } return s; }, "");
export const folioDe = (p: Pagina) => (!p.folio || p.cuenta === "sin" ? "" : p.cuenta === "romano" ? romano(p.folio) : String(p.folio));

// `cortar`: puntos de guion del idioma de la obra (cargarGuiones); sin él solo se parten palabras en español.
export function componer(original: Node, a: Ajustes, familia: Familia, lang = "es", cortar?: Cortar): Maqueta {
  const obra = obraFinal(original);
  const es = /^es/i.test(lang);
  const L = rotulos(lang, a.rotulos);
  const W = a.ancho * PT, H = a.alto * PT;
  const lead = a.interlinea, calle = a.cuerpo * 1.6; // calle: between two columns
  const geometria = (x: Maestra): Geo => {
    const { sup, inf, int, ext } = x.margenes ?? a, total = W - (int + ext) * PT, cols = x.columnas === 2 ? 2 : 1;
    return { N: Math.max(5, Math.floor((H - (sup + inf) * PT) / lead)), total, cols, ancho: cols === 2 ? (total - calle) / 2 : total, sup: sup * PT, int: int * PT, ext: ext * PT };
  };
  // The master of the pages that come next, and its text box. A section changes them (MAQ-03).
  const principal = maestraDe(a), maestras = new Map(a.maestras.map((x) => [x.id, x])), secciones = new Map(a.secciones.map((x) => [x.desde, x]));
  let maestra = principal, g = geometria(principal), cuenta: Seccion["folio"], empieza: Seccion | null = null;
  const base = (k: number, sup = g.sup) => sup + k * lead + a.cuerpo * 0.8;
  const manuscrito = a.cabecera === "manuscrito";
  const poesia = obra.meta?.formato === "poetry";
  const justificar = a.justificar && !poesia;
  const guiones = a.guiones && !poesia ? cortar ?? (es ? cortes : undefined) : undefined;
  const faltan = new Set<string>(), fallos: Fallo[] = [];
  let numNota = 0, todasNotas = 0, nodo = "";
  const fallo = (que: Fallo["que"], dato: string) => { fallos.push({ que, dato, ...(nodo ? { nodo } : {}) }); };
  const cuerpoNota = a.cuerpo * (manuscrito ? 1 : 0.8), leadNota = manuscrito ? lead : lead * 0.8;
  // Líneas de la rejilla que ocupan las notas al pie de una página (con su filete).
  const filasNotas = (lineas: number) => (lineas ? Math.ceil((lineas * leadNota + lead * 0.6) / lead) : 0);
  const lineasNota = (filas: number) => Math.max(0, Math.floor((filas * lead - lead * 0.6) / leadNota + 1e-6));
  const lineasDe = (notas: Linea[][]) => notas.reduce((s, n) => s + n.length, 0);
  const minimo = (n: number) => (n < 4 ? n : 2); // a note with less than four lines does not break: each part has two or more

  const mirados = new Map<Letra, Set<string>>(); // caracteres ya comprobados
  const nuevos = (f: Letra) => mirados.get(f) ?? mirados.set(f, new Set()).get(f)!;
  const medir = (t: Trozo, size: number) => {
    const ya = nuevos(t.f);
    for (const ch of t.s) if (!ya.has(ch)) { ya.add(ch); if (!faltan.has(ch) && !letraDe(familia, t.f).tiene(ch.codePointAt(0)!)) { faltan.add(ch); fallo("glifo", ch); } }
    return letraDe(familia, t.f).ancho(t.s) * size * t.k;
  };
  const pegar = (x: number, t: Trozo[], size: number, out: Linea["textos"]) => {
    for (const r of t) { if (r.s) out.push({ x, s: r.s, f: r.f, size: size * r.k, ...(r.alza ? { dy: -r.alza * size } : {}) }); x += medir(r, size); }
    return x;
  };
  // The lines under or through the text, and the areas of the links. A format that goes on after a space also has the space.
  const trazos = (palabras: { x: number; t: Trozo[] }[], size: number): Pick<Linea, "reglas" | "enlaces"> => {
    const tiras: { que: string; x: number; fin: number }[] = [];
    let abiertas: typeof tiras = [];
    for (const p of palabras) {
      let x = p.x;
      for (const r of p.t) {
        const fin = x + medir(r, size), suyas = [r.u && "u", r.tacha && "s", r.href].filter((q): q is string => !!q);
        abiertas = suyas.map((que) => { const va = abiertas.find((o) => o.que === que); if (va) { va.fin = fin; return va; } const o = { que, x, fin }; tiras.push(o); return o; });
        x = fin;
      }
    }
    const reglas = tiras.filter((o) => o.que === "u" || o.que === "s").map((o) => ({ x: o.x, w: o.fin - o.x, dy: size * (o.que === "u" ? 0.13 : -0.24) })), enlaces = tiras.filter((o) => o.que !== "u" && o.que !== "s").map((o) => ({ x: o.x, w: o.fin - o.x, href: o.que }));
    return { ...(reglas.length ? { reglas } : {}), ...(enlaces.length ? { enlaces } : {}) };
  };

  // A character that the font does not have goes with the reserve font, if it has it (MAQ-06).
  const cubiertas = new Map<string, boolean>();
  const deReserva = (f: Letra, ch: string) => {
    const k = f + ch;
    let r = cubiertas.get(k);
    if (r === undefined) { const c = ch.codePointAt(0)!; cubiertas.set(k, (r = c > 32 && !letraDe(familia, f).tiene(c) && letraDe(familia, `x${f}` as Letra).tiene(c))); }
    return r;
  };
  function cubrir(trozos: Trozo[]): Trozo[] {
    if (!familia.reserva) return trozos;
    return trozos.flatMap((t) => {
      const letras = [...t.s], f: Letra = t.f === "v" ? "r" : t.f;
      if (f === "c" || f[0] === "x" || !letras.some((ch) => deReserva(f, ch))) return [t];
      const out: Trozo[] = [];
      for (const ch of letras) { const suya = deReserva(f, ch) ? (`x${f}` as Letra) : t.f, u = out[out.length - 1]; if (u?.f === suya) u.s += ch; else out.push({ ...t, s: ch, f: suya }); }
      return out;
    });
  }

  // ---------- Párrafos ----------
  // Tramos con estilo -> piezas separables (palabras, o trozos de palabra si puede partirse).
  // Puntos donde se puede cortar una palabra. Se repiten mucho: se calculan una vez.
  type Puntos = [number, Pieza["fin"]][];
  const conGuion = new Map<string, Puntos>(), sinGuion = new Map<string, Puntos>();
  function puntos(txt: string, partir?: Cortar): Puntos {
    const cache = partir ? conGuion : sinGuion;
    let r = cache.get(txt);
    if (!r) {
      // tras raya o guion interno (sin añadir guion) y entre sílabas
      const pts = new Map<number, Pieza["fin"]>();
      const direccion = /^[(<]?(?:https?:\/\/|www\.|10\.\d{4,}\/)/i.test(txt); // a web address breaks after its signs, and never with a hyphen: it would be another address
      for (const m of txt.matchAll(direccion ? /[/?&=_.-](?=[\p{L}\d])/gu : /(?<=\p{L}{2})[-—](?=\p{L}{2})/gu)) pts.set(m.index! + 1, "junto");
      if (partir && !direccion) for (const p of partir(txt)) pts.set(p, "guion");
      cache.set(txt, (r = [...pts].sort((x, y) => x[0] - y[0])));
    }
    return r;
  }
  function piezas(trozos: Trozo[], size: number, partir?: Cortar): Pieza[] {
    const out: Pieza[] = [];
    let palabra: Trozo[] = [];
    const cerrar = (fin: Pieza["fin"]) => {
      if (!palabra.length) {
        if (fin === "salto") out.push({ t: [], w: 0, fin });
        return;
      }
      const txt = palabra.length === 1 ? palabra[0].s : palabra.map((x) => x.s).join("");
      let desde = 0;
      for (const [p, tipo] of [...puntos(txt, partir), [txt.length, fin] as [number, Pieza["fin"]]]) {
        const t: Trozo[] = [];
        let pos = 0;
        for (const r of palabra) {
          const s = r.s.slice(Math.max(0, desde - pos), Math.max(0, p - pos));
          if (s) t.push({ ...r, s });
          pos += r.s.length;
        }
        out.push({ t, w: t.reduce((n, r) => n + medir(r, size), 0), fin: tipo });
        desde = p;
      }
      palabra = [];
    };
    for (const r of trozos) {
      if (r.s === "\n") { cerrar("salto"); continue; }
      for (const s of r.s.split(/([ \t\r\n]+)/)) {
        if (!s) continue;
        if (/^[ \t\r\n]+$/.test(s)) cerrar("espacio");
        else palabra.push({ ...r, s });
      }
    }
    cerrar("salto");
    return out;
  }

  // Reparte las piezas en líneas minimizando el blanco sobrante del párrafo entero.
  function romper(ps: Pieza[], anchoDe: (n: number) => number, size: number, just: boolean): Pieza[][] {
    const esp = familia.r.ancho(" ") * size, guion = familia.r.ancho("-") * size;
    const mejor: { coste: number; de: number; n: number }[] = [{ coste: 0, de: -1, n: 0 }]; // mejor[j]: las j primeras piezas ya repartidas
    for (let j = 1; j <= ps.length; j++) {
      const ult = ps[j - 1];
      const final = ult.fin === "salto";
      let w = 0, huecos = 0;
      let m = { coste: Infinity, de: j - 1, n: 0 };
      for (let i = j - 1; i >= 0; i--) {
        if (i < j - 1) {
          if (ps[i].fin === "salto") break;
          if (ps[i].fin === "espacio") huecos++;
        }
        w += ps[i].w;
        const prev = mejor[i];
        const avail = anchoDe(prev.n);
        const total = w + huecos * esp + (ult.fin === "guion" ? guion : 0);
        const encoger = just ? huecos * esp * 0.25 : 0;
        if (total - encoger > avail + 0.01 && i < j - 1) break;
        let c: number;
        if (total - encoger > avail + 0.01) c = 1e7;
        else if (final) c = 0;
        else if (just) c = huecos ? 100 * Math.abs((avail - total) / (total > avail ? encoger : huecos * esp * 0.5)) ** 3 : 1e5 + (avail - total) * 1000; // one word alone in a line: in a narrow column it is worse than a line with much space
        else c = 1000 * ((avail - total) / avail) ** 2;
        if (ult.fin === "guion") c += 60 + (i > 0 && ps[i - 1].fin === "guion" ? 150 : 0);
        c += prev.coste;
        if (c < m.coste) m = { coste: c, de: i, n: prev.n + 1 };
      }
      mejor[j] = m;
    }
    const out: Pieza[][] = [];
    for (let j = ps.length; j > 0; j = mejor[j].de) out.unshift(ps.slice(mejor[j].de, j));
    return out;
  }

  interface OpPar { size?: number; sangria?: number; izq?: number; der?: number; alinear?: "just" | "izq" | "centro" | "der"; capitular?: boolean; versalitas?: boolean; caja?: number }
  function parrafo(trozos: Trozo[], o: OpPar = {}): Linea[] {
    const size = o.size ?? a.cuerpo, alinear = o.alinear ?? (justificar ? "just" : "izq");
    const izq = o.izq ?? 0, der = o.der ?? 0;
    trozos = cubrir(trozos);
    let capi: { s: string; size: number; w: number } | null = null;
    let sangria = o.sangria ?? 0;
    if (o.capitular && /^\p{L}/u.test(trozos[0]?.s ?? "")) {
      const letra = [...trozos[0].s][0];
      const cap = familia.r.capAlto;
      const s = (2 * lead + cap * a.cuerpo) / cap; // tres líneas de alto
      capi = { s: letra, size: s, w: familia.r.ancho(letra) * s + a.cuerpo * 0.25 };
      trozos = [{ ...trozos[0], s: trozos[0].s.slice(letra.length) }, ...trozos.slice(1)];
      sangria = 0;
    }
    if (o.versalitas) {
      const propias = tieneVersalitas(familia); // the font has its own small capitals: they are not capitals made smaller
      let quedan = 4; // primeras palabras en versalitas
      trozos = trozos.flatMap((r) => r.s.split(/(?<= )/).map((s) => {
        if (quedan <= 0) return { ...r, s };
        if (s.endsWith(" ") || s.length > 1) quedan--;
        return propias && r.f === "r" ? { ...r, s, f: "v" as Letra } : { ...r, s: s.toUpperCase(), k: 0.82 };
      }));
    }
    const sinCorte = alinear === "centro" || alinear === "der";
    const ps = piezas(trozos, size, sinCorte ? undefined : guiones);
    const hueco = (n: number) => (capi && n < 3 ? capi.w : 0);
    const anchoDe = (n: number) => (o.caja ?? g.ancho) - izq - der - hueco(n) - (n === 0 ? sangria : 0);
    const filas = romper(ps, anchoDe, size, alinear === "just");
    // Una capitular necesita tres líneas; si el párrafo es más corto, va sin ella.
    if (capi && filas.length < 3) return parrafo([{ ...trozos[0], s: capi.s + trozos[0].s }, ...trozos.slice(1)], { ...o, capitular: false });
    const esp = familia.r.ancho(" ") * size;
    return filas.map((fila, n) => {
      const ult = fila[fila.length - 1];
      const huecos = fila.slice(0, -1).filter((p) => p.fin === "espacio").length;
      // las palabras enteras, con los trozos seguidos del mismo estilo juntos: así se miden y así se escriben
      const palabras: Trozo[][] = [];
      let junta: Trozo[] = [];
      fila.forEach((p, k) => {
        junta.push(...p.t);
        const cierra = k === fila.length - 1;
        if (p.fin !== "espacio" && !cierra) return;
        if (cierra && p.fin === "guion") junta.push({ s: "-", f: p.t[p.t.length - 1]?.f ?? "r", k: 1 });
        // la palabra se puede copiar entera del PDF
        palabras.push(junta.reduce<Trozo[]>((u, r) => { const t = u[u.length - 1]; if (t && t.f === r.f && t.k === r.k && t.alza === r.alza && t.u === r.u && t.tacha === r.tacha && t.href === r.href) t.s += r.s; else u.push({ ...r }); return u; }, []));
        junta = [];
      });
      const natural = palabras.flat().reduce((s, r) => s + letraDe(familia, r.f).ancho(r.s) * size * r.k, 0) + huecos * esp;
      const avail = anchoDe(n);
      if (natural - huecos * esp * 0.25 > avail + 0.5) fallo("larga", palabras.flat().map((r) => r.s).join("").slice(0, 40));
      const justa = alinear === "just" && huecos > 0 && (ult.fin !== "salto" || natural > avail);
      const sep = justa ? esp + (avail - natural) / huecos : esp;
      let x = izq + hueco(n) + (n === 0 ? sangria : 0) + (alinear === "centro" ? (avail - natural) / 2 : alinear === "der" ? avail - natural : 0);
      const textos: Linea["textos"] = [];
      if (capi && n === 0) textos.push({ x: izq, s: capi.s, f: "r", size: capi.size, dy: 2 * lead });
      const puestas = palabras.map((t) => { const p = { x, t }; x = pegar(x, t, size, textos) + sep; return p; });
      const suyos = fila.flatMap((p) => p.t), notas = suyos.flatMap((r) => (r.nota ? [r.nota] : [])), idx = suyos.flatMap((r) => r.idx ?? []), anclas = suyos.flatMap((r) => (r.ancla ? [r.ancla] : []));
      return { textos, ...trazos(puestas, size), ...(notas.length ? { notas } : {}), ...(idx.length ? { idx } : {}), ...(anclas.length ? { anclas } : {}) };
    });
  }
  const plano = (s: string, f: Estilo = "r"): Trozo[] => [{ s, f, k: 1 }];

  // ---------- Páginas ----------
  // Puts a line on a page. y: its baseline.
  const dibujar = (p: Pagina, l: Linea, x0: number, y: number, size = a.cuerpo) => {
    for (const t of l.textos) p.textos.push({ x: x0 + t.x, y: y + (t.dy ?? 0), s: t.s, f: t.f, size: t.size });
    for (const r of l.reglas ?? []) (p.rects ??= []).push({ x: x0 + r.x, y: y + r.dy, w: r.w, h: 0.5, color: "#000000" });
    for (const e of l.enlaces ?? []) (p.enlaces ??= []).push({ x: x0 + e.x, y: y - size * 0.8, w: e.w, h: size, href: e.href });
    for (const id of l.anclas ?? []) (p.anclas ??= []).push({ id, y: y - size });
    for (const x of l.idx ?? []) (p.idx ??= new Set()).add(x);
  };
  // The text goes from column to column, and then from page to page. Each column has its notes at the bottom.
  class Flujo {
    paginas: Pagina[] = [];
    fila = 0;
    col = 0;
    cima = 0; // rows at the top that the images of the page take
    resto: Linea[] = []; // the rest of a note: it goes on in the next column (MAQ-01)
    espera: Figura[] = []; // the images that go to the next page (MAQ-05)
    obra = "";
    parte = "";
    capitulo = "";
    get pag() { return this.paginas[this.paginas.length - 1]; }
    get tope() { return this.pag.g!.N - (this.pag.fondo ?? 0); }
    get limpia() { return this.fila <= this.cima; } // nothing is in the column
    get pie(): Columna { const p = (this.pag.pie ??= []); return (p[this.col] ??= { notas: [] }); }
    get libres() { return this.tope - this.fila - filasNotas(lineasDe(this.pie.notas)); }
    get margen() { const { ext, int } = this.pag.g!; return (this.paginas.length - 1) % 2 === 1 ? ext : int; } // margen izquierdo de la página
    get x0() { return this.margen + this.col * (this.pag.g!.ancho + calle); }
    nueva(extra: Partial<Pagina> = {}) {
      for (;;) {
        const plena = this.espera[0]?.donde === "pagina" ? this.espera.shift() : undefined;
        this.paginas.push({ textos: [], g, maestra, cuenta, obra: this.obra, parte: this.parte, capitulo: this.capitulo, ...(nodo ? { nodo } : {}), ...(plena ? { sinAdornos: true } : extra) });
        this.fila = this.col = this.cima = 0;
        if (plena) { this.figura(plena, 0); continue; }
        this.colocar();
        if (this.tope - this.cima >= MIN_TEXTO) break; // if not, the page has only images
      }
      this.fila = this.cima;
      this.seguirNota();
    }
    // The next column. After the last one, the next page.
    seguir() {
      if (this.col + 1 >= this.pag.g!.cols) return this.nueva();
      this.col++;
      this.fila = this.cima;
      this.seguirNota();
    }
    // What waits goes on its own pages before a chapter starts.
    cerrar() { while (this.pag && (this.resto.length || this.espera.length)) { if (this.espera.length) this.nueva(); else this.seguir(); } }
    // A page for the start of something: of the right, of the left or the next one. A blank page goes before it if necessary. A section can ask for another side.
    empezar(lado: "impar" | "par" | "siguiente", extra: Partial<Pagina> = {}) {
      this.cerrar();
      const l = empieza?.abre ?? lado, izquierda = this.paginas.length % 2 === 1; // the side of the page that comes next
      if (!manuscrito && l !== "siguiente" && izquierda === (l === "impar")) this.nueva({ sinAdornos: true });
      this.nueva({ ...extra, ...(empieza?.reinicia ? { reinicia: true } : {}) });
      empieza = null;
    }
    recto(extra: Partial<Pagina> = {}) { this.empezar("impar", extra); }
    // The rest of a note goes at the bottom, over the new notes. The text keeps some lines of the page.
    seguirNota() {
      const largo = this.resto.length;
      if (!largo) return;
      const caben = lineasNota(this.tope - this.fila - MIN_TEXTO), van = largo <= caben ? largo : Math.max(2, Math.min(caben, largo - 2));
      this.pie.notas.push(this.resto.slice(0, van));
      this.pie.sigue = true;
      this.resto = this.resto.slice(van);
    }
    // The images that wait, at the top or at the bottom of the new page.
    colocar() {
      while (this.espera.length && this.espera[0].donde !== "pagina") {
        const f = this.espera[0], filas = f.filas + 1, libres = this.tope - this.cima;
        if (filas > libres - (libres === this.pag.g!.N ? 0 : MIN_TEXTO)) break;
        if (f.donde === "abajo") { this.pag.fondo = (this.pag.fondo ?? 0) + filas; this.figura(f, this.tope + 1); }
        else { this.figura(f, this.cima); this.cima += filas; }
        this.espera.shift();
      }
    }
    figura(f: Figura, fila: number, x0 = this.margen) {
      const { sup } = this.pag.g!, plana = f.donde === "pagina" && !f.leyenda.length, sangre = a.cubSangrado * PT;
      // A full page without a caption goes to the edge of the paper, and over it: the printer cuts there.
      const foto: Foto = plana ? { src: f.src, x: (W - f.w) / 2, y: (H - f.h) / 2, w: f.w, h: f.h, marco: { x: -sangre, y: -sangre, w: W + 2 * sangre, h: H + 2 * sangre } }
        : { src: f.src, x: x0 + (f.caja - f.w) / 2, y: sup + fila * lead, w: f.w, h: f.h };
      (this.pag.imagenes ??= []).push(foto);
      f.leyenda.forEach((l, j) => dibujar(this.pag, l, x0, base(fila + f.filas - f.leyenda.length + j, sup) + lead * 0.15));
    }
    poner(l: Linea) {
      dibujar(this.pag, l, this.x0, base(this.fila, this.pag.g!.sup));
      if (l.notas?.length) { if (this.resto.length) this.resto.push(...l.notas.flat()); else this.pie.notas.push(...l.notas); }
      this.fila++;
    }
    // Puts some lines, and then the notes: the ones that do not fit go on in the next column.
    echar(ls: Linea[]) {
      ls.forEach((l) => this.poner(l));
      const { pie } = this, sitio = lineasNota(this.tope - this.fila);
      let usadas = 0;
      for (let k = 0; k < pie.notas.length; k++) {
        const n = pie.notas[k];
        if (usadas + n.length <= sitio) { usadas += n.length; continue; }
        const aqui = Math.min(sitio - usadas, n.length - 2), van = aqui < 2 ? 0 : aqui;
        this.resto = [...n.slice(van), ...pie.notas.slice(k + 1).flat(), ...this.resto];
        pie.notas = [...pie.notas.slice(0, k), ...(van ? [n.slice(0, van)] : [])];
        return;
      }
    }
    // Cuántas líneas de `ls` caben desde aquí, contando el sitio que piden sus notas al pie. The last note can go on in the next column.
    caben(ls: Linea[]): { k: number; notas: number } {
      let k = 0, fijas = lineasDe(this.pie.notas), ultima = 0;
      for (const l of ls) {
        let f = fijas, u = ultima;
        if (l.notas?.length) {
          if (this.resto.length) break; // a note that is still open goes before the new ones
          f += u + lineasDe(l.notas.slice(0, -1));
          u = l.notas[l.notas.length - 1].length;
        }
        if (this.fila + k + 1 + filasNotas(f + minimo(u)) > this.tope) break;
        fijas = f; ultima = u; k++;
      }
      return { k, notas: filasNotas(fijas + minimo(ultima)) };
    }
    // A block that does not break: a row of a table or a stanza. Only one that is longer than a page breaks, between lines. `cab`: the header of the table.
    atomico(ls: Linea[], cab: Linea[] = []) {
      if (!this.pag) this.nueva();
      const otra = () => { this.seguir(); if (cab.length <= this.libres - MIN_TEXTO / 2) cab.forEach((l) => this.poner(l)); };
      if (!this.limpia && this.caben(ls).k < ls.length) otra();
      for (let resto = ls; ;) {
        const van = Math.max(1, this.caben(resto).k);
        this.echar(resto.slice(0, van));
        resto = resto.slice(van);
        if (!resto.length) return;
        otra();
      }
    }
    blanco(n: number) { if (this.pag && !this.limpia) this.fila = Math.min(this.tope, this.fila + n); }
    // Control de viudas y huérfanas: un párrafo no deja ni se lleva una sola línea. `junto`: líneas que deben caber detrás.
    bloque(ls: Linea[], junto = 0) {
      if (!this.pag) this.nueva();
      let resto = ls;
      while (resto.length) {
        const { k, notas } = this.caben(resto);
        if (k === resto.length && this.fila + k + junto + notas <= this.tope) return this.echar(resto);
        let caben = junto ? 0 : k;
        if (!junto && resto.length - caben < 2) caben = resto.length - 2;
        if (caben < 2) caben = this.limpia ? Math.min(Math.max(1, k), resto.length) : 0; // en una página vacía siempre avanza
        this.echar(resto.slice(0, caben));
        resto = resto.slice(caben);
        if (resto.length) this.seguir();
      }
    }
  }

  const cuerpo = new Flujo();
  const indice: { titulo: string; pag: Pagina; y: number; nivel: number; hondo: number }[] = [];
  let numCap = 0;
  // A place of the index of the book: a link goes to it, and the bookmarks of the PDF too.
  const anotar = (titulo: string, nivel: number, hondo: number) => {
    const y = base(cuerpo.fila) - a.cuerpo * 2;
    (cuerpo.pag.anclas ??= []).push({ id: `parte-${indice.length}`, y });
    indice.push({ titulo, pag: cuerpo.pag, y, nivel, hondo });
  };

  const abrir = (titulo: string, rotulo: string, nivel: number, hondo = 0) => {
    cuerpo.capitulo = titulo || rotulo; // sale en la cabecera si se eligió «título y capítulo»
    if (a.capitulo !== "seguido" || !cuerpo.pag || empieza) cuerpo.empezar(a.capitulo === "impar" ? "impar" : "siguiente", { apertura: true });
    else { cuerpo.blanco(2); if (cuerpo.libres < 8) cuerpo.nueva({ apertura: true }); }
    const arriba = cuerpo.fila === 0;
    if (arriba) cuerpo.fila = Math.min(a.hundido, g.N - 6);
    anotar([rotulo, titulo].filter(Boolean).join(". "), nivel, hondo);
    const centro: OpPar = { alinear: "centro", ...(arriba ? { caja: g.total } : {}) };
    if (rotulo) cuerpo.bloque(parrafo(plano(rotulo.toUpperCase()), { ...centro, size: manuscrito ? a.cuerpo : a.cuerpo * 0.9 }), 2);
    if (titulo) { if (rotulo && !manuscrito) cuerpo.blanco(1); cuerpo.bloque(parrafo(plano(titulo), { ...centro, size: manuscrito ? a.cuerpo : a.cuerpo * 1.55 }), 2); }
    cuerpo.blanco(manuscrito ? 1 : 3);
    if (arriba && g.cols === 2 && !cuerpo.col) cuerpo.cima = cuerpo.fila; // the two columns start under the title
  };
  const subtitulo = (trozos: Trozo[]) => {
    cuerpo.blanco(1);
    cuerpo.bloque(parrafo(trozos.map((r) => ({ ...r, f: "b" as Estilo })), { alinear: "centro", size: a.cuerpo * 1.1 }), 2);
    cuerpo.blanco(1);
  };

  const separador = () => {
    cuerpo.blanco(1);
    cuerpo.bloque(parrafo(plano(a.separador), { alinear: "centro" }), 2);
    cuerpo.blanco(1);
  };

  // Courier has only the letters of the west: a code with other letters has the font of the book.
  let alFinal: { titulo: string; notas: Trozo[][] }[] = []; // the notes that are not at the foot of the page, by chapter
  const enCourier = (s: string) => [...s].every((c) => letraDe(familia, "c").tiene(c.codePointAt(0)!));
  const trozo = (r: Run, f?: Estilo): Trozo => {
    const estilo: Letra = r.cod && r.t !== "\n" && enCourier(r.t) ? "c" : f ?? ((r.b ? (r.i ? "bi" : "b") : r.i ? "i" : "r") as Estilo);
    if (r.nota === undefined) return { s: r.t, f: estilo, k: 1, ...(r.u ? { u: true } : {}), ...(r.s ? { tacha: true } : {}), ...(r.href ? { href: r.href } : {}), ...(r.idx ? { idx: r.idx } : {}) };
    const n = String(++numNota), id = ++todasNotas, llamada: Trozo = { s: n, f: "r", k: 0.62, alza: 0.36, href: `#nota-${id}`, ancla: `llamada-${id}` };
    const lineas = (s: string, f?: Estilo) => s.split("\n").flatMap((x, i) => [...(i ? plano("\n") : []), ...plano(x, f)]);
    const texto: Trozo[] = [{ s: `${n}.`, f: "r", k: 1, href: `#llamada-${id}`, ancla: `nota-${id}` }, ...plano(" "), ...trozosNota(r.nota).flatMap((x) => lineas(x.t, x.i ? "i" : "r"))];
    if (a.notas === "pie") return { ...llamada, nota: parrafo(texto, { size: cuerpoNota, alinear: justificar ? "just" : "izq" }) };
    alFinal[alFinal.length - 1]?.notas.push(texto);
    return llamada;
  };
  // The notes of a chapter after its text, or all of them at the end of the book (MAQ-01).
  const ponerNotas = () => {
    const grupos = alFinal.filter((x) => x.notas.length);
    alFinal = [];
    if (a.notas === "final" && grupos.length) abrir(L.notas, "", 1);
    for (const x of grupos) {
      subtitulo(plano(a.notas === "final" ? x.titulo : L.notas));
      for (const n of x.notas) cuerpo.bloque(parrafo(n, { size: manuscrito ? a.cuerpo : a.cuerpo * 0.88, izq: a.cuerpo * 1.5, sangria: -a.cuerpo * 1.5 }));
    }
  };

  // An image with its caption (MAQ-05). It is never higher than the text box, unless it is a full page without a caption: that one covers the paper.
  function ilustracion(i: NonNullable<Block["img"]>) {
    const nombre = (i.alt || i.pie || i.src.slice(0, 22)).slice(0, 60);
    if (!JPEG.test(i.src)) return fallo("imagen", nombre);
    const plena = i.tam === "pagina", caja = plena || i.tam === "ancho" ? g.total : g.ancho;
    const leyenda = i.pie ? parrafo(plano(i.pie, "i"), { alinear: "centro", size: manuscrito ? a.cuerpo : a.cuerpo * 0.85, caja }) : [];
    let w = plena ? caja : (caja * i.ancho) / 100, h = (w * i.h) / i.w;
    if (plena && !leyenda.length) { const sangre = 2 * a.cubSangrado * PT, k = Math.max((W + sangre) / i.w, (H + sangre) / i.h); w = i.w * k; h = i.h * k; }
    else { const max = (g.N - 2 - leyenda.length) * lead; if (h > max) { w *= max / h; h = max; } }
    if (i.w / (w / 72) < PPP) fallo("pobre", nombre);
    // shortcut: with two columns, an image as wide as the box always goes to the top of a page, change it when a design needs the two texts around it
    const donde = plena ? "pagina" : i.donde ?? (g.cols === 2 && i.tam === "ancho" ? "arriba" : "aqui");
    const f: Figura = { src: i.src, w, h, filas: Math.ceil(h / lead) + leyenda.length, leyenda, caja, donde };
    if (!cuerpo.pag) cuerpo.nueva();
    const suelta = donde !== "aqui" && (g.cols === 1 || caja === g.total);
    if (suelta && !(donde === "arriba" && cuerpo.limpia && !cuerpo.col && !cuerpo.resto.length)) {
      if (donde === "abajo" && g.cols === 1 && !cuerpo.espera.length && !cuerpo.resto.length && cuerpo.libres >= f.filas + 1 + MIN_TEXTO / 2) { cuerpo.espera.push(f); cuerpo.colocar(); }
      else cuerpo.espera.push(f);
      return;
    }
    cuerpo.blanco(1);
    while (cuerpo.libres < f.filas && !(cuerpo.limpia && !cuerpo.pie.notas.length)) cuerpo.seguir();
    cuerpo.figura(f, cuerpo.fila, cuerpo.x0);
    cuerpo.fila += f.filas;
    if (caja > g.ancho) cuerpo.cima = Math.min(cuerpo.fila + 1, g.N);
    cuerpo.blanco(1);
  }

  // A table (MAQ-02): the width of a column comes from its text. There is a line at the top, one under the header and one at the end. The header
  // is on each page. A row breaks only if it is longer than a page.
  function tabla(filas: NonNullable<Block["filas"]>) {
    const { celdas, cols } = rejilla(filas), margen = a.cuerpo * 0.3, ceros = () => Array.from({ length: cols }, () => 0);
    let size = manuscrito ? a.cuerpo : a.cuerpo * 0.88;
    const textos = celdas.map((c) => cubrir(enLinea(c.bloques).map((r) => trozo(r, c.cab ? (r.i ? "bi" : "b") : undefined))));
    // The least width of a cell is its longest word. The most is its text in one line.
    const esp = familia.r.ancho(" ") * size, min = ceros(), max = ceros(), suma = (xs: number[], c = 0, n = cols) => xs.slice(c, c + n).reduce((x, y) => x + y, 0);
    const medidas = textos.map((ts) => {
      let menos = 0, mas = 0, w = 0;
      for (const p of piezas(ts, size)) { menos = Math.max(menos, p.w); w += p.w; mas = Math.max(mas, w); w = p.fin === "salto" ? 0 : w + (p.fin === "espacio" ? esp : 0); }
      return [menos + 2 * margen, mas + 2 * margen + 0.1];
    });
    for (const ancha of [false, true]) celdas.forEach((c, k) => { // first the cells of one column, and then the ones that cover more
      if (c.cs > 1 === ancha) [min, max].forEach((xs, q) => { const falta = medidas[k][q] - suma(xs, c.col, c.cs); if (falta > 0) for (let n = 0; n < c.cs; n++) xs[c.col + n] += falta / c.cs; });
    });
    let sMin = suma(min);
    const sMax = suma(max);
    if (sMin > g.ancho) { const k = Math.max(0.7, g.ancho / sMin); size *= k; min.forEach((x, n) => { min[n] = x * k; max[n] *= k; }); sMin *= k; }
    const anchos = sMax <= g.ancho ? max.map((x) => (x * g.ancho) / sMax) : sMin >= g.ancho ? min.map((x) => (x * g.ancho) / sMin) : min.map((x, n) => x + ((g.ancho - sMin) * (max[n] - x)) / (suma(max) - sMin));
    const puestas = celdas.map((c, k) => parrafo(textos[k], { size, alinear: "izq", caja: suma(anchos, c.col, c.cs) - margen * 2 }));
    // The height of each row, in lines. A cell of more than one row makes its last row higher if necessary.
    const altos = filas.map(() => 1);
    for (const alta of [false, true]) celdas.forEach((c, k) => { if (c.rs > 1 === alta) altos[c.fila + c.rs - 1] += Math.max(0, puestas[k].length - altos.slice(c.fila, c.fila + c.rs).reduce((x, y) => x + y, 0)); });
    const desde = altos.map((_, n) => altos.slice(0, n).reduce((x, y) => x + y, 0)), lineas: Linea[] = Array.from({ length: altos.reduce((x, y) => x + y, 0) }, () => ({ textos: [], notas: [], reglas: [], enlaces: [], idx: [], anclas: [] }));
    celdas.forEach((c, k) => puestas[k].forEach((l, j) => {
      const d = lineas[desde[c.fila] + j], x = suma(anchos, 0, c.col) + margen, mover = <T extends { x: number }>(xs: T[] = []) => xs.map((t) => ({ ...t, x: t.x + x }));
      d.textos.push(...mover(l.textos)); d.reglas!.push(...mover(l.reglas)); d.enlaces!.push(...mover(l.enlaces));
      d.notas!.push(...(l.notas ?? [])); d.idx!.push(...(l.idx ?? [])); d.anclas!.push(...(l.anclas ?? []));
    }));
    // The rows that one cell joins do not go to different pages.
    const grupos: [number, number][] = [];
    filas.forEach((_, n) => { const fin = n + Math.max(1, ...celdas.filter((c) => c.fila === n).map((c) => c.rs)), u = grupos[grupos.length - 1]; if (u && n < u[1]) u[1] = Math.max(u[1], fin); else grupos.push([n, fin]); });
    const filete = (dy: number) => ({ x: 0, w: g.ancho, dy }), hasta = (n: number) => (n < filas.length ? desde[n] : lineas.length);
    let nCab = 0;
    while (nCab < grupos.length && filas.slice(...grupos[nCab]).every((f) => f.cab)) nCab++;
    const finCab = nCab ? hasta(grupos[nCab - 1][1]) : 0;
    lineas[0].reglas!.push(filete(-a.cuerpo * 0.95));
    if (finCab && finCab < lineas.length) lineas[finCab - 1].reglas!.push(filete(lead * 0.3));
    lineas[lineas.length - 1].reglas!.push(filete(lead * 0.3));
    const cab = nCab < grupos.length ? lineas.slice(0, finCab) : [], repetida = cab.map(({ textos: x, reglas }): Linea => ({ textos: x, reglas })), cuerpos = grupos.slice(cab.length ? nCab : 0).map(([x, y]) => lineas.slice(hasta(x), hasta(y)));
    cuerpo.blanco(1);
    if (!cuerpo.pag) cuerpo.nueva();
    const primera = [...cab, ...cuerpos[0]]; // the header is never alone at the end of a page
    if (!cuerpo.limpia && cuerpo.caben(primera).k < primera.length) cuerpo.seguir();
    cuerpo.atomico(primera, repetida);
    cuerpos.slice(1).forEach((ls) => cuerpo.atomico(ls, repetida));
    cuerpo.blanco(1);
  }

  const versos = (trozos: Trozo[]) => trozos.reduce<Trozo[][]>((vs, t) => { if (t.s === "\n") vs.push([]); else vs[vs.length - 1].push(t); return vs; }, [[]]).map((v) => (v.length ? v : plano("\n")));
  // Texto de un capítulo o escena. `abre`: es el comienzo (capitular y sin sangría).
  function texto(html: string | undefined, abre: boolean) {
    let primero = true, trasCorte = true, cita: Caja | undefined; // cita: the quote that is open
    for (const b of parseBlocks(html)) {
      const suya = b.cajas?.find((c) => c.tag === "blockquote"), dentro = b.lista ? (b.lista.nivel + 1) * a.sangria * a.cuerpo : 0;
      if (suya !== cita) { cuerpo.blanco(1); trasCorte = true; cita = suya; }
      if (b.tag === "hr") { separador(); trasCorte = true; continue; }
      if (b.tag === "salto") { if (cuerpo.pag && !cuerpo.limpia) { cuerpo.cerrar(); cuerpo.nueva(); } trasCorte = true; continue; }
      if (b.img) { ilustracion(b.img); trasCorte = true; continue; }
      if (b.filas) { if (b.filas.length) tabla(b.filas); trasCorte = true; continue; }
      if (!b.runs.some((r) => r.t.trim() || r.nota !== undefined)) { if (poesia) cuerpo.blanco(1); continue; }
      const trozos = b.runs.map((r) => trozo(r));
      if (/^h\d$/.test(b.tag)) { subtitulo(trozos); trasCorte = true; continue; }
      const sangria = a.sangria * a.cuerpo;
      if (b.tag === "pre") { // each space at the start of a line counts
        const lineas = b.runs.map((r) => ({ ...trozo(r), s: r.t === "\n" ? r.t : r.t.replace(/\t/g, "    ").replace(/^ +| {2,}/g, (x) => "\u00a0".repeat(x.length)) }));
        cuerpo.blanco(1);
        cuerpo.bloque(parrafo(lineas, { izq: dentro, alinear: "izq", size: manuscrito ? a.cuerpo : a.cuerpo * 0.88 }));
        cuerpo.blanco(1);
        trasCorte = true;
        continue;
      }
      if (cita) { cuerpo.bloque(parrafo([...(b.tag === "li" ? plano(vineta(b)) : []), ...trozos], { izq: sangria * 1.5 + dentro, der: sangria * 1.5, size: manuscrito ? a.cuerpo : a.cuerpo * 0.93 })); continue; }
      if (b.ref) { cuerpo.bloque(parrafo(trozos, { izq: a.cuerpo * 2, sangria: -a.cuerpo * 2, alinear: "izq" })); primero = trasCorte = false; continue; }
      if (b.lista) cuerpo.bloque(parrafo([...(b.tag === "li" ? plano(vineta(b)) : []), ...trozos], { izq: dentro }));
      else {
        const apertura = abre && primero;
        // A verse that does not fit goes on with an indent, and a stanza does not break if it fits on the next page (MAQ-12).
        if (poesia) { cuerpo.atomico(versos(trozos).flatMap((v) => parrafo(v, { izq: a.cuerpo * 2, sangria: -a.cuerpo * 2, alinear: "izq" }))); cuerpo.blanco(1); }
        else cuerpo.bloque(parrafo(trozos, { sangria: trasCorte && !manuscrito ? 0 : sangria, capitular: apertura && a.capitular, versalitas: apertura && a.versalitas }));
      }
      primero = false;
      trasCorte = false;
    }
    if (cita) cuerpo.blanco(1);
  }

  const etiquetas = new RegExp(`^(${["cap[ií]tulo", "chapter", "chapitre", "kapitel", "capitolo", L.cap.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")].join("|")})\\s*(\\d+|[ivxlc]+)(?![\\p{L}\\d])\\s*[:.—–-]?\\s*`, "iu");
  function recorrer(n: Node, i: number, hondo = 0) {
    nodo = n.id;
    const s = secciones.get(n.id);
    if (s) { cuerpo.cerrar(); empieza = s; maestra = maestras.get(s.maestra) ?? principal; g = geometria(maestra); cuenta = s.folio; }
    if (esObra(n.kind) && n !== obra) { // un libro dentro de una saga: su portadilla
      cuerpo.obra = n.title; cuerpo.capitulo = cuerpo.parte = ""; numCap = 0; numNota = 0;
      cuerpo.recto({ sinAdornos: true });
      cuerpo.fila = Math.floor(g.N * 0.3);
      anotar(n.title, 0, hondo++);
      cuerpo.bloque(parrafo(plano(n.title), { alinear: "centro", size: a.cuerpo * 1.9 }));
    } else if (n.kind === "part" || n.kind === "act") {
      cuerpo.capitulo = ""; cuerpo.parte = n.title;
      cuerpo.recto({ sinAdornos: true });
      cuerpo.fila = Math.floor(g.N * 0.3);
      anotar(n.title, 0, hondo++);
      cuerpo.bloque(parrafo(plano(n.title.toUpperCase()), { alinear: "centro", size: a.cuerpo * 1.4 }));
    } else if (n.kind === "chapter") {
      const lista = esBibliografia(n);
      if (!lista) numCap++;
      numNota = 0; // las notas se numeran por capítulo
      const rotulo = a.numerar && !poesia && !lista ? `${L.cap} ${numCap}` : "";
      // «Capítulo 1: La llegada» con numeración: el rótulo ya dice el número, no se repite.
      const titulo = rotulo ? n.title.trim().replace(etiquetas, "") : n.title;
      abrir(a.titulos ? titulo : "", rotulo, 1, hondo);
      alFinal.push({ titulo: [rotulo, titulo].filter(Boolean).join(". "), notas: [] });
      texto(n.content, !lista);
      if (a.notas === "capitulo") ponerNotas();
    } else if (n.kind === "scene") {
      if (!cuerpo.pag) cuerpo.nueva();
      if (!alFinal.length) alFinal.push({ titulo: n.title, notas: [] });
      if (i > 0) separador();
      texto(n.content, i === 0);
    } else if (conTexto(n.kind)) texto(n.content, true);
    n.children.forEach((c, k) => recorrer(c, k, hondo));
  }
  cuerpo.obra = obra.title;
  if (esContenedor(obra.kind) || obra.kind === "blank" || esObra(obra.kind)) obra.children.forEach((c, k) => recorrer(c, k));
  else recorrer(obra, 0); // se maqueta una sola parte o capítulo
  nodo = "";
  ponerNotas();

  // Final: glosario, agradecimientos y sobre el autor.
  for (const f of finales(a, lang)) {
    abrir(f.titulo, "", 1);
    if (f.terminos) for (const [t, d] of f.terminos) cuerpo.bloque(parrafo([...plano(t, "b"), ...plano(`: ${d}`)], { izq: a.cuerpo * 1.5, sangria: -a.cuerpo * 1.5 }));
    else f.parrafos.forEach((p, i) => cuerpo.bloque(parrafo(plano(p), { sangria: i ? a.sangria * a.cuerpo : 0 })));
  }
  cuerpo.cerrar();
  const numerar = () => { let n = 0; for (const p of cuerpo.paginas) p.folio = n = p.reinicia ? 1 : n + 1; };
  numerar();
  if (a.analitico) analitico();
  if (!cuerpo.paginas.length) cuerpo.nueva();
  cuerpo.cerrar();
  numerar();

  // The index of names and subjects (MAQ-10): two columns, with the pages of each entry. «faro!historia» is the entry «historia» of «faro».
  function analitico() {
    const orden = new Intl.Collator(lang || "es", { sensitivity: "base", numeric: true }), entradas = new Map<string, number[]>();
    cuerpo.paginas.forEach((p, k) => p.idx?.forEach((x) => { const id = entradaDe(x); if (id && folioDe(p)) entradas.set(id, [...(entradas.get(id) ?? []), k]); }));
    if (!entradas.size) return;
    const claves = ordenarEntradas(entradas.keys(), lang);
    maestra = { ...principal, columnas: 2 }; g = geometria(maestra); cuenta = undefined;
    abrir(L.analitico, "", 1);
    let letra = "";
    for (const c of claves) {
      const ps = entradas.get(c.join("!")) ?? [], tramos: [number, number][] = [];
      for (const k of ps) { const u = tramos[tramos.length - 1], q = cuerpo.paginas[k]; if (u && u[1] === k - 1 && !q.reinicia && q.cuenta === cuerpo.paginas[k - 1].cuenta) u[1] = k; else tramos.push([k, k]); }
      const suya = c[0][0].toLocaleUpperCase(), izq = (c.length + 1) * a.cuerpo;
      if (letra && c.length === 1 && orden.compare(letra, suya)) cuerpo.blanco(1);
      letra = suya;
      const pagina = (k: number): Trozo => { const p = cuerpo.paginas[k], id = `pagina-${k}`; if (!p.anclas?.some((x) => x.id === id)) (p.anclas ??= []).push({ id, y: 0 }); return { s: folioDe(p), f: "r", k: 1, href: `#${id}` }; };
      cuerpo.bloque(parrafo([...plano(c[c.length - 1]), ...tramos.flatMap(([x, y]) => [...plano(", "), pagina(x), ...(y > x ? [...plano("-"), pagina(y)] : [])])], { izq, sangria: (c.length - 1) * a.cuerpo - izq, alinear: "izq", size: manuscrito ? a.cuerpo : a.cuerpo * 0.88 }));
    }
  }

  // Notas al pie: en la base de la caja de texto, bajo un filete corto. The line is longer over a note that started on another page.
  cuerpo.paginas.forEach((p, i) => {
    const { sup, N, ancho, ext, int } = p.g!;
    p.pie?.forEach((c, col) => {
      const lineas = c.notas.flat(), x0 = (i % 2 === 1 ? ext : int) + col * (ancho + calle), ini = sup + (N - (p.fondo ?? 0)) * lead - lineas.length * leadNota;
      if (!lineas.length) return;
      (p.rects ??= []).push({ x: x0, y: ini - lead * 0.25, w: ancho * (c.sigue ? 0.6 : 0.25), h: 0.5, color: "#000000" });
      lineas.forEach((l, j) => dibujar(p, l, x0, ini + j * leadNota + cuerpoNota * 0.85, cuerpoNota));
    });
    delete p.pie;
    // No text goes out of the text box without a warning (MAQ-11).
    const fuera = p.textos.find((t) => t.y > sup + N * lead + a.cuerpo * 0.5 || t.y < 0);
    if (fuera) fallos.push({ que: "fuera", dato: fuera.s, ...(p.nodo ? { nodo: p.nodo } : {}) });
  });

  // ---------- Preliminares ----------
  maestra = principal; g = geometria(principal); cuenta = a.folioPre === "romano" ? "romano" : undefined;
  const pre = new Flujo(), { N, ancho } = g;
  const autor = obra.meta?.author ?? "";
  const centrado = (t: string, o: OpPar = {}, f: Estilo = "r") => t.split("\n").forEach((x) => (x.trim() ? pre.bloque(parrafo(plano(x.trim(), f), { alinear: "centro", ...o })) : pre.blanco(1)));
  if (a.imagen && obra.meta?.cover?.startsWith("data:image/jpeg")) {
    const cw = obra.meta.cw || 600, ch = obra.meta.ch || 900, s = Math.min(W / cw, H / ch);
    pre.recto({ sinAdornos: true, imagenes: [{ src: obra.meta.cover, x: (W - cw * s) / 2, y: (H - ch * s) / 2, w: cw * s, h: ch * s }] });
  }
  const palabras = (function contar(n: Node): number { return countWords(n.content) + n.children.reduce((s, c) => s + contar(c), 0); })(obra);
  if (manuscrito && a.portada) {
    pre.recto({ sinAdornos: true });
    const aprox = `${L.aprox} ${Math.max(100, Math.round(palabras / 100) * 100).toLocaleString(lang)} ${L.palabras}`;
    pre.bloque(parrafo(plano(autor), { alinear: "izq" }));
    pre.fila = 0;
    pre.bloque(parrafo(plano(aprox), { alinear: "der" }));
    pre.fila = Math.floor(N * 0.4);
    centrado(obra.title.toUpperCase());
    if (autor) centrado(`${L.por} ${autor}`);
  } else {
    if (a.anteportada) { pre.recto({ sinAdornos: true }); pre.fila = Math.floor(N * 0.28); centrado(obra.title, { size: a.cuerpo * 1.4 }); }
    if (a.portada) {
      pre.recto({ sinAdornos: true });
      pre.fila = Math.floor(N * 0.2);
      centrado(obra.title, { size: a.cuerpo * 2.2 });
      if (a.subtitulo) { pre.blanco(1); centrado(a.subtitulo, { size: a.cuerpo * 1.2 }, "i"); }
      if (autor) { pre.blanco(3); centrado(autor, { size: a.cuerpo * 1.3 }); }
      const editorial = a.editorial || obra.meta?.editorial;
      if (editorial) { pre.fila = Math.max(pre.fila, N - 2); centrado(editorial); }
    }
    if (a.creditos) { // al dorso de la portada, al pie
      pre.nueva({ sinAdornos: true });
      const ls = creditos(obra, a, lang).flatMap((x) => (x.trim() ? parrafo(plano(x.trim()), { alinear: "izq", size: a.cuerpo * 0.82 }) : [{ textos: [] }]));
      pre.fila = Math.max(0, N - ls.length);
      pre.bloque(ls);
    }
  }
  if (a.dedicatoria.trim()) { pre.recto({ sinAdornos: true }); pre.fila = Math.floor(N * 0.25); centrado(a.dedicatoria.trim(), {}, "i"); }
  if (a.epigrafe.trim()) { pre.recto({ sinAdornos: true }); pre.fila = Math.floor(N * 0.25); a.epigrafe.trim().split("\n").forEach((x) => pre.bloque(parrafo(plano(x, "i"), { alinear: "der", izq: ancho * 0.25 }))); }
  if (a.indice && indice.length) {
    pre.recto({ sinAdornos: a.folioPre === "sin", apertura: true });
    pre.fila = 2;
    centrado(L.indice, { size: a.cuerpo * 1.4 });
    pre.blanco(2);
    indice.forEach((e, k) => {
      const num = folioDe(e.pag), wn = familia.r.ancho(num) * a.cuerpo;
      const ls = parrafo(plano(e.titulo, e.nivel ? "r" : "b"), { alinear: "izq", der: wn + a.cuerpo, izq: e.nivel ? a.cuerpo : 0 });
      ls[ls.length - 1].textos.push({ x: ancho - wn, s: num, f: "r", size: a.cuerpo });
      ls.forEach((l) => { l.enlaces = [{ x: 0, w: ancho, href: `#parte-${k}` }]; });
      pre.bloque(ls);
    });
  }
  if (!manuscrito && pre.paginas.length % 2) pre.nueva({ sinAdornos: true }); // el texto empieza en página derecha
  if (a.folioPre === "romano") pre.paginas.forEach((p, i) => (p.folio = i + 1));
  const paginas = [...pre.paginas, ...cuerpo.paginas];
  if (a.par && paginas.length % 2) paginas.push({ textos: [], sinAdornos: true });

  // ---------- Cabeceras y folios ----------
  const apellido = autor.trim().split(/\s+/).pop() ?? "";
  paginas.forEach((p, i) => {
    if (p.sinAdornos || !p.folio || (!p.textos.length && !p.imagenes)) return;
    const verso = i % 2 === 1, { int, ext, sup, total } = p.g!, inf = (p.maestra!.margenes?.inf ?? a.inf) * PT, izq = verso ? ext : int, suya = verso ? p.maestra!.izq : p.maestra!.der;
    const titulo = p.obra || obra.title, size = manuscrito ? a.cuerpo : a.cuerpo * 0.85, folio = folioDe(p);
    const campos: Record<string, string> = { obra: titulo, OBRA: titulo.toUpperCase().slice(0, 30), autor: autor || titulo, apellido, parte: p.parte ?? "", capitulo: p.capitulo || titulo };
    const poner = (banda: Banda, y: number) => banda.forEach((plantilla, k) => {
      // The page number is upright and the rest is in italics. An empty field does not leave its sign.
      const s = plantilla.replace(/\{(\w+)\}/g, (_, q: string) => (q === "folio" ? (folio ? "\u0001" : "") : campos[q] ?? "")).replace(/^[\s/·|—–-]+|[\s/·|—–-]+$/g, "");
      if (!s) return;
      const f: Estilo = manuscrito ? "r" : "i", tope = total * (banda.every((x, q) => q === k || !x || x === "{folio}") ? 0.85 : 0.42);
      let trozos: Trozo[] = s.split(/(\u0001)/).filter(Boolean).map((x) => ({ s: x === "\u0001" ? folio : x, f: x === "\u0001" ? "r" : f, k: 1 }));
      if (manuscrito) trozos = plano(trozos.map((t) => t.s).join(""));
      const largo = () => trozos.reduce((w, t) => w + letraDe(familia, t.f).ancho(t.s) * size, 0), t = trozos.reduce((x, y) => (y.s.length > x.s.length ? y : x));
      while (t.s.length > 4 && largo() > tope) t.s = t.s.slice(0, -2).trimEnd() + "…";
      trozos = cubrir(trozos);
      const w = largo();
      let x = izq + (k === 0 ? 0 : k === 1 ? (total - w) / 2 : total - w);
      for (const u of trozos) { const an = medir(u, size); p.textos.push({ x, y, s: u.s, f: u.f, size }); x += an; }
    });
    const arriba = sup * (manuscrito ? 0.5 : 0.6), abajo = H - inf * 0.4, conFolio = (b: Banda) => b.some((x) => x.includes("{folio}"));
    if (p.apertura && !manuscrito) { poner(conFolio(suya.cabeza) && !conFolio(suya.pie) ? ["", "{folio}", ""] : suya.pie, abajo); return; } // the first page of a chapter has no header
    poner(suya.cabeza, arriba);
    poner(suya.pie, abajo);
  });

  const donde = new Map(paginas.map((p, i) => [p, i])), cuantas = (que: Fallo["que"]) => fallos.filter((x) => x.que === que).length;
  return { w: W, h: H, paginas, faltan: [...faltan], sobran: cuantas("larga"), lineas: N, palabras, pobres: cuantas("pobre"), indice: indice.map(({ titulo, nivel, hondo, pag, y }) => ({ titulo, nivel, hondo, y, pagina: donde.get(pag)! })), fallos };
}
