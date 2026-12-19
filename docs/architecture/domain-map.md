# Mapa de módulos y dominio (S0-02)

Commit `d6e79a3`. Fuente: imports relativos de `src/` (sin pruebas).

## Dependencias entre módulos

Un módulo "hoja" no importa otros módulos de `src/`.

| Grupo | Módulos | Importan |
|---|---|---|
| Hojas | `cjs`, `i18n`, `imagen`, `mapLayout`, `spellWorker`, `tauriFs`, `toolIcons`, `maqueta/ajustes`, `maqueta/fuentes`, `maqueta/silabas` | Nada |
| Modelo | `tree` | `i18n`, `relations` |
| Sobre el modelo | `beta`, `newProject`, `pluginApi`, `plugins`, `progreso`, `relations`, `revision` | `tree` (y `revision` en `beta`) |
| Persistencia | `store` → `tauriFs`; `guardado` → `newProject`, `tree`; `fileio` → `newProject`, `settings`, `tree`; `settings` → `i18n`, `store` | — |
| Exportación | `export` → `ajustes`, `preliminares`, `tree`; `exporting` → `ajustes`, `fileio`, `tree`; `maqueta/*` → `export`, `tree`, `store` | — |
| Plugins | `extTools` → `cjs`, `dialog`, `export`, `i18n`, `pluginApi`, `plugins`, `relations`, `spell`, `tree`; `remote` → `plugins` | — |
| Interfaz | `App` importa 31 módulos. `Welcome`, `Maqueta`, `Views`, `PanelRevision` importan entre 7 y 10. | — |

## Hallazgos

1. **`tree.ts` es el centro.** Casi todos los módulos lo importan. Mezcla el modelo (`Node`, `Card`, `Project`), Markdown, plantillas, formatos y migración de fichas. Debe dividirse (ver tabla de destino).
2. **Ciclo solo de tipos:** `tree.ts` importa `relations.ts`. `relations.ts` usa `import type` de `tree.ts` (`src/relations.ts:4`). No hay ciclo en ejecución, pero los tipos `Card` y `Link` deben vivir en el dominio, fuera de `tree.ts`.
3. **El modelo depende de `i18n`.** `tree.ts` importa `getLang` y `t` para nombrar piezas. El dominio de 2.0 no debe depender de textos de interfaz (spec 7.1).
4. **`store.ts` solo guarda pares clave-valor.** No existe un repositorio de proyecto. `App.tsx` y `fileio.ts` llaman a IndexedDB y a los handles de archivo.
5. **`guardado.ts` y `fileio.ts` dependen de `newProject.ts`** solo por `safeName`. Esa función pertenece a una utilidad compartida.
6. **Los plugins importan módulos del núcleo por `require` cerrado** (`extTools.ts`): `tree`, `dialog`, `i18n`, `export`, `fflate`, `react`, `tiptap`. Esa lista es la API pública real de hoy.
7. **`App.tsx` orquesta todo.** Persistencia, plugins, editor, pestañas y copias automáticas viven en un solo componente.

## Destino por módulo (spec 7.3)

| Hoy | Mañana | Nota |
|---|---|---|
| `tree.ts` (modelo, `Kind`, `ACEPTA`, operaciones) | `core/domain/manuscript` | Quitar `i18n`. Las etiquetas pasan a `FORMATOS` en la capa de presentación. |
| `tree.ts` (`Card`, `fixCards`) | `core/domain/entity` | — |
| `tree.ts` (`toMarkdown`, `htmlToMd`) | `infrastructure/export` | — |
| `tree.ts` (plantillas) | `core/domain/manuscript` o `plugins/` | — |
| `relations.ts` | `core/domain/relation` | Mover los tipos `Card` y `Link` al dominio. |
| `revision.ts`, `beta.ts` | `core/domain/revision`, `features/edit` | — |
| `progreso.ts` | `features/statistics` | — |
| `store.ts`, `tauriFs.ts`, `fileio.ts`, `guardado.ts` | `infrastructure/persistence` | Detrás de `ProjectRepository` y `FileSystemPort`. |
| `export.ts`, `exporting.ts`, `maqueta/*` | `infrastructure/export`, `features/publish` | — |
| `importing.ts`, `importar.ts` | `infrastructure/import` | Añadir límites (T8). |
| `plugins.ts`, `extTools.ts`, `remote.ts`, `cjs.ts`, `pluginApi.ts` | `plugins/` | Separar validación, registro y runtime. |
| `spell.ts`, `spellWorker.ts`, `lenguas.ts` | `infrastructure/spellcheck` | — |
| `App.tsx` | `app/AppShell` y `features/write` | Reducir a composición. |
| `Views.tsx` | `features/world`, `features/write` | Una vista por archivo. |

## Contextos del dominio actual

- **Manuscrito:** `Node`, `Kind`, `Formato`, `Meta`, `Status`.
- **Mundo:** `Card`, `Link`, `CardType`, mapa de conexiones.
- **Historia:** `Version`, `snapshot`, comparación.
- **Progreso:** `goal`, `dailyGoal`, `log`.
- **Plugin:** `Project.ext.<id>`, extensiones de editor, paneles.
