# Flujo de trabajo con GitHub

Este documento explica cómo se cambia el código de Shakes. Sigue estos pasos en cada cambio.

## Ramas

| Rama | Uso |
|---|---|
| `master` | Código estable y publicado. Solo recibe pull requests desde `develop` (o `hotfix/*`). |
| `develop` | Rama por defecto. Integra todo el trabajo. |
| `feat/<tema>`, `fix/<tema>`, `docs/<tema>`, `chore/<tema>` | Ramas de trabajo. Salen de `develop`. |

**Advertencia:** No hagas commit directo ni force push a `master` ni a `develop`.

## Ciclo de un cambio

1. Actualiza `develop`: `git checkout develop` y `git pull`.
2. Crea la rama de trabajo: `git checkout -b feat/<tema>`.
3. Haz commits pequeños. Un commit por función o corrección.
4. Ejecuta las pruebas: `npx tsc --noEmit` y `npm test`.
5. Sube la rama: `git push -u origin feat/<tema>`.
6. Abre un pull request hacia `develop`: `gh pr create --base develop`.
7. Espera el CI: `gh pr checks <número> --watch`.
8. Si el CI pasa, fusiona con merge commit y borra la rama: `gh pr merge <número> --merge --delete-branch`.

Una rama puede reunir varias funciones relacionadas. Haz un commit por función. Abre un solo pull request al final.

## Mensajes de commit

Usa Conventional Commits: `feat:`, `fix:`, `docs:`, `chore:`, `refactor:`, `test:`. Añade el área entre paréntesis: `feat(idiomas): ...`.

Escribe el mensaje con frases cortas. Una frase explica una sola cosa. Usa voz activa.

## Versiones y publicación

1. Sube la versión en `package.json`, `package-lock.json`, `src-tauri/Cargo.toml`, `src-tauri/Cargo.lock` y `src-tauri/tauri.conf.json`. Las cinco deben coincidir.
2. Escribe la sección de la versión en `CHANGELOG.md`.
3. Incluye ese cambio en el último pull request de la etapa.
4. Cuando `develop` esté listo, abre un pull request de `develop` hacia `master`.
5. Al llegar a `master`, el CI crea la etiqueta `vX.Y.Z` y publica la release.

**Precaución:** No crees la etiqueta antes de fusionar. La etiqueta debe apuntar al commit de `master`.

## Reglas del repositorio

Configura estas reglas una sola vez en *Settings → Rules → Rulesets*, para `master` y `develop`:

- Exigir pull request (0 aprobaciones si trabaja una sola persona).
- Exigir los checks del CI.
- Bloquear force push y borrado de la rama.

En *Settings → General*, pon `develop` como rama por defecto.
