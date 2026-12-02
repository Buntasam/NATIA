//! Dictée vocale sur ce PC : whisper.cpp (`whisper-cli`) transcrit l'audio enregistré.
//! Rien ne quitte la machine.
//!
//! - Le moteur et les modèles sont téléchargés à la demande, uniquement depuis des adresses
//!   figées ici, et vérifiés par leur empreinte SHA-256 (comme l'IA intégrée, llm.rs).
//! - L'audio (WAV 16 kHz mono, préparé par l'interface) est écrit dans un fichier temporaire
//!   le temps de la transcription, puis effacé.

use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use std::time::{Duration, Instant};

use serde::Serialize;
use tauri::{AppHandle, State};

use crate::llm::{download_verified, hidden, llm_dir, DownloadGuard, LlmState};

// ─── Moteur et modèles ────────────────────────────────────────────────────────

/// whisper.cpp v1.9.5 (fichiers Windows publiés avec le build b5454), version processeur.
const ENGINE_VERSION: &str = "b5454";
const ENGINE_URL: &str = "https://github.com/ggml-org/whisper.cpp/releases/download/b5454/whisper-bin-x64.zip";
const ENGINE_API_URL: &str = "https://api.github.com/repos/ggml-org/whisper.cpp/releases/assets/616096933";
const ENGINE_SHA256: &str = "6ba69e3482d7826214f90a6a9c84ca07782aec1e1d0c6a7c30c994fd5d816ccb";
const ENGINE_SIZE: u64 = 8_928_640;
const CLI_EXE: &str = "whisper-cli.exe";
/// Au-delà, la transcription est abandonnée (un enregistrement très long sur un petit PC).
const TRANSCRIBE_TIMEOUT: Duration = Duration::from_secs(15 * 60);
/// Un enregistrement plus gros (≈ 1 h en WAV 16 kHz) est refusé.
const MAX_AUDIO_BYTES: usize = 120 << 20;

pub struct WhisperModel {
    pub id: &'static str,
    pub name: &'static str,
    file: &'static str,
    sha256: &'static str,
    pub size: u64,
}

impl WhisperModel {
    fn url(&self) -> String {
        format!("https://huggingface.co/ggerganov/whisper.cpp/resolve/main/{}", self.file)
    }
}

/// Modèles Whisper (licence MIT), du plus rapide au plus précis.
pub const MODELS: &[WhisperModel] = &[
    WhisperModel {
        id: "base", name: "Whisper Base", file: "ggml-base-q8_0.bin",
        sha256: "c577b9a86e7e048a0b7eada054f4dd79a56bbfa911fbdacf900ac5b567cbb7d9", size: 81_768_585,
    },
    WhisperModel {
        id: "small", name: "Whisper Small", file: "ggml-small-q8_0.bin",
        sha256: "49c8fb02b65e6049d5fa6c04f81f53b867b5ec9540406812c643f177317f779f", size: 264_464_607,
    },
    WhisperModel {
        id: "turbo", name: "Whisper Large v3 Turbo", file: "ggml-large-v3-turbo-q5_0.bin",
        sha256: "394221709cd5ad1f40c46e6031ca61bce88931e6e088c188294c6d5a55ffa7e2", size: 574_041_195,
    },
];

/// Modèle proposé par défaut : bon en français, raisonnable sur un PC sans carte graphique.
pub const RECOMMENDED: &str = "small";

fn model(id: &str) -> Result<&'static WhisperModel, String> {
    MODELS.iter().find(|m| m.id == id).ok_or_else(|| "Modèle de dictée inconnu".to_string())
}

fn whisper_dir(app: &AppHandle) -> Result<PathBuf, String> {
    Ok(llm_dir(app)?.join("whisper"))
}

fn engine_dir(app: &AppHandle) -> Result<PathBuf, String> {
    Ok(whisper_dir(app)?.join(format!("engine-{ENGINE_VERSION}")))
}

fn model_path(app: &AppHandle, m: &WhisperModel) -> Result<PathBuf, String> {
    Ok(whisper_dir(app)?.join(m.file))
}

fn engine_installed(app: &AppHandle) -> bool {
    engine_dir(app).map(|d| d.join(CLI_EXE).is_file()).unwrap_or(false)
}

/// Fichiers du zip whisper.cpp utiles à la transcription : `whisper-cli.exe` et ses DLL.
pub(crate) fn is_engine_file(name: &str) -> bool {
    let n = name.to_ascii_lowercase();
    if n.contains('/') || n.contains('\\') { return false; }
    n == CLI_EXE || n == "whisper.dll" || (n.starts_with("ggml") && n.ends_with(".dll"))
}

