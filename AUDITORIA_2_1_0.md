# Auditoría de Shakes 2.1.0

> **Base:** commit `507d99b` de `develop`
> **Fecha:** 21 de diciembre de 2026
> **Lista de control:** 14 áreas del autor
> **Uso:** cada punto remite a un requisito de `SHAKES_3_0_ESPECIFICACION_TECNICA.md`

## 1. Resultado

Se revisaron 242 puntos. 53 están bien, 98 están a medias, 41 fallan y 50 no existen.

| Área | Bien | Parcial | Falla | Falta |
|---|---|---|---|---|
| Núcleo, arquitectura y estabilidad | 2 | 6 | 5 | 1 |
| Editor de escritura | 4 | 6 | 7 | 3 |
| Guardado, persistencia y recuperación | 5 | 7 | 3 | 1 |
| Corrección lingüística | 7 | 10 | 4 | 2 |
| Control de cambios y revisión | 3 | 2 | 3 | 7 |
| Planificación y desarrollo narrativo | 5 | 9 | 4 | 1 |
| Investigación y documentación | 0 | 2 | 0 | 13 |
| Publicación y maquetación | 7 | 11 | 4 | 8 |
| Herramientas por formato | 0 | 8 | 0 | 3 |
| Interfaz y experiencia de usuario | 5 | 11 | 3 | 1 |
| Plugins oficiales | 4 | 4 | 2 | 5 |
| Rendimiento y consumo de recursos | 3 | 7 | 3 | 1 |
| Seguridad y privacidad | 6 | 7 | 0 | 0 |
| Importación, exportación y compatibilidad | 2 | 8 | 3 | 4 |
| **Total** | **53** | **98** | **41** | **50** |

**Lo que funciona.** Los 377 controles del corpus pasan sin fallos. No hay vulnerabilidades conocidas en las dependencias de npm. No hay telemetría. Abrir y buscar en 500 000 palabras tarda milisegundos.

**Lo que no puede esperar.** Estas fallas se reprodujeron. Las cuatro primeras afectan al manuscrito.

| N.º | Falla | Id |
|---|---|---|
| 1 | Crear o abrir otro proyecto borra el actual si no tiene archivo. No hay aviso. | F01, F02 |
| 2 | Recargar o cerrar pierde el texto de los últimos instantes. | F03 |
| 3 | Una sola ficha dañada en la copia automática deja la app en blanco en cada arranque. No hay salida. | F40 |
| 4 | Importar un Word con párrafos movidos duplica esos párrafos. Las revisiones se pierden sin aviso. | F44, F45 |
| 5 | Una nota al pie más alta que la página sale del papel en el PDF. | F41 |
| 6 | Una fila de tabla más alta que la página sale del papel en el PDF. | F42 |
| 7 | La cubierta para imprenta declara como tamaño final el papel con sangrado. | F51 |
| 8 | Los libros en francés, alemán, portugués e italiano salen con «Capítulo» e «Índice» en español. | F50 |
| 9 | La corrección gramatical detecta 9 de 24 errores en español. En portugués, francés y alemán no detectó nada. | F48 |
| 10 | Con 500 000 palabras, cada tecla tarda unos 120 ms en verse. | F53 |

**Áreas sin base.** Investigación y bibliografía no existe. El control de cambios compara versiones, pero no registra lo que se escribe. Ninguna herramienta trata la métrica de un poema.

## 2. Cómo leer las tablas

| Estado | Significado |
|---|---|
| Bien | Cumple. No necesita trabajo en esta versión. |
| Parcial | Existe, pero le falta una parte. |
| Falla | Existe y da un resultado incorrecto. |
| Falta | No existe. |

La letra de la evidencia dice cómo se comprobó. **R**: reproducido o ejecutado. **M**: medido. **L**: leído en el código, sin ejecutar.

## 3. Núcleo, arquitectura y estabilidad

