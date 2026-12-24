// How the app runs the tools: it loads their code, gives each one its host (PLU-04) and keeps their failures away from the text (PLU-05).
// Test: scripts/ui.test.mjs
import { Component, type ReactNode } from "react";
import type { AnyExtension, Editor } from "@tiptap/react";
import { Plugin } from "@tiptap/pm/state";
import { cargarCodigo, fichas } from "../plugins/index";
import { anotar } from "./diagnostico";
import { getLang, t } from "./i18n";
import type { Accion, AppHost, Bilingue, Herramienta, Manifiesto, Permiso, ToolHost } from "./pluginApi";
import type { Formato } from "./tree";

export const enIdioma = (x: Bilingue) => x[getLang()];
export const toolName = (x: Herramienta) => enIdioma(x.ficha.nombre);
export const sirve = (m: Manifiesto, f: Formato) => !m.formatos || m.formatos.includes(f); // FMT-01

// ---------- Host ----------
const PIDE: Partial<Record<keyof ToolHost, Permiso>> = { project: "leer", scope: "leer", cards: "leer", current: "leer", setTexto: "texto", setDatos: "datos", addCard: "fichas", patchCard: "fichas" };
const hosts = new WeakMap<AppHost, Map<string, ToolHost>>(); // the extensions ask for it in each paragraph

// Only what the manifest asks for. It is a limit against our own errors: all the tools are ours, and this is not a barrier for hostile code.
export function hostPara(app: AppHost, m: Manifiesto): ToolHost {
  let suyos = hosts.get(app);
  if (!suyos) hosts.set(app, (suyos = new Map()));
  const hecho = suyos.get(m.id);
  if (hecho) return hecho;
  const { setProject, ...resto } = app, clave = m.clave ?? m.id;
  const host: ToolHost = {
    ...resto,
    setDatos: (f) => setProject((p) => ({ ...p, ext: { ...p.ext, [clave]: f(p.ext?.[clave]) } })),
    setTexto: (f) => setProject((p) => { const { book, versions } = f(p); return { ...p, book, versions }; }),
  };
  for (const [k, permiso] of Object.entries(PIDE)) if (!m.permisos.includes(permiso)) Object.defineProperty(host, k, { enumerable: false /* React in development reads each visible property of the props */, get() { throw new Error(`${m.id}: falta el permiso ${permiso} para usar ${k}`); } });
  suyos.set(m.id, host);
  return host;
}

// ---------- Failures ----------
const MAXIMO = 2; // failures in one session before the tool goes off alone
const fallos = new Map<string, number>();
let alApagar = (_: Herramienta, _sola: boolean) => {};
export const alApagarHerramienta = (f: typeof alApagar) => { alApagar = f; };

export function fallo(x: Herramienta, e: unknown): void {
  if ((e as { name?: string } | null)?.name === "AbortError") return; // the user closed a file dialog
  anotar(`herramienta.${x.id}@${x.ficha.version}`, e);
  const n = (fallos.get(x.id) ?? 0) + 1;
  fallos.set(x.id, n);
  if (n < MAXIMO) return;
  fallos.delete(x.id); // the user can turn it on again
  setTimeout(() => alApagar(x, true)); // not while React or the editor draws
}

// Around each panel and each overlay: the rest of the app stays.
export class LimiteHerramienta extends Component<{ x: Herramienta; children: ReactNode }, { fallo: boolean }> {
  state = { fallo: false };
  static getDerivedStateFromError = () => ({ fallo: true });
  componentDidCatch(e: unknown) { fallo(this.props.x, e); }
  render() {
    if (!this.state.fallo) return this.props.children;
    return (
      <div className="empty tool-fallo" role="alert">
        <strong>{toolName(this.props.x)}</strong><p>{t("tool.fallo")}</p>
        <div className="row"><button onClick={() => this.setState({ fallo: false })}>{t("err.reintentar")}</button><button onClick={() => alApagar(this.props.x, false)}>{t("tool.apagar")}</button></div>
      </div>
    );
  }
}

// `run` starts at once: a file dialog only opens while the click of the user is active.
export async function ejecutar(x: Herramienta, a: Accion, app: AppHost): Promise<void> {
  try { await a.run(hostPara(app, x.ficha)); } catch (e) { fallo(x, e); if ((e as Error)?.name !== "AbortError") app.notify(t("tool.falloEn", { n: toolName(x) })); }
}

// The code of a tool that runs in each letter. If it fails, the editor goes on as if the tool did nothing: the letter always goes to the text.
type Fn = (...a: any[]) => any;
const con = (x: Herramienta, f: Fn, valor: (a: any[]) => unknown = () => undefined): Fn => function (this: unknown, ...a) { try { return f.apply(this, a); } catch (e) { fallo(x, e); return valor(a); } };
const cadaFn = (x: Herramienta, o: Record<string, any> = {}): Record<string, any> => Object.fromEntries(Object.entries(o).map(([k, f]) =>
  [k, typeof f === "function" ? con(x, f, k.startsWith("transform") ? (a) => a[0] : undefined) : k === "handleDOMEvents" ? cadaFn(x, f) : f]));
function proteger(x: Herramienta, { spec }: Plugin): Plugin {
  const { state, view, filterTransaction, appendTransaction } = spec;
  return new Plugin({
    ...spec,
    props: cadaFn(x, spec.props as Record<string, any>),
    ...(state && { state: { ...state, init: con(x, state.init), apply: con(x, state.apply) } }),
    ...(view && { view: (v) => cadaFn(x, con(x, view, () => ({}))(v)) }),
    ...(filterTransaction && { filterTransaction: con(x, filterTransaction, () => true) }),
    ...(appendTransaction && { appendTransaction: con(x, appendTransaction) }),
  });
}
export function extensionesDe(x: Herramienta, app: () => AppHost): AnyExtension[] {
  return (con(x, x.extensions ?? (() => []), () => [])(() => hostPara(app(), x.ficha)) as AnyExtension[]).map((e) => e.extend({
    addProseMirrorPlugins() { return (this.parent?.() ?? []).map((p) => proteger(x, p)); },
    addKeyboardShortcuts() { return cadaFn(x, this.parent?.()); },
  }));
}
export const refrescar = (x: Herramienta, editor: Editor) => { if (x.refresh) con(x, x.refresh)(editor); };

// ---------- Load ----------
const ESPERA = 8000; // ms. A file that does not come must not keep the user away from the text.
const cargadas = new Map<string, Promise<Herramienta | null>>(); // the same object each time: React does not mount the panel again
export function cargarHerramienta(id: string): Promise<Herramienta | null> {
  let p = cargadas.get(id);
  if (!p) {
    const ficha = fichas.find((f) => f.id === id);
    let reloj: ReturnType<typeof setTimeout>;
    p = !ficha ? Promise.resolve(null) : Promise.race([cargarCodigo(id), new Promise<never>((_, mal) => { reloj = setTimeout(() => mal(new Error("no cargó a tiempo")), ESPERA); })])
      .then((codigo) => ({ ...codigo, id, ficha }), (e) => { anotar(`herramienta.${id}@${ficha.version}`, e); cargadas.delete(id); return null; }) // the next time it tries again
      .finally(() => clearTimeout(reloj));
    cargadas.set(id, p);
  }
  return p;
}
