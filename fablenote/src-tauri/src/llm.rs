//! IA intégrée : llama.cpp (`llama-server`) tourne sur ce PC, rien ne quitte la machine.
//!
//! - Le moteur et les modèles sont téléchargés à la demande, uniquement depuis
//!   des adresses figées dans ce fichier, et vérifiés par leur empreinte SHA-256.
//! - Le serveur n'écoute que sur 127.0.0.1, avec une clé aléatoire à chaque
//!   lancement et sans interface web. Il est rattaché à NATIA (Job Object
//!   Windows) : il s'arrête avec l'app, même en cas de plantage.
//! - Il démarre au premier message envoyé à l'IA intégrée, pas avant.

use std::io::Write;
use std::path::{Path, PathBuf};
use std::process::{Child, Command, Stdio};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;
use std::time::{Duration, Instant};

use rand::RngCore;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use tauri::{AppHandle, Emitter, Manager, State};

// ─── Moteur et catalogue ──────────────────────────────────────────────────────

const ENGINE_VERSION: &str = "b11476";
const ENGINE_URL: &str = "https://github.com/ggml-org/llama.cpp/releases/download/b11476/llama-b11476-bin-win-vulkan-x64.zip";
const ENGINE_SHA256: &str = "5c71e7b749697da4a8d46e9ee55486845cbba27c9dfbecb4007f31ba6610d523";
const ENGINE_SIZE: u64 = 33_380_424;
/// Même fichier par l'API de GitHub (identifiant de l'asset) : sert de secours quand
/// l'adresse de téléchargement habituelle répond 5xx (panne passagère vue le 2026-11-09).
const ENGINE_API_URL: &str = "https://api.github.com/repos/ggml-org/llama.cpp/releases/assets/619015069";
const SERVER_EXE: &str = "llama-server.exe";

pub const PROGRESS_EVENT: &str = "llm-download";
const CONTEXT_SIZE: &str = "8192";
const START_TIMEOUT: Duration = Duration::from_secs(240);

pub struct CatalogModel {
    pub id: &'static str,
    pub name: &'static str,
    repo: &'static str,
    file: &'static str,
    sha256: &'static str,
    pub size: u64,
    pub license: &'static str,
    pub license_url: &'static str,
}

impl CatalogModel {
    fn url(&self) -> String {
        format!("https://huggingface.co/{}/resolve/main/{}", self.repo, self.file)
    }
}

/// Modèles proposés, tous en libre téléchargement (sans compte), quantifiés en Q4_K_M.
pub const CATALOG: &[CatalogModel] = &[
    CatalogModel {
        id: "gemma3-1b", name: "Gemma 3 1B",
        repo: "ggml-org/gemma-3-1b-it-GGUF", file: "gemma-3-1b-it-Q4_K_M.gguf",
        sha256: "8ccc5cd1f1b3602548715ae25a66ed73fd5dc68a210412eea643eb20eb75a135", size: 806_058_240,
        license: "Gemma", license_url: "https://ai.google.dev/gemma/terms",
    },
    CatalogModel {
        id: "gemma3-4b", name: "Gemma 3 4B",
        repo: "ggml-org/gemma-3-4b-it-GGUF", file: "gemma-3-4b-it-Q4_K_M.gguf",
        sha256: "882e8d2db44dc554fb0ea5077cb7e4bc49e7342a1f0da57901c0802ea21a0863", size: 2_489_757_856,
        license: "Gemma", license_url: "https://ai.google.dev/gemma/terms",
    },
    CatalogModel {
        id: "phi4-mini", name: "Phi-4 mini",
        repo: "unsloth/Phi-4-mini-instruct-GGUF", file: "Phi-4-mini-instruct-Q4_K_M.gguf",
        sha256: "88c00229914083cd112853aab84ed51b87bdf6b9ce42f532d8c85c7c63b1730a", size: 2_491_874_272,
        license: "MIT", license_url: "https://huggingface.co/microsoft/Phi-4-mini-instruct/blob/main/LICENSE",
    },
    CatalogModel {
        id: "mistral-7b", name: "Mistral 7B",
        repo: "bartowski/Mistral-7B-Instruct-v0.3-GGUF", file: "Mistral-7B-Instruct-v0.3-Q4_K_M.gguf",
        sha256: "1270d22c0fbb3d092fb725d4d96c457b7b687a5f5a715abe1e818da303e562b6", size: 4_372_812_000,
        license: "Apache 2.0", license_url: "https://www.apache.org/licenses/LICENSE-2.0",
    },
    CatalogModel {
        id: "gemma3-12b", name: "Gemma 3 12B",
        repo: "ggml-org/gemma-3-12b-it-GGUF", file: "gemma-3-12b-it-Q4_K_M.gguf",
        sha256: "7bb69bff3f48a7b642355d64a90e481182a7794707b3133890646b1efa778ff5", size: 7_300_574_976,
        license: "Gemma", license_url: "https://ai.google.dev/gemma/terms",
    },
];

/// Modèle d'« embeddings » de la recherche intelligente dans les notes (« Toutes mes notes ») :
/// il transforme un texte en vecteur de sens, pour trouver une note qui parle de « dépenses »
/// quand on demande « budget ». Multilingue, licence MIT.
pub const EMBED_MODEL: CatalogModel = CatalogModel {
    id: "bge-m3", name: "BGE-M3",
    repo: "ggml-org/bge-m3-Q8_0-GGUF", file: "bge-m3-q8_0.gguf",
    sha256: "aa473d51f451a22f0fcf39ba3330c14bed38a385712b1113440f69df4047a173", size: 634_553_760,
    license: "MIT", license_url: "https://huggingface.co/BAAI/bge-m3",
};