| Punto | Estado | Evidencia | Requisito |
|---|---|---|---|
| Arquitectura y separación de responsabilidades | Parcial | L. No hay ciclos entre los 166 archivos. El núcleo importa código de `plugins/` en 7 módulos. | NUC-03 |
| Componentes grandes | Falla | L. `App.tsx` tiene 801 líneas, unos 20 estados y 17 efectos. | NUC-03 |
| Dependencias entre módulos | Falla | L. `formatos`, `importing`, `pasadas`, `spell`, `Views`, `PanelRevision` y `exporting` dependen de herramientas. | NUC-03 |
| Código duplicado y funciones redundantes | Falla | L. Siete grupos de herramientas repiten tarea. | UNI-01 a UNI-07 |
| Estado global | Parcial | L. Todo vive en `App`. Cada tecla lo pinta entero. | REN-03, NUC-03 |
| Errores y excepciones | Falla | R. Una ficha con `name: null` en IndexedDB deja `#root` vacío. No hay límite de errores de React. | NUC-01 |
| Versiones consistentes | Bien | R. 2.1.0 en los cinco manifiestos. | — |
| Dependencias y vulnerabilidades | Parcial | R. `npm audit`: 0. Hay versiones menores atrasadas. Las dependencias de Rust no se auditaron: falta `cargo-audit`. | NUC-04 |
| Tauri y permisos | Bien | L. El alcance de archivos excluye claves, configuración y `.env`. | — |
| CSP | Parcial | L. Admite `'unsafe-eval'` e imágenes de cualquier `https:`. | PLU-02, PRI-01 |
| Funcionamiento sin conexión | Parcial | L. `sw.js` nunca borra archivos de versiones antiguas. | NUC-06 |
| Web y escritorio | Parcial | L. `tauriFs.ts` imita la API de archivos del navegador. No hay prueba automática del escritorio. | QA-04 |
| Registros y diagnóstico | Falta | L. Unos 40 errores se capturan sin decir nada. No hay registro que el usuario pueda enviar. | NUC-02 |
| Documentación y código | Falla | R. `current-state.md` describe la 1.4.0. Dice que no hay comandos Rust propios, y ya hay uno. | NUC-05 |

## 4. Editor de escritura

| Punto | Estado | Evidencia | Requisito |
|---|---|---|---|
| Rendimiento con manuscritos extensos | Falla | M. Ver la sección 14. | REN-01 a REN-05 |
| Árbol de documentos | Falla | M. Editar un capítulo cambia la identidad de todos. | REN-01 |
| Renderizado incremental | Falla | L. Cada tecla convierte el capítulo a HTML y pinta `App`. | REN-03, REN-05 |
| Cursor y selección | Bien | L. ProseMirror. Los ajustes no mueven la selección. | — |
| Deshacer y rehacer | Falla | L. Cambiar de capítulo borra el historial. El árbol no se puede deshacer. | EDI-01, SEG-06 |
| Pegado desde Word, Docs y navegador | Falla | R. Las listas de Word entran como «·    uno». La nota entra como enlace. `* * *` no crea una escena. Docs añade un párrafo vacío. | EDI-10 |
| Formato de texto y bloques | Parcial | L. Faltan botones de subrayado, tachado, lista numerada y enlace. | EDI-06 |
| Navegación entre capítulos y escenas | Parcial | L. Hay árbol y paleta. El libro no tiene escenas. | ESC-01 |
| Búsqueda y reemplazo | Falla | R. «Reemplazar» repite en el mismo sitio. El formato parte coincidencias. No hay expresiones regulares. | EDI-03, EDI-04, EDI-14 |
| Operaciones masivas | Parcial | L. Solo existen «Reemplazar todo» y «Correcciones seguras». | EDI-14 |
| Caracteres especiales | Falta | L. No hay menú para insertarlos. | EDI-12 |
| Comillas tipográficas | Parcial | L. Solo en obras en español, con un plugin. | EDI-11 |
| Guiones y espacios especiales | Parcial | L. `--` pasa a raya. No hay espacio duro ni espacio fino. | EDI-11 |
| Caracteres invisibles | Falta | R. Un espacio de ancho nulo pegado se queda y nadie lo muestra. | EDI-12 |
| Normalización Unicode | Falla | R. «José» con tilde combinada no se encuentra: 1 de 2. | EDI-12 |
| Saltos de línea y párrafo | Parcial | R. Pegar conserva párrafos vacíos. | EDI-10, EDI-14 |
| Atajos | Bien | L. Guardar, abrir, buscar, reemplazar, ideas y paleta. | — |
| Personalización de controles | Falta | L. Los atajos están fijos en `App.tsx`. | EDI-13 |
| Modo sin distracciones | Bien | L. Modo foco y párrafo actual. | — |
| Cursor y posición al reabrir | Bien | L. `posicion.ts`, con pruebas. | — |

## 5. Guardado, persistencia y recuperación

