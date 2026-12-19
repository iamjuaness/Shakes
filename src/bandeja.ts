// Bandeja y jardín de ideas (WRT-04, CRT-01, CRT-04): notas sueltas que se capturan sin salir de lo que se escribe, crecen
// (semilla, brote, lista), se enlazan entre sí y se convierten en escena o ficha. Viven en `project.ext.ideas`.
// Sin imports, para probarlo con node. Test: node src/bandeja.test.ts
export const ESTADOS = ["semilla", "brote", "lista"] as const;
export type EstadoIdea = (typeof ESTADOS)[number];
export interface Idea { id: string; texto: string; en: string; estado?: EstadoIdea; vinculos?: string[]; convertida?: { tipo: "escena" | "ficha"; id: string } }

export const leerIdeas = (ext: Record<string, any> | undefined): Idea[] => (Array.isArray(ext?.ideas) ? ext!.ideas.filter((i: any) => i && typeof i.texto === "string") : []);

// Añade al principio. Texto vacío: sin cambio (misma referencia).
export function anadirIdea(ideas: Idea[], texto: string, ahora = new Date(), id = crypto.randomUUID()): Idea[] {
  const limpio = texto.trim();
  return limpio ? [{ id, texto: limpio, en: ahora.toISOString() }, ...ideas] : ideas;
}

// Al quitar una idea se limpian los enlaces que apuntaban a ella.
export const quitarIdea = (ideas: Idea[], id: string): Idea[] =>
  ideas.filter((i) => i.id !== id).map((i) => (i.vinculos?.includes(id) ? { ...i, vinculos: i.vinculos.filter((v) => v !== id) } : i));

export const cambiarEstado = (ideas: Idea[], id: string, estado: EstadoIdea): Idea[] => ideas.map((i) => (i.id === id ? { ...i, estado } : i));

// Enlace en los dos sentidos; repetirlo lo quita.
export function vincular(ideas: Idea[], a: string, b: string): Idea[] {
  if (a === b || !ideas.some((i) => i.id === a) || !ideas.some((i) => i.id === b)) return ideas;
  const unidas = !!ideas.find((i) => i.id === a)?.vinculos?.includes(b);
  const cambia = (i: Idea, otro: string): Idea => ({ ...i, vinculos: unidas ? (i.vinculos ?? []).filter((v) => v !== otro) : [...new Set([...(i.vinculos ?? []), otro])] });
  return ideas.map((i) => (i.id === a ? cambia(i, b) : i.id === b ? cambia(i, a) : i));
}

export const marcarConvertida = (ideas: Idea[], id: string, tipo: "escena" | "ficha", destino: string): Idea[] =>
  ideas.map((i) => (i.id === id ? { ...i, estado: "lista", convertida: { tipo, id: destino } } : i));

// Título corto para una escena o ficha nacida de una idea: la primera línea, sin pasar de 60 letras.
export const tituloDe = (texto: string): string => {
  const l = texto.trim().split(/\n/)[0].trim();
  return l.length > 60 ? l.slice(0, 57).trimEnd() + "…" : l;
};
