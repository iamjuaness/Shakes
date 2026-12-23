import { L } from "../../../src/comun/idioma.ts";
import { idTipo, leerTipos, mentions, valoresDe } from "../../../src/tree";
import type { ToolPlugin } from "../types";
import { cardToMd, nombreArchivo } from "./obsidian";

export default {
  actions: [{
    label: "Fichas a Obsidian (carpeta)…",
    exporta: true,
    async run(host) {
      const pick = (window as any).showDirectoryPicker;
      if (!pick) return host.notify(L("⚠ Este navegador no permite elegir carpetas.", "⚠ This browser can't pick folders."));
      try {
        const dir = await pick({ mode: "readwrite" });
        const tipos = leerTipos(host.project.ext);
        for (const c of host.cards) {
          const f = await (await dir.getFileHandle(nombreArchivo(c.name), { create: true })).createWritable();
          await f.write(cardToMd(c, host.cards, mentions(host.project.book, c.name, c.alias).map((m) => m.scene.title), valoresDe(c, tipos, host.cards), tipos.find((x) => x.id === c.tipo && idTipo(c, tipos) === c.tipo)?.nombre));
          await f.close();
        }
        host.notify(L(`${host.cards.length} fichas escritas en «${dir.name}»`, `${host.cards.length} cards written to “${dir.name}”`));
      } catch { /* el usuario canceló */ }
    },
  }],
} satisfies ToolPlugin;