| Punto | Estado | Evidencia | Requisito |
|---|---|---|---|
| Guardado automático | Falla | R. Guarda a los 600 ms. Salir antes pierde el texto. | SEG-02 |
| Escritura atómica | Parcial | L. Solo el `.shks` la usa. PDF, Word y EPUB escriben directo. Crear un archivo lo deja vacío primero. | SEG-10 |
| Errores al guardar | Bien | L. Los fallos salen en la barra de estado. | — |
| Prevención de pérdida | Falla | R. F01 y F02. | SEG-01 |
| Cierre inesperado | Falla | R. F03 y F40. | SEG-02, SEG-04, NUC-01 |
| Historial de versiones | Parcial | L. Vive en un equipo. No viaja con el archivo. | SEG-07 |
| Copias automáticas | Parcial | L. Una por día. Nunca se borran. | SEG-11 |
| Restaurar versiones | Parcial | L. Solo el libro entero. | SEG-07 |
| Conflictos entre archivos | Bien | L. Marca de fecha y SHA-256. Pide elegir y guarda la otra versión. | — |
| Modificaciones externas | Bien | L. Se comprueban antes de cada escritura. | — |
| Migración de esquemas | Bien | R. El corpus abre 6 versiones antiguas. | — |
| Proyectos antiguos | Bien | R. Se guarda el original como `.1.x.bak`. | — |
| Integridad de `.shks` | Parcial | R. Valida la estructura en 17 archivos dañados. No lleva suma de comprobación. | SEG-09 |
| Recuperar archivos dañados | Falta | R. Un `.shks` truncado da un error claro. No ofrece rescatar lo legible. | SEG-09 |
| Adjuntos y recursos | Parcial | L. Las imágenes van en el texto como JPEG. No hay otros adjuntos. | INV-03 |
| Copia completa del proyecto | Parcial | L. La descarga incluye versiones. No incluye adjuntos ni ajustes. | SEG-11 |

## 6. Corrección lingüística

La prueba usó 20 frases correctas y 24 incorrectas en español, 8 incorrectas en inglés y 1 en cada otro idioma. Es una muestra pequeña. Sirve para ver huecos, no para dar un porcentaje fiable.

| Idioma | Errores detectados | Falsos avisos de gramática |
|---|---|---|
| Español | 9 de 24 | 1 de 20 frases |
| Inglés | 4 de 8 | sin medir |
| Portugués, francés, alemán | 0 | sin medir |

| Punto | Estado | Evidencia | Requisito |
|---|---|---|---|
| Ortografía | Bien | L. Hunspell en un Web Worker. Español e inglés van dentro; el resto se descarga una vez. | PRI-03 |
| Gramática | Parcial | R. Detecta «hubieron», dequeísmo, queísmo, laísmo y tildes diacríticas. | LEN-01, LEN-02 |
| Concordancia verbal y nominal | Falla | R. No detecta «Los niño», «La casas», «Ellos dice» ni «estaban cansado». | LEN-03 |
| Puntuación | Parcial | R. No detecta la coma entre sujeto y verbo ni la del vocativo. | LEN-02 |
| Redundancias | Falla | R. No detecta «subió para arriba» ni «más mejores». | LEN-02 |
| Muletillas | Parcial | L. Solo español e inglés. | LEN-02 |
| Palabras repetidas | Bien | R. Español con sinónimos. Otros idiomas con ventana de 20 palabras. | — |
| Construcciones repetidas | Parcial | L. Solo mira el inicio de las frases, en español. | LEN-06 |
| Legibilidad | Falla | R. Usa la fórmula del español en todos los idiomas. Un texto en inglés da 131 sobre 100. | LEN-06 |
| Longitud de oraciones | Bien | L. Aviso a partir de 40 palabras y media por capítulo. | — |
| Longitud de párrafos | Falta | L. | LEN-06 |
| Vocabulario | Parcial | L. Lista las 10 palabras más usadas. No mide la variedad. | LEN-06 |
| Diálogos | Bien | L. Porcentaje, acotaciones y voz de cada personaje. | — |
| Recomendaciones de estilo | Parcial | L. Tres motores distintos dan avisos distintos. | UNI-05, UNI-06, LEN-01 |
| Inconsistencias tipográficas | Parcial | L. Hoja de grafías por proyecto. No compara comillas ni rayas mezcladas. | EDI-11, LEN-02 |
| Falsos positivos | Parcial | R. «Mas no por ello» se marca como error. | LEN-04 |
| Explicación de cada sugerencia | Parcial | L. Una frase por aviso, sin ejemplo. | LEN-01 |
| Ignorar reglas | Bien | L. Por aviso y por regla. La clave lleva la versión de la regla. | — |
| Diccionarios personalizados | Parcial | L. Viven en `localStorage`. No hay lista para editarlos ni exportarlos. | LEN-05 |
| Hoja de estilo por proyecto | Bien | L. Términos y grafías en `ext`. | — |
| Perfiles editoriales | Falta | L. | LEN-06 |
| Español, inglés, portugués, francés y alemán | Falla | R. Gramática solo en español e inglés. | LEN-02 |
| Procesamiento local | Bien | L. Ninguna petición envía texto. | — |

