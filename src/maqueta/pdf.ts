// Escribe el PDF de una maqueta, con las fuentes incrustadas. Se genera aquí (sin diálogo de impresión, que añadía
// fecha, título y dirección del navegador).
// Test: node src/imprenta.test.ts
import { zlibSync } from "fflate";
import { PT, type Maqueta } from "./componer.ts";
import { letraDe, type Familia, type Glifo, type Letra } from "./fuentes.ts";
import { leerIcc, sRgb } from "./icc.ts";
import { recortar } from "./recorte.ts";
import { xml } from "../leerHtml.ts";

const bytes = (s: string) => { const b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b; }; // bucle simple: con Uint8Array.from un libro largo tardaba 20 veces más
const hex = (n: number) => n.toString(16).padStart(4, "0");
// Texto de metadatos en UTF-16 (acentos y cualquier alfabeto).
const utf16 = (s: string) => "<FEFF" + Array.from({ length: s.length }, (_, i) => hex(s.charCodeAt(i))).join("") + ">";

const n2 = (x: number) => x.toFixed(2);
const rgb = (c = "#000000") => [1, 3, 5].map((i) => (parseInt(c.slice(i, i + 2), 16) / 255).toFixed(3)).join(" ");
// An address in a PDF has only ASCII, and its parentheses have a «\».
const direccion = (u: string) => u.replace(/[^\x21-\x7e]+/g, (x) => encodeURIComponent(x)).replace(/[()\\]/g, "\\$&");
const unicode = (s: string) => Array.from({ length: s.length }, (_, i) => hex(s.charCodeAt(i))).join("");
// JPEG: tamaño en píxeles y componentes, del marcador SOF.
function jpeg(data: Uint8Array) {
  for (let i = 2; i + 9 < data.length; i += 2 + ((data[i + 2] << 8) | data[i + 3])) {
    const marca = data[i + 1];
    if (marca >= 0xc0 && marca <= 0xc2) return { h: (data[i + 5] << 8) | data[i + 6], w: (data[i + 7] << 8) | data[i + 8], comps: data[i + 9] };
  }
  return null;
}

// El compresor del sistema trabaja fuera del hilo de la pantalla y es más rápido; donde no existe, se usa el de fflate.
async function comprimido(data: Uint8Array): Promise<Uint8Array> {
  if (typeof CompressionStream === "undefined") return zlibSync(data);
  return new Uint8Array(await new Response(new Blob([data as BlobPart]).stream().pipeThrough(new CompressionStream("deflate"))).arrayBuffer());
}

export interface Datos { titulo: string; autor?: string; idioma?: string; resumen?: string; materias?: string }
// For a printer (MAQ-07): the paper has the bleed, and the marks where the printer cuts. With the profile of the printer, the file is a PDF/X-4.
// sangrado: in mm. A cover already has its own.
export interface Imprenta { sangrado: number; marcas?: boolean; icc?: Uint8Array }
const MARCA = 5 * PT; // the length of a mark