fn catalog_model(id: &str) -> Result<&'static CatalogModel, String> {
    CATALOG.iter().chain(std::iter::once(&EMBED_MODEL)).find(|m| m.id == id).ok_or_else(|| "Modèle inconnu".to_string())
}

// ─── Modèles personnels ───────────────────────────────────────────────────────
//
// Fichiers .gguf téléchargés par l'utilisateur (Hugging Face…). Ils ne sont pas copiés :
// NATIA retient leur emplacement (llm/custom_models.json) et les lance avec le même moteur.

const CUSTOM_PREFIX: &str = "perso-";
const CUSTOM_LIST: &str = "custom_models.json";
/// En dessous, ce n'est pas un modèle de langage utilisable.
const CUSTOM_MIN_SIZE: u64 = 10_000_000;

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct CustomModel {
    pub id: String,
    pub name: String,
    pub path: String,
    pub size: u64,
}

/// Identifiant stable d'un fichier : le même chemin donne le même identifiant.
pub(crate) fn custom_id(path: &str) -> String {
    let digest = Sha256::digest(path.to_lowercase().as_bytes());
    format!("{}{}", CUSTOM_PREFIX, &hex(&digest)[..12])
}

/// Nom affiché : le nom du fichier sans « .gguf ».
pub(crate) fn custom_name(path: &Path) -> String {
    path.file_stem().map(|s| s.to_string_lossy().to_string()).unwrap_or_else(|| "Modèle".to_string())
}

/// Vérifie qu'un fichier est bien un modèle GGUF (extension et signature) et renvoie sa taille.
pub(crate) fn check_gguf(path: &Path) -> Result<u64, String> {
    let ext_ok = path.extension().map(|e| e.eq_ignore_ascii_case("gguf")).unwrap_or(false);
    if !ext_ok { return Err("ce n'est pas un fichier .gguf".to_string()); }
    let mut magic = [0u8; 4];
    let mut f = std::fs::File::open(path).map_err(|e| e.to_string())?;
    std::io::Read::read_exact(&mut f, &mut magic).map_err(|_| "fichier illisible ou vide".to_string())?;
    if &magic != b"GGUF" { return Err("ce fichier n'est pas un modèle GGUF valide".to_string()); }
    let size = f.metadata().map_err(|e| e.to_string())?.len();
    if size < CUSTOM_MIN_SIZE { return Err("fichier trop petit pour être un modèle".to_string()); }
    Ok(size)
}

fn custom_list_path(app: &AppHandle) -> Result<PathBuf, String> {
    Ok(llm_dir(app)?.join(CUSTOM_LIST))
}

fn load_custom(app: &AppHandle) -> Vec<CustomModel> {
    custom_list_path(app)
        .ok()
        .and_then(|p| std::fs::read_to_string(p).ok())
        .and_then(|s| serde_json::from_str(&s).ok())
        .unwrap_or_default()
}

fn save_custom(app: &AppHandle, list: &[CustomModel]) -> Result<(), String> {
    let path = custom_list_path(app)?;
    if let Some(dir) = path.parent() { std::fs::create_dir_all(dir).map_err(|e| e.to_string())?; }
    let json = serde_json::to_string_pretty(list).map_err(|e| e.to_string())?;
    std::fs::write(path, json).map_err(|e| e.to_string())
}

/// Ajoute des fichiers à la liste (ceux déjà présents sont ignorés). Renvoie (liste, ajoutés, erreurs).
pub(crate) fn add_to_list(mut list: Vec<CustomModel>, paths: &[String]) -> (Vec<CustomModel>, usize, Vec<String>) {
    let mut added = 0;
    let mut errors = Vec::new();
    for raw in paths {
        let path = Path::new(raw);
        let id = custom_id(raw);
        if list.iter().any(|m| m.id == id) { continue; }
        match check_gguf(path) {
            Ok(size) => {
                list.push(CustomModel { id, name: custom_name(path), path: raw.clone(), size });
                added += 1;
            }
            Err(e) => errors.push(format!("{} : {}", custom_name(path), e)),
        }
    }
    (list, added, errors)
}

/// Modèle à lancer : du catalogue (dans le dossier de NATIA) ou personnel (là où il est).
struct ModelRef {
    id: String,
    name: String,
    path: PathBuf,
    custom: bool,
}

fn catalog_ref(app: &AppHandle, m: &CatalogModel) -> Result<ModelRef, String> {
    Ok(ModelRef { id: m.id.to_string(), name: m.name.to_string(), path: model_path(app, m)?, custom: false })
}

fn resolve_model(app: &AppHandle, id: &str) -> Result<ModelRef, String> {
    if id.starts_with(CUSTOM_PREFIX) {
        let m = load_custom(app).into_iter().find(|m| m.id == id).ok_or("Modèle personnel inconnu : ajoutez-le à nouveau (Paramètres → Intelligence artificielle)")?;
        return Ok(ModelRef { id: m.id, name: m.name, path: PathBuf::from(m.path), custom: true });
    }
    catalog_ref(app, catalog_model(id)?)
}

#[derive(Serialize)]
pub struct AddReport {
    added: usize,
    errors: Vec<String>,
}

#[tauri::command]
pub fn llm_add_custom_models(app: AppHandle, paths: Vec<String>) -> Result<AddReport, String> {
    let (list, added, errors) = add_to_list(load_custom(&app), &paths);
    if added > 0 { save_custom(&app, &list)?; }
    Ok(AddReport { added, errors })
}

