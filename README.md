<p align="center">
  <img src="assets/icon.png" alt="Icono de Shakes" width="120">
</p>

<h1 align="center">Shakes</h1>

<p align="center">
  <a href="https://github.com/iamjuaness/Shakes/actions/workflows/build.yml"><img alt="Build" src="https://github.com/iamjuaness/Shakes/actions/workflows/build.yml/badge.svg"></a>
  <a href="https://github.com/iamjuaness/Shakes/releases/latest"><img alt="Última versión" src="https://img.shields.io/github/v/release/iamjuaness/Shakes?display_name=tag&color=6240d8"></a>
  <a href="https://github.com/iamjuaness/Shakes/releases"><img alt="Descargas" src="https://img.shields.io/github/downloads/iamjuaness/Shakes/total?color=6240d8"></a>
  <a href="LICENSE"><img alt="Licencia" src="https://img.shields.io/badge/licencia-GPL--3.0-6240d8"></a>
  <img alt="Plataforma" src="https://img.shields.io/badge/plataforma-Windows%20%7C%20macOS-6240d8">
  <img alt="Tauri 2" src="https://img.shields.io/badge/Tauri-2-24C8DB?logo=tauri&logoColor=white">
  <img alt="React 19" src="https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-6-3178C6?logo=typescript&logoColor=white">
</p>

<p align="center"><b>Herramienta de escritura de historias para escritorio.</b><br>
Organiza el manuscrito como un árbol, mantén un mundo coherente con fichas y mapas, revisa tu estilo y exporta a Word, EPUB o PDF.<br>
Tus datos son tuyos: archivos JSON abiertos, sin cuenta ni nube.</p>

## Capturas

<p align="center">
  <img src="docs/screenshots/manuscrito.png" alt="Manuscrito: árbol de capítulos y escenas, y la hoja con las fichas que aparecen en el capítulo" width="900">
</p>

<table>
  <tr>
    <td><img src="docs/screenshots/inicio.png" alt="Pantalla de inicio con tipos de obra y proyectos recientes"><br><sub><b>Inicio</b> · elige qué escribir y empieza al momento</sub></td>
    <td><img src="docs/screenshots/buscar.png" alt="Panel Buscar con coincidencias resaltadas en el texto"><br><sub><b>Buscar</b> · panel lateral y coincidencias resaltadas</sub></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/escaleta.png" alt="Escaleta con las escenas de cada capítulo en tarjetas"><br><sub><b>Escaleta</b> · cada escena, en tarjetas o en tabla</sub></td>
    <td><img src="docs/screenshots/mapa.png" alt="Mapa de conexiones entre personajes"><br><sub><b>Conexiones</b> · fichas y vínculos</sub></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/cronologia.png" alt="Cronología con las escenas ordenadas por su fecha"><br><sub><b>Cronología</b> · escenas y hechos por fecha</sub></td>
    <td><img src="docs/screenshots/maquetar.png" alt="Maquetar: opciones de diseño y vista previa de las páginas del libro"><br><sub><b>Maquetar</b> · el libro, página a página</sub></td>
  </tr>
  <tr>
    <td><img src="docs/screenshots/edicion.png" alt="Revisión editorial: revisión paso a paso"><br><sub><b>Revisión editorial</b> · paso a paso</sub></td>
    <td><img src="docs/screenshots/manuscrito-oscuro.png" alt="Tema oscuro"><br><sub><b>Tema oscuro</b> · sigue al del sistema</sub></td>
  </tr>
</table>

## Demo: pruébalo en dos minutos

