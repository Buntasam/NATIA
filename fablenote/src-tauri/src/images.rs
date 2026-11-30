//! Images des notes, rangées à part comme fichiers joints chiffrés (`attachments`, `inline = 1`)
//! au lieu d'être écrites dans le texte de la note (`data:image/…;base64,…`).
//!
//! - La note ne contient qu'une adresse : `http://natiaimg.localhost/<id>` (protocole interne,
//!   servi par [`serve`] après déchiffrement, jamais mis en cache sur le disque).
//! - L'identifiant dépend de la note et du contenu de l'image : la même image dans la même note
//!   donne le même fichier, sur tous les PC (la synchronisation ne crée pas de doublon).
//! - Les anciennes notes sont converties en arrière-plan ([`migrate_inline_images`]).
//! - Les exports (HTML, sauvegarde) remettent les images dans la page, lisible hors de NATIA.

use base64::{engine::general_purpose::STANDARD as B64, Engine};
use chrono::Utc;
use rusqlite::Connection;
use sha2::{Digest, Sha256};
use std::path::Path;
use tauri::{AppHandle, Manager, State};

use crate::crypto::{is_valid_uuid, maybe_dec, maybe_enc};
use crate::AppState;

type Key = Option<[u8; 32]>;

/// Nom du protocole interne (déclaré dans lib.rs, autorisé dans la CSP de tauri.conf.json).
pub const SCHEME: &str = "natiaimg";
/// Adresse d'une image sous Windows (WebView2 sert les protocoles internes en http://<nom>.localhost).
pub const URL_PREFIX: &str = "http://natiaimg.localhost/";
/// Une image plus grosse reste dans la note (cas improbable : elles sont réduites à l'insertion).
const MAX_IMAGE_BYTES: usize = 30 << 20;

/// Identifiant stable (format UUID) d'une image d'une note.
pub(crate) fn image_id(note_id: &str, bytes: &[u8]) -> String {
    let digest = Sha256::new().chain_update(note_id.as_bytes()).chain_update([0u8]).chain_update(bytes).finalize();
    let mut raw = [0u8; 16];
    raw.copy_from_slice(&digest[..16]);
    uuid::Builder::from_random_bytes(raw).into_uuid().to_string()
}

/// Type d'image d'après ses premiers octets.
pub(crate) fn mime_of(bytes: &[u8]) -> &'static str {
    match bytes {
        [0x89, b'P', b'N', b'G', ..] => "image/png",
        [0xFF, 0xD8, 0xFF, ..] => "image/jpeg",
        [b'G', b'I', b'F', b'8', ..] => "image/gif",
        [b'R', b'I', b'F', b'F', _, _, _, _, b'W', b'E', b'B', b'P', ..] => "image/webp",
        [b'B', b'M', ..] => "image/bmp",
        _ if String::from_utf8_lossy(&bytes[..bytes.len().min(2048)]).contains("<svg") => "image/svg+xml",
        _ => "application/octet-stream",
    }
}

fn ext_of(mime: &str) -> &'static str {
    match mime {
        "image/png" => "png", "image/jpeg" => "jpg", "image/gif" => "gif", "image/webp" => "webp",
        "image/bmp" => "bmp", "image/svg+xml" => "svg", _ => "img",
    }
}

/// Enregistre une image d'une note (si elle n'y est pas déjà) et renvoie son identifiant.
pub(crate) fn store_image(db: &Connection, notes_dir: &Path, key: &Key, note_id: &str, bytes: &[u8]) -> Result<String, String> {
    let id = image_id(note_id, bytes);
    if db.query_row("SELECT 1 FROM attachments WHERE id=?1", [&id], |_| Ok(())).is_ok() { return Ok(id); }
    let name = format!("image-{}.{}", &id[..8], ext_of(mime_of(bytes)));
    crate::attachments::store_attachment(db, notes_dir, key, &id, note_id, &name, bytes, &Utc::now().to_rfc3339(), true)?;
    Ok(id)
}

