// Validación estructural de lo que se exporta (PUB-03 EPUB, PUB-04 DOCX, PUB-05 PDF). Se corre antes de guardar el archivo:
// si algo falla, no se escribe nada y el proyecto queda como estaba. No sustituye a epubcheck: busca lo que rompe un lector.
// Sin imports, para probarlo con node. Test: node src/validar.test.ts
type Archivos = Record<string, string | Uint8Array>;
const txt = (v: string | Uint8Array | undefined) => (typeof v === "string" ? v : v ? new TextDecoder().decode(v) : "");

// ¿Etiquetas bien anidadas? Ignora comentarios, CDATA, declaraciones y etiquetas vacías (`<br/>`).
export function bienFormado(xml: string): string | null {
  const pila: string[] = [];
  const sin = xml.replace(/<!--[\s\S]*?-->/g, "").replace(/<!\[CDATA\[[\s\S]*?\]\]>/g, "").replace(/<\?[\s\S]*?\?>/g, "").replace(/<!DOCTYPE[^>]*>/gi, "");
  for (const m of sin.matchAll(/<(\/?)([A-Za-z_][\w:.-]*)((?:"[^"]*"|'[^']*'|[^'">])*?)(\/?)>/g)) {
    const [, cierra, nombre, , vacia] = m;
    if (vacia) continue;
    if (!cierra) pila.push(nombre);
    else if (pila.pop() !== nombre) return `etiqueta de cierre inesperada </${nombre}>`;
  }
  return pila.length ? `etiqueta sin cerrar <${pila[pila.length - 1]}>` : null;
}

export function validarEpub(f: Archivos): string[] {
  const e: string[] = [];
  if (Object.keys(f)[0] !== "mimetype") e.push("mimetype debe ser el primer archivo");
  if (txt(f.mimetype) !== "application/epub+zip") e.push("mimetype incorrecto");
  const cont = txt(f["META-INF/container.xml"]);
  const raiz = /full-path="([^"]+)"/.exec(cont)?.[1];
  if (!raiz) { e.push("container.xml no apunta a un paquete"); return e; }
  const opf = txt(f[raiz]);
  if (!opf) { e.push(`falta ${raiz}`); return e; }
  const base = raiz.includes("/") ? raiz.slice(0, raiz.lastIndexOf("/") + 1) : "";
  for (const k of ["dc:title", "dc:identifier", "dc:language"]) if (!new RegExp(`<${k}[ >]`).test(opf)) e.push(`el paquete no tiene ${k}`);
  if (!/<meta[^>]*property="dcterms:modified"/.test(opf)) e.push("falta dcterms:modified");
  const items = [...opf.matchAll(/<item\b[^>]*>/g)].map((m) => ({ id: /\bid="([^"]+)"/.exec(m[0])?.[1] ?? "", href: /\bhref="([^"]+)"/.exec(m[0])?.[1] ?? "", props: /\bproperties="([^"]+)"/.exec(m[0])?.[1] ?? "" }));
  const ids = new Set(items.map((i) => i.id));
  for (const i of items) if (!i.href || !(base + i.href in f)) e.push(`el manifiesto cita ${i.href || "(vacío)"} y no existe`);
  if (!items.some((i) => i.props.split(/\s+/).includes("nav"))) e.push("el manifiesto no declara un documento de navegación");
  for (const m of opf.matchAll(/<itemref\b[^>]*idref="([^"]+)"/g)) if (!ids.has(m[1])) e.push(`el orden de lectura cita «${m[1]}», que no está en el manifiesto`);
  if (!/<itemref\b/.test(opf)) e.push("el orden de lectura está vacío");
  const paginas = new Map(items.filter((i) => /\.x?html$/.test(i.href)).map((i) => [i.href, txt(f[base + i.href])]));
  const senas = new Map([...paginas].map(([k, x]) => [k, [...x.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1])]));
  for (const [href, x] of paginas) {
    const m = bienFormado(x), suyos = senas.get(href)!;
    if (m) e.push(`${href}: ${m}`);
    if (!/<title>[^<]*\S[^<]*<\/title>/.test(x)) e.push(`${href}: sin título`);
    if (new Set(suyos).size < suyos.length) e.push(`${href}: un id repetido`);
    // Each link inside the book has a place, and each line of the index has a text.
    for (const [, a] of x.matchAll(/<a\b[^>]*\shref="([^"]*)"/g)) {
      if (/^[a-z][a-z\d+.-]*:/i.test(a)) continue;
      const [archivo, sena] = a.split("#"), de = senas.get(archivo || href);
      if (!de || (sena && !de.includes(sena))) e.push(`${href}: el enlace «${a}» no lleva a ningún sitio`);
    }
    for (const [, img] of x.matchAll(/<img\b([^>]*)>/g)) {
      const src = /\ssrc="([^"]*)"/.exec(img)?.[1] ?? "";
      if (!items.some((i) => i.href === src)) e.push(`${href}: la imagen «${src.slice(0, 40)}» no está en el manifiesto`);
      if (!/\salt="/.test(img)) e.push(`${href}: una imagen sin alt`);
    }
  }
  const nav = paginas.get(items.find((i) => i.props.split(/\s+/).includes("nav"))?.href ?? "") ?? "";
  if (/<a\b[^>]*>\s*<\/a>/.test(nav)) e.push("una línea del índice no tiene texto");
  if (/<ol>\s*<\/ol>/.test(nav)) e.push("el índice está vacío");
  return e;
}

export function validarDocx(f: Archivos): string[] {
  const e: string[] = [];
  for (const k of ["[Content_Types].xml", "_rels/.rels", "word/document.xml"]) if (!(k in f)) e.push(`falta ${k}`);
  for (const [k, v] of Object.entries(f)) if (/\.(xml|rels)$/.test(k)) { const m = bienFormado(txt(v)); if (m) e.push(`${k}: ${m}`); }
  const doc = txt(f["word/document.xml"]);
  if (doc && !/<w:body[ >]/.test(doc)) e.push("document.xml no tiene cuerpo");
  const tipos = txt(f["[Content_Types].xml"]);
  if (tipos && !/wordprocessingml\.document\.main\+xml/.test(tipos)) e.push("[Content_Types].xml no declara el documento principal");
  return e;
}

export function validarPdf(b: Uint8Array): string[] {
  const e: string[] = [];
  const cabeza = new TextDecoder().decode(b.slice(0, 8));
  const cola = new TextDecoder().decode(b.slice(Math.max(0, b.length - 1024)));
  if (!cabeza.startsWith("%PDF-")) e.push("no empieza con %PDF-");
  if (!cola.includes("%%EOF")) e.push("no termina con %%EOF");
  if (b.length < 200) e.push("el PDF está casi vacío");
  return e;
}