/// Retire un modèle personnel de la liste. Le fichier, lui, reste où il est.
#[tauri::command]
pub async fn llm_remove_custom_model(app: AppHandle, state: State<'_, LlmState>, id: String) -> Result<(), String> {
    {
        let mut server = state.server.lock().await;
        if server.as_ref().is_some_and(|s| s.model_id == id) {
            if let Some(mut s) = server.take() { let _ = s.child.kill(); let _ = s.child.wait(); }
        }
    }
    let list: Vec<CustomModel> = load_custom(&app).into_iter().filter(|m| m.id != id).collect();
    save_custom(&app, &list)
}

/// Modèle conseillé selon la mémoire de la carte graphique dédiée et la RAM (en Go).
pub(crate) fn recommend(ram_gb: f64, vram_gb: f64) -> &'static str {
    if vram_gb >= 10.0 { "gemma3-12b" }
    else if vram_gb >= 6.0 { "mistral-7b" }
    else if vram_gb >= 3.5 || ram_gb >= 15.0 { "gemma3-4b" }
    else { "gemma3-1b" }
}

// ─── État ─────────────────────────────────────────────────────────────────────

struct Server {
    child: Child,
    port: u16,
    key: String,
    model_id: String,
}

#[derive(Clone, Serialize)]
pub struct Gpu {
    pub device: String,
    pub name: String,
    pub vram_mib: u64,
    pub integrated: bool,
}

#[derive(Default)]
pub struct LlmState {
    server: tokio::sync::Mutex<Option<Server>>,
    /// Second serveur, en mode embeddings, pour la recherche intelligente dans les notes.
    embed_server: tokio::sync::Mutex<Option<Server>>,
    downloading: AtomicBool,
    cancel: AtomicBool,
    gpus: Mutex<Option<Vec<Gpu>>>,
    #[cfg(windows)]
    job: Mutex<Option<usize>>,
}

pub(crate) fn llm_dir(app: &AppHandle) -> Result<PathBuf, String> {
    Ok(app.path().app_data_dir().map_err(|e| e.to_string())?.join("llm"))
}

fn engine_dir(app: &AppHandle) -> Result<PathBuf, String> {
    Ok(llm_dir(app)?.join(format!("engine-{}", ENGINE_VERSION)))
}

fn models_dir(app: &AppHandle) -> Result<PathBuf, String> {
    Ok(llm_dir(app)?.join("models"))
}

fn model_path(app: &AppHandle, m: &CatalogModel) -> Result<PathBuf, String> {
    Ok(models_dir(app)?.join(m.file))
}

fn engine_installed(app: &AppHandle) -> bool {
    engine_dir(app).map(|d| d.join(SERVER_EXE).is_file()).unwrap_or(false)
}

/// Lance une commande sans ouvrir de fenêtre de console.
pub(crate) fn hidden(cmd: &mut Command) -> &mut Command {
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(0x0800_0000); // CREATE_NO_WINDOW
    }
    cmd
}

// ─── Matériel ─────────────────────────────────────────────────────────────────

fn total_ram_gb() -> f64 {
    #[cfg(windows)]
    {
        use windows_sys::Win32::System::SystemInformation::{GlobalMemoryStatusEx, MEMORYSTATUSEX};
        let mut s: MEMORYSTATUSEX = unsafe { std::mem::zeroed() };
        s.dwLength = std::mem::size_of::<MEMORYSTATUSEX>() as u32;
        if unsafe { GlobalMemoryStatusEx(&mut s) } != 0 {
            return s.ullTotalPhys as f64 / (1024.0 * 1024.0 * 1024.0);
        }
    }
    0.0
}

fn is_integrated(name: &str) -> bool {
    let n = name.to_lowercase();
    ["intel(r) uhd", "intel(r) hd", "intel(r) iris", "radeon(tm) graphics", "radeon graphics", "microsoft basic"]
        .iter()
        .any(|p| n.contains(p))
}

/// Lignes de `llama-server --list-devices` : `  Vulkan1: NVIDIA GeForce RTX 3050 (3962 MiB, 3367 MiB free)`.
pub(crate) fn parse_devices(output: &str) -> Vec<Gpu> {
    output
        .lines()
        .filter_map(|line| {
            let line = line.trim();
            let (device, rest) = line.split_once(": ")?;
            if device.is_empty() || device.contains(' ') { return None; }
            let open = rest.rfind(" (")?;
            let name = rest[..open].trim().to_string();
            let vram_mib = rest[open + 2..].split_whitespace().next()?.parse().ok()?;
            Some(Gpu { device: device.to_string(), integrated: is_integrated(&name), name, vram_mib })
        })
        .collect()
}

/// Carte graphique à utiliser : la carte dédiée la mieux dotée, sinon laisser llama.cpp choisir.
pub(crate) fn pick_gpu(gpus: &[Gpu]) -> Option<&Gpu> {
    gpus.iter().filter(|g| !g.integrated).max_by_key(|g| g.vram_mib)
}

fn detect_gpus(app: &AppHandle, state: &LlmState) -> Vec<Gpu> {
    if let Some(g) = state.gpus.lock().ok().and_then(|g| g.clone()) { return g; }
    let Ok(dir) = engine_dir(app) else { return vec![] };
    let out = hidden(Command::new(dir.join(SERVER_EXE)).arg("--list-devices").current_dir(&dir)).output();
    let gpus = out
        .map(|o| parse_devices(&format!("{}\n{}", String::from_utf8_lossy(&o.stdout), String::from_utf8_lossy(&o.stderr))))
        .unwrap_or_default();
    if let Ok(mut g) = state.gpus.lock() { *g = Some(gpus.clone()); }
    gpus
}

