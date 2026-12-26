import { L } from "../../../src/comun/idioma.ts";
import { cambiarFila, lugares } from "../../../src/escaleta";
import { htmlFinal, scenes, update, type Node } from "../../../src/tree";
import { tramos } from "../../../src/tramos";
import { plain } from "../../../src/comun/texto";
import type { ToolPlugin } from "../types";
import { resumir } from "./resumen";

export default {
  actions: [{
    label: "Rellenar sinopsis vacías de la escaleta",
    run(host) {
      const vacias = scenes(host.project.book).filter(({ scene }) => !scene.summary?.trim() && plain(htmlFinal(scene.content)));
      // A chapter with more than one scene also has a synopsis for each one.
      const escenas = lugares(host.project.book).flatMap(({ cap, filas }) => filas.flatMap((f) => { const texto = f.sola || f.resumen.trim() ? "" : plain(htmlFinal(tramos(cap)[f.indice].html)); return texto ? [{ f, texto }] : []; }));
      const n = vacias.length + escenas.length;
      if (!n) return host.notify(L("No hay sinopsis vacías con texto.", "There are no empty synopses with text."));
      const capitulos = (book: Node) => vacias.reduce((b, { scene }) => update(b, scene.id, (x) => ({ ...x, summary: resumir(plain(htmlFinal(x.content))) })), book);
      host.setTexto((p) => ({ ...p, book: escenas.reduce((b, { f, texto }) => cambiarFila(b, f, { resumen: resumir(texto) }), capitulos(p.book)) }));
      host.notify(L(`${n} sinopsis rellenadas (solo las vacías)`, `${n} synopses filled (empty ones only)`));
    },
  }],
} satisfies ToolPlugin;
