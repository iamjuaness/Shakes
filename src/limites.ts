// The limits of a file that comes from outside (PRI-02): Word, a web page, Markdown or a .zip. Test: node src/limites.test.ts
import { t } from "./i18n.ts";

const MB = 1_000_000;
// hondo: how many lists, quotes or tables can be one in the other.
export const LIMITES = { archivo: 60 * MB, abierto: 200 * MB, entradas: 5000, hondo: 20 };
// Its message says which limit the file passes: the screen shows it as it is.
export class Limite extends Error {}
export const motivo = (e: unknown, otro: string) => (e instanceof Limite ? `⚠ ${e.message}` : otro);

const pasa = (n: number, max: number, clave: "lim.archivo" | "lim.abierto") => { if (n > max) throw new Limite(t(clave, { n: Math.ceil(n / MB), max: Math.floor(max / MB) })); };
export const cabe = (bytes: number) => pasa(bytes, LIMITES.archivo, "lim.archivo");
export const hondo = (n: number) => { if (n > LIMITES.hondo) throw new Limite(t("lim.hondo", { max: LIMITES.hondo })); };

const FUERA = /^(?:[\\/]|[a-z]:[\\/])|(?:^|[\\/])\.\.(?:[\\/]|$)/i; // an absolute path, or one that goes up
// The filter of `unzipSync`: the entries that `quiere` accepts. All the entries count. `abierto`: the bytes that they can have out of the .zip.
export function enZip(quiere: (nombre: string) => boolean, abierto = LIMITES.abierto): (f: { name: string; originalSize: number }) => boolean {
  let bytes = 0, entradas = 0;
  return (f) => {
    if (++entradas > LIMITES.entradas) throw new Limite(t("lim.entradas", { max: LIMITES.entradas }));
    if (FUERA.test(f.name)) throw new Limite(t("lim.ruta", { n: f.name.slice(0, 80) }));
    pasa((bytes += f.originalSize), abierto, "lim.abierto");
    return quiere(f.name);
  };
}
