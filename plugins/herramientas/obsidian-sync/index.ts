import { L } from "../../../src/comun/idioma.ts";
import { idTipo, leerTipos, mentions, valoresDe } from "../../../src/tree";
import type { ToolPlugin } from "../types";
import { anotar } from "../../../src/diagnostico.ts";
import { cardToMd, nombresLibres } from "./obsidian";

export default {
  actions: [{
    label: "Fichas a Obsidian (carpeta)…",
    exporta: true,
    async run(host) {
      const pick = (window as any).showDirectoryPicker;
      if (!pick) return host.notify(L("⚠ Este navegador no permite elegir carpetas.", "⚠ This browser can't pick folders."));
      try {
        const dir = await pick({ mode: "readwrite" });
        const leer = async (n: string): Promise<string | null> => {
          try { return await (await (await dir.getFileHandle(n)).getFile()).text(); } catch (e: any) { return e?.name === "NotFoundError" ? null : ""; } // it is there and Shakes cannot read it: it is not of Shakes
        };
        const tipos = leerTipos(host.project.ext), nombres = await nombresLibres(host.cards, leer);
        for (const c of host.cards) {
          const f = await (await dir.getFileHandle(`${nombres.get(c.id)}.md`, { create: true })).createWritable();
          await f.write(cardToMd(c, host.cards, mentions(host.project.book, c.name, c.alias).map((m) => m.scene.title), valoresDe(c, tipos, host.cards), tipos.find((x) => x.id === c.tipo && idTipo(c, tipos) === c.tipo)?.nombre, nombres));
          await f.close();
        }
        host.notify(L(`${host.cards.length} fichas escritas en «${dir.name}»`, `${host.cards.length} cards written to “${dir.name}”`));
      } catch (e: any) {
        if (e?.name === "AbortError") return; // el usuario canceló
        anotar("obsidian", e);
        host.notify(L("⚠ No se pudieron escribir todas las fichas en esa carpeta.", "⚠ Not all the cards could be written to that folder."));
      }
    },
  }],
} satisfies ToolPlugin;
