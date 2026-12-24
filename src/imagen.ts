import { bytesDe } from "./leerHtml";
import type { Node } from "./tree";

// What a page needs at 300 ppi with its bleed: a picture of the text keeps this width (MAQ-05).
export const anchoDePagina = (a?: { ancho?: number; cubSangrado?: number }) => Math.ceil((((a?.ancho || 139.7) + 2 * (a?.cubSangrado ?? 3.2)) / 25.4) * 300);

// The same for all the works of a project: the widest page.
export const anchoDeImagenes = (ext?: Record<string, any>) => Math.max(anchoDePagina(), ...Object.values((ext?.maqueta ?? {}) as Record<string, Parameters<typeof anchoDePagina>[0]>).map((a) => anchoDePagina(a)));

// Imágenes que se guardan dentro del proyecto: se reducen y se pasan a JPEG (lo que admite el PDF).
// `max`: the pixels of its longest side. With `porAncho`, the pixels of its width.
export async function reducir(file: Blob, max: number, porAncho = false): Promise<{ url: string; w: number; h: number }> {
  const img = new Image();
  img.src = URL.createObjectURL(file);
  try {
    await img.decode();
    const s = Math.min(1, max / (porAncho ? img.width : Math.max(img.width, img.height)));
    const w = Math.round(img.width * s), h = Math.round(img.height * s);
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    const g = c.getContext("2d")!;
    g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); // PNG con transparencia: fondo blanco
    g.drawImage(img, 0, 0, w, h);
    return { url: c.toDataURL("image/jpeg", 0.85), w, h };
  } finally { URL.revokeObjectURL(img.src); }
}

// Abre el selector de imágenes. null si se cancela; lanza si la imagen es ilegible.
export const elegirImagen = (max: number, porAncho = false) => new Promise<Awaited<ReturnType<typeof reducir>> & { nombre: string } | null>((res, rej) => {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = "image/*";
  input.oncancel = () => res(null);
  input.onchange = () => {
    const f = input.files?.[0];
    if (!f) return res(null);
    reducir(f, max, porAncho).then((r) => res({ ...r, nombre: f.name.replace(/\.\w+$/, "") }), rej);
  };
  input.click();
});

// Makes a JPEG of each picture of another kind that an old project has: the PDF, Word and the EPUB only take that one (MAQ-05). A picture that is
// not readable stays as it is, and the control before the export says its name.
export async function prepararImagenes(n: Node, ancho: number): Promise<Node> {
  let content = n.content;
  for (const [img, src] of (content ?? "").matchAll(/<img\b[^>]*\ssrc="(data:image\/(?!jpeg)[^"]*)"[^>]*>/gi)) {
    const r = await reducir(new Blob([bytesDe(src) as BlobPart], { type: /^data:([^;,]+)/.exec(src)![1] }), ancho, true).catch(() => null);
    if (r) content = content!.replace(img, () => img.replace(src, () => r.url));
  }
  const children: Node[] = [];
  for (const c of n.children) children.push(await prepararImagenes(c, ancho));
  return content === n.content && children.every((c, i) => c === n.children[i]) ? n : { ...n, content, children };
}
