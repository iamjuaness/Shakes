# Shakes 2.0 — Especificación funcional y técnica

> **Documento:** Especificación de producto, arquitectura, seguridad y roadmap  
> **Proyecto:** Shakes  
> **Versión objetivo:** 2.0.0  
> **Versión de referencia:** 1.4.0  
> **Rama de referencia:** `develop`  
> **Fecha de elaboración:** 19 de diciembre de 2026  
> **Estado:** Propuesta técnica para aprobación e implementación incremental  
> **Repositorio:** <https://github.com/iamjuaness/Shakes>

---

## Índice

1. [Resumen ejecutivo](#1-resumen-ejecutivo)
2. [Estado actual y premisas](#2-estado-actual-y-premisas)
3. [Visión, objetivos y principios](#3-visión-objetivos-y-principios)
4. [Alcance de Shakes 2.0](#4-alcance-de-shakes-20)
5. [Arquitectura funcional](#5-arquitectura-funcional)
6. [Requisitos funcionales](#6-requisitos-funcionales)
7. [Arquitectura técnica](#7-arquitectura-técnica)
8. [Estructura de carpetas objetivo](#8-estructura-de-carpetas-objetivo)
9. [Modelo de dominio y datos](#9-modelo-de-dominio-y-datos)
10. [Contratos internos](#10-contratos-internos)
11. [Persistencia, guardado y recuperación](#11-persistencia-guardado-y-recuperación)
12. [Arquitectura de seguridad](#12-arquitectura-de-seguridad)
13. [Sistema de plugins](#13-sistema-de-plugins)
14. [Editor y formatos de escritura](#14-editor-y-formatos-de-escritura)
15. [Búsqueda, continuidad e inteligencia narrativa](#15-búsqueda-continuidad-e-inteligencia-narrativa)
16. [Importación, exportación y publicación](#16-importación-exportación-y-publicación)
17. [Experiencia multiplataforma](#17-experiencia-multiplataforma)
18. [Calidad, pruebas y observabilidad](#18-calidad-pruebas-y-observabilidad)
19. [ADRs — decisiones de arquitectura](#19-adrs--decisiones-de-arquitectura)
20. [Roadmap de implementación](#20-roadmap-de-implementación)
21. [Criterios de aceptación por versión](#21-criterios-de-aceptación-por-versión)
22. [Plan de trabajo inicial: etapa 0 y etapa 1](#22-plan-de-trabajo-inicial-etapa-0-y-etapa-1)
23. [Riesgos y mitigaciones](#23-riesgos-y-mitigaciones)
24. [Métricas de éxito](#24-métricas-de-éxito)
25. [Definition of Done](#25-definition-of-done)
26. [Glosario](#26-glosario)
27. [Referencias](#27-referencias)

---

# 1. Resumen ejecutivo

## 1.1. Propósito

Shakes 2.0 será una estación de trabajo creativa y editorial para escritores. Debe acompañar el ciclo completo de creación de una obra: capturar una idea, explorarla, planificar cuando sea necesario, escribir, construir un mundo, revisar, maquetar y publicar.

La aplicación no debe convertirse en una colección de herramientas desconectadas. Cada módulo debe compartir un modelo de proyecto coherente y permitir que el escritor pase de una actividad a otra sin duplicar información ni perder el contexto.

La prioridad del producto será **la calidad del flujo de escritura**, no la cantidad de botones ni la automatización de la creatividad.

## 1.2. Decisión estratégica

Shakes se desarrollará como una aplicación **local-first, offline-first, modular y multiplataforma**.

- El escritorio será la experiencia principal y más completa.
- La versión web/PWA permitirá trabajar sin instalación y sin conexión.
- El almacenamiento local será el comportamiento predeterminado.
- Los proyectos seguirán siendo propiedad del escritor y estarán disponibles en formatos abiertos.
- Ninguna función central requerirá cuenta, nube o IA.
- La IA, la sincronización y las integraciones remotas serán extensiones opcionales futuras.

## 1.3. Resultado esperado

Al alcanzar 2.0, Shakes deberá ofrecer:

1. Un entorno de escritura excelente y configurable.
2. Un modelo narrativo compartido para manuscritos, personajes, lugares, objetos, facciones, tramas y cronologías.
3. Herramientas creativas que ayuden a generar y desarrollar ideas sin imponer un método.
4. Revisión editorial con hallazgos explicables y control de cambios.
5. Publicación e importación/exportación confiables.
6. Persistencia robusta, recuperación y migraciones verificables.
7. Una plataforma de plugins con permisos explícitos y ejecución segura.
8. Una experiencia usable en escritorio, tableta y móvil.

## 1.4. Principio rector

> Shakes debe ayudar al escritor a escribir, no convertirse en una actividad adicional que el escritor tenga que administrar.

---

# 2. Estado actual y premisas

## 2.1. Línea base pública

La especificación parte de la versión pública **1.4.0**, registrada en el changelog el 17 de diciembre de 2026, en la rama `develop`.

El repositorio declara actualmente:

- Tauri 2.
- React 19.
- TypeScript.
- Vite.
- TipTap 3 / ProseMirror.
- `fflate` para operaciones de archivos comprimidos.
- Almacenamiento local con IndexedDB en el navegador.
- Archivos de proyecto `.shks` en JSON.
- Compatibilidad de apertura con formatos anteriores `.shakes` y `.json`.
- Aplicación web instalable y utilizable sin conexión.
- Aplicaciones de escritorio para Windows y macOS.
- Plugins declarativos y herramientas compiladas.

La aplicación ya incluye narrativa, poesía, ensayo/no ficción, artículos/blog, diario, novela epistolar, guion de cine, teatro, cómic/novela gráfica y radio/pódcast. También dispone de planificación, fichas, conexiones, cronologías, herramientas creativas, revisión, lectores beta, maquetación y distintos formatos de exportación.

## 2.2. Módulos actuales que deben conservarse y evolucionar

| Área existente | Tratamiento previsto |
|---|---|
| `tree.ts` | Conservar las operaciones puras e inmutables; formalizar el modelo de dominio y sus invariantes. |
| `store.ts` | Conservar IndexedDB como adaptador web; aislarlo detrás de repositorios. |
| `guardado.ts` | Evolucionar a un servicio de persistencia con estados explícitos y recuperación. |
| `revision.ts` | Reutilizar la comparación y ampliar a revisiones editoriales estructuradas. |
| `plugins.ts` | Separar validación de manifiestos, permisos, runtime y registro. |
| `fileio.ts` | Formalizar puertos de sistema de archivos y operaciones atómicas. |
| `exporting.ts` / exportadores | Mantener adaptadores independientes y agregar validación de conformidad. |
| `spell.ts` | Conservar el corrector local y aislar diccionarios/proveedores. |
| `Views.tsx` y vistas especializadas | Migrar progresivamente a features independientes. |
| `App.tsx` | Reducirlo a composición de la aplicación y navegación de alto nivel. |
| `src-tauri/` | Mantener Tauri como shell y capa de capacidades nativas. |

## 2.3. Hallazgos preliminares de la auditoría

La auditoría estática previa detectó áreas que deben ser verificadas al comenzar la implementación:

1. `App.tsx` concentra responsabilidades de navegación, editor, persistencia, plugins y paneles.
2. El formato actual guarda contenido del editor como HTML en algunas rutas del modelo. La migración a contenido estructurado debe hacerse con una prueba de compatibilidad antes de convertirse en requisito obligatorio.
3. El historial de versiones necesita una política explícita de retención y control de crecimiento.
4. El mecanismo de ejecución de plugins con JavaScript dinámico no debe considerarse un sandbox. Limitar `require` no impide que el código se ejecute dentro del mismo contexto de confianza.
5. La configuración CSP de Tauri debe revisarse y dejar de depender de una política permisiva o nula.
6. La interfaz principal necesita una adaptación móvil equivalente a las vistas auxiliares.
7. Las pruebas deben crecer desde funciones puras hacia integración, E2E, accesibilidad, rendimiento y recuperación.

Estos puntos son una línea base de trabajo, no una afirmación de que todos los problemas sigan presentes en cada commit futuro. La etapa 0 deberá verificarlos contra el commit exacto que se tome como punto de partida.

## 2.4. Restricciones de compatibilidad

Shakes 2.0 no puede exigir que el usuario reconstruya sus libros.

Se deben preservar:

- Apertura de proyectos `.shks` actuales.
- Importación de proyectos `.shakes` y `.json` anteriores que ya sean compatibles.
- Datos de fichas, relaciones, cronologías, notas y metadatos.
- Temas, estructuras y plantillas declarativas instaladas.
- Historial de revisiones cuando el formato lo permita.
- Contenido y formato de capítulos, escenas, versos, diálogos y demás piezas.

Toda migración debe ser reproducible, validada y no destructiva.

## 2.5. Línea base verificada (commit `d6e79a3`, v1.4.0)

Esta sección sustituye las hipótesis de 2.3 por hechos leídos en el código. Cada fila indica el archivo que lo prueba.

| # | Hecho verificado | Fuente | Efecto en la spec |
|---|---|---|---|
| V1 | `.shks` no tiene envelope, `format` ni `schemaVersion`. El tipo es `Project = { book, cards, goal, versions, log, dailyGoal, ext?, lang?, last? }`. | `src/tree.ts:182` | El migrador 1.x→2.x detecta la versión por ausencia de campos (ver 9.10). |
| V2 | Una obra es un árbol `Node` con `kind` en `blank \| universe \| saga \| book \| script \| part \| act \| chapter \| scene`. No existe `books[]`. | `src/tree.ts:7,29` | `ManuscriptNodeType` de 9.3 se redefine sobre `Kind`. Los tipos de obra (`Formato`) cambian solo las etiquetas. |
| V3 | El texto es una cadena HTML en `Node.content`. Solo capítulos y escenas lo tienen. | `src/tree.ts:33` | ADR-004 se confirma como necesario. El spike HTML→JSON es la primera tarea de la etapa 0. |
| V4 | Las fichas son `Card` con 4 tipos: `character`, `place`, `object`, `faction`. Las relaciones son `links: {to,label}[]` dentro de la ficha. | `src/tree.ts:166-178` | `WorldEntity` y `Relation` de 9.4–9.5 son destino, no estado actual. El mapeo está en 9.10. |
| V5 | `Node.date` es texto libre en capítulos o escenas. No hay calendario ni línea de tiempo propia. | `src/tree.ts:38` | `Timeline` de 9.6 es nuevo. El migrador convierte `date` solo si es ISO. |
| V6 | `Project.versions` guarda copias completas de `book` y `cards` dentro del mismo archivo. Un intervalo automático crea más copias (`copyMinutes`). `snapshot` poda con `podar` (spec 11.5): 20 copias automáticas recientes, 1 por día (14 días), 1 por semana (8 semanas) y 1 por mes (6 meses). Las manuales no tienen tope. | `src/tree.ts:179,236-244`, `src/App.tsx:229` | El archivo crece hasta unos 14 MB con 20 copias de una novela de 100 000 palabras. 11.5 es requisito de la etapa 1. |
| V17 | `normalize` devuelve un proyecto vacío (`newProject()`) si el archivo no tiene una obra reconocible. No avisa. | `src/tree.ts:228` | Riesgo de pérdida de datos: abrir un archivo dañado puede sustituirlo al autoguardar. `migrar` devuelve un error en su lugar. |
| V7 | El guardado serializa escrituras con una cola. Detecta cambios externos con `lastModified`, no con hash. | `src/guardado.ts:24-39` | 11.4 pasa de hash a "hash con respaldo en fecha". |
| V8 | La escritura es directa: `createWritable` y `writeTextFile`. No hay archivo temporal ni reemplazo. | `src/guardado.ts:9`, `src/tauriFs.ts:27-38` | 11.3 es trabajo nuevo. En escritorio requiere un comando Rust o `rename` de `plugin-fs`. |
| V8b | El autoguardado espera 600 ms sin cambios. No tiene tiempo máximo. Guarda en IndexedDB siempre y en archivo si hay uno vinculado. | `src/App.tsx:214-224` | 11.2 añade el tope de 3 s como requisito nuevo. |
| V9 | Las copias diarias se escriben en otra carpeta y no se borran nunca. | `src/guardado.ts:42-45` | La política de retención de 11.5 aplica también a ellas. |
| V10 | `csp` es `null`. | `src-tauri/tauri.conf.json:19` | 12.5 se confirma como defecto abierto. |
| V11 | La capability `default` concede `fs:default` y 8 permisos `fs:allow-*` sin `scope` propio. `persisted-scope` recuerda rutas. | `src-tauri/capabilities/default.json` | 12.4: definir `scope` por directorio elegido. |
| V12 | `evalCjs` usa `new Function` con un `require` cerrado. No es un sandbox. | `src/cjs.ts:9` | ADR-008 se confirma. |
| V13 | El código de un plugin se descarga de `raw.githubusercontent.com` (rama del repo), se guarda en IndexedDB y se ejecuta tras una confirmación de confianza. | `src/remote.ts:23-33`, `src/plugins.ts:15` | Riesgo de cadena de suministro: la rama cambia sin versión fijada. No existe hoy la categoría "código incorporado" de 12.3. |
| V14 | Las pruebas son `src/*.test.ts` y `plugins/**/*.test.ts`, más `scripts/ui.test.mjs` (jsdom). Las ejecuta `scripts/test.mjs`. No existe `tests/`, E2E ni Playwright. | `scripts/test.mjs` | La estructura `tests/` de la sección 8 es destino. Se migra por etapas. |
| V15 | `plugins.ts` ya valida manifiestos declarativos y limpia HTML y valores CSS con listas permitidas. | `src/plugins.ts:30-63` | Reutilizar `parsePlugin` como base del validador de manifiesto 2.x. |
| V16 | `App.tsx` tiene 632 líneas. `tree.ts` tiene 515. | `wc -l` | `App.tsx` ya no es el único monolito. `tree.ts` mezcla modelo, Markdown y plantillas. |

### Hallazgos que corrigen el borrador

1. 12.3 supone plugins oficiales "de confianza incorporada". Hoy se descargan de la red (V13). Decisión necesaria: empaquetarlos con la app o fijarlos por hash y versión.
2. 9.2 propone `books: Book[]` en el proyecto. El modelo real anida libros en `book` (V2). Mantener el árbol evita una migración grande. Ver ADR-015.
3. 18.5 pide Playwright y fixtures `tests/`. La base real es `node src/*.test.ts`. Mantener ese runner y añadir Playwright solo para E2E.
4. 11.2 exige `expectedRevision`. El proyecto no tiene número de revisión (V1). Añadirlo en el envelope 2.x.

## 2.6. Decisiones abiertas

Estas decisiones bloquean la etapa 1. El responsable del producto decide antes de empezar.

| ID | Decisión | Opciones | Recomendación |
|---|---|---|---|
| D1 | Modelo de obras en 2.x | Mantener árbol `Node` (A) o `books[]` (B). | **Decidido 2026-12-19: A.** Menor riesgo de migración. |
| D2 | Origen del código de plugins oficiales | Empaquetados (A) o descargados con hash fijo (B). | **Decidido 2026-12-19: B.** Descargar de GitHub con versión y SHA-256 fijados en la app. Si el hash no coincide, no ejecutar. Sigue sin ser un sandbox (ver 12.3). |
| D3 | Dónde viven las versiones | Dentro del `.shks` (A) o en un almacén aparte (B). | **Decidido 2026-12-19: B.** Almacén aparte: carpeta junto al archivo en escritorio, IndexedDB en web. El `.shks` deja de llevar `versions`. Exportar un respaldo incluye las versiones (PRJ-007). **Estado en 1.5:** IndexedDB en web y escritorio, clave `rev:<projectId>`. La carpeta junto al archivo queda para después (shortcut: el handle del navegador no conoce su carpeta). Las copias diarias y las descargas llevan las versiones dentro. Dos copias del mismo archivo comparten `projectId` y, por tanto, historial. Las versiones no viajan con el `.shks` a otro equipo. |
| D4 | Escritura atómica en escritorio | Comando Rust propio (A) o `plugin-fs` con `rename` (B). | **Decidido 2026-12-19: A.** Comando Rust: archivo temporal, `fsync`, `rename`. Valida la ruta contra el scope elegido por el usuario. En web se mantiene `createWritable`. |
| D5 | Alcance de 2.0 | Etapas 1.5 a 1.9 completas (A) o solo 1.5 y 1.6 (B). | **Decidido 2026-12-19: A.** Alcance completo. Riesgo: una sola persona. Mitigar con releases por etapa y los criterios de salida de la sección 21. |

---

# 3. Visión, objetivos y principios

## 3.1. Visión del producto

**Shakes es un espacio de trabajo creativo para desarrollar, escribir, revisar y publicar cualquier tipo de obra, desde una idea inicial hasta una versión terminada.**

## 3.2. Objetivos de producto

### O1. Reducir la fricción para empezar a escribir

El usuario debe poder abrir un proyecto y comenzar a escribir sin pasar primero por un proceso obligatorio de configuración o planificación.

### O2. Mantener el contexto narrativo disponible

El autor debe poder consultar personajes, lugares, objetos, tramas y acontecimientos relacionados con la escena actual sin abandonar el manuscrito.

### O3. Facilitar la creatividad

Shakes ofrecerá ejercicios, generadores, tableros y mecanismos de asociación. Las sugerencias serán opcionales y no modificarán la obra sin aprobación.

### O4. Mejorar la revisión sin imponer una fórmula literaria

Las herramientas editoriales detectarán posibles problemas y explicarán por qué los señalan. No asignarán una nota universal a la calidad literaria.

### O5. Proteger el trabajo del escritor

El guardado, la recuperación, el versionado, las copias y las migraciones son funciones centrales, no tareas secundarias.

### O6. Mantener la propiedad y portabilidad de los datos

Los proyectos podrán guardarse, copiarse, exportarse y abrirse sin depender de una cuenta o servicio remoto.

### O7. Permitir expansión modular

Los nuevos formatos, herramientas y extensiones no deben obligar a modificar todo el núcleo de la aplicación.

## 3.3. Principios no negociables

1. **Writing first:** el editor es el centro del producto.
2. **Local-first:** las funciones esenciales operan localmente.
3. **No destructive automation:** ninguna sugerencia cambia el manuscrito sin confirmación.
4. **Progressive disclosure:** las herramientas avanzadas aparecen cuando se necesitan.
5. **Open data:** el escritor puede recuperar sus documentos en formatos documentados.
6. **Privacy by default:** no se envía el contenido del manuscrito a servidores.
7. **Accessible by design:** navegación por teclado, contraste, lectores de pantalla y preferencias de movimiento.
8. **Format-aware, not format-locked:** cada tipo de obra tiene herramientas propias, pero comparte infraestructura.
9. **Explicit permissions:** plugins e integraciones solo reciben las capacidades aprobadas.
10. **Incremental architecture:** el producto evoluciona sin una reescritura completa.

---

# 4. Alcance de Shakes 2.0

## 4.1. Incluido en 2.0

| Dominio | Entregable 2.0 |
|---|---|
| Foundation | Arquitectura modular, contratos, migraciones y modelo versionado. |
| Reliability | Guardado verificable, recuperación, copias configurables y versionado eficiente. |
| Security | CSP restrictiva, permisos Tauri mínimos y retirada del runtime inseguro para código no confiable. |
| Writing | Writing Workspace configurable, paneles contextuales, bandeja de ideas y sesiones. |
| Creativity | Idea Garden básico, ejercicios y sugerencias contextuales basadas en datos locales/reglas. |
| Worldbuilding | Escenas estructuradas, relaciones, tramas, menciones y continuidad inicial. |
| Editing | Hoja de estilo, hallazgos explicables y flujo editorial de cambios/comentarios. |
| Publishing | Perfiles de salida, preflight y pruebas automatizadas de exportadores principales. |
| Formats | Perfiles declarativos maduros para narrativa, poesía, guion y no ficción; compatibilidad con los formatos existentes. |
| Quality | Pruebas unitarias, integración, E2E, accesibilidad, rendimiento y recuperación. |

## 4.2. Fuera del alcance de 2.0

Estas capacidades pueden desarrollarse después de 2.0, cuando la base esté consolidada:

- Edición colaborativa simultánea en tiempo real.
- Sincronización oficial en la nube.
- Cuenta obligatoria o identidad centralizada.
- Marketplace abierto con ejecución arbitraria de código.
- Dependencia de IA generativa para redactar o editar.
- Reescritura completa del proyecto en Rust.
- Reemplazo de TipTap sin una limitación técnica demostrada.
- Red social o comunidad integrada como requisito del producto.

## 4.3. Criterio para incorporar nuevas funciones

Una función se incorpora a 2.0 cuando:

1. Resuelve un problema real del flujo de trabajo.
2. Tiene una interacción comprensible y descubrible.
3. No compromete privacidad ni integridad del proyecto.
4. Puede probarse de forma automatizada.
5. No añade complejidad desproporcionada al núcleo.
6. Tiene una forma clara de desactivarse cuando sea opcional.

---

# 5. Arquitectura funcional

Shakes tendrá cinco espacios principales. Los espacios son modos de trabajo sobre el mismo proyecto, no aplicaciones separadas.

## 5.1. Write — Manuscrito y escritura

Es el espacio predeterminado al abrir una obra.

### Capacidades

- Editor de capítulos, escenas, versos, diálogos y piezas específicas del formato.
- Árbol de navegación del manuscrito.
- Vista de capítulo, vista continua y editor dividido.
- Foco en párrafo y modo concentración.
- Configuración de tipografía, tamaño, ancho e interlineado.
- Panel de contexto con referencias a entidades.
- Bandeja rápida de ideas y notas.
- Búsqueda del proyecto y navegación entre resultados.
- Objetivos y sesiones de escritura.
- Guardado visible y estado de sincronización local.

### Layouts predeterminados

1. **Focus:** editor centrado; oculta navegación y panel contextual.
2. **Draft:** árbol a la izquierda y editor en el centro.
3. **Research:** árbol, editor y panel contextual a la derecha.
4. **Review:** editor con comentarios, cambios y hallazgos.

Cada layout se puede personalizar y guardar como preferencia de usuario.

## 5.2. Create — Exploración creativa

### Capacidades

- Idea Inbox: captura inmediata de ideas sin clasificación obligatoria.
- Idea Garden: tablero donde las ideas se relacionan y evolucionan.
- Moodboard: referencias visuales y notas.
- Ejercicios de escritura.
- Generadores de premisas, conflictos, situaciones, personajes y lugares.
- Entrevistas de personajes.
- Herramientas para superar bloqueos.
- Conversión de idea en escena, personaje, lugar, objeto o trama.

### Reglas de diseño

- Las ideas pueden permanecer sin proyecto narrativo asociado.
- Ningún asistente obliga a completar una estructura fija.
- Las sugerencias pueden regenerarse, guardarse, descartarse o convertirse en contenido.
- La generación debe admitir restricciones configurables.

## 5.3. World — Universo y continuidad

### Capacidades

- Personajes, lugares, objetos y facciones.
- Relaciones dirigidas y recíprocas.
- Árboles genealógicos.
- Mapas de conexiones.
- Cronologías del mundo, de personajes y del manuscrito.
- Tramas y subtramas.
- Apariciones en escenas.
- Alias y nombres alternativos.
- Knowledge Matrix para saber qué conoce cada personaje.
- Seguimiento de pistas, objetos y secretos.
- Reglas de mundo, culturas, idiomas y sistemas de magia.

### Reglas de diseño

- Las entidades tienen IDs estables.
- Las relaciones se almacenan como datos explícitos; la reciprocidad se representa con reglas de relación, no duplicaciones ambiguas.
- Las advertencias de continuidad son revisables y explicables.
- La estructura de fichas es personalizable mediante esquemas.

## 5.4. Edit — Revisión editorial

### Módulos

1. Language: ortografía, gramática, puntuación y concordancia.
2. Style: repeticiones, muletillas, variación léxica y patrones de estilo.
3. Narrative: ritmo, estructura, focalización y seguimiento de tramas.
4. Characters: arcos, motivaciones, voz y evolución.
5. Dialogue: patrones de diálogo y atribución de intervenciones.
6. Consistency: nombres, fechas, objetos, lugares y hechos.

### Flujo editorial

- Ejecutar una pasada sobre un capítulo o manuscrito completo.
- Obtener hallazgos con ubicación, regla, explicación y nivel de confianza.
- Filtrar por categoría y severidad.
- Ignorar una regla para el proyecto o para una ocurrencia.
- Aplicar cambios solo con consentimiento.
- Comparar versiones y aceptar/rechazar modificaciones.
- Mantener comentarios anclados al contenido.

No se definirá una puntuación universal de calidad literaria.

## 5.5. Publish — Maquetación y publicación

### Capacidades

- Perfiles de salida reutilizables.
- Previsualización del documento.
- PDF para impresión y lectura.
- DOCX para entrega editorial.
- EPUB para lectura digital.
- Markdown, HTML, LaTeX y Fountain según el formato.
- Portada, preliminares, índice, notas al pie, imágenes, tablas y fuentes.
- Validación estructural antes de exportar.
- Comparación entre el contenido del proyecto y el documento exportado.

---

# 6. Requisitos funcionales

Los requisitos se identifican para permitir trazabilidad entre especificación, tareas, pruebas y releases.

## 6.1. Proyecto y manuscrito

| ID | Requisito | Prioridad |
|---|---|---|
| PRJ-001 | Crear un proyecto vacío o desde plantilla. | P0 |
| PRJ-002 | Abrir proyectos `.shks` existentes. | P0 |
| PRJ-003 | Importar `.shakes` y `.json` compatibles. | P0 |
| PRJ-004 | Conservar IDs estables al guardar y reabrir. | P0 |
| PRJ-005 | Mantener múltiples libros dentro de una saga/universo. | P1 |
| PRJ-006 | Permitir metadatos y configuración por proyecto. | P1 |
| PRJ-007 | Exportar un respaldo portable del proyecto. | P1 |
| PRJ-008 | Mostrar estado de guardado y errores de persistencia. | P0 |

## 6.2. Editor y experiencia

| ID | Requisito | Prioridad |
|---|---|---|
| WRT-001 | El editor debe abrirse sin un asistente obligatorio. | P0 |
| WRT-002 | Soportar layouts Focus, Draft, Research y Review. | P0 |
| WRT-003 | Permitir mostrar/ocultar y redimensionar paneles. | P1 |
| WRT-004 | Guardar layouts y preferencias de usuario. | P1 |
| WRT-005 | Mantener posición y selección al cambiar de panel. | P1 |
| WRT-006 | Capturar una idea desde cualquier espacio mediante atajo. | P1 |
| WRT-007 | Ofrecer sesiones de escritura con o sin objetivos. | P1 |
| WRT-008 | Mostrar métricas sin convertirlas en presión o gamificación obligatoria. | P1 |
| WRT-009 | Permitir modo sin subrayados y desactivar sugerencias. | P0 |
| WRT-010 | Mantener navegación por teclado en las tareas principales. | P0 |
| WRT-011 | Adaptar el espacio principal a tabletas y móviles. | P1 |
| WRT-012 | Respetar preferencias de contraste y movimiento reducido. | P1 |

## 6.3. Creatividad

| ID | Requisito | Prioridad |
|---|---|---|
| CRT-001 | Guardar ideas independientes de escenas y capítulos. | P1 |
| CRT-002 | Relacionar ideas entre sí y con entidades del proyecto. | P1 |
| CRT-003 | Convertir una idea en una entidad o pieza del manuscrito. | P1 |
| CRT-004 | Incluir ejercicios por tipo de escritura. | P1 |
| CRT-005 | Permitir generadores con campos bloqueables/restricciones. | P1 |
| CRT-006 | Mantener una biblioteca de plantillas y ejercicios. | P2 |
| CRT-007 | Crear moodboards con referencias locales. | P2 |
| CRT-008 | Ofrecer ejercicios contextuales sin cambiar el manuscrito. | P2 |

## 6.4. Worldbuilding y continuidad

| ID | Requisito | Prioridad |
|---|---|---|
| WRL-001 | Mantener fichas de personajes, lugares, objetos y facciones. | P0 |
| WRL-002 | Permitir campos personalizados en fichas. | P1 |
| WRL-003 | Registrar alias y nombres alternativos. | P1 |
| WRL-004 | Relacionar entidades mediante tipos de relación definidos. | P1 |
| WRL-005 | Detectar apariciones y referencias desde el manuscrito. | P1 |
| WRL-006 | Añadir metadatos opcionales por escena. | P1 |
| WRL-007 | Crear y seguir tramas/subtramas. | P1 |
| WRL-008 | Registrar acontecimientos cronológicos. | P1 |
| WRL-009 | Representar qué conoce cada personaje y cuándo. | P2 |
| WRL-010 | Generar hallazgos de continuidad con evidencia navegable. | P1 |
| WRL-011 | Permitir descartar, posponer o resolver advertencias. | P1 |
| WRL-012 | No modificar automáticamente hechos narrativos. | P0 |

## 6.5. Edición y revisión

| ID | Requisito | Prioridad |
|---|---|---|
| EDT-001 | Mantener una hoja de estilo por proyecto. | P1 |
| EDT-002 | Registrar grafías, alias, términos inventados y reglas editoriales. | P1 |
| EDT-003 | Ejecutar análisis por capítulo o proyecto. | P1 |
| EDT-004 | Mostrar explicación y ubicación de cada hallazgo. | P0 |
| EDT-005 | Permitir severidad configurable y falsos positivos ignorados. | P1 |
| EDT-006 | Mantener comentarios asociados a rangos de contenido. | P1 |
| EDT-007 | Comparar revisiones y aceptar/rechazar cambios. | P1 |
| EDT-008 | Preservar autor y fecha de cada cambio editorial cuando aplique. | P2 |
| EDT-009 | Permitir desactivar todo análisis durante la redacción. | P0 |

## 6.6. Publicación

| ID | Requisito | Prioridad |
|---|---|---|
| PUB-001 | Mantener exportación a los formatos existentes compatibles. | P0 |
| PUB-002 | Definir perfiles de publicación reutilizables. | P1 |
| PUB-003 | Validar estructura EPUB con herramientas externas. | P1 |
| PUB-004 | Validar fuentes, imágenes, enlaces y metadatos. | P1 |
| PUB-005 | Mostrar previsualización antes de exportar. | P0 |
| PUB-006 | Informar errores de exportación sin alterar el proyecto. | P0 |
| PUB-007 | Mantener perfiles especializados por formato de escritura. | P1 |

## 6.7. Extensibilidad

| ID | Requisito | Prioridad |
|---|---|---|
| EXT-001 | Validar manifiestos de plugin con esquema versionado. | P0 |
| EXT-002 | Separar plugins declarativos de plugins ejecutables. | P0 |
| EXT-003 | Aplicar permisos mínimos por plugin. | P0 |
| EXT-004 | No ejecutar JavaScript externo en el contexto principal. | P0 |
| EXT-005 | Mostrar permisos antes de instalar o habilitar una extensión. | P0 |
| EXT-006 | Mantener compatibilidad entre versiones de API. | P1 |
| EXT-007 | Permitir deshabilitar y desinstalar sin dejar datos huérfanos. | P1 |
| EXT-008 | Añadir firma/verificación de paquetes ejecutables. | P1 |

---

# 7. Arquitectura técnica

## 7.1. Estilo arquitectónico

Se adopta un **monolito modular con arquitectura por capas y puertos/adaptadores**.

No se utilizarán microservicios. Shakes es una aplicación local con un proceso de interfaz y un shell nativo. Separar el dominio en servicios de red aumentaría complejidad sin proporcionar una ventaja proporcional.

### Capas

1. **Presentation:** React, componentes, layouts, editor y navegación.
2. **Application:** casos de uso, comandos, consultas y coordinación de transacciones.
3. **Domain:** entidades, value objects, invariantes y reglas puras.
4. **Ports:** interfaces de persistencia, sistema de archivos, reloj, exportación y runtime.
5. **Infrastructure:** IndexedDB, Tauri FS, copias, exportadores, importadores y adaptadores.
6. **Platform:** APIs de escritorio y navegador.

### Dirección de dependencias

- Presentation puede depender de Application y de contratos UI.
- Application puede depender de Domain y Ports.
- Domain no depende de React, Tauri, IndexedDB ni TipTap.
- Infrastructure implementa Ports.
- Los plugins solo interactúan mediante la API pública del host.

## 7.2. Stack objetivo

| Área | Tecnología/decisión |
|---|---|
| UI | React 19 + TypeScript |
| Build | Vite |
| Desktop | Tauri 2 + Rust estable |
| Editor | TipTap / ProseMirror |
| Persistencia web | IndexedDB |
| Persistencia escritorio | Adaptador de archivos nativo mediante Tauri |
| Validación | Esquemas TypeScript y validación de runtime |
| Pruebas unitarias | Node test runner o runner ya adoptado en el repositorio |
| Pruebas E2E | Playwright |
| Formato proyecto | JSON `.shks` versionado |
| Paquetes comprimidos | Mantener `fflate` donde ya resulte útil; validar límites de descompresión |
| Spellcheck | Motor local actual, abstraído como servicio |

No se actualizarán versiones mayores de dependencias dentro de la misma tarea que migra arquitectura, salvo necesidad de seguridad o compatibilidad demostrada.

## 7.3. Límites de módulos

| Módulo | Responsabilidad | No debe hacer |
|---|---|---|
| `project` | Ciclo de vida del proyecto y metadatos | Renderizar UI o escribir directamente en disco |
| `manuscript` | Árbol, capítulos, escenas y contenido | Conocer IndexedDB o Tauri |
| `editor` | Integrar TipTap y extensiones editoriales | Ser la fuente de verdad del proyecto completo |
| `characters` | Fichas, identidades y arcos | Modificar HTML directamente |
| `world` | Lugares, objetos, facciones y reglas | Tener dependencias de componentes UI |
| `relations` | Grafo y tipos de relación | Resolver referencias mediante nombres no estables |
| `timeline` | Acontecimientos y calendarios | Asumir un único calendario universal |
| `plot` | Tramas, beats y apariciones | Modificar escenas sin comando explícito |
| `creativity` | Ideas, ejercicios y generadores | Insertar resultados automáticamente en el manuscrito |
| `editing` | Reglas, hallazgos y cambios sugeridos | Aplicar cambios sin aprobación |
| `publishing` | Perfiles, composición y exportación | Alterar el contenido fuente |
| `plugins` | Registro, permisos y ejecución | Acceder al estado interno de React |
| `persistence` | Guardado, recuperación y revisiones | Conocer componentes visuales |

## 7.4. Estado de aplicación

Se distinguen cuatro clases de estado:

### A. Estado del proyecto

Datos persistentes del escritor: manuscrito, entidades, relaciones, tramas, ideas y ajustes propios de la obra.

### B. Estado de sesión

Pestaña actual, selección, paneles abiertos, scroll, búsqueda y distribución actual. Se puede persistir en preferencias locales, pero no debe contaminar el contenido narrativo.

### C. Estado del editor

Selección ProseMirror, composición IME, transacciones no confirmadas, undo/redo inmediato y foco. Pertenece al editor y se sincroniza con el proyecto mediante comandos.

### D. Estado de infraestructura

Estado del guardado, archivo vinculado, conflictos, errores, migraciones y procesos de exportación.

No se debe mantener una segunda copia mutable e independiente del manuscrito dentro de componentes React.

## 7.5. Comandos, consultas y eventos

Las modificaciones al dominio se realizarán mediante comandos. Las lecturas complejas se expondrán mediante queries.

Ejemplos de comandos:

- `CreateProject`
- `RenameProject`
- `CreateManuscriptNode`
- `MoveManuscriptNode`
- `UpdateNodeContent`
- `CreateEntity`
- `UpdateEntity`
- `CreateRelation`
- `CreatePlotline`
- `AddIdea`
- `CreateRevision`
- `RestoreRevision`
- `ApplyEditorialChange`

Eventos de dominio:

- `ProjectCreated`
- `ProjectMigrated`
- `NodeCreated`
- `NodeMoved`
- `NodeContentUpdated`
- `EntityCreated`
- `RelationCreated`
- `IdeaCaptured`
- `RevisionCreated`
- `ExportCompleted`

Los eventos son notificaciones internas después de una operación confirmada; no reemplazan el modelo persistente.

---

# 8. Estructura de carpetas objetivo

La migración será gradual. No se moverán todos los archivos en un único cambio.

```text
src/
├── app/
│   ├── App.tsx
│   ├── AppShell.tsx
│   ├── WorkspaceRouter.tsx
│   ├── navigation/
│   ├── commands/
│   └── providers/
│
├── core/
│   ├── domain/
│   │   ├── project/
│   │   ├── manuscript/
│   │   ├── entity/
│   │   ├── relation/
│   │   ├── timeline/
│   │   ├── plot/
│   │   ├── idea/
│   │   ├── revision/
│   │   └── publishing/
│   ├── application/
│   │   ├── commands/
│   │   ├── queries/
│   │   ├── services/
│   │   └── events/
│   └── contracts/
│
├── features/
│   ├── write/
│   │   ├── components/
│   │   ├── layouts/
│   │   ├── hooks/
│   │   └── state/
│   ├── create/
│   ├── world/
│   ├── edit/
│   ├── publish/
│   ├── statistics/
│   └── project-home/
│
├── editor/
│   ├── extensions/
│   ├── nodes/
│   ├── marks/
│   ├── commands/
│   ├── serializers/
│   └── adapters/
│
├── infrastructure/
│   ├── persistence/
│   │   ├── indexeddb/
│   │   ├── filesystem/
│   │   ├── repositories/
│   │   └── migrations/
│   ├── backup/
│   ├── revisions/
│   ├── import/
│   ├── export/
│   ├── search/
│   ├── spellcheck/
│   └── platform/
│
├── plugins/
│   ├── api/
│   ├── manifest/
│   ├── permissions/
│   ├── registry/
│   ├── runtime/
│   └── packaging/
│
├── shared/
│   ├── components/
│   ├── hooks/
│   ├── accessibility/
│   ├── i18n/
│   ├── utilities/
│   └── types/
│
└── styles/

src-tauri/
├── capabilities/
├── permissions/
├── src/
│   ├── commands/
│   ├── filesystem/
│   ├── security/
│   └── lib.rs
└── tauri.conf.json

tests/
├── fixtures/
│   ├── projects/
│   ├── migrations/
│   ├── exports/
│   └── large-projects/
├── unit/
├── integration/
├── e2e/
├── accessibility/
├── performance/
└── recovery/

docs/
├── architecture/
│   ├── adr/
│   ├── diagrams/
│   └── contracts/
├── format-specifications/
├── plugin-sdk/
├── security/
└── contributing/
```

## 8.1. Reglas de organización

- Cada feature exporta una API pública mínima desde `index.ts`.
- No se permiten imports profundos hacia internals de otra feature.
- Los componentes visuales no ejecutan operaciones directas de persistencia.
- Las operaciones del dominio son funciones puras cuando sea viable.
- Los adaptadores nativos no se importan directamente desde el dominio.
- Cada módulo mantiene pruebas cercanas a su lógica o bajo `tests/` según convención uniforme.
- No crear carpetas vacías por anticipado: se crean cuando una responsabilidad real se migra.

---

# 9. Modelo de dominio y datos

## 9.1. Reglas generales

1. Todos los identificadores persistentes son UUID o IDs estables equivalentes; nunca índices de arrays.
2. Las fechas se guardan en ISO 8601 UTC cuando representen instantes; las fechas narrativas pueden ser fechas locales o calendarios ficticios.
3. El orden de nodos se representa explícitamente y no depende del orden incidental del objeto JSON.
4. Las referencias usan IDs, no nombres como clave primaria.
5. Los campos ampliables se alojan en espacios de extensión namespaced y validados.
6. El formato debe soportar migraciones con versiones de esquema enteras.
7. Se preservan datos desconocidos cuando no comprometan la integridad o seguridad.

## 9.2. Envelope del proyecto `.shks`

La estructura exacta debe ajustarse a los datos reales de 1.4.0 durante la etapa 0. El siguiente envelope es el contrato objetivo de 2.x; no debe implementarse como una sustitución directa sin un migrador y una prueba de compatibilidad.

```typescript
export interface ShakesProjectFile {
  format: "shakes-project";
  schemaVersion: number;
  appVersion: string;
  project: ProjectMetadata;
  settings: ProjectSettings;
  books: Book[];
  entities: Record<string, WorldEntity>;
  relations: Relation[];
  timelines: Timeline[];
  plotlines: Plotline[];
  ideas: Idea[];
  styleSheet: StyleSheet;
  assets: AssetDescriptor[];
  extensions: Record<string, unknown>;
}

export interface ProjectMetadata {
  id: string;
  title: string;
  author?: string;
  description?: string;
  language: string;
  createdAt: string;
  updatedAt: string;
  projectType: "book" | "series" | "universe" | "collection";
}

export interface ProjectSettings {
  writingFormat: string;
  defaultLayout: "focus" | "draft" | "research" | "review";
  autosaveEnabled: boolean;
  spellcheckEnabled: boolean;
  editorialSuggestionsEnabled: boolean;
  custom: Record<string, unknown>;
}
```

### Compatibilidad

- El lector debe reconocer el envelope antiguo antes de intentar parsear un modelo 2.x.
- Los migradores deben producir el nuevo modelo en memoria y validarlo antes de sustituir el archivo.
- El archivo original se conserva hasta confirmar la escritura de la versión migrada.
- La aplicación debe indicar al usuario cuándo un proyecto requiere una copia previa o una migración irreversible (no deseada para 2.0).

## 9.3. Manuscrito

Se conserva inicialmente el árbol de nodos existente, pero se formalizan tipos discriminados.

```typescript
export type ManuscriptNodeType =
  | "part"
  | "chapter"
  | "scene"
  | "poem"
  | "stanza"
  | "page"
  | "letter"
  | "entry"
  | "script-scene"
  | "sequence"
  | "panel"
  | "section";

export interface ManuscriptNode {
  id: string;
  type: ManuscriptNodeType;
  title: string;
  order: number;
  summary?: string;
  goal?: string;
  status?: "idea" | "planned" | "draft" | "revised" | "final";
  content: EditorDocument;
  metadata: SceneMetadata;
  children: ManuscriptNode[];
  extensions: Record<string, unknown>;
}

export interface EditorDocument {
  format: "prosemirror-json";
  schemaVersion: number;
  content: unknown;
}

export interface SceneMetadata {
  pointOfViewEntityId?: string;
  locationEntityId?: string;
  narrativeDate?: NarrativeDate;
  entityIds: string[];
  plotlineIds: string[];
  objective?: string;
  conflict?: string;
  outcome?: string;
  notes?: string;
  custom: Record<string, unknown>;
}

export interface NarrativeDate {
  calendarId?: string;
  value: string;
  precision: "instant" | "day" | "month" | "year" | "era" | "unknown";
}
```

`EditorDocument` define la dirección objetivo: JSON estructurado de ProseMirror/TipTap como formato canónico. La adopción se hará después de una prueba de conversión HTML → JSON → HTML y de un análisis de compatibilidad de todos los nodos y marks actuales.

Si la conversión no puede preservar contenido, se mantendrá temporalmente una representación legacy explícita en el nodo migrado; nunca se descartará HTML por no poder parsearse.

## 9.4. Entidades del universo

```typescript
export type WorldEntityType =
  | "character"
  | "location"
  | "object"
  | "faction"
  | "species"
  | "culture"
  | "concept";

export interface WorldEntity {
  id: string;
  type: WorldEntityType;
  name: string;
  aliases: string[];
  summary?: string;
  attributes: Record<string, unknown>;
  notes?: string;
  createdAt: string;
  updatedAt: string;
  extensions: Record<string, unknown>;
}
```

Las fichas personalizables usarán plantillas tipadas y campos JSON Schema o un subconjunto equivalente. La validación del esquema se realizará en runtime.

## 9.5. Relaciones

```typescript
export interface Relation {
  id: string;
  type: string;
  fromEntityId: string;
  toEntityId: string;
  direction: "directed" | "symmetric";
  inverseType?: string;
  validFrom?: NarrativeDate;
  validTo?: NarrativeDate;
  metadata: Record<string, unknown>;
}
```

Reglas:

- Una relación simétrica se presenta en ambos extremos, pero se almacena una sola vez como vínculo canónico.
- Una relación dirigida admite tipo inverso para visualización, por ejemplo `parent_of` y `child_of`.
- Los ciclos son válidos cuando el dominio los admite; no se deben impedir de forma global.
- Las referencias huérfanas se detectan en validación y migración.

## 9.6. Tramas y cronologías

```typescript
export interface Plotline {
  id: string;
  title: string;
  description?: string;
  type?: string;
  status: "planned" | "active" | "paused" | "resolved";
  entityIds: string[];
  beats: PlotBeat[];
}

export interface PlotBeat {
  id: string;
  manuscriptNodeId?: string;
  label: string;
  summary?: string;
  status: "planned" | "draft" | "completed";
  order: number;
}

export interface Timeline {
  id: string;
  title: string;
  calendarId?: string;
  events: TimelineEvent[];
}

export interface TimelineEvent {
  id: string;
  title: string;
  description?: string;
  date: NarrativeDate;
  entityIds: string[];
  manuscriptNodeIds: string[];
  order: number;
}
```

## 9.7. Ideas

```typescript
export interface Idea {
  id: string;
  title?: string;
  body: string;
  status: "inbox" | "exploring" | "ready" | "converted" | "archived";
  tags: string[];
  relatedIdeaIds: string[];
  linkedEntityIds: string[];
  linkedNodeIds: string[];
  createdAt: string;
  updatedAt: string;
}
```

## 9.8. Historial y comentarios

Las revisiones deben registrar:

- ID estable.
- Fecha.
- Origen (automática, manual, antes de migración, antes de una acción destructiva).
- Hash del contenido.
- Referencia al snapshot o delta.
- Nota opcional.
- Nodo o rango afectado cuando se trate de una revisión parcial.

Los comentarios deben anclarse a IDs de nodo y a una referencia estructurada de rango ProseMirror. Si el rango deja de existir tras una edición, deben conservarse como comentarios huérfanos con una opción para reanclarlos; no deben desaparecer silenciosamente.

## 9.9. Assets

Cada recurso visual o binario tendrá un descriptor:

```typescript
export interface AssetDescriptor {
  id: string;
  mediaType: string;
  fileName: string;
  byteLength: number;
  sha256?: string;
  storage: "embedded" | "managed" | "external";
  path?: string;
}
```

La estrategia física de almacenamiento debe validarse en la etapa 0 contra los assets ya existentes. La interfaz del dominio solo manejará IDs de recursos. No se debe cambiar el formato físico de los proyectos sin un migrador y pruebas de portabilidad.

## 9.10. Mapeo del formato 1.x al envelope 2.x

El migrador es una función pura: `migrar1a2(p: Project): ShakesProjectFile`. Detecta la versión 1.x porque falta `schemaVersion`.

| Campo 1.x | Campo 2.x | Regla |
|---|---|---|
| `book` (árbol `Node`) | `books[0]` o raíz del manuscrito | Depende de D1. Conservar `id`, `kind`, `title`, `children`. |
| `Node.content` (HTML) | `content: EditorDocument` | Convertir con el spike de 14.2. Si falla, guardar el HTML en `extensions.legacyHtml` del nodo. |
| `Node.summary`, `goal`, `status`, `date` | `summary`, `goal`, `status`, `metadata.narrativeDate` | `date` pasa a `NarrativeDate` solo si es ISO. Si no, `precision: "unknown"` y el texto va en `value`. |
| `Node.meta` | `ProjectMetadata` y `extensions.meta` | Conservar `cover`, `cw`, `ch`, `formato`. |
| `cards[]` | `entities` (por `id`) | `type` pasa tal cual. Los campos `age…trait` van a `attributes`. `alias` se separa por comas hacia `aliases[]`. |
| `Card.links[]` | `relations[]` | Crear un `Relation` por enlace. `label` pasa a `type`. Los pares recíprocos de `relations.ts` se funden en uno simétrico. |
| `Card.x`, `Card.y` | `extensions["shakes.map"]` | Posición del mapa. No es dato narrativo. |
| `versions[]` | Almacén de revisiones aparte (D3) | Salen del `.shks`. Cada versión conserva `id`, `at`, `label`, `auto`. El migrador las escribe en el almacén antes de quitarlas del archivo. Si la escritura falla, no migrar. |
| `log`, `dailyGoal`, `goal` | `settings.custom` | Sin cambio de significado. |
| `ext` | `extensions` | Conservar por `id` de plugin. No interpretar. |
| `lang`, `last` | `project.language`, `settings.custom.last` | — |

Reglas del migrador:

1. No modificar el archivo de origen.
2. Escribir primero la copia `*.1.x.bak` junto al original.
3. Validar el resultado con el esquema 2.x antes de reemplazar.
4. Cubrir con una prueba cada fila de la tabla.
5. Conservar cualquier campo desconocido en `extensions["legacy"]`.

---

# 10. Contratos internos

Los contratos son interfaces de TypeScript ubicadas en `core/contracts`. Deben representar capacidades, no implementaciones específicas.

## 10.1. Resultado de operaciones

```typescript
export type Result<T, E> =
  | { ok: true; value: T }
  | { ok: false; error: E };

export interface DomainError {
  code: string;
  message: string;
  details?: Record<string, unknown>;
}
```

## 10.2. Repositorios

```typescript
export interface ProjectRepository {
  load(projectId: string): Promise<Result<ShakesProjectFile, DomainError>>;
  save(
    project: ShakesProjectFile,
    options: SaveOptions
  ): Promise<Result<SaveReceipt, DomainError>>;
  create(project: ShakesProjectFile): Promise<Result<void, DomainError>>;
  exists(projectId: string): Promise<boolean>;
}

export interface SaveOptions {
  expectedRevision: number;
  expectedHash?: string;
  reason: "autosave" | "manual" | "migration" | "restore" | "export-preparation";
}

export interface SaveReceipt {
  projectId: string;
  revision: number;
  contentHash: string;
  savedAt: string;
  storageTarget: "indexeddb" | "filesystem" | "both";
}

export interface RevisionRepository {
  createSnapshot(input: RevisionInput): Promise<Result<Revision, DomainError>>;
  list(projectId: string, scope?: RevisionScope): Promise<Revision[]>;
  restore(revisionId: string): Promise<Result<RestoreReceipt, DomainError>>;
  prune(projectId: string, policy: RetentionPolicy): Promise<Result<PruneReceipt, DomainError>>;
}

export interface BackupService {
  createBackup(projectId: string, reason: BackupReason): Promise<Result<BackupReceipt, DomainError>>;
  verifyBackup(backupId: string): Promise<Result<BackupVerification, DomainError>>;
  restoreBackup(backupId: string): Promise<Result<RestoreReceipt, DomainError>>;
}
```

## 10.3. Servicios de infraestructura

```typescript
export interface FileSystemPort {
  readText(path: string): Promise<Result<string, DomainError>>;
  writeAtomic(path: string, contents: Uint8Array): Promise<Result<void, DomainError>>;
  stat(path: string): Promise<Result<FileMetadata, DomainError>>;
  exists(path: string): Promise<boolean>;
  chooseOpenFile(extensions: string[]): Promise<string | null>;
  chooseSaveFile(defaultName: string, extensions: string[]): Promise<string | null>;
}

export interface ClockPort {
  now(): string;
}

export interface IdGeneratorPort {
  newId(): string;
}

export interface HashPort {
  sha256(bytes: Uint8Array): Promise<string>;
}
```

No se debe exigir que un navegador implemente todas las capacidades de escritorio. Cada plataforma declara las capacidades disponibles y la UI adapta las acciones.

## 10.4. Commands y queries

```typescript
export interface Command<TResult = void> {
  type: string;
  payload: unknown;
}

export interface CommandBus {
  execute<TResult>(command: Command<TResult>): Promise<Result<TResult, DomainError>>;
}

export interface QueryBus {
  query<TResult>(query: Query<TResult>): Promise<Result<TResult, DomainError>>;
}

export interface Query<TResult = unknown> {
  type: string;
  payload: unknown;
}
```

En implementaciones concretas se recomienda usar unions discriminadas para tener exhaustividad de tipos. No se debe utilizar `unknown` en los contratos públicos definitivos si el tipo específico es conocido.

### Ejemplo de comandos discriminados

```typescript
export type ManuscriptCommand =
  | {
      type: "manuscript.node.create";
      payload: {
        parentId: string;
        nodeType: ManuscriptNodeType;
        title: string;
      };
    }
  | {
      type: "manuscript.node.move";
      payload: {
        nodeId: string;
        newParentId: string;
        newOrder: number;
      };
    }
  | {
      type: "manuscript.content.update";
      payload: {
        nodeId: string;
        content: EditorDocument;
        expectedNodeRevision: number;
      };
    };
```

## 10.5. Contrato de exportadores

```typescript
export interface Exporter<TOptions = unknown> {
  id: string;
  version: string;
  supportedFormats: string[];
  validate(
    project: ShakesProjectFile,
    options: TOptions
  ): Promise<ExportValidationResult>;
  export(
    project: ShakesProjectFile,
    options: TOptions
  ): Promise<Result<ExportArtifact[], DomainError>>;
}

export interface ExportArtifact {
  fileName: string;
  mediaType: string;
  bytes: Uint8Array;
}

export interface ExportValidationResult {
  valid: boolean;
  errors: ExportIssue[];
  warnings: ExportIssue[];
}
```

## 10.6. Contrato de formatos

```typescript
export interface WritingFormatPack {
  id: string;
  version: string;
  displayName: string;
  structure: FormatStructureDefinition;
  nodeLabels: Record<string, string>;
  editorProfile: string;
  metadataSchema: Record<string, unknown>;
  supportedExporters: string[];
  capabilities: string[];
}
```

Los Format Packs declarativos no pueden ejecutar código arbitrario. Las extensiones de editor requeridas deben ser capabilities provistas por la aplicación o extensiones ejecutables autorizadas mediante el runtime de plugins.

## 10.7. Contrato de hallazgos editoriales

```typescript
export interface EditorialFinding {
  id: string;
  ruleId: string;
  category: "language" | "style" | "narrative" | "character" | "dialogue" | "consistency";
  severity: "info" | "suggestion" | "warning" | "error";
  confidence: number;
  message: string;
  explanation: string;
  nodeId: string;
  range?: { from: number; to: number };
  suggestedReplacement?: string;
  canAutoApply: boolean;
}
```

La propiedad `confidence` debe describir la confianza del detector, no la calidad literaria de la obra.

---

# 11. Persistencia, guardado y recuperación

## 11.1. Objetivos

- Ninguna edición confirmada debe depender únicamente de un evento `beforeunload`.
- Los errores de disco no deben descartarse silenciosamente.
- El usuario debe poder continuar trabajando si la escritura al archivo vinculado falla, manteniendo una copia local recuperable.
- Los conflictos externos deben detectarse antes de sobrescribir.
- Las migraciones deben ser reversibles mediante una copia previa.

## 11.2. Estados del autoguardado

```text
CLEAN
  └─ cambio ─> DIRTY
                 └─ debounce ─> SCHEDULED
                                  └─ comenzar ─> SAVING
                                                   ├─ éxito ─> CLEAN
                                                   ├─ conflicto ─> CONFLICT
                                                   └─ error ─> ERROR
```

### Política propuesta

- Debounce inicial: 500–800 ms después de la última edición.
- Tiempo máximo sin persistir cambios: 3 segundos, incluso si se continúa escribiendo.
- Guardar primero el estado recuperable local cuando la plataforma lo permita.
- Guardar después en el archivo vinculado.
- Serializar las escrituras para evitar condiciones de carrera.
- Cada solicitud incluye `expectedRevision` o hash para detectar actualizaciones concurrentes.
- Al cerrar, cambiar de proyecto o ejecutar una acción destructiva, solicitar un flush explícito.
- Si el guardado falla, mostrar un estado persistente y permitir reintentar.

Los tiempos son valores iniciales configurables para el benchmark, no un sustituto de la medición.

## 11.3. Escritura atómica

El adaptador de escritorio deberá implementar, cuando la plataforma lo permita:

1. Serializar el proyecto a bytes.
2. Validar el resultado.
3. Escribir a un archivo temporal en el mismo volumen/directorio.
4. Vaciar buffers y sincronizar el contenido cuando la API lo soporte.
5. Verificar tamaño/hash.
6. Reemplazar el archivo destino mediante una operación segura.
7. Confirmar la operación al servicio de persistencia.

Si el reemplazo no puede realizarse de manera atómica en una plataforma, el adaptador debe usar una estrategia documentada con backup previo y recuperación.

## 11.4. Conflictos externos

El servicio comprobará metadatos y hash del archivo antes de sobrescribir.

Estados:

- `NO_CONFLICT`: el archivo no ha cambiado externamente.
- `EXTERNAL_CHANGE`: el archivo cambió desde la última lectura.
- `MISSING_FILE`: el archivo vinculado ya no existe.
- `PERMISSION_DENIED`: no se puede escribir.
- `LOCKED_OR_BUSY`: el archivo está ocupado.

Opciones del usuario:

- Recargar archivo externo.
- Guardar la versión actual con otro nombre.
- Comparar y resolver manualmente.
- Mantener la copia local recuperable y posponer la escritura.

No se debe reemplazar automáticamente una versión externa que no se haya leído.

## 11.5. Snapshots y retención

Recomendación inicial de retención configurable:

- Últimos 20 snapshots automáticos recientes.
- 14 snapshots diarios.
- 8 snapshots semanales.
- 6 snapshots mensuales.
- Snapshots manuales conservados hasta que el usuario los elimine.
- Snapshot obligatorio antes de migración, restauración o reemplazo destructivo.

El sistema puede consolidar snapshots antiguos o compactar deltas siempre que se mantenga un punto de restauración verificable.

## 11.6. Estrategia de versionado

Fase inicial:

- Snapshot JSON completo para revisiones manuales y eventos importantes.
- Hash SHA-256 para detectar integridad y deduplicación.
- Delta por nodo para cambios frecuentes, solo tras benchmark.

No se debe implementar un sistema complejo de CRDT o event sourcing como requisito de 2.0. La aplicación es inicialmente de un solo escritor y local-first; un modelo de revisiones sencillo, verificable y recuperable es preferible.

## 11.7. Recuperación

Al iniciar:

1. Detectar si existe una sesión anterior no finalizada.
2. Comparar la revisión guardada con el último estado recuperable.
3. Verificar el hash del snapshot.
4. Mostrar una opción de recuperar, inspeccionar o descartar.
5. Antes de restaurar, crear un snapshot del estado actual.

---

# 12. Arquitectura de seguridad

## 12.1. Modelo de amenazas

Shakes maneja manuscritos privados. Debe protegerlos frente a:

- Plugins maliciosos o comprometidos.
- Proyectos importados malformados.
- Archivos con HTML o contenido activo.
- Paquetes comprimidos excesivamente grandes o maliciosos.
- Acceso accidental de módulos a archivos que no necesitan.
- Actualizaciones o plugins sustituidos.
- Filtración de contenido mediante solicitudes de red.
- Corrupción o pérdida de datos.

## 12.2. Clasificación de confianza

| Componente | Nivel de confianza | Tratamiento |
|---|---|---|
| Código core compilado con la aplicación | Confiable | Revisión, CI y firma de releases. |
| Plugins declarativos validados | Datos no confiables | Esquemas, límites y sanitización. |
| Plugins ejecutables de terceros | No confiables | Runtime aislado y permisos mínimos. |
| Proyecto importado | No confiable | Validación, límites, sanitización y migración. |
| HTML de manuscrito/importación | No confiable | Parseo con schema permitido; nunca ejecutar. |
| Recursos externos | No confiables | No cargar automáticamente sin consentimiento. |

## 12.3. Runtime de plugins

**Decisión:** no se ejecutará código JavaScript de terceros mediante `eval`, `new Function`, `Function` o mecanismos equivalentes en el contexto principal.

El runtime objetivo será WebAssembly con una ABI de host limitada. La implementación del runtime debe evaluarse para escritorio y navegador durante la etapa de seguridad.

Características obligatorias:

- Sin acceso implícito al sistema de archivos.
- Sin acceso implícito a red.
- Sin acceso al objeto `window`, DOM, React, TipTap o stores internos.
- Sin acceso general al proyecto.
- APIs de host explícitas por capacidad.
- Memoria, tiempo de ejecución y tamaño de respuesta limitados.
- Terminación y reinicio de instancia.
- Validación de entradas y salidas.
- Compatibilidad de ABI versionada.

WebAssembly no debe considerarse seguro automáticamente: la seguridad depende de las funciones importadas, límites de recursos y validación del host.

### Transición

- Los plugins declarativos (temas, estructuras, plantillas) se mantienen.
- Los plugins oficiales ejecutables actuales se descargan con versión y SHA-256 fijados en la app (D2). Se ejecutan como código de confianza y se migran progresivamente a APIs del host. El hash protege contra cambios en GitHub, no contra un plugin oficial defectuoso.
- Los plugins externos con JavaScript arbitrario se deshabilitan como ejecución automática hasta disponer del runtime aislado.
- No se afirmará que una confirmación de instalación constituye un sandbox.

## 12.4. Permisos Tauri

- Aplicar el principio de mínimo privilegio.
- No conceder acceso global al filesystem si basta con archivos seleccionados.
- Separar permisos de lectura, escritura, diálogo de archivos y apertura de enlaces.
- Evitar comandos nativos genéricos que acepten rutas arbitrarias sin validación.
- Documentar cada permiso en `src-tauri/capabilities/`.
- Probar que un módulo de UI no puede invocar comandos no autorizados.

## 12.5. Content Security Policy

La CSP deberá ser explícita y restrictiva.

Directrices:

- `default-src` limitado al origen de la aplicación.
- `object-src 'none'`.
- `base-uri 'none'`.
- `frame-src` deshabilitado salvo necesidad verificada.
- `connect-src` limitado a orígenes documentados y estrictamente necesarios.
- Evitar `unsafe-eval`.
- Evitar `unsafe-inline` cuando sea viable mediante hashes/nonces.
- Revisar worker, font, image y asset sources usados por Vite/Tauri.

La política final debe probarse en builds reales de Windows, macOS y PWA. No copiar una CSP genérica que rompa TipTap, fuentes o workers.

## 12.6. Seguridad de importación

- Validar extensión y contenido real del archivo.
- Limitar tamaño total, profundidad, número de nodos y número de assets.
- Limitar ratio de descompresión al abrir paquetes comprimidos.
- Rechazar rutas absolutas y traversal (`../`).
- No interpretar rutas como comandos.
- Sanitizar HTML y permitir únicamente nodos/atributos definidos por el editor.
- No ejecutar scripts, SVG activos ni URLs `javascript:`.
- No descargar imágenes o recursos externos automáticamente.
- Migrar en memoria antes de reemplazar datos persistidos.
- Ofrecer error de validación con ubicación y causa.

## 12.7. Privacidad

- Sin telemetría por defecto.
- Sin envío del manuscrito a servicios externos.
- Comprobación de actualizaciones y descarga de plugins solo mediante acción explícita o ajuste informado.
- Los diccionarios remotos deben indicar qué se descarga; nunca deben transmitir el texto del manuscrito.
- Toda futura integración de IA debe mostrar proveedor, contenido compartido y alcance antes de enviar datos.

---

# 13. Sistema de plugins

## 13.1. Categorías

1. **Declarative packs:** temas, estructuras, plantillas, ejercicios, diccionarios y perfiles.
2. **Official tools:** módulos mantenidos junto con Shakes y sujetos al mismo proceso de revisión.
3. **Sandboxed extensions:** extensiones de terceros ejecutadas en runtime limitado.

## 13.2. Manifiesto objetivo

```typescript
export interface ShakesPluginManifest {
  manifestVersion: 1;
  id: string;
  name: string;
  version: string;
  description: string;
  publisher: string;
  runtime: "declarative" | "wasm";
  entrypoint?: string;
  apiVersion: string;
  compatibility: {
    minHostVersion: string;
    maxHostVersion?: string;
  };
  capabilities: PluginCapability[];
  integrity?: {
    algorithm: "sha256";
    digest: string;
  };
}

export type PluginCapability =
  | "project.read"
  | "cards.read"
  | "cards.create"
  | "cards.update"
  | "scenes.read"
  | "scenes.create"
  | "scenes.update"
  | "editor.insert"
  | "notes.create"
  | "export.create";
```

## 13.3. Permisos

- Denegados por defecto.
- La instalación muestra los permisos solicitados.
- El usuario puede rechazar permisos opcionales.
- Los permisos se pueden revocar posteriormente.
- El plugin solo recibe una capability handle; nunca el store completo.
- Los permisos de modificación deben distinguir create/update/delete.
- No se ofrecerá un permiso genérico `project.write` en el SDK público salvo necesidad excepcional y justificada.

## 13.4. API del host

```typescript
export interface PluginHostApi {
  getManifest(): PluginRuntimeManifest;
  query(request: PluginQuery): Promise<PluginResponse>;
  execute(request: PluginCommand): Promise<PluginResponse>;
  notify(event: PluginNotification): void;
}

export interface PluginResponse<T = unknown> {
  ok: boolean;
  value?: T;
  error?: {
    code: string;
    message: string;
  };
}
```

Cada operación se valida contra los permisos concedidos, el schema de datos, las cuotas y el estado del proyecto.

## 13.5. Ciclo de vida

1. Descubrir paquete.
2. Descargar o importar.
3. Verificar integridad.
4. Validar manifiesto.
5. Comprobar compatibilidad.
6. Mostrar permisos.
7. Instalar deshabilitado o habilitado según elección.
8. Inicializar runtime.
9. Registrar comandos, paneles o exportadores autorizados.
10. Deshabilitar, revocar o desinstalar con limpieza de datos.

## 13.6. Marketplace

No forma parte del alcance de Shakes 2.0. La arquitectura deberá permitir un catálogo futuro, pero no se construirá una tienda hasta disponer de:

- Runtime aislado.
- Proceso de firma/verificación.
- Política de moderación y retiro.
- Versionado de API.
- Revisión de seguridad.
- Canal de reportes.

---

# 14. Editor y formatos de escritura

## 14.1. TipTap como motor

Se mantiene TipTap/ProseMirror.

El editor no debe convertirse en el modelo de dominio completo. Será una herramienta de edición cuya salida se transforma en comandos de actualización del nodo correspondiente.

## 14.2. Documento canónico

La dirección propuesta es guardar JSON de ProseMirror como contenido canónico.

Antes de migrar:

1. Inventariar nodos, marks y atributos actuales.
2. Crear fixtures HTML representativos.
3. Convertir HTML a JSON.
4. Convertir JSON a HTML.
5. Comparar estructura, texto y formato.
6. Probar undo/redo y edición posterior.
7. Preservar HTML original si hay contenido no convertible.

## 14.3. Extensiones del editor

Se agrupan por responsabilidad:

- Formato básico: headings, paragraphs, lists, marks.
- Escritura: focus, writing markers, scene separators.
- Narrativa: entity references, comments, scene metadata markers.
- Guion: scene heading, character cue, dialogue, parenthetical, transition.
- Poesía: line break, stanza, poem metadata.
- Cómic: page, panel, caption, balloon, sound effect.
- Audio/teatro: speaker, cue, direction, sound/music cue.

Cada extensión debe tener:

- Schema estable.
- Serializador/deserializador.
- Accesibilidad y atajos documentados.
- Pruebas de edición.
- Compatibilidad con exportadores.

## 14.4. Format Packs

Un Format Pack define etiquetas, estructura, metadatos y exportadores. No debe contener lógica arbitraria.

| Pack | Funciones especializadas |
|---|---|
| Narrative | capítulos, escenas, POV, tramas, apariciones y arcos. |
| Poetry | versos, estrofas, saltos, métrica y disposición de página. |
| Screenplay | encabezados, personajes, diálogos, acotaciones, transiciones y Fountain. |
| Theatre | actos, escenas, personajes, acotaciones y parlamentos. |
| Comic/Graphic novel | páginas, viñetas, cartelas, bocadillos y onomatopeyas. |
| Audio/Podcast | escenas, voces, locución, efectos y música. |
| Essay/Non-fiction | secciones, citas, notas, fuentes y bibliografía. |
| Blog/Articles | títulos, entradillas, secciones, enlaces y metadatos. |
| Diary | entradas fechadas y orden cronológico. |
| Epistolary | cartas, remitente, destinatario, fecha y asunto. |

## 14.5. Experiencia de escritura

- Las sugerencias ortográficas pueden ocultarse globalmente o durante una sesión.
- No activar revisiones narrativas mientras se escribe salvo petición expresa.
- Paneles contextuales no deben cambiar el foco del editor automáticamente.
- Las acciones deben mantener la posición del cursor siempre que sea posible.
- Las operaciones sobre contenido deben ser transacciones de ProseMirror.
- Los elementos específicos de formato deben tener navegación por teclado equivalente a controles estándar.

---

# 15. Búsqueda, continuidad e inteligencia narrativa

## 15.1. Índice local

La búsqueda indexará:

- Texto del manuscrito.
- Títulos y resúmenes.
- Nombres y alias.
- Notas.
- Ideas.
- Tramas.
- Acontecimientos.
- Hoja de estilo.

Cada resultado incluirá tipo, ruta navegable, fragmento de contexto y nodo de origen.

El índice es una proyección derivada; el contenido canónico permanece en el proyecto.

## 15.2. Menciones y alias

- Cada entidad puede registrar aliases.
- La coincidencia no debe depender solo de igualdad literal.
- Los detectores ofrecen coincidencias probables para confirmar.
- Evitar asignar referencias automáticas ambiguas.
- Mantener exclusiones por contexto o por proyecto.
- Las menciones se recalculan incrementalmente cuando cambia el nodo.

## 15.3. Metadatos de escena

Campos iniciales opcionales:

- POV.
- Ubicación.
- Fecha narrativa.
- Personajes presentes.
- Tramas involucradas.
- Objetivo.
- Conflicto.
- Resultado.
- Estado editorial.
- Notas privadas.

## 15.4. Continuity Engine

El motor se construye como conjunto de reglas independientes.

### Reglas iniciales

| Regla | Descripción | Tipo |
|---|---|---|
| CON-001 | Referencia a entidad no existente. | Error de datos |
| CON-002 | Nombre propio con variantes sospechosas. | Sugerencia |
| CON-003 | Personaje situado en dos lugares incompatibles según metadatos. | Advertencia |
| CON-004 | Personaje conoce un secreto antes de un evento revelador. | Advertencia |
| CON-005 | Objeto marcado simultáneamente en ubicaciones incompatibles. | Advertencia |
| CON-006 | Edad/fecha contradice datos explícitos del personaje. | Advertencia |
| CON-007 | Trama marcada como abierta y sin actividad reciente. | Información |
| CON-008 | Escena referencia POV o entidad eliminada. | Error de referencia |

No todas las reglas se pueden automatizar con certeza. Cuando la información no sea suficiente, el sistema debe indicar “posible inconsistencia” y no presentarla como hecho.

## 15.5. Knowledge Matrix

Permite registrar, para una entidad y un acontecimiento/secret, si un personaje:

- Lo conoce.
- Lo desconoce.
- Lo sospecha.
- Lo oculta.
- Lo interpreta incorrectamente.

Las transiciones deben poder asociarse a escenas o acontecimientos. La matriz ayuda a planificar, pero no infiere automáticamente la verdad narrativa.

## 15.6. Rendimiento

- Reindexar solo el nodo modificado cuando sea posible.
- Ejecutar análisis costosos en Web Worker o worker nativo.
- Cancelar tareas obsoletas.
- Mostrar progreso para análisis de manuscritos grandes.
- Cachear resultados según hash de contenido y versión de regla.

---

# 16. Importación, exportación y publicación

## 16.1. Pipeline común

```text
Source
  -> Detect format
  -> Parse
  -> Validate
  -> Normalize
  -> Map to domain
  -> Preview
  -> Confirm
  -> Persist
```

La exportación seguirá el camino inverso:

```text
Project snapshot
  -> Validate
  -> Select profile
  -> Build output model
  -> Serialize
  -> Verify artifact
  -> Save or share
```

## 16.2. Importadores

Formatos prioritarios:

- `.shks`, `.shakes`, `.json` compatibles.
- DOCX.
- Markdown.
- Texto plano.

Reglas:

- No destruir el proyecto de destino al importar.
- Mostrar una vista previa de estructura.
- Identificar elementos no compatibles.
- Permitir elegir importación como proyecto nuevo o como contenido dentro de uno existente.
- Mantener una copia del material original durante el proceso.

## 16.3. Exportadores

| Formato | Validación |
|---|---|
| DOCX | Abrir con parser independiente; comprobar secciones, estilos, comentarios y contenido esperado. |
| EPUB | Validar paquete, navegación, metadata, spine, recursos y enlaces. |
| PDF | Comprobar generación, páginas, fuentes, imágenes, márgenes y contenido. |
| Fountain | Comparar estructura de escenas, cues y diálogos. |
| Markdown | Verificar jerarquía, enlaces, listas y saltos. |
| HTML | Sanitización y estructura válida. |
| LaTeX | Verificar escaping y estructura generada. |

## 16.4. Preflight de publicación

Antes de exportar, mostrar:

- Campos de metadatos faltantes.
- Imágenes ausentes.
- Enlaces rotos.
- Referencias internas inválidas.
- Fuentes o símbolos no compatibles.
- Capítulos sin título cuando el perfil lo exige.
- Índice incompleto.
- Elementos que el formato de salida no puede representar.

Los problemas se clasifican como error, advertencia o información. El usuario decide si continúa cuando sea seguro.

---

# 17. Experiencia multiplataforma

## 17.1. Escritorio

Plataformas objetivo actuales:

- Windows 10/11.
- macOS Intel y Apple Silicon, según las capacidades de Tauri y el pipeline de build.

La prioridad es aprovechar paneles configurables, atajos, diálogos nativos y acceso a archivos.

## 17.2. Web/PWA

- Debe abrir proyectos locales del navegador.
- Debe funcionar offline después de la instalación/cache inicial.
- Debe informar de las limitaciones de acceso a carpetas según navegador.
- No prometer sincronización entre navegadores si no existe.
- Debe mantener las funciones principales de escritura, fichas y exportación soportadas.

## 17.3. Móvil y tableta

La experiencia móvil 2.0 se centrará en:

- Leer manuscritos.
- Escribir y editar escenas.
- Capturar ideas.
- Consultar fichas.
- Añadir notas.
- Registrar sesiones.

Las vistas de maquetación compleja y gestión avanzada de plugins pueden permanecer optimizadas para escritorio.

## 17.4. Sincronización futura

No se implementa en 2.0. Para una fase posterior, evaluar:

- Carpetas sincronizadas elegidas por el usuario.
- Detección de conflictos con revisión manual.
- Cifrado en tránsito y reposo.
- Sincronización por cambios y no por sobrescritura ciega.
- Exportación/backup independiente del proveedor.

La colaboración en tiempo real requeriría una decisión separada sobre OT/CRDT y no debe introducirse de forma incidental.

---

# 18. Calidad, pruebas y observabilidad

## 18.1. Pirámide de pruebas

1. Unitarias: dominio, validadores, migradores y reglas.
2. Integración: repositorios, guardado, plugins, editor y exportadores.
3. E2E: escenarios reales en navegador y escritorio.
4. Accesibilidad: teclado, lectores de pantalla y contraste.
5. Rendimiento: proyectos de referencia.
6. Recuperación: cierre inesperado, disco lleno, corrupción y conflicto.
7. Seguridad: inputs maliciosos, permisos y paquetes de plugins.

## 18.2. Fixtures obligatorios

Crear proyectos representativos:

- Novela de 100.000 palabras.
- Saga con 10 libros.
- Proyecto con 500 personajes/entidades.
- Cronología con 2.000 eventos.
- Manuscrito con varios formatos de nodo.
- Proyecto con imágenes y notas al pie.
- Proyecto con historial de revisiones grande.
- Proyectos legacy de cada versión soportada.
- Proyecto deliberadamente malformado para pruebas negativas.

Los tamaños son objetivos de prueba y deben ajustarse si las mediciones reales indican otros umbrales.

## 18.3. Metas no funcionales iniciales

Las siguientes son metas de ingeniería que deberán medirse en máquinas de referencia y revisarse tras la primera ronda de benchmarks.

| ID | Objetivo |
|---|---|
| NFR-001 | La entrada de texto común no debe producir bloqueos visibles; objetivo p95 de interacción inferior a 50 ms en la máquina de referencia. |
| NFR-002 | El autoguardado debe iniciar tras el debounce y mantener un límite de flush configurado. |
| NFR-003 | Abrir el proyecto de referencia de 100.000 palabras debe completarse en menos de 5 s en la máquina de referencia acordada. |
| NFR-004 | El usuario debe poder recuperar la última revisión persistida tras cierre inesperado. |
| NFR-005 | Las operaciones de análisis de gran tamaño no deben bloquear la entrada de texto. |
| NFR-006 | Las pantallas principales deben cumplir WCAG 2.2 AA en lo aplicable. |
| NFR-007 | Todos los flujos esenciales deben funcionar sin red. |
| NFR-008 | No se transmite contenido del manuscrito sin consentimiento explícito. |
| NFR-009 | Los importadores deben aplicar límites de tamaño y estructura. |
| NFR-010 | Los exportadores deben tener fixtures de regresión. |

## 18.4. Telemetría y logs

- No incluir telemetría remota por defecto.
- Logs locales sin contenido del manuscrito salvo que el usuario adjunte voluntariamente un reporte.
- Redactar rutas sensibles y nombres de proyectos en logs compartibles.
- Registrar códigos de error, versión, plataforma y operación fallida.
- Permitir generar un diagnóstico que el usuario inspeccione antes de compartir.

## 18.5. CI/CD

Pipeline mínimo por pull request:

1. Instalación reproducible con lockfile.
2. TypeScript check.
3. Lint/format si está configurado.
4. Tests unitarios.
5. Tests de integración.
6. Build web.
7. Build Tauri en runners de Windows y macOS según cambios.
8. Tests E2E en navegador.
9. Validación de fixtures legacy.
10. Análisis de dependencias y artefactos.

Las releases deben producir artefactos reproducibles, changelog y notas de migración.

---

# 19. ADRs — decisiones de arquitectura

Cada ADR registra contexto, decisión, consecuencias y alternativas rechazadas. Los ADR siguientes son las decisiones propuestas para 2.0; deben ratificarse en la etapa 0.

## ADR-001 — Monolito modular en lugar de microservicios

**Estado:** Aceptado (propuesto)

**Contexto:** Shakes es una aplicación local-first sin backend obligatorio. Microservicios añadirían red, despliegue y sincronización a un problema que se resuelve mejor dentro del proceso de la aplicación.

**Decisión:** Mantener una aplicación cliente Tauri/React y separar el dominio por módulos internos.

**Consecuencias:** Menor complejidad operativa, límites internos claros y facilidad para testear. El equipo debe evitar acoplamiento entre features.

**Alternativas rechazadas:** microservicios, backend obligatorio, arquitectura distribuida.

## ADR-002 — Mantener React, TypeScript, Tauri 2 y TipTap

**Estado:** Aceptado (propuesto)

**Contexto:** El stack actual ya proporciona multiplataforma, editor estructurado, tipado y shell nativo.

**Decisión:** Evolucionar el stack actual sin reescritura.

**Consecuencias:** La inversión se concentra en producto, arquitectura y calidad. Las actualizaciones mayores se hacen de forma aislada.

**Alternativas rechazadas:** reescritura completa en Rust, cambio de framework UI o editor sin una limitación medida.

## ADR-003 — Mantener `.shks` JSON y versionarlo explícitamente

**Estado:** Aceptado (propuesto)

**Contexto:** `.shks` es un formato abierto y los proyectos existentes son JSON.

**Decisión:** Conservar `.shks` como formato principal y añadir envelope versionado con migraciones. Los formatos legacy siguen siendo legibles.

**Consecuencias:** Mayor portabilidad y migración gradual. El diseño de assets debe respetar compatibilidad.

**Alternativas rechazadas:** reemplazar inmediatamente `.shks` por una base binaria opaca o un archivo ZIP incompatible.

## ADR-004 — JSON ProseMirror como contenido canónico futuro

**Estado:** Propuesto, condicionado a spike de compatibilidad

**Contexto:** HTML como fuente principal complica referencias estructuradas, comentarios, serialización y formatos específicos.

**Decisión:** Evaluar y adoptar JSON ProseMirror como formato canónico si la conversión preserva el contenido y las extensiones existentes. Mantener fallback legacy cuando no se pueda convertir.

**Consecuencias:** Más estructura y validación; requiere pruebas exhaustivas de importación/exportación.

**Alternativas rechazadas:** migración inmediata sin fixture coverage; guardar solo HTML a largo plazo.

## ADR-005 — Local-first sin cuenta obligatoria

**Estado:** Aceptado (propuesto)

**Contexto:** El valor de Shakes incluye privacidad, trabajo offline y propiedad del manuscrito.

**Decisión:** Las funciones nucleares se ejecutan localmente y no requieren cuenta.

**Consecuencias:** Debe manejarse la portabilidad y la persistencia en cada plataforma. La nube futura será opcional.

**Alternativas rechazadas:** autenticación o servidor obligatorios.

## ADR-006 — Puertos y adaptadores para persistencia y sistema de archivos

**Estado:** Aceptado (propuesto)

**Contexto:** El producto tiene almacenamiento web y escritorio con capacidades diferentes.

**Decisión:** Domain/Application dependen de interfaces; IndexedDB y Tauri FS implementan adaptadores.

**Consecuencias:** Más contratos y pruebas; menor acoplamiento con plataformas.

**Alternativas rechazadas:** llamar APIs de Tauri o IndexedDB desde componentes y dominio.

## ADR-007 — Comandos para mutaciones del dominio

**Estado:** Aceptado (propuesto)

**Contexto:** Múltiples vistas y plugins necesitan modificar los mismos datos.

**Decisión:** Todas las mutaciones pasan por casos de uso/comandos tipados con validación e invariantes.

**Consecuencias:** Trazabilidad, eventos y pruebas centrales. Debe evitarse un bus genérico excesivo.

**Alternativas rechazadas:** modificar objetos compartidos directamente desde cada componente.

## ADR-008 — Prohibir ejecución de plugins externos en el contexto principal

**Estado:** Aceptado (propuesto)

**Contexto:** JavaScript dinámico en el contexto de la aplicación no es sandbox; limitar `require` no aísla el proceso.

**Decisión:** Solo datos declarativos pueden ser interpretados directamente. Plugins ejecutables de terceros usarán runtime aislado y capacidades explícitas. Mientras no esté disponible, se deshabilita la ejecución de terceros.

**Consecuencias:** Reduce superficie de ataque; requiere diseñar ABI, runtime y migrar plugins oficiales.

**Alternativas rechazadas:** `new Function`, `eval`, iframe sin modelo de permisos, confianza basada solo en confirmación de instalación.

## ADR-009 — WebAssembly como candidato para runtime de plugins

**Estado:** Propuesto, sujeto a spike multiplataforma

**Contexto:** Se necesita un entorno portátil donde el host controle cada capacidad.

**Decisión:** Diseñar la API del plugin sin acoplarla a runtime; evaluar WebAssembly con imports limitados, memoria y ejecución acotadas.

**Consecuencias:** Aislamiento mejor definido y ABI estable; requiere validar disponibilidad y rendimiento en escritorio y navegador.

**Alternativas rechazadas:** ejecutar módulos de terceros con acceso general a JS, DOM o filesystem.

## ADR-010 — Format Packs declarativos

**Estado:** Aceptado (propuesto)

**Contexto:** Shakes soporta múltiples tipos de obra. Las diferencias no deben dispersarse en condicionales globales.

**Decisión:** Definir perfiles declarativos versionados para estructura, etiquetas, metadatos y exportadores.

**Consecuencias:** Agregar formatos será más seguro y predecible; funciones especiales requieren capabilities oficiales.

**Alternativas rechazadas:** crear una aplicación distinta por formato; permitir código arbitrario dentro de plantillas.

## ADR-011 — No implementar sincronización en 2.0

**Estado:** Aceptado (propuesto)

**Contexto:** La sincronización implica conflictos, identidad, cifrado, recuperación y posiblemente colaboración.

**Decisión:** Consolidar guardado local y portabilidad primero. Diseñar interfaces preparadas, pero no construir sincronización remota en 2.0.

**Consecuencias:** Menos riesgo y enfoque en confiabilidad.

**Alternativas rechazadas:** sync parcial que sobrescriba archivos o requiera nube.

## ADR-012 — No incorporar IA generativa como dependencia

**Estado:** Aceptado (propuesto)

**Contexto:** La creatividad debe permanecer bajo el control del escritor y las funciones principales deben operar offline.

**Decisión:** Generadores deterministas, plantillas, ejercicios y reglas locales serán el baseline. Integraciones de IA futuras serán opt-in.

**Consecuencias:** Privacidad y funcionamiento offline. Algunas capacidades generativas serán menos amplias que servicios remotos.

**Alternativas rechazadas:** enviar manuscritos a un proveedor por defecto o bloquear funciones sin IA.

## ADR-013 — Revisión explicable y no destructiva

**Estado:** Aceptado (propuesto)

**Contexto:** Las reglas estilísticas pueden producir falsos positivos y la calidad literaria es subjetiva.

**Decisión:** Los analizadores emiten hallazgos con evidencia, explicación y confianza. El usuario acepta o ignora cambios.

**Consecuencias:** Más transparencia y menos automatización ciega.

**Alternativas rechazadas:** puntuación única de calidad o reescritura automática.

## ADR-014 — Playwright para E2E

**Estado:** Aceptado (propuesto)

**Contexto:** Las pruebas unitarias y jsdom no cubren adecuadamente navegación, edición, diálogos nativos ni renderizado real.

**Decisión:** Añadir E2E en navegador y pruebas nativas complementarias para flujos específicos de Tauri.

**Consecuencias:** CI más lento pero mayor confianza en los flujos principales.

**Alternativas rechazadas:** depender exclusivamente de tests unitarios y jsdom.

## ADR-015 — Conservar el árbol `Node` como modelo de obras

**Estado:** Aceptado (D1, 2026-12-19)

**Contexto:** El código anida universo, saga, libro, parte y capítulo en un solo árbol (V2). Toda la UI, los exportadores y los plugins lo usan.

**Decisión:** Mantener el árbol. Añadir `schemaVersion`, `id` estables y metadatos de escena sin cambiar la forma del árbol.

**Consecuencias:** La migración es pequeña y los plugins actuales siguen válidos. `books[]` queda como vista derivada.

**Alternativas rechazadas:** reemplazar el árbol por `books[]` en 2.0.

---

# 20. Roadmap de implementación

El roadmap está pensado para desarrollo incremental, con releases pequeñas y criterios de salida verificables. Las duraciones son estimaciones iniciales para planificación y deben ajustarse después de la etapa 0 y los benchmarks.

## 20.1. 1.5 — Foundation & Reliability

**Objetivo:** proteger proyectos, formalizar contratos y preparar la migración.

Paquetes de trabajo:

- FND-01: inventario técnico de módulos y dependencias.
- FND-02: fixtures legacy y pruebas de lectura/escritura.
- FND-03: mapa de amenazas y permisos.
- FND-04: separación de repositorios y servicios.
- FND-05: envelope de proyecto versionado.
- FND-06: migraciones puras y transaccionales.
- FND-07: servicio de guardado con estado explícito.
- FND-08: snapshots, backups y retención.
- FND-09: revisión CSP y capacidades Tauri.
- FND-10: CI y pruebas de recuperación.

**Salida:** se puede actualizar un proyecto antiguo, escribir, cerrar, reabrir y recuperar sin pérdida silenciosa.

## 20.2. 1.6 — Writing Experience

**Objetivo:** centrar el producto en una experiencia de escritura superior.

Paquetes:

- WRT-01: AppShell y navegación por espacios.
- WRT-02: layout engine configurable.
- WRT-03: Focus/Draft/Research/Review.
- WRT-04: Idea Inbox y captura global.
- WRT-05: sesiones de escritura.
- WRT-06: panel contextual.
- WRT-07: persistencia de posición y layout.
- WRT-08: accesibilidad de editor y navegación.
- WRT-09: responsive desktop/tablet/mobile.

**Salida:** un usuario puede pasar de escribir a consultar contexto o capturar una idea sin perder posición ni foco de forma involuntaria.

## 20.3. 1.7 — Story Intelligence

**Objetivo:** conectar manuscrito, universo y estructura narrativa.

Paquetes:

- STO-01: Scene Metadata.
- STO-02: referencias y aliases.
- STO-03: backlinks y apariciones.
- STO-04: plantillas de fichas.
- STO-05: Story Threads.
- STO-06: cronologías conectadas.
- STO-07: Knowledge Matrix.
- STO-08: reglas iniciales de continuidad.
- STO-09: visualización de hallazgos y resolución.

**Salida:** el autor puede localizar referencias y revisar inconsistencias con evidencia.

## 20.4. 1.8 — Creative & Editorial Studio

**Objetivo:** mejorar exploración, escritura y revisión.

Paquetes:

- CRT-01: Idea Garden.
- CRT-02: ejercicios por formato.
- CRT-03: contextual inspiration.
- CRT-04: relaciones entre ideas.
- EDT-01: Style Sheet.
- EDT-02: reglas editoriales versionadas.
- EDT-03: hallazgos por pasadas.
- EDT-04: comentarios anclados.
- EDT-05: control de cambios mejorado.

**Salida:** las ideas se convierten en componentes del proyecto y las revisiones pueden aceptarse/rechazarse con trazabilidad.

## 20.5. 1.9 — Publishing Studio

**Objetivo:** garantizar resultados de publicación más previsibles.

Paquetes:

- PUB-01: perfiles de publicación.
- PUB-02: preflight.
- PUB-03: validación EPUB.
- PUB-04: validación DOCX.
- PUB-05: validación PDF.
- PUB-06: mejoras de importación.
- PUB-07: perfiles por Format Pack.
- PUB-08: regresión visual y estructural.

**Salida:** los exportadores principales tienen pruebas automáticas y los problemas se detectan antes de publicar.

## 20.6. 2.0.0 — Consolidación

**Objetivo:** publicar una versión coherente, documentada y estable.

- Completar migraciones soportadas.
- Consolidar módulos y API internas.
- Habilitar runtime aislado para extensiones que hayan pasado pruebas; si no está listo, mantener solo plugins declarativos y oficiales confiables.
- Completar documentación del formato `.shks`.
- Completar documentación del Plugin SDK inicial.
- Estabilizar accesibilidad, rendimiento y recuperación.
- Publicar notas de migración y compatibilidad.
- Congelar cambios disruptivos durante el ciclo de release.

## 20.7. Después de 2.0

- Plugin catalog/marketplace.
- Sincronización opcional/autohospedada.
- Colaboración en tiempo real.
- Mobile Companion ampliado.
- Integraciones de IA opt-in.
- Ecosistema público de Format Packs y exportadores.

---

# 21. Criterios de aceptación por versión

## 21.1. Release 1.5

- [ ] Todos los fixtures legacy soportados abren correctamente.
- [ ] La migración produce un proyecto válido y versionado.
- [ ] Una migración interrumpida no destruye el archivo original.
- [ ] Guardado local y guardado en archivo muestran estados inequívocos.
- [ ] Las escrituras concurrentes se serializan.
- [ ] Se detectan cambios externos antes de sobrescribir.
- [ ] Existe al menos una ruta de recuperación tras cierre inesperado.
- [ ] Se ejecuta una copia previa a operaciones destructivas.
- [ ] La CSP ya no utiliza una configuración permisiva sin justificación.
- [ ] Se documentan las capacidades Tauri.
- [ ] Plugins declarativos se validan con esquema.
- [ ] El código ejecutable de terceros no se ejecuta en el contexto principal.

## 21.2. Release 1.6

- [ ] Existen layouts Focus, Draft, Research y Review.
- [ ] El usuario puede personalizar paneles sin perder el contenido.
- [ ] Cambiar de layout conserva el estado del editor cuando sea posible.
- [ ] Se puede capturar una idea desde cualquier espacio mediante atajo.
- [ ] Las ideas quedan guardadas incluso si no se clasifican.
- [ ] Se pueden iniciar sesiones sin objetivo obligatorio.
- [ ] El editor permite escribir sin sugerencias ni subrayados.
- [ ] Los flujos de teclado principales están documentados y probados.
- [ ] El espacio Write funciona en tabletas y móviles en las tareas incluidas.
- [ ] Se prueba con al menos tres perfiles de escritores distintos.

## 21.3. Release 1.7

- [ ] Una escena puede contener metadatos opcionales.
- [ ] Los personajes pueden tener aliases.
- [ ] Las menciones se enlazan a IDs estables.
- [ ] Las coincidencias ambiguas requieren confirmación.
- [ ] Las tramas conectan beats y escenas.
- [ ] Los acontecimientos pueden vincular entidades y escenas.
- [ ] La Knowledge Matrix permite registrar conocimiento por personaje.
- [ ] Las reglas de continuidad muestran evidencia navegable.
- [ ] Cada hallazgo puede ignorarse, posponerse o resolverse.
- [ ] El análisis no bloquea la escritura.

## 21.4. Release 1.8

- [ ] Idea Inbox y Idea Garden son persistentes.
- [ ] Una idea puede convertirse en una escena o entidad sin copiar manualmente todo el texto.
- [ ] Hay ejercicios diferenciados por formatos principales.
- [ ] La Style Sheet admite nombres, alias y términos inventados.
- [ ] Los hallazgos editoriales explican la regla aplicada.
- [ ] Las sugerencias pueden desactivarse por categoría.
- [ ] Se pueden aceptar/rechazar cambios sin destruir el original.
- [ ] Comentarios huérfanos permanecen recuperables.

## 21.5. Release 1.9

- [ ] Existen perfiles de salida reutilizables.
- [ ] EPUB pasa validación estructural.
- [ ] DOCX mantiene estilos y contenido esperado.
- [ ] PDF conserva tipografías y recursos según el perfil.
- [ ] La preflight muestra problemas antes de exportar.
- [ ] Un error de exportación no modifica el proyecto.
- [ ] Los formatos especializados tienen fixtures de regresión.

## 21.6. Release 2.0.0

- [ ] Todas las capacidades P0 definidas están implementadas.
- [ ] No existen migraciones automáticas sin backup verificable.
- [ ] Los proyectos soportados de 1.x pueden abrirse o migrarse con resultado explícito.
- [ ] El formato de proyecto 2.x está documentado.
- [ ] Los módulos principales respetan límites de dependencia.
- [ ] Las extensiones no confiables no acceden directamente a stores ni filesystem.
- [ ] Los flujos esenciales funcionan offline.
- [ ] El usuario puede exportar su contenido sin depender de Shakes.
- [ ] La suite E2E cubre crear, escribir, guardar, reabrir, revisar y exportar.
- [ ] Se ejecutan pruebas en Windows, macOS y navegador objetivo.
- [ ] Existe una guía de recuperación, migración y solución de problemas.
- [ ] No hay errores críticos o pérdida de datos conocida abierta al release.

---

# 22. Plan de trabajo inicial: etapa 0 y etapa 1

## 22.1. Etapa 0 — Descubrimiento y estabilización

**Objetivo:** convertir la línea base del repositorio en una especificación comprobada antes de modificar estructuras importantes.

### Tareas

| ID | Tarea | Entregable |
|---|---|---|
| S0-01 | Fijar commit base de `develop` y tag de referencia. | Registro de baseline. |
| S0-02 | Inventariar módulos y dependencias reales. | Mapa de dependencias. |
| S0-03 | Ejecutar tests y builds actuales. | Informe de CI baseline. |
| S0-04 | Inventariar los campos de proyectos `.shks`. | Esquema legacy documentado. |
| S0-05 | Crear fixtures legacy de libros reales anonimizados. | Corpus de compatibilidad. |
| S0-06 | Inventariar nodos/marks de TipTap y HTML. | Esquema de contenido. |
| S0-07 | Auditar plugins y comandos Tauri. | Threat model y permisos. |
| S0-08 | Medir rendimiento de proyecto pequeño/medio/grande. | Benchmarks iniciales. |
| S0-09 | Mapear flujos de UX actuales. | Diagrama de interacción. |
| S0-10 | Validar problemas con escritores. | Informe de pruebas de usabilidad. |

### Salidas obligatorias

- `docs/architecture/current-state.md`
- `docs/architecture/domain-map.md`
- `docs/architecture/data-format-1.x.md`
- `docs/security/threat-model.md`
- `docs/architecture/performance-baseline.md`
- `docs/ux/writing-workspace-research.md`
- `tests/fixtures/projects/`

### Pendientes diferidos (decisión 2026-12-19)

La etapa 0 se cierra sin estos puntos. Se completan antes del release 2.0.0.

| ID | Pendiente | Bloquea |
|---|---|---|
| S0-05 | Corpus de proyectos `.shks` reales anonimizados. | Prueba final del migrador (etapa 1, paquete B). |
| S0-10 | Pruebas de usabilidad con 3 escritores (protocolo en `docs/ux/writing-workspace-research.md`). | Criterios del release 1.6. |
| S0-03 | Builds de Tauri en Windows y macOS. | Cierre de la etapa 1. |
| S0-08 | Medir apertura en la interfaz y en macOS. | NFR-003. |

### Criterios de cierre

- `npm test`, `npx tsc --noEmit` y builds de plataformas soportadas tienen un resultado de referencia.
- Se conoce el esquema real de `.shks` 1.4.0.
- Se identificaron todos los plugins que ejecutan código.
- Cada capability de Tauri está inventariada.
- Se conoce la estructura de nodos y marks del editor.
- Se registraron al menos tres tareas de usabilidad observadas con escritores.

## 22.2. Etapa 1 — Foundation & Reliability

**Objetivo:** construir las bases de Shakes 2.0 sin cambiar todavía de forma sustancial la UX.

### Sprint/paquete A — contratos y arquitectura

- Crear `core/domain`, `core/application` y `core/contracts`.
- Extraer interfaces de repositorios.
- Extraer operaciones del árbol a un módulo de dominio formal.
- Añadir tests de invariantes.
- Mantener adaptadores existentes detrás de contratos.

### Sprint/paquete B — formato y migraciones

- Especificar envelope 2.x.
- Implementar lector 1.x.
- Implementar migrador puro.
- Añadir validación post-migración.
- Preservar datos desconocidos compatibles.
- Guardar copia del original antes de persistir la migración.

### Sprint/paquete C — guardado y recuperación

- Definir estados del guardado.
- Centralizar serialización de escrituras.
- Implementar detección de conflictos por hash/revisión.
- Implementar escritura atómica donde se soporte.
- Crear snapshots y retención.
- Añadir recuperación de sesión.

### Sprint/paquete D — seguridad de plugins

- Clasificar plugins actuales.
- Validar manifiestos.
- Separar ejecución de datos declarativos.
- Retirar `new Function` para código no confiable.
- Restringir CSP y capabilities Tauri.
- Definir ABI del runtime.
- Probar un plugin de referencia en sandbox antes de habilitar extensiones de terceros.

### Criterios de cierre de etapa 1

- Proyectos legacy conservados.
- Migraciones con backups.
- Guardado y recuperación probados.
- Conflictos externos no sobrescriben cambios silenciosamente.
- Ningún plugin externo ejecuta código dentro del contexto principal.
- El proyecto compila y pasa pruebas en plataformas objetivo.

---

# 23. Riesgos y mitigaciones

| Riesgo | Impacto | Mitigación |
|---|---|---|
| Migración de HTML a JSON pierde formato | Crítico | Spike, fixtures, fallback legacy y comparación automática. |
| Cambios de arquitectura interrumpen features existentes | Alto | Migración por módulo, adaptadores temporales y feature flags. |
| Plugin malicioso accede al manuscrito | Crítico | Runtime aislado, capacidades mínimas y sin ejecución JS de terceros en host. |
| Guardado atómico difiere por sistema operativo | Alto | Adaptadores por plataforma y pruebas específicas. |
| Modelo de datos demasiado complejo | Alto | Mantener árbol, añadir relaciones gradualmente y evitar event sourcing. |
| Continuity Engine produce falsos positivos | Medio | Explicar evidencias, umbrales y posibilidad de ignorar. |
| Workspace se vuelve visualmente saturado | Alto | Progressive disclosure, layouts y test de usabilidad. |
| Se acumulan funcionalidades sin uso | Alto | Métricas locales voluntarias y entrevistas. |
| Marketplace aumenta mantenimiento y riesgo | Alto | Posponer hasta madurez de SDK y seguridad. |
| Sincronización introduce conflictos de datos | Crítico | No incluirla en 2.0. |
| Exportadores divergen del manuscrito | Alto | Fixtures, validadores y pruebas de regresión. |
| Rendimiento degrada con proyectos grandes | Alto | Benchmarks, indexación incremental y workers. |

---

# 24. Métricas de éxito

Las métricas deben medir la utilidad del producto, no presionar al escritor para producir más.

## 24.1. Flujo de escritura

- Tiempo desde abrir una obra hasta poder escribir.
- Número de pasos para empezar un proyecto.
- Frecuencia de pérdida involuntaria de foco al cambiar de herramienta.
- Éxito de sesiones de escritura, con objetivos opcionales.

## 24.2. Fiabilidad

- Número de errores de guardado.
- Número de conflictos detectados y resueltos.
- Éxito de restauración de snapshots.
- Proyectos abiertos/migrados correctamente.
- Incidentes de pérdida de datos.

## 24.3. Descubribilidad

- Tiempo para encontrar una función.
- Funciones que los usuarios no descubren.
- Abandono de tareas de importación/exportación.
- Uso de atajos y búsqueda de comandos.

## 24.4. Calidad

- Rendimiento en fixtures de referencia.
- Errores de exportación por formato.
- Hallazgos editoriales aceptados/ignorados (solo local y opcional).
- Problemas de accesibilidad encontrados en auditorías.

No se deben enviar estadísticas del manuscrito a un servicio remoto por defecto. Cualquier recopilación para investigación deberá ser voluntaria y claramente explicada.

---

# 25. Definition of Done

Una tarea no se considera terminada hasta cumplir lo que corresponda:

- [ ] Cumple el requisito funcional asociado.
- [ ] Tiene tipos y contratos definidos.
- [ ] No rompe límites de arquitectura.
- [ ] Incluye pruebas unitarias o de integración apropiadas.
- [ ] Incluye pruebas E2E si afecta un flujo de usuario.
- [ ] Tiene estados de carga, vacío, éxito y error.
- [ ] Es accesible por teclado en las acciones principales.
- [ ] Respeta el tema claro/oscuro y el diseño responsive.
- [ ] No introduce llamadas de red no documentadas.
- [ ] No expone datos del manuscrito a plugins o servicios sin permiso.
- [ ] Actualiza documentación y changelog.
- [ ] Incluye migración cuando cambia el modelo persistido.
- [ ] Incluye pruebas de compatibilidad con fixtures legacy si corresponde.
- [ ] Se ha probado en las plataformas afectadas.

---

# 26. Glosario

| Término | Definición |
|---|---|
| Project | Unidad de trabajo que contiene uno o varios libros/obras y sus datos asociados. |
| Manuscript | Árbol estructurado de piezas de escritura. |
| Node | Unidad del árbol: capítulo, escena, poema, página, entrada, etc. |
| Entity | Elemento del universo narrativo: personaje, lugar, objeto, facción, etc. |
| Relation | Vínculo tipado entre dos entidades. |
| Plotline | Trama o subtrama con beats y escenas asociadas. |
| Timeline | Secuencia de acontecimientos bajo un calendario. |
| Idea | Captura creativa independiente o relacionada con una obra. |
| Revision | Snapshot o delta recuperable de una versión del proyecto o nodo. |
| Format Pack | Configuración declarativa para un tipo de escritura. |
| Plugin | Extensión instalable con manifiesto, capacidades y runtime definido. |
| Capability | Permiso limitado que el host concede a una extensión. |
| Local-first | El almacenamiento y las operaciones principales se realizan localmente. |
| PWA | Aplicación web instalable con capacidades offline sujetas al navegador. |
| Preflight | Validación previa a una exportación o publicación. |
| Continuity Finding | Advertencia o posible contradicción narrativa detectada por una regla. |

---

# 27. Referencias

## Repositorio y documentación del proyecto

1. Repositorio Shakes: <https://github.com/iamjuaness/Shakes>
2. README de la rama `develop`: <https://github.com/iamjuaness/Shakes/blob/develop/README.md>
3. Changelog: <https://github.com/iamjuaness/Shakes/blob/develop/CHANGELOG.md>
4. `package.json`: <https://github.com/iamjuaness/Shakes/blob/develop/package.json>
5. Investigación previa del proyecto: <https://github.com/iamjuaness/Shakes/blob/develop/INVESTIGACION.md>
6. Mejoras y roadmap previo: <https://github.com/iamjuaness/Shakes/blob/develop/MEJORAS.md>
7. Documentación pública: <https://iamjuaness.github.io/Shakes/>

## Referencias técnicas

- Tauri: <https://v2.tauri.app/>
- Tauri security/capabilities: <https://v2.tauri.app/security/>
- ProseMirror guide: <https://prosemirror.net/docs/guide/>
- TipTap documentation: <https://tiptap.dev/docs>
- IndexedDB API: <https://developer.mozilla.org/docs/Web/API/IndexedDB_API>
- WebAssembly: <https://webassembly.org/>
- WebAssembly System Interface: <https://wasi.dev/>
- Playwright: <https://playwright.dev/docs/intro>
- WCAG 2.2: <https://www.w3.org/TR/WCAG22/>
- EPUB specifications: <https://www.w3.org/publishing/epub3/>
- EPUBCheck: <https://github.com/w3c/epubcheck>

---

## Nota final de implementación

Esta especificación define la arquitectura y el resultado objetivo de Shakes 2.0, pero no autoriza una reescritura masiva. La implementación debe comenzar con la etapa 0: fijar el commit real, ejecutar las pruebas existentes, inventariar el formato `.shks` y confirmar los hallazgos de seguridad y persistencia.

La regla de evolución será: **primero proteger el trabajo, después mejorar el flujo de escritura y finalmente ampliar la inteligencia narrativa y el ecosistema**.
