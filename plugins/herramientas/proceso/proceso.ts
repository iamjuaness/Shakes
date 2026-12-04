// Registro del proceso de escritura (puro): cuánto se tecleó, cuánto se pegó, cuánto se borró y cuántos minutos hubo
// actividad, por día. Sirve para enseñar cómo se escribió un texto en Shakes. No prueba autoría ni detecta IA.
export interface Dia { tecleado: number; pegado: number; borrado: number; minutos: number }
export interface Pegado { fecha: string; cap: string; n: number } // n: caracteres
export interface Registro { desde: string; dias: Record<string, Dia>; pegados: Pegado[] }
const CERO: Dia = { tecleado: 0, pegado: 0, borrado: 0, minutos: 0 };
const MAX_PEGADOS = 500;

export const vacio = (hoy: string): Registro => ({ desde: hoy, dias: {}, pegados: [] });
export function anotar(r: Registro | undefined, hoy: string, d: Partial<Dia>, pegados: Pegado[] = []): Registro {
  const base = r ?? vacio(hoy), x = { ...CERO, ...base.dias[hoy] };
  for (const k of Object.keys(CERO) as (keyof Dia)[]) x[k] += d[k] ?? 0;
  return { ...base, dias: { ...base.dias, [hoy]: x }, pegados: [...base.pegados, ...pegados].slice(-MAX_PEGADOS) };
}
export function totales(r: Registro) {
  const t = Object.values(r.dias).reduce((a, d) => ({ tecleado: a.tecleado + d.tecleado, pegado: a.pegado + d.pegado, borrado: a.borrado + d.borrado, minutos: a.minutos + d.minutos }), { ...CERO });
  const escrito = t.tecleado + t.pegado;
  return { ...t, dias: Object.keys(r.dias).length, pctTecleado: escrito ? Math.round((t.tecleado / escrito) * 100) : 0 };
}

// Huella SHA-256 del texto: si cambia una letra, cambia la huella. Así el informe queda atado a esta versión.
export async function huella(texto: string): Promise<string> {
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(texto.normalize("NFC")));
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
export interface Textos { titulo: string; obra: string; autor: string; palabras: string; generado: string; periodo: string; tecleado: string; pegado: string; borrado: string; minutos: string; dias: string; porDia: string; fecha: string; pegados: string; huella: string; huellaD: string; aviso: string; capitulo: string; car: string }
export function informeHtml(o: { obra: string; autor: string; palabras: number; hash: string; registro: Registro; ahora: string; caps: Record<string, string>; tx: Textos; lang: string }): string {
  const { tx, registro: r } = o, t = totales(r);
  const n = (x: number) => x.toLocaleString(o.lang);
  const filas = Object.keys(r.dias).sort().map((d) => { const x = r.dias[d]; return `<tr><td>${d}</td><td>${n(x.tecleado)}</td><td>${n(x.pegado)}</td><td>${n(x.borrado)}</td><td>${n(x.minutos)}</td></tr>`; }).join("");
  const pegados = r.pegados.filter((p) => p.n >= 200).slice(-50).map((p) => `<tr><td>${esc(p.fecha.slice(0, 16).replace("T", " "))}</td><td>${esc(o.caps[p.cap] ?? "—")}</td><td>${n(p.n)}</td></tr>`).join("");
  return `<!DOCTYPE html><html lang="${o.lang}"><head><meta charset="utf-8"><title>${esc(tx.titulo)} · ${esc(o.obra)}</title>
<style>body{font:15px/1.6 system-ui,sans-serif;max-width:760px;margin:40px auto;padding:0 20px;color:#1f1b2d}table{border-collapse:collapse;width:100%;margin:8px 0 20px}td,th{border-bottom:1px solid #ddd;padding:4px 8px;text-align:right}td:first-child,th:first-child{text-align:left}.aviso{background:#fff6e5;border:1px solid #f0d9a8;padding:10px 14px;border-radius:8px}code{word-break:break-all}</style></head><body>
<h1>${esc(tx.titulo)}</h1>
<p><strong>${esc(tx.obra)}:</strong> ${esc(o.obra)}${o.autor ? ` · <strong>${esc(tx.autor)}:</strong> ${esc(o.autor)}` : ""}<br><strong>${esc(tx.palabras)}:</strong> ${n(o.palabras)}<br><strong>${esc(tx.periodo)}:</strong> ${esc(r.desde)} – ${esc(o.ahora.slice(0, 10))}<br><strong>${esc(tx.generado)}:</strong> ${esc(o.ahora.slice(0, 16).replace("T", " "))}</p>
<table><tr><th>${esc(tx.tecleado)}</th><th>${esc(tx.pegado)}</th><th>${esc(tx.borrado)}</th><th>${esc(tx.minutos)}</th><th>${esc(tx.dias)}</th></tr>
<tr><td>${n(t.tecleado)} ${esc(tx.car)} (${t.pctTecleado} %)</td><td>${n(t.pegado)} ${esc(tx.car)}</td><td>${n(t.borrado)}</td><td>${n(t.minutos)}</td><td>${n(t.dias)}</td></tr></table>
<h2>${esc(tx.porDia)}</h2><table><tr><th>${esc(tx.fecha)}</th><th>${esc(tx.tecleado)}</th><th>${esc(tx.pegado)}</th><th>${esc(tx.borrado)}</th><th>${esc(tx.minutos)}</th></tr>${filas}</table>
${pegados ? `<h2>${esc(tx.pegados)}</h2><table><tr><th>${esc(tx.fecha)}</th><th>${esc(tx.capitulo)}</th><th>${esc(tx.car)}</th></tr>${pegados}</table>` : ""}
<h2>${esc(tx.huella)}</h2><p><code>${o.hash}</code></p><p>${esc(tx.huellaD)}</p>
<p class="aviso">${esc(tx.aviso)}</p>
</body></html>`;
}
