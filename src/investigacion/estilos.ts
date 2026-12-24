// The citation styles (INV-05): APA 7, MLA 9, Chicago 18 (author-date, and notes), IEEE and ISO 690. Pure. They give HTML: a title can have <em>.
// Each style writes the reference of the list (`ref`) and the citation of the text (`cita`), with the words of the language of the book.
// The title stays as the user wrote it: no style changes its capital letters.
// shortcut: the words are in Spanish and English, and another language uses the English ones. Add a row to `PALABRAS` when a book needs it.
// Test: node src/investigacion/estilos.test.ts
import { aHtml } from "../bloques.ts";
import { partesFecha, quienes, doiDe, type Autor, type Fuente } from "./fuentes.ts";

export const IDS_ESTILO = ["apa", "mla", "chicago-fecha", "chicago-notas", "ieee", "iso690"] as const;
export type IdEstilo = (typeof IDS_ESTILO)[number];
// What a source gets from its place in the list. `letra`: 2020a and 2020b. `n`: its number. `otra`: the list has more works of the same authors.
export interface Lugar { lang: string; letra?: string; n?: number; otra?: boolean }
export interface Estilo {
  nombre: string; sistema: "autor" | "numero" | "notas";
  lista: [es: string, en: string]; // the title of the bibliography
  bloque: number; // from this number of words, a literal quote is a block
  ref: (f: Fuente, l: Lugar) => string;
  cita: (f: Fuente, pagina: string, l: Lugar) => string; // without the parentheses. In a style with notes: the full note
  corta?: (f: Fuente, pagina: string, l: Lugar) => string; // the note, when the source is already in another one
  quien?: (f: Fuente, l: Lugar) => string; // how a reference starts. MLA does not repeat it for the next work of the same authors
}

// ---------- Words, dates and signs ----------
const MESES = {
  es: ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"], esc: ["ene.", "feb.", "mar.", "abr.", "may.", "jun.", "jul.", "ago.", "sept.", "oct.", "nov.", "dic."],
  en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"], enc: ["Jan.", "Feb.", "Mar.", "Apr.", "May", "June", "July", "Aug.", "Sept.", "Oct.", "Nov.", "Dec."],
};
const PALABRAS = {
  es: { y: "y", nd: "s.f.", ed: "ed.", eds: "eds.", trad: "trad.", En: "En", en: "en", editado: "editado por", traducido: "traducido por", num: "núm.", Consultado: "Consultado el", consultado: "consultado el", Recuperado: "Recuperado el", de: "de", tesis: "tesis", video: "Vídeo", pelicula: "Película", disponible: "Disponible en", linea: "en línea", consulta: "consulta", sinFecha: "sin fecha", editor: "ed.", editores: "eds." },
  en: { y: "and", nd: "n.d.", ed: "ed.", eds: "eds.", trad: "trans.", En: "In", en: "in", editado: "edited by", traducido: "translated by", num: "no.", Consultado: "Accessed", consultado: "accessed", Recuperado: "Retrieved", de: "from", tesis: "thesis", video: "Video", pelicula: "Film", disponible: "Available from", linea: "online", consulta: "viewed", sinFecha: "no date", editor: "editor", editores: "editors" },
};
const esEs = (l: string) => /^(es|ca|gl|eu|ast)\b/i.test(l);
const P = (l: Lugar) => PALABRAS[esEs(l.lang) ? "es" : "en"];
const mayus = (s: string) => s.replace(/^((?:<[^>]*>)*)(\p{L})/u, (_, t, c) => t + c.toUpperCase());

