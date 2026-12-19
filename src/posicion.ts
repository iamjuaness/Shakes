// Posición de trabajo (WRT-07): dónde estaba el cursor en cada capítulo y en qué espacio se trabajaba. Se guarda aparte del
// proyecto (en IndexedDB), para que mover el cursor no cuente como un cambio ni escriba el archivo. Test: node src/posicion.test.ts
export interface Cursor { from: number; to: number }
export interface Posicion { cursor: Record<string, Cursor>; espacio?: string }

export const claveDePosicion = (projectId: string) => `pos:${projectId}`;

// Lleva el cursor guardado al tamaño actual del texto (puede haber cambiado desde fuera). null: no hay nada válido que restaurar.
export function ajustar(c: Cursor | undefined, tamano: number): Cursor | null {
  if (!c || !Number.isInteger(c.from) || !Number.isInteger(c.to)) return null;
  const tope = Math.max(1, tamano - 1);
  return { from: Math.max(1, Math.min(c.from, tope)), to: Math.max(1, Math.min(c.to, tope)) };
}

export const posicionValida = (x: any): Posicion => ({
  cursor: x && typeof x.cursor === "object" && x.cursor ? x.cursor : {},
  ...(typeof x?.espacio === "string" ? { espacio: x.espacio } : {}),
});
