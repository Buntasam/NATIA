//! Capture web : l'extension NATIA pour Chrome et Edge (dossier `clipper/`) envoie une page,
//! une sélection ou un lien, qui devient une note.
//!
//! - Le navigateur lance `natia.exe` par sa messagerie native (« native messaging ») : un
//!   message JSON sur l'entrée standard. Seule notre extension y a droit (`allowed_origins`,
//!   identifiant fixé par la clé de son manifeste). Aucun port réseau n'est ouvert.
//! - Ce processus éphémère dépose le message dans un dossier temporaire, puis lance
//!   `natia.exe --clip <fichier>` : l'instance déjà ouverte le reçoit (plugin single-instance),
//!   sinon NATIA démarre. Le fichier est lu puis effacé aussitôt.
//! - La page attend en mémoire jusqu'à ce que l'interface la prenne (après déverrouillage) ;
//!   la note est alors chiffrée comme les autres.

use std::io::{Read, Write};
use std::path::{Path, PathBuf};
use std::sync::Mutex;

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter, Manager, State};

pub const HOST_NAME: &str = "com.natia.clipper";
/// Identifiant de l'extension (dérivé de la clé publique de `clipper/manifest.json`).
pub const EXTENSION_ID: &str = "joealljhfofpfknaojdjepijjdkkogck";
pub const CLIP_ARG: &str = "--clip";
pub const CLIP_EVENT: &str = "web-clip";
/// Taille maximale d'un message de l'extension.
const MAX_MESSAGE: usize = 8 << 20;
/// Au-delà (après nettoyage), le contenu est coupé.
const MAX_HTML: usize = 2 << 20;
const MAX_TITLE: usize = 300;
const MAX_URL: usize = 4096;

/// Clés du registre où Chrome, Edge, Chromium et Brave cherchent les programmes autorisés.
const BROWSER_KEYS: &[&str] = &[
    r"Software\Google\Chrome\NativeMessagingHosts\com.natia.clipper",
    r"Software\Microsoft\Edge\NativeMessagingHosts\com.natia.clipper",
    r"Software\Chromium\NativeMessagingHosts\com.natia.clipper",
    r"Software\BraveSoftware\Brave-Browser\NativeMessagingHosts\com.natia.clipper",
];

#[derive(Deserialize, Serialize, Clone, Debug, PartialEq)]
pub struct Clip {
    /// « page », « selection » ou « link ».
    pub kind: String,
    pub title: String,
    pub url: String,
    #[serde(default)]
    pub html: String,
}

// ─── Vérification et nettoyage ────────────────────────────────────────────────

/// HTML venu d'une page web : balises sûres seulement, sans images (chargées depuis internet,
/// elles permettraient de savoir quand la note est ouverte) ni scripts.
pub(crate) fn sanitize_clip_html(html: &str) -> String {
    let mut out = ammonia::Builder::default()
        .rm_tags(["img"])
        .url_schemes(["http", "https", "mailto"].into_iter().collect())
        .link_rel(Some("noopener noreferrer nofollow"))
        .clean(html)
        .to_string();
    if out.len() > MAX_HTML {
        let mut cut = MAX_HTML;
        while !out.is_char_boundary(cut) { cut -= 1; }
        out = ammonia::clean(&out[..cut]); // referme les balises coupées
    }
    out
}

fn clean_text(s: &str, max: usize) -> String {
    s.chars().filter(|c| !c.is_control()).collect::<String>().split_whitespace().collect::<Vec<_>>().join(" ").chars().take(max).collect()
}

/// Message de l'extension, vérifié : type connu, adresse web, titre et contenu nettoyés.
pub(crate) fn validate(clip: Clip) -> Result<Clip, String> {
    if !matches!(clip.kind.as_str(), "page" | "selection" | "link") { return Err("Type de capture inconnu".into()); }
    let url = clip.url.trim().to_string();
    let web = url.starts_with("https://") || url.starts_with("http://");
    if !web || url.len() > MAX_URL || url.chars().any(|c| c.is_whitespace() || c.is_control()) {
        return Err("Adresse de la page invalide".into());
    }
    let mut title = clean_text(&clip.title, MAX_TITLE);
    if title.is_empty() { title = url.chars().take(MAX_TITLE).collect(); }
    let html = if clip.kind == "link" { String::new() } else { sanitize_clip_html(&clip.html) };
    Ok(Clip { kind: clip.kind, title, url, html })
}