## 7. Control de cambios y revisión

| Punto | Estado | Evidencia | Requisito |
|---|---|---|---|
| Registro de inserciones | Falta | L. Solo se comparan dos versiones. | REV-01 |
| Registro de eliminaciones | Falta | L. | REV-01 |
| Registro de sustituciones | Falta | L. | REV-01 |
| Registro de cambios de formato | Falla | R. Una palabra que pasa a negrita sale como «mundo → mundo». | REV-01, REV-05 |
| Comentarios anclados | Parcial | L. Se anclan por el texto citado. | COM-01 |
| Anclajes persistentes | Falla | L. Editar la cita suelta el comentario. | COM-01 |
| Aceptar un cambio | Bien | L. Con pruebas. | — |
| Rechazar un cambio | Bien | L. Con pruebas. | — |
| Aceptar y rechazar por capítulo | Bien | L. | — |
| Aceptar o rechazar toda la revisión | Falta | L. | REV-02 |
| Comparar versiones | Parcial | R. Un párrafo movido sale como borrado y añadido. | REV-05 |
| Navegar entre cambios | Falta | L. Solo hay una lista, con tope de 150 por capítulo. | REV-02 |
| Historial de decisiones | Falta | L. Lo resuelto desaparece. | REV-03 |
| Revisiones nativas en Word | Falta | L. No escribe `w:ins`, `w:del` ni comentarios. | REV-04 |
| Importar Word con revisiones | Falla | R. Acepta lo insertado, borra lo eliminado y duplica lo movido. No avisa. | REV-04 |

## 8. Planificación y desarrollo narrativo

Las herramientas existen casi todas. El trabajo es unir, no añadir.

| Punto | Estado | Evidencia | Requisito |
|---|---|---|---|
| Proyectos | Falla | R. Un proyecto sin archivo no tiene sitio propio. | SEG-01 |
| Libros y sagas | Bien | L. Universo, saga, libro y parte. | — |
| Capítulos y escenas | Falla | L. Un libro no tiene escenas. El árbol no divide ni une. | ESC-01, ESC-03 |
| Personajes | Parcial | L. Campos fijos, sin etiquetas ni imagen. | FIC-01 |
| Relaciones | Bien | L. Recíprocas, con árbol genealógico y mapa. | — |
| Lugares | Parcial | L. Tipo de ficha y mapa con imagen. Sin campos propios. | FIC-01 |
| Objetos | Parcial | L. Tipo de ficha y regla CON-005. Sin campos propios. | FIC-01 |
| Cronologías | Falla | L. Tres herramientas con datos separados. | CRO-01 |
| Tramas y subtramas | Falla | L. Dos sistemas: `tramas` e Historia. | UNI-01 |
| Notas y referencias internas | Parcial | L. Ideas, notas al margen y notas laterales, sin unión. | UNI-04 |
| Arcos narrativos | Bien | L. Hitos, curva y presencia por capítulo. | — |
| Navegar entre menciones | Parcial | R. Una mención con formato en el nombre no se ve. | EDI-02 |
| Inconsistencias | Parcial | L. Ocho reglas y un plugin aparte. | UNI-02 |
| Hechos narrativos | Bien | L. Acontecimientos con fecha, escena y fichas. | — |
| Continuidad temporal y geográfica | Parcial | L. Avisa de dos lugares en un día. Trabaja por capítulo y no conoce distancias. | ESC-01, NAR-02 |
| Lo que sabe cada personaje | Bien | L. Matriz de cinco estados y regla CON-004. | — |
| Contexto de cada escena | Parcial | L. El panel existe, pero describe el capítulo. | ESC-02 |
| Personajes olvidados | Parcial | L. Solo para personajes con arco creado. | NAR-02 |
| Plan frente a manuscrito | Falta | L. | NAR-01 |

## 9. Investigación y documentación

No existe ningún módulo. Hay notas al pie y un panel que muestra un archivo de notas.