// `como`: «largo» May 4, 2020 · «dia» May 4 · «corto» 4 May 2020 with short months · «ieee» Sept. 4, 2020 · «iso» 4 May 2020
function fecha(s: string | undefined, { lang }: Lugar, como: "largo" | "dia" | "corto" | "ieee" | "iso"): string {
  const { a, m, d } = partesFecha(s), es = esEs(lang), corto = como === "corto" || (como === "ieee" && !es);
  if (!m) return como === "dia" ? "" : aHtml(a);
  const mes = MESES[es ? (corto ? "esc" : "es") : corto ? "enc" : "en"][m - 1];
  if (como === "dia") return !d ? mes : es ? `${d} de ${mes}` : `${mes} ${d}`;
  if (corto && como === "corto" || como === "iso") return [d, mes, a].filter(Boolean).join(" ");
  if (es) return [d, mes, a].filter(Boolean).join(" de ");
  return d ? `${mes} ${d}, ${a}` : `${mes} ${a}`;
}
const anio = (f: Fuente, l: Lugar, nd: string) => (partesFecha(f.fecha).a ? aHtml(partesFecha(f.fecha).a) + (l.letra ?? "") : nd + (l.letra ? "-" + l.letra : ""));
const ordinal = (s: string, l: Lugar) => (/^\d+$/.test(s) ? (esEs(l.lang) ? `${s}.ª` : s + (/1\d$/.test(s) ? "th" : /1$/.test(s) ? "st" : /2$/.test(s) ? "nd" : /3$/.test(s) ? "rd" : "th")) + " ed." : aHtml(s));
const edicion = (f: Fuente, l: Lugar) => (f.edicion && f.edicion.trim() !== "1" ? ordinal(f.edicion.trim(), l) : "");
const em = (s: string | undefined) => (s ? `<em>${aHtml(s)}</em>` : "");
const raya = (s: string) => aHtml(s.trim()).replace(/(\d)\s*[-–—]+\s*(?=\d)/g, "$1–");
const paginas = (s: string, uno = "p. ", varias = "pp. ") => { const p = raya(s); return !p ? "" : !/^[A-Z]?\d|^[ivxlcdm]+\b/i.test(p) ? p : (/[–,;]| y | and /.test(p) ? varias : uno) + p; }; // «cap. 3» stays as it is
const enlace = (f: Fuente) => aHtml(doiDe(f.doi) ? `https://doi.org/${doiDe(f.doi)}` : f.url ?? "");
// A sentence ends with one point, also when its title ends with «?» or «…».
const punto = (s: string) => (!s || /[.!?…](?:<\/em>|”|’)*$/.test(s) ? s : s + ".");
const frases = (...x: string[]) => x.filter(Boolean).map(punto).join(" ");
const comas = (...x: string[]) => x.filter(Boolean).join(", ");
// A title between quotes, with the sign that follows it. In English the sign goes inside; in Spanish, outside.
const entre = (s: string, signo: string, l: Lugar) => (esEs(l.lang) ? `«${aHtml(s)}»${signo}` : `“${aHtml(s)}${signo && /[!?]$/.test(s) ? "" : signo}”`);
// A title in a citation: without the subtitle, and short.
function corto(f: Fuente) {
  const s = f.titulo.split(/[:.] /)[0].trim(), ps = s.split(/\s+/);
  return ps.length <= 5 ? s : ps.slice(0, 4).join(" ").replace(/(?:\s+\p{Ll}{1,3})+$/u, "").replace(/[,;:]$/, "");
}
const PARTE = ["capitulo", "articulo", "prensa"]; // they are inside another work: their title goes between quotes, and the title of the work in italics

