// Bandeja de ideas (WRT-04): notas sueltas que se capturan sin salir de lo que se escribe. Viven en `project.ext.ideas`.
// Sin imports, para probarlo con node. Test: node src/bandeja.test.ts
export interface Idea { id: string; texto: string; en: string }

export const leerIdeas = (ext: Record<string, any> | undefined): Idea[] => (Array.isArray(ext?.ideas) ? ext!.ideas.filter((i: any) => i && typeof i.texto === "string") : []);

// Añade al principio. Texto vacío: sin cambio (misma referencia).
export function anadirIdea(ideas: Idea[], texto: string, ahora = new Date(), id = crypto.randomUUID()): Idea[] {
  const limpio = texto.trim();
  return limpio ? [{ id, texto: limpio, en: ahora.toISOString() }, ...ideas] : ideas;
}

export const quitarIdea = (ideas: Idea[], id: string): Idea[] => ideas.filter((i) => i.id !== id);
