// Reads a script in Fountain (EXP-06, https://fountain.io/syntax) as a node of Shakes. Each scene heading starts a scene, «#» starts an act, and a
// deeper section gives the name of a scene. A note becomes a comment. Test: node src/guion/fountain.test.ts
import { ancla } from "../anclas.ts";
import { enlazar, esc, plano, type Pieza } from "../leerMarkdown.ts";
import type { Comentario } from "../revision.ts";
import { newNode, type Node } from "../tree.ts";
import { ENCABEZADO, esNombre, esTransito, type Elem } from "./guion.ts";

const CLAVE = /^(title|credit|authors?|source|notes|draft date|date|contact|copyright|revision|format|título|autora?|créditos?|fuente|notas|fecha|contacto)\s*:(.*)$/i;
const NOTA = /\u0001(\d+)\u0001/g; // where a note was

const TOKEN = /\\([^\p{L}\p{N}\s])|(\*+|_+)/gu;
// Emphasis: «*» italics, «**» bold, «_» underline.
function enfasis(l: string): string {
  const ps: Pieza[] = [], poner = (s: string) => { if (s) ps.push({ html: esc(s), n: 0, total: 0, abre: false, cierra: false, antes: "", despues: "" }); };
  let i = 0;
  for (const m of l.matchAll(TOKEN)) {
    const en = m.index!, fin = en + m[0].length;
    poner(l.slice(i, en));
    i = fin;
    if (m[1]) poner(m[1]);
    else ps.push({ html: "", c: m[2][0], n: m[2].length, total: m[2].length, abre: /\S/.test(l[fin] ?? " "), cierra: /\S/.test(l[en - 1] ?? " "), antes: "", despues: "" });
  }
  poner(l.slice(i));
  return enlazar(ps, (c, dos) => (c === "_" ? "u" : dos ? "strong" : "em"));
}