// ---------- Names ----------
const iniciales = (n = "") => n.replace(/\.(?=\p{L})/gu, ". ").split(/\s+/).filter(Boolean).map((p) => p.split("-").filter(Boolean).map((x) => (/^\p{Ll}/u.test(x) ? x : [...x][0] + ".")).join("-")).join(" ");
const alReves = (a: Autor, nombre = (n = "") => n, apellido = (s: string) => s) => aHtml([apellido(a.apellido), nombre(a.nombre)].filter(Boolean).join(", "));
const derecho = (a: Autor, nombre = (n = "") => n) => aHtml([nombre(a.nombre), a.apellido].filter(Boolean).join(" "));
// «A», «A and B», «A, B, and C». The comma before the last of three is only for English. `comaDos`: also between two, when the first name is reversed.
const unir = (xs: string[], y: string, l: Lugar, comaDos = false) => (xs.length < 2 ? xs[0] ?? "" : `${xs.slice(0, -1).join(", ")}${xs.length > 2 ? (esEs(l.lang) ? "" : ",") : comaDos ? "," : ""} ${y} ${xs[xs.length - 1]}`);
// Who starts the reference: the authors, or the editors of a work without authors.
const cabeza = (f: Fuente): { as: Autor[]; eds: boolean } => { const as = quienes(f), eds = as.length || f.tipo === "capitulo" ? [] : quienes(f, "editor"); return { as: as.length ? as : eds, eds: eds.length > 0 }; };
const otros = (f: Fuente, rol: "editor" | "traductor") => (rol === "editor" && cabeza(f).eds ? [] : quienes(f, rol));
const nombres = (as: Autor[], l: Lugar, nombre?: (n?: string) => string) => (as.length > 3 ? `${derecho(as[0], nombre)} et al.` : unir(as.map((a) => derecho(a, nombre)), P(l).y, l));
// The names of a citation: all of them up to `max`, or the first one.
const apellidos = (f: Fuente, l: Lugar, max: number, y = P(l).y) => { const { as } = cabeza(f); return as.length > max ? `${aHtml(as[0].apellido)} et al.` : unir(as.map((a) => aHtml(a.apellido)), y, l); };
const tituloCita = (f: Fuente, l: Lugar, entreComillas: boolean, signo = "") => (entreComillas ? entre(corto(f), signo, l) : em(corto(f)) + signo);

// ---------- APA 7 ----------
const y7 = (l: Lugar) => (esEs(l.lang) ? "y" : "&amp;"); // the Spanish edition of the manual uses «y»
function autoresApa(f: Fuente, l: Lugar): string {
  const { as, eds } = cabeza(f), ns = as.map((a) => alReves(a, iniciales));
  const s = ns.length > 20 ? `${ns.slice(0, 19).join(", ")}, . . . ${ns[ns.length - 1]}` : unir(ns, y7(l), l, !esEs(l.lang));
  return eds ? `${s} (${as.length > 1 ? "Eds." : "Ed."})` : s;
}
const apa: Estilo = {
  nombre: "APA 7", sistema: "autor", lista: ["Referencias", "References"], bloque: 40,
  ref(f, l) {
    const w = P(l), quien = autoresApa(f, l), dentro = PARTE.includes(f.tipo), completa = ["prensa", "web", "audiovisual"].includes(f.tipo) && fecha(f.fecha, l, "dia");
    const cuando = `(${anio(f, l, w.nd)}${completa ? ", " + completa : ""}).`, trads = quienes(f, "traductor").map((a) => derecho(a, iniciales));
    const trad = trads.length ? `${unir(trads, y7(l), l)}, ${mayus(w.trad)}` : "", ed = comas(edicion(f, l), f.volumen && f.tipo !== "articulo" ? `Vol. ${aHtml(f.volumen)}` : "");
    const par = (...x: string[]) => (x.some(Boolean) ? ` (${x.filter(Boolean).join("; ")})` : "");
    const clase = f.tipo === "tesis" ? ` [${comas(mayus(w.tesis), aHtml(f.editorial ?? ""))}]` : f.tipo === "audiovisual" ? ` [${f.url ? w.video : w.pelicula}]` : "";
    const titulo = dentro ? aHtml(f.titulo) + par(trad) : em(f.titulo) + par(trad, ed) + clase;
    const editores = quienes(f, "editor").map((a) => derecho(a, iniciales));
    const cont = f.tipo === "capitulo" ? `${w.En} ${editores.length ? `${unir(editores, y7(l), l)} (${editores.length > 1 ? "Eds." : "Ed."}), ` : ""}${em(f.contenedor)}${par(comas(ed, paginas(f.paginas ?? "")))}`
      : f.tipo === "articulo" ? comas(em(f.contenedor), (f.volumen ? em(f.volumen) : "") + (f.numero ? `(${aHtml(f.numero)})` : ""), raya(f.paginas ?? "")) : f.tipo === "prensa" ? comas(em(f.contenedor), raya(f.paginas ?? "")) : aHtml(f.contenedor ?? "");
    const casa = f.tipo === "tesis" || (f.editorial && f.editorial === cabeza(f).as[0]?.apellido) ? "" : aHtml(f.editorial ?? ""), sitio = enlace(f);
    const visto = sitio && !doiDe(f.doi) && !partesFecha(f.fecha).a && f.consultado ? `${w.Recuperado} ${fecha(f.consultado, l, "largo")}${esEs(l.lang) ? "" : ","} ${w.de} ` : "";
    return [...(quien ? [punto(quien), cuando, punto(titulo)] : [punto(titulo), cuando]), punto(cont), punto(casa), visto + sitio].filter(Boolean).join(" ");
  },
  cita: (f, p, l) => comas(apellidos(f, l, 2, y7(l)) || tituloCita(f, l, PARTE.includes(f.tipo), esEs(l.lang) ? "" : ",").replace(/,$/, ""), anio(f, l, P(l).nd), paginas(p)).replace(",”,", ",”"),
};

