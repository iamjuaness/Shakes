# Flujo de trabajo con GitHub

Este documento explica cómo se cambia el código de Shakes. Sigue estos pasos en cada cambio.

## Ramas

| Rama | Uso |
|---|---|
| `develop` | Rama por defecto. Integra todo el trabajo y publica las versiones. |
| `master` | Rama antigua. Está protegida y el CI no la usa. No la uses. |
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
4. Fusiona ese pull request en `develop`.
5. Al llegar a `develop` una versión sin etiqueta, el CI crea la etiqueta `vX.Y.Z` y publica la release.

**Precaución:** La fusión del paso 4 publica la versión. La app la ofrece entonces a todos los usuarios.

**Precaución:** No crees la etiqueta a mano antes de fusionar. El CI la crea sobre el commit de `develop`.

## Reglas del repositorio

Estas reglas ya existen (*Settings → Rules → Rulesets*, `protect-develop` y `protect-master`):

- Exigir pull request (0 aprobaciones si trabaja una sola persona).
- Exigir los checks del CI: `windows` y `macos`.
- Bloquear force push y borrado de la rama.

`develop` es la rama por defecto.