| Punto | Estado | Evidencia | Requisito |
|---|---|---|---|
| Registro de fuentes | Falta | L. | INV-01 |
| Metadatos bibliográficos | Falta | L. | INV-02 |
| Documentos PDF | Falta | L. | INV-03 |
| Notas de investigación | Parcial | L. `notas-laterales` abre un `.md` externo. | INV-04 |
| Citas textuales | Falta | L. Hay bloque de cita, sin fuente. | INV-04, INV-05 |
| Paráfrasis | Falta | L. | INV-04 |
| Referencias a páginas | Falta | L. | INV-05 |
| Fuentes y capítulos | Falta | L. | INV-05 |
| Citas sin fuente | Falta | L. | INV-06 |
| Bibliografía automática | Falta | L. | INV-05 |
| APA 7, MLA 9, Chicago, IEEE e ISO 690 | Falta | L. | INV-05 |
| Notas al pie y al final | Parcial | R. Hay notas al pie. No hay notas al final. | MAQ-01 |
| Actualizar referencias | Falta | L. | INV-05 |
| Fuentes no citadas | Falta | L. | INV-06 |
| Exportación bibliográfica | Falta | L. | INV-02 |

## 10. Publicación y maquetación

El motor propio es bueno en prosa. Justifica por párrafo completo, respeta la rejilla, parte palabras en unos 20 idiomas y aplica interletraje y ligaduras. Sus fallas están en notas, tablas, idiomas e imprenta.

| Punto | Estado | Evidencia | Requisito |
|---|---|---|---|
| Motor de composición | Parcial | R. Bien en prosa. Falla en notas, filas y versos. | MAQ-01, MAQ-02, MAQ-12 |
| Vista previa igual a exportación | Bien | L. Las dos usan la misma `Maqueta`. | — |
| Paginación | Bien | M. 1660 páginas en 2,7 s. | — |
| Páginas maestras | Falta | L. | MAQ-03 |
| Márgenes interior y exterior | Bien | L. | — |
| Páginas pares e impares | Bien | L. Aperturas en impar y dorsos en blanco. | — |
| Cabeceras y pies | Parcial | L. Un solo diseño para todo el libro. | MAQ-03 |
| Numeración | Parcial | L. Sin romanos para los preliminares. | MAQ-03 |
| Saltos de sección | Falta | L. | MAQ-03 |
| Saltos de página | Parcial | L. Solo entre capítulos y partes. | MAQ-03 |
| Viudas y huérfanas | Bien | L. | — |
| Títulos aislados | Bien | L. Un título queda con dos líneas de texto. | — |
| Notas al pie multipágina | Falla | R. Una nota de 1100 palabras puso 336 textos fuera de la página. | MAQ-01 |
| Tablas extensas | Falla | R. 120 filas en 10 páginas: la cabecera sale una vez. Una fila alta puso 574 textos fuera. | MAQ-02 |
| Imágenes y pies | Falla | R. Una imagen que no es JPEG desaparece sin aviso. No hay pie de imagen. | MAQ-05 |
| Fuentes OpenType | Parcial | L. Admite fuentes propias con contorno TrueType. Rechaza las CFF (`.otf`). | MAQ-06 |
| Ligaduras y kerning | Bien | L. GSUB y GPOS. Las versalitas son falsas. | MAQ-06 |
| Fuentes incrustadas | Parcial | R. Van enteras, con nombre de subconjunto. `pdffonts` dice «sub no». | MAQ-06 |
| Sangrado | Parcial | R. Solo en la cubierta. | MAQ-07 |
| Marcas de corte | Falta | L. | MAQ-07 |
| Perfiles ICC | Falta | L. | MAQ-07 |
| CMYK | Falta | L. | MAQ-07 |
| PDF/X-4 | Falla | R. Sin XMP ni intención de salida. En la cubierta, `TrimBox` es igual a `MediaBox`: 298,5 × 222,3 mm. | MAQ-07 |
| EPUB semántico y accesible | Parcial | R. Sin metadatos de accesibilidad. Listas como párrafos. Índice plano. | MAQ-09, EXP-02 |
| Metadatos editoriales | Parcial | R. Solo título, autor e idioma. Faltan ISBN, editorial, descripción y materia. | MAQ-09 |
| Índices | Parcial | L. Hay índice de contenido. No hay índice analítico. | MAQ-10 |
| Glosarios | Falta | L. | MAQ-10 |
| Control previo | Parcial | L. Seis avisos. No mira glifos, resolución ni desbordes. | MAQ-11 |
| EPUBCheck | Falta | R. No está instalado. Calibre revisó 27 libros y solo dio un aviso de estilo por libro. | QA-05 |
| Conformidad de PDF | Falta | L. Ver la decisión E6. | QA-05 |

## 11. Herramientas por formato

