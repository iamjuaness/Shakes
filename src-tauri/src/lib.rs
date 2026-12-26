mod atomico;

use std::{thread, time::Duration};
use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![atomico::escribir_atomico, atomico::permitir_historial])
        .plugin(tauri_plugin_opener::init())
        // Diálogos y archivos nativos (sustituyen a la File System Access API del WebView, que en escritorio
        // pedía permisos «de sitio web» y abría los diálogos minimizados).
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        // Recuerda entre sesiones las carpetas y archivos que el usuario eligió (proyectos recientes).
        .plugin(tauri_plugin_persisted_scope::init())
        // Actualizador firmado: solo se activa en compilaciones que traen su configuración (tauri.updater.conf.json).
        .setup(|app| {
            if app.config().plugins.0.contains_key("updater") {
                app.handle().plugin(tauri_plugin_updater::Builder::new().build())?;
            }
            // The window starts hidden, and the page shows it with its first screen (`mostrarVentana` in src/tauriFs.ts).
            // If the page fails before that, the window opens here. Without this, the app would run with no window.
            if let Some(ventana) = app.get_webview_window("main") {
                thread::spawn(move || {
                    thread::sleep(Duration::from_secs(5));
                    if !ventana.is_visible().unwrap_or(true) {
                        let _ = ventana.show();
                    }
                });
            }
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
