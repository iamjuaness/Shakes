// Archivo › Importar desde: Markdown, texto, Word, una página web o Fountain. La lectura del documento (pura) está en importar.ts.
import { ACEPTA, Node, Project, firstScene, htmlFinal, newNode, scenes, sinEscribir, snapshot, totalWords } from "./tree";
import { choose, confirmAsk } from "./dialog";
import { anchoDePagina, reducir } from "./imagen";
import { t } from "./i18n";
import { Aviso, Documento, Est, estructura, leerDocumento, textoDe } from "./importar";
import { cabe, motivo } from "./limites";
import type { Comentario } from "./revision";
import { leerProyecto } from "./core/format/archivo";
import { elegir } from "./comun/guardar";
import { nfc } from "./texto";

export type ImportKind = "md" | "docx" | "html" | "fountain";
const EXT: Record<ImportKind, string> = { md: ".md,.markdown,.txt", docx: ".docx", html: ".html,.htm,.xhtml", fountain: ".fountain,.spmd,.txt" };
interface Destino { project: Project; setProject: (f: (p: Project) => Project) => void; openScene: (id: string) => void; notify: (msg: string) => void }

const aNodo = (e: Est): Node => ({ ...newNode(e.tipo, 0), title: nfc(e.titulo), content: e.tipo === "chapter" ? nfc(e.html) : undefined, children: e.hijos.map(aNodo) });