/// Remplace les images écrites dans le HTML (`data:image/…;base64,…`) par des fichiers à part.
/// Renvoie le nouveau HTML, ou None si rien n'a changé.
pub(crate) fn externalize(db: &Connection, notes_dir: &Path, key: &Key, note_id: &str, html: &str) -> Result<Option<String>, String> {
    const START: &str = "data:image/";
    if !html.contains(START) { return Ok(None); }
    let mut out = String::with_capacity(html.len() / 4);
    let mut rest = html;
    let mut changed = false;
    while let Some(i) = rest.find(START) {
        // Seulement dans un attribut src="…" ou src='…'.
        let before = &rest[..i];
        let quote = before.chars().last();
        let in_src = matches!(quote, Some('"') | Some('\'')) && before[..before.len() - 1].trim_end().ends_with("src=");
        let end = quote.and_then(|q| rest[i..].find(q)).map(|e| i + e);
        let (Some(end), true) = (end, in_src) else {
            out.push_str(&rest[..i + START.len()]);
            rest = &rest[i + START.len()..];
            continue;
        };
        let data_url = &rest[i..end];
        let stored = data_url
            .split_once(";base64,")
            .and_then(|(_, b64)| B64.decode(b64.trim()).ok())
            .filter(|b| !b.is_empty() && b.len() <= MAX_IMAGE_BYTES)
            .map(|bytes| store_image(db, notes_dir, key, note_id, &bytes))
            .transpose()?;
        out.push_str(before);
        match stored {
            Some(id) => { out.push_str(URL_PREFIX); out.push_str(&id); changed = true; }
            None => out.push_str(data_url),
        }
        rest = &rest[end..];
    }
    out.push_str(rest);
    Ok(changed.then_some(out))
}

/// Identifiants des images d'un HTML.
pub(crate) fn image_ids(html: &str) -> Vec<String> {
    html.match_indices(URL_PREFIX)
        .filter_map(|(i, _)| html.get(i + URL_PREFIX.len()..i + URL_PREFIX.len() + 36))
        .filter(|id| is_valid_uuid(id))
        .map(str::to_string)
        .collect()
}

/// Images d'une autre note (note dupliquée, image collée d'une note à l'autre) : recopiées dans
/// celle-ci, pour qu'elles ne disparaissent pas avec l'autre note. Renvoie le HTML modifié.
pub(crate) fn rehome(db: &Connection, notes_dir: &Path, key: &Key, note_id: &str, html: &str) -> Result<Option<String>, String> {
    let mut out = html.to_string();
    let mut changed = false;
    for id in image_ids(html) {
        let owner: Option<String> = db.query_row("SELECT note_id FROM attachments WHERE id=?1", [&id], |r| r.get(0)).ok();
        if owner.as_deref().is_none_or(|o| o == note_id) { continue; }
        let Ok(bytes) = crate::attachments::read_attachment(notes_dir, key, &id) else { continue };
        let new_id = store_image(db, notes_dir, key, note_id, &bytes)?;
        out = out.replace(&format!("{URL_PREFIX}{id}"), &format!("{URL_PREFIX}{new_id}"));
        changed = true;
    }
    Ok(changed.then_some(out))
}

/// Remet les images dans la page (`data:`), pour un fichier lisible hors de NATIA.
pub(crate) fn inline_for_export(html: &str, notes_dir: &Path, key: &Key) -> String {
    let mut out = html.to_string();
    for id in image_ids(html) {
        let Ok(bytes) = crate::attachments::read_attachment(notes_dir, key, &id) else { continue };
        let data = format!("data:{};base64,{}", mime_of(&bytes), B64.encode(&bytes));
        out = out.replace(&format!("{URL_PREFIX}{id}"), &data);
    }
    out
}

