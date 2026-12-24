// Publicación por entregas (puro): cada capítulo limpio para pegarlo en Wattpad, AO3, Royal Road, un foro o un boletín,
// y el calendario de los que quedan en reserva.
export type Formato = "html" | "bbcode" | "markdown" | "texto";
export interface Plataforma { id: string; nombre: string; formato: Formato }
export const PLATAFORMAS: Plataforma[] = [
  { id: "wattpad", nombre: "Wattpad", formato: "html" },
  { id: "ao3", nombre: "AO3", formato: "html" },
  { id: "royalroad", nombre: "Royal Road", formato: "html" },
  { id: "foro", nombre: "Foro (BBCode)", formato: "bbcode" },
  { id: "markdown", nombre: "Markdown (Substack, blogs)", formato: "markdown" },
  { id: "texto", nombre: "Texto plano", formato: "texto" },
];

const ENT: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'", nbsp: " " };
const entidades = (s: string) => s.replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (_, e) => ENT[e]).replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)));
const esc = (s: string) => s.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]!);

// Del HTML del editor a la plataforma. Las notas al pie pasan a [1], [2]… con su texto al final; las imágenes no viajan.
export function formatear(html: string, formato: Formato): string {
  const notas: string[] = [];
  let h = html
    .replace(/<span[^>]*data-pie="([^"]*)"[^>]*>(?:<\/span>)?/g, (_, n) => { let x = n; try { x = decodeURIComponent(n); } catch { /* % suelto */ } notas.push(x.replace(/[\u0002\u0003]/g, "")); return `\u0001${notas.length}\u0002`; })
    .replace(/<img[^>]*>/g, "")
    .replace(/<(\/?)(\w+)[^>]*>/g, "<$1$2>") // sin atributos
    .replace(/<\/?(span|div|tbody|thead)>/g, "");
  const marca = (f: (n: string) => string) => (s: string) => s.replace(/\u0001(\d+)\u0002/g, (_, n) => f(n));
  if (formato === "html") {
    h = marca((n) => `<sup>[${n}]</sup>`)(h.replace(/<hr>/g, '<p style="text-align:center">* * *</p>'));
    return h + (notas.length ? `<p style="text-align:center">* * *</p>${notas.map((x, i) => `<p><sup>[${i + 1}]</sup> ${esc(x)}</p>`).join("")}` : "");
  }
  const md = formato === "markdown", bb = formato === "bbcode";
  const en = (abre: string, cierra = abre) => (_: string, _etiqueta: string, t: string) => (t.trim() ? abre + t + cierra : t);
  if (md) h = h.replace(/<(em|i)>([\s\S]*?)<\/\1>/g, en("*")).replace(/<(strong|b)>([\s\S]*?)<\/\1>/g, en("**"));
  if (bb) h = h.replace(/<(em|i)>([\s\S]*?)<\/\1>/g, en("[i]", "[/i]")).replace(/<(strong|b)>([\s\S]*?)<\/\1>/g, en("[b]", "[/b]"));
  const sep = bb ? "[center]* * *[/center]" : md ? "---" : "* * *";
  h = h
    .replace(/<h(\d)>([\s\S]*?)<\/h\1>/g, (_, n, t) => `\n\n${md ? "#".repeat(Number(n)) + " " : bb ? "[b]" : ""}${t}${bb ? "[/b]" : ""}\n\n`)
    .replace(/<blockquote>([\s\S]*?)<\/blockquote>/g, (_, t) => (bb ? `\n\n[quote]${t.replace(/<p>([\s\S]*?)<\/p>/g, "$1\n").trim()}[/quote]\n\n` : md ? "\n\n" + t.replace(/<p>([\s\S]*?)<\/p>/g, "> $1\n>\n").replace(/\n>\n$/, "") + "\n\n" : t))
    .replace(/<li>([\s\S]*?)<\/li>/g, (_, t) => `\n${bb ? "[*]" : "- "}${t.replace(/<\/?p>/g, "")}`)
    .replace(/<\/?(ul|ol)>/g, "\n")
    .replace(/<hr>/g, `\n\n${sep}\n\n`)
    .replace(/<br>/g, md ? "  \n" : "\n")
    .replace(/<\/(p|tr)>/g, "\n\n").replace(/<\/t[dh]>/g, "\t")
    .replace(/<[^>]+>/g, "");
  h = marca((n) => `[${n}]`)(entidades(h)).replace(/[ \t]+\n/g, (m) => (md && m.endsWith("  \n") ? m : "\n")).replace(/\n{3,}/g, "\n\n").trim();
  return h + (notas.length ? `\n\n${sep}\n\n${notas.map((x, i) => `[${i + 1}] ${x}`).join("\n")}` : "");
}

// Calendario: los capítulos sin publicar, en orden, a partir de `proximo` y cada `cada` días.
export interface Entrega { id: string; publicado?: string } // fecha en que se publicó
export const sumarDias = (fecha: string, n: number) => { const d = new Date(fecha + "T12:00:00"); d.setDate(d.getDate() + n); return d.toLocaleDateString("sv"); };
export function calendario(ids: string[], estado: Record<string, Entrega | undefined>, proximo: string, cada: number) {
  const pendientes = ids.filter((id) => !estado[id]?.publicado);
  const dia = (k: number) => sumarDias(proximo, k * Math.max(1, cada));
  return { fechas: Object.fromEntries(pendientes.map((id, k) => [id, dia(k)])) as Record<string, string>, reserva: pendientes.length, semanas: Math.floor((pendientes.length * Math.max(1, cada)) / 7) };
}