// ─── Statut ───────────────────────────────────────────────────────────────────

#[derive(Serialize)]
pub struct ModelInfo {
    id: &'static str,
    name: &'static str,
    size: u64,
    license: &'static str,
    license_url: &'static str,
    installed: bool,
}

#[derive(Serialize)]
pub struct CustomModelInfo {
    id: String,
    name: String,
    path: String,
    size: u64,
    /// Faux si le fichier a été déplacé ou supprimé.
    available: bool,
}

#[derive(Serialize)]
pub struct LlmStatus {
    engine_installed: bool,
    engine_version: &'static str,
    engine_size: u64,
    models: Vec<ModelInfo>,
    embed_model: ModelInfo,
    custom_models: Vec<CustomModelInfo>,
    recommended: &'static str,
    ram_gb: f64,
    gpu: Option<Gpu>,
    running: Option<String>,
    downloading: bool,
}

#[tauri::command]
pub async fn llm_status(app: AppHandle, state: State<'_, LlmState>) -> Result<LlmStatus, String> {
    let installed = engine_installed(&app);
    let gpus = if installed { detect_gpus(&app, &state) } else { vec![] };
    let gpu = pick_gpu(&gpus).cloned();
    let ram_gb = total_ram_gb();
    let vram_gb = gpu.as_ref().map(|g| g.vram_mib as f64 / 1024.0).unwrap_or(0.0);
    let info = |m: &'static CatalogModel| ModelInfo {
        id: m.id, name: m.name, size: m.size, license: m.license, license_url: m.license_url,
        installed: model_path(&app, m).map(|p| p.is_file()).unwrap_or(false),
    };
    let models = CATALOG.iter().map(info).collect();
    let embed_model = info(&EMBED_MODEL);
    let custom_models = load_custom(&app)
        .into_iter()
        .map(|m| CustomModelInfo { available: Path::new(&m.path).is_file(), id: m.id, name: m.name, path: m.path, size: m.size })
        .collect();
    let running = state.server.lock().await.as_ref().map(|s| s.model_id.clone());
    Ok(LlmStatus {
        engine_installed: installed,
        engine_version: ENGINE_VERSION,
        engine_size: ENGINE_SIZE,
        models,
        embed_model,
        custom_models,
        recommended: recommend(ram_gb, vram_gb),
        ram_gb,
        gpu,
        running,
        downloading: state.downloading.load(Ordering::SeqCst),
    })
}

// ─── Téléchargements vérifiés ─────────────────────────────────────────────────

#[derive(Clone, Serialize)]
struct Progress<'a> {
    kind: &'a str,
    id: &'a str,
    received: u64,
    total: u64,
}

fn hex(bytes: &[u8]) -> String {
    bytes.iter().map(|b| format!("{:02x}", b)).collect()
}

/// Télécharge `url` vers `dest` en vérifiant la taille et l'empreinte SHA-256.
/// Le fichier n'apparaît à `dest` qu'une fois vérifié.
/// Demande le fichier aux adresses `urls` dans l'ordre, en réessayant les erreurs
/// passagères (réseau, 5xx, 429) avec une attente croissante. Une 404 ou 403 est définitive.
async fn open_download(client: &reqwest::Client, state: &LlmState, urls: &[&str]) -> Result<reqwest::Response, String> {
    let mut last = String::new();
    for (i, url) in urls.iter().enumerate() {
        for attempt in 0..3u64 {
            if state.cancel.load(Ordering::SeqCst) { return Err("Téléchargement annulé".to_string()); }
            if attempt > 0 || i > 0 { tokio::time::sleep(Duration::from_secs(2 * attempt + 1)).await; }
            match client.get(*url).header(reqwest::header::ACCEPT, "application/octet-stream").send().await {
                Ok(r) if r.status().is_success() => return Ok(r),
                Ok(r) => {
                    let status = r.status();
                    last = status.to_string();
                    if !(status.is_server_error() || status == reqwest::StatusCode::TOO_MANY_REQUESTS) { break; }
                }
                Err(e) => last = e.to_string(),
            }
        }
    }
    Err(format!("Téléchargement impossible : {}", last))
}

pub(crate) async fn download_verified(
    app: &AppHandle, state: &LlmState, urls: &[&str], dest: &Path,
    sha256: &str, size: u64, kind: &str, id: &str,
) -> Result<(), String> {
    if let Some(parent) = dest.parent() { std::fs::create_dir_all(parent).map_err(|e| e.to_string())?; }
    let part = dest.with_extension("part");
    let client = reqwest::Client::builder()
        .connect_timeout(Duration::from_secs(30))
        .user_agent("NATIA")
        .build()
        .map_err(|e| e.to_string())?;
    let mut resp = open_download(&client, state, urls).await?;

    let result = async {
        let mut file = std::fs::File::create(&part).map_err(|e| e.to_string())?;
        let mut hasher = Sha256::new();
        let mut received: u64 = 0;
        let mut last_emit = Instant::now() - Duration::from_secs(1);
        while let Some(chunk) = resp.chunk().await.map_err(|e| format!("Téléchargement interrompu : {}", e))? {
            if state.cancel.load(Ordering::SeqCst) { return Err("Téléchargement annulé".to_string()); }
            received += chunk.len() as u64;
            if received > size { return Err("Fichier plus gros que prévu : téléchargement refusé".to_string()); }
            hasher.update(&chunk);
            file.write_all(&chunk).map_err(|e| e.to_string())?;
            if last_emit.elapsed() >= Duration::from_millis(250) {
                last_emit = Instant::now();
                let _ = app.emit(PROGRESS_EVENT, Progress { kind, id, received, total: size });
            }
        }
        file.flush().map_err(|e| e.to_string())?;
        drop(file);
        if received != size { return Err("Téléchargement incomplet".to_string()); }
        if hex(&hasher.finalize()) != sha256 {
            return Err("Empreinte du fichier incorrecte : téléchargement refusé".to_string());
        }
        let _ = app.emit(PROGRESS_EVENT, Progress { kind, id, received, total: size });
        std::fs::rename(&part, dest).map_err(|e| e.to_string())
    }
    .await;
    if result.is_err() { let _ = std::fs::remove_file(&part); }
    result
}

