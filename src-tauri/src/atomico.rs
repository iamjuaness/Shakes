// Escritura atómica de cualquier archivo (texto, PDF, Word, EPUB): un fallo o un corte a mitad nunca deja un archivo a medias (spec 11.3).
use std::borrow::Cow;
use std::fs::{self, File};
use std::io::{self, Write};
use std::path::{Component, Path, PathBuf};
use tauri::ipc::{InvokeBody, Request};
use tauri::{AppHandle, Runtime};
use tauri_plugin_fs::FsExt;

fn volcar(tmp: &Path, datos: &[u8]) -> io::Result<()> {
    let mut f = File::create(tmp)?;
    f.write_all(datos)?;
    f.sync_all() // el contenido está en disco antes de reemplazar el destino
}

/// Escribe `datos` en un temporal de la misma carpeta, lo sincroniza y lo renombra sobre `destino`.
/// Si algo falla, borra el temporal y el destino queda como estaba.
pub fn escribir(destino: &Path, datos: impl AsRef<[u8]>) -> io::Result<()> {
    let nombre = destino.file_name().ok_or_else(|| io::Error::new(io::ErrorKind::InvalidInput, "la ruta no tiene nombre de archivo"))?;
    // On macOS a rename replaces a file that is read-only. The person protected it: the write must fail, as on Windows.
    if fs::metadata(destino).is_ok_and(|m| m.permissions().readonly()) {
        return Err(io::Error::new(io::ErrorKind::PermissionDenied, "el archivo es de solo lectura"));
    }
    let tmp = destino.with_file_name(format!(".{}.tmp", nombre.to_string_lossy()));
    let r = volcar(&tmp, datos.as_ref()).and_then(|_| fs::rename(&tmp, destino));
    if r.is_err() {
        let _ = fs::remove_file(&tmp);
        return r;
    }
    // En Unix hay que sincronizar también la carpeta. En Windows abrir una carpeta falla y se ignora.
    if let Some(dir) = destino.parent().and_then(|d| File::open(d).ok()) {
        let _ = dir.sync_all();
    }
    Ok(())
}

/// Los bytes van en el cuerpo y la ruta, codificada como en una URL, en la cabecera `path`: así un PDF grande no pasa por JSON.
fn leer_peticion<'a>(peticion: &'a Request<'_>) -> Result<(PathBuf, Cow<'a, [u8]>), String> {
    let datos = match peticion.body() {
        InvokeBody::Raw(b) => Cow::Borrowed(b.as_slice()),
        // Tauri envía una lista de números cuando el sistema no admite cuerpos binarios.
        InvokeBody::Json(serde_json::Value::Array(l)) => {
            Cow::Owned(l.iter().map(|v| v.as_u64().and_then(|n| u8::try_from(n).ok())).collect::<Option<Vec<u8>>>().ok_or("Contenido no válido.")?)
        }
        _ => return Err("Falta el contenido.".into()),
    };
    let ruta = peticion.headers().get("path").ok_or("Falta la ruta.")?;
    let ruta = percent_encoding::percent_decode(ruta.as_bytes()).decode_utf8().map_err(|_| "Ruta no válida.")?;
    Ok((PathBuf::from(ruta.as_ref()), datos))
}

/// Solo rutas absolutas, sin `..` y dentro del alcance que el usuario eligió en los diálogos (o recordó `persisted-scope`).
fn permitida<R: Runtime>(app: &AppHandle<R>, p: &Path) -> Result<(), String> {
    if !p.is_absolute() || p.components().any(|c| matches!(c, Component::ParentDir)) {
        return Err("Ruta no válida.".into());
    }
    if !app.fs_scope().is_allowed(p) {
        return Err("Ruta fuera del alcance permitido.".into());
    }
    Ok(())
}

/// `libro.shks` → `libro.shks-historial`. Cualquier otra extensión: ninguna.
fn historial_de(p: &Path) -> Option<PathBuf> {
    let ext = p.extension()?.to_str()?.to_ascii_lowercase();
    (ext == "shks" || ext == "shakes").then(|| p.with_extension("shks-historial"))
}