| Formato | Estado | Evidencia | Requisito |
|---|---|---|---|
| Novela | Parcial | L. Tiene todo, pero por capítulo y duplicado. | ESC-01, UNI-01 |
| Cuento | Parcial | L. Plantilla y perfil. Sin límite de extensión ni progresión. | FMT-06 |
| Poesía | Falta | L. Verso y estrofa en el editor. Sin métrica, rima ni sinalefa. | FMT-02 |
| Ensayo | Falta | L. Plantilla y perfil. Sin argumentos ni referencias. | FMT-03, INV-01 |
| Artículos | Parcial | L. Exportación a la web. Sin citas ni resumen. | FMT-03 |
| Diario | Parcial | L. Cada entrada lleva la fecha en el título, no como dato. | FMT-04 |
| Novela epistolar | Falta | L. Solo cambia los nombres «Carta» y «Parte». | FMT-04 |
| Guion audiovisual | Parcial | R. Elementos, reparto, desglose, PDF y Fountain de salida. No importa Fountain. | FMT-05, EXP-06 |
| Teatro | Parcial | L. Elementos propios. Sin lista de personajes ni recuento de parlamentos. | FMT-05 |
| Cómic | Parcial | L. Viñeta, cartela y onomatopeya. Sin recuento por página. | FMT-05 |
| Radio y pódcast | Parcial | L. Elementos propios. Sin guía de sonido ni duración. | FMT-05 |

## 12. Interfaz y experiencia de usuario

| Punto | Estado | Evidencia | Requisito |
|---|---|---|---|
| Jerarquía visual | Parcial | R. La barra de estado compite con el texto. | EDI-09 |
| Consistencia de componentes | Parcial | L. Cada plugin dibuja sus propios botones y listas. | INT-04, UNI-01 |
| Navegación entre módulos | Parcial | L. Cuatro modos, pestañas, cinta, barra derecha y paleta. | PLU-03 |
| Organización de paneles | Parcial | L. Herramientas repetidas en lugares distintos. | PLU-03 |
| Espacio para escribir | Bien | R. Modo sencillo y modo foco. | — |
| Densidad de información | Falla | R. Unos 90 idiomas y 3 contadores en la barra de estado. | EDI-09 |
| Accesibilidad de controles | Parcial | R. 162 etiquetas `aria-label`. A 375 px, 30 de 77 botones miden menos de 24 px. | INT-02, INT-03 |
| Respuesta a las acciones | Bien | L. Mensajes con `role="status"`. | — |
| Estados de carga | Parcial | L. Exportar un libro grande no muestra progreso. | INT-04 |
| Estados vacíos | Parcial | L. Existen en el editor, el inicio y Cambios. No se revisaron todos los paneles. | INT-04 |
| Mensajes de error | Parcial | L. Varios están solo en español. Otros no se muestran. | EXP-05, NUC-02 |
| Confirmar lo destructivo | Parcial | R. Borrar pregunta. Ctrl+N y Ctrl+O no. | SEG-01, SEG-05 |
| Temas | Bien | L. Temas claros y oscuros, con valores filtrados. | — |
| Contraste | Falla | M. 21 de 38 combinaciones de tema y modo bajan de 4,5:1. El tema base cumple. | INT-01 |
| Escalado | Falta | L. Se ajusta la letra del texto, no la interfaz. | INT-02 |
| Diseño adaptable | Falla | R. A 375 px la página se ensancha a 576 px. | INT-02 |
| Teclado | Parcial | L. El foco sale de los diálogos. | EDI-08, INT-03 |
| Lectores de pantalla | Parcial | L. Hay roles. No se probó con ninguno. | INT-03 |
| Reducción de animaciones | Bien | L. `prefers-reduced-motion`. | — |
| Web y escritorio iguales | Bien | L. Usan la misma interfaz. No se comparó en pantalla. | QA-04 |

## 13. Plugins oficiales

El sistema actual trae catálogo remoto, sellos y `new Function`. Eso sirve para instalar código ajeno, y aquí no lo hay.

