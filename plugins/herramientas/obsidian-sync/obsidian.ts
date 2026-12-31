// Puro: una ficha como nota de Obsidian (frontmatter, relaciones con [[enlaces]] y escenas donde aparece).
interface C { id: string; type: string; name: string; notes: string; age?: string; job?: string; origin?: string; virtues?: string; flaw?: string; backstory?: string; etiquetas?: string[]; lie?: string; arc?: string; trait?: string; links?: { to: string; label: string }[] }

const TIPO: Record<string, string> = { character: "Personaje", place: "Lugar", object: "Objeto", faction: "Facción" };
export const nombreArchivo = (name: string) => (name.replace(/[\\/:*?"<>|#^[\]]/g, "-").trim() || "Sin nombre") + ".md";

// The name of the note of each card, by its id and with no «.md». Two cards with one name get a number: Windows and macOS see «Ana» and «ANA» as one
// file. A note that Shakes did not write also keeps its name. `leer`: the text of a note of the folder, or null if it is not there.
export async function nombresLibres(cards: Pick<C, "id" | "name">[], leer: (archivo: string) => Promise<string | null>): Promise<Map<string, string>> {
  const out = new Map<string, string>(), usados = new Set<string>();
  const ajena = (s: string | null) => s !== null && !/^---\r?\n(?:(?!---).*\r?\n)*?fuente: Shakes\s/.test(s);
  for (const c of cards) {
    const base = nombreArchivo(c.name).slice(0, -3);
    let n = base;
    for (let k = 2; usados.has(n.normalize("NFC").toLowerCase()) || ajena(await leer(n + ".md")); k++) n = `${base} ${k}`;
    usados.add(n.normalize("NFC").toLowerCase());
    out.set(c.id, n);
  }
  return out;
}

const ficha = (c: C) => [
  [["Edad", c.age], ["Ocupación", c.job], ["Origen", c.origin]].filter(([, v]) => v).map(([k, v]) => `**${k}:** ${v}`).join("  \n"),
  ...([["Virtudes", c.virtues], ["Defecto central", c.flaw], ["Trasfondo", c.backstory], ["Mentira que se cree", c.lie], ["Arco de cambio", c.arc], ["Rasgo inspirador", c.trait]] as const).filter(([, v]) => v?.trim()).map(([k, v]) => `### ${k}\n${v!.trim()}`),
].filter(Boolean).join("\n\n");

// `nombres`: the notes of `nombresLibres`. A link goes to the note, and shows the name of the card.
// `propios`: the fields that the user added, with their values. `tipo`: the name of a type that the user made.
export function cardToMd(c: C, cards: C[], escenas: string[], propios: [string, string][] = [], tipo?: string, nombres?: Map<string, string>): string {
  const enlace = (o: C) => { const n = nombres?.get(o.id) ?? o.name; return n === o.name ? `[[${n}]]` : `[[${n}|${o.name}]]`; };
  const rel = (c.links ?? []).flatMap((l) => { const o = cards.find((x) => x.id === l.to); return o ? [`- ${l.label}: ${enlace(o)}`] : []; });
  const valor = (v: string) => { const o = cards.find((x) => x.name === v); return o ? enlace(o) : v.trim(); };
  return [
    `---\ntipo: ${tipo ? JSON.stringify(tipo) : TIPO[c.type] ?? c.type}\nfuente: Shakes${c.etiquetas?.length ? `\ntags:\n${c.etiquetas.map((x) => `  - ${JSON.stringify(x.trim().replace(/\s+/g, "-"))}`).join("\n")}` : ""}\n---`, // a tag of Obsidian has no spaces
    `# ${c.name}`,
    c.type === "character" ? ficha(c) : "",
    propios.map(([k, v]) => (v.includes("\n") ? `### ${k}\n${v.trim()}` : `**${k}:** ${valor(v)}`)).join("\n\n"),
    c.notes.trim(),
    rel.length ? `## Relaciones\n${rel.join("\n")}` : "",
    escenas.length ? `## Aparece en\n${escenas.map((s) => `- ${s}`).join("\n")}` : "",
  ].filter(Boolean).join("\n\n") + "\n";
}