// ─── Processus lancé par le navigateur ────────────────────────────────────────

/// Le navigateur lance natia.exe avec l'origine de l'extension en argument.
pub fn is_host_call(args: &[String]) -> bool {
    args.iter().skip(1).any(|a| a.starts_with("chrome-extension://"))
}

fn inbox_dir() -> PathBuf {
    std::env::temp_dir().join("natia-clips")
}

fn read_message(r: &mut impl Read) -> Result<Vec<u8>, String> {
    let mut len = [0u8; 4];
    r.read_exact(&mut len).map_err(|e| e.to_string())?;
    let n = u32::from_ne_bytes(len) as usize;
    if n == 0 || n > MAX_MESSAGE { return Err("Message trop gros".into()); }
    let mut buf = vec![0u8; n];
    r.read_exact(&mut buf).map_err(|e| e.to_string())?;
    Ok(buf)
}

fn write_message(w: &mut impl Write, value: &serde_json::Value) {
    let bytes = serde_json::to_vec(value).unwrap_or_default();
    let _ = w.write_all(&(bytes.len() as u32).to_ne_bytes());
    let _ = w.write_all(&bytes);
    let _ = w.flush();
}

/// Dépose la capture et la confie à NATIA (ouverte ou à lancer).
fn deliver(clip: &Clip) -> Result<(), String> {
    let dir = inbox_dir();
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let file = dir.join(format!("{}.json", uuid::Uuid::new_v4()));
    std::fs::write(&file, serde_json::to_vec(clip).map_err(|e| e.to_string())?).map_err(|e| e.to_string())?;
    let exe = std::env::current_exe().map_err(|e| e.to_string())?;
    let spawn = |flags: u32| {
        let mut cmd = std::process::Command::new(&exe);
        cmd.arg(CLIP_ARG).arg(&file).stdin(std::process::Stdio::null()).stdout(std::process::Stdio::null()).stderr(std::process::Stdio::null());
        #[cfg(windows)]
        { use std::os::windows::process::CommandExt; cmd.creation_flags(flags); }
        #[cfg(not(windows))]
        let _ = flags;
        cmd.spawn()
    };
    // Hors du groupe de processus du navigateur : fermer le navigateur ne ferme pas NATIA.
    const DETACHED_PROCESS: u32 = 0x0000_0008;
    const CREATE_NEW_PROCESS_GROUP: u32 = 0x0000_0200;
    const CREATE_BREAKAWAY_FROM_JOB: u32 = 0x0100_0000;
    let base = DETACHED_PROCESS | CREATE_NEW_PROCESS_GROUP;
    if spawn(base | CREATE_BREAKAWAY_FROM_JOB).or_else(|_| spawn(base)).is_err() {
        let _ = std::fs::remove_file(&file);
        return Err("Impossible de lancer NATIA".into());
    }
    Ok(())
}

/// Point d'entrée quand le navigateur lance NATIA : lit le message, répond, s'arrête.
pub fn host_main() {
    let result = read_message(&mut std::io::stdin().lock())
        .and_then(|m| serde_json::from_slice::<Clip>(&m).map_err(|_| "Message illisible".to_string()))
        .and_then(validate)
        .and_then(|clip| deliver(&clip));
    let reply = match result {
        Ok(()) => serde_json::json!({ "ok": true }),
        Err(e) => serde_json::json!({ "ok": false, "error": e }),
    };
    write_message(&mut std::io::stdout().lock(), &reply);
}

// ─── Réception dans l'application ─────────────────────────────────────────────

#[derive(Default)]
pub struct PendingClips(Mutex<Vec<Clip>>);

