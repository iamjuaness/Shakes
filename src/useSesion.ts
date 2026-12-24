// Sesión de escritura: opcional, sin meta obligatoria. Solo vive mientras la app está abierta; al terminar queda en project.ext.sesiones.
import { useEffect, useState } from "react";
import { ask } from "./dialog";
import { t } from "./i18n";
import { faseDe, leerSesiones, terminar, type Sesion } from "./sesion";
import { totalWords } from "./tree";
import type { Datos } from "./useProyecto";

export function useSesion({ proyecto, setProject }: Datos, flash: (m: string) => void, descanso: boolean) {
  const [sesion, setSesion] = useState<Sesion | null>(null);
  const [vuelta, tic] = useState(0);
  useEffect(() => { if (!sesion) return; const id = setInterval(() => tic((x) => x + 1), 30_000); return () => clearInterval(id); }, [sesion]);
  // The change of phase: one timer to the exact moment, and the notice.
  useEffect(() => {
    if (!sesion || !descanso) return;
    const f = faseDe(sesion, new Date());
    const id = setTimeout(() => { flash(t(f.descanso ? "ses.aEscribir" : "ses.aDescansar")); tic((x) => x + 1); }, f.quedan);
    return () => clearTimeout(id);
  }, [sesion, descanso, vuelta]); // eslint-disable-line react-hooks/exhaustive-deps
  async function iniciarSesion() {
    const m = await ask(t("ses.meta"), "");
    if (m === null) return;
    const meta = parseInt(m, 10);
    setSesion({ inicio: new Date().toISOString(), palabras0: totalWords(proyecto.actual().book), ...(meta > 0 ? { meta } : {}) });
  }
  function terminarSesion() {
    if (!sesion) return;
    const p = proyecto.actual(), r = terminar(leerSesiones(p.ext), sesion, new Date(), totalWords(p.book));
    setProject((p) => ({ ...p, ext: { ...p.ext, sesiones: r.historial } }));
    setSesion(null);
    flash(t("ses.fin", { m: r.registro.minutos, n: r.registro.palabras }));
  }
  return { sesion, iniciarSesion, terminarSesion };
}