// ---------- MLA 9 ----------
const autoresMla = (f: Fuente, l: Lugar) => {
  const { as, eds } = cabeza(f), w = P(l), s = as.length > 2 ? `${alReves(as[0])}, et al.` : unir(as.map((a, i) => (i ? derecho(a) : alReves(a))), w.y, l, true);
  return eds ? `${s.replace(/\.$/, as.length > 2 ? "." : "")}, ${as.length > 1 ? w.editores : w.editor}` : s;
};
const mla: Estilo = {
  nombre: "MLA 9", sistema: "autor", lista: ["Obras citadas", "Works Cited"], bloque: 50, quien: autoresMla,
  ref(f, l) {
    const w = P(l), dentro = PARTE.includes(f.tipo) || (f.tipo !== "tesis" && !!f.contenedor), libro = f.tipo === "libro" || f.tipo === "capitulo";
    const titulo = dentro ? entre(f.titulo, ".", l) : punto(em(f.titulo)), eds = otros(f, "editor"), trads = otros(f, "traductor");
    const cuando = libro ? aHtml(partesFecha(f.fecha).a) : fecha(f.fecha, l, "corto"), visto = f.consultado && f.url && !doiDe(f.doi) ? `${w.Consultado} ${fecha(f.consultado, l, "corto")}.` : "";
    if (f.tipo === "tesis") return frases(autoresMla(f, l), titulo, cuando, comas(aHtml(f.editorial ?? ""), w.tesis), comas(em(f.contenedor), enlace(f)), visto);
    const resto = comas(dentro ? em(f.contenedor) : "", eds.length ? `${w.editado} ${nombres(eds, l)}` : "", trads.length ? `${w.traducido} ${nombres(trads, l)}` : "", edicion(f, l), f.volumen ? `vol. ${aHtml(f.volumen)}` : "", f.numero ? `${w.num} ${aHtml(f.numero)}` : "", aHtml(f.editorial ?? ""), cuando, paginas(f.paginas ?? ""), enlace(f));
    return frases(autoresMla(f, l), titulo, mayus(resto), visto);
  },
  cita(f, p, l) {
    const quien = apellidos(f, l, 2), dentro = PARTE.includes(f.tipo) || (f.tipo !== "tesis" && !!f.contenedor);
    return [comas(quien, !quien || l.otra ? tituloCita(f, l, dentro) : ""), raya(p)].filter(Boolean).join(" ");
  },
};