/// Un seul téléchargement à la fois.
pub(crate) struct DownloadGuard<'a>(&'a LlmState);

impl<'a> DownloadGuard<'a> {
    pub(crate) fn take(state: &'a LlmState) -> Result<Self, String> {
        if state.downloading.swap(true, Ordering::SeqCst) {
            return Err("Un téléchargement est déjà en cours".to_string());
        }
        state.cancel.store(false, Ordering::SeqCst);
        Ok(Self(state))
    }
}

impl Drop for DownloadGuard<'_> {
    fn drop(&mut self) { self.0.downloading.store(false, Ordering::SeqCst); }
}

/// Fichiers du zip llama.cpp utiles au serveur : `llama-server.exe`, les DLL et les licences.
pub(crate) fn is_engine_file(name: &str) -> bool {
    let n = name.to_ascii_lowercase();
    if n.contains('/') || n.contains('\\') { return false; }
    if n == SERVER_EXE || n.starts_with("license") { return true; }
    n.ends_with(".dll") && (!n.ends_with("-impl.dll") || n == "llama-server-impl.dll")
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
    if !tmp.join(SERVER_EXE).is_file() {
        let _ = std::fs::remove_dir_all(&tmp);
        return Err("Archive du moteur incomplète".to_string());
    }
    let _ = std::fs::remove_dir_all(dest);
    std::fs::rename(&tmp, dest).map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn llm_install_engine(app: AppHandle, state: State<'_, LlmState>) -> Result<(), String> {
    if engine_installed(&app) { return Ok(()); }
    let _guard = DownloadGuard::take(&state)?;
    let zip_path = llm_dir(&app)?.join(format!("engine-{}.zip", ENGINE_VERSION));
    download_verified(&app, &state, &[ENGINE_URL, ENGINE_API_URL], &zip_path, ENGINE_SHA256, ENGINE_SIZE, "engine", ENGINE_VERSION).await?;
    let dest = engine_dir(&app)?;
    let res = tokio::task::spawn_blocking({
        let zip_path = zip_path.clone();
        move || extract_engine(&zip_path, &dest)
    })
    .await
    .map_err(|e| e.to_string())?;
    let _ = std::fs::remove_file(&zip_path);
    if let Ok(mut g) = state.gpus.lock() { *g = None; }
    res
}

#[tauri::command]
pub async fn llm_download_model(app: AppHandle, state: State<'_, LlmState>, id: String) -> Result<(), String> {
    let m = catalog_model(&id)?;
    let dest = model_path(&app, m)?;
    if dest.is_file() { return Ok(()); }
    let _guard = DownloadGuard::take(&state)?;
    download_verified(&app, &state, &[&m.url()], &dest, m.sha256, m.size, "model", m.id).await
}

#[tauri::command]
pub fn llm_cancel_download(state: State<'_, LlmState>) {
    state.cancel.store(true, Ordering::SeqCst);
}

#[tauri::command]
pub async fn llm_delete_model(app: AppHandle, state: State<'_, LlmState>, id: String) -> Result<(), String> {
    let m = catalog_model(&id)?;
    for slot in [&state.server, &state.embed_server] {
        let mut server = slot.lock().await;
        if server.as_ref().is_some_and(|s| s.model_id == m.id) {
            if let Some(mut s) = server.take() { let _ = s.child.kill(); let _ = s.child.wait(); }
        }
    }
    let path = model_path(&app, m)?;
    if path.is_file() { std::fs::remove_file(&path).map_err(|e| e.to_string())?; }
    Ok(())
}

// ─── Serveur ──────────────────────────────────────────────────────────────────

/// Rattache le serveur à NATIA : Windows le termine quand NATIA se ferme, même brutalement.
#[cfg(windows)]
fn attach_to_job(state: &LlmState, child: &Child) {
    use std::os::windows::io::AsRawHandle;
    use windows_sys::Win32::System::JobObjects::{
        AssignProcessToJobObject, CreateJobObjectW, JobObjectExtendedLimitInformation, SetInformationJobObject,
        JOBOBJECT_EXTENDED_LIMIT_INFORMATION, JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE,
    };
    let Ok(mut job) = state.job.lock() else { return };
    if job.is_none() {
        unsafe {
            let handle = CreateJobObjectW(std::ptr::null(), std::ptr::null());
            if handle.is_null() { return; }
            let mut info: JOBOBJECT_EXTENDED_LIMIT_INFORMATION = std::mem::zeroed();
            info.BasicLimitInformation.LimitFlags = JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE;
            SetInformationJobObject(
                handle,
                JobObjectExtendedLimitInformation,
                &info as *const _ as *const core::ffi::c_void,
                std::mem::size_of::<JOBOBJECT_EXTENDED_LIMIT_INFORMATION>() as u32,
            );
            *job = Some(handle as usize);
        }
    }
    if let Some(h) = *job {
        unsafe { AssignProcessToJobObject(h as _, child.as_raw_handle() as _); }
    }
}

fn free_port() -> Result<u16, String> {
    let listener = std::net::TcpListener::bind("127.0.0.1:0").map_err(|e| e.to_string())?;
    Ok(listener.local_addr().map_err(|e| e.to_string())?.port())
}

fn local_client() -> Result<reqwest::Client, String> {
    reqwest::Client::builder().no_proxy().build().map_err(|e| e.to_string())
}

fn log_tail(path: &Path) -> String {
    let text = std::fs::read_to_string(path).unwrap_or_default();
    let lines: Vec<&str> = text.lines().filter(|l| !l.trim().is_empty()).collect();
    lines[lines.len().saturating_sub(4)..].join("\n")
}

/// Démarre le serveur pour `model_id` (ou réutilise celui qui tourne) et renvoie (port, clé).
async fn ensure_server(app: &AppHandle, state: &LlmState, model_id: &str) -> Result<(u16, String), String> {
    let m = resolve_model(app, model_id)?;
    start_server(app, state, &state.server, m, &["-c", CONTEXT_SIZE, "-np", "1"]).await
}

async fn start_server(
    app: &AppHandle, state: &LlmState, slot: &tokio::sync::Mutex<Option<Server>>,
    m: ModelRef, args: &[&str],
) -> Result<(u16, String), String> {
    let mut server = slot.lock().await;
    if let Some(s) = server.as_mut() {
        if s.model_id == m.id && s.child.try_wait().map(|st| st.is_none()).unwrap_or(false) {
            return Ok((s.port, s.key.clone()));
        }
        let _ = s.child.kill();
        let _ = s.child.wait();
        *server = None;
    }

    if !engine_installed(app) { return Err("IA intégrée non installée : Paramètres → Intelligence artificielle".to_string()); }
    let model = m.path.clone();
    if !model.is_file() {
        return Err(if m.custom {
            format!("Fichier du modèle {} introuvable (déplacé ou supprimé ?) : ajoutez-le à nouveau dans Paramètres → Intelligence artificielle", m.name)
        } else {
            format!("Modèle {} non téléchargé : Paramètres → Intelligence artificielle", m.name)
        });
    }

    let dir = engine_dir(app)?;
    let port = free_port()?;
    let mut key_bytes = [0u8; 24];
    rand::thread_rng().fill_bytes(&mut key_bytes);
    let key = hex(&key_bytes);
    let log_path = llm_dir(app)?.join(if std::ptr::eq(slot, &state.embed_server) { "embed-server.log" } else { "server.log" });
    let log = std::fs::File::create(&log_path).map_err(|e| e.to_string())?;
    let gpu = pick_gpu(&detect_gpus(app, state)).map(|g| g.device.clone());

    let mut cmd = Command::new(dir.join(SERVER_EXE));
    cmd.current_dir(&dir)
        .arg("-m").arg(&model)
        .args(["--host", "127.0.0.1", "--port", &port.to_string(), "--api-key", &key])
        .args(["--no-webui", "--offline"])
        .args(args)
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::from(log));
    if let Some(dev) = &gpu { cmd.args(["--device", dev]); }
    let mut child = hidden(&mut cmd).spawn().map_err(|e| format!("Impossible de démarrer l'IA intégrée : {}", e))?;
    #[cfg(windows)]
    attach_to_job(state, &child);

    // Attente du chargement du modèle (quelques secondes à quelques minutes sans carte graphique).
    let client = local_client()?;
    let health = format!("http://127.0.0.1:{}/health", port);
    let started = Instant::now();
    loop {
        if let Ok(Some(_)) = child.try_wait() {
            return Err(format!("L'IA intégrée s'est arrêtée au démarrage.\n{}", log_tail(&log_path)));
        }
        if started.elapsed() > START_TIMEOUT {
            let _ = child.kill();
            let _ = child.wait();
            return Err("L'IA intégrée met trop de temps à démarrer : essayez un modèle plus petit.".to_string());
        }
        if let Ok(r) = client.get(&health).bearer_auth(&key).send().await {
            if r.status().is_success() { break; }
        }
        tokio::time::sleep(Duration::from_millis(400)).await;
    }

    *server = Some(Server { child, port, key: key.clone(), model_id: m.id });
    Ok((port, key))
}

