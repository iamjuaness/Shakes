# Firma del instalador de Windows con SignPath

Un instalador sin firma digital hace saltar SmartScreen («editor desconocido») y algunos antivirus que funcionan por
aprendizaje automático. [SignPath Foundation](https://signpath.org) firma gratis proyectos de código abierto con un
certificado propio. El flujo `Build` ya está preparado: cuando hay configuración, firma el `.exe` antes de publicar la
release. Sin configuración, publica el instalador sin firmar, como hasta ahora.

## Qué ya está hecho en el repositorio

- **Flujo de compilación** (`.github/workflows/build.yml`, job `windows`). Solo cuando se va a publicar una release:
  1. Sube el instalador sin firmar como artefacto.
  2. Pide la firma con `signpath/github-action-submit-signing-request` y espera hasta una hora a la aprobación manual.
  3. Sustituye el `.exe` por el firmado.
  4. Rehace su `.sig` del actualizador, porque la firma cambia los bytes del archivo.
- **Configuración de artefacto** para pegar en SignPath: `.signpath/artifact-configuration.xml`.
- **Política de firma de código** (*Code signing policy*) que SignPath Foundation exige publicar en la página principal: está en el README y en la web.

## Lo que tienes que hacer tú (una vez)

1. **Pedir el alta** en <https://signpath.org/apply>. SignPath revisa el proyecto y decide; no hay plazo fijo.
   Requisitos:
   - licencia OSI sin licencia comercial dual (GPL-3.0 sirve);
   - sin código propietario;
   - proyecto mantenido y ya publicado;
   - política de firma visible.
2. **Activar la verificación en dos pasos (MFA)** en GitHub y en SignPath. Es obligatoria para todo el equipo.
3. **Configurar en SignPath**, una vez aceptado:
   - Crea el proyecto con el slug `Shakes`.
   - Crea la configuración de artefacto con el slug `instalador` y pega el contenido de `.signpath/artifact-configuration.xml`.
   - Usa la política de firma `release-signing`, la que da SignPath Foundation. Cada firma la aprueba a mano un aprobador.
   - Añade el conector de GitHub (*Trusted Build Systems → GitHub*) y enlázalo al proyecto.
4. **Configurar en GitHub** (*Settings → Secrets and variables → Actions*):
   - Secreto `SIGNPATH_API_TOKEN`: el token de API de un usuario de SignPath con permiso para enviar peticiones de firma.
   - Variable `SIGNPATH_ORGANIZATION_ID`: el ID de la organización en SignPath.
   - Si usaste otros slugs, añade también las variables `SIGNPATH_PROJECT_SLUG`, `SIGNPATH_POLICY_SLUG` y `SIGNPATH_ARTIFACT_SLUG`.

## Cómo es una release con firma

1. Fusionas en `develop` un pull request con la versión nueva.
2. El job `windows` compila y se queda esperando en «Firmar con SignPath».
3. SignPath te avisa. Revisa la petición y apruébala.
4. El job sigue: el instalador firmado pasa por VirusTotal y se publica.
5. Si no apruebas en una hora, el job falla y la release no se publica. Vuelve a lanzar el job.

## Si SignPath rechaza la firma por los metadatos

SignPath Foundation exige que el nombre y la versión del producto del `.exe` coincidan con la configuración. Si la
versión del instalador viene con cuatro cifras (`1.1.0.0`), cambia `product-version="${version}"` por
`product-version="${version}.0"` en la configuración de artefacto.
