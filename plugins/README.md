# plugins/

Todo plugin de Shakes vive aquí. El usuario los enciende y los apaga en la página **Herramientas**.

- `temas/*.json`, `estructuras/*.json`: solo datos.
- `herramientas/<id>/`: `manifiesto.ts` (qué es) e `index.tsx` (qué hace). El contrato está en `src/pluginApi.ts`. La guía, con un ejemplo, está en [`docs/plugins-oficiales.md`](../docs/plugins-oficiales.md).

La app incluye todo lo de esta carpeta. No descarga código. El usuario puede añadir temas y estructuras desde un archivo.

## Temas
| Archivo | Plugin |
|---|---|
| `tema-sepia.json` | Sepia |
| `tema-alto-contraste.json` | Alto contraste |
| `tema-maquina-escribir.json` | Máquina de escribir (monoespaciado) |
| `tema-noche-azul.json` | Noche azul y Solarized |
| `tema-generos.json` | Terror, Fantasía, Ciencia ficción, Romance |
| `bosque_y_terror.json` | Tema + estructura + plantillas de ejemplo |
| `tema-naturaleza.json` | Océano, Musgo, Lavanda, Sakura |
| `tema-atmosferas.json` | Pergamino, Grafito, Neón, Café |

## Estructuras
`estructura-vogler` (12 etapas) · `estructura-save-the-cat` (15 beats) · `estructura-siete-puntos-wells` · `estructura-snowflake` · `estructura-novela-negra` · `estructura-guion-corto` · `estructura-story-circle` · `estructura-freytag` · `estructura-cinco-actos` · `estructura-kishotenketsu` · `estructura-fichte` · `estructura-viaje-heroina` · `estructura-romance` · `estructura-misterio-acogedor` · `estructura-tragedia` · `plantillas-escena` (7 plantillas de escena)

## Herramientas
| Id | Qué hace | Dónde sale |
|---|---|---|
| `fichas-auto` | Detecta nombres nuevos, sugiere fichas, resalta y abre ficha lateral | Editor |
| `dialogo-auto` | `"` → « », `--` → — | Editor |
| `repeticiones` | Subraya repeticiones y muletillas; clic = sinónimos del tesauro (LGPL, ~21.000 palabras) concordados y ordenados según la frase | Editor |
| `linter-estilo` | Adverbios, pasiva, gramática, frases largas…; clic = alternativas | Editor |
| ~~`ortografia-es` / `ortografia-en`~~ (ahora en el núcleo, en el idioma de cada libro) | Subraya en rojo palabras mal escritas (diccionario Hunspell); clic = sugerencias o añadir al diccionario; conoce nombres y apodos de fichas. Activa solo el del idioma del texto | Editor |
| `notas-margen` | Notas sobre texto seleccionado | Editor |
| `notas-laterales` | Panel derecho con un .md/.txt de notas previas | Editor |
| `maquina-escribir` | Línea de escritura centrada | Editor |
| `arcos-personaje` | Arco de cada personaje: momentos, curva y presencia | Menú Herramientas |
| `mapa-lugares` | Imagen de mapa con lugares | Menú Herramientas |
| `arbol-genealogico` | Generaciones desde relaciones | Menú Herramientas |
| `calendario` | Escenas con fecha completa, por mes | Menú Herramientas |
| `idiomas` | Idiomas inventados: sonidos, diccionario, gramática y traductor | Menú Herramientas |
| `magia` | Sistemas de magia sencillos y complejos | Menú Herramientas |
| `generador-nombres` | Nombres por cultura → ficha | Menú Herramientas |
| `mesa-edicion` | Informe editorial, correcciones (gramática, punto de vista), voces de personajes y revisión paso a paso | Menú Herramientas |
| `kit-publicacion` | Sinopsis, contraportada, carta a editoriales y lista de publicación | Menú Herramientas |
| `obsidian-sync` | Fichas → notas `.md`, con etiquetas y campos propios | Archivo › Exportar a |
| `resumen-escenas` | Rellena sinopsis vacías | Menú Herramientas |
| `envios` | Registro de envíos a agentes, editoriales, revistas y concursos; avisa de plazos vencidos; `.csv` | Publicar |
| `serial` | Capítulos listos para Wattpad, AO3, Royal Road, foros o Markdown; calendario de entregas y reserva | Publicar |
| `proceso` | Registro de lo tecleado, pegado y borrado por día; informe con huella SHA-256 | Publicar |
| `solo-avanzar` | Botón que impide borrar mientras se escribe | Editor |
| `biblia-mundo` | Wiki del mundo: 11 áreas, 62 preguntas guía y entradas propias; Markdown | Menú Herramientas |
| `cronologia-mundo` | Hechos por año y eras, calendario propio, fichas vinculadas | Menú Herramientas |
| `entrevista-personaje` | 27 preguntas por personaje; pasan a las notas de su ficha | Menú Herramientas |
| `emociones` | Señales del cuerpo, gestos y sentidos para mostrar en vez de contar | Menú Herramientas |

Pruebas: `node scripts/test.mjs "^plugins/"`. `manifiestos.test.ts` comprueba que cada manifiesto declara los permisos que usa su código.

Tres herramientas pasaron a la app en 3.0: `tramas` (Historia), `inconsistencias` (Continuidad) y `sesion-pomodoro` (sesión de escritura).

Textos visibles: usa `L("español", "English")` de `src/comun/idioma.ts` al pintar (no en constantes de módulo).
