# Análisis en VirusTotal

Cada release pasa por [VirusTotal](https://www.virustotal.com) antes de publicarse. Unos 70 antivirus revisan el
instalador de Windows (`.exe`) y el de Mac (`.dmg`). Lo hace `scripts/virustotal.mjs` en el job `release` de
`.github/workflows/build.yml`.

- **0 detecciones**: ✅ se publica.
- **Detecciones por aprendizaje automático o heurística** (por ejemplo `Wacatac.B!ml`, `grayware_confidence_60%` o un simple `Unsafe`): ⚠️ se publica igual. Son los falsos positivos típicos de una app nueva sin firma digital. La tabla muestra cada motor y su resultado.
- **3 o más detecciones con una firma concreta** (una familia de malware con nombre): ❌ la release **no** se publica. Revisa los informes en el log del job.

Para reducir los falsos positivos, firma el instalador: ver [`firma.md`](firma.md).

La tabla con el resultado y el enlace a cada informe se añade al final de las notas de la release y al resumen del
job en GitHub Actions.

## Activarlo (una sola vez)

1. Crea una cuenta gratuita en [virustotal.com](https://www.virustotal.com/gui/join-us).
2. Copia tu clave en *Perfil → API key*.
3. En GitHub: *Settings → Secrets and variables → Actions → New repository secret*.
   Nombre: `VT_API_KEY`. Valor: la clave.

Sin el secreto el paso se salta y la release se publica sin análisis.

La API gratuita permite 4 consultas por minuto, así que el análisis tarda unos minutos por archivo.

## Probarlo en local

```powershell
$env:VT_API_KEY = "tu-clave"; node scripts/virustotal.mjs notas.md ruta\al\Shakes_1.1.0_x64-setup.exe
```