pub fn shutdown(app: &AppHandle) {
    if let Some(state) = app.try_state::<LlmState>() {
        for slot in [&state.server, &state.embed_server] {
            if let Ok(mut server) = slot.try_lock() {
                if let Some(mut s) = server.take() { let _ = s.child.kill(); let _ = s.child.wait(); }
            }
        }
    }
}

// ─── Embeddings (recherche intelligente dans les notes) ───────────────────────

/// Le modèle d'embeddings et le moteur sont-ils installés ?
pub(crate) fn embeddings_available(app: &AppHandle) -> bool {
    engine_installed(app) && model_path(app, &EMBED_MODEL).map(|p| p.is_file()).unwrap_or(false)
}

/// Taille de lot du serveur d'embeddings : un extrait doit y tenir en entier.
const EMBED_BATCH: &str = "2048";

/// Vecteurs de sens des `texts`, normalisés (le produit scalaire donne la similarité cosinus).
pub(crate) async fn embed(app: &AppHandle, state: &LlmState, texts: &[String]) -> Result<Vec<Vec<f32>>, String> {
    if texts.is_empty() { return Ok(vec![]); }
    let (port, key) = start_server(
        app, state, &state.embed_server, catalog_ref(app, &EMBED_MODEL)?,
        &["--embedding", "-c", EMBED_BATCH, "-b", EMBED_BATCH, "-ub", EMBED_BATCH, "-np", "1"],
    ).await?;
    let resp = local_client()?
        .post(format!("http://127.0.0.1:{}/v1/embeddings", port))
        .bearer_auth(&key)
        .json(&serde_json::json!({ "input": texts }))
        .send()
        .await
        .map_err(|e| format!("Recherche intelligente : {}", e))?;
    if !resp.status().is_success() {
        let status = resp.status();
        return Err(format!("Recherche intelligente {} : {}", status, resp.text().await.unwrap_or_default()));
    }
    let json: serde_json::Value = resp.json().await.map_err(|e| e.to_string())?;
    let data = json["data"].as_array().ok_or("Recherche intelligente : réponse inattendue")?;
    let mut out = vec![Vec::new(); texts.len()];
    for item in data {
        let i = item["index"].as_u64().unwrap_or(0) as usize;
        let v: Vec<f32> = item["embedding"].as_array().map(|a| a.iter().filter_map(|x| x.as_f64()).map(|x| x as f32).collect()).unwrap_or_default();
        if i < out.len() { out[i] = normalize(v); }
    }
    if out.iter().any(|v| v.is_empty()) { return Err("Recherche intelligente : réponse incomplète".to_string()); }
    Ok(out)
}

