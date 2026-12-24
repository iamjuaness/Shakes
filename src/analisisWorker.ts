// The Worker of the analysis and of the exports (REN-07). The work is in `analisis.ts`.
import { crearAnalisis, type Pedido } from "./analisis";
import { ponerLector } from "./lengua/idiomas";

const ctx = self as unknown as { onmessage: ((e: MessageEvent<Pedido>) => void) | null; postMessage: (m: unknown, t?: Transferable[]) => void };
let base = "";
ponerLector(async (idioma) => { // the files of the app are next to its page, not next to this script
  const r = await fetch(new URL(`lexico-${idioma}.bin`, base));
  if (!r.ok) throw new Error(`lexico-${idioma}.bin: ${r.status}`);
  return new Uint8Array(await r.arrayBuffer());
});
const atender = crearAnalisis((r, t) => ctx.postMessage(r, t ?? []));
ctx.onmessage = (e) => { base = e.data.datos.base; void atender(e.data); };
