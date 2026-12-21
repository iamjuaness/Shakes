// Archivo › Importar desde: Markdown, texto o Word. La lectura del documento (pura) está en importar.ts.
import { Node, Project, firstScene, newNode, snapshot, totalWords } from "./tree";
import { choose, confirmAsk } from "./dialog";
import { reducir } from "./imagen";
import { bytesDe } from "./export"; // no `fetch(data:)`: la CSP del escritorio lo bloquea
import { t } from "./i18n";
import { Aviso, Documento, Est, estructura, leerDocumento } from "./importar";
import { leerProyecto } from "./core/format/archivo";
import { elegir } from "../plugins/herramientas/_comun/guardar";

export type ImportKind = "md" | "docx";
interface Destino { project: Project; setProject: (f: (p: Project) => Project) => void; openScene: (id: string) => void; notify: (msg: string) => void }

const aNodo = (e: Est): Node => ({ ...newNode(e.tipo, 0), title: e.titulo, content: e.tipo === "chapter" ? e.html : undefined, children: e.hijos.map(aNodo) });

// Reemplaza el libro desde la raíz con la estructura que traiga el documento (partes y capítulos con su texto).
// Título del libro = nombre del archivo. Antes se guarda una copia; las fichas se conservan.
async function anadir(host: Destino, nombre: string, { bloques, avisos }: Documento) {
  const titulo = nombre.replace(/\.[^.]+$/, "");
  const lista = estructura(bloques, titulo);
  if (!lista.length) return host.notify(t("imp.empty"));
  const raiz = host.project.book;
  if (raiz.kind === "script") return host.notify(t("imp.script"));
  const enSaga = raiz.kind !== "book"; // en una saga/universo el archivo entra como libro nuevo; no se pisa nada
  const children = lista.map(aNodo);
  const libro: Node = { ...newNode("book", 0), title: titulo, children };
  // Vista previa: lo que se ha reconocido y lo que se pierde, antes de tocar el proyecto.
  const cuantos = (ns: Node[], k: string): number => ns.reduce((n, x) => n + (x.kind === k ? 1 : 0) + cuantos(x.children, k), 0);
  const previa = "\n\n" + t("imp.previa", { p: cuantos(children, "part"), c: cuantos(children, "chapter"), w: totalWords(libro) }) + avisos.map((a: Aviso) => "\n⚠ " + t(`imp.av.${a.que}`, { n: a.n })).join("");
  let alFinal = false;
  if (enSaga) { if (!(await confirmAsk(t("imp.askAdd", { n: nombre, r: raiz.title }) + previa))) return; }
  else {
    const i = await choose(t("imp.askReplace", { n: nombre }) + previa, [t("imp.op.reemplazar"), t("imp.op.final")]);
    if (i === null) return;
    alFinal = i === 1;
  }
  host.setProject((p) => ({ ...snapshot(p, t("snap.beforeImport"), true), book: enSaga ? { ...p.book, children: [...p.book.children, libro] } : alFinal ? { ...p.book, children: [...p.book.children, ...children] } : { ...p.book, title: titulo, children } }));
  const first = children.map(firstScene).find(Boolean);
  if (first) host.openScene(first.id);
  host.notify(enSaga || alFinal ? t("imp.added", { n: titulo }) : t("imp.replaced", { n: nombre }));
}

// Lee el archivo y pasa sus imágenes a JPEG reducido, que es lo que guarda y exporta Shakes. Una imagen ilegible se quita y se cuenta.
async function leer(f: File): Promise<Documento> {
  const d = leerDocumento(f.name, new Uint8Array(await f.arrayBuffer()));
  let malas = 0;
  for (const b of d.bloques) {
    const src = b.bloque?.match(/^<img src="(data:image\/[^"]+)"/)?.[1];
    if (!src) continue;
    try {
      const r = await reducir(new Blob([bytesDe(src) as BlobPart]), 1600);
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

// Lo que devuelve un lector (.shks, .docx, .md o .txt) como árbol de capítulos, para revisarlo cambio a cambio.
export async function leerParaRevisar() {
  const f = await elegir(".shks,.shakes,.docx,.md,.markdown,.txt");
  if (!f) return null;
  const nombre = f.name;
  if (/\.(shks|shakes)$/i.test(nombre)) return { nombre, libro: await libroDe(await f.text()), comentarios: [], sinTablas: false };
  const d = await leer(f);
  const hijos = estructura(d.bloques, nombre.replace(/\.[^.]+$/, "")).map(aNodo);
  if (!hijos.length) throw new Error("vacío");
  return { nombre, libro: { ...newNode("book", 0), children: hijos } as Node, comentarios: d.comentarios, sinTablas: true };
}

export async function importDoc(kind: ImportKind, host: Destino) {
  const f = await elegir(kind === "md" ? ".md,.markdown,.txt" : ".docx");
  if (!f) return;
  let d: Documento;
  try { d = await leer(f); } catch { return host.notify(t("imp.bad")); }
  await anadir(host, f.name, d);
}
