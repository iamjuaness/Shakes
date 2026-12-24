// Preliminares y finales de un libro (anteportada, portada, créditos, dedicatoria, epígrafe, agradecimientos y
// biografía). Una sola fuente para el PDF, Word y EPUB: los tres sacan lo mismo.
import type { Node } from "../tree.ts";
import type { Ajustes } from "./ajustes.ts";

// The labels that the app writes in a book, in the language of the work (MAQ-04).
const CLAVES = ["cap", "indice", "gracias", "autor", "por", "palabras", "aprox", "derechos", "portada", "creditos", "dedicatoria", "epigrafe", "notas", "glosario", "analitico", "cubierta"] as const;
export type Rotulo = (typeof CLAVES)[number];
const TABLA: Record<string, [string, ...string[]]> = {
  en: ["Chapter", "Contents", "Acknowledgements", "About the author", "by", "words", "approx.", "All rights reserved. No part of this publication may be reproduced without the author's permission.", "Title page", "Copyright", "Dedication", "Epigraph", "Notes", "Glossary", "Index", "Cover"],
  es: ["Capítulo", "Índice", "Agradecimientos", "Sobre el autor", "por", "palabras", "aprox.", "Todos los derechos reservados. Queda prohibida la reproducción total o parcial de esta obra sin permiso del autor.", "Portada", "Créditos", "Dedicatoria", "Epígrafe", "Notas", "Glosario", "Índice analítico", "Cubierta"],
  fr: ["Chapitre", "Table des matières", "Remerciements", "À propos de l’auteur", "par", "mots", "env.", "Tous droits réservés. Toute reproduction, même partielle, de cet ouvrage est interdite sans l’autorisation de l’auteur.", "Page de titre", "Mentions légales", "Dédicace", "Épigraphe", "Notes", "Glossaire", "Index", "Couverture"],
  de: ["Kapitel", "Inhalt", "Danksagung", "Über den Autor", "von", "Wörter", "ca.", "Alle Rechte vorbehalten. Kein Teil dieses Werkes darf ohne Genehmigung des Autors vervielfältigt werden.", "Titelseite", "Impressum", "Widmung", "Motto", "Anmerkungen", "Glossar", "Register", "Umschlag"],
  pt: ["Capítulo", "Índice", "Agradecimentos", "Sobre o autor", "por", "palavras", "aprox.", "Todos os direitos reservados. É proibida a reprodução total ou parcial desta obra sem autorização do autor.", "Folha de rosto", "Créditos", "Dedicatória", "Epígrafe", "Notas", "Glossário", "Índice remissivo", "Capa"],
  it: ["Capitolo", "Indice", "Ringraziamenti", "Sull’autore", "di", "parole", "circa", "Tutti i diritti riservati. È vietata la riproduzione, anche parziale, di quest’opera senza l’autorizzazione dell’autore.", "Frontespizio", "Colophon", "Dedica", "Epigrafe", "Note", "Glossario", "Indice analitico", "Copertina"],
};
const idioma = (lang: string) => lang.slice(0, 2).toLowerCase();
export const conRotulos = (lang: string) => idioma(lang) in TABLA;
export const ROTULOS = CLAVES;
// `propios`: the labels that the user changed. A language without labels has the ones in English, and the preflight tells it.
export function rotulos(lang: string, propios: Record<string, string> = {}): Record<Rotulo, string> {
  const suyos = TABLA[idioma(lang)] ?? TABLA.en;
  return Object.fromEntries(CLAVES.map((k, i) => [k, propios[k]?.trim() || suyos[i]])) as Record<Rotulo, string>;
}

// Líneas de la página de créditos; las vacías separan bloques.
export function creditos(obra: Node, a: Ajustes, lang: string): string[] {
  const L = rotulos(lang, a.rotulos), m = obra.meta ?? {}, isbn = a.isbn || m.isbn;
  const t = a.textoCreditos.trim() || [`© ${[m.year, m.author].filter(Boolean).join(" ")}`, ...(m.colaboradores?.trim() ? ["", ...m.colaboradores.trim().split("\n")] : []), "", m.derechos?.trim() || L.derechos].join("\n");
  return (isbn ? `${t}\n\nISBN: ${isbn}` : t).split("\n");
}

