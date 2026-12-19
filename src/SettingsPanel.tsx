import { useEffect, useState } from "react";
import { t } from "./i18n";
import type { Key, Lang } from "./i18n";
import { LETRAS, getBackupDir, getProjectsDir, saveSettings, setBackupDir, setProjectsDir, useSettings } from "./settings";
import type { Letra } from "./settings";
import { Update, checkUpdate, openUpdate } from "./update";
import { confirmAsk } from "./dialog";
import { enTauri } from "./tauriFs";
import changelog from "../CHANGELOG.md?raw";
import { version } from "../package.json";

const w = window as any;
export const APP_VERSION: string = version;
const actualizar = (u: Update) => openUpdate(u, () => confirmAsk(t("up.confirm", { v: u.version })));

// Aviso de versión nueva: se muestra arriba en todas las pantallas. «Actualizar» descarga el instalador de la release.
export function UpdateBar({ update, onHide, onNotes }: { update: Update; onHide: () => void; onNotes: () => void }) {
  return (
    <div className="updatebar" role="status">
      <span>{t("up.available", { v: update.version, cur: APP_VERSION })} <span className="muted">{t("up.hint")}</span></span>
      <span className="spacer" />
      <button className="on" onClick={() => actualizar(update)}>{update.asset ? t("up.update") : t("up.noAsset")}</button>
      <button onClick={onNotes}>{t("up.notes")}</button>
      <button onClick={onHide}>{t("up.later")}</button>
    </div>
  );
}

export type Seccion = "general" | "writing" | "saving" | "updates" | "about";
const SECCIONES: [Seccion, string, Key][] = [["general", "⚙", "set.general"], ["writing", "✎", "set.writing"], ["saving", "⛁", "set.saving"], ["updates", "⟳", "set.updates"], ["about", "ℹ", "set.changelog"]];

// Una opción: qué es y para qué sirve a la izquierda, el control a la derecha.
function Opcion({ titulo, ayuda, children }: { titulo: string; ayuda?: string; children: React.ReactNode }) {
  return (
    <div className="opcion">
      <div className="otexto"><strong>{titulo}</strong>{ayuda && <small>{ayuda}</small>}</div>
      <div className="octrl">{children}</div>
    </div>
  );
}
const Interruptor = ({ on, set, label }: { on: boolean; set: (v: boolean) => void; label: string }) => (
  <button type="button" role="switch" aria-checked={on} aria-label={label} className={`switch ${on ? "si" : ""}`} onClick={() => set(!on)}><span /></button>
);