/// Lit une capture déposée par `deliver` (et seulement dans ce dossier), puis l'efface.
fn take_clip_file(path: &Path) -> Result<Clip, String> {
    let dir = inbox_dir().canonicalize().map_err(|e| e.to_string())?;
    let file = path.canonicalize().map_err(|e| e.to_string())?;
    let name_ok = file.extension().is_some_and(|e| e == "json")
        && file.file_stem().and_then(|s| s.to_str()).is_some_and(|s| uuid::Uuid::parse_str(s).is_ok());
    if file.parent() != Some(dir.as_path()) || !name_ok { return Err("Capture refusée : fichier inattendu".into()); }
    let size = std::fs::metadata(&file).map_err(|e| e.to_string())?.len() as usize;
    let data = if size <= MAX_MESSAGE { std::fs::read(&file).map_err(|e| e.to_string()) } else { Err("Capture trop grosse".into()) };
    let _ = std::fs::remove_file(&file);
    validate(serde_json::from_slice(&data?).map_err(|_| "Capture illisible".to_string())?)
}

/// Arguments d'un lancement : `--clip <fichier>` ? La capture est mise en attente et
/// l'interface prévenue. Renvoie true si c'était une capture.
pub fn receive_args(app: &AppHandle, args: &[String]) -> bool {
    let Some(i) = args.iter().position(|a| a == CLIP_ARG) else { return false };
    if let Some(path) = args.get(i + 1) {
        match take_clip_file(Path::new(path)) {
            Ok(clip) => {
                if let Some(pending) = app.try_state::<PendingClips>() {
                    if let Ok(mut q) = pending.0.lock() { q.push(clip); }
                }
                let _ = app.emit(CLIP_EVENT, ());
            }
            Err(e) => eprintln!("[capture web] {e}"),
        }
    }
    true
}

/// Captures en attente (l'interface en fait des notes, une fois déverrouillée).
#[tauri::command]
pub fn take_web_clips(state: State<'_, PendingClips>, app_state: State<'_, crate::AppState>) -> Result<Vec<Clip>, String> {
    crate::require_unlocked(&app_state)?;
    Ok(std::mem::take(&mut *state.0.lock().map_err(|e| e.to_string())?))
}

// ─── Connexion aux navigateurs ────────────────────────────────────────────────

#[derive(Serialize)]
pub struct ClipperStatus {
    connected: bool,
    extension_dir: String,
    extension_id: &'static str,
}

fn data_dir(app: &AppHandle) -> Result<PathBuf, String> {
    app.path().app_data_dir().map_err(|e| e.to_string())
}

fn extension_dir(app: &AppHandle) -> Result<PathBuf, String> {
    Ok(data_dir(app)?.join("clipper"))
}

fn host_manifest_path(app: &AppHandle) -> Result<PathBuf, String> {
    Ok(data_dir(app)?.join("clipper-host.json"))
}

pub(crate) fn host_manifest(exe: &Path) -> serde_json::Value {
    serde_json::json!({
        "name": HOST_NAME,
        "description": "NATIA",
        "path": exe.to_string_lossy(),
        "type": "stdio",
        "allowed_origins": [format!("chrome-extension://{EXTENSION_ID}/")],
    })
}

fn copy_dir(from: &Path, to: &Path) -> Result<(), String> {
    std::fs::create_dir_all(to).map_err(|e| e.to_string())?;
    for entry in std::fs::read_dir(from).map_err(|e| e.to_string())? {
        let entry = entry.map_err(|e| e.to_string())?;
        let target = to.join(entry.file_name());
        if entry.file_type().map_err(|e| e.to_string())?.is_dir() { copy_dir(&entry.path(), &target)?; }
        else { std::fs::copy(entry.path(), &target).map_err(|e| e.to_string())?; }
    }
    Ok(())
}

/// Copie l'extension (fournie avec NATIA) dans le dossier des données : un emplacement fixe,
/// mis à jour avec NATIA, à charger une fois dans le navigateur.
fn install_extension_files(app: &AppHandle) -> Result<PathBuf, String> {
    let src = app.path().resource_dir().map_err(|e| e.to_string())?.join("clipper");
    let dest = extension_dir(app)?;
    if !src.join("manifest.json").is_file() { return Err("Extension introuvable dans l'installation de NATIA".into()); }
    let _ = std::fs::remove_dir_all(&dest);
    copy_dir(&src, &dest)?;
    Ok(dest)
}

