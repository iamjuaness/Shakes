import { Suspense, lazy, useEffect, useLayoutEffect, useState } from "react";
import { Session, Welcome } from "./Welcome";
import { idbSet, recentAdd } from "./store";
import { APP_VERSION, UpdateBar } from "./SettingsPanel";
import { Update, checkUpdate } from "./update";
import { isDark, useSettings, useSystemDark } from "./settings";
import { enTauri } from "./tauriFs";
import { t } from "./i18n";
import { DialogHost } from "./dialog";

// El editor (TipTap y las herramientas) se carga al abrir un proyecto: la pantalla de inicio arranca antes.
const App = lazy(() => import("./App"));

// Sin sesión no hay proyecto: se muestra la pantalla de inicio. `granted`: el handle guardado aún tiene permiso.
export default function Root({ initial, handle, granted }: { initial: Session["project"] | null; handle: any; granted: boolean }) {
  const settings = useSettings(); // re-renderiza toda la app al cambiar idioma o tema
  const dark = isDark(settings, useSystemDark());
  // Aquí (no en App) para que también cambie en la pantalla de inicio y sus Ajustes.
  useLayoutEffect(() => { document.documentElement.dataset.theme = dark ? "dark" : "light"; document.documentElement.style.colorScheme = dark ? "dark" : "light"; }, [dark]);
  // Escritorio: la barra de título de Windows sigue el mismo tema (null = el del sistema).
  useEffect(() => { if (enTauri()) import("@tauri-apps/api/window").then((m) => m.getCurrentWindow().setTheme(settings.theme === "auto" ? null : settings.theme)).catch(() => {}); }, [settings.theme]);
  const [s, setS] = useState<{ project: Session["project"]; handle: any; granted: boolean; n: number } | null>(initial ? { project: initial, handle, granted, n: 0 } : null);
  const [creating, setCreating] = useState(false);
  const [update, setUpdate] = useState<Update | null>(null);
  const [hidden, setHidden] = useState(false);
  const [notes, setNotes] = useState(false);
  useEffect(() => { if (settings.checkUpdates && enTauri()) checkUpdate(APP_VERSION).then(setUpdate).catch(() => {}); }, [settings.checkUpdates]); // sin red: en silencio
  const bar = update && !hidden && (
    <>
      <UpdateBar update={update} onHide={() => setHidden(true)} onNotes={() => setNotes((v) => !v)} />
      {notes && <div className="updatenotes"><pre className="changelog">{update.notes || t("up.notes")}</pre></div>}
    </>
  );
  // Con «Nuevo» la App queda montada (oculta) debajo de la pantalla de inicio: al volver sigue igual. Antes se desmontaba
  // y al volver se recreaba con el proyecto de cuando se abrió, y el autoguardado pisaba el archivo con esa copia vieja.
  return <>
    {bar}
    {!s && <DialogHost />}
    {(!s || creating) && <Welcome update={update} onUpdate={setUpdate} onCancel={s ? () => setCreating(false) : undefined} onOpen={(x) => {
      idbSet("project", x.project).catch(() => {});
      idbSet("handle", x.handle).catch(() => {});
      idbSet("visto", null).catch(() => {}); // archivo recién abierto: su fecha actual es la de referencia
      recentAdd(x.handle);
      setS({ ...x, granted: true, n: (s?.n ?? 0) + 1 });
      setCreating(false);
    }} />}
    {s && <div style={{ display: creating ? "none" : "contents" }}>
      <Suspense fallback={<p className="empty">{t("w.loading")}</p>}>
        <App key={s.n} hidden={creating} initial={s.project} handle={s.handle} granted={s.granted} update={update} onUpdate={setUpdate} onNew={() => setCreating(true)} onClose={() => { idbSet("project", null).catch(() => {}); idbSet("handle", null).catch(() => {}); setS(null); }} />
      </Suspense>
    </div>}
  </>;
}
