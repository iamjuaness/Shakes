// The actions of the command palette (Ctrl+K).
import { choose, ask } from "./dialog";
import { ESPACIOS } from "./espacios";
import { ejecutar, toolName } from "./herramientas";
import { t, tr } from "./i18n";
import { ajustesDe, preajuste } from "./maqueta/ajustes";
import { guardarPerfil, leerPerfiles, perfilesPara, quitarPerfil } from "./publicacion";
import { MARCAS, poner } from "./resaltar";
import { DENSIDADES, saveSettings } from "./settings";
import { formatoDe, scenes } from "./tree";
import type { Taller } from "./useApp";

export function acciones({ project, setProject, book, cards, libro, scope, settings, marcas, espacio, tabs, visibles: tools, irATab, setTab, setFocus, setIdeasAbiertas, irAEspacio, openScene, abrirFicha, onNew, openFile, saveNow, saveAs, exportar, exportarTodo, sesion, iniciarSesion, terminarSesion, addTemplate, nuevaFicha, hostVivo, flash }: Taller) {
  const preajusteDe = (guardado: Record<string, unknown> | undefined, id: string) => preajuste(ajustesDe(guardado), id);
  return [
        ...tabs.filter((x) => !tools.some((y) => y.id === x.id)).map((x) => ({ grupo: t("pal.ir"), nombre: x.label, tecla: x.id === "search" ? "Ctrl+F" : undefined, run: () => irATab(x.id) })),
        { grupo: t("pal.ir"), nombre: t("tab.settings"), tecla: "Ctrl+,", run: () => setTab("settings") },
        { grupo: t("g.file"), nombre: t("file.new"), tecla: "Ctrl+N", run: onNew }, { grupo: t("g.file"), nombre: t("file.open"), tecla: "Ctrl+O", run: openFile },
        { grupo: t("g.file"), nombre: t("file.save"), tecla: "Ctrl+S", run: saveNow }, { grupo: t("g.file"), nombre: t("file.saveas"), tecla: "Ctrl+Shift+S", run: saveAs },
        ...(["pdf", "docx", "epub", "md", "html"] as const).map((k) => ({ grupo: t("file.exportH"), nombre: t(`export.${k}`), run: () => void exportar(k) })),
        { grupo: t("file.exportH"), nombre: t("file.copiaCompleta"), run: () => void exportarTodo() },
        { grupo: t("g.insert"), nombre: t("idea.titulo"), tecla: "Ctrl+Shift+I", run: () => setIdeasAbiertas(true) },
        { grupo: t("esp.titulo"), nombre: sesion ? t("ses.terminar") : t("ses.iniciar"), run: () => void (sesion ? terminarSesion() : iniciarSesion()) },
        ...ESPACIOS.map((e) => ({ grupo: t("esp.titulo"), nombre: t(`esp.${e}` as "esp.focus"), run: () => irAEspacio(e) })),
        { grupo: t("g.view"), nombre: t("view.focus"), run: () => { setTab("book"); setFocus(true); } },
        { grupo: t("g.view"), nombre: settings.sencillo ? t("simple.full") : t("simple.on"), run: () => saveSettings({ sencillo: !settings.sencillo }) },
        ...MARCAS.map((m) => ({ grupo: t("res.titulo"), nombre: t(marcas.includes(m) ? "res.ocultar" : "res.mostrar", { m: t(`res.${m}`) }), run: () => saveSettings({ resaltar: poner(settings.resaltar, [espacio ?? "draft"], [m], !marcas.includes(m)) }) })),
        ...DENSIDADES.map((d) => ({ grupo: t("set.densidad"), nombre: t(`set.densidad.${d}`), run: () => saveSettings({ densidad: d }) })),
        { grupo: t("g.project"), nombre: t("proj.data"), run: () => openScene((libro ?? book).id) },
        { grupo: t("g.insert"), nombre: t("ins.structure"), run: addTemplate }, { grupo: t("g.insert"), nombre: t("ins.card"), run: nuevaFicha },
        ...tools.flatMap((x) => [
          ...(x.Panel ? [{ grupo: t("bar.tools"), nombre: toolName(x), run: () => setTab(x.id) }] : []),
          ...(x.actions ?? []).map((ac) => ({ grupo: toolName(x), nombre: tr("a." + ac.label, ac.label), run: () => void ejecutar(x, ac, hostVivo()) })),
        ]),
        ...[...perfilesPara(formatoDe(book, scope.id)).map((p) => ({ id: p.id, nombre: settings.lang === "en" ? p.en : p.es, salida: p.salida, preajuste: p.preajuste })), ...leerPerfiles(project.ext).map((p) => ({ id: p.id, nombre: p.nombre, salida: p.salida, preajuste: p.preajuste }))]
          .map((p) => ({ grupo: t("pub.perfil"), nombre: p.nombre, run: () => void exportar(p.salida, p.preajuste ? preajusteDe(project.ext?.maqueta?.[scope.id], p.preajuste) : project.ext?.maqueta?.[scope.id]) })),
        { grupo: t("pub.perfil"), nombre: t("pub.guardar"), run: async () => {
          const nombre = await ask(t("pub.nombre"));
          if (!nombre) return;
          const i = await choose(t("pub.salida"), ["PDF", "Word", "EPUB"]);
          if (i === null) return;
          const actual = project.ext?.maqueta?.[scope.id]?.preajuste as string | undefined;
          setProject((p) => ({ ...p, ext: { ...p.ext, perfiles: guardarPerfil(leerPerfiles(p.ext), nombre, (["pdf", "docx", "epub"] as const)[i], actual) } }));
          flash(t("pub.guardado", { n: nombre }));
        } },
        ...leerPerfiles(project.ext).map((p) => ({ grupo: t("pub.perfil"), nombre: t("pub.quitar", { n: p.nombre }), run: () => setProject((q) => ({ ...q, ext: { ...q.ext, perfiles: quitarPerfil(leerPerfiles(q.ext), p.id) } })) })),
        ...scenes(book).map((s) => ({ grupo: t("pal.cap"), nombre: s.path ? `${s.path} › ${s.scene.title}` : s.scene.title, run: () => openScene(s.scene.id) })),
        ...cards.map((c) => ({ grupo: t("tab.cards"), nombre: c.name, run: () => abrirFicha(c.id) })),
  ];
}
