# Modelo de amenazas de Shakes

Estado: revisado para 3.0.0. La primera versión describe Shakes 1.4.0 (commit `d6e79a3`).

## Activos

1. El manuscrito y las fichas del escritor.
2. Los archivos del equipo del escritor fuera del proyecto.
3. La integridad del instalador y del actualizador.

## Hallazgos y estado

| ID | Hallazgo en 1.4.0 | Estado en 3.0.0 | Evidencia |
|---|---|---|---|
| T1 | La CSP estaba desactivada. | Corregido. La CSP limita orígenes de código y de red. No permite `'unsafe-eval'` ni imágenes de internet. `src/arquitectura.test.ts` lo comprueba. La web lleva la misma política en su página. | `src-tauri/tauri.conf.json`, `vite.config.ts` |
| T2 | Los permisos de archivos no tenían límites. | Reducido. Una lista niega claves, credenciales y carpetas de aplicaciones. El diálogo concede cada ruta. | `src-tauri/capabilities/default.json` |
| T3 | `new Function` ejecuta el código de un plugin en el contexto de la app. | Corregido. La app no evalúa código. Las herramientas se compilan con ella. | `plugins/index.ts` |
| T4 | El código de los plugins venía de una rama, sin hash. | Corregido. La app no descarga código de plugins. | `src/herramientas.tsx` |
| T5 | La confirmación al instalar era la única barrera. | Corregido. No hay instalación de código. Un paquete de tema o estructura solo lleva datos. | `src/plugins.ts` |
| T6 | Un plugin tiene acceso a la página y a la red. | Reducido. El código es nuestro. Cada herramienta recibe solo lo que pide su manifiesto. La CSP limita los destinos de red. | `src/herramientas.tsx` |
| T7 | Los plugins de `plugins/herramientas/` son código ejecutable. | Sin cambio. Son parte de la app y pasan por las mismas pruebas. | `plugins/herramientas/manifiestos.test.ts` |
| T8 | La importación no tenía límite de tamaño ni de descompresión. | Corregido. Un archivo tiene como máximo 60 MB. Un `.zip` tiene como máximo 200 MB abierto y 5000 entradas. Las listas y las tablas tienen como máximo 20 niveles. Una entrada con `..` o con una ruta absoluta para la importación. | `src/limites.ts` |
| T9 | `parsePlugin` valida los manifiestos con listas permitidas. | Sin cambio. | `src/plugins.ts` |
| T10 | No había comandos Rust propios. | Hay dos. `escribir_atomico` escribe un archivo que el usuario eligió. `permitir_historial` da acceso al `.shks-historial` que acompaña a un proyecto ya elegido, y a ningún otro archivo. | `src-tauri/src/` |
| T11 | Un archivo de proyecto dañado podía cerrar la app. | Corregido. El lector repara el árbol y las fichas, o devuelve un error. | `src/core/format/migrar.ts` |
| T12 | Los datos de este equipo no están cifrados. | Aceptado. La guía lo dice. El usuario puede guardar una copia de todo y borrarlo todo en Ajustes › Privacidad. | `src/datosEquipo.ts` |
| T13 | Nadie revisaba las vulnerabilidades conocidas de los paquetes. | Corregido. El CI ejecuta `npm audit` y `cargo audit`. Una vulnerabilidad alta o crítica impide publicar. | `.github/workflows/build.yml` |

## Conexiones

Cada conexión tiene un interruptor en Ajustes › Privacidad. Ninguna envía texto del manuscrito.

| Destino | Cuándo | Qué recibe |
|---|---|---|
| `api.github.com` | Al abrir la app, o al pulsar «Buscar ahora» | La petición y la dirección IP |
| `github.com` | Al aceptar una actualización del escritorio | La petición del instalador |
| `cdn.jsdelivr.net` | La primera vez que se escribe en un idioma sin diccionario en el equipo. Shakes pide una versión exacta y comprueba su SHA-256 (`src/huellas.ts`). | El idioma |
| `api.crossref.org` | Al pulsar «Buscar DOI» | El DOI |

## Decisión: no hay código de terceros

Shakes solo ejecuta el código que se compila con la app. Por eso no hay un entorno aislado para plugins.
Los permisos de un manifiesto evitan errores propios. No son una barrera contra código hostil.
Un entorno aislado será obligatorio antes de aceptar código de otros autores. No aceptes ese código sin él.
Los temas y las estructuras de otros autores son datos. No contienen código.

## Riesgos que quedan

- «Buscar DOI» envía el DOI a `https://api.crossref.org`, solo cuando el usuario lo pide. Crossref puede ver el DOI y la dirección IP.
- Un error en una herramienta propia puede cambiar sus datos, y el texto si tiene ese permiso. Un fallo no para el editor. La revisión del código y las versiones guardadas reducen el daño.
- La copia completa no tiene los límites de T8. Shakes la hizo, y siempre se debe poder abrir. Su límite es su tamaño más 500 MB.
- Al borrar todos los datos, el escritorio conserva la lista de carpetas permitidas hasta que se desinstala la app.
- La app puede borrar archivos dentro de las carpetas elegidas (`fs:allow-remove`). Solo lo usa el límite de copias. Comprueba el nombre exacto y el proyecto antes de borrar.
- Nadie ha probado el alcance real de `persisted-scope` en una instalación limpia.