| Punto | Estado | Evidencia | Requisito |
|---|---|---|---|
| API estable | Parcial | L. `ToolHost` y `ToolPlugin` tienen tipos. No tienen número de versión. | PLU-04 |
| Manifiestos tipados | Bien | L. `parsePlugin` valida cada campo. | — |
| Versionado | Parcial | L. Cada plugin tiene versión. Nada la usa para decidir. | PLU-04 |
| Compatibilidad con Shakes | Falta | L. El manifiesto no dice qué versión necesita. | PLU-01 |
| Permisos por capacidades | Falta | L. Toda herramienta puede cambiar el proyecto entero. | PLU-04 |
| Ejecución aislada | Falta | L. No hace falta con código propio. Sí hace falta aislar sus fallos. | PLU-05 |
| Integración con el editor | Falla | R. Quitar `notas-margen` borra sus notas del texto. | SEG-08 |
| Integración con motores editoriales | Falla | L. Tres motores sin relación. | LEN-01 |
| Integración con formatos | Parcial | L. Una herramienta no declara para qué formato sirve. | FMT-01 |
| Verificación de integridad | Bien | L. SHA-256 de cada `main.js`. Sobra si el código va dentro. | PLU-02 |
| Firma o hash | Bien | L. Igual que el punto anterior. | PLU-02 |
| Dependencias | Bien | L. Lista cerrada de módulos. | — |
| Registro de errores | Parcial | L. Solo `console.error`. | NUC-02, PLU-05 |
| Desactivación segura | Falta | L. Una herramienta que falla al dibujar tumba la app. | PLU-05 |
| Documentación | Falta | L. No hay guía para escribir un plugin oficial. | PLU-04 |

## 14. Rendimiento y consumo de recursos

**Funciones puras.** Node 24, i7-8665U. Tiempos en milisegundos. Una ejecución por tamaño.

| Operación | 100 000 palabras | 300 000 palabras | 500 000 palabras |
|---|---|---|---|
| Abrir (leer y validar) | 5 | 9 | 6 |
| Serializar | 4 | 11 | 18 |
| Contar todas las palabras | 17 | 42 | 73 |
| Buscar una palabra | 11 | 24 | 40 |
| Continuidad | 102 | 268 | 421 |
| Pasada de ritmo | 511 | 1275 | 2058 |
| Pasada de estilo | 425 | 1187 | 1968 |
| Pasada de corrección | 415 | 1181 | 1965 |
| Exportar a Word | 114 | 164 | 344 |
| Exportar a EPUB | 74 | 171 | 302 |
| Componer páginas | 624 | 1625 | 2670 |
| Escribir el PDF | 513 | 1526 | 2335 |
| Memoria usada (MB) | 52 | 107 | 156 |

**Escritura en el navegador.** Compilación de producción.

| Medida | 182 000 palabras | 500 000 palabras |
|---|---|---|
| De la tecla al siguiente cuadro, mediana | sin medir | 119 a 123 ms |
| De la tecla al siguiente cuadro, percentil 95 | sin medir | 142 a 152 ms |
| Tarea larga por tecla, mediana | 68 ms | 110 a 155 ms |

| Punto | Estado | Evidencia | Requisito |
|---|---|---|---|
| Apertura de proyectos | Bien | M. Milisegundos sin contar el dibujo. | — |
| Apertura de documentos | Bien | L. Un editor por capítulo. | — |
| Latencia al escribir | Falla | M. | REN-01 a REN-05 |
| RAM | Parcial | M. 156 MB con 500 000 palabras al exportar. Las versiones siguen en memoria. | REN-04 |
| CPU | Falla | M. Cada tecla recalcula el libro. | REN-02 |
| Almacenamiento | Parcial | L. 20 versiones multiplican el tamaño por 21. No hay medidor de espacio. | SEG-07, SEG-03 |
| Búsqueda en manuscritos grandes | Bien | M. 40 ms. | — |
| Análisis incremental | Parcial | L. Las marcas del editor sí. Las pasadas repiten todo el libro. | REN-07 |
| Web Workers | Parcial | L. Solo la ortografía. | REN-07 |
| Cancelar análisis obsoletos | Falta | L. No hay `AbortController` ni número de turno. | REN-07 |
| Cachés | Falla | M. Ninguna sirve, porque los nodos cambian de identidad. | REN-01, REN-02 |
| Liberación de memoria | Parcial | L. La caché de ortografía crece sin tope. | REN-07 |
| Exportaciones extensas | Parcial | M. 5 s de PDF en el hilo principal con 500 000 palabras. | REN-07 |
| Estrés con 100 000, 300 000 y 500 000 | Parcial | M. Medido aquí. No forma parte de las pruebas. | REN-08 |

## 15. Seguridad y privacidad