/// Réponse du protocole interne : l'image déchiffrée, si NATIA est déverrouillée.
pub fn serve(app: &AppHandle, path: &str) -> tauri::http::Response<Vec<u8>> {
    let respond = |status: u16, mime: &str, body: Vec<u8>| {
        tauri::http::Response::builder()
            .status(status)
            .header("Content-Type", mime)
            // Image déchiffrée : jamais écrite dans le cache du navigateur intégré.
            .header("Cache-Control", "no-store")
            .header("Access-Control-Allow-Origin", "*")
            .body(body)
            .unwrap_or_default()
    };
    let id = path.trim_start_matches('/');
    if !is_valid_uuid(id) { return respond(404, "text/plain", vec![]); }
    let state = app.state::<AppState>();
    if crate::require_unlocked(&state).is_err() { return respond(403, "text/plain", vec![]); }
    let Ok(key) = state.enc_key.lock().map(|k| *k) else { return respond(500, "text/plain", vec![]) };
    match crate::attachments::read_attachment(&state.notes_dir, &key, id) {
        Ok(bytes) => respond(200, mime_of(&bytes), bytes),
        Err(_) => respond(404, "text/plain", vec![]),
    }
}

// ─── Commandes ────────────────────────────────────────────────────────────────

/// Image collée, glissée ou insérée : contenu brut, id de la note dans l'en-tête `x-note-id`.
/// Renvoie l'adresse à mettre dans la note.
#[tauri::command]
pub fn add_image(request: tauri::ipc::Request<'_>, state: State<AppState>) -> Result<String, String> {
    crate::require_unlocked(&state)?;
    let tauri::ipc::InvokeBody::Raw(bytes) = request.body() else { return Err("Image manquante".to_string()) };
    if bytes.is_empty() || bytes.len() > MAX_IMAGE_BYTES { return Err("Image trop grosse (30 Mo maximum)".to_string()); }
    let note_id = request.headers().get("x-note-id").and_then(|v| v.to_str().ok()).unwrap_or_default().to_string();
    if !is_valid_uuid(&note_id) { return Err("ID invalide".to_string()); }
    let key = *state.enc_key.lock().map_err(|e| e.to_string())?;
    let db = state.db.lock().map_err(|e| e.to_string())?;
    if db.query_row("SELECT 1 FROM notes WHERE id=?1", [&note_id], |_| Ok(())).is_err() {
        return Err("Enregistrez la note avant d'y ajouter une image".to_string());
    }
    let id = store_image(&db, &state.notes_dir, &key, &note_id, bytes)?;
    Ok(format!("{URL_PREFIX}{id}"))
}

/// Range à part les images encore écrites dans les notes (anciennes notes, imports, versions
/// restaurées…) et recopie celles qui viennent d'une autre note. Renvoie les notes modifiées.
/// Leur date de modification ne change pas : leur contenu, à l'écran, est le même.
#[tauri::command]
pub async fn migrate_inline_images(state: State<'_, AppState>) -> Result<Vec<String>, String> {
    crate::require_unlocked(&state)?;
    let key = *state.enc_key.lock().map_err(|e| e.to_string())?;
    let ids: Vec<String> = {
        let db = state.db.lock().map_err(|e| e.to_string())?;
        let mut stmt = db.prepare("SELECT id FROM notes").map_err(|e| e.to_string())?;
        let rows = stmt.query_map([], |r| r.get::<_, String>(0)).map_err(|e| e.to_string())?;
        rows.filter_map(|r| r.ok()).collect()
    };
    let mut changed = Vec::new();
    for id in ids {
        let path = state.notes_dir.join(format!("{id}.html"));
        let Ok(raw) = std::fs::read_to_string(&path) else { continue };
        let html = maybe_dec(&key, &raw);
        if !html.contains("data:image/") && !html.contains(URL_PREFIX) { continue; }
        // La base n'est tenue que le temps d'une note : l'application reste utilisable.
        let db = state.db.lock().map_err(|e| e.to_string())?;
        let step1 = externalize(&db, &state.notes_dir, &key, &id, &html)?;
        let current = step1.as_deref().unwrap_or(&html);
        let step2 = rehome(&db, &state.notes_dir, &key, &id, current)?;
        if let Some(new_html) = step2.or(step1) {
            std::fs::write(&path, maybe_enc(&key, &new_html)).map_err(|e| e.to_string())?;
            changed.push(id);
        }
    }
    Ok(changed)
}

