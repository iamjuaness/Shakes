// Registro de envíos (puro): a quién se mandó la obra, cuándo, en qué quedó y cuáles llevan demasiado sin respuesta.
export type Tipo = "agente" | "editorial" | "revista" | "concurso" | "otro";
export type Estado = "enviado" | "pidio" | "oferta" | "rechazo" | "sinrespuesta" | "retirado";
export const TIPOS: Tipo[] = ["agente", "editorial", "revista", "concurso", "otro"];
export const ESTADOS: Estado[] = ["enviado", "pidio", "oferta", "rechazo", "sinrespuesta", "retirado"];
export interface Envio { id: string; destino: string; tipo: Tipo; fecha: string; estado: Estado; semanas: number; notas: string } // semanas: plazo de respuesta que anuncian

const abierto = (e: Envio) => e.estado === "enviado" || e.estado === "pidio";
const mas = (fecha: string, dias: number) => { const d = new Date(fecha + "T12:00:00"); d.setDate(d.getDate() + dias); return d.toLocaleDateString("sv"); };
export const limite = (e: Envio) => (e.fecha && e.semanas > 0 ? mas(e.fecha, e.semanas * 7) : "");
// Abiertos cuyo plazo ya pasó: toca escribir para preguntar o darlo por perdido.
export const vencidos = (lista: Envio[], hoy: string) => lista.filter((e) => abierto(e) && limite(e) && limite(e) < hoy);

export function resumen(lista: Envio[]) {
  const respondidos = lista.filter((e) => e.estado !== "enviado" && e.estado !== "retirado").length;
  const interes = lista.filter((e) => e.estado === "pidio" || e.estado === "oferta").length;
  return { total: lista.length, abiertos: lista.filter(abierto).length, respondidos, interes, tasa: lista.length ? Math.round((interes / lista.length) * 100) : 0 };
}

const celda = (s: string) => (/[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
export const csv = (lista: Envio[], cab: string[]) => [cab, ...lista.map((e) => [e.destino, e.tipo, e.fecha, e.estado, String(e.semanas || ""), limite(e), e.notas])].map((f) => f.map(celda).join(",")).join("\n");