fn extract_engine(zip_path: &Path, dest: &Path) -> Result<(), String> {
    let tmp = dest.with_extension("tmp");
    let _ = std::fs::remove_dir_all(&tmp);
    std::fs::create_dir_all(&tmp).map_err(|e| e.to_string())?;
    let file = std::fs::File::open(zip_path).map_err(|e| e.to_string())?;
    let mut zip = zip::ZipArchive::new(file).map_err(|e| e.to_string())?;
    for i in 0..zip.len() {
        let mut entry = zip.by_index(i).map_err(|e| e.to_string())?;
        let Some(name) = entry.enclosed_name().and_then(|p| p.file_name().map(|n| n.to_string_lossy().to_string())) else { continue };
        if !entry.is_file() || !is_engine_file(&name) { continue; }
        let mut out = std::fs::File::create(tmp.join(&name)).map_err(|e| e.to_string())?;
        std::io::copy(&mut entry, &mut out).map_err(|e| e.to_string())?;
    }
    if !tmp.join(CLI_EXE).is_file() {
        let _ = std::fs::remove_dir_all(&tmp);
        return Err("Archive de la dictée incomplète".to_string());
    }
    let _ = std::fs::remove_dir_all(dest);
    std::fs::rename(&tmp, dest).map_err(|e| e.to_string())
}

// ─── Commandes ────────────────────────────────────────────────────────────────

#[derive(Serialize)]
pub struct WhisperModelInfo {
    id: &'static str,
    name: &'static str,
    size: u64,
    installed: bool,
}

#[derive(Serialize)]
pub struct WhisperStatus {
    engine_installed: bool,
    engine_size: u64,
    models: Vec<WhisperModelInfo>,
    recommended: &'static str,
}

#[tauri::command]
pub fn whisper_status(app: AppHandle) -> WhisperStatus {
    WhisperStatus {
        engine_installed: engine_installed(&app),
        engine_size: ENGINE_SIZE,
        models: MODELS.iter().map(|m| WhisperModelInfo {
            id: m.id, name: m.name, size: m.size,
            installed: model_path(&app, m).map(|p| p.is_file()).unwrap_or(false),
        }).collect(),
        recommended: RECOMMENDED,
    }
}

/// Installe le moteur (si besoin) et le modèle `id`. Progression : événement « llm-download »
/// avec kind = « whisper ».
#[tauri::command]
pub async fn whisper_install(app: AppHandle, state: State<'_, LlmState>, id: String) -> Result<(), String> {
    let m = model(&id)?;
    let _guard = DownloadGuard::take(&state)?;
    if !engine_installed(&app) {
        let zip_path = whisper_dir(&app)?.join(format!("whisper-{ENGINE_VERSION}.zip"));
        download_verified(&app, &state, &[ENGINE_URL, ENGINE_API_URL], &zip_path, ENGINE_SHA256, ENGINE_SIZE, "whisper", "engine").await?;
        let dest = engine_dir(&app)?;
        let res = tokio::task::spawn_blocking({
            let zip_path = zip_path.clone();
            move || extract_engine(&zip_path, &dest)
        }).await.map_err(|e| e.to_string())?;
        let _ = std::fs::remove_file(&zip_path);
        res?;
    }
    let dest = model_path(&app, m)?;
    if dest.is_file() { return Ok(()); }
    download_verified(&app, &state, &[&m.url()], &dest, m.sha256, m.size, "whisper", m.id).await
}

#[tauri::command]
pub fn whisper_delete_model(app: AppHandle, id: String) -> Result<(), String> {
    let path = model_path(&app, model(&id)?)?;
    if path.is_file() { std::fs::remove_file(&path).map_err(|e| e.to_string())?; }
    Ok(())
}

/// Langue passée à Whisper : celle de l'interface, ou détection automatique.
pub(crate) fn whisper_lang(lang: &str) -> &'static str {
    match lang { "fr" => "fr", "en" => "en", _ => "auto" }
}

/// Texte de la sortie de whisper-cli : sans les marqueurs de silence ou de bruit.
pub(crate) fn clean_transcript(raw: &str) -> String {
    raw.lines()
        .map(str::trim)
        .filter(|l| !l.is_empty())
        .filter(|l| !(l.starts_with('[') && l.ends_with(']')) && !(l.starts_with('(') && l.ends_with(')')))
        .collect::<Vec<_>>()
        .join(" ")
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ")
}