// Ajustes por secciones (como las Opciones de Word). `seccion`/`onSeccion`: controlada desde fuera (pantalla de inicio).
export function SettingsPanel({ update, onUpdate, seccion, onSeccion }: { update: Update | null; onUpdate: (u: Update | null) => void; seccion?: Seccion; onSeccion?: (s: Seccion) => void }) {
  const s = useSettings();
  const [propia, setPropia] = useState<Seccion>("general");
  const sec = seccion ?? propia;
  const elegir = onSeccion ?? setPropia;
  const [dir, setDir] = useState<any>(null);
  const [msg, setMsg] = useState("");
  useEffect(() => { getProjectsDir().then((d) => setDir(d ?? null)); }, []);
  const [copias, setCopias] = useState<any>(null);
  useEffect(() => { getBackupDir().then((d) => setCopias(d ?? null)); }, []);
  async function pickCopias() {
    try { const d = await w.showDirectoryPicker({ mode: "readwrite", startIn: copias ?? "documents" }); await setBackupDir(d); setCopias(d); } catch { /* cancelado */ }
  }
  async function pick() {
    try { const d = await w.showDirectoryPicker({ mode: "readwrite", startIn: dir ?? "documents" }); await setProjectsDir(d); setDir(d); } catch { /* cancelado */ }
  }
  async function check() {
    setMsg(t("set.checking"));
    try { const u = await checkUpdate(APP_VERSION); onUpdate(u); setMsg(u ? t("up.available", { v: u.version, cur: APP_VERSION }) : t("set.upToDate")); }
    catch (e: any) { setMsg(t("set.checkFail", { e: e?.message ?? String(e) })); }
  }
  const carpeta = (actual: any, ninguna: string, elegirla: () => void, quitar: () => void) => w.showDirectoryPicker ? (
    <span className="row"><span className="valor">{actual ? actual.path ?? actual.name : ninguna}</span><button onClick={elegirla}>{t("set.dir.pick")}</button>{actual && <button onClick={quitar}>{t("set.dir.clear")}</button>}</span>
  ) : <span className="muted">{t("set.dir.unsupported")}</span>;

  return (
    <div className="panel settings">
      <nav className="snav" aria-label={t("set.title")}>
        {SECCIONES.map(([id, ico, k]) => (
          <button key={id} type="button" className={sec === id ? "on" : ""} aria-current={sec === id ? "page" : undefined} onClick={() => elegir(id)}>
            <span aria-hidden="true">{ico}</span> {t(k)}{id === "updates" && update && <span className="badge">1</span>}
          </button>
        ))}
      </nav>
      <div className="scontent">
        <h2>{t(SECCIONES.find((x) => x[0] === sec)![2])}</h2>
        {sec === "general" && <>
          <Opcion titulo={t("set.simple")} ayuda={t("set.simple.hint")}><Interruptor on={s.sencillo} set={(v) => saveSettings({ sencillo: v })} label={t("set.simple")} /></Opcion>
          <Opcion titulo={t("set.lang")} ayuda={t("set.lang.hint")}>
            <select value={s.lang} onChange={(e) => saveSettings({ lang: e.target.value as Lang })}>
              <option value="es">Español</option><option value="en">English</option>
            </select>
          </Opcion>
          <Opcion titulo={t("set.theme")} ayuda={t("set.theme.hint")}>
            <div className="temas" role="radiogroup" aria-label={t("set.theme")}>
              {(["auto", "light", "dark"] as const).map((th) => (
                <button key={th} type="button" role="radio" aria-checked={s.theme === th} className={`tema ${th} ${s.theme === th ? "on" : ""}`} onClick={() => saveSettings({ theme: th })}>
                  <span className="muestra" aria-hidden="true" />{t(`set.theme.${th}`)}
                </button>
              ))}
            </div>
          </Opcion>
          <Opcion titulo={t("set.dir")} ayuda={t("set.dir.hint")}>{carpeta(dir, t("set.dir.none"), pick, () => setProjectsDir(null).then(() => setDir(null)))}</Opcion>
        </>}
        {sec === "writing" && <>
          <Opcion titulo={t("set.spell")} ayuda={t("set.spell.hint")}><Interruptor on={s.spell} set={(v) => saveSettings({ spell: v })} label={t("set.spell")} /></Opcion>
          <Opcion titulo={t("set.quiet")} ayuda={t("set.quiet.hint")}><Interruptor on={s.quiet} set={(v) => saveSettings({ quiet: v })} label={t("set.quiet")} /></Opcion>
          {(["repe", "muleti", "lint"] as const).map((k) => (
            <Opcion key={k} titulo={t(`set.cat.${k}` as "set.cat.repe")} ayuda={t("set.cat.hint")}>
              <Interruptor on={!(s.ocultar ?? []).includes(k)} set={(v) => saveSettings({ ocultar: v ? (s.ocultar ?? []).filter((x) => x !== k) : [...(s.ocultar ?? []), k] })} label={t(`set.cat.${k}` as "set.cat.repe")} />
            </Opcion>
          ))}
          <Opcion titulo={t("set.font")} ayuda={t("set.font.hint")}>
            <select value={s.fontSize} onChange={(e) => saveSettings({ fontSize: Number(e.target.value) })}>
              {[15, 17, 19, 21, 23, 26].map((n) => <option key={n} value={n}>{n} px</option>)}
            </select>
          </Opcion>
          <Opcion titulo={t("set.width")} ayuda={t("set.width.hint")}>
            <select value={s.width} onChange={(e) => saveSettings({ width: Number(e.target.value) })}>
              <option value={560}>{t("set.width.n")}</option><option value={700}>{t("set.width.m")}</option><option value={900}>{t("set.width.w")}</option>
            </select>
          </Opcion>
          <Opcion titulo={t("pan.ancho")} ayuda={t("pan.ancho.hint")}>
            <input type="range" min={200} max={480} step={20} value={s.anchoArbol} onChange={(e) => saveSettings({ anchoArbol: Number(e.target.value) })} aria-label={t("pan.ancho")} />
          </Opcion>
          <Opcion titulo={t("set.letra")} ayuda={t("set.letra.hint")}>
            <select value={s.letra} onChange={(e) => saveSettings({ letra: e.target.value as Letra })}>
              {(Object.keys(LETRAS) as Letra[]).map((l) => <option key={l} value={l} style={LETRAS[l] ? { fontFamily: LETRAS[l]! } : undefined}>{t(`set.letra.${l}`)}</option>)}
            </select>
          </Opcion>
          <Opcion titulo={t("set.lh")} ayuda={t("set.lh.hint")}>
            <select value={s.interlineado} onChange={(e) => saveSettings({ interlineado: Number(e.target.value) })}>
              {[1.5, 1.75, 2, 2.4].map((n) => <option key={n} value={n}>{n.toLocaleString(s.lang)}</option>)}
            </select>
          </Opcion>
          <Opcion titulo={t("set.ls")} ayuda={t("set.ls.hint")}>
            <select value={s.espaciado} onChange={(e) => saveSettings({ espaciado: Number(e.target.value) })}>
              <option value={0}>{t("set.ls.0")}</option><option value={0.03}>{t("set.ls.1")}</option><option value={0.08}>{t("set.ls.2")}</option>
            </select>
          </Opcion>
          <Opcion titulo={t("set.foco")} ayuda={t("set.foco.hint")}><Interruptor on={s.foco} set={(v) => saveSettings({ foco: v })} label={t("set.foco")} /></Opcion>
          <Opcion titulo={t("set.tour")} ayuda={t("set.tour.hint")}><button disabled={!s.tour} onClick={() => saveSettings({ tour: false })}>{t("set.tour.again")}</button></Opcion>
        </>}
        {sec === "saving" && <>
          <Opcion titulo={t("set.copy")} ayuda={t("set.copy.hint")}>
            <select value={s.copyMinutes} onChange={(e) => saveSettings({ copyMinutes: Number(e.target.value) })}>
              <option value={0}>{t("set.copy.off")}</option>
              {[5, 10, 30, 60].map((n) => <option key={n} value={n}>{t("set.copy.min", { n })}</option>)}
            </select>
          </Opcion>
          <Opcion titulo={t("set.backup")} ayuda={t("set.backup.hint")}>{carpeta(copias, t("set.backup.none"), pickCopias, () => setBackupDir(null).then(() => setCopias(null)))}</Opcion>
        </>}
        {sec === "updates" && !enTauri() && <div className="upcard">
          <div><strong>{t("set.web")}</strong><small>{t("set.web.hint")}</small></div>
          <a className="boton-enlace" href="https://iamjuaness.github.io/Shakes/#descargar" target="_blank" rel="noreferrer">{t("set.web.download")}</a>
        </div>}
        {sec === "updates" && enTauri() && <>
          <div className={`upcard ${update ? "nueva" : ""}`}>
            <div>
              <strong>{update ? t("up.available", { v: update.version, cur: APP_VERSION }) : t("set.version", { v: APP_VERSION })}</strong>
              <small>{msg || (update ? t("up.hint") : t("set.updates.hint"))}</small>
            </div>
            {update ? <button className="on" onClick={() => actualizar(update)}>{t("up.update")} {update.version}</button> : <button className="on" onClick={check}>{t("set.checkNow")}</button>}
          </div>
          <Opcion titulo={t("set.checkStart")} ayuda={t("set.checkStart.hint")}><Interruptor on={s.checkUpdates} set={(v) => saveSettings({ checkUpdates: v })} label={t("set.checkStart")} /></Opcion>
          {update?.notes && <><h3>{t("up.notes")} {update.version}</h3><pre className="changelog">{update.notes}</pre></>}
        </>}
        {sec === "about" && <>
          <p className="muted">{t("set.version", { v: APP_VERSION })}</p>
          <pre className="changelog">{changelog}</pre>
        </>}
      </div>
    </div>
  );
}
