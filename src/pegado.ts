// Cleans the HTML that comes from another program before the editor reads it (EDI-10): Word, Google Docs, LibreOffice and web pages.
// It keeps the structure (titles, lists, quotes, tables, footnotes, scene cuts, bold, italics, links) and not the look.
// Test: node src/pegado.test.ts
import { esEnlace } from "./enlaces.ts";

export const esCorteEscena = (s: string) => /^\s*(?:(?:\*[\s\u00a0]*){3}|⁂)\s*$/.test(s);
const deEstilo = (el: Element, prop: string) => el.getAttribute("style")?.match(new RegExp(`(?:^|;)\\s*${prop}\\s*:\\s*([^;]+)`, "i"))?.[1].trim().toLowerCase() ?? "";
const texto = (n: Node) => (n.textContent ?? "").replace(/\u00a0/g, " ").trim();
const soltar = (el: Element) => el.replaceWith(...el.childNodes);

// A call and its note are two links, and each one goes to the other. The first is the call.
function notas(cuerpo: HTMLElement) {
  const destino = (a: Element) => { const id = a.getAttribute("href")!.slice(1); return id ? [...cuerpo.querySelectorAll("a[name],[id]")].find((x) => x.getAttribute("name") === id || x.id === id) : undefined; };
  const parejas = [...cuerpo.querySelectorAll('a[href^="#"]')].flatMap((a) => {
    const b = destino(a), vuelta = b && (b.matches("a[href]") ? b : b.querySelector('a[href^="#"]'));
    return vuelta?.getAttribute("href")?.startsWith("#") && destino(vuelta) && (destino(vuelta) === a || destino(vuelta)!.contains(a)) && a.compareDocumentPosition(vuelta) & 4 ? [[a, vuelta]] : [];
  });
  for (const [a, b] of parejas) {
    const caja = b.closest('[style*="mso-element:footnote"],[style*="mso-element:endnote"],[id^="sdfootnote"]:not(a),[id^="sdendnote"]:not(a)') ?? b.closest("li,p,div") ?? b;
    b.remove();
    const parrafos = [...caja.querySelectorAll("p")], dice = (parrafos.length ? parrafos : [caja]).map((p) => texto(p).replace(/\s+/g, " ")).filter(Boolean).join("\n");
    const lista = caja.parentElement;
    caja.remove();
    if (lista && lista !== cuerpo && !texto(lista)) lista.remove();
    const pie = cuerpo.ownerDocument.createElement("span"), alto = a.closest("sup");
    pie.setAttribute("data-pie", encodeURIComponent(dice));
    (alto && texto(alto) === texto(a) ? alto : a).replaceWith(pie);
  }
  if (parejas.length) while (cuerpo.lastElementChild?.matches("hr,br") || (cuerpo.lastElementChild && !texto(cuerpo.lastElementChild) && !cuerpo.lastElementChild.querySelector("[data-pie],img"))) cuerpo.lastElementChild.remove(); // the line above the notes
}

// Word writes each item as a paragraph, with its level in the style and its sign as text.
function listasDeWord(cuerpo: HTMLElement) {
  const { ownerDocument: doc } = cuerpo;
  let pila: { lista: Element; nivel: number }[] = [], ultimo: Element | null = null;
  for (const p of [...cuerpo.querySelectorAll<HTMLElement>('[style*="mso-list:"]')]) {
    const nivel = Number(/mso-list:[^;]*?level(\d)/i.exec(p.getAttribute("style")!)?.[1]);
    if (!nivel) continue;
    const marca = [...p.querySelectorAll('[style*="mso-list:"]')].find((x) => /ignore/i.test(deEstilo(x, "mso-list"))), signo = marca ? texto(marca) : "";
    if (!p.matches("p")) { if (marca) marca.replaceWith(signo + " "); continue; } // a title with a number keeps it
    marca?.remove();
    const num = /^\(?(?:(\d+)|[a-z]{1,5})[.)]/i.exec(signo), tipo = num ? "ol" : "ul";
    let sigue = p.previousElementSibling;
    if (sigue && sigue === ultimo) while (pila.length && pila[pila.length - 1].nivel > nivel) pila.pop(); else pila = [];
    let cima = pila[pila.length - 1];
    if (cima?.nivel === nivel && cima.lista.localName !== tipo) { pila.pop(); cima = pila[pila.length - 1]; if (!cima) sigue = null; }
    if (cima?.nivel !== nivel) {
      const lista = doc.createElement(tipo);
      if (Number(num?.[1]) > 1) lista.setAttribute("start", num![1]);
      if (cima) cima.lista.lastElementChild!.append(lista); else p.before(lista);
      if (!cima) ultimo = lista;
      pila.push((cima = { lista, nivel }));
    }
    const li = doc.createElement("li");
    cima.lista.append(li);
    li.append(p);
  }
}

