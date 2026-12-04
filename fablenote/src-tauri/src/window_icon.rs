//! Icône de la fenêtre dans la barre des tâches et Alt+Tab (Windows).
//!
//! Tauri donne à la fenêtre la plus grande image de `icons/icon.ico` (256 px) et
//! Windows la réduit : l'anneau du logo devient un trait flou en 24 px. On charge
//! plutôt l'icône du programme aux tailles que Windows demande pour l'écran de la
//! fenêtre : il prend alors les images dessinées pour les petits formats (16 à 40 px,
//! sans anneau, voir brand/natia-app-icon-small.svg).

use tauri::{WebviewWindow, WindowEvent};

/// Pose l'icône, puis la recharge quand la fenêtre change d'écran (autre mise à l'échelle).
pub fn install(window: &WebviewWindow) {
    apply(window);
    let w = window.clone();
    window.on_window_event(move |event| {
        if let WindowEvent::ScaleFactorChanged { .. } = event {
            apply(&w);
        }
    });
}

#[cfg(windows)]
fn apply(window: &WebviewWindow) {
    use windows_sys::Win32::Foundation::HWND;
    use windows_sys::Win32::System::LibraryLoader::GetModuleHandleW;
    use windows_sys::Win32::UI::HiDpi::{GetDpiForWindow, GetSystemMetricsForDpi};
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        LoadImageW, SendMessageW, ICON_BIG, ICON_SMALL, IMAGE_ICON, LR_DEFAULTCOLOR, SM_CXSMICON, WM_SETICON,
    };
    /// Identifiant de l'icône dans le programme (`WINDOWS_APP_ICON_RESOURCE_ID` de tauri-build).
    const APP_ICON_ID: usize = 32512;

    let Ok(hwnd) = window.hwnd() else { return };
    let hwnd = hwnd.0 as HWND;
    // SAFETY : fenêtre vivante (on tient son handle Tauri), icône lue dans notre propre
    // programme ; un échec de chargement laisse simplement l'icône de Tauri.
    unsafe {
        let module = GetModuleHandleW(std::ptr::null());
        let small = GetSystemMetricsForDpi(SM_CXSMICON, GetDpiForWindow(hwnd).max(96));
        // La grande icône sert surtout à la barre des tâches, qui l'affiche en 1,5 × la petite
        // (24 px à 100 %, 30 px à 125 %…) : on la charge à cette taille plutôt qu'en 32/40/48 px,
        // sinon Windows prendrait l'image de 48 px, avec anneau, et la réduirait.
        for (kind, size) in [(ICON_SMALL, small), (ICON_BIG, small * 3 / 2)] {
            let icon = LoadImageW(module, APP_ICON_ID as *const u16, IMAGE_ICON, size, size, LR_DEFAULTCOLOR);
            if !icon.is_null() {
                SendMessageW(hwnd, WM_SETICON, kind as usize, icon as isize);
            }
        }
    }
}

#[cfg(not(windows))]
fn apply(_window: &WebviewWindow) {}
