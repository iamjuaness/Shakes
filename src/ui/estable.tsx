// React.memo for a component that receives handlers (REN-03). The handlers are new each time that the parent draws, but that is not a change:
// the component gets handlers that stay the same and call the newest ones. An object that has handlers («file», «view») gets the same.
// Do not use it for a function that the component calls while it draws, or for `children`.
import { memo, useRef, type ComponentType } from "react";
import { getLang } from "../i18n";

type Fn = (...a: unknown[]) => unknown;
type Bolsa = Record<string, unknown>;
const esFn = (x: unknown): x is Fn => typeof x === "function";
const conFn = (x: unknown): x is Bolsa => !!x && typeof x === "object" && !Array.isArray(x) && Object.values(x).some(esFn);
const claves = (a: Bolsa, b: Bolsa) => [...new Set([...Object.keys(a), ...Object.keys(b)])];
export const iguales = (a: unknown, b: unknown): boolean => Object.is(a, b)
  || (Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((x, i) => Object.is(x, b[i])))
  || (conFn(a) && conFn(b) && claves(a, b).every((k) => iguales(a[k], b[k])));

export function estable<P extends object>(C: ComponentType<P>, propias: { [K in keyof P]?: (a: P[K], b: P[K]) => boolean } = {}) {
  const Dentro = memo(C as ComponentType<object>, (a, b) => claves(a as Bolsa, b as Bolsa).every((k) => ((propias as Record<string, typeof iguales>)[k] ?? iguales)((a as Bolsa)[k], (b as Bolsa)[k])));
  return function Estable(p: P) {
    const ultimas = useRef(p as Bolsa), fijas = useRef(new Map<string, Fn>());
    ultimas.current = p as Bolsa;
    const fijar = (leer: () => Bolsa, de: string): Bolsa => Object.fromEntries(Object.entries(leer()).map(([k, v]) => {
      const ruta = de + k;
      if (conFn(v)) return [k, fijar(() => leer()[k] as Bolsa, ruta + ".")];
      if (!esFn(v)) return [k, v];
      if (!fijas.current.has(ruta)) fijas.current.set(ruta, (...a) => (leer()[k] as Fn)(...a));
      return [k, fijas.current.get(ruta)];
    }));
    return <Dentro {...fijar(() => ultimas.current, "")} {...{ idioma: getLang() }} />; // another language is a change
  };
}