pub(crate) fn normalize(mut v: Vec<f32>) -> Vec<f32> {
    let norm = v.iter().map(|x| x * x).sum::<f32>().sqrt();
    if norm > 0.0 { v.iter_mut().for_each(|x| *x /= norm); }
    v
}

#[tauri::command]
pub async fn llm_stop(state: State<'_, LlmState>) -> Result<(), String> {
    if let Some(mut s) = state.server.lock().await.take() { let _ = s.child.kill(); let _ = s.child.wait(); }
    Ok(())
}

// ─── Chat ─────────────────────────────────────────────────────────────────────

fn chat_payload(system: &str, message: &str, temperature: f64, history: Option<Vec<serde_json::Value>>, stream: bool) -> serde_json::Value {
    let mut messages = vec![serde_json::json!({"role": "system", "content": system})];
    if let Some(h) = history { messages.extend(h); }
    messages.push(serde_json::json!({"role": "user", "content": message}));
    serde_json::json!({ "messages": messages, "temperature": temperature, "stream": stream })
}

#[tauri::command]
pub async fn llm_chat(
    app: AppHandle, state: State<'_, LlmState>,
    model_id: String, system: String, message: String, temperature: f64,
) -> Result<String, String> {
    let (port, key) = ensure_server(&app, &state, &model_id).await?;
    let resp = local_client()?
        .post(format!("http://127.0.0.1:{}/v1/chat/completions", port))
        .bearer_auth(&key)
        .json(&chat_payload(&system, &message, temperature, None, false))
        .send()
        .await
        .map_err(|e| format!("IA intégrée : {}", e))?;
    if !resp.status().is_success() {
        let status = resp.status();
        return Err(format!("IA intégrée {} : {}", status, resp.text().await.unwrap_or_default()));
    }
    let json: serde_json::Value = resp.json().await.map_err(|e| e.to_string())?;
    Ok(json["choices"][0]["message"]["content"].as_str().unwrap_or("").trim().to_string())
}

/// Découpe un flux SSE en lignes complètes, sans couper un caractère UTF-8 entre deux morceaux.
pub(crate) fn take_lines(buf: &mut Vec<u8>) -> Vec<String> {
    let mut lines = Vec::new();
    while let Some(pos) = buf.iter().position(|&b| b == b'\n') {
        let line: Vec<u8> = buf.drain(..=pos).collect();
        lines.push(String::from_utf8_lossy(&line).trim().to_string());
    }
    lines
}