fn write_registration(app: &AppHandle) -> Result<(), String> {
    let exe = std::env::current_exe().map_err(|e| e.to_string())?;
    let manifest = host_manifest_path(app)?;
    std::fs::write(&manifest, serde_json::to_vec_pretty(&host_manifest(&exe)).map_err(|e| e.to_string())?).map_err(|e| e.to_string())?;
    for key in BROWSER_KEYS { registry::set_default(key, &manifest.to_string_lossy())?; }
    Ok(())
}

fn connected() -> bool {
    BROWSER_KEYS.iter().any(|k| registry::exists(k))
}

fn status(app: &AppHandle) -> Result<ClipperStatus, String> {
    Ok(ClipperStatus { connected: connected(), extension_dir: extension_dir(app)?.to_string_lossy().into_owned(), extension_id: EXTENSION_ID })
}

#[tauri::command]
pub fn clipper_status(app: AppHandle) -> Result<ClipperStatus, String> {
    status(&app)
}

/// Autorise l'extension à joindre NATIA et prépare son dossier.
#[tauri::command]
pub fn clipper_connect(app: AppHandle) -> Result<ClipperStatus, String> {
    install_extension_files(&app)?;
    write_registration(&app)?;
    status(&app)
}

#[tauri::command]
pub fn clipper_disconnect(app: AppHandle) -> Result<ClipperStatus, String> {
    for key in BROWSER_KEYS { registry::delete(key); }
    let _ = std::fs::remove_file(host_manifest_path(&app)?);
    status(&app)
}

/// Ouvre le dossier de l'extension (à choisir dans « Charger l'extension non empaquetée »).
#[tauri::command]
pub fn clipper_open_folder(app: AppHandle) -> Result<(), String> {
    let dir = extension_dir(&app)?;
    if !dir.join("manifest.json").is_file() { install_extension_files(&app)?; }
    std::process::Command::new("explorer").arg(&dir).spawn().map_err(|e| e.to_string())?;
    Ok(())
}

/// Au démarrage : si la capture web est connectée, le chemin de NATIA et l'extension sont
/// remis à jour (après une mise à jour de l'application).
pub fn refresh(app: &AppHandle) {
    if !connected() { return; }
    let _ = install_extension_files(app);
    let _ = write_registration(app);
}

// ─── Registre Windows (HKEY_CURRENT_USER : pas de droits administrateur) ──────

#[cfg(windows)]
mod registry {
    use windows_sys::Win32::Foundation::ERROR_SUCCESS;
    use windows_sys::Win32::System::Registry::{
        RegCloseKey, RegCreateKeyExW, RegDeleteTreeW, RegOpenKeyExW, RegSetValueExW, HKEY, HKEY_CURRENT_USER,
        KEY_READ, KEY_WRITE, REG_OPTION_NON_VOLATILE, REG_SZ,
    };

    fn wide(s: &str) -> Vec<u16> { s.encode_utf16().chain(std::iter::once(0)).collect() }

    pub fn set_default(key: &str, value: &str) -> Result<(), String> {
        let k = wide(key);
        let v = wide(value);
        unsafe {
            let mut h: HKEY = std::ptr::null_mut();
            if RegCreateKeyExW(HKEY_CURRENT_USER, k.as_ptr(), 0, std::ptr::null(), REG_OPTION_NON_VOLATILE, KEY_WRITE, std::ptr::null(), &mut h, std::ptr::null_mut()) != ERROR_SUCCESS {
                return Err("Registre : écriture refusée".into());
            }
            let res = RegSetValueExW(h, std::ptr::null(), 0, REG_SZ, v.as_ptr() as *const u8, (v.len() * 2) as u32);
            RegCloseKey(h);
            if res != ERROR_SUCCESS { return Err("Registre : écriture refusée".into()); }
        }
        Ok(())
    }

    pub fn exists(key: &str) -> bool {
        let k = wide(key);
        unsafe {
            let mut h: HKEY = std::ptr::null_mut();
            if RegOpenKeyExW(HKEY_CURRENT_USER, k.as_ptr(), 0, KEY_READ, &mut h) == ERROR_SUCCESS { RegCloseKey(h); true } else { false }
        }
    }

    pub fn delete(key: &str) {
        let k = wide(key);
        unsafe { RegDeleteTreeW(HKEY_CURRENT_USER, k.as_ptr()); }
    }
}