// ---------- Chicago 18 ----------
// More than six authors: the first three (13.23, 13.107).
function autoresChicago(f: Fuente, l: Lugar): string {
  const { as, eds } = cabeza(f), w = P(l), ns = as.map((a, i) => (i ? derecho(a) : alReves(a)));
  const s = ns.length > 6 ? `${ns.slice(0, 3).join(", ")}, et al.` : unir(ns, w.y, l, true);
  return eds ? `${s}, ${as.length > 1 ? w.eds : w.ed}` : s;
}
// The parts of a reference that are the same in the two systems. `notas`: the year goes at the end, and not after the authors.
function refChicago(f: Fuente, l: Lugar, notas: boolean): string {
  const w = P(l), a = anio(f, notas ? { lang: l.lang } : l, w.nd), eds = otros(f, "editor"), trads = otros(f, "traductor"), quien = autoresChicago(f, l), dia = fecha(f.fecha, l, "dia");
  const web = f.tipo === "web" || (f.tipo === "audiovisual" && !!f.contenedor), conTitulo = (t: string) => (notas ? frases(quien, t) : quien ? frases(quien, a, t) : frases(t, a));
  const gente = (min: boolean) => [eds.length ? `${w.editado} ${nombres(eds, l)}` : "", trads.length ? `${w.traducido} ${nombres(trads, l)}` : ""].filter(Boolean).map((x) => (min ? x : mayus(x)));
  const visto = f.consultado && !partesFecha(f.fecha).a ? `${w.Consultado} ${fecha(f.consultado, l, "largo")}` : "", casa = comas(aHtml(f.editorial ?? ""), notas ? a : ""), vol = f.volumen ? `Vol. ${aHtml(f.volumen)}` : "";
  if (f.tipo === "capitulo") return frases(conTitulo(entre(f.titulo, ".", l)), `${w.En} ${comas(em(f.contenedor), ...gente(true))}`, edicion(f, l), vol, casa, enlace(f));
  if (f.tipo === "articulo") {
    const n = f.numero ? aHtml(f.numero) : "", v = f.volumen ? " " + aHtml(f.volumen) : "", ps = raya(f.paginas ?? "");
    return frases(conTitulo(entre(f.titulo, ".", l)), `${em(f.contenedor)}${v}${notas ? (n ? `, ${w.num} ${n}` : "") + ` (${a})` : n ? ` (${n})` : ""}${ps ? ": " + ps : ""}`, enlace(f));
  }
  if (f.tipo === "prensa") return frases(conTitulo(entre(f.titulo, ".", l)), comas(em(f.contenedor), notas ? fecha(f.fecha, l, "largo") || w.nd : dia), enlace(f));
  if (f.tipo === "tesis") return frases(conTitulo(entre(f.titulo, ".", l)), comas(mayus(w.tesis), casa), enlace(f));
  if (web) return frases(conTitulo(entre(f.titulo, ".", l)), aHtml(f.contenedor ?? ""), aHtml(f.editorial ?? ""), notas ? fecha(f.fecha, l, "largo") : dia, visto, enlace(f));
  return frases(conTitulo(punto(em(f.titulo))), edicion(f, l), vol, ...gente(false), casa, visto, enlace(f));
}
const chicagoFecha: Estilo = {
  nombre: "Chicago 18, autor-fecha", sistema: "autor", lista: ["Referencias", "References"], bloque: 100,
  ref: (f, l) => refChicago(f, l, false),
  cita(f, p, l) { // a comma goes before «n.d.», but not before a year
    const w = P(l), a = anio(f, l, w.nd), quien = apellidos(f, l, 2) || tituloCita(f, l, PARTE.includes(f.tipo) || f.tipo === "web" || f.tipo === "tesis");
    return comas(`${quien}${partesFecha(f.fecha).a ? "" : ","} ${a}`, raya(p));
  },
};
const chicagoNotas: Estilo = {
  nombre: "Chicago 18, notas", sistema: "notas", lista: ["Bibliografía", "Bibliography"], bloque: 100,
  ref: (f, l) => refChicago(f, l, true),
  cita(f, p, l) {
    const w = P(l), { as, eds } = cabeza(f), a = partesFecha(f.fecha).a ? aHtml(partesFecha(f.fecha).a) : w.nd, gente = [otros(f, "editor").length ? `ed. ${nombres(otros(f, "editor"), l)}` : "", otros(f, "traductor").length ? `trad. ${nombres(otros(f, "traductor"), l)}`.replace("trad.", w.trad) : ""];
    const quien = (as.length > 2 ? `${derecho(as[0])} et al.` : unir(as.map((x) => derecho(x)), w.y, l)) + (eds ? `, ${as.length > 1 ? w.eds : w.ed}` : ""), casa = ` (${comas(aHtml(f.editorial ?? ""), a)})`, ps = raya(p);
    const t = (signo: string) => entre(f.titulo, signo, l), visto = f.consultado && !partesFecha(f.fecha).a ? `${w.consultado} ${fecha(f.consultado, l, "largo")}` : "", vol = f.volumen ? `vol. ${aHtml(f.volumen)}` : "";
    const tras = (inicio: string, ...x: string[]) => [quien ? quien + "," : "", inicio, comas(...x)].filter(Boolean).join(" ");
    if (f.tipo === "capitulo") return tras(t(","), `${w.en} ${comas(em(f.contenedor), ...gente, edicion(f, l), vol)}${casa}`, ps, enlace(f));
    if (f.tipo === "articulo") return tras(t(","), `${em(f.contenedor)}${f.volumen ? " " + aHtml(f.volumen) : ""}${f.numero ? `, ${w.num} ${aHtml(f.numero)}` : ""} (${a})${ps ? ": " + ps : ""}`, enlace(f));
    if (f.tipo === "prensa") return tras(t(","), em(f.contenedor), fecha(f.fecha, l, "largo") || w.nd, ps, enlace(f));
    if (f.tipo === "tesis") return tras(t(""), "").trimEnd() + comas(` (${comas(w.tesis, aHtml(f.editorial ?? ""), a)})`, ps, enlace(f));
    if (f.tipo === "web" || (f.tipo === "audiovisual" && f.contenedor)) return tras(t(","), aHtml(f.contenedor ?? ""), aHtml(f.editorial ?? ""), fecha(f.fecha, l, "largo"), visto, ps, enlace(f));
    return tras(comas(em(f.titulo), ...gente, edicion(f, l), vol) + comas(casa, ps, visto, enlace(f)));
  },
  corta(f, p, l) {
    const dentro = PARTE.includes(f.tipo) || ["web", "tesis"].includes(f.tipo) || (f.tipo === "audiovisual" && !!f.contenedor), ps = raya(p), t = tituloCita(f, l, dentro, ps ? "," : "");
    return [apellidos(f, l, 2) ? apellidos(f, l, 2) + "," : "", t, ps].filter(Boolean).join(" ");
  },
};

