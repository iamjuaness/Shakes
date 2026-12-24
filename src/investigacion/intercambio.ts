// Import and export of sources (INV-02): BibTeX, RIS and CSL-JSON, and the answer of Crossref for one DOI. Pure, but for `buscarDoi`.
// The files come from Zotero, Mendeley, JabRef or a journal. What Shakes does not have as a field is not kept.
// Test: node src/investigacion/intercambio.test.ts
import { doiDe, partesFecha, sanearFuente, type Autor, type Fuente, type Rol, type TipoFuente } from "./fuentes.ts";

export const FORMATOS = ["bib", "ris", "json"] as const;
export type FormatoFuentes = (typeof FORMATOS)[number];
const nuevoId = () => crypto.randomUUID();
const tope = (xs: any[]) => { if (xs.length > 20000) throw new Error("Demasiadas fuentes"); return xs; };
// A source without a title and without a person says nothing.
const utiles = (xs: Fuente[]) => xs.filter((f) => f.titulo.trim() || f.autores.length);

// ---------- Common pieces ----------
const dos = (n: number) => String(n).padStart(2, "0");
const fechaDe = (a: unknown, m?: unknown, d?: unknown) => (a === undefined || a === null || a === "" ? "" : [String(a), ...(Number(m) >= 1 && Number(m) <= 12 ? [dos(Number(m)), ...(Number(d) >= 1 && Number(d) <= 31 ? [dos(Number(d))] : [])] : [])].join("-"));
const sinEtiquetas = (s: string) => s.replace(/<\/?[a-z][^>]*>/gi, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
// «Marín, Elena» and «Elena Marín». A particle in lower case belongs to the surname: «Ludwig van Beethoven».
function persona(s: string, rol?: Rol): Autor | null {
  const x = s.replace(/\s+/g, " ").trim();
  if (!x || /^others$/i.test(x)) return null;
  const con = (apellido: string, nombre = "") => ({ apellido: apellido.trim(), ...(nombre.trim() ? { nombre: nombre.trim() } : {}), ...(rol && rol !== "autor" ? { rol } : {}) });
  if (x.includes(",")) { const p = x.split(","); return p.length > 2 ? con(`${p[0]} ${p[1].trim()}`, p.slice(2).join(",")) : con(p[0], p[1]); } // «King, Jr., Martin»
  const ps = x.split(" "), i = ps.findIndex((p, k) => k > 0 && k < ps.length - 1 && /^\p{Ll}/u.test(p)), corte = i > 0 ? i : ps.length - 1;
  return con(ps.slice(corte).join(" "), ps.slice(0, corte).join(" "));
}
const armar = (x: Partial<Fuente>): Fuente => sanearFuente(Object.fromEntries(Object.entries(x).map(([k, v]) => [k, typeof v === "string" ? v.trim() : v])), nuevoId());

// ---------- BibTeX ----------
const MES: Record<string, number> = Object.fromEntries("jan feb mar apr may jun jul aug sep oct nov dec".split(" ").map((m, i) => [m, i + 1]));
const TILDES: Record<string, string> = { "'": "\u0301", "`": "\u0300", "^": "\u0302", '"': "\u0308", "~": "\u0303", "=": "\u0304", ".": "\u0307", u: "\u0306", v: "\u030c", H: "\u030b", c: "\u0327", k: "\u0328", r: "\u030a", d: "\u0323", b: "\u0331" };
const LETRAS: Record<string, string> = { ss: "ß", ae: "æ", AE: "Æ", oe: "œ", OE: "Œ", o: "ø", O: "Ø", l: "ł", L: "Ł", aa: "å", AA: "Å", i: "ı", j: "ȷ", textendash: "–", textemdash: "—", ldots: "…", dots: "…", textquoteleft: "‘", textquoteright: "’", textquotedblleft: "“", textquotedblright: "”", guillemotleft: "«", guillemotright: "»", S: "§", copyright: "©", textregistered: "®", textordfeminine: "ª", textordmasculine: "º", textdegree: "°", textexclamdown: "¡", textquestiondown: "¿", ng: "ŋ", dh: "ð", th: "þ", DH: "Ð", TH: "Þ" };
export function deLatex(s: string): string {
  return s
    .replace(/\\(['`^"~=.]|[uvHckrdb](?![A-Za-z]))\s*(?:\{\s*(\\?[A-Za-z])\s*\}|(\\?[A-Za-z]))/g, (_, t, a, b) => (a ?? b).replace("\\", "") + TILDES[t])
    .replace(/\\([A-Za-z]+)(?:\{\}|\s+|(?![A-Za-z]))/g, (m, x) => LETRAS[x] ?? (/^(?:text\w+|emph|it|bf|em|sc|url|mbox|path)$/.test(x) ? "" : m))
    .replace(/\\([&%$#_{}])/g, "\u0001$1").replace(/[{}]/g, "").replace(/\u0001/g, "")
    .replace(/---/g, "—").replace(/--/g, "–").replace(/``/g, "“").replace(/''/g, "”").replace(/~/g, " ").replace(/\\[ ,;\\]/g, " ").replace(/\s+/g, " ").trim().normalize("NFC");
}
interface Entrada { tipo: string; clave: string; c: Record<string, string> } // the values keep their braces: they group the words of a name
export function entradasBib(s: string): Entrada[] {
  const out: Entrada[] = [], macros: Record<string, string> = {};
  let i = 0;
  const hueco = () => { while (i < s.length && /[\s,]/.test(s[i])) i++; };
  const grupo = (abre: string, cierra: string) => { // `i` is on the first sign; the braces inside can be balanced
    const ini = ++i;
    let n = 0;
    for (; i < s.length; i++) {
      if (s[i] === "\\") { i++; continue; }
      if (!n && s[i] === cierra) break;
      if (s[i] === "{" ) n++; else if (s[i] === "}") n--;
    }
    if (i >= s.length) throw new Error(`BibTeX: falta «${cierra}» para cerrar «${abre}»`);
    return s.slice(ini, i++);
  };
  const valor = (): string => {
    let v = "";
    for (;;) {
      while (/\s/.test(s[i] ?? "")) i++;
      if (s[i] === "{") v += grupo("{", "}"); else if (s[i] === '"') v += grupo('"', '"');
      else { const m = s.slice(i).match(/^[^\s,#{}()"]+/); if (!m) return v; i += m[0].length; v += macros[m[0].toLowerCase()] ?? m[0]; }
      while (/\s/.test(s[i] ?? "")) i++;
      if (s[i] !== "#") return v;
      i++;
    }
  };
  while ((i = s.indexOf("@", i)) >= 0) {
    const m = s.slice(i).match(/^@\s*([A-Za-z]+)\s*([{(])/);
    if (!m) { i++; continue; }
    const tipo = m[1].toLowerCase(), cierra = m[2] === "{" ? "}" : ")";
    i += m[0].length - 1;
    if (tipo === "comment" || tipo === "preamble") { grupo(m[2], cierra); continue; }
    i++;
    let clave = "";
    if (tipo !== "string") { clave = s.slice(i).match(/^\s*([^,\s})]*)/)![1]; i = s.indexOf(clave, i) + clave.length; }
    const c: Record<string, string> = {};
    for (;;) {
      hueco();
      if (i >= s.length) throw new Error(`BibTeX: la entrada «${clave}» no se cierra`);
      if (s[i] === cierra) { i++; break; }
      const k = s.slice(i).match(/^([^\s=,{}"]+)\s*=/);
      if (!k) { i++; continue; } // a stray sign
      i += k[0].length;
      c[k[1].toLowerCase()] = valor();
    }
    if (tipo === "string") Object.assign(macros, Object.fromEntries(Object.entries(c)));
    else tope(out).push({ tipo, clave, c });
  }
  return out;
}
const DE_BIB: Record<string, TipoFuente> = { book: "libro", booklet: "libro", mvbook: "libro", collection: "libro", proceedings: "libro", manual: "libro", inbook: "capitulo", incollection: "capitulo", inproceedings: "capitulo", conference: "capitulo", article: "articulo", online: "web", electronic: "web", www: "web", phdthesis: "tesis", mastersthesis: "tesis", thesis: "tesis", video: "audiovisual", movie: "audiovisual", audio: "audiovisual", music: "audiovisual" };
// The names, one for each « and » that is not inside braces. A name inside braces is an institution.
function nombresBib(s = "", rol?: Rol): Autor[] {
  const partes: string[] = [""];
  let n = 0;
  for (const tok of s.split(/(\\.|[{}]|\s+and\s+)/)) {
    if (tok === "{") n++; else if (tok === "}") n--;
    if (!n && /^\s+and\s+$/.test(tok)) partes.push(""); else partes[partes.length - 1] += tok;
  }
  return partes.flatMap((p) => (/^\{(?!\\).*\}$/s.test(p.trim()) && !/^\{[^{}]*\}.*\{[^{}]*\}$/s.test(p.trim()) ? [{ apellido: deLatex(p), ...(rol && rol !== "autor" ? { rol } : {}) }] : [persona(deLatex(p), rol)].filter((x): x is Autor => !!x)));
}
export function leerBibtex(s: string): Fuente[] {
  return utiles(entradasBib(s).map(({ tipo, c }) => {
    const g = (...ks: string[]) => deLatex(ks.map((k) => c[k]).find((x) => x?.trim()) ?? ""), url = (c.url ?? c.howpublished?.match(/https?:\/\/[^\s{}]+/)?.[0] ?? "").replace(/\\([&%$#_~])/g, "$1").replace(/[{}]/g, "").replace(/^\\url/, "");
    const [a, m, d] = (g("date") || g("year")).split("-"), mes = MES[g("month").slice(0, 3).toLowerCase()] ?? Number(g("month"));
    const t: TipoFuente = /^newspaper/i.test(g("entrysubtype", "type")) ? "prensa" : DE_BIB[tipo] ?? (url ? "web" : "otro"), titulo = [g("title"), g("subtitle")].filter(Boolean).join(": ");
    return armar({
      tipo: t, titulo, autores: [...nombresBib(c.author), ...nombresBib(c.editor, "editor"), ...nombresBib(c.translator, "traductor")],
      contenedor: g("booktitle", "journaltitle", "journal", "maintitle", ...(t === "web" || t === "audiovisual" ? ["organization"] : [])), editorial: g("publisher", "institution", "school", ...(t === "web" || t === "audiovisual" ? [] : ["organization"])), lugar: g("location", "address"),
      edicion: g("edition"), fecha: m ? fechaDe(a, m, d) : fechaDe(a, mes, g("day")), volumen: g("volume"), numero: g("number", "issue"), paginas: g("pages"), doi: doiDe(g("doi")) || g("doi"), isbn: g("isbn"), url, consultado: g("urldate"), idioma: g("langid", "language"),
      etiquetas: g("keywords").split(/[,;]/).map((x) => x.trim()).filter(Boolean),
    });
  }));
}
const aLatex = (s: string) => s.replace(/[\\{}]/g, "").replace(/[&%$#_]/g, "\\$&");
const A_BIB: Record<TipoFuente, string> = { libro: "book", capitulo: "incollection", articulo: "article", web: "online", tesis: "thesis", prensa: "article", audiovisual: "video", otro: "misc" };
const quien = (a: Autor) => (a.nombre ? `${aLatex(a.apellido)}, ${aLatex(a.nombre)}` : `{${aLatex(a.apellido)}}`);
const simple = (s: string) => s.normalize("NFD").replace(/[^A-Za-z0-9]/g, "").toLowerCase();
export function escribirBibtex(fs: Fuente[]): string {
  const claves = new Set<string>();
  return fs.map((f) => {
    const raiz = (simple(f.autores[0]?.apellido ?? "") || simple(f.titulo.split(/\s+/).find((x) => x.length > 3) ?? "") || "fuente") + simple(partesFecha(f.fecha).a);
    let clave = raiz;
    for (let i = 1; claves.has(clave); i++) clave = `${raiz}${i > 25 ? i : String.fromCharCode(97 + i)}`;
    claves.add(clave);
    const de = (rol: Rol) => f.autores.filter((a) => (a.rol ?? "autor") === rol && a.apellido.trim()).map(quien).join(" and "), casa = f.tipo === "tesis" ? "institution" : "publisher";
    const campos: [string, string | undefined][] = [
      ["author", de("autor")], ["editor", de("editor")], ["translator", de("traductor")], ["title", f.titulo && `{${aLatex(f.titulo)}}`], [f.tipo === "capitulo" ? "booktitle" : f.tipo === "articulo" || f.tipo === "prensa" ? "journaltitle" : f.tipo === "web" || f.tipo === "audiovisual" ? "organization" : "maintitle", f.contenedor && aLatex(f.contenedor)],
      ["entrysubtype", f.tipo === "prensa" ? "newspaper" : ""], ["type", f.tipo === "tesis" ? "thesis" : ""], [casa, f.editorial && aLatex(f.editorial)], ["location", f.lugar && aLatex(f.lugar)], ["edition", f.edicion && aLatex(f.edicion)], ["date", f.fecha && aLatex(f.fecha)], ["volume", f.volumen && aLatex(f.volumen)], ["number", f.numero && aLatex(f.numero)],
      ["pages", f.paginas && aLatex(f.paginas).replace(/(\d)\s*[-–—]+\s*(?=\d)/g, "$1--")], ["doi", f.doi], ["isbn", f.isbn], ["url", f.url], ["urldate", f.consultado], ["langid", f.idioma], ["keywords", f.etiquetas?.map(aLatex).join(", ")],
    ];
    return `@${A_BIB[f.tipo]}{${clave},\n${campos.filter(([, v]) => v).map(([k, v]) => `  ${k} = {${v}}`).join(",\n")}\n}\n`;
  }).join("\n");
}

// ---------- RIS ----------
const DE_RIS: Record<string, TipoFuente> = { BOOK: "libro", EDBOOK: "libro", EBOOK: "libro", CHAP: "capitulo", ECHAP: "capitulo", CONF: "capitulo", CPAPER: "capitulo", JOUR: "articulo", EJOUR: "articulo", MGZN: "articulo", JFULL: "articulo", ELEC: "web", BLOG: "web", ICOMM: "web", THES: "tesis", NEWS: "prensa", VIDEO: "audiovisual", MPCT: "audiovisual", SOUND: "audiovisual", MUSIC: "audiovisual", ADVS: "audiovisual" };
const A_RIS: Record<TipoFuente, string> = { libro: "BOOK", capitulo: "CHAP", articulo: "JOUR", web: "ELEC", tesis: "THES", prensa: "NEWS", audiovisual: "VIDEO", otro: "GEN" };
export function leerRis(s: string): Fuente[] {
  const out: Record<string, string[]>[] = [];
  let r: Record<string, string[]> | null = null, ultima = "";
  for (const linea of s.replace(/^\ufeff/, "").split(/\r\n?|\n/)) {
    const m = linea.match(/^\s*([A-Z][A-Z0-9])\s{1,2}-(?:\s(.*))?$/);
    if (!m) { if (r && ultima && linea.trim()) r[ultima][r[ultima].length - 1] += " " + linea.trim(); continue; }
    const [, k, v = ""] = m;
    if (k === "TY") { r = { TY: [v.trim()] }; tope(out).push(r); ultima = ""; continue; }
    if (k === "ER") { r = null; ultima = ""; continue; }
    if (r) { (r[k] ??= []).push(v.trim()); ultima = k; }
  }
  const fecha = (x = "") => { const [a, m, d] = x.split(/[/-]/); return fechaDe(a?.trim(), m, d); };
  return utiles(out.map((e) => {
    const g = (...ks: string[]) => ks.map((k) => e[k]?.find((x) => x)).find(Boolean) ?? "", t = DE_RIS[e.TY[0]?.toUpperCase()] ?? "otro", parte = t === "capitulo" || t === "articulo" || t === "prensa", sn = g("SN");
    const de = (ks: string[], rol?: Rol) => ks.flatMap((k) => e[k] ?? []).map((x) => persona(x.replace(/,\s*$/, ""), rol)).filter((x): x is Autor => !!x);
    // «Instituto del Mar» without a comma is an institution: RIS writes the surname of a person first, with a comma.
    const autores = ["AU", "A1"].flatMap((k) => e[k] ?? []).filter(Boolean).flatMap((x) => (x.includes(",") ? de2(x) : [{ apellido: x }]));
    function de2(x: string) { const p = persona(x.replace(/,\s*$/, "")); return p ? [p] : []; }
    return armar({
      tipo: t, titulo: g("TI", "T1", "CT"), autores: [...autores, ...de(parte || t === "libro" ? ["A2", "ED"] : ["ED"], "editor"), ...de(["A4"], "traductor")],
      contenedor: g("T2", "JO", "JF", "JA", "BT"), editorial: g("PB"), lugar: g("CY", "PP"), edicion: g("ET"), fecha: fecha(g("DA")).length > fecha(g("PY", "Y1")).length ? fecha(g("DA")) : fecha(g("PY", "Y1")), volumen: g("VL"), numero: g("IS"),
      paginas: [g("SP"), g("EP")].filter(Boolean).filter((x, i, xs) => !i || x !== xs[0]).join("–").replace(/-/g, "–"), doi: doiDe(g("DO", "M3")), isbn: t === "articulo" || t === "prensa" ? "" : sn, url: g("UR", "L2"), consultado: fecha(g("Y2")), idioma: g("LA"), etiquetas: (e.KW ?? []).filter(Boolean),
    });
  }));
}
export function escribirRis(fs: Fuente[]): string {
  const nombre = (a: Autor) => (a.nombre ? `${a.apellido}, ${a.nombre}` : a.apellido), fecha = (s?: string) => { const { a, m, d } = partesFecha(s); return m ? `${a}/${dos(m)}/${d ? dos(d) : ""}` : ""; };
  return fs.map((f) => {
    const [sp, ep] = (f.paginas ?? "").split(/\s*[-–—]+\s*/), filas: [string, string | undefined][] = [["TY", A_RIS[f.tipo]], ...f.autores.filter((a) => a.apellido.trim()).map((a): [string, string] => [a.rol === "editor" ? (["libro", "capitulo", "articulo", "prensa"].includes(f.tipo) ? "A2" : "ED") : a.rol === "traductor" ? "A4" : "AU", nombre(a)]),
      ["TI", f.titulo], ["T2", f.contenedor], ["PB", f.editorial], ["CY", f.lugar], ["ET", f.edicion], ["PY", partesFecha(f.fecha).a], ["DA", fecha(f.fecha)], ["VL", f.volumen], ["IS", f.numero], ["SP", sp], ["EP", ep], ["DO", f.doi], ["SN", f.isbn], ["UR", f.url], ["Y2", fecha(f.consultado) || f.consultado], ["LA", f.idioma], ...(f.etiquetas ?? []).map((x): [string, string] => ["KW", x])];
    return filas.filter(([, v]) => v).map(([k, v]) => `${k}  - ${v!.replace(/\s+/g, " ")}`).join("\r\n") + "\r\nER  - \r\n";
  }).join("\r\n");
}

// ---------- CSL-JSON, and Crossref ----------
const DE_CSL: Record<string, TipoFuente> = { book: "libro", monograph: "libro", "edited-book": "libro", "reference-book": "libro", collection: "libro", proceedings: "libro", report: "libro", chapter: "capitulo", "book-chapter": "capitulo", "book-section": "capitulo", "book-part": "capitulo", "reference-entry": "capitulo", "entry-encyclopedia": "capitulo", "entry-dictionary": "capitulo", "paper-conference": "capitulo", "proceedings-article": "capitulo", "article-journal": "articulo", "journal-article": "articulo", "article-magazine": "articulo", article: "articulo", "posted-content": "articulo", webpage: "web", "post-weblog": "web", post: "web", thesis: "tesis", dissertation: "tesis", "article-newspaper": "prensa", motion_picture: "audiovisual", broadcast: "audiovisual", song: "audiovisual", interview: "audiovisual" };
const A_CSL: Record<TipoFuente, string> = { libro: "book", capitulo: "chapter", articulo: "article-journal", web: "webpage", tesis: "thesis", prensa: "article-newspaper", audiovisual: "motion_picture", otro: "document" };
const primero = (x: unknown): string => { const v = Array.isArray(x) ? x[0] : x; return typeof v === "string" ? sinEtiquetas(v) : typeof v === "number" ? String(v) : ""; }; // Crossref gives a list where CSL has a text
const fechaCsl = (x: any): string => { const p = x?.["date-parts"]?.[0]; return Array.isArray(p) ? fechaDe(p[0], p[1], p[2]) : typeof x?.raw === "string" ? x.raw : typeof x?.literal === "string" ? x.literal : typeof x === "string" ? x : ""; };
export function deCsl(x: any): Fuente {
  const gente = (v: unknown, rol?: Rol): Autor[] => (Array.isArray(v) ? v : []).flatMap((a): Autor[] => {
    const apellido = a?.family ? [a["non-dropping-particle"], a["dropping-particle"], a.family, a.suffix].filter(Boolean).join(" ") : a?.literal ?? a?.name;
    return apellido ? [{ apellido: sinEtiquetas(String(apellido)), ...(a.given && a.family ? { nombre: sinEtiquetas(String(a.given)) } : {}), ...(rol ? { rol } : {}) }] : [];
  });
  const subtitulo = primero(x.subtitle), titulo = primero(x.title) || primero(x["title-short"]), palabras = x.categories ?? x.keyword ?? x.subject;
  return armar({
    tipo: DE_CSL[x.type] ?? "otro", titulo: subtitulo && !titulo.toLowerCase().includes(subtitulo.toLowerCase()) ? `${titulo}: ${subtitulo}` : titulo, autores: [...gente(x.author), ...gente(x.editor, "editor"), ...gente(x.translator, "traductor")],
    contenedor: primero(x["container-title"]), editorial: primero(x.publisher) || primero(x.institution?.[0]?.name), lugar: primero(x["publisher-place"]) || primero(x["publisher-location"]), edicion: primero(x.edition) || primero(x["edition-number"]), fecha: fechaCsl(x.issued) || fechaCsl(x["published-print"]) || fechaCsl(x.published),
    volumen: primero(x.volume), numero: primero(x.issue), paginas: primero(x.page).replace(/(\d)\s*-+\s*(?=\d)/g, "$1–"), doi: primero(x.DOI), isbn: primero(x.ISBN).split(/\s+/)[0], url: DE_CSL[x.type] && x.DOI ? "" : primero(x.URL), consultado: fechaCsl(x.accessed), idioma: primero(x.language),
    etiquetas: Array.isArray(palabras) ? palabras.map(String) : typeof palabras === "string" ? palabras.split(/[,;]/).map((s) => s.trim()).filter(Boolean) : [],
  });
}
export function leerCsl(s: string): Fuente[] {
  const x = JSON.parse(s.replace(/^\ufeff/, "")), xs = Array.isArray(x) ? x : Array.isArray(x?.items) ? x.items : [x?.message ?? x];
  return utiles(tope(xs.filter((v: unknown) => v && typeof v === "object")).map(deCsl));
}
export function aCsl(f: Fuente): Record<string, unknown> {
  const gente = (rol: Rol) => f.autores.filter((a) => (a.rol ?? "autor") === rol && a.apellido.trim()).map((a) => (a.nombre ? { family: a.apellido, given: a.nombre } : { literal: a.apellido }));
  const fecha = (s?: string) => { if (!s) return undefined; const { a, m, d } = partesFecha(s); return /^-?\d+$/.test(a) ? { "date-parts": [[Number(a), ...(m ? [m] : []), ...(d ? [d] : [])]] } : { literal: s }; };
  const o = {
    id: f.id, type: A_CSL[f.tipo], title: f.titulo, author: gente("autor"), editor: gente("editor"), translator: gente("traductor"), "container-title": f.contenedor, publisher: f.editorial, "publisher-place": f.lugar, edition: f.edicion, issued: fecha(f.fecha),
    volume: f.volumen, issue: f.numero, page: f.paginas, DOI: f.doi, ISBN: f.isbn, URL: f.url, accessed: fecha(f.consultado), language: f.idioma, keyword: f.etiquetas?.join(", "),
  };
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== "" && !(Array.isArray(v) && !v.length)));
}
export const escribirCsl = (fs: Fuente[]) => JSON.stringify(fs.map(aCsl), null, 2);

// ---------- One door for the files ----------
export const formatoDe = (s: string): FormatoFuentes | null => (/^\ufeff?\s*[[{]/.test(s) ? "json" : /^\ufeff?\s*TY\s{1,2}-/m.test(s) ? "ris" : /@\s*[A-Za-z]+\s*[{(]/.test(s) ? "bib" : null);
export function leerArchivo(s: string): Fuente[] {
  const f = formatoDe(s);
  if (!f) throw new Error("No es BibTeX, RIS ni CSL-JSON");
  return (f === "bib" ? leerBibtex : f === "ris" ? leerRis : leerCsl)(s);
}
export const escribirArchivo = (fs: Fuente[], f: FormatoFuentes) => (f === "bib" ? escribirBibtex : f === "ris" ? escribirRis : escribirCsl)(fs);

// The only request to the internet of this module. It runs when the user asks for one DOI, and it sends only that DOI (decision E7).
// null: Crossref does not have it.
export async function buscarDoi(doi: string, pedir: typeof fetch = fetch): Promise<Fuente | null> {
  const r = await pedir(`https://api.crossref.org/works/${encodeURIComponent(doi)}`, { credentials: "omit", referrerPolicy: "no-referrer", signal: AbortSignal.timeout(15000) });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`Crossref: ${r.status}`);
  const f = deCsl((await r.json())?.message ?? {});
  return f.titulo ? { ...f, doi: f.doi || doi } : null;
}
