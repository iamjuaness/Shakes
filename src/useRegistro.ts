// The recorded changes of the project (REV-01). `ext.registrar` is the switch, and `ext.revisiones` has who made each change and when.
import { useMemo, useRef } from "react";
import { t } from "./i18n";
import type { Registrador } from "./marcas";
import type { Cambio } from "./registro";
import { snapshot, update, type Project } from "./tree";
import type { Datos } from "./useProyecto";

export const leerRevisiones = (ext: Record<string, any> | undefined): Cambio[] => (Array.isArray(ext?.revisiones) ? ext!.revisiones.filter((c: any) => c && typeof c.id === "string") : []);
// shortcut: the record of a resolved change stays here (~120 bytes), because a version can still have its mark. Clean it when a project has more than 50 000.
export const mapaRevisiones = (ext: Record<string, any> | undefined) => new Map(leerRevisiones(ext).map((c) => [c.id, c]));
export const conRevisiones = (p: Project, mas: Cambio[]): Project => (mas.length ? { ...p, ext: { ...p.ext, revisiones: [...leerRevisiones(p.ext), ...mas] } } : p);

const ENTRE_COPIAS = 10 * 60_000; // ms between two previous versions of the same chapter
export function useRegistro({ project, proyecto, setProject }: Datos, flash: (m: string) => void) {
  const activo = !!project.ext?.registrar, autor = project.book.meta?.author ?? "";
  const cambios = useMemo(() => mapaRevisiones(project.ext), [project.ext?.revisiones]); // eslint-disable-line react-hooks/exhaustive-deps
  const copias = useRef(new Map<string, number>());
  // The editor calls these two in the middle of a change: the project changes after it. A record goes to the project with its text.
  const alta = (c: Cambio) => { cambios.set(c.id, c); proyecto.conTexto((p) => conRevisiones(p, [c])); };
  const registroDe = (id: string): Registrador => ({
    activo, autor, cambios, alta,
    alLimite(antes) {
      const ahora = Date.now();
      queueMicrotask(() => {
        flash(t("reg.limite"));
        if (ahora - (copias.current.get(id) ?? 0) < ENTRE_COPIAS) return;
        copias.current.set(id, ahora);
        setProject((p) => ({ ...snapshot({ ...p, book: update(p.book, id, (n) => ({ ...n, content: antes })) }, t("reg.antes"), true), book: p.book }));
      });
    },
  });
  const alternarRegistro = () => setProject((p) => ({ ...p, ext: { ...p.ext, registrar: !p.ext?.registrar } }));
  return { registroDe, alternarRegistro };
}
