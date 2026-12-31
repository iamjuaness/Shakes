// Puro: pone la entrevista en las notas de una ficha. La entrevista anterior se sustituye en su sitio, y lo que el usuario escribió se queda.
// `fijas`: the lines that the interview always has (titles and questions). A block of the old section that is not of the interview is of the user.
// Test: node plugins/herramientas/herramientas.test.ts
export function conSeccion(notas: string, marca: string, md: string, fijas: string[]): string {
  const lineas = notas.split("\n"), i = lineas.findIndex((l) => l.trimEnd() === marca), nueva = `${marca}\n\n${md}`;
  if (i < 0) return [notas.trimEnd(), nueva].filter(Boolean).join("\n\n");
  const j = lineas.findIndex((l, k) => k > i && /^#{1,2} /.test(l)), fin = j < 0 ? lineas.length : j;
  const bloques = (s: string) => s.split(/\n{2,}/).map((b) => b.trim()).filter(Boolean), nuevos = new Set(bloques(md));
  const suyos = bloques(lineas.slice(i + 1, fin).join("\n")).filter((b, k, l) => !fijas.includes(b) && !nuevos.has(b) && !(k && fijas.includes(l[k - 1]) && l[k - 1].startsWith("**")));
  return [lineas.slice(0, i).join("\n").trimEnd(), nueva, ...suyos, lineas.slice(fin).join("\n").trimEnd()].filter(Boolean).join("\n\n");
}
