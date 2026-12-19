# Estado actual de Shakes (línea base S0)

- **Commit base:** `d6e79a3` (rama `develop`).
- **Versión:** 1.4.0.
- **Fecha de medición:** 2026-12-19.
- **Equipo de medición:** Intel Core i7-8665U, 16 GB, Windows 11, Node v24.4.1.

## Resultado de la línea base

| Comprobación | Resultado | Tiempo |
|---|---|---|
| `npm ci` | 165 paquetes, 0 vulnerabilidades | 22 s |
| `npx tsc --noEmit` | Sin errores | 15 s |
| `npm test` | "Todas las pruebas pasan." | 23 s |
| `npm run build` | Correcto. El chunk `App` pesa 1 378 kB (gzip 503 kB). | 19 s |
| Build de Tauri (Windows, macOS) | No ejecutado en S0. | — |

El build avisa de dos importaciones dinámicas ineficaces: `fflate` y `src/export.ts` también se importan de forma estática.

`node_modules` no estaba instalado al empezar. Ejecute `npm ci` antes de cualquier prueba.

## Tamaño de los módulos

| Archivo | Líneas |
|---|---|
| `src/App.tsx` | 632 |
| `src/tree.ts` | 515 |
| `src/Views.tsx` | 370 |
| `src/export.ts` | 289 |
| `src/i18n.ts` | 242 |
| `src/Welcome.tsx` | 232 |
| `src/revision.ts` | 216 |

El total de `src/*.ts(x)` es de 6 462 líneas. `tree.ts` mezcla modelo, Markdown, plantillas y migración de fichas.

## Persistencia

- **Web:** IndexedDB, base `shakes`, almacén `kv`. Claves `project`, `handle` y `recent`. Ver `src/store.ts`.
- **Escritorio:** `src/tauriFs.ts` imita la File System Access API con `plugin-fs`. No hay comandos Rust propios.
- **Escritura:** `src/guardado.ts` serializa con una cola y compara `lastModified`. No usa archivo temporal.
- **Copias:** una por día en otra carpeta. Nunca se borran.
- **Versiones:** `Project.versions` guarda copias completas dentro del `.shks`.

## Editor

Extensiones que cambian el esquema ProseMirror:

- `StarterKit` de TipTap 3.
- `SpAttr` (atributo `sp` en párrafos, para guion). Ver `src/App.tsx:48`.
- `EXTRAS` de `src/editorExtra.ts`: `pie`, `imagen`, `table`, `tableRow`, `tableCell`, `tableHeader`.

`Verso`, `Resaltar`, `ParrafoActual`, `comentariosEnTexto`, el corrector y las extensiones de plugins no cambian el esquema.

## Plugins

- Hay 35 herramientas en `plugins/herramientas/`. Las 35 llevan `"main"` y son código ejecutable.
- Hay 15 estructuras, 1 archivo de plantillas de escena y 1 tema declarativos.
- `TOOLS` en `plugins/index.ts` no contiene herramientas compiladas con la app.
- Los plugins guardan datos en `Project.ext.<id>`.
- Claves de `ext` en uso: `comentarios`, `taller`, `publicacion`, `maqueta`, `borrador`, `proceso`, `entrevista`, `serial`, `personajes`, `metas`, `lugares`, `envios`, `edicion`, `cronologia`, `biblia`, `arcos`, `tramas`, `magia`, `idiomas`, `mapa-lugares`.

## Seguridad (resumen)

Ver `docs/security/threat-model.md`.

## Pruebas

- Las pruebas viven junto al código: `src/*.test.ts` y `plugins/**/*.test.ts`.
- `scripts/test.mjs` las ejecuta con Node. `scripts/ui.test.mjs` monta la app en jsdom.
- No existen `tests/`, Playwright ni pruebas de recuperación.
