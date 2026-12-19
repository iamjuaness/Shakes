// Escritura atómica de archivos de texto: un fallo o un corte a mitad nunca deja un archivo a medias (spec 11.3).
use std::fs::{self, File};
use std::io::{self, Write};
use std::path::{Component, Path, PathBuf};
use tauri::{AppHandle, Runtime};
use tauri_plugin_fs::FsExt;

fn volcar(tmp: &Path, texto: &str) -> io::Result<()> {
    let mut f = File::create(tmp)?;
    f.write_all(texto.as_bytes())?;
    f.sync_all() // el contenido está en disco antes de reemplazar el destino
}

/// Escribe `texto` en un temporal de la misma carpeta, lo sincroniza y lo renombra sobre `destino`.
/// Si algo falla, borra el temporal y el destino queda como estaba.
pub fn escribir(destino: &Path, texto: &str) -> io::Result<()> {
    let nombre = destino.file_name().ok_or_else(|| io::Error::new(io::ErrorKind::InvalidInput, "la ruta no tiene nombre de archivo"))?;
    let tmp = destino.with_file_name(format!(".{}.tmp", nombre.to_string_lossy()));
    let r = volcar(&tmp, texto).and_then(|_| fs::rename(&tmp, destino));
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

/// Solo rutas absolutas, sin `..` y dentro del alcance que el usuario eligió en los diálogos (o recordó `persisted-scope`).
#[tauri::command]
pub fn escribir_atomico<R: Runtime>(app: AppHandle<R>, path: String, texto: String) -> Result<(), String> {
    let p = PathBuf::from(&path);
    if !p.is_absolute() || p.components().any(|c| matches!(c, Component::ParentDir)) {
        return Err("Ruta no válida.".into());
    }
    if !app.fs_scope().is_allowed(&p) {
        return Err("Ruta fuera del alcance permitido.".into());
    }
    escribir(&p, &texto).map_err(|e| e.to_string())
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
    fn carpeta_inexistente_da_error() {
        let d = carpeta("c");
        assert!(escribir(&d.join("no").join("libro.shks"), "x").is_err());
    }

    #[test]
    fn sin_nombre_da_error() {
        assert!(escribir(Path::new("/"), "x").is_err());
    }
}