export interface Final { id: "glosario" | "gracias" | "autor"; titulo: string; parrafos: string[]; terminos?: [string, string][] }
// Secciones finales con texto, en párrafos.
export function finales(a: Ajustes, lang: string): Final[] {
  const L = rotulos(lang, a.rotulos), orden = new Intl.Collator(lang || "es", { sensitivity: "base" });
  const terminos = (a.glosario ? a.glosa ?? [] : []).filter(([t, d]) => t.trim() && d.trim()).sort((x, y) => orden.compare(x[0], y[0]));
  return [
    ...(terminos.length ? [{ id: "glosario" as const, titulo: L.glosario, parrafos: terminos.map(([t, d]) => `${t}: ${d}`), terminos }] : []),
    ...([["gracias", L.gracias, a.agradecimientos], ["autor", L.autor, a.sobreAutor]] as const).filter(([, , t]) => t.trim())
      .map(([id, titulo, t]) => ({ id, titulo, parrafos: t.split(/\n+/).map((p) => p.trim()).filter(Boolean) })),
  ];
}

// ---------- The entries of the index (MAQ-10) ----------
// «faro!historia» is the entry «historia» of «faro».
export const entradaDe = (x: string) => x.split("!").map((y) => y.trim()).filter(Boolean).join("!");
// In the order of the language of the work. An entry with only subentries is there too.
export function ordenarEntradas(ids: Iterable<string>, lang: string): string[][] {
  const orden = new Intl.Collator(lang || "es", { sensitivity: "base", numeric: true }), todas = new Set<string>();
  for (const id of ids) { const x = id.split("!"); x.forEach((_, k) => todas.add(x.slice(0, k + 1).join("!"))); }
  return [...todas].map((x) => x.split("!")).sort((x, y) => { for (let k = 0; ; k++) { if (x[k] === undefined || y[k] === undefined) return x.length - y.length; const d = orden.compare(x[k], y[k]) || (x[k] < y[k] ? -1 : x[k] > y[k] ? 1 : 0); if (d) return d; } });
}

export interface Preliminar { id: "anteportada" | "portada" | "creditos" | "dedicatoria" | "epigrafe"; titulo: string; lineas: { s: string; como?: "titulo" | "subtitulo" | "autor" | "sello" | "cursiva" | "pequeno" }[] }
// Lo que va antes del texto en Word y EPUB (el PDF coloca estas mismas piezas en sus páginas).
export function preliminares(obra: Node, a: Ajustes, lang: string): Preliminar[] {
  const L = rotulos(lang, a.rotulos), autor = obra.meta?.author ?? "", editorial = a.editorial || obra.meta?.editorial;
  const out: Preliminar[] = [];
  if (a.anteportada) out.push({ id: "anteportada", titulo: obra.title, lineas: [{ s: obra.title, como: "subtitulo" }] });
  if (a.portada) out.push({ id: "portada", titulo: L.portada, lineas: [
    { s: obra.title, como: "titulo" },
    ...(a.subtitulo ? [{ s: a.subtitulo, como: "subtitulo" as const }] : []),
    ...(autor ? [{ s: autor, como: "autor" as const }] : []),
    ...(editorial ? [{ s: editorial, como: "sello" as const }] : []),
  ] });
  if (a.creditos) out.push({ id: "creditos", titulo: L.creditos, lineas: creditos(obra, a, lang).map((s) => ({ s, como: "pequeno" })) });
  if (a.dedicatoria.trim()) out.push({ id: "dedicatoria", titulo: L.dedicatoria, lineas: a.dedicatoria.trim().split("\n").map((s) => ({ s, como: "cursiva" })) });
  if (a.epigrafe.trim()) out.push({ id: "epigrafe", titulo: L.epigrafe, lineas: a.epigrafe.trim().split("\n").map((s) => ({ s, como: "cursiva" })) });
  return out;
}
