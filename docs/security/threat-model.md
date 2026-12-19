# Modelo de amenazas de Shakes 1.4.0 (S0-07)

Commit `d6e79a3`. Estado: borrador de S0.

## Activos

1. El manuscrito y las fichas del escritor.
2. Los archivos del equipo del escritor fuera del proyecto.
3. La integridad del instalador y del actualizador.

## Hallazgos verificados

| ID | Hallazgo | Evidencia | Gravedad |
|---|---|---|---|
| T1 | La CSP está desactivada. | `src-tauri/tauri.conf.json`: `"csp": null`. | Alta |
| T2 | La capability `default` concede `fs:default` y 8 permisos `fs:allow-*` sin `scope` propio. `persisted-scope` recuerda rutas elegidas. | `src-tauri/capabilities/default.json`, `src-tauri/src/lib.rs` | Media |
| T3 | `evalCjs` ejecuta el código de un plugin con `new Function` en el contexto de la app. El `require` cerrado no aísla nada. | `src/cjs.ts:9` | Alta |
| T4 | El código de los plugins se descarga de `raw.githubusercontent.com` desde una rama, sin versión ni hash fijos. | `src/remote.ts:23-33` | Alta |
| T5 | La confirmación de confianza al instalar es la única barrera contra un plugin malicioso. | `src/PluginsPanel.tsx:29` (`confirmAsk`) | Alta |
| T6 | Un plugin ejecutado tiene acceso a `window`, DOM, IndexedDB y `fetch`. Puede leer el manuscrito y enviarlo fuera. | Consecuencia de T1, T3 | Alta |
| T7 | Los 35 plugins de `plugins/herramientas/` son código ejecutable. | `plugin.json` con `"main"` | Info |
| T8 | La importación de paquetes llama a `unzipSync` sin límite de tamaño ni de descompresión. | `src/importing.ts:34` | Media |
| T9 | `parsePlugin` valida manifiestos declarativos con listas permitidas para CSS y HTML. | `src/plugins.ts:30-63` | Positivo |
| T10 | No hay comandos Rust propios. La superficie nativa son los plugins `dialog`, `fs`, `opener`, `updater` y `persisted-scope`. | `src-tauri/src/lib.rs` | Info |

## Orden de corrección propuesto

1. T4: fijar versión y SHA-256 por plugin (decisión D2).
2. T1: definir una CSP y probarla en Windows, macOS y web.
3. T2: acotar `fs` a los directorios que el usuario elige.
4. T3, T5, T6: sustituir `new Function` por un runtime aislado (ADR-008, ADR-009).
5. T8: añadir límites a las importaciones.

## Pendiente de S0-07

- Revisar `importar.ts` (HTML, Markdown) por límites de tamaño.
- Listar las llamadas de red de cada plugin.
- Revisar `scope` real de `persisted-scope` en una instalación.
