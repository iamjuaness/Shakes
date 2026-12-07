// Cronología del mundo: eras y hechos con año (entero, puede ser negativo). Funciones puras; test en cronologia.test.ts.
export interface Era { id: string; nombre: string; desde: number; hasta?: number } // hasta vacío = sigue abierta
export interface Hecho { id: string; año: number; titulo: string; texto: string; fichas: string[] }
export interface Crono { antes: string; despues: string; eras: Era[]; hechos: Hecho[] } // antes/despues: etiqueta de años negativos y positivos («a. C.», «d. C.»)

export const VACIA: Crono = { antes: "", despues: "", eras: [], hechos: [] };

export const ordenar = (hs: Hecho[]): Hecho[] => [...hs].sort((a, b) => a.año - b.año);

// Era de un año: la que lo contiene; si varias se solapan, la que empezó más tarde (la más concreta).
export function eraDe(año: number, eras: Era[]): Era | undefined {
  return eras.filter((e) => año >= e.desde && (e.hasta === undefined || año <= e.hasta)).sort((a, b) => b.desde - a.desde)[0];
}

// «120 a. C.» / «45 d. C.»; sin etiquetas, el número con signo.
export function fecha(año: number, c: Pick<Crono, "antes" | "despues">): string {
  if (año < 0 && c.antes.trim()) return `${-año} ${c.antes.trim()}`;
  return c.despues.trim() ? `${año} ${c.despues.trim()}` : String(año);
}

// Hechos agrupados por era en orden; los que no caen en ninguna van con era undefined.
export function porEra(c: Crono): { era?: Era; hechos: Hecho[] }[] {
  const out: { era?: Era; hechos: Hecho[] }[] = [];
  for (const h of ordenar(c.hechos)) {
    const e = eraDe(h.año, c.eras);
    const ult = out[out.length - 1];
    if (ult && ult.era?.id === e?.id) ult.hechos.push(h);
    else out.push({ era: e, hechos: [h] });
  }
  return out;
}

// Años entre dos hechos (para «hace cuánto»): positivo si b es posterior.
export const distancia = (a: number, b: number) => b - a;

export function aMarkdown(titulo: string, c: Crono, nombre: (id: string) => string | undefined): string {
  const bloques = porEra(c).map(({ era, hechos }) => {
    const cab = era ? `## ${era.nombre} (${fecha(era.desde, c)} – ${era.hasta === undefined ? "…" : fecha(era.hasta, c)})\n\n` : "";
    return cab + hechos.map((h) => {
      const quienes = h.fichas.map(nombre).filter(Boolean).join(", ");
      return `- **${fecha(h.año, c)}** · ${h.titulo}${h.texto.trim() ? `: ${h.texto.trim()}` : ""}${quienes ? ` _(${quienes})_` : ""}`;
    }).join("\n");
  });
  return `# ${titulo}\n\n${bloques.join("\n\n")}\n`;
}
