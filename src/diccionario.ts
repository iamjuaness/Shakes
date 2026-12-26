// The words that the writer adds to the dictionary, for each language (LEN-05). They belong to this computer. The words of one work are in
// its style sheet (`estilo.ts`), and they travel with the file. Test: node src/diccionario.test.ts
export type Propias = Record<string, string[]>;
interface Almacen { leer: () => Promise<unknown>; cambiar: (f: (v: unknown) => Propias) => Promise<void>; viejas?: () => Propias }

const orden = new Intl.Collator().compare;
const limpias = (ws: Iterable<unknown>) => [...new Set([...ws].flatMap((w) => (typeof w === "string" && w.trim() ? [w.trim().toLowerCase()] : [])))].sort(orden);
export const leerPropias = (v: unknown): Propias => (v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).map(([l, ws]) => [l, limpias(Array.isArray(ws) ? ws : [])])) : {});
export const sumar = (d: Propias, mas: Propias): Propias => Object.entries(mas).reduce((r, [l, ws]) => (ws.length ? { ...r, [l]: limpias([...(r[l] ?? []), ...ws]) } : r), d);
// A list from a file or from the box: one word in each line. A line that starts with # is a comment.
export const deTexto = (s: string): string[] => limpias(s.replace(/^\ufeff/, "").split(/\r?\n/).filter((x) => !x.trim().startsWith("#")));
export const aTexto = (ws: string[]) => ws.join("\n") + (ws.length ? "\n" : "");

let palabras: Propias = {}, almacen: Almacen | null = null;
const oyentes = new Set<() => void>();
const avisar = () => oyentes.forEach((f) => f());
export const propias = (lang: string): string[] => palabras[lang] ?? [];
export const leerDiccionario = (): Propias => palabras; // also for the complete copy of a project
export const alCambiar = (f: () => void) => { oyentes.add(f); return () => void oyentes.delete(f); };

// The app reads the words when it starts, because the spelling marks cannot wait. Before 3.0 they were in `localStorage`: the first time they
// go to IndexedDB, and the old copy stays there.
export async function cargarDiccionario(a: Almacen): Promise<void> {
  almacen = a;
  const v = await a.leer();
  if (v !== undefined) palabras = leerPropias(v);
  else {
    palabras = leerPropias(a.viejas?.() ?? {});
    if (Object.keys(palabras).length) await cambiar((d) => sumar(d, palabras));
  }
  avisar();
}
// The same change goes to what is in memory and to what is stored: another window can have new words.
async function cambiar(f: (d: Propias) => Propias): Promise<void> {
  palabras = f(palabras);
  avisar();
  await almacen?.cambiar((v) => f(leerPropias(v)));
}
export const aprender = (lang: string, ...ws: string[]) => cambiar((d) => sumar(d, { [lang]: ws }));
export const sumarDiccionario = (d: Propias) => cambiar((x) => sumar(x, leerPropias(d)));
export const ponerPropias = (lang: string, ws: string[]) => cambiar((d) => ({ ...d, [lang]: limpias(ws) }));