// ---------- IEEE ----------
const autoresIeee = (f: Fuente, l: Lugar) => {
  const { as, eds } = cabeza(f), ns = as.map((a) => derecho(a, iniciales)), s = ns.length > 6 ? `${ns[0]} et al.` : unir(ns, P(l).y, l);
  return eds ? `${s}, ${as.length > 1 ? "Eds." : "Ed."}` : s;
};
const ieee: Estilo = {
  nombre: "IEEE", sistema: "numero", lista: ["Referencias", "References"], bloque: 40,
  ref(f, l) {
    const w = P(l), quien = autoresIeee(f, l), eds = otros(f, "editor"), trads = otros(f, "traductor"), t = (signo: string) => entre(f.titulo, signo, l), a = partesFecha(f.fecha).a ? aHtml(partesFecha(f.fecha).a) : w.nd;
    const gente = [eds.length ? `${nombres(eds, l, iniciales)}, ${eds.length > 1 ? "Eds." : "Ed."}` : "", trads.length ? `${nombres(trads, l, iniciales)}, ${mayus(w.trad)}` : ""], vol = f.volumen ? `vol. ${aHtml(f.volumen)}` : "", num = f.numero ? `${w.num} ${aHtml(f.numero)}` : "";
    const casa = [aHtml(f.lugar ?? ""), aHtml(f.editorial ?? "")].filter(Boolean).join(": "), ps = paginas(f.paginas ?? ""), doi = doiDe(f.doi) ? `doi: ${aHtml(doiDe(f.doi))}` : "";
    const visto = f.consultado ? `${esEs(l.lang) ? "Consultado" : "Accessed"}: ${fecha(f.consultado, l, "ieee")}` : "", red = !doi && f.url ? `[${esEs(l.lang) ? "En línea" : "Online"}]. ${esEs(l.lang) ? "Disponible" : "Available"}: ${aHtml(f.url)}` : "";
    // The address goes at the end, without a point: a point would be part of it.
    const con = (s: string) => [punto(s), ...(red ? [punto(visto), red] : [])].filter(Boolean).join(" "), tras = (inicio: string, ...x: string[]) => [quien ? quien + "," : "", inicio, comas(...x)].filter(Boolean).join(" ");
    if (f.tipo === "capitulo") return con(tras(t(","), `${w.en} ${comas(em(f.contenedor), vol, ...gente, edicion(f, l)).replace(/\.$/, "")}. ${comas(casa, a, ps, doi)}`));
    if (f.tipo === "articulo") return con(tras(t(","), em(f.contenedor), vol, num, ps, fecha(f.fecha, l, "ieee") || w.nd, doi));
    if (f.tipo === "prensa") return con(tras(t(","), em(f.contenedor), ps, fecha(f.fecha, l, "ieee") || w.nd));
    if (f.tipo === "tesis") return con(tras(t(","), w.tesis, aHtml(f.editorial ?? ""), aHtml(f.lugar ?? ""), a, doi));
    if (f.tipo === "web") return con(frases(quien, t("."), aHtml(f.contenedor ?? ""), aHtml(f.editorial ?? ""), !visto ? fecha(f.fecha, l, "ieee") : ""));
    if (f.tipo === "audiovisual") return con(frases(quien, em(f.titulo), aHtml(f.contenedor ?? ""), aHtml(f.editorial ?? "")).replace(/\.$/, "") + ` (${fecha(f.fecha, l, "ieee") || w.nd})`);
    return con(`${tras(comas(em(f.titulo), vol, ...gente, edicion(f, l))).replace(/\.$/, "")}. ${comas(casa, a, doi)}`);
  },
  cita: (_f, p, l) => `[${comas(String(l.n ?? "?"), paginas(p))}]`,
};