#[cfg(not(windows))]
mod registry {
    pub fn set_default(_key: &str, _value: &str) -> Result<(), String> { Err("Capture web : Windows uniquement pour l'instant".into()) }
    pub fn exists(_key: &str) -> bool { false }
    pub fn delete(_key: &str) {}
}

#[cfg(test)]
mod tests {
    use super::*;

    fn clip(kind: &str, url: &str, html: &str) -> Clip {
        Clip { kind: kind.into(), title: "  Un\n titre \u{7}  ".into(), url: url.into(), html: html.into() }
    }

    #[test]
    fn only_web_pages_are_accepted() {
        assert!(validate(clip("page", "https://exemple.fr/a", "")).is_ok());
        for bad in ["javascript:alert(1)", "file:///C:/secret.txt", "chrome://settings", "https://a b", ""] {
            assert!(validate(clip("page", bad, "")).is_err(), "{bad}");
        }
        assert!(validate(clip("autre", "https://exemple.fr", "")).is_err());
    }

    #[test]
    fn content_is_cleaned() {
        let c = validate(clip("page", "https://exemple.fr",
            r#"<h2 onclick="x()">Titre</h2><script>alert(1)</script><img src="https://pisteur.fr/p.gif"><a href="javascript:x()">a</a> <a href="https://b.fr">b</a>"#)).unwrap();
        assert_eq!(c.title, "Un titre");
        assert!(c.html.contains("<h2>Titre</h2>"), "{}", c.html);
        for gone in ["script", "onclick", "<img", "pisteur", "javascript:"] { assert!(!c.html.contains(gone), "{gone} : {}", c.html); }
        assert!(c.html.contains(r#"href="https://b.fr""#));
        // Un lien seul n'emporte aucun contenu.
        assert_eq!(validate(clip("link", "https://exemple.fr", "<p>x</p>")).unwrap().html, "");
    }

    #[test]
    fn oversized_content_is_cut_cleanly() {
        let big = format!("<p>{}</p>", "é".repeat(MAX_HTML));
        let c = validate(clip("page", "https://exemple.fr", &big)).unwrap();
        assert!(c.html.len() <= MAX_HTML + 16);
        assert!(c.html.ends_with("</p>"));
    }

    #[test]
    fn messages_use_the_native_messaging_format() {
        let mut out = Vec::new();
        write_message(&mut out, &serde_json::json!({ "ok": true }));
        assert_eq!(u32::from_ne_bytes(out[..4].try_into().unwrap()) as usize, out.len() - 4);
        assert_eq!(read_message(&mut out.as_slice()).unwrap(), br#"{"ok":true}"#);
        let mut huge = ((MAX_MESSAGE + 1) as u32).to_ne_bytes().to_vec();
        huge.extend_from_slice(b"{}");
        assert!(read_message(&mut huge.as_slice()).is_err());
    }

    #[test]
    fn only_the_inbox_is_read() {
        std::fs::create_dir_all(inbox_dir()).unwrap();
        let outside = std::env::temp_dir().join(format!("{}.json", uuid::Uuid::new_v4()));
        std::fs::write(&outside, br#"{"kind":"link","title":"t","url":"https://a.fr"}"#).unwrap();
        assert!(take_clip_file(&outside).is_err());
        assert!(outside.exists(), "un fichier hors du dossier n'est pas effacé");
        let _ = std::fs::remove_file(&outside);

        let inside = inbox_dir().join(format!("{}.json", uuid::Uuid::new_v4()));
        std::fs::write(&inside, br#"{"kind":"link","title":"t","url":"https://a.fr"}"#).unwrap();
        assert_eq!(take_clip_file(&inside).unwrap().url, "https://a.fr");
        assert!(!inside.exists(), "la capture est effacée après lecture");
    }

    #[test]
    fn host_manifest_allows_only_our_extension() {
        let m = host_manifest(Path::new(r"C:\NATIA\natia.exe"));
        assert_eq!(m["name"], HOST_NAME);
        assert_eq!(m["allowed_origins"], serde_json::json!([format!("chrome-extension://{EXTENSION_ID}/")]));
        assert!(is_host_call(&["natia.exe".into(), format!("chrome-extension://{EXTENSION_ID}/"), "--parent-window=0".into()]));
        assert!(!is_host_call(&["natia.exe".into(), "--minimized".into()]));
    }
}