const MARCAS: [prop: string, vale: RegExp, tag: string][] = [["font-weight", /^(?:bold|bolder|[6-9]00)/, "strong"], ["font-style", /italic|oblique/, "em"], ["text-decoration(?:-line)?", /underline/, "u"], ["text-decoration(?:-line)?", /line-through/, "s"]];
const BLOQUE = "p,h1,h2,h3,h4,h5,h6,li,div,blockquote,td,th,pre,ul,ol,table";
const GUARDA: Record<string, string[]> = { a: ["href"], ol: ["start"], td: ["colspan", "rowspan"], th: ["colspan", "rowspan"], img: ["src", "alt", "data-w", "data-h", "data-ancho", "data-leyenda", "data-tam", "data-donde"], span: ["data-pie"], hr: ["data-salto"] };

// `mas`: other attributes that stay, by tag. Word puts the language on each piece of a text, thus `lang` stays only if the page is from Shakes.
export function limpiarPegado(html: string, mas: Record<string, string[]> = {}): string {
  html = html.normalize("NFC");
  if (html.includes("data-pm-slice")) return html; // it comes from Shakes
  const doc = new DOMParser().parseFromString(html, "text/html"), { body } = doc;
  const programa = /\bmso-|class="?Mso|docs-internal-guid|name="?generator"? content="(?:LibreOffice|OpenOffice)/i.test(html); // here, an empty paragraph is only space
  const ver = doc.createNodeIterator(body, 128 /* comments */), fuera: Node[] = [];
  while (ver.nextNode()) fuera.push(ver.referenceNode);
  fuera.forEach((n) => n.parentNode?.removeChild(n));
  // The comments of Word, and what its revisions deleted.
  body.querySelectorAll('style,script,title,meta,link,xml,[style*="mso-element:comment-list"],.msocomanchor,.MsoCommentReference,del[datetime]').forEach((x) => x.remove());
  body.querySelectorAll('[style*="mso-spacerun"],.Apple-converted-space').forEach((x) => (x.textContent = " "));
  body.querySelectorAll("b,strong").forEach((x) => { if (/^(?:normal|[1-5]00)/.test(deEstilo(x, "font-weight"))) soltar(x); }); // Google Docs puts all the text in a <b> that is not bold
  notas(body);
  listasDeWord(body);
  for (const p of body.querySelectorAll("p.MsoTitle")) { const h = doc.createElement("h1"); h.append(...p.childNodes); p.replaceWith(h); }

  for (const el of [...body.querySelectorAll("*")].reverse()) {
    const tag = el.localName;
    if (tag === "a" && !esEnlace(el.getAttribute("href") ?? "")) { soltar(el); continue; }
    if (el.hasAttribute("style") && texto(el) && !el.matches("table,tbody,tr,ul,ol")) for (const [prop, vale, marca] of MARCAS) {
      if (!vale.test(deEstilo(el, prop)) || (marca === "u" && (tag === "a" || el.closest("a") || el.querySelector("a"))) || (marca === "strong" && el.closest("h1,h2,h3,h4,h5,h6"))) continue;
      if (el.querySelector(BLOQUE)) continue; // a mark cannot have paragraphs inside
      const m = doc.createElement(marca);
      m.append(...el.childNodes);
      el.append(m);
    }
    for (const { name } of [...el.attributes]) if (!GUARDA[tag]?.includes(name) && !mas[tag]?.includes(name)) el.removeAttribute(name);
    if ((tag === "ul" || tag === "ol") && el.parentElement?.matches("ul,ol")) { const li = el.previousElementSibling; if (li?.localName === "li") li.append(el); }
    if (tag === "p" && !el.closest("li,td,th") && esCorteEscena(texto(el))) { el.replaceWith(doc.createElement("hr")); continue; }
    if (programa && ((tag === "p" && !texto(el) && !el.querySelector("img,hr,[data-pie]") && !el.closest("td,th")) || (tag === "br" && el.parentElement?.matches("body,div,ul,ol") && !hermanoTexto(el)))) el.remove();
  }
  return body.innerHTML;
}
// A <br> next to a text that has no paragraph is a line break. Between paragraphs, it is only space.
const hermanoTexto = (el: Element) => [el.previousSibling, el.nextSibling].some((n) => n && (n.nodeType === 3 ? !!n.textContent!.trim() : !(n as Element).matches(BLOQUE + ",br,hr")));
