// Pestaña «Cambios»: revisar una versión anterior o lo que devuelve un lector, cambio a cambio, y los comentarios.
import { useMemo, useState } from "react";
import { anadirCapitulo, comparaciones, dejarComparacion, leerNuevos, pendientesDe, type Alcance } from "./cambios";
import { confirmAsk } from "./dialog";
import type { Comentario } from "./revision";
import { leerParaRevisar } from "./importing";
import { motivo } from "./limites";
import { scenes, update } from "./tree";
import type { Node, Project } from "./tree";
import { anclarLibro, quitarAncla, sinAncla } from "./anclas";
import { CambiosRegistrados, Historial } from "./CambiosRegistrados";
import { getLang, t } from "./i18n";
import { ICONO, TIPOS, aComentarios, htmlLectores, leerRespuesta, resumen } from "./beta";
import type { ComentarioBeta } from "./beta";
import { guardar } from "./comun/guardar";
import { resolverCitas } from "./investigacion/citas";

// Varios archivos a la vez (las respuestas de todos los lectores).
const elegirVarios = (accept: string) => new Promise<File[]>((res) => {
  const i = document.createElement("input");
  i.type = "file"; i.accept = accept; i.multiple = true;
  i.onchange = () => res([...(i.files ?? [])]);
  i.oncancel = () => res([]);
  i.click();
});

