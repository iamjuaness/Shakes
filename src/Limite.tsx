// Límite de errores (NUC-01) y pantalla de recuperación (SEG-04): ni un fallo de dibujo ni un proyecto que no se puede leer
// dejan la pantalla en blanco o fingen que no había nada.
import { Component, useState, type ReactNode } from "react";
import { anotar } from "./diagnostico";
import { pickProject, saveBlob } from "./fileio";
import { activar, activo, claveArchivo } from "./locales";
import { idbGet, idbSet, locales } from "./store";
import { today } from "./tree";
import { t } from "./i18n";

// `origen`: texto fijo para el diagnóstico. `app`: envuelve la app entera; sin él, solo una pestaña o una herramienta.
export class Limite extends Component<{ origen: string; app?: boolean; children: ReactNode }, { fallo: boolean }> {
  state = { fallo: false };
  static getDerivedStateFromError = () => ({ fallo: true });
  componentDidCatch(e: unknown) { anotar(this.props.origen, e); }
  render() {
    if (!this.state.fallo) return this.props.children;
    if (this.props.app) return <Recuperacion id={activo()} />;
    return <div className="empty" role="alert"><p>{t("err.parte")}</p><button onClick={() => this.setState({ fallo: false })}>{t("err.reintentar")}</button></div>;
  }
}

// Ninguna acción escribe en el proyecto que falla ni lo borra. `id`: ese proyecto, si se llegó a saber cuál es.
// `alInicio`: el fallo fue al arrancar. Se sigue sin recargar: si el almacén del navegador no funciona, recargar volvería aquí.
export function Recuperacion({ id, alInicio }: { id: string | null; alInicio?: () => void }) {
  const [aviso, setAviso] = useState("");
  const con = (origen: string, f: () => Promise<unknown>) => () => void f().catch((e) => { anotar(origen, e); setAviso(t("err.noDatos")); });
  const descargar = con("recuperacion.descargar", async () => {
    const datos = (id && (await locales.bruto(id))) || (await idbGet("project")); // `project`: la migración no llegó a terminar
    if (!datos) throw new Error("No hay datos que descargar.");
    await saveBlob(`shakes-datos-${today()}.json`, new Blob([JSON.stringify(datos)], { type: "application/json" }));
  });
  const abrirCopia = con("recuperacion.copia", async () => {
    const r = await pickProject();
    if (!r) return;
    const file = r.project.file!, nuevo = file.projectId === id ? crypto.randomUUID() : file.projectId; // la clave que falla no se toca
    if (id) await locales.marcar(id, { abierto: false });
    await locales.guardar({ ...r.project, file: { ...file, projectId: nuevo } }, r.handle?.name);
    await idbSet(claveArchivo(nuevo), r.handle);
    activar(nuevo);
    location.reload();
  });
  const inicio = async () => {
    try { if (id) await locales.marcar(id, { abierto: false }); }
    catch (e) { anotar("recuperacion.inicio", e); if (!alInicio) return setAviso(t("err.noDatos")); }
    activar(null);
    if (alInicio) alInicio(); else location.reload();
  };
  return (
    <main className="recuperacion" role="alert">
      <h1>{t("err.titulo")}</h1>
      <p>{t("err.texto")}</p>
      <div className="row">
        <button className="on" onClick={() => location.reload()}>{t("err.reintentar")}</button>
        <button onClick={descargar}>{t("err.descargar")}</button>
        <button onClick={abrirCopia}>{t("err.copia")}</button>
        <button onClick={() => void inicio()}>{t("err.inicio")}</button>
      </div>
      <p className="muted">{t("err.inicio.d")}</p>
      {aviso && <p className="warn">{aviso}</p>}
    </main>
  );
}
