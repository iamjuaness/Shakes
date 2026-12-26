// Reads an HTML page (EXP-06): the cleaning of a paste (EDI-10), and then the reader of the editor. The titles split the text as in Markdown.
// Test: node scripts/ida-vuelta.mjs
import { NUCLEO } from "./editorExtra";
import { cabe, hondo } from "./limites";
import { terminar, textoDe, type Aviso, type Bloque, type Documento } from "./importar";
import { docDe, htmlDe } from "./marcas";
import { limpiarPegado } from "./pegado";

const SUB = "\u0001"; // in a title: it is a title of the text of a chapter, and its level is the next letter

// `foto`: makes a picture of the file as Shakes keeps it. It fails if the picture is not readable.
export async function leerPagina(datos: Uint8Array, foto: (src: string) => Promise<{ url: string; w: number; h: number }>): Promise<Documento> {
  cabe(datos.length);
  const { texto, antiguo } = textoDe(datos), doc = new DOMParser().parseFromString(texto, "text/html"), { body } = doc, avisos: Aviso[] = [];
  const meta = (n: string) => doc.querySelector(`meta[name="${n}" i]`)?.getAttribute("content")?.trim() || undefined, capitulo = Number(body.dataset.capitulo) || undefined;
  body.querySelectorAll("nav,template,noscript,button").forEach((x) => x.remove());
  if (capitulo) { // the page is from Shakes (`printHtml`)
    body.querySelectorAll(":scope > .portada,:scope > h1 + .ficha").forEach((x) => x.remove());
    body.querySelectorAll('[class^="sub"]').forEach((h) => h.prepend(SUB + h.className[3]));
    body.querySelectorAll("small.nota").forEach((x) => { const s = doc.createElement("span"); x.querySelectorAll("br").forEach((b) => b.replaceWith("\n")); s.dataset.pie = encodeURIComponent(x.textContent!.trim().slice(1, -1)); x.replaceWith(s); });
    body.querySelectorAll<HTMLElement>(".imagen > img").forEach((x) => { x.dataset.ancho = String(parseInt(x.style.width, 10) || 100); const pie = x.nextElementSibling; if (pie?.localName === "figcaption") { x.dataset.leyenda = pie.textContent!.trim(); pie.remove(); } });
    body.querySelectorAll<HTMLElement>("hr.salto").forEach((x) => (x.dataset.salto = ""));
  }
  for (const x of body.querySelectorAll("ul,ol,table")) { let n = 1; for (let y = x.parentElement; y; y = y.parentElement) if (y.matches("ul,ol,table")) n++; hondo(n); }
  let perdidas = 0;
  for (const img of body.querySelectorAll("img")) {
    const r = /^data:image\//i.test(img.src) ? await foto(img.src).catch(() => null) : null; // a picture that is not in the file stays outside: Shakes does not go to the internet for it
    if (!r) { perdidas++; img.remove(); continue; }
    img.src = r.url;
    Object.assign(img.dataset, { w: r.w, h: r.h });
  }
  if (perdidas) avisos.push({ que: "imagenes", n: perdidas });
  if (antiguo && !/charset=["']?(?:iso-8859-1|windows-1252)/i.test(texto)) avisos.push({ que: "codificacion", n: 1 });
  const limpio = new DOMParser().parseFromString(htmlDe(docDe(limpiarPegado(body.innerHTML, capitulo ? { span: ["lang"] } : {}), NUCLEO, false)), "text/html");
  const bloques = [...limpio.body.children].map((el): Bloque => {
    const t = el.textContent!.replace(/\s+/g, " ").trim(), n = Number(/^h(\d)$/.exec(el.localName)?.[1]);
    if (n && t[0] === SUB) return { h: false, t: t.slice(2), bloque: `<h${t[1]}>${el.innerHTML.replace(new RegExp(`${SUB}.`), "")}</h${t[1]}>` };
    return n ? { h: true, n, t, html: el.innerHTML } : el.localName === "p" ? { h: false, t, html: el.innerHTML } : { h: false, t, bloque: el.outerHTML };
  });
  const datosObra = { autor: meta("author"), descripcion: meta("description"), idioma: doc.documentElement.lang || undefined };
  const d = terminar({ bloques, capitulo, comentarios: [], cambios: [], ...datosObra }, avisos);
  return { ...d, titulo: d.titulo ?? (doc.title.trim() || undefined) }; // the title of the page often has the name of the site too
}