Abre la [versión web](https://iamjuaness.github.io/Shakes/app/). No necesitas instalar nada ni crear una cuenta.

1. Pulsa **Libro** en el inicio. Shakes crea un libro con un capítulo.
2. Escribe unas líneas en el capítulo. Shakes guarda solo.
3. Abre **Herramientas › Encender o apagar herramientas**. Enciende **Generador de personajes infinitos** y ábrelo desde el menú.
4. Pulsa **Familia**, luego **Guardar todos**. Cada persona tiene su ficha y sus relaciones.
5. Abre la pestaña **Fichas**. Una relación aparece en las dos fichas: «padre de» en una, «hijo de» o «hija de» en la otra.
6. Enciende **Generador de lugares infinitos**. Pulsa **Crear lugar**, luego **Explorar dentro**. Repite sin fin.
7. Enciende **Chat Stories**. Escribe `Ana: hola` y mira el teléfono.

<table>
  <tr>
    <td><img src="docs/screenshots/lugares.jpg" alt="Generador de lugares infinitos: un lugar con otro dentro"><br><sub><b>Lugares infinitos</b> · cada lugar contiene otros</sub></td>
    <td><img src="docs/screenshots/personajes.jpg" alt="Generador de personajes: una familia con relaciones en los dos sentidos"><br><sub><b>Personajes infinitos</b> · familias con relaciones recíprocas</sub></td>
  </tr>
  <tr>
    <td colspan="2" align="center"><img src="docs/screenshots/chat-stories.jpg" alt="Chat Stories: guion a la izquierda, teléfono con burbujas a la derecha" width="560"><br><sub><b>Chat Stories</b> · escribe «Ana: hola» y mira el chat al instante</sub></td>
  </tr>
</table>

Hay un proyecto de ejemplo listo para abrir: [`ejemplos/La_ultima_farola.shks`](ejemplos/La_ultima_farola.shks). Usa **Abrir** en el inicio.

## Características

**Para cualquier tipo de escrito**
- Novela, cuento, poemario, ensayo / no ficción, artículos / blog, diario, novela epistolar, guion de cine, teatro, cómic / novela gráfica y radio / pódcast. Cada tipo llama a sus piezas por su nombre (capítulo, poema, entrada, carta, página…).
- Libros por partes y capítulos, con cambios de escena (⁂) dentro del capítulo; sagas y universos con fichas compartidas.
- Poesía con las sílabas y la rima de cada verso en el margen. Un clic rompe o une una sinalefa.
- Ensayo y artículo con su argumento: tesis, afirmaciones, evidencias con su fuente y objeciones.
- Diario con fechas y días sin entrada; cartas con remitente, destinatario y respuesta; cuento con el límite de palabras de la convocatoria.
- Guion con formato de industria: Tab / Intro entre elementos, autocompletado de personajes, desglose propio para cine, teatro, cómic y audio, PDF propio (Courier 12, Carta o A4) y Fountain.

**Escritura cómoda**
- Interfaz sencilla al empezar: manuscrito, fichas, escaleta y estadísticas. Las demás herramientas aparecen con un clic cuando las necesitas.
- Corrector ortográfico en el idioma de cada libro (unos 90 idiomas); menú «Resaltar» para elegir qué marcas ves.
- Modo concentración, foco en el párrafo, tamaño, ancho e interlineado del texto, y letras legibles (Atkinson Hyperlegible, OpenDyslexic).
- Metas por capítulo, libro y día; racha de días escribiendo, calendario de palabras y fecha límite con la cuota diaria. Retomas donde lo dejaste.

**Creatividad**
- Taller creativo: personajes completos de acuerdo a la historia (nombre, edad, oficio, virtudes, defecto, herida, mentira, arco, deseo, miedo, secreto y relación con el protagonista), lugares, objetos, conflictos, giros, «¿y si…?», títulos, «Estoy atascado» y sprints.
- **Lugares infinitos**: cada lugar contiene otros (reino, ciudad, barrio, taberna, sótano…) y cada uno se explora de nuevo, con gente, ganchos, rumores y secretos.
- **Personajes infinitos**: al azar o con lo que tú fijes (papel, edad, oficio…), campos bloqueables y grupos (familia, pareja, banda) con relaciones en los dos sentidos.
- **Chat Stories**: escribe «Ana: hola» y ve un teléfono con las burbujas; exporta una página que reproduce el chat.
- Nombres de 62 culturas y 8 épocas, con las costumbres de cada una, e inventados para fantasía y ciencia ficción.

**Mundo y personajes**
- Biblia del mundo: 62 preguntas guía en 11 áreas (geografía, historia, religión, poder, economía, costumbres, tecnología, especies, magia, conflictos) y entradas propias; se guarda como Markdown.
- Entrevista de personaje (27 preguntas) que pasa a las notas de la ficha, y Emociones y sentidos para mostrar en vez de contar.
- Relaciones recíprocas: si A es amiga de B, B es amiga de A; si A es padre de B, B es hijo o hija de A.
- Creador de idiomas paso a paso (sonido, orden, letras, palabras esenciales), sistemas de magia, mapa de lugares y árbol genealógico.

**Planificación y revisión**
- Escaleta con todas las escenas, en tarjetas o en una tabla que se edita, y comparación del plan con el texto.
- Estructura: premisa, tema, final y beats que pasan a escenas.
- Fuentes, notas de investigación y citas en APA 7, MLA 9, Chicago 18, IEEE e ISO 690, con bibliografía automática. Importa y exporta BibTeX, RIS y CSL-JSON.
- Cronología de escenas, acontecimientos y hechos del mundo, con eras, calendario propio y horas de viaje entre lugares.
- Estructuras clásicas, fichas del mundo con detección de apariciones y mapa de conexiones entre personajes.
- Estadísticas, repeticiones y muletillas, búsqueda en panel lateral con resaltado y reemplazo, versiones con comparación y restauración.

**Edición**
- Revisión editorial: informe, correcciones con su motivo, punto de vista, voces, plan paso a paso, reglas y hoja de estilo. Todo en tu equipo, sin IA ni servicios externos.
- Gramática y estilo en español, inglés, portugués, francés y alemán.
- Control de cambios: registro de lo que escribes, comparación con una versión o con el archivo de un lector, historial de decisiones y comentarios sobre el texto.
- Lectores beta: una copia en `.html` para comentar desde el navegador; Shakes junta las respuestas y te dice dónde dejan de leer.

**Salida**
- Maquetación completa de libros y cubierta, con vista previa: páginas maestras, notas, tablas, imágenes con pie, índice analítico, glosario y fuentes propias.
- PDF para pantalla o para imprenta, con sangrado, marcas de corte y el perfil de color de la imprenta (PDF/X-4).
- Control previo: cada aviso lleva a su sitio en el texto.
- Word (`.docx`), EPUB, PDF, Markdown, LaTeX, HTML y Fountain; importación desde Word, Markdown, HTML y Fountain.
- Los cambios registrados y los comentarios van y vuelven en Word, con su autor y su fecha.

**Extensible**
- [Herramientas, estructuras y temas](#plugins): 24 herramientas que enciendes y apagas, 15 estructuras narrativas y 18 temas. La web explica [cada uno](https://iamjuaness.github.io/Shakes/plugins.html) (`docs/plugins.html`).

## Web y tutoriales

La web de descarga y los tutoriales están en [`docs/`](docs/) (HTML estático, sin compilar). El flujo `.github/workflows/pages.yml` los publica en **GitHub Pages** junto con la app del navegador, compilada en `/app/`, en cada push a `develop`. Para activarlo una sola vez: en *Settings → Pages*, *Source*: **GitHub Actions**. Quedará en `https://iamjuaness.github.io/Shakes/`. El botón de descarga lee la última release de GitHub, así que no hay que tocar la web en cada versión.

Para verla en local: `python -m http.server 4321 -d docs` y abre <http://localhost:4321>.

## Instalación

Descarga desde la [**web de Shakes**](https://iamjuaness.github.io/Shakes/) o desde [**Releases**](https://github.com/iamjuaness/Shakes/releases/latest).

**Sin instalar nada:** [**usa Shakes en el navegador**](https://iamjuaness.github.io/Shakes/app/). Es la misma app. Los textos se guardan en el navegador y se pueden guardar como `.shks`. En Chrome y Edge guarda directamente en una carpeta del equipo. Se puede instalar como app (también en el móvil) y funciona sin conexión.

**Windows 10 y 11:** ejecuta `Shakes_<versión>_x64-setup.exe` y sigue el asistente.

> El instalador aún no está firmado: Windows SmartScreen puede mostrar «editor desconocido». Pulsa *Más información → Ejecutar de todas formas*.

**Mac (macOS 10.15 o posterior, Intel y Apple Silicon):** abre `Shakes_<versión>_universal.dmg` y arrastra Shakes a *Aplicaciones*.

> La app aún no está firmada por Apple. La primera vez, ábrela y cierra el aviso. Después entra en *Ajustes del Sistema → Privacidad y seguridad* y pulsa *Abrir igualmente*. En macOS 14 o anterior también vale *clic derecho → Abrir*. Si macOS dice que «está dañada», ejecuta `xattr -cr /Applications/Shakes.app`.

**Sin virus:** antes de publicarse, cada instalador pasa por [VirusTotal](https://www.virustotal.com) (unos 70 antivirus). Los enlaces a los informes están al final de las notas de cada release. Cómo funciona: [`docs/virustotal.md`](docs/virustotal.md).


## Datos y privacidad

- El proyecto se guarda automáticamente en el almacenamiento local de la app (IndexedDB).
- Con **Guardar como…** o **Abrir** se vincula a un archivo `.shks` (JSON) que también se autoguarda. Se abren además `.shakes` y `.json` antiguos.
- Copias automáticas antes de eliminar, reemplazar o restaurar.
- Tus datos y tus copias **no están cifrados**. Quien use tu cuenta del equipo puede leerlos.
- Todo funciona sin conexión. Tu texto no se envía a ningún servidor.
- Shakes solo usa la red para buscar actualizaciones, descargar el diccionario de otro idioma y consultar un DOI. «Buscar DOI» envía solo el DOI a Crossref, cuando lo pides. Cada conexión se apaga en **Ajustes › Privacidad**.
- **Borrar todos los datos de este equipo**, en Ajustes › Privacidad, ofrece antes una copia de todo.

Hay un proyecto de ejemplo en [`ejemplos/La_ultima_farola.shks`](ejemplos/La_ultima_farola.shks).

## Política de firma de código (Code signing policy)

Free code signing provided by [SignPath.io](https://about.signpath.io), certificate by [SignPath Foundation](https://signpath.org).

El instalador de Windows se compila desde este repositorio en GitHub Actions (`.github/workflows/build.yml`) y se firma antes de publicar cada release. Cómo está montado: [`docs/firma.md`](docs/firma.md).

- **Autores y revisores** (*Committers and reviewers*): [iamjuaness](https://github.com/iamjuaness). Los cambios de otras personas (pull requests) se revisan antes de aceptarlos.
- **Aprobadores** (*Approvers*): [iamjuaness](https://github.com/iamjuaness). Cada petición de firma se aprueba a mano.

**Privacidad:** este programa no transfiere información a otros sistemas en red, salvo cuando lo pide quien lo usa o lo instala (*This program will not transfer any information to other networked systems unless specifically requested by the user or the person installing or operating it*). Las únicas conexiones son estas, y ninguna envía tus textos:
- buscar actualizaciones en GitHub (se desactiva en Ajustes);
- consultar un DOI en Crossref, solo cuando lo pides (se desactiva en Ajustes);
- descargar el diccionario ortográfico de un idioma que no viene incluido, desde jsDelivr (se desactiva en Ajustes). Español, inglés, portugués, francés y alemán vienen incluidos.

## Plugins

Hay dos clases de plugin:

- Una **herramienta** es código de este repositorio, en [`plugins/herramientas`](plugins/herramientas). Va dentro de la app y el usuario la enciende o la apaga. La guía está en [`docs/plugins-oficiales.md`](docs/plugins-oficiales.md).
- Un **paquete** de temas o estructuras es un archivo JSON. **No ejecuta código**: solo aporta datos validados. La app trae los de la carpeta [`plugins/`](plugins/README.md). También puedes añadir uno con **Herramientas › Temas › Desde archivo…**.

Un paquete tiene esta forma:

```json
{
  "shakes": 1,
  "id": "mi-plugin",
  "name": "Mi plugin",
  "version": "1.0.0",
  "description": "Qué aporta.",
  "themes": [
    { "name": "Bosque",
      "light": { "--bg": "#f4f7f2", "--accent": "#2f6b3f" },
      "dark":  { "--bg": "#10150f", "--accent": "#7fc28a" } }
  ],
  "structures": [
    { "name": "Relato corto",
      "parts": [{ "title": "Relato", "chapters": ["Inicio", "Nudo", "Final"] }] }
  ],
  "sceneTemplates": [
    { "name": "Escena de tensión", "genre": "Terror",
      "html": "<h2>Tensión</h2><p><em>Lugar y hora:</em> </p>" }
  ]
}
```

| Campo | Efecto |
|---|---|
| `themes` | Cambia variables CSS: `--bg --surface --panel --text --muted --accent --accent-soft --on-accent --line --shadow --radius`. Valores sin `url(` ni `;`. |
| `structures` | Aparecen en **Proyecto › Añadir estructura…**, junto a las integradas. |
| `sceneTemplates` | **Proyecto › Insertar plantilla de escena…** inserta el HTML al final del capítulo. Solo se conservan etiquetas de texto (`p`, `h1-h6`, `em`, `strong`, `i`, `b`, `ul`, `ol`, `li`, `blockquote`, `br`), sin atributos. |

Ejemplo completo: [`plugins/temas/bosque_y_terror.json`](plugins/temas/bosque_y_terror.json).

## Desarrollo

**Stack:** Tauri 2 · React 19 · TypeScript · Vite · TipTap · fflate.

**Requisitos:** Node 24 (los tests usan `node archivo.ts`), Rust 1.94 o posterior (`rustup update stable`) y, en Windows, MSVC (workload «Desarrollo para el escritorio con C++») con Windows SDK; en Mac, Xcode Command Line Tools (`xcode-select --install`). El `.dmg` se compila en una Mac (o en GitHub Actions): `npm run tauri build -- --target universal-apple-darwin --bundles app,dmg`.

```bash
npm install
npm run dev          # solo web, http://localhost:1420
npm run tauri dev    # app de escritorio
npm run tauri build  # instalador NSIS en src-tauri/target/release/bundle/nsis/
```

**Pruebas:**

```bash
node src/tree.test.ts
node src/export.test.ts
node scripts/test.mjs            # todas
npx tsc --noEmit
```

**Estructura:**

| Ruta | Contenido |
|---|---|
| `src/tree.ts` | Modelo del manuscrito y funciones puras inmutables |
| `src/plugins.ts`, `src/herramientas.tsx` | Estado de los plugins; carga, permisos y fallos de las herramientas |
| `src/resaltar.ts` | Marcas del menú «Resaltar» en cada espacio |
| `src/relato.ts`, `src/reglas.ts` | Tramas, acontecimientos y reglas de continuidad |
| `src/App.tsx`, `src/useApp.ts` | La ventana del proyecto y su estado, repartido en `src/use*.ts` |
| `src/SceneEditor.tsx`, `src/textoVivo.ts` | Editor de un capítulo y paso de su texto al proyecto |
| `src/comun/`, `src/guion/` | Utilidades que comparten la app y las herramientas |
| `src/Views.tsx` | Mapa, estilo, versiones |
| `src/estructura.ts`, `src/usePiezas.ts`, `src/TreeView.tsx` | Operaciones con capítulos y escenas, y árbol |
| `src/escaleta.ts`, `src/PanelEscaleta.tsx` | Escaleta en tarjetas y en tabla |
| `src/contraste.ts`, `src/PanelContraste.tsx` | Comparación del plan con el texto |
| `src/esqueleto.ts`, `src/PanelEsqueleto.tsx` | Página «Estructura»: premisa, beats e ideas |
| `src/metrica.ts`, `src/versoEnTexto.ts` | Medida y rima de un poema, y sus marcas en el editor |
| `src/formas/` | Argumento, diario, cartas y convocatoria |
| `src/investigacion/` | Fuentes, notas, estilos de cita, bibliografía, PDF y control de citas |
| `src/tramos.ts`, `src/marcas.ts` | Escenas de un capítulo y marcas del texto en el editor |
| `src/registro.ts`, `src/cambios.ts` | Registro de cambios en el texto y en el proyecto |
| `src/BarraRevision.tsx`, `src/CambiosRegistrados.tsx` | Barra de la revisión, y página de cambios y decisiones |
| `src/cronologia.ts`, `src/PanelCronologia.tsx` | Cronología, eras y calendario propio |
| `src/fichas.ts`, `src/PanelFichas.tsx` | Tipos de ficha, campos y formulario |
| `src/core/format/` | Formato del archivo, migración e historial (`docs/formato-shks.md`) |
| `src/export.ts`, `src/word.ts`, `src/markdown.ts` | Exportar a EPUB y HTML, a Word y a Markdown |
| `src/importar.ts`, `src/leer*.ts`, `src/guion/leerFountain.ts` | Importar Word, Markdown, HTML y Fountain |
| `src/maqueta/`, `src/Maqueta.tsx`, `src/MaquetaPartes.tsx` | Composición en páginas, cubierta y PDF |
| `src/publicacion.ts`, `src/validar.ts` | Control previo y comprobación de cada archivo |
| `src/indice.ts` | Propuestas para el índice analítico |
| `src/revision.ts`, `src/decisiones.ts` | Comparación de dos textos e historial de decisiones |
| `src/guardado.ts`, `src/progreso.ts` | Guardado seguro y guía |
| `scripts/test.mjs` | Todas las pruebas (`npm test`) |
| `scripts/ida-vuelta.mjs` | Exporta e importa cada elemento del editor, y declara lo que pierde cada formato |
| `scripts/web-screenshots.mjs` | Capturas del README y de la web, a partir del proyecto de ejemplo |
| `src/store.ts` | IndexedDB |
| `src-tauri/` | Shell nativo (Rust) |

## Flujo de trabajo

El trabajo sale de `develop` en ramas `feat/*` o `fix/*` y vuelve a `develop` con un pull request. Cada versión nueva en `develop` se publica sola. Los pasos están en [`docs/flujo-github.md`](docs/flujo-github.md).

## Publicar una versión

**Precaución:** Al fusionar en `develop` una versión nueva, el CI la publica. La app la ofrece entonces a todos los usuarios.

1. Sube la versión en `package.json`, `package-lock.json`, `src-tauri/Cargo.toml`, `src-tauri/Cargo.lock` y `src-tauri/tauri.conf.json`. Las cinco deben coincidir.
2. Escribe la sección de la versión en `CHANGELOG.md`.
3. Si la interfaz cambió, rehaz las capturas: `node scripts/web-screenshots.mjs`.
4. Fusiona el cambio en `develop` con un pull request.

No hace falta crear la etiqueta: si la versión de `package.json` aún no tiene etiqueta `v…`, el CI la crea y publica la release. Un push sin cambio de versión solo compila. Subir una etiqueta `v*` a mano sigue funcionando.

El CI compila el instalador de Windows (`.exe`) y el de Mac (`.dmg` universal), genera `latest.json` para el actualizador con ambos y los adjunta al release.

## Hoja de ruta

- Corrector local pequeño, integrado y sin conexión, solo para ortografía y sinónimos (sin IA generativa).
- Publicación integrada.

## Licencia

Shakes es software libre bajo la **GNU General Public License v3.0**. Puedes usarlo, estudiarlo, modificarlo y redistribuirlo. Si distribuyes una versión modificada, debes publicar su código fuente bajo la misma licencia.

Lo que escribes con Shakes sigue siendo tuyo. La licencia cubre el software, no tus textos.

Texto completo en [LICENSE](LICENSE).

El tesauro de sinónimos (`public/tesauro-es.txt`) es OpenThesaurus es, de Marcelo Garrone, en la versión de [LibreOffice](https://github.com/LibreOffice/dictionaries/tree/master/es). Está bajo la [LGPL 2.1](https://www.gnu.org/licenses/old-licenses/lgpl-2.1.html). Se regenera con `node scripts/tesauro.mjs th_es_v2.dat`.

Los diccionarios del corrector son de [wooorm/dictionaries](https://github.com/wooorm/dictionaries). Cada paquete `dictionary-*` lleva su licencia. El español usa GPL-3.0, LGPL-3.0 o MPL-1.1, y el inglés usa MIT y BSD. El portugués usa LGPL-3.0 o MPL-2.0, el francés MPL-2.0 y el alemán GPL-2.0 o GPL-3.0.

Los léxicos de la gramática (`public/lexico-*.bin`) salen de otras obras, cada una con su licencia. El español y el portugués están bajo la LGPL 2.1. El francés y el alemán están bajo CC BY-SA 4.0. El inglés está bajo MIT y BSD. [`public/lexicos.txt`](public/lexicos.txt) da los autores, las fuentes y los cambios. Se regeneran con `node scripts/lexico.mjs`.

© 2026 [iamjuaness](https://github.com/iamjuaness).