/// Da acceso al historial que va junto a un proyecto que el usuario ya eligió. Devuelve su ruta.
#[tauri::command]
pub fn permitir_historial<R: Runtime>(app: AppHandle<R>, path: String) -> Result<String, String> {
    let p = PathBuf::from(path);
    permitida(&app, &p)?;
    let h = historial_de(&p).ok_or("No es un proyecto de Shakes.")?;
    app.fs_scope().allow_file(&h).map_err(|e| e.to_string())?;
    Ok(h.to_string_lossy().into_owned())
}

#[tauri::command]
pub fn escribir_atomico<R: Runtime>(app: AppHandle<R>, peticion: Request<'_>) -> Result<(), String> {
    let (p, datos) = leer_peticion(&peticion)?;
    permitida(&app, &p)?;
    escribir(&p, &datos).map_err(|e| e.to_string())
}

#[cfg(test)]
mod pruebas {
    use super::*;

    fn carpeta(n: &str) -> PathBuf {
        let d = std::env::temp_dir().join(format!("shakes-atomico-{}-{}", n, std::process::id()));
        let _ = fs::remove_dir_all(&d);
        fs::create_dir_all(&d).unwrap();
        d
    }

    #[test]
    fn crea_y_reemplaza_sin_dejar_temporales() {
        let d = carpeta("a");
        let f = d.join("libro.shks");
        escribir(&f, "uno").unwrap();
        assert_eq!(fs::read_to_string(&f).unwrap(), "uno");
        escribir(&f, "dos").unwrap();
        assert_eq!(fs::read_to_string(&f).unwrap(), "dos");
        let nombres: Vec<_> = fs::read_dir(&d).unwrap().map(|e| e.unwrap().file_name().to_string_lossy().into_owned()).collect();
        assert_eq!(nombres, vec!["libro.shks"]);
    }

    #[test]
    fn escribe_bytes_que_no_son_texto() {
        let d = carpeta("e");
        let f = d.join("libro.pdf");
        let datos = [0u8, 159, 146, 150, 255];
        escribir(&f, datos).unwrap();
        assert_eq!(fs::read(&f).unwrap(), datos);
    }

    #[test]
    fn el_historial_solo_acompana_a_un_proyecto() {
        assert_eq!(historial_de(Path::new("/a/Mi libro.shks")), Some(PathBuf::from("/a/Mi libro.shks-historial")));
        assert_eq!(historial_de(Path::new("/a/v1.2.SHKS")), Some(PathBuf::from("/a/v1.2.shks-historial")));
        assert_eq!(historial_de(Path::new("/a/clave.txt")), None);
        assert_eq!(historial_de(Path::new("/a/shks")), None);
    }

    #[test]
    fn un_fallo_deja_el_destino_igual() {
        let d = carpeta("b");
        let f = d.join("libro.shks");
        escribir(&f, "bueno").unwrap();
        // el destino pasa a ser una carpeta: el rename falla y el temporal se limpia
        let c = d.join("carpeta");
        fs::create_dir(&c).unwrap();
        assert!(escribir(&c, "x").is_err());
        assert_eq!(fs::read_to_string(&f).unwrap(), "bueno");
        assert!(!d.join(".carpeta.tmp").exists());
    }

    #[test]
    #[allow(clippy::permissions_set_readonly_false)]
    fn un_archivo_de_solo_lectura_queda_igual() {
        let d = carpeta("d");
        let f = d.join("libro.shks");
        escribir(&f, "bueno").unwrap();
        let mut permisos = fs::metadata(&f).unwrap().permissions();
        permisos.set_readonly(true);
        fs::set_permissions(&f, permisos.clone()).unwrap();
        assert_eq!(escribir(&f, "x").unwrap_err().kind(), io::ErrorKind::PermissionDenied);
        assert_eq!(fs::read_to_string(&f).unwrap(), "bueno");
        assert!(!d.join(".libro.shks.tmp").exists());
        permisos.set_readonly(false);
        fs::set_permissions(&f, permisos).unwrap();
    }

    #[test]
    fn carpeta_inexistente_da_error() {
        let d = carpeta("c");
        assert!(escribir(&d.join("no").join("libro.shks"), "x").is_err());
    }

    #[test]
    fn sin_nombre_da_error() {
        assert!(escribir(Path::new("/"), "x").is_err());
    }
}