// ---------- ISO 690, name and date ----------
// The standard gives the elements and their order. The signs between them are the ones of its examples.
const nombresIso = (as: Autor[], l: Lugar) => { const ns = as.map((a) => alReves(a, undefined, (s) => s.toLocaleUpperCase(l.lang))); return ns.length > 3 ? `${ns[0]} et al.` : ns.length < 2 ? ns[0] ?? "" : `${ns.slice(0, -1).join(", ")} ${P(l).y} ${ns[ns.length - 1]}`; };
const iso690: Estilo = {
  nombre: "ISO 690", sistema: "autor", lista: ["Bibliografía", "Bibliography"], bloque: 40,
  ref(f, l) {
    const w = P(l), { as, eds } = cabeza(f), a = partesFecha(f.fecha).a ? anio(f, l, "") : `[${w.sinFecha}]${l.letra ?? ""}`, editores = otros(f, "editor"), trads = otros(f, "traductor"), red = enlace(f), marca = red ? ` [${w.linea}]` : "";
    const quien = nombresIso(as, l) + (eds ? ` (${as.length > 1 ? w.eds : w.ed})` : ""), dentro = PARTE.includes(f.tipo), t = dentro ? aHtml(f.titulo) : em(f.titulo) + (f.tipo === "audiovisual" ? ` [${(f.url ? w.video : w.pelicula).toLowerCase()}]` : marca);
    const trad = trads.length ? `${mayus(w.traducido)} ${nombres(trads, l)}` : "", vol = f.volumen ? `vol. ${aHtml(f.volumen)}` : "", num = f.numero ? `${w.num} ${aHtml(f.numero)}` : "", casa = [aHtml(f.lugar ?? ""), aHtml(f.editorial ?? "")].filter(Boolean).join(": ");
    const visto = red && !doiDe(f.doi) && f.consultado ? ` [${w.consulta}: ${fecha(f.consultado, l, "iso")}]` : "", isbn = f.isbn ? `ISBN ${aHtml(f.isbn)}` : "", dia = partesFecha(f.fecha).m ? fecha(f.fecha, l, "iso").replace(/ \S+$/, "") : "";
    const cuerpo = f.tipo === "capitulo" ? [trad, `${w.En}: ${editores.length ? `${nombresIso(editores, l)} (${editores.length > 1 ? w.eds : w.ed}), ` : ""}${em(f.contenedor)}${marca}`, edicion(f, l), mayus(vol), comas(casa, paginas(f.paginas ?? "")) + visto, isbn]
      : f.tipo === "articulo" ? [em(f.contenedor) + marca, mayus(comas(vol, num, paginas(f.paginas ?? ""))) + visto] : f.tipo === "prensa" ? [em(f.contenedor) + marca, comas(dia, paginas(f.paginas ?? "")) + visto]
      : f.tipo === "tesis" ? [mayus(w.tesis), casa + visto] : f.tipo === "web" ? [comas(aHtml(f.contenedor ?? ""), aHtml(f.editorial ?? ""), dia) + visto]
      : [editores.length ? `${mayus(w.editado)} ${nombres(editores, l)}` : "", trad, edicion(f, l), mayus(vol), comas(aHtml(f.contenedor ?? ""), casa) + visto, isbn];
    return [quien ? `${comas(quien, a)}. ${punto(t)}` : `${comas(t, a)}.`, ...cuerpo.map((x) => punto(x.trim())), red ? `${w.disponible}: ${red}` : ""].filter(Boolean).join(" ");
  },
  cita(f, p, l) {
    const w = P(l), a = partesFecha(f.fecha).a ? anio(f, l, "") : `[${w.sinFecha}]${l.letra ?? ""}`;
    return comas(`${apellidos(f, l, 3) || tituloCita(f, l, false)} ${a}`, paginas(p));
  },
};

