import { useEffect, useState } from "react";
import { t } from "./i18n";
import type { Key, Lang } from "./i18n";
import { DENSIDADES, LETRAS, getBackupDir, getProjectsDir, saveSettings, setBackupDir, setProjectsDir, useSettings } from "./settings";
import type { Letra } from "./settings";
import { Update, checkUpdate, openUpdate } from "./update";
import { avisar, choose, confirmAsk } from "./dialog";
import { enTauri, ponerASalvo } from "./tauriFs";
import type { Apartada } from "./datosEquipo";
import { hayOtras } from "./locales";
import { saveBlob } from "./fileio";
import { ESPACIOS } from "./espacios";
import { MARCAS, poner } from "./resaltar";
import { Atajos } from "./AjustesAtajos";
import { AjustesDiccionario } from "./AjustesDiccionario";
import { Switch } from "./ui/Switch";
import { safeName } from "./newProject";
import { anotar, borrarSucesos, comoTexto, sucesos } from "./diagnostico";
import changelog from "../CHANGELOG.md?raw";
import { version } from "../package.json";
import { Icon } from "./ui/Icon";
import type { IconName } from "./ui/Icon";

const w = window as any;
export const APP_VERSION: string = version;
const datosEquipo = () => import("./datosEquipo"); // it reads whole projects: the start screen does not need it
const actualizar = (u: Update) => openUpdate(u, () => confirmAsk(t("up.confirm", { v: u.version })), async () => (await ponerASalvo()) || (await avisar(t("up.sinGuardar")), false));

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

export type Seccion = "general" | "writing" | "keys" | "saving" | "recovery" | "privacy" | "updates" | "about";
const SECCIONES: [Seccion, IconName, Key][] = [["general", "settings", "set.general"], ["writing", "pen", "set.writing"], ["keys", "keyboard", "at.titulo"], ["saving", "save", "set.saving"], ["recovery", "shield", "set.recovery"], ["privacy", "lock", "pri.titulo"], ["updates", "refresh", "set.updates"], ["about", "info", "set.changelog"]];

// Una opción: qué es y para qué sirve a la izquierda, el control a la derecha.
function Opcion({ titulo, ayuda, children }: { titulo: string; ayuda?: string; children: React.ReactNode }) {
  return (
    <div className="opcion">
      <div className="otexto"><strong>{titulo}</strong>{ayuda && <small>{ayuda}</small>}</div>
      <div className="octrl">{children}</div>
    </div>
  );
}
function Diagnostico() {
  const [lista, setLista] = useState(sucesos);
  const [msg, setMsg] = useState("");
  const texto = comoTexto([...lista].reverse());
  return <>
    <Opcion titulo={t("diag.titulo")} ayuda={t("diag.ayuda")}>
      <span className="row">
        <button disabled={!lista.length} onClick={() => navigator.clipboard.writeText(texto).then(() => setMsg(t("diag.copiado")), () => setMsg(t("diag.noCopiado")))}>{t("diag.copiar")}</button>
        <button disabled={!lista.length} onClick={() => { borrarSucesos(); setLista([]); setMsg(""); }}>{t("diag.borrar")}</button>
      </span>
    </Opcion>
    <p className="muted" role="status">{msg}</p>
    {lista.length ? <pre className="changelog">{texto}</pre> : <p className="muted">{t("diag.vacio")}</p>}
  </>;
}