#[tauri::command]
pub async fn llm_stream(
    app: AppHandle, state: State<'_, LlmState>,
    model_id: String, system: String, message: String, temperature: f64,
    history: Option<Vec<serde_json::Value>>,
) -> Result<(), String> {
    let (port, key) = ensure_server(&app, &state, &model_id).await?;
    let mut resp = local_client()?
        .post(format!("http://127.0.0.1:{}/v1/chat/completions", port))
        .bearer_auth(&key)
        .json(&chat_payload(&system, &message, temperature, history, true))
        .send()
        .await
        .map_err(|e| format!("IA intégrée : {}", e))?;
    if !resp.status().is_success() {
        let status = resp.status();
        return Err(format!("IA intégrée {} : {}", status, resp.text().await.unwrap_or_default()));
    }
    let mut buf: Vec<u8> = Vec::new();
    while let Some(chunk) = resp.chunk().await.map_err(|e| e.to_string())? {
        buf.extend_from_slice(&chunk);
        for line in take_lines(&mut buf) {
            let Some(data) = line.strip_prefix("data:").map(str::trim) else { continue };
            if data == "[DONE]" { let _ = app.emit("ollama-done", ""); return Ok(()); }
            if let Ok(json) = serde_json::from_str::<serde_json::Value>(data) {
                if let Some(content) = json["choices"][0]["delta"]["content"].as_str() {
                    if !content.is_empty() { let _ = app.emit("ollama-token", content.to_string()); }
                }
            }
        }
    }
    let _ = app.emit("ollama-done", "");
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn catalog_is_consistent() {
        let mut ids: Vec<&str> = CATALOG.iter().map(|m| m.id).collect();
        ids.sort();
        ids.dedup();
        assert_eq!(ids.len(), CATALOG.len(), "identifiants uniques");
        for m in CATALOG {
            assert_eq!(m.sha256.len(), 64, "{}", m.id);
            assert!(m.sha256.chars().all(|c| c.is_ascii_hexdigit() && !c.is_ascii_uppercase()), "{}", m.id);
            assert!(m.url().starts_with("https://huggingface.co/"), "{}", m.id);
            assert!(m.file.ends_with(".gguf") && m.size > 100_000_000, "{}", m.id);
        }
        assert_eq!(ENGINE_SHA256.len(), 64);
        assert!(ENGINE_URL.starts_with("https://github.com/ggml-org/llama.cpp/releases/download/"));
        assert!(ENGINE_API_URL.starts_with("https://api.github.com/repos/ggml-org/llama.cpp/releases/assets/"));
        for id in ["gemma3-1b", "gemma3-4b", "mistral-7b", "gemma3-12b", "bge-m3"] { assert!(catalog_model(id).is_ok()); }
        assert_eq!(EMBED_MODEL.sha256.len(), 64);
        assert!(!CATALOG.iter().any(|m| m.id == EMBED_MODEL.id), "le modèle d'embeddings n'est pas un modèle de chat");
    }

    #[test]
    fn recommendation_follows_hardware() {
        assert_eq!(recommend(7.8, 0.0), "gemma3-1b");
        assert_eq!(recommend(15.8, 0.0), "gemma3-4b");
        assert_eq!(recommend(7.8, 3.87), "gemma3-4b");
        assert_eq!(recommend(32.0, 8.0), "mistral-7b");
        assert_eq!(recommend(32.0, 12.0), "gemma3-12b");
    }

    #[test]
    fn devices_are_parsed_and_dedicated_gpu_preferred() {
        let out = "load_backend: loaded Vulkan backend\nAvailable devices:\n  Vulkan0: Intel(R) UHD Graphics (8052 MiB, 7394 MiB free)\n  Vulkan1: NVIDIA GeForce RTX 3050 Laptop GPU (3962 MiB, 3367 MiB free)\n";
        let gpus = parse_devices(out);
        assert_eq!(gpus.len(), 2);
        assert!(gpus[0].integrated && !gpus[1].integrated);
        let g = pick_gpu(&gpus).unwrap();
        assert_eq!((g.device.as_str(), g.vram_mib), ("Vulkan1", 3962));
        assert!(pick_gpu(&parse_devices("  Vulkan0: Intel(R) Iris(R) Xe Graphics (8000 MiB, 7000 MiB free)")).is_none());
        assert!(parse_devices("Available devices:\n").is_empty());
    }

    #[test]
    fn only_server_files_are_extracted() {
        for ok in ["llama-server.exe", "llama-server-impl.dll", "llama.dll", "ggml-vulkan.dll", "libomp.dll", "LICENSE-LLVM-OpenMP"] {
            assert!(is_engine_file(ok), "{}", ok);
        }
        for no in ["llama-cli.exe", "llama-cli-impl.dll", "llama-quantize.exe", "../evil.dll", "sub/llama.dll"] {
            assert!(!is_engine_file(no), "{}", no);
        }
    }

    #[test]
    fn personal_models_must_be_real_gguf_files() {
        let dir = std::env::temp_dir().join(format!("natia-gguf-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        let good = dir.join("Qwen2.5-3B-Instruct-Q4_K_M.gguf");
        let mut data = b"GGUF".to_vec();
        data.resize(CUSTOM_MIN_SIZE as usize + 10, 0);
        std::fs::write(&good, &data).unwrap();
        let fake = dir.join("faux.gguf");
        std::fs::write(&fake, vec![0u8; CUSTOM_MIN_SIZE as usize + 10]).unwrap();
        let small = dir.join("petit.gguf");
        std::fs::write(&small, b"GGUF").unwrap();
        let wrong_ext = dir.join("modele.bin");
        std::fs::write(&wrong_ext, &data).unwrap();

        assert_eq!(check_gguf(&good).unwrap(), data.len() as u64);
        assert!(check_gguf(&fake).is_err());
        assert!(check_gguf(&small).is_err());
        assert!(check_gguf(&wrong_ext).is_err());
        assert!(check_gguf(&dir.join("absent.gguf")).is_err());

        let s = |p: &Path| p.to_string_lossy().to_string();
        let (list, added, errors) = add_to_list(vec![], &[s(&good), s(&fake), s(&good)]);
        assert_eq!((added, list.len(), errors.len()), (1, 1, 1));
        assert_eq!(list[0].name, "Qwen2.5-3B-Instruct-Q4_K_M");
        assert!(list[0].id.starts_with(CUSTOM_PREFIX));
        // Déjà dans la liste : rien n'est ajouté une seconde fois.
        let (list, added, _) = add_to_list(list, &[s(&good)]);
        assert_eq!((added, list.len()), (0, 1));
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn personal_model_ids_are_stable_and_distinct() {
        assert_eq!(custom_id(r"C:\Modeles\a.gguf"), custom_id(r"c:\modeles\A.gguf"));
        assert_ne!(custom_id(r"C:\Modeles\a.gguf"), custom_id(r"C:\Modeles\b.gguf"));
        assert!(!CATALOG.iter().any(|m| m.id.starts_with(CUSTOM_PREFIX)));
    }

    #[test]
    fn sse_lines_keep_multibyte_characters_whole() {
        let text = "data: {\"t\":\"réunion\"}\n".as_bytes();
        let cut = text.iter().position(|&b| b == 0xC3).unwrap() + 1; // au milieu du « é »
        let mut buf = text[..cut].to_vec();
        assert!(take_lines(&mut buf).is_empty());
        buf.extend_from_slice(&text[cut..]);
        assert_eq!(take_lines(&mut buf), ["data: {\"t\":\"réunion\"}"]);
        assert!(buf.is_empty());
    }
}