| Punto | Estado | Evidencia | Requisito |
|---|---|---|---|
| CSP | Parcial | L. Ver la sección 3. | PLU-02, PRI-01 |
| Permisos de Tauri | Bien | L. Lista de carpetas prohibidas. | — |
| Validación de importados | Bien | R. 17 archivos dañados sin caídas. | — |
| Archivos maliciosos | Parcial | L. Word tiene un tope de 60 MB. No hay tope de entradas ni en los otros formatos. | PRI-02 |
| Rutas | Bien | L. Absolutas, sin `..` y dentro del alcance. | — |
| Plugins | Bien | L. Solo corre código con sello conocido. | PLU-01 |
| Ejecución arbitraria | Parcial | L. Queda `new Function`. El chat exportado escapa `</script>`, comprobado. | PLU-02 |
| Recursos externos | Parcial | L. Una imagen `https:` puede revelar la dirección IP. | PRI-01 |
| Sin envío de manuscritos | Bien | L. Hay 7 llamadas de red. Ninguna lleva texto. | — |
| Datos locales | Parcial | L. No hay botón para borrar todos los datos. | PRI-01 |
| Archivos temporales | Bien | L. El `.tmp` se borra si falla. El siguiente guardado lo sustituye. | — |
| Protección de copias | Parcial | L. Texto sin cifrar en la carpeta del usuario. Es lo esperado. No está documentado. | NUC-05 |
| Transparencia sobre telemetría | Parcial | L. No hay telemetría. La app no lo dice ni lista sus conexiones. | PRI-01 |

## 16. Importación, exportación y compatibilidad

La ida y vuelta usó un capítulo con cada elemento del editor.

| Elemento | Word | Markdown |
|---|---|---|
| Negrita, cursiva, nota al pie, corte de escena | se conserva | se conserva |
| Subrayado, tachado, código, enlace | se pierde | se pierde |
| Lista con viñetas | se conserva | se conserva |
| Lista anidada | se aplana | se aplana |
| Lista numerada | pasa a texto «1. uno» | se conserva |
| Bloque de cita | pasa a párrafo | se conserva |
| Cabecera de tabla | pasa a celda en negrita | se conserva |
| Texto centrado | se pierde | se pierde |
| Imagen PNG | desaparece sin aviso | pasa a «[foto]» |
| Portada y créditos | pasan a ser un capítulo | pasa a ser un capítulo |

| Punto | Estado | Evidencia | Requisito |
|---|---|---|---|
| Importar DOCX | Falla | R. Tabla anterior y F44. | EXP-04, REV-04 |
| Exportar DOCX | Parcial | R. Sin comentarios, revisiones, metadatos ni números en el índice. | EXP-01, EXP-02, EXP-03, EXP-07 |
| Importar Markdown | Parcial | R. | EXP-01, EXP-02 |
| Exportar Markdown | Parcial | R. | EXP-01, EXP-02 |
| Importar TXT | Bien | R. UTF-8, ANSI y saltos de Windows. | — |
| Importar HTML | Falta | R. No está en el menú. El lector lo trata como texto. | EXP-06 |
| Exportar PDF | Parcial | R. Sección 10. | MAQ-01 a MAQ-08 |
| Exportar EPUB | Parcial | R. Sección 10. | MAQ-09 |
| Importar y exportar Fountain | Parcial | R. Exporta. No importa. | EXP-06 |
| Conservar formato | Falla | R. | EXP-01, EXP-02 |
| Conservar notas | Parcial | R. Al pie sí. Las notas al final de Word no se leen. | EXP-07 |
| Conservar imágenes | Falla | R. | MAQ-05 |
| Conservar comentarios | Parcial | L. Word entra con comentarios y sale sin ellos. | REV-04 |
| Conservar revisiones | Falta | R. | REV-04 |
| Conservar metadatos | Falta | L. | EXP-07 |
| Documentos dañados | Bien | R. | — |
| Pruebas de ida y vuelta | Falta | L. El corpus comprueba palabras, no formato. | EXP-08 |

## 17. Lo que no se comprobó

- **Escritorio.** No se ejecutó la app de Tauri. Todo lo del navegador se probó en la versión web compilada.
- **macOS.** Nada se probó en macOS.
- **Lector de pantalla.** No se usó ninguno.
- **Word.** Los archivos se revisaron por su XML. No se abrieron en Word.
- **EPUBCheck.** No está instalado. Se usó el control de Calibre.
- **PDF/X.** No se encontró un validador gratuito. La falta de XMP y de intención de salida basta para saber que no cumple.
- **LaTeX.** No hay TeX en el equipo.
- **Rust.** `cargo-audit` no está instalado.
- **Escritura con 100 000 y 300 000 palabras.** En el navegador solo se midió con 182 000 y 500 000.
- **Lectura parcial.** `idiomas`, `taller-creativo`, `serial` y `latex.ts` no se leyeron enteros.
- Los puntos con **L** necesitan una prueba que falle antes de corregirlos.