function Apartadas() {
  const [lista, setLista] = useState<Apartada[]>([]);
  const [msg, setMsg] = useState("");
  useEffect(() => { datosEquipo().then((d) => d.apartadas()).then(setLista, (e) => { anotar("recuperacion.lista", e); setMsg(t("err.noDatos")); }); }, []);
  const fecha = (at: string) => (Number.isNaN(Date.parse(at)) ? t("apa.sinFecha") : new Date(at).toLocaleString());
  const bajar = (x: Apartada) => saveBlob(`${safeName(x.titulo) || "Shakes"} ${t("apa.nombre")}.shks`, new Blob([x.texto], { type: "application/json" })).catch((e) => { anotar("recuperacion.bajar", e); setMsg(t("w.export")); });
  return <>
    <Opcion titulo={t("apa.titulo")} ayuda={t("apa.ayuda")}>{lista.length === 0 && <span className="muted">{t("set.backup.none")}</span>}</Opcion>
    {msg && <p className="warn" role="alert">{msg}</p>}
    {lista.map((x) => <Opcion key={x.clave} titulo={x.titulo} ayuda={fecha(x.at)}><button onClick={() => void bajar(x)}>{t("apa.bajar")}</button></Opcion>)}
  </>;
}

// Versión web (SEG-03): si el navegador puede borrar lo guardado cuando le falte espacio, se dice.
function Espacio() {
  const [fijo, setFijo] = useState<boolean | null>(null);
  const [mb, setMb] = useState<number | null>(null);
  useEffect(() => {
    navigator.storage?.persisted?.().then(setFijo, () => {});
    navigator.storage?.estimate?.().then((e) => setMb((e.usage ?? 0) / 1_048_576), () => {});
  }, []);
  return (
    <Opcion titulo={t("esp.guardado")} ayuda={`${t(fijo ? "esp.fijo" : "esp.noFijo")}${mb === null ? "" : " " + t("esp.usado", { n: mb.toLocaleString(undefined, { maximumFractionDigits: 1 }) })}`}>
      {fijo === false && <button onClick={() => void navigator.storage.persist().then(setFijo)}>{t("esp.pedir")}</button>}
    </Opcion>
  );
}