// What the user wants with the changes that the document has without a decision (REV-04).
export type ConCambios = "conservar" | "aceptar" | "rechazar";
// The parts and the chapters of the document, with the comments and the recorded changes that they have. It does not touch the project.
export async function montar(d: Documento, titulo: string, que: ConCambios = "conservar"): Promise<{ children: Node[]; comentarios: Comentario[]; cambios: Documento["cambios"] }> {
  const bloques = que === "rechazar" ? d.bloques.map((b) => (b.original === undefined ? b : { ...b, t: b.original, html: undefined })) : d.bloques;
  const { resolverHtml } = d.cambios.length && que !== "conservar" ? await import("./cambios") : { resolverHtml: (html: string) => html };
  const arbol = estructura(bloques, titulo, d.capitulo), dueno = new Map<string, string>(), textos: string[] = [];
  const ir = (e: Est): Node => {
    const n = aNodo(e), content = n.content && resolverHtml(n.content, que === "aceptar", d.cambios), children = e.hijos.map(ir);
    if (content) textos.push(content);
    for (const id of [...(e.coms ?? []), ...[...(content ?? "").matchAll(/ data-c="([^"]+)"/g)].map((m) => m[1])]) dueno.set(id, n.id);
    return { ...n, ...(content === undefined ? {} : { content }), children };
  };
  const children = arbol.map(ir), todo = textos.join("\n"), ahora = new Date().toISOString(), primero = children.map(firstScene).find(Boolean)?.id ?? "";
  // The comment of a text that is not there now is on its chapter.
  const comentarios = d.comentarios.map(({ capitulo: _, ...c }): Comentario => ({ ...c, cap: dueno.get(c.id) ?? primero, cita: todo.includes(` data-c="${c.id}"`) ? c.cita : "", fecha: c.fecha || ahora }));
  return { children, comentarios, cambios: d.cambios.filter((c) => todo.includes(c.id)) };
}

// Reemplaza el libro desde la raíz con la estructura que traiga el documento (partes y capítulos con su texto).
// Título del libro = el del documento o, si no lo trae, el nombre del archivo. Antes se guarda una copia; las fichas se conservan.
async function anadir(host: Destino, nombre: string, d: Documento) {
  const titulo = nfc(d.titulo ?? "") || nombre.replace(/\.[^.]+$/, ""), { avisos } = d;
  if (!estructura(d.bloques, titulo, d.capitulo).length) return host.notify(t("imp.empty"));
  const raiz = host.project.book;
  if (raiz.kind === "script") return host.notify(t("imp.script"));
  const enSaga = raiz.kind !== "book"; // en una saga/universo el archivo entra como libro nuevo; no se pisa nada
  let que: ConCambios = "conservar";
  if (d.cambios.length) {
    const op = ["conservar", "aceptar", "rechazar"] as const, i = await choose(t("imp.rev", { n: nombre, c: d.cambios.length }), op.map((x) => t(`imp.rev.${x}`)));
    if (i === null) return;
    que = op[i];
  }
  const { children, comentarios, cambios } = await montar(d, titulo, que);
  if (!children.length) return host.notify(t("imp.empty"));
  const datos = (m: Node["meta"]) => { const x = { ...m, author: m?.author || d.autor, blurb: m?.blurb || d.descripcion }; return x.author || x.blurb ? x : m; };
  const libro: Node = { ...newNode("book", 0), title: titulo, meta: datos(undefined), children };
  // Vista previa: lo que se ha reconocido y lo que se pierde, antes de tocar el proyecto.
  const cuantos = (ns: Node[], k: string): number => ns.reduce((n, x) => n + (x.kind === k ? 1 : 0) + cuantos(x.children, k), 0);
  const previa = "\n\n" + t("imp.previa", { t: titulo, p: cuantos(children, "part"), c: cuantos(children, "chapter"), w: totalWords(libro) }) + (comentarios.length ? "\n" + t("imp.previa.com", { n: comentarios.length }) : "") + avisos.map((a: Aviso) => "\n⚠ " + t(`imp.av.${a.que}`, { n: a.n })).join("");
  let alFinal = false;
  if (enSaga) { if (!(await confirmAsk(t("imp.askAdd", { n: nombre, r: raiz.title }) + previa))) return; }
  else {
    const i = await choose(t("imp.askReplace", { n: nombre }) + previa, [t("imp.op.reemplazar"), t("imp.op.final")]);
    if (i === null) return;
    alFinal = i === 1;
  }
  host.setProject((p) => {
    const q = { ...snapshot(p, t("snap.beforeImport"), true), book: enSaga ? { ...p.book, children: [...p.book.children, libro] } : alFinal ? { ...p.book, children: [...p.book.children, ...children] } : { ...p.book, title: titulo, meta: datos(p.book.meta), children } };
    const ext = { ...q.ext, ...(comentarios.length ? { comentarios: [...(q.ext?.comentarios ?? []), ...comentarios] } : {}), ...(cambios.length ? { revisiones: [...(q.ext?.revisiones ?? []), ...cambios] } : {}) };
    return sinEscribir(p, { ...q, ...(comentarios.length || cambios.length ? { ext } : {}), ...(!p.lang && d.idioma ? { lang: d.idioma } : {}) });
  });
  const first = children.map(firstScene).find(Boolean);
  if (first) host.openScene(first.id);
  host.notify(enSaga || alFinal ? t("imp.added", { n: titulo }) : t("imp.replaced", { n: nombre }));
}

// A script in Fountain (EXP-06): it replaces the script of the project, or goes after it. In a universe it is one more work.
async function anadirGuion(host: Destino, nombre: string, texto: string) {
  const { leerFountain } = await import("./guion/leerFountain"), { obra: suyo, comentarios } = leerFountain(nfc(texto)), raiz = host.project.book;
  const obra = { ...suyo, title: suyo.title || nombre.replace(/\.[^.]+$/, "") }, primera = firstScene(obra);
  if (!primera) return host.notify(t("imp.empty"));
  const propio = raiz.kind === "script";
  if (!propio && !ACEPTA[raiz.kind].includes("script")) return host.notify(t("imp.soloGuion"));
  const actos = obra.children.filter((n) => n.kind === "act").length, previa = "\n\n" + t("imp.previa.guion", { t: obra.title, a: actos, e: scenes(obra).length, w: totalWords(obra) }) + (comentarios.length ? "\n" + t("imp.previa.com", { n: comentarios.length }) : "");
  let alFinal = false;
  if (!propio) { if (!(await confirmAsk(t("imp.askAdd.guion", { n: nombre, r: raiz.title }) + previa))) return; }
  else {
    const i = await choose(t("imp.askReplace", { n: nombre }) + previa, [t("imp.op.reemplazar.guion"), t("imp.op.final.guion")]);
    if (i === null) return;
    alFinal = i === 1;
  }
  host.setProject((p) => {
    const q = snapshot(p, t("snap.beforeImport"), true), b = p.book;
    const book = !propio ? { ...b, children: [...b.children, obra] } : alFinal ? { ...b, children: [...b.children, ...obra.children] } : { ...b, title: obra.title, meta: { ...obra.meta, ...Object.fromEntries(Object.entries(b.meta ?? {}).filter(([, v]) => v)) }, children: obra.children };
    return sinEscribir(p, { ...q, book, ...(comentarios.length ? { ext: { ...q.ext, comentarios: [...(q.ext?.comentarios ?? []), ...comentarios] } } : {}) });
  });
  host.openScene(primera.id);
  host.notify(propio && !alFinal ? t("imp.replaced.guion", { n: nombre }) : t("imp.added.guion", { n: obra.title }));
}

// shortcut: 300 ppi for the page by default. Give the width of the project (`anchoDeImagenes`) if a large page needs more.
const foto = async (src: string) => reducir(new Blob([(await import("./leerHtml")).bytesDe(src) as BlobPart]), anchoDePagina(), true); // no `fetch(data:)`: la CSP del escritorio lo bloquea
// Lee el archivo y pasa sus imágenes a JPEG reducido, que es lo que guarda y exporta Shakes. Una imagen ilegible se quita y se cuenta.
async function leer(f: File): Promise<Documento> {
  cabe(f.size); // before it is in memory
  const datos = new Uint8Array(await f.arrayBuffer());
  if (/\.x?html?$/i.test(f.name)) return (await import("./leerPagina")).leerPagina(datos, foto);
  const d = leerDocumento(f.name, datos);
  let malas = 0;
  for (const b of d.bloques) {
    const src = b.bloque?.match(/^<img src="(data:image\/[^"]+)"/)?.[1];
    if (!src) continue;
    try {
      const r = await foto(src);
      b.bloque = b.bloque!.replace(src, r.url).replace(/data-w="\d+" data-h="\d+"/, `data-w="${r.w}" data-h="${r.h}"`);
    } catch { b.bloque = ""; malas++; }
  }
  if (malas) d.avisos.push({ que: "imagenes", n: malas });
  return d;
}

async function libroDe(texto: string) {
  const r = await leerProyecto(texto);
  if (!r.ok) throw new Error(r.error.message);
  return r.value.project.book;
}

// Lo que devuelve un lector (.shks, .docx, .html, .md o .txt) como árbol de capítulos, para revisarlo cambio a cambio.
// The text is the final one: the comparison itself finds what changed. The comments go apart, and find their place by their words.
export async function leerParaRevisar() {
  const f = await elegir([".shks,.shakes", EXT.docx, EXT.html, EXT.md].join());
  if (!f) return null;
  const nombre = f.name;
  if (/\.(shks|shakes)$/i.test(nombre)) return { nombre, libro: await libroDe(await f.text()), comentarios: [], sinTablas: false };
  const d = await leer(f);
  const final = (n: Node): Node => ({ ...n, ...(n.content === undefined ? {} : { content: htmlFinal(n.content) }), children: n.children.map(final) });
  const hijos = estructura(d.bloques, nombre.replace(/\.[^.]+$/, ""), d.capitulo).map((e) => final(aNodo(e)));
  if (!hijos.length) throw new Error("vacío");
  return { nombre, libro: { ...newNode("book", 0), children: hijos } as Node, comentarios: d.comentarios, sinTablas: true };
}

export async function importDoc(kind: ImportKind, host: Destino) {
  const f = await elegir(EXT[kind]);
  if (!f) return;
  if (kind === "fountain") return anadirGuion(host, f.name, textoDe(new Uint8Array(await f.arrayBuffer())).texto);
  let d: Documento;
  try { d = await leer(f); } catch (e) { return host.notify(motivo(e, t("imp.bad"))); }
  await anadir(host, f.name, d);
}
