use tauri::{AppHandle, Manager, Window};

#[tauri::command]
pub fn get_startup_failure(app: AppHandle) -> Option<&'static str> {
    app.try_state::<crate::StartupFailure>()
        .map(|failure| failure.0)
}

#[tauri::command]
pub async fn close_splashscreen(window: Window) -> Result<(), String> {
    #[cfg(debug_assertions)]
    eprintln!("[startup] frontend mounted; showing main window");
    if let Some(splash) = window.get_webview_window("splashscreen") {
        splash.close().map_err(|e| e.to_string())?;
    }

    if let Some(main) = window.get_webview_window("main") {
        main.show().map_err(|e| e.to_string())?;
    }

    Ok(())
}