/// Transcrit un enregistrement : WAV brut dans le corps, modèle dans `x-model`,
/// langue dans `x-lang` (« fr », « en » ou « auto »).
#[tauri::command]
pub async fn whisper_transcribe(app: AppHandle, request: tauri::ipc::Request<'_>) -> Result<String, String> {
    let tauri::ipc::InvokeBody::Raw(bytes) = request.body() else { return Err("Enregistrement manquant".to_string()) };
    if bytes.len() > MAX_AUDIO_BYTES { return Err("Enregistrement trop long (environ une heure maximum)".to_string()); }
    if bytes.len() < 44 || &bytes[..4] != b"RIFF" || &bytes[8..12] != b"WAVE" { return Err("Enregistrement illisible".to_string()); }
    let header = |name: &str| request.headers().get(name).and_then(|v| v.to_str().ok()).unwrap_or_default().to_string();
    let m = model(&header("x-model")).or_else(|_| model(RECOMMENDED))?;
    let model_file = model_path(&app, m)?;
    if !engine_installed(&app) || !model_file.is_file() {
        return Err("Dictée non installée : cliquez sur le micro pour l'installer".to_string());
    }
    let lang = whisper_lang(&header("x-lang"));
    let dir = engine_dir(&app)?;
    let audio = whisper_dir(&app)?.join(format!("dictee-{}.wav", uuid::Uuid::new_v4()));
    std::fs::write(&audio, bytes).map_err(|e| e.to_string())?;

    let result = tokio::task::spawn_blocking({
        let audio = audio.clone();
        move || run_cli(&dir, &model_file, &audio, lang)
    }).await.map_err(|e| e.to_string());
    // L'enregistrement en clair ne reste pas sur le disque.
    let _ = std::fs::remove_file(&audio);
    result?
}

fn run_cli(dir: &Path, model_file: &Path, audio: &Path, lang: &str) -> Result<String, String> {
    let threads = std::thread::available_parallelism().map(|n| n.get().clamp(1, 8)).unwrap_or(4).to_string();
    let mut cmd = Command::new(dir.join(CLI_EXE));
    cmd.current_dir(dir)
        .arg("-m").arg(model_file)
        .arg("-f").arg(audio)
        .args(["-l", lang, "-t", &threads, "-nt", "-np"])
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());
    let mut child = hidden(&mut cmd).spawn().map_err(|e| format!("Impossible de lancer la dictée : {e}"))?;
    let mut stdout = child.stdout.take().ok_or("Dictée : sortie indisponible")?;
    let mut stderr = child.stderr.take().ok_or("Dictée : sortie indisponible")?;
    let out = std::thread::spawn(move || { let mut s = Vec::new(); let _ = std::io::Read::read_to_end(&mut stdout, &mut s); s });
    let err = std::thread::spawn(move || { let mut s = Vec::new(); let _ = std::io::Read::read_to_end(&mut stderr, &mut s); s });
    let start = Instant::now();
    let status = loop {
        match child.try_wait() {
            Ok(Some(st)) => break st,
            Ok(None) if start.elapsed() < TRANSCRIBE_TIMEOUT => std::thread::sleep(Duration::from_millis(100)),
            _ => { let _ = child.kill(); let _ = child.wait(); return Err("La dictée a pris trop de temps : essayez un modèle plus rapide".to_string()); }
        }
    };
    let text = String::from_utf8_lossy(&out.join().unwrap_or_default()).into_owned();
    if !status.success() {
        let log = String::from_utf8_lossy(&err.join().unwrap_or_default()).into_owned();
        let tail: Vec<&str> = log.lines().filter(|l| !l.trim().is_empty()).collect();
        return Err(format!("La dictée a échoué.\n{}", tail[tail.len().saturating_sub(3)..].join("\n")));
    }
    Ok(clean_transcript(&text))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn catalog_is_consistent() {
        assert_eq!(ENGINE_SHA256.len(), 64);
        assert!(ENGINE_URL.starts_with("https://github.com/ggml-org/whisper.cpp/releases/download/"));
        for m in MODELS {
            assert_eq!(m.sha256.len(), 64, "{}", m.id);
            assert!(m.sha256.chars().all(|c| c.is_ascii_hexdigit() && !c.is_ascii_uppercase()), "{}", m.id);
            assert!(m.url().starts_with("https://huggingface.co/ggerganov/whisper.cpp/"), "{}", m.id);
            assert!(m.file.ends_with(".bin") && m.size > 50_000_000, "{}", m.id);
        }
        assert!(model(RECOMMENDED).is_ok());
    }

    #[test]
    fn only_transcription_files_are_extracted() {
        for ok in ["whisper-cli.exe", "whisper.dll", "ggml.dll", "ggml-base.dll", "ggml-cpu-haswell.dll"] {
            assert!(is_engine_file(ok), "{ok}");
        }
        for no in ["whisper-server.exe", "llama.dll", "SDL2.dll", "main.exe", "../whisper.dll", "Release/whisper-cli.exe"] {
            assert!(!is_engine_file(no), "{no}");
        }
    }

    #[test]
    fn transcript_is_cleaned() {
        assert_eq!(clean_transcript(" Bonjour à tous.\n\n [BLANK_AUDIO]\n Ensuite,  on commence.\n (rires)\n"), "Bonjour à tous. Ensuite, on commence.");
        assert_eq!(whisper_lang("fr"), "fr");
        assert_eq!(whisper_lang("de"), "auto");
    }
}
