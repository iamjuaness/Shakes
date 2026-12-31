# Estado actual de Shakes 3.0.0

- **Rama:** `feat/editor-3.0`. La versión se publica al fusionar esa rama en `develop`.
- **Fecha:** 2026-12-24.
- **Tecnología:** TypeScript, React 19, TipTap 3, Vite 8 y Tauri 2. Licencia GPL-3.0.

El mapa de módulos está en `docs/architecture/domain-map.md`. Las medidas están en `docs/architecture/performance-baseline.md`.
La línea base de la 1.4.0 está en el historial de git de este archivo.

## Las dos versiones

Shakes es una sola app web. Se entrega de dos formas:

| Forma | Arranque | Archivos | Sin conexión |
|---|---|---|---|
| Escritorio (Windows y macOS) | `src-tauri/src/lib.rs` | `src/tauriFs.ts` y dos comandos propios en `src-tauri/src/atomico.rs` | Siempre |
| Web | `src/main.tsx` | File System Access API en Chrome y Edge. En otros navegadores, descarga. | `src/web/sw.js` guarda todos los archivos de una versión |

`src/web/version.ts` avisa de una versión web nueva. La app no se recarga sola.

## Dónde viven los datos

**Advertencia:** Ningún dato está cifrado. Quien use la misma cuenta del equipo puede leerlos.

| Dato | Lugar | Módulo |
|---|---|---|
| Proyecto abierto y proyectos sin archivo | IndexedDB, base `shakes`, clave `proj:<id>` | `src/locales.ts` |
| Versiones de un proyecto | IndexedDB, clave `rev:<id>` | `src/core/format/archivo.ts` |
| Lo último escrito, si la ventana se cierra antes de guardar | `localStorage`, clave `shakes.diario:<id>` | `src/locales.ts` |
| Archivo del proyecto | `<nombre>.shks`, donde lo pone el usuario | `src/guardado.ts` |
| Historial, solo en el escritorio | `<nombre>.shks-historial`, junto al proyecto | `src/fileio.ts` |
| Copia diaria | La carpeta que elige el usuario | `src/guardado.ts` |
| Copias apartadas: un proyecto, un archivo o un historial que otro sustituye | IndexedDB, clave `rescate:<fecha>` | `src/locales.ts` |
| Copia antes de una migración | IndexedDB, clave `bak:<id>`. En el escritorio, también un `.bak`. | `src/fileio.ts` |
| PDF de las fuentes | IndexedDB, clave `pdf:<proyecto>:<id>` | `src/investigacion/adjuntos.ts` |
| Diccionarios que se descargan | IndexedDB, clave `dic:<idioma>@<versión>` | `src/spell.ts`, `src/huellas.ts` |
| Ajustes | IndexedDB, clave `settings` | `src/settings.ts` |
| Registro de fallos | `localStorage`, clave `shakes.diagnostico` | `src/diagnostico.ts` |

`src/datosEquipo.ts` guarda una copia de todo y borra todo. No toca los archivos `.shks` ni la carpeta de copias.

## Guardado

1. El editor pasa el texto a `src/textoVivo.ts` mientras se escribe.
2. `src/useGuardado.ts` guarda en este equipo 600 ms después de la última letra, y como máximo cada 3 s.
3. `src/guardado.ts` escribe el archivo en serie. Antes comprueba si otro programa lo cambió.
4. En el escritorio, `src-tauri/src/atomico.rs` escribe un temporal y lo pone en el lugar del archivo.
5. Un archivo de solo lectura no se reemplaza.

## Editor

- `src/SceneEditor.tsx` monta TipTap. `src/editorExtra.ts` declara siempre todos los elementos del texto. Así, un archivo no pierde contenido.
- `src/marcas.ts` tiene las marcas del formato 3: escenas, comentarios, cambios registrados, citas e índice.
- El formato del archivo está en `docs/formato-shks.md`.

## Trabajo fuera de la ventana

Estos Workers evitan que la ventana se pare:

| Worker | Trabajo |
|---|---|
| `src/analisisWorker.ts` | Revisión, continuidad, estadísticas y exportación a PDF, Word y EPUB |
| `src/buscarWorker.ts` | Expresiones regulares del usuario, con un límite de 2 s |
| `src/spellWorker.ts` | Corrector ortográfico (`src/hunspell.ts`) |

## Herramientas

- Cada herramienta es una carpeta de `plugins/herramientas/` con su manifiesto. Se compila con la app.
- `plugins/index.ts` es el catálogo. `src/herramientas.tsx` las carga y da a cada una solo lo que pide su manifiesto.
- Las estructuras y los temas son datos: `plugins/estructuras/` y `plugins/temas/`.
- Los datos de una herramienta viven en `project.ext.<id>`.

## Seguridad

Ver `docs/security/threat-model.md`.

## Pruebas

| Orden | Qué comprueba |
|---|---|
| `node scripts/test.mjs` | Todas las pruebas de Node y la interfaz en jsdom (`scripts/ui.test.mjs`) |
| `node scripts/e2e.mjs` | Los recorridos en Edge, con la compilación real |
| `node scripts/ida-vuelta.mjs` | Exportar e importar cada elemento |
| `node scripts/corpus.mjs` | Un corpus local de proyectos, fuera de git |
| `node scripts/bench-tecleo.mjs` | Las metas de velocidad en la ventana |
| `node scripts/bench-proyecto.mjs` | Guardar, leer, buscar y exportar, sin ventana |

`.github/workflows/build.yml` ejecuta las dos primeras y valida los EPUB de ejemplo con EPUBCheck. También ejecuta `npm audit` y `cargo audit`.
Una persona debe hacer las pruebas de `docs/prueba-escritorio.md` y de `docs/prueba-accesibilidad.md`.