export function leerFountain(texto: string, autor = ""): { obra: Node; comentarios: Comentario[] } {
  const obra: Node = { ...newNode("script", 1), title: "" }, comentarios: Comentario[] = [], fecha = new Date().toISOString();
  let ls = texto.replace(/^\ufeff/, "").replace(/\r\n?/g, "\n").replace(/\u0001/g, "").split("\n");

  // The title page: «Key: value» lines, or the value in the lines below with an indent. It ends at the first empty line.
  const primera = ls.findIndex((l) => l.trim());
  if (primera >= 0 && CLAVE.test(ls[primera])) {
    const datos: [string, string[]][] = [];
    let i = primera;
    for (; i < ls.length && ls[i].trim(); i++) {
      const m = /^\s/.test(ls[i]) ? null : /^([^:]+):(.*)$/.exec(ls[i]);
      if (m) datos.push([m[1].trim(), m[2].trim() ? [m[2].trim()] : []]); else datos[datos.length - 1][1].push(ls[i].trim());
    }
    ls = ls.slice(i);
    const otros: string[] = [], meta: Node["meta"] = {};
    for (const [k, v] of datos) {
      const s = plano(v.map(enfasis).join("\n"));
      if (!s) continue;
      if (/^(title|título)$/i.test(k)) obra.title = s.replace(/\n/g, " ");
      else if (/^(authors?|autora?)$/i.test(k)) meta.author = s.replace(/\n/g, ", ");
      else if (/^(draft date|date|fecha)$/i.test(k)) meta.year = /\b\d{4}\b/.exec(s)?.[0] ?? s;
      else if (/^(notes|notas)$/i.test(k)) otros.unshift(s);
      else if (!/^(credit|créditos?)$/i.test(k) || !/^(?:written )?by$|^(?:escrito )?por$/i.test(s)) otros.push(`${k}: ${s.replace(/\n/g, ", ")}`); // Shakes has no field for it: it stays in the synopsis
    }
    if (otros.length) meta.blurb = otros.join("\n");
    if (Object.keys(meta).length) obra.meta = meta;
  }

  // The notes, and what the writer took out («/* */»), are comments: no text goes away without a trace. A note has no empty line inside.
  const notas: string[] = [], junto = ls.join("\n");
  const sigue = (que: string) => { let en = -2; return (desde: number) => (en === -1 || en >= desde ? en : (en = junto.indexOf(que, desde))); }; // it does not look two times at the same text
  const finNota = sigue("]]"), finFuera = sigue("*/"), vacia = sigue("\n\n");
  let fuera = "", desde = 0;
  for (const m of junto.matchAll(/\[\[|\/\*/g)) {
    if (m.index! < desde) continue;
    const a = m.index! + 2, z = m[0] === "[[" ? finNota(a) : finFuera(a), corte = m[0] === "[[" ? vacia(a) : -1;
    if (z < 0 || (corte >= 0 && corte < z)) continue;
    fuera += `${junto.slice(desde, m.index)}\u0001${notas.push(junto.slice(a, z).trim()) - 1}\u0001`;
    desde = z + 2;
  }
  ls = (fuera + junto.slice(desde)).split("\n");

  let acto: Node | null = null, escena: Node | null = null, empezada = false, numero = 0, dialogo = false;
  let par: { e: Elem; ls: string[] } | null = null;
  const nueva = (titulo = "") => {
    escena = { ...newNode("scene", ++numero), content: "" };
    if (titulo) escena.title = titulo;
    (acto ?? obra).children.push(escena);
    empezada = false;
    return escena;
  };
  const comentar = (n: number, cita: string) => {
    if (!notas[n]) return "";
    const id = ancla(crypto.randomUUID());
    comentarios.push({ id, cap: (escena ?? nueva()).id, cita, texto: notas[n], autor, fecha });
    return id;
  };
  const cerrar = () => {
    if (!par) return;
    const { e, ls: suyas } = par, todo = suyas.join("\n"), unidas = todo.replace(NOTA, "").replace(/[ \t]+$/gm, "").trim();
    par = null;
    const cita = plano(unidas.split("\n").map(enfasis).join(" ")).replace(/\s+/g, " "), ids = [...todo.matchAll(NOTA)].map((m) => comentar(Number(m[1]), cita)).filter(Boolean);
    if (!unidas) return;
    const donde = escena ?? nueva();
    // An empty note between two groups of «*» keeps them apart, thus each part has its own emphasis.
    let html = todo.trim().split("\n").map((l) => l.trim().split(/\u0001\d+\u0001/).map(enfasis).join("").trimEnd()).filter(Boolean).join("<br>");
    for (const id of ids) html = `<span data-c="${id}">${html}</span>`;
    donde.content += `<p${e === "action" ? "" : ` data-sp="${e}"`}>${html}</p>`;
    empezada = true;
  };
  const linea = (e: Elem, s: string) => { if (par?.e !== e) { cerrar(); par = { e, ls: [] }; } par!.ls.push(s); };
  const sola = (e: Elem, s: string) => { cerrar(); linea(e, s); cerrar(); };

  ls.forEach((cruda, i) => {
    const l = cruda.trim(), s = l.replace(NOTA, "").trim(), antes = !ls[i - 1]?.trim(), despues = !ls[i + 1]?.trim();
    if (!l) { cerrar(); if (!(dialogo && cruda.length > 1)) dialogo = false; return; } // two spaces: the character goes on
    if (!s) { if (par) par.ls.push(l); else for (const m of l.matchAll(NOTA)) comentar(Number(m[1]), ""); return; }
    if (dialogo) { linea(/^\(.*\)$/.test(s) ? "paren" : "dialogue", l); return; }
    const nivel = /^(#+)\s*(.*)$/.exec(s);
    if (nivel) {
      cerrar();
      if (nivel[1].length > 1) nueva(nivel[2]);
      else { acto = { ...newNode("act", 1), title: nivel[2] }; escena = null; obra.children.push(acto); }
      return;
    }
    if (/^={3,}$/.test(s)) return cerrar(); // shortcut: a page break is not kept, until a script can have one
    if (s[0] === "=") { cerrar(); const n = escena ?? acto ?? nueva(); n.summary = [n.summary, s.slice(1).trim()].filter(Boolean).join("\n"); return; }
    const forzado = /^\.(?!\.)/.test(s);
    if (forzado || (antes && ENCABEZADO.test(s))) {
      const lugar = s.slice(forzado ? 1 : 0).replace(/\s*#[^#]+#$/, "").trim(), titulo = plano(enfasis(lugar)); // the number of the scene comes from its place
      if (!escena || (empezada && !/^(?:viñeta|panel)\b/i.test(titulo))) nueva(titulo); else if (/^\S+ \d+$/.test(escena.title)) escena.title = titulo;
      return sola("heading", lugar + (l.match(NOTA) ?? []).join(""));
    }
    const resto = l.replace(/^((?:\u0001\d+\u0001)*)./, "$1").trim();
    if (s[0] === "!") return linea("action", resto);
    if (s[0] === "~") return linea("music", resto);
    if (s[0] === ">") return /<$/.test(s) ? linea("action", resto.replace(/<(?=\W*$)/, "").trim()) : sola("transition", resto);
    if (s[0] === "@" || (antes && !despues && esNombre(s) && !esTransito(s))) { sola("character", (s[0] === "@" ? resto : l).replace(/\s*\^\s*$/, "")); dialogo = !despues; return; }
    if (antes && despues && esTransito(s)) return sola("transition", l);
    linea("action", l);
  });
  cerrar();
  return { obra, comentarios };
}