/// Extension (« .webp ») de chaque image, d'après son nom enregistré : pour l'export Markdown.
#[tauri::command]
pub fn image_extensions(ids: Vec<String>, state: State<AppState>) -> Result<std::collections::HashMap<String, String>, String> {
    crate::require_unlocked(&state)?;
    let key = *state.enc_key.lock().map_err(|e| e.to_string())?;
    let db = state.db.lock().map_err(|e| e.to_string())?;
    let mut out = std::collections::HashMap::new();
    for id in ids.into_iter().filter(|id| is_valid_uuid(id)) {
        let Ok(raw) = db.query_row("SELECT name FROM attachments WHERE id=?1", [&id], |r| r.get::<_, String>(0)) else { continue };
        let name = maybe_dec(&key, &raw);
        if let Some(ext) = Path::new(&name).extension() { out.insert(id, format!(".{}", ext.to_string_lossy())); }
    }
    Ok(out)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn setup() -> (Connection, std::path::PathBuf) {
        let db = Connection::open_in_memory().unwrap();
        crate::db::init_db(&db).unwrap();
        let dir = std::env::temp_dir().join(format!("natia-img-{}", uuid::Uuid::new_v4())).join("notes");
        std::fs::create_dir_all(&dir).unwrap();
        (db, dir)
    }

    const PNG: &[u8] = &[0x89, b'P', b'N', b'G', 1, 2, 3, 4];

    #[test]
    fn ids_are_stable_per_note_and_content() {
        assert_eq!(image_id("a", PNG), image_id("a", PNG));
        assert_ne!(image_id("a", PNG), image_id("b", PNG));
        assert!(is_valid_uuid(&image_id("a", PNG)));
        assert_eq!(mime_of(PNG), "image/png");
        assert_eq!(mime_of(&[0xFF, 0xD8, 0xFF, 0]), "image/jpeg");
        assert_eq!(mime_of(b"<svg xmlns='x'></svg>"), "image/svg+xml");
    }

    #[test]
    fn data_images_move_out_of_the_note_and_come_back_for_export() {
        let (db, dir) = setup();
        let key = Some([7u8; 32]);
        let note = uuid::Uuid::new_v4().to_string();
        let b64 = B64.encode(PNG);
        let html = format!(r#"<p>avant</p><img src="data:image/png;base64,{b64}"><img src='data:image/png;base64,{b64}' alt="x"><p>data:image/ dans le texte</p>"#);

        let out = externalize(&db, &dir, &key, &note, &html).unwrap().unwrap();
        let id = image_id(&note, PNG);
        assert_eq!(out, format!(r#"<p>avant</p><img src="{URL_PREFIX}{id}"><img src='{URL_PREFIX}{id}' alt="x"><p>data:image/ dans le texte</p>"#));
        // Une seule image enregistrée (deux fois la même), chiffrée, cachée des « Fichiers liés ».
        let list = crate::attachments::load_attachments(&db, &key, Some(&note)).unwrap();
        assert_eq!(list.len(), 1);
        assert!(list[0].inline);
        assert_ne!(std::fs::read(crate::attachments::attachments_dir(&dir).join(&id)).unwrap(), PNG);
        // Plus rien à faire la deuxième fois.
        assert!(externalize(&db, &dir, &key, &note, &out).unwrap().is_none());

        let back = inline_for_export(&out, &dir, &key);
        assert_eq!(back, html);
    }

    #[test]
    fn images_of_another_note_are_copied() {
        let (db, dir) = setup();
        let (a, b) = (uuid::Uuid::new_v4().to_string(), uuid::Uuid::new_v4().to_string());
        let id_a = store_image(&db, &dir, &None, &a, PNG).unwrap();
        let html = format!(r#"<img src="{URL_PREFIX}{id_a}">"#);
        assert!(rehome(&db, &dir, &None, &a, &html).unwrap().is_none());
        let moved = rehome(&db, &dir, &None, &b, &html).unwrap().unwrap();
        assert_eq!(moved, format!(r#"<img src="{URL_PREFIX}{}">"#, image_id(&b, PNG)));
        assert_eq!(crate::attachments::load_attachments(&db, &None, Some(&b)).unwrap().len(), 1);
    }
}