// Without `imprenta`, the PDF is for a screen (MAQ-08): bookmarks, links, language and title.
export async function maquetaPdf(m: Maqueta, familia: Familia, info: Datos, imprenta?: Imprenta): Promise<Uint8Array> {
  const icc = imprenta?.icc && leerIcc(imprenta.icc);
  if (imprenta?.icc && !icc) throw new Error("ICC");
  const tareas: Promise<void>[] = []; // compresiones en marcha: se esperan todas antes de escribir el archivo
  const objs: Uint8Array[][] = [];
  const reservar = () => objs.push([]);
  const definir = (id: number, cuerpo: string) => (objs[id - 1] = [bytes(cuerpo)]);
  const objeto = (cuerpo: string) => { const id = reservar(); definir(id, cuerpo); return id; };
  const flujo = (data: Uint8Array, extra = "", comprimir = true) => {
    const id = reservar();
    const poner = (d: Uint8Array) => { objs[id - 1] = [bytes(`<< /Length ${d.length}${comprimir ? " /Filter /FlateDecode" : ""} ${extra} >>\nstream\n`), d, bytes("\nendstream")]; };
    if (comprimir) tareas.push(comprimido(data).then(poner)); else poner(data);
    return id;
  };

  const catalogo = reservar(), raiz = reservar(), hojas = m.paginas.map(reservar);

  // The boxes: trim is the final size, bleed adds what the printer cuts, and media adds the marks. A cover comes with its bleed (`sangre`).
  const suya = m.sangre ?? 0, sangre = suya || (imprenta?.sangrado ?? 0) * PT, fuera = imprenta?.marcas ? Math.max(0, 3 * PT - sangre) + MARCA : 0, mueve = fuera + sangre - suya; // a mark is 3 mm or more from the final size
  const ancho = m.w + 2 * mueve, alto = m.h + 2 * mueve, caja = (d: number) => `[${n2(d)} ${n2(d)} ${n2(ancho - d)} ${n2(alto - d)}]`;
  const cajas = `/MediaBox [0 0 ${n2(ancho)} ${n2(alto)}] /BleedBox ${caja(fuera)} /TrimBox ${caja(fuera + sangre)}`;
  const t0 = fuera + sangre, marcas = !fuera ? "" : `0 G 0.25 w ${[t0, ancho - t0].flatMap((x) => [[x, 0, x, MARCA], [x, alto - MARCA, x, alto]]).concat([t0, alto - t0].flatMap((y) => [[0, y, MARCA, y], [ancho - MARCA, y, ancho, y]])).map(([x, y, x2, y2]) => `${n2(x)} ${n2(y)} m ${n2(x2)} ${n2(y2)} l S`).join(" ")}\n`;
  // Black is gray, and thus only black ink. The other colors have the profile sRGB, so that the printer knows what they are.
  const perfil = imprenta ? flujo(sRgb(), "/N 3 /Alternate /DeviceRGB") : 0;
  const tinta = (c = "#000000") => (c === "#000000" ? "0 g" : imprenta ? `/CS0 cs ${rgb(c)} sc` : `${rgb(c)} rg`);

  // Texto ya formado (ligaduras e interletraje) y glifos que usa cada archivo de fuente (anchos y copia del texto).
  // Cada archivo es un recurso: estilo + número («r0», «r1»…).
  const usados = new Map<string, { e: Letra; p: number; u: Map<number, string> }>();
  // Las palabras se repiten: cada una se forma y se escribe una vez. Un tramo por archivo de fuente; el interletraje va como
  // ajuste dentro de TJ (milésimas, positivo = junta).
  interface Tramo { p: number; tj: string }
  const formadas = new Map<Letra, Map<string, Tramo[]>>(), cids = new Map<string, (g: number) => number>(); // cids: a font can have its own numbers
  const de = (f: Letra) => formadas.get(f) ?? formadas.set(f, new Map()).get(f)!;
  const apuntar = (t: { f: Letra; s: string }) => {
    if (de(t.f).has(t.s)) return;
    de(t.f).set(t.s, []);
    for (const g of letraDe(familia, t.f).formar(t.s)) {
      const clave = `${t.f}${g.p}`;
      let x = usados.get(clave);
      if (!x) usados.set(clave, (x = { e: t.f, p: g.p, u: new Map() }));
      x.u.set(g.g, g.t);
    }
  };
  const formar = (t: { f: Letra; s: string }): Tramo[] => {
    const ya = de(t.f).get(t.s);
    if (ya) return ya;
    const glifos: Glifo[] = letraDe(familia, t.f).formar(t.s), tramos: Tramo[] = [];
    for (let i = 0; i < glifos.length;) {
      const p = glifos[i].p, cid = cids.get(`${t.f}${p}`)!;
      let tj = "[<";
      for (; i < glifos.length && glifos[i].p === p; i++) {
        const g = glifos[i];
        tj += letraDe(familia, t.f).courier ? g.g.toString(16).padStart(2, "0") : hex(cid(g.g));
        if (g.kx) tj += `> ${+(-g.kx * 1000).toFixed(1)} <`;
      }
      tramos.push({ p, tj: tj + ">] TJ\n" });
    }
    de(t.f).set(t.s, tramos);
    return tramos;
  };
  for (const pag of m.paginas) pag.textos.forEach(apuntar); // antes que las páginas: los recursos de fuente van en todas
  formadas.clear();
  const recursos: string[] = [];
  [...usados].forEach(([clave, { e, p, u }], n) => {
    const f = letraDe(familia, e), d = f.partes[p];
    let id: number;
    if (!d) id = objeto(`<< /Type /Font /Subtype /Type1 /BaseFont /${f.courier} /Encoding /WinAnsiEncoding >>`);
    else {
      const k = 1000 / d.upm, nombre = `SHKS${String.fromCharCode(65 + Math.floor(n / 26), 65 + (n % 26))}+Libro-${clave}`; // six letters and «+»: only some glyphs of the font are in the file
      const { data, cid: numero } = recortar(d, new Set(u.keys())), archivo = flujo(data, d.cff ? "/Subtype /CIDFontType0C" : `/Length1 ${data.length}`);
      cids.set(clave, numero);
      const desc = objeto(`<< /Type /FontDescriptor /FontName /${nombre} /Flags ${4 + (d.angulo ? 64 : 0)} /FontBBox [${d.caja.map((v) => Math.round(v * k)).join(" ")}] /ItalicAngle ${d.angulo.toFixed(1)} /Ascent ${Math.round(d.ascenso * k)} /Descent ${Math.round(d.descenso * k)} /CapHeight ${Math.round(f.capAlto * 1000)} /StemV 80 /FontFile${d.cff ? 3 : 2} ${archivo} 0 R >>`);
      const gs = [...u.keys()].sort((a, b) => numero(a) - numero(b));
      const cid = objeto(`<< /Type /Font /Subtype /CIDFontType${d.cff ? 0 : 2} /BaseFont /${nombre} /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /FontDescriptor ${desc} 0 R${d.cff ? "" : " /CIDToGIDMap /Identity"} /W [${gs.map((g) => `${numero(g)} [${Math.round(d.avance(g) * k)}]`).join(" ")}] >>`);
      const pares = gs.filter((g) => g).map((g) => `<${hex(numero(g))}> <${unicode(u.get(g)!)}>`);
      let mapa = "/CIDInit /ProcSet findresource begin 12 dict begin begincmap /CMapName /Adobe-Identity-UCS def /CMapType 2 def 1 begincodespacerange <0000> <FFFF> endcodespacerange\n";
      for (let i = 0; i < pares.length; i += 100) { const g = pares.slice(i, i + 100); mapa += `${g.length} beginbfchar\n${g.join("\n")}\nendbfchar\n`; }
      const uni = flujo(bytes(mapa + "endcmap CMapName currentdict /CMap defineresource pop end end"));
      id = objeto(`<< /Type /Font /Subtype /Type0 /BaseFont /${nombre} /Encoding /Identity-H /DescendantFonts [${cid} 0 R] /ToUnicode ${uni} 0 R >>`);
    }
    recursos.push(`/${clave} ${id} 0 R`);
  });

  // Cada imagen se guarda una vez aunque se repita.
  const fotos = new Map<string, { nombre: string; id: number }>();
  for (const p of m.paginas) for (const i of p.imagenes ?? []) {
    const b64 = i.src.match(/^data:image\/jpeg;base64,(.+)$/)?.[1];
    if (!b64 || fotos.has(i.src)) continue;
    const data = bytes(atob(b64)), t = jpeg(data);
    if (t) fotos.set(i.src, { nombre: `Im${fotos.size}`, id: flujo(data, `/Type /XObject /Subtype /Image /Width ${t.w} /Height ${t.h} /ColorSpace ${t.comps === 1 ? "/DeviceGray" : t.comps === 4 ? "/DeviceCMYK /Decode [1 0 1 0 1 0 1 0]" : perfil ? `[/ICCBased ${perfil} 0 R]` : "/DeviceRGB"} /BitsPerComponent 8 /Filter /DCTDecode`, false) });
  }

  // A link to a place of the book: the page has the name of that place.
  const lugares = new Map(m.paginas.flatMap((p, i) => (p.anclas ?? []).map((x) => [x.id, [i, x.y] as const])));
  const destino = (i: number, y: number) => `[${hojas[i]} 0 R /XYZ null ${n2(m.h - Math.max(0, y) + mueve)} null]`;
  m.paginas.forEach((p, numero) => {
    const rects = (encima: boolean) => (p.rects ?? []).filter((r) => !!r.encima === encima)
      .map((r) => `${tinta(r.color)} ${n2(r.x)} ${n2(m.h - r.y - r.h)} ${n2(r.w)} ${n2(r.h)} re f\n`).join("");
    let c = `${marcas}${mueve ? `1 0 0 1 ${n2(mueve)} ${n2(mueve)} cm ` : ""}${rects(false)}`;
    const usadas = new Set<{ nombre: string; id: number }>();
    for (const i of p.imagenes ?? []) {
      const f = fotos.get(i.src);
      if (!f) continue;
      usadas.add(f);
      const recorte = i.marco ? `${n2(i.marco.x)} ${n2(m.h - i.marco.y - i.marco.h)} ${n2(i.marco.w)} ${n2(i.marco.h)} re W n ` : "";
      c += `q ${recorte}${n2(i.w)} 0 0 ${n2(i.h)} ${n2(i.x)} ${n2(m.h - i.y - i.h)} cm /${f.nombre} Do Q\n`;
    }
    c += rects(true);
    c += "BT\n";
    let fuente = "", color: string | undefined = "";
    p.textos.forEach((t) => {
      if (t.color !== color) { c += `${tinta(t.color)}\n`; color = t.color; }
      c += t.giro ? `0 -1 1 0 ${n2(t.x)} ${n2(m.h - t.y)} Tm ` : `1 0 0 1 ${n2(t.x)} ${n2(m.h - t.y)} Tm `;
      for (const { p: parte, tj } of formar(t)) {
        const ff = `/${t.f}${parte} ${n2(t.size)} Tf`;
        if (ff !== fuente) { c += ff + " "; fuente = ff; }
        c += tj;
      }
    });
    const contenido = flujo(bytes(c + "ET"));
    const enlaces = (imprenta ? [] : p.enlaces ?? []).flatMap((e) => {
      const lugar = e.href[0] === "#" ? lugares.get(e.href.slice(1)) : undefined;
      if (e.href[0] === "#" && !lugar) return [];
      return [objeto(`<< /Type /Annot /Subtype /Link /Border [0 0 0] /Rect [${n2(e.x + mueve)} ${n2(m.h - e.y - e.h + mueve)} ${n2(e.x + e.w + mueve)} ${n2(m.h - e.y + mueve)}] ${lugar ? `/Dest ${destino(...lugar)}` : `/A << /S /URI /URI (${direccion(e.href)}) >>`} >>`)];
    });
    definir(hojas[numero], `<< /Type /Page /Parent ${raiz} 0 R ${cajas} /Resources << /Font << ${recursos.join(" ")} >>${perfil ? ` /ColorSpace << /CS0 [/ICCBased ${perfil} 0 R] >>` : ""}${usadas.size ? ` /XObject << ${[...usadas].map((f) => `/${f.nombre} ${f.id} 0 R`).join(" ")} >>` : ""} >>${enlaces.length ? ` /Annots [${enlaces.map((i) => `${i} 0 R`).join(" ")}]` : ""} /Contents ${contenido} 0 R >>`);
  });
  // The bookmarks: the parts have their chapters inside (MAQ-08).
  let marcadores = 0;
  const indice = imprenta ? [] : m.indice ?? [];
  if (indice.length) {
    marcadores = reservar();
    const ids = indice.map(reservar), madre: number[] = [], hijos = new Map<number, number[]>(); // -1: the root
    indice.forEach((x, k) => { let q = k - 1; while (q >= 0 && indice[q].hondo >= x.hondo) q = madre[q]; madre.push(q); hijos.set(q, [...(hijos.get(q) ?? []), k]); });
    const extremos = (k: number) => { const xs = hijos.get(k); return xs ? ` /First ${ids[xs[0]]} 0 R /Last ${ids[xs[xs.length - 1]]} 0 R /Count ${xs.length}` : ""; };
    indice.forEach((x, k) => {
      const xs = hijos.get(madre[k])!, i = xs.indexOf(k);
      definir(ids[k], `<< /Title ${utf16(x.titulo)} /Parent ${madre[k] < 0 ? marcadores : ids[madre[k]]} 0 R${i ? ` /Prev ${ids[xs[i - 1]]} 0 R` : ""}${i + 1 < xs.length ? ` /Next ${ids[xs[i + 1]]} 0 R` : ""}${extremos(k).replace("/Count ", "/Count -")} /Dest ${destino(x.pagina, x.y)} >>`);
    });
    definir(marcadores, `<< /Type /Outlines${extremos(-1)} >>`);
  }
  // The same data goes in the dictionary and in the XMP: a preflight compares them.
  const ahora = new Date(), iso = ahora.toISOString().slice(0, 19) + "Z", fecha = `(D:${iso.replace(/\D/g, "")}Z)`, id = Array.from(crypto.getRandomValues(new Uint8Array(16)), (x) => x.toString(16).padStart(2, "0")).join("");
  const x4 = !!icc && ![...usados.values()].some((x) => letraDe(familia, x.e).courier), alt = (x: string) => `<rdf:Alt><rdf:li xml:lang="x-default">${xml(x)}</rdf:li></rdf:Alt>`;
  const xmp = `<?xpacket begin="\u{feff}" id="W5M0MpCehiHzreSzNTczkc9d"?><x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><rdf:Description rdf:about="" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:xmp="http://ns.adobe.com/xap/1.0/" xmlns:pdf="http://ns.adobe.com/pdf/1.3/" xmlns:xmpMM="http://ns.adobe.com/xap/1.0/mm/" xmlns:pdfxid="http://www.npes.org/pdfx/ns/id/"><dc:format>application/pdf</dc:format><dc:title>${alt(info.titulo)}</dc:title>${info.autor ? `<dc:creator><rdf:Seq><rdf:li>${xml(info.autor)}</rdf:li></rdf:Seq></dc:creator>` : ""}${info.resumen ? `<dc:description>${alt(info.resumen)}</dc:description>` : ""}${info.idioma ? `<dc:language><rdf:Bag><rdf:li>${xml(info.idioma)}</rdf:li></rdf:Bag></dc:language>` : ""}${info.materias ? `<pdf:Keywords>${xml(info.materias)}</pdf:Keywords>` : ""}<xmp:CreateDate>${iso}</xmp:CreateDate><xmp:ModifyDate>${iso}</xmp:ModifyDate><xmp:MetadataDate>${iso}</xmp:MetadataDate><xmp:CreatorTool>Shakes</xmp:CreatorTool><pdf:Producer>Shakes</pdf:Producer><pdf:Trapped>False</pdf:Trapped><xmpMM:DocumentID>uuid:${id}</xmpMM:DocumentID><xmpMM:VersionID>1</xmpMM:VersionID><xmpMM:RenditionClass>default</xmpMM:RenditionClass>${x4 ? "<pdfxid:GTS_PDFXVersion>PDF/X-4</pdfxid:GTS_PDFXVersion>" : ""}</rdf:Description></rdf:RDF></x:xmpmeta><?xpacket end="w"?>`;
  const metadatos = flujo(new TextEncoder().encode(xmp), "/Type /Metadata /Subtype /XML", false);
  const salida = x4 ? ` /OutputIntents [<< /Type /OutputIntent /S /GTS_PDFX /OutputConditionIdentifier ${utf16(icc!.nombre || "Custom")} /Info ${utf16(icc!.nombre || "Custom")} /DestOutputProfile ${flujo(imprenta!.icc!, `/N ${icc!.n}`)} 0 R >>]` : "";
  definir(catalogo, `<< /Type /Catalog /Pages ${raiz} 0 R /Metadata ${metadatos} 0 R${info.idioma ? ` /Lang ${utf16(info.idioma)}` : ""} /ViewerPreferences << /DisplayDocTitle true >>${marcadores ? ` /Outlines ${marcadores} 0 R /PageMode /UseOutlines` : ""}${salida} >>`);
  definir(raiz, `<< /Type /Pages /Count ${hojas.length} /Kids [${hojas.map((i) => `${i} 0 R`).join(" ")}] >>`);
  const meta = objeto(`<< /Title ${utf16(info.titulo)}${info.autor ? ` /Author ${utf16(info.autor)}` : ""}${info.resumen ? ` /Subject ${utf16(info.resumen)}` : ""}${info.materias ? ` /Keywords ${utf16(info.materias)}` : ""} /Creator (Shakes) /Producer (Shakes) /CreationDate ${fecha} /ModDate ${fecha} /Trapped /False >>`);

  await Promise.all(tareas);
  const partes: Uint8Array[] = [bytes("%PDF-1.6\n%\xE2\xE3\xCF\xD3\n")];
  let largo = partes[0].length;
  const pos: number[] = [];
  const meter = (b: Uint8Array) => { partes.push(b); largo += b.length; };
  objs.forEach((o, i) => { pos.push(largo); meter(bytes(`${i + 1} 0 obj\n`)); o.forEach(meter); meter(bytes("\nendobj\n")); });
  const xref = largo;
  meter(bytes(`xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${pos.map((p) => `${String(p).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size ${objs.length + 1} /Root ${catalogo} 0 R /Info ${meta} 0 R /ID [<${id}> <${id}>] >>\nstartxref\n${xref}\n%%EOF\n`));
  const out = new Uint8Array(largo);
  partes.reduce((p, b) => (out.set(b, p), p + b.length), 0);
  return out;
}