// `obra`: el libro que se reparte a los lectores beta (en una saga, el actual).
interface Props {
  project: Project; obra: Node; lang: string; setProject: (f: (p: Project) => Project) => void; onOpen: (id: string) => void; onAviso: (m: string) => void;
  estructura: (nombre: string, f: (p: Project) => Project) => Project; // a change of the book with its step to undo
  decidir: (acepta: boolean, a: Alcance) => void;
  comparar: (libro: Node, c: { nombre: string; entrante: boolean; parcial?: boolean }) => Project;
}
export function RevisionPanel({ project, obra, lang, setProject, estructura, decidir, comparar, onOpen, onAviso }: Props) {
  const comentarios: Comentario[] = project.ext?.comentarios ?? [];
  const [version, setVersion] = useState("");
  const [error, setError] = useState("");
  const [hechos, setHechos] = useState(false);
  const [lector, setLector] = useState(""); // filtro de comentarios por autor
  const [aviso, setAviso] = useState("");
  const capitulos = scenes(project.book).map((s) => ({ ...s.scene, nombre: s.path ? `${s.path} › ${s.scene.title}` : s.scene.title }));
  const ext = (p: Project, patch: Record<string, unknown>) => ({ ...p, ext: { ...p.ext, ...patch } });
  // A comment from a file has only its quote. The app looks for it one time and puts the anchor in the text (COM-01).
  const conComentarios = (p: Project, mas: Comentario[]) => ({ ...ext(p, { comentarios: [...(p.ext?.comentarios ?? []), ...mas] }), book: anclarLibro(p.book, mas) });

  const pendientes = useMemo(() => pendientesDe(project), [project.book, project.ext?.revisiones]); // eslint-disable-line react-hooks/exhaustive-deps
  const abiertas = comparaciones(project, pendientes), nuevos = leerNuevos(project.ext);
  // Antes de empezar se guarda una versión: siempre se puede volver.
  async function empezar(libro: Node, c: { nombre: string; entrante: boolean; parcial?: boolean }) {
    if (pendientes.length && !(await confirmAsk(t("rev.hayPend", { l: "\n• " + pendientes.slice(0, 10).map((x) => x.nombre).join("\n• ") + (pendientes.length > 10 ? "\n…" : "") }), t("rev.seguir")))) return false;
    const x = pendientesDe(comparar(libro, c)), n = x.reduce((k, y) => k + y.lista.length, 0);
    onAviso(n ? t("rev.hecho", { n, c: x.length }) : t("rev.iguales", { n: c.nombre }));
    return true;
  }
  async function conVersion() {
    const v = project.versions.find((x) => x.id === version) ?? project.versions[0];
    if (v) await empezar(v.book, { nombre: v.label || t("ver.noName"), entrante: false });
  }
  async function conArchivo() {
    setError("");
    try {
      const f = await leerParaRevisar();
      if (!f || !(await empezar(f.libro, { nombre: f.nombre, entrante: true, parcial: f.sinTablas }))) return;
      const por = (titulo: string) => capitulos.find((c) => c.title.trim().toLowerCase() === titulo.trim().toLowerCase()) ?? capitulos.find((c) => (c.content ?? "").includes(titulo));
      const suyos = f.comentarios.map((c): Comentario => ({ id: c.id, cap: (por(c.capitulo) ?? capitulos.find((x) => (x.content ?? "").includes(c.cita)) ?? capitulos[0])?.id ?? "", cita: c.cita, texto: c.texto, autor: c.autor, fecha: c.fecha || new Date().toISOString(), ...(c.hecho ? { hecho: true } : {}) }));
      if (suyos.length) setProject((p) => conComentarios(p, suyos));
    } catch (e) { setError(motivo(e, t("imp.bad"))); }
  }

  // Sin ancla: el texto marcado ya no está en su capítulo. Se conserva y se avisa; nunca se borra solo.
  const huerfano = (c: Comentario) => sinAncla(c, capitulos.find((x) => x.id === c.cap)?.content);
  const visibles = comentarios.filter((c) => (hechos || !c.hecho) && (!lector || c.autor === lector));
  const autores = [...new Set(comentarios.map((c) => c.autor).filter(Boolean))];
  const beta = comentarios as ComentarioBeta[];
  const porCapitulo = beta.some((c) => c.lector) ? resumen(beta, obra).filter((x) => x.n) : [];

  async function copiaLectores() {
    const n = await guardar(`${obra.title} - ${t("beta.archivo")}.html`, htmlLectores(resolverCitas(obra, project.ext, lang, false), getLang(), obra.meta?.author ?? ""), "text/html");
    if (n) setAviso(t("beta.creada", { n }));
  }
  async function cargarRespuestas() {
    const files = await elegirVarios(".json");
    if (!files.length) return;
    const malos: string[] = [], de: string[] = [];
    let nuevos: ComentarioBeta[] = [];
    for (const f of files) {
      let r = null;
      try { r = leerRespuesta(JSON.parse(await f.text())); } catch { /* no es JSON */ }
      if (!r) { malos.push(f.name); continue; }
      const mas = aComentarios(r, obra, [...comentarios, ...nuevos]);
      nuevos = [...nuevos, ...mas];
      de.push(`${r.lector} (${mas.length})`);
    }
    if (nuevos.length) setProject((p) => conComentarios(p, nuevos));
    setAviso([de.length ? t("beta.cargadas", { n: nuevos.length, de: de.join(", ") }) : "", malos.length ? t("beta.malos", { f: malos.join(", ") }) : ""].filter(Boolean).join(" "));
  }
  const comentario = (id: string, f: (c: Comentario) => Comentario | null) => setProject((p) => ext(p, { comentarios: (p.ext?.comentarios ?? []).flatMap((c: Comentario) => (c.id === id ? f(c) ?? [] : c)) }));
  const borrar = (c: Comentario) => { comentario(c.id, () => null); setProject((p) => ({ ...p, book: update(p.book, c.cap, (n) => (n.content ? { ...n, content: quitarAncla(n.content, c.id) } : n)) })); };

  return (
    <div className="panel revision">
      <h2>{t("rev.titulo")}</h2>
      <p className="muted">{t("rev.ayuda")}</p>
      <div className="row">
        <button className="on" onClick={conArchivo}>{t("rev.archivo")}</button>
        {project.versions.length > 0 && <>
          <label>{t("rev.version")} <select value={version} onChange={(e) => setVersion(e.target.value)}>
            {project.versions.map((v) => <option key={v.id} value={v.id}>{v.label} · {new Date(v.at).toLocaleString(getLang())}</option>)}
          </select></label>
          <button onClick={() => void conVersion()}>{t("rev.comparar")}</button>
        </>}
      </div>
      {error && <p role="alert">{error}</p>}
      {abiertas.map((nombre) => (
        <div key={nombre} className="row">
          <strong>{t("rev.con", { n: nombre })}</strong>
          <span className="spacer" />
          <button title={t("rev.dejarAyuda")} onClick={() => estructura(t("des.dejar", { n: nombre }), (p) => dejarComparacion(p, nombre))}>{t("rev.dejar")}</button>
        </div>
      ))}
      {nuevos.map((n, i) => (
        <div key={i} className="cambio">
          <p>{t("rev.capNuevo", { n: n.titulo })}</p>
          <div className="row"><button className="on" onClick={() => estructura(t("des.anadir", { t: n.titulo }), (p) => anadirCapitulo(p, i, true))}>{t("rev.anadir")}</button><button onClick={() => setProject((p) => anadirCapitulo(p, i, false))}>{t("rev.descartar")}</button></div>
        </div>
      ))}

      <CambiosRegistrados project={project} setProject={setProject} decidir={decidir} onOpen={onOpen} />
      <Historial project={project} onOpen={onOpen} onAviso={onAviso} />

      <h2>{t("beta.titulo")}</h2>
      <p className="muted">{t("beta.ayuda")}</p>
      <div className="row">
        <button className="on" onClick={copiaLectores}>{t("beta.crear")}</button>
        <button onClick={cargarRespuestas}>{t("beta.cargar")}</button>
      </div>
      {aviso && <p role="status">{aviso}</p>}
      {porCapitulo.length > 0 && (
        <table className="beta-resumen">
          <thead><tr><th>{t("beta.cap")}</th><th title={t("beta.n")}>💬</th>{TIPOS.map((x) => <th key={x} title={t(`beta.${x}`)}>{ICONO[x]}</th>)}</tr></thead>
          <tbody>{porCapitulo.map((x) => (
            <tr key={x.id}><td><button className="link" onClick={() => onOpen(x.id)}>{x.titulo}</button></td><td>{x.n}</td>{TIPOS.map((k) => <td key={k} className={k === "paro" && x.paro ? "warn" : ""}>{x[k] || ""}</td>)}</tr>
          ))}</tbody>
        </table>
      )}

      <h2>{t("com.titulo")}</h2>
      {autores.length > 1 && <label className="fld">{t("beta.filtro")} <select value={lector} onChange={(e) => setLector(e.target.value)}>
        <option value="">{t("beta.todos")}</option>{autores.map((a) => <option key={a} value={a}>{a}</option>)}
      </select></label>}
      <label className="check"><input type="checkbox" checked={hechos} onChange={(e) => setHechos(e.target.checked)} />{t("com.verHechos")}</label>
      {!visibles.length && <p className="muted">{t("com.vacio")}</p>}
      {visibles.map((c) => (
        <div key={c.id} className={`cambio ${c.hecho ? "hecho" : ""}`}>
          <p className="muted">{capitulos.find((x) => x.id === c.cap)?.nombre ?? "—"}{c.autor && ` · ${c.autor}`}</p>
          {c.cita && <blockquote>{c.cita}</blockquote>}
          {huerfano(c) && <p className="warn" role="status">{t("com.huerfano")}</p>}
          <p>{(c as ComentarioBeta).tipo ? ICONO[(c as ComentarioBeta).tipo!] + " " : ""}{c.texto}</p>
          <div className="row">
            <button onClick={() => comentario(c.id, (x) => ({ ...x, hecho: !x.hecho }))}>{c.hecho ? t("com.reabrir") : t("com.hecho")}</button>
            {capitulos.some((x) => x.id === c.cap) && <button onClick={() => onOpen(c.cap)}>{t("rev.abrir")}</button>}
            <button onClick={() => borrar(c)}>{t("com.borrar")}</button>
          </div>
        </div>
      ))}
    </div>
  );
}