export const ESTILOS: Record<IdEstilo, Estilo> = { apa, mla, "chicago-fecha": chicagoFecha, "chicago-notas": chicagoNotas, ieee, iso690 };
export const nombreEstilo = (id: IdEstilo, en: boolean) => (en ? ESTILOS[id].nombre.replace("autor-fecha", "author-date").replace("notas", "notes") : ESTILOS[id].nombre);

// ---------- The list ----------
const sinArticulo = (s: string) => s.replace(/^(?:el|la|los|las|un|una|unos|unas|lo|the|an?)\s+/i, "");
const claveDe = (f: Fuente, l: string) => (cabeza(f).as.map((a) => `${a.apellido} ${a.nombre ?? ""}`).join(", ") || sinArticulo(f.titulo)).toLocaleLowerCase(l);
export const alfabetico = (fs: Fuente[], lang: string) => [...fs].sort((a, b) => claveDe(a, lang).localeCompare(claveDe(b, lang), lang) || partesFecha(a.fecha).a.localeCompare(partesFecha(b.fecha).a, lang, { numeric: true }) || sinArticulo(a.titulo).localeCompare(sinArticulo(b.titulo), lang));

// The place of each source that the text cites. `fs`: in the order of the text and without repetition.
export function lugares(fs: Fuente[], id: IdEstilo, lang: string): Map<string, Lugar> {
  const e = ESTILOS[id], out = new Map<string, Lugar>(fs.map((f, i) => [f.id, { lang, n: i + 1 }]));
  if (e.sistema === "numero") return out;
  const grupos = new Map<string, Fuente[]>();
  // shortcut: two different people with the same surname and the same year also get letters, not their initials. Compare the full names if a style needs it.
  for (const f of alfabetico(fs, lang)) { const quien = apellidos(f, { lang }, id === "iso690" ? 3 : 2); if (!quien) continue; const k = id === "mla" ? quien : `${quien}|${partesFecha(f.fecha).a}`; grupos.set(k, [...(grupos.get(k) ?? []), f]); }
  for (const g of grupos.values()) if (g.length > 1) g.forEach((f, i) => Object.assign(out.get(f.id)!, id === "mla" ? { otra: true } : e.sistema === "autor" ? { letra: String.fromCharCode(97 + (i % 26)) } : {}));
  return out;
}
// The references, one for each paragraph of the bibliography.
export function referencias(fs: Fuente[], id: IdEstilo, lang: string): string[] {
  const e = ESTILOS[id], ls = lugares(fs, id, lang);
  if (e.sistema === "numero") return fs.map((f) => `[${ls.get(f.id)!.n}] ${e.ref(f, ls.get(f.id)!)}`);
  let antes = "";
  return alfabetico(fs, lang).map((f) => {
    const l = ls.get(f.id)!, r = e.ref(f, l), quien = e.quien?.(f, l) ?? "", igual = !!quien && quien === antes;
    antes = quien;
    return igual ? "---." + r.slice(punto(quien).length) : r;
  });
}
