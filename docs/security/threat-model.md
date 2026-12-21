# Modelo de amenazas de Shakes

Estado: revisado para 2.1.0. La primera versión describe Shakes 1.4.0 (commit `d6e79a3`).

## Activos

1. El manuscrito y las fichas del escritor.
2. Los archivos del equipo del escritor fuera del proyecto.
3. La integridad del instalador y del actualizador.

## Hallazgos y estado

| ID | Hallazgo en 1.4.0 | Estado en 2.1.0 | Evidencia |
|---|---|---|---|
| T1 | La CSP estaba desactivada. | Corregido. La CSP limita orígenes de código y de red. Permite `'unsafe-eval'` por T3. | `src-tauri/tauri.conf.json` |
| T2 | Los permisos de archivos no tenían límites. | Reducido. Una lista niega claves, credenciales y carpetas de aplicaciones. El diálogo concede cada ruta. | `src-tauri/capabilities/default.json` |
| T3 | `new Function` ejecuta el código de un plugin en el contexto de la app. | Riesgo aceptado. Solo ejecuta código con sello (T4). | `src/cjs.ts` |
| T4 | El código de los plugins venía de una rama, sin hash. | Corregido. El SHA-256 debe coincidir con el sello que trae la app. | `src/remote.ts`, `src/pluginsLock.ts` |
| T5 | La confirmación al instalar era la única barrera. | Corregido por T4. | `src/remote.ts` |
| T6 | Un plugin tiene acceso a la página y a la red. | Reducido. El código es nuestro y la CSP limita los destinos de red. | `src-tauri/tauri.conf.json` |
| T7 | Los plugins de `plugins/herramientas/` son código ejecutable. | Sin cambio. Cada cambio de código obliga a renovar el sello y a publicar la app. | `scripts/`, `npm run plugins` |
| T8 | La importación no tenía límite de tamaño ni de descompresión. | Corregido. El límite es 60 MB, antes y después de descomprimir. | `src/importar.ts` |
| T9 | `parsePlugin` valida los manifiestos con listas permitidas. | Sin cambio. | `src/plugins.ts` |
| T10 | No había comandos Rust propios. | Hay uno: `escribir_atomico`. Escribe un archivo que el usuario eligió. | `src-tauri/src/` |
| T11 | Un archivo de proyecto dañado podía cerrar la app. | Corregido. El lector repara el árbol y las fichas, o devuelve un error. | `src/core/format/migrar.ts` |

## Decisión: no hay código de terceros

Shakes no ejecuta código sin sello. Por eso no hay un entorno aislado para plugins.
Un entorno aislado será obligatorio antes de aceptar código de otros autores. No aceptes ese código sin él.
Los temas y las estructuras de otros autores son datos. No contienen código.

## Riesgos que quedan

- Un error en un plugin propio puede leer o cambiar el proyecto. La revisión del código y las versiones guardadas reducen el daño.
- Las imágenes remotas de un tema usan HTTPS. Su servidor puede ver la dirección IP del equipo.
- Nadie ha probado el alcance real de `persisted-scope` en una instalación limpia.