// What the app sends and to where, with a switch for each connection (PRI-01), and how to delete all that is in this computer.
function Privacidad() {
  const s = useSettings();
  const [msg, setMsg] = useState("");
  async function borrar() {
    setMsg("");
    try {
      if (await hayOtras()) return setMsg(t("pri.otras"));
      const { recuento, guardarTodo, borrarTodo } = await datosEquipo();
      const i = await choose(t("pri.borrar.ask", await recuento()), [t("pri.borrar.copia"), t("pri.borrar.sin")]);
      if (i === null) return;
      const n = i === 0 && (await guardarTodo());
      if (n === null || !(await confirmAsk((n ? t("pri.borrar.hecha", { n }) + "\n\n" : "") + t("pri.borrar.ya"), t("pri.borrar.boton")))) return;
      await borrarTodo();
    } catch (e) { anotar("datos.borrar", e); setMsg(t("pri.borrar.fallo")); }
  }
  return <>
    <p>{t("pri.nada")}</p>
    <h3>{t("pri.conexiones")}</h3>
    {enTauri() ? <Opcion titulo={t("set.updates")} ayuda={t("pri.actualizaciones")}><Switch on={s.checkUpdates} set={(v) => saveSettings({ checkUpdates: v })} label={t("set.updates")} /></Opcion>
      : <Opcion titulo={t("set.web")} ayuda={t("pri.web")}>{null}</Opcion>}
    <Opcion titulo={t("pri.dic")} ayuda={t("pri.dic.d")}><Switch on={s.diccionarios} set={(v) => saveSettings({ diccionarios: v })} label={t("pri.dic")} /></Opcion>
    <Opcion titulo={t("pri.doi")} ayuda={t("pri.doi.d")}><Switch on={s.doi} set={(v) => saveSettings({ doi: v })} label={t("pri.doi")} /></Opcion>
    <h3>{t("pri.datos")}</h3>
    <p className="muted">{t("pri.datos.d")}</p>
    <Opcion titulo={t("pri.borrar")} ayuda={t("pri.borrar.d")}><button className="danger" onClick={() => void borrar()}>{t("pri.borrar.boton")}</button></Opcion>
    <p className="warn" role="alert" hidden={!msg}>{msg}</p>
  </>;
}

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
    try { const d = await w.showDirectoryPicker({ mode: "readwrite", startIn: copias ?? "documents" }); await setBackupDir(d); setCopias(d); } catch (e) { anotar("copias.elegir", e); }
  }
  async function pick() {
    try { const d = await w.showDirectoryPicker({ mode: "readwrite", startIn: dir ?? "documents" }); await setProjectsDir(d); setDir(d); } catch (e) { anotar("carpeta.elegir", e); }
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
            <Icon name={ico} />{t(k)}{id === "updates" && update && <span className="badge">1</span>}
          </button>
        ))}
      </nav>
      <div className="scontent">
        <h2>{t(SECCIONES.find((x) => x[0] === sec)![2])}</h2>
        {sec === "general" && <>
          <Opcion titulo={t("set.simple")} ayuda={t("set.simple.hint")}><Switch on={s.sencillo} set={(v) => saveSettings({ sencillo: v })} label={t("set.simple")} /></Opcion>
          <Opcion titulo={t("set.lang")} ayuda={t("set.lang.hint")}>
            <select aria-label={t("set.lang")} value={s.lang} onChange={(e) => saveSettings({ lang: e.target.value as Lang })}>
              <option value="es">Español</option><option value="en">English</option>
            </select>
          </Opcion>
          <Opcion titulo={t("set.theme")} ayuda={t("set.theme.hint")}>
            <div className="temas" role="radiogroup" aria-label={t("set.theme")}>
              {(["auto", "light", "dark"] as const).map((th) => (
                <button key={th} type="button" role="radio" aria-checked={s.theme === th} className={`tema ${th}`} onClick={() => saveSettings({ theme: th })}>
                  <span className="muestra" aria-hidden="true" />{t(`set.theme.${th}`)}
                </button>
              ))}
            </div>
          </Opcion>
          <Opcion titulo={t("set.densidad")} ayuda={t("set.densidad.hint")}>
            <div className="segmented" role="radiogroup" aria-label={t("set.densidad")}>
              {DENSIDADES.map((d) => <button key={d} type="button" role="radio" aria-checked={s.densidad === d} onClick={() => saveSettings({ densidad: d })}>{t(`set.densidad.${d}`)}</button>)}
            </div>
          </Opcion>
          <Opcion titulo={t("set.escala")} ayuda={t("set.escala.hint")}>
            <select aria-label={t("set.escala")} value={s.escala} onChange={(e) => saveSettings({ escala: Number(e.target.value) })}>
              {[0.8, 0.9, 1, 1.1, 1.25, 1.5].map((n) => <option key={n} value={n}>{Math.round(n * 100)} %</option>)}
            </select>
          </Opcion>
          <Opcion titulo={t("set.dir")} ayuda={t("set.dir.hint")}>{carpeta(dir, t("set.dir.none"), pick, () => setProjectsDir(null).then(() => setDir(null)))}</Opcion>
        </>}
        {sec === "writing" && <>
          <Opcion titulo={t("set.tip")} ayuda={t("set.tip.hint")}><Switch on={s.tipografia} set={(v) => saveSettings({ tipografia: v })} label={t("set.tip")} /></Opcion>
          {MARCAS.map((m) => (
            <Opcion key={m} titulo={t("res.titulo") + ": " + t(`res.${m}`).toLowerCase()} ayuda={t(m === "ortografia" ? "set.spell.hint" : "res.ajuste")}>
              <Switch on={ESPACIOS.every((e) => s.resaltar[e].includes(m))} set={(on) => saveSettings({ resaltar: poner(s.resaltar, ESPACIOS, [m], on) })} label={t("res.titulo") + ": " + t(`res.${m}`)} />
            </Opcion>
          ))}
          <AjustesDiccionario />
          <Opcion titulo={t("set.font")} ayuda={t("set.font.hint")}>
            <select aria-label={t("set.font")} value={s.fontSize} onChange={(e) => saveSettings({ fontSize: Number(e.target.value) })}>
              {[15, 17, 19, 21, 23, 26].map((n) => <option key={n} value={n}>{n} px</option>)}
            </select>
          </Opcion>
          <Opcion titulo={t("set.width")} ayuda={t("set.width.hint")}>
            <select aria-label={t("set.width")} value={s.width} onChange={(e) => saveSettings({ width: Number(e.target.value) })}>
              <option value={560}>{t("set.width.n")}</option><option value={700}>{t("set.width.m")}</option><option value={900}>{t("set.width.w")}</option>
            </select>
          </Opcion>
          <Opcion titulo={t("pan.ancho")} ayuda={t("pan.ancho.hint")}>
            <input type="range" min={200} max={480} step={20} value={s.anchoArbol} onChange={(e) => saveSettings({ anchoArbol: Number(e.target.value) })} aria-label={t("pan.ancho")} />
          </Opcion>
          <Opcion titulo={t("set.letra")} ayuda={t("set.letra.hint")}>
            <select aria-label={t("set.letra")} value={s.letra} onChange={(e) => saveSettings({ letra: e.target.value as Letra })}>
              {(Object.keys(LETRAS) as Letra[]).map((l) => <option key={l} value={l} style={LETRAS[l] ? { fontFamily: LETRAS[l]! } : undefined}>{t(`set.letra.${l}`)}</option>)}
            </select>
          </Opcion>
          <Opcion titulo={t("set.lh")} ayuda={t("set.lh.hint")}>
            <select aria-label={t("set.lh")} value={s.interlineado} onChange={(e) => saveSettings({ interlineado: Number(e.target.value) })}>
              {[1.5, 1.75, 2, 2.4].map((n) => <option key={n} value={n}>{n.toLocaleString(s.lang)}</option>)}
            </select>
          </Opcion>
          <Opcion titulo={t("set.ls")} ayuda={t("set.ls.hint")}>
            <select aria-label={t("set.ls")} value={s.espaciado} onChange={(e) => saveSettings({ espaciado: Number(e.target.value) })}>
              <option value={0}>{t("set.ls.0")}</option><option value={0.03}>{t("set.ls.1")}</option><option value={0.08}>{t("set.ls.2")}</option>
            </select>
          </Opcion>
          <Opcion titulo={t("set.foco")} ayuda={t("set.foco.hint")}><Switch on={s.foco} set={(v) => saveSettings({ foco: v })} label={t("set.foco")} /></Opcion>
          <Opcion titulo={t("set.tour")} ayuda={t("set.tour.hint")}><button disabled={!s.tour} onClick={() => saveSettings({ tour: false })}>{t("set.tour.again")}</button></Opcion>
        </>}
        {sec === "keys" && <Atajos />}
        {sec === "saving" && <>
          <Opcion titulo={t("set.copy")} ayuda={t("set.copy.hint")}>
            <select aria-label={t("set.copy")} value={s.copyMinutes} onChange={(e) => saveSettings({ copyMinutes: Number(e.target.value) })}>
              <option value={0}>{t("set.copy.off")}</option>
              {[5, 10, 30, 60].map((n) => <option key={n} value={n}>{t("set.copy.min", { n })}</option>)}
            </select>
          </Opcion>
          <Opcion titulo={t("set.backup")} ayuda={t("set.backup.hint")}>{carpeta(copias, t("set.backup.none"), pickCopias, () => setBackupDir(null).then(() => setCopias(null)))}</Opcion>
          <Opcion titulo={t("set.todas")} ayuda={t("set.todas.hint")}><Switch on={s.copiasTodas} set={(v) => saveSettings({ copiasTodas: v })} label={t("set.todas")} /></Opcion>
          {!enTauri() && <Espacio />}
        </>}
        {sec === "recovery" && <><Apartadas /><Diagnostico /></>}
        {sec === "privacy" && <Privacidad />}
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
          <Opcion titulo={t("set.checkStart")} ayuda={t("set.checkStart.hint")}><Switch on={s.checkUpdates} set={(v) => saveSettings({ checkUpdates: v })} label={t("set.checkStart")} /></Opcion>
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
