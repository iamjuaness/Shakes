// The section «Cambios registrados» of the page «Cambios» (REV-01): what the record has, chapter by chapter, to accept or reject.
import { Transform } from "@tiptap/pm/transform";
import { NUCLEO } from "./editorExtra";
import { getLang, t } from "./i18n";
import { docDe, htmlDe } from "./marcas";
import { grupos, resolver, type Cambio, type Grupo } from "./registro";
import { scenes, snapshot, update, type Node, type Project } from "./tree";
import { mapaRevisiones } from "./useRegistro";

const MAX = 150; // changes on the screen for each chapter: the next ones come when these are resolved
const tiene = (html?: string) => !!html && / data-r[fp]?="/.test(html);
const hechos = new WeakMap<Node, Grupo[]>(); // a node never changes, and to read its text is slow
const gruposDe = (cap: Node, cambios: Map<string, Cambio>) => { let g = hechos.get(cap); if (!g) hechos.set(cap, (g = grupos(docDe(cap.content!, NUCLEO), cambios))); return g; };

export function CambiosRegistrados({ project, setProject, onOpen }: { project: Project; setProject: (f: (p: Project) => Project) => void; onOpen: (id: string) => void }) {
  const cambios = mapaRevisiones(project.ext), activo = !!project.ext?.registrar;
  const caps = scenes(project.book).filter((s) => tiene(s.scene.content)).map(({ scene, path }) => ({ scene, nombre: path ? `${path} › ${scene.title}` : scene.title, lista: gruposDe(scene, cambios) })).filter((x) => x.lista.length);
  // `ids`: only these changes. For a chapter or for the full book, the app keeps a version first.
  const decidir = (acepta: boolean, nodos: string[], ids?: string[]) => setProject((p) => {
    const mapa = mapaRevisiones(p.ext), solo = ids && new Set(ids), q = ids ? p : snapshot(p, t("reg.snap"), true);
    return { ...q, book: nodos.reduce((b, id) => update(b, id, (n) => (tiene(n.content) ? { ...n, content: htmlDe(resolver(new Transform(docDe(n.content!, NUCLEO)), acepta, mapa, solo).doc) } : n)), p.book) };
  });
  const formato = (g: Grupo) => { const de = (l: string[]) => l.map((x) => t(`reg.f.${x}` as "reg.f.bold")).join(", ") || t("reg.f.nada"); return `${t("reg.formato")}: ${de(g.formato!.antes)} → ${de(g.formato!.ahora)}`; };
  return (
    <section aria-label={t("reg.titulo")}>
      <h2>{t("reg.titulo")}</h2>
      <p className="muted">{t("reg.ayuda")}</p>
      <div className="row">
        <button aria-pressed={activo} className={activo ? "on" : ""} onClick={() => setProject((p) => ({ ...p, ext: { ...p.ext, registrar: !p.ext?.registrar } }))}>{t(activo ? "reg.parar" : "reg.registrar")}</button>
        {caps.length > 0 && <>
          <button onClick={() => decidir(true, caps.map((c) => c.scene.id))}>{t("reg.libroSi")}</button>
          <button onClick={() => decidir(false, caps.map((c) => c.scene.id))}>{t("reg.libroNo")}</button>
        </>}
      </div>
      {!caps.length && <p className="muted">{t("reg.vacio")}</p>}
      {caps.map(({ scene, nombre, lista }, k) => (
        <details key={scene.id} open={k === 0}>
          <summary>{nombre} · {lista.length}</summary>
          <div className="row">
            <button onClick={() => decidir(true, [scene.id])}>{t("rev.todoSi")}</button>
            <button onClick={() => decidir(false, [scene.id])}>{t("rev.todoNo")}</button>
            <button onClick={() => onOpen(scene.id)}>{t("rev.abrir")}</button>
          </div>
          {lista.slice(0, MAX).map((g) => (
            <div key={g.ids.join()} className="cambio">
              {(g.autor || g.fecha) && <p className="muted">{[g.autor, g.fecha && new Date(g.fecha).toLocaleString(getLang(), { dateStyle: "medium", timeStyle: "short" })].filter(Boolean).join(" · ")}</p>}
              <p>…{g.previo}{g.formato ? <mark>{g.despues}</mark> : <>{g.antes && <del>{g.antes}</del>}{g.antes && g.despues ? " " : ""}{g.despues && <ins>{g.despues}</ins>}</>}{g.siguiente}…</p>
              {g.formato && <p className="muted">{formato(g)}</p>}
              <div className="row">
                <button onClick={() => decidir(true, [scene.id], g.ids)}>{t("rev.aceptar")}</button>
                <button onClick={() => decidir(false, [scene.id], g.ids)}>✕ {t("rev.rechazar")}</button>
              </div>
            </div>
          ))}
          {lista.length > MAX && <p className="muted">{t("rev.mas", { n: lista.length - MAX })}</p>}
        </details>
      ))}
    </section>
  );
}
