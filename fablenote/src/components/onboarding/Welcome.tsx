import { useEffect, useState, type ReactNode } from "react";
import { invoke } from "@tauri-apps/api/core";
import { openUrl } from "@tauri-apps/plugin-opener";
import { open as openDialog } from "@tauri-apps/plugin-dialog";
import {
  ArchiveRestore, Check, ChevronLeft, ChevronRight, Cloud, Cpu, ExternalLink, FileText, FolderOpen, HardDrive,
  KeyRound, Loader2, Lock, Palette, ShieldCheck, Sparkles,
} from "lucide-react";
import { useStore } from "../../store";
import { msg, trError, useLang, useT } from "../../i18n";
import LanguagePicker from "../LanguagePicker";
import LegalDocs from "../legal/LegalDocs";
import { LEGAL_VERSION } from "../legal/legalVersion";
import { NatiaAnimated } from "../Brand";
import PasswordStrengthMeter from "../PasswordStrengthMeter";
import RecoveryCodeDialog from "../RecoveryCodeDialog";
import { THEMES } from "../../lib/themes";
import { ACCENTS, AccentKey, getAccent, setAccent } from "../../lib/accent";
import { LocalAiInfo, aiReady, getLocalAiInfo, installLocalAi, useAiSetup } from "../../lib/aiSetup";
import { aiChat } from "../../lib/aiInvoke";
import { getBackupConfig, setBackupConfig } from "../../lib/autoBackup";
import { CloudFolder, detectCloudFolders } from "../../lib/sync";
import { openWelcomeNote } from "../../lib/welcomeNote";
import type { Settings } from "../../types";

// Assistant de bienvenue : langue et conditions, apparence, IA, mot de passe, sauvegarde.
// Tout se règle ici, sans passer par les paramètres ; chaque étape (sauf les conditions)
// peut être passée. Au premier lancement (mode « first ») il remplace l'écran des
// conditions ; ensuite il se rouvre depuis Paramètres → Application (mode « revisit »).

export type Step = "welcome" | "look" | "ai" | "security" | "backup" | "done";
const STEP_LABELS: Record<Step, string> = {
  welcome: msg("Bienvenue"), look: msg("Apparence"), ai: msg("IA"), security: msg("Sécurité"), backup: msg("Sauvegarde"), done: msg("Terminé"),
};

const gb = (bytes: number) => (bytes / 1e9).toLocaleString(undefined, { maximumFractionDigits: 1 });

export default function Welcome({ mode, onDone, initialStep }: { mode: "first" | "revisit"; onDone: () => void; initialStep?: Step }) {
  const t = useT();
  const steps: Step[] = mode === "first" ? ["welcome", "look", "ai", "security", "backup", "done"] : ["look", "ai", "security", "backup", "done"];
  const [i, setI] = useState(() => Math.max(0, initialStep ? steps.indexOf(initialStep) : 0));
  const step = steps[i];
  const [accepted, setAccepted] = useState(false);
  const [error, setError] = useState("");

  // Revoir le guide : Échap le ferme.
  useEffect(() => {
    if (mode !== "revisit") return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onDone(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mode, onDone]);

  const next = async () => {
    setError("");
    if (step === "welcome") {
      try { await invoke("accept_terms", { version: LEGAL_VERSION }); }
      catch (e) { setError(trError(e)); return; }
    }
    setI((n) => Math.min(n + 1, steps.length - 1));
  };
  const back = () => { setError(""); setI((n) => Math.max(n - 1, 0)); };
  const skippable = step === "ai" || step === "security" || step === "backup";

  const body: Record<Step, ReactNode> = {
    welcome: <WelcomeStep accepted={accepted} setAccepted={setAccepted} />,
    look: <LookStep />,
    ai: <AiStep fresh={mode === "first"} />,
    security: <SecurityStep />,
    backup: <BackupStep />,
    done: <DoneStep mode={mode} onDone={onDone} />,
  };

  return (
    <div className={`fixed inset-0 z-[150] flex items-center justify-center p-4 ${mode === "first" ? "bg-base" : "bg-black/50 backdrop-blur-sm"}`}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t("Bienvenue dans NATIA")}
        className="w-[640px] max-w-full max-h-[94vh] bg-panel border border-border rounded-2xl shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Étapes */}
        <ol className="flex items-center gap-1 px-6 pt-5 pb-3 shrink-0" aria-label={t("Étapes")}>
          {steps.map((s, n) => (
            <li key={s} className="flex-1 flex flex-col gap-1.5" aria-current={n === i ? "step" : undefined}>
              <span className={`h-1 rounded-full transition-colors duration-300 ${n <= i ? "bg-accent" : "bg-border"}`} />
              <span className={`text-[10px] truncate transition-colors ${n === i ? "text-primary font-medium" : "text-muted"}`}>{t(STEP_LABELS[s])}</span>
            </li>
          ))}
        </ol>

        <div key={step} className="natia-fade-up flex-1 min-h-0 overflow-y-auto px-6 py-3">
          {body[step]}
        </div>

        {step !== "done" && (
          <div className="flex items-center gap-2 px-6 py-4 border-t border-border shrink-0">
            {i > 0 ? (
              <button onClick={back} className="flex items-center gap-1 px-3 py-2 rounded-lg text-sm text-secondary hover:text-primary hover:bg-hover transition-colors">
                <ChevronLeft size={14} />{t("Retour")}
              </button>
            ) : step === "welcome" ? (
              <button onClick={() => invoke("exit_app").catch(() => {})} className="px-3 py-2 rounded-lg text-xs text-muted hover:text-primary transition-colors">
                {t("Refuser et quitter")}
              </button>
            ) : (
              <button onClick={onDone} className="px-3 py-2 rounded-lg text-sm text-secondary hover:text-primary hover:bg-hover transition-colors">{t("Fermer")}</button>
            )}
            {error && <p className="text-xs text-red-400 flex-1 text-center">{error}</p>}
            <div className="ml-auto flex items-center gap-2">
              {skippable && (
                <button onClick={next} className="px-3 py-2 rounded-lg text-sm text-muted hover:text-primary transition-colors">{t("Plus tard")}</button>
              )}
              <button
                onClick={next}
                disabled={step === "welcome" && !accepted}
                className="flex items-center gap-1 px-5 py-2 rounded-lg bg-accent hover:bg-accent-hover text-white text-sm font-medium transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {step === "welcome" ? t("Accepter et continuer") : t("Continuer")}<ChevronRight size={14} />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Étapes ──────────────────────────────────────────────────────────────────

function StepTitle({ icon, title, text }: { icon: ReactNode; title: string; text: string }) {
  return (
    <div className="flex items-start gap-3 mb-4">
      <div className="w-9 h-9 rounded-full bg-accent/15 text-accent flex items-center justify-center shrink-0">{icon}</div>
      <div>
        <h2 className="text-base font-semibold text-primary leading-snug">{title}</h2>
        <p className="text-xs text-muted mt-0.5 leading-relaxed">{text}</p>
      </div>
    </div>
  );
}

function WelcomeStep({ accepted, setAccepted }: { accepted: boolean; setAccepted: (v: boolean) => void }) {
  const t = useT();
  const [showDocs, setShowDocs] = useState(false);
  const points = [
    { icon: <HardDrive size={13} />, text: t("Vos notes restent sur votre ordinateur. NATIA ne collecte rien : pas de compte, pas de statistiques, pas de publicité.") },
    { icon: <Sparkles size={13} />, text: t("Une IA en ligne (Claude, OpenAI, Gemini, Mistral) reçoit le texte que vous lui soumettez. L'IA intégrée et Ollama restent sur votre PC.") },
    { icon: <ShieldCheck size={13} />, text: t("Version bêta fournie en l'état : faites des sauvegardes et gardez votre mot de passe et votre clé de récupération.") },
  ];
  return (
    <div className="flex flex-col items-center text-center gap-4 pt-2">
      <NatiaAnimated size={72} mode="intro" />
      <div>
        <h1 className="text-xl font-semibold text-primary">{t("Bienvenue dans NATIA")}</h1>
        <p className="text-sm text-muted mt-1">{t("Vos notes, chiffrées et intelligentes, sur votre PC. Deux minutes pour tout régler.")}</p>
      </div>
      <LanguagePicker />
      <ul className="flex flex-col gap-2 text-left w-full mt-1">
        {points.map((p, n) => (
          <li key={n} className="flex gap-2.5 text-xs text-secondary leading-relaxed">
            <span className="text-accent shrink-0 mt-0.5">{p.icon}</span>{p.text}
          </li>
        ))}
      </ul>
      <button onClick={() => setShowDocs((s) => !s)} className="flex items-center gap-1.5 text-xs text-muted hover:text-accent transition-colors">
        <FileText size={12} />{showDocs ? t("Masquer les conditions") : t("Lire les conditions d'utilisation et la politique de confidentialité")}
      </button>
      {showDocs && <div className="w-full text-left"><LegalDocs /></div>}
      <label className="flex items-start gap-2.5 cursor-pointer select-none text-left w-full px-3 py-2.5 rounded-lg bg-hover/60 border border-border">
        <input type="checkbox" checked={accepted} onChange={(e) => setAccepted(e.target.checked)} className="w-4 h-4 mt-0.5 shrink-0 accent-[var(--color-accent)]" />
        <span className="text-sm text-secondary">{t("J'ai lu et j'accepte les conditions d'utilisation et la politique de confidentialité.")}</span>
      </label>
    </div>
  );
}

function LookStep() {
  const t = useT();
  const { theme, setTheme } = useStore();
  const [accent, setAccentState] = useState<AccentKey>(getAccent);
  return (
    <div>
      <StepTitle icon={<Palette size={16} />} title={t("Choisissez votre style")} text={t("Le changement s'applique tout de suite. Tout se modifie plus tard dans Paramètres → Apparence.")} />
      <div className="grid grid-cols-3 gap-2.5">
        {THEMES.map(({ key, label, bg, panel, accent: a }) => {
          const active = theme === key;
          return (
            <button
              key={key}
              onClick={() => setTheme(key)}
              aria-pressed={active}
              className={`relative flex flex-col gap-1.5 p-2.5 rounded-xl border-2 transition-all ${active ? "border-accent scale-[1.02] shadow-md" : "border-transparent hover:border-border"}`}
              style={{ backgroundColor: bg }}
            >
              <div className="flex gap-1.5 h-10">
                <div className="w-1/3 rounded-md" style={{ backgroundColor: panel }} />
                <div className="flex-1 flex flex-col gap-1 justify-center">
                  <div className="h-1.5 w-3/4 rounded-full" style={{ backgroundColor: a }} />
                  <div className="h-1 w-full rounded-full opacity-40" style={{ backgroundColor: panel }} />
                  <div className="h-1 w-2/3 rounded-full opacity-40" style={{ backgroundColor: panel }} />
                </div>
              </div>
              <span className="text-[11px] font-medium" style={{ color: bg < "#888888" ? "#ffffffcc" : "#000000aa" }}>{t(label)}</span>
              {active && <span className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full flex items-center justify-center text-white" style={{ backgroundColor: a }}><Check size={10} /></span>}
            </button>
          );
        })}
      </div>
      <p className="text-xs text-secondary mt-5 mb-2">{t("Couleur d'accent")}</p>
      <div className="flex flex-wrap gap-2">
        {ACCENTS.map((a) => (
          <button
            key={a.key}
            onClick={() => { setAccent(a.key); setAccentState(a.key); }}
            title={t(a.label)}
            aria-label={t(a.label)}
            aria-pressed={accent === a.key}
            className={`w-8 h-8 rounded-full flex items-center justify-center transition-transform hover:scale-110 ${accent === a.key ? "ring-2 ring-offset-2 ring-offset-panel ring-primary/60" : ""}`}
            style={a.color ? { backgroundColor: a.color } : { background: "conic-gradient(#d97757, #818cf8, #22d3ee, #e8b84b, #d97757)" }}
          >
            {accent === a.key && <Check size={14} className="text-white drop-shadow" />}
          </button>
        ))}
      </div>
    </div>
  );
}

const KEY_PROVIDERS = [
  { id: "claude", name: "Claude (Anthropic)", field: "claude_api_key", url: "https://console.anthropic.com/settings/keys" },
  { id: "openai", name: "OpenAI", field: "openai_api_key", url: "https://platform.openai.com/api-keys" },
  { id: "gemini", name: "Gemini (Google)", field: "gemini_api_key", url: "https://aistudio.google.com/app/apikey" },
  { id: "mistral", name: "Mistral", field: "mistral_api_key", url: "https://console.mistral.ai/api-keys" },
] as const;

function AiStep({ fresh }: { fresh: boolean }) {
  const t = useT();
  const settings = useStore((s) => s.settings);
  const setup = useAiSetup();
  const [info, setInfo] = useState<LocalAiInfo | null>(null);
  const keyReady = KEY_PROVIDERS.some((p) => p.id === settings.ai_provider) && aiReady(settings);
  const [choice, setChoice] = useState<"local" | "key">(keyReady ? "key" : "local");

  // Nouvelle installation : le réglage par défaut (Ollama, rarement installé) laisse la place
  // à l'IA intégrée, pour que NATIA propose de l'installer au lieu d'échouer au premier essai.
  useEffect(() => {
    const st = useStore.getState();
    if (fresh && st.settings.ai_provider === "ollama") {
      st.saveSettings({ ...st.settings, ai_provider: "local" }).catch(() => {});
    }
  }, [fresh]);
  const [provider, setProvider] = useState<(typeof KEY_PROVIDERS)[number]["id"]>("claude");
  const [key, setKey] = useState("");
  const [test, setTest] = useState<{ state: "idle" | "testing" | "ok" | "error"; msg: string }>({ state: "idle", msg: "" });

  useEffect(() => { getLocalAiInfo().then(setInfo).catch(() => {}); }, [setup.phase]);

  const recommended = info?.models.find((m) => m.id === info.recommended);
  const localReady = settings.ai_provider === "local" && !!settings.local_model;
  const busy = setup.phase === "engine" || setup.phase === "model";
  const pct = setup.total > 0 ? Math.round((setup.received / setup.total) * 100) : 0;

  const saveKey = async () => {
    const p = KEY_PROVIDERS.find((x) => x.id === provider)!;
    const next: Settings = { ...useStore.getState().settings, ai_provider: provider, [p.field]: key.trim() } as Settings;
    setTest({ state: "testing", msg: "" });
    try {
      await useStore.getState().saveSettings(next);
      await aiChat(next, "Tu es un assistant de test.", "Réponds juste « OK » sans rien d'autre.");
      setTest({ state: "ok", msg: t("Connexion opérationnelle") });
    } catch (e) {
      setTest({ state: "error", msg: trError(e) });
    }
  };

  const card = (id: "local" | "key", icon: ReactNode, title: string, text: string, badge?: string) => (
    <button
      onClick={() => setChoice(id)}
      aria-pressed={choice === id}
      className={`flex-1 text-left flex flex-col gap-1.5 p-3 rounded-xl border-2 transition-colors ${choice === id ? "border-accent bg-accent/5" : "border-border hover:border-accent/40"}`}
    >
      <span className="flex items-center gap-2 text-sm font-medium text-primary">{icon}{title}
        {badge && <span className="text-[9px] px-1.5 py-0.5 rounded bg-accent/15 text-accent border border-accent/25">{badge}</span>}
      </span>
      <span className="text-[11px] text-muted leading-relaxed">{text}</span>
    </button>
  );

  return (
    <div>
      <StepTitle icon={<Sparkles size={16} />} title={t("Choisissez votre IA")} text={t("Elle corrige, résume, traduit et répond à vos questions sur vos notes. Vous pouvez en changer à tout moment.")} />
      <div className="flex gap-2.5">
        {card("local", <Cpu size={14} className="text-accent" />, t("Sur ce PC"), t("Gratuite, privée : rien ne quitte votre ordinateur. Un téléchargement, une seule fois."), t("Recommandé"))}
        {card("key", <KeyRound size={14} className="text-accent" />, t("Avec une clé API"), t("Claude, OpenAI, Gemini ou Mistral : plus puissant, mais le texte envoyé part chez ce service."))}
      </div>

      {choice === "local" ? (
        <div className="mt-4 flex flex-col gap-2.5 px-4 py-3 rounded-xl bg-hover/60 border border-border">
          {info && (
            <p className="text-[11px] text-muted">
              {info.gpu
                ? t("Votre PC : {ram} Go de RAM · {gpu}", { ram: Math.round(info.ram_gb), gpu: info.gpu.name })
                : t("Votre PC : {ram} Go de RAM, sans carte graphique dédiée", { ram: Math.round(info.ram_gb) })}
            </p>
          )}
          {recommended && (
            <p className="text-sm text-secondary">
              {t("Modèle conseillé : {name} ({size} Go).", { name: recommended.name, size: gb(recommended.size) })}
            </p>
          )}
          {localReady || setup.phase === "done" ? (
            <p className="flex items-center gap-1.5 text-sm text-green-600"><Check size={14} />{t("L'IA intégrée est prête.")}</p>
          ) : busy ? (
            <div className="flex flex-col gap-1.5">
              <div className="h-1.5 rounded-full bg-border overflow-hidden">
                <div className="h-full bg-accent rounded-full transition-all duration-300" style={{ width: `${pct}%` }} />
              </div>
              <p className="text-[11px] text-muted">
                {setup.phase === "engine" ? t("Téléchargement du moteur… {p} %", { p: pct }) : t("Téléchargement du modèle… {p} %", { p: pct })}
                {" · "}{t("Vous pouvez continuer, il se poursuit en arrière-plan.")}
              </p>
            </div>
          ) : (
            <button onClick={() => { installLocalAi(); }} className="self-start flex items-center gap-1.5 px-4 py-2 rounded-lg bg-accent hover:bg-accent-hover text-white text-sm font-medium transition-colors">
              <Cpu size={14} />{t("Installer l'IA intégrée")}
            </button>
          )}
          {setup.phase === "error" && <p className="text-xs text-red-400">{trError(setup.error)}</p>}
        </div>
      ) : (
        <div className="mt-4 flex flex-col gap-2.5 px-4 py-3 rounded-xl bg-hover/60 border border-border">
          <div className="flex gap-2">
            <select
              value={provider}
              onChange={(e) => { setProvider(e.target.value as typeof provider); setTest({ state: "idle", msg: "" }); }}
              className="bg-panel border border-border rounded-lg px-2 py-2 text-sm text-primary outline-none"
            >
              {KEY_PROVIDERS.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
            <input
              type="password"
              value={key}
              onChange={(e) => { setKey(e.target.value); setTest({ state: "idle", msg: "" }); }}
              placeholder={t("Collez votre clé API")}
              aria-label={t("Clé API")}
              className="flex-1 min-w-0 bg-panel border border-border rounded-lg px-3 py-2 text-sm text-primary outline-none focus:border-accent/50"
            />
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={saveKey}
              disabled={!key.trim() || test.state === "testing"}
              className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-accent hover:bg-accent-hover text-white text-sm font-medium transition-colors disabled:opacity-40"
            >
              {test.state === "testing" ? <Loader2 size={13} className="animate-spin" /> : <Check size={13} />}
              {t("Enregistrer et tester")}
            </button>
            <button
              onClick={() => openUrl(KEY_PROVIDERS.find((p) => p.id === provider)!.url).catch(() => {})}
              className="flex items-center gap-1 text-xs text-muted hover:text-accent transition-colors"
            >
              {t("Créer une clé")}<ExternalLink size={10} />
            </button>
          </div>
          {test.state === "ok" && <p className="flex items-center gap-1.5 text-sm text-green-600"><Check size={14} />{test.msg}</p>}
          {test.state === "error" && <p className="text-xs text-red-400 break-words">{test.msg}</p>}
        </div>
      )}
    </div>
  );
}

function SecurityStep() {
  const t = useT();
  const { hasPassword, setupPassword } = useStore();
  const [type, setType] = useState<"pin" | "alpha">("pin");
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [code, setCode] = useState<string | null>(null);

  const submit = async () => {
    if (type === "pin" && !/^\d{6,8}$/.test(a)) { setError(t("PIN : 6 à 8 chiffres requis")); return; }
    if (type === "alpha" && a.length < 6) { setError(t("Minimum 6 caractères")); return; }
    if (a !== b) { setError(t("Les mots de passe ne correspondent pas")); return; }
    setBusy(true); setError("");
    try { setCode(await setupPassword(a, type)); setA(""); setB(""); }
    catch (e) { setError(trError(e)); }
    finally { setBusy(false); }
  };

  const input = "w-full bg-panel border border-border rounded-lg px-3 py-2 text-sm text-primary outline-none focus:border-accent/50";
  return (
    <div>
      <StepTitle icon={<Lock size={16} />} title={t("Protégez vos notes")} text={t("Avec un mot de passe, vos notes et vos clés API sont chiffrées (AES-256) : sans lui, personne ne peut les lire, même en copiant vos fichiers.")} />
      {hasPassword ? (
        <p className="flex items-center gap-2 text-sm text-green-600 px-4 py-3 rounded-xl bg-green-500/5 border border-green-500/25">
          <ShieldCheck size={16} />{t("Vos notes sont protégées par un mot de passe.")}
        </p>
      ) : (
        <div className="flex flex-col gap-2.5 px-4 py-3 rounded-xl bg-hover/60 border border-border">
          <div className="flex gap-1 p-0.5 rounded-lg bg-panel border border-border self-start text-xs">
            {(["pin", "alpha"] as const).map((k) => (
              <button key={k} onClick={() => { setType(k); setError(""); }} className={`px-3 py-1 rounded-md transition-colors ${type === k ? "bg-accent text-white" : "text-secondary hover:text-primary"}`}>
                {k === "pin" ? t("Code PIN") : t("Mot de passe")}
              </button>
            ))}
          </div>
          <input
            type="password"
            inputMode={type === "pin" ? "numeric" : undefined}
            value={a}
            onChange={(e) => { setA(e.target.value); setError(""); }}
            placeholder={type === "pin" ? t("PIN (6 à 8 chiffres)") : t("Mot de passe (6 caractères minimum)")}
            className={input}
          />
          {a && <PasswordStrengthMeter value={a} type={type} />}
          <input
            type="password"
            inputMode={type === "pin" ? "numeric" : undefined}
            value={b}
            onChange={(e) => { setB(e.target.value); setError(""); }}
            onKeyDown={(e) => { if (e.key === "Enter") submit(); }}
            placeholder={t("Confirmer")}
            className={input}
          />
          {error && <p className="text-xs text-red-400">{error}</p>}
          <button onClick={submit} disabled={!a || !b || busy} className="self-start flex items-center gap-1.5 px-4 py-2 rounded-lg bg-accent hover:bg-accent-hover text-white text-sm font-medium transition-colors disabled:opacity-40">
            {busy ? <Loader2 size={13} className="animate-spin" /> : <Lock size={13} />}{t("Protéger mes notes")}
          </button>
          <p className="text-[11px] text-muted">{t("Une clé de récupération vous sera donnée : notez-la, elle seule permet de retrouver vos notes en cas d'oubli.")}</p>
        </div>
      )}
      {code && <RecoveryCodeDialog code={code} onClose={() => setCode(null)} />}
    </div>
  );
}

function BackupStep() {
  const t = useT();
  const hasPassword = useStore((s) => s.hasPassword);
  const [clouds, setClouds] = useState<CloudFolder[]>([]);
  const [dir, setDir] = useState("");
  const [frequency, setFrequency] = useState<"daily" | "weekly">("daily");
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [enabled, setEnabled] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    detectCloudFolders().then(setClouds).catch(() => {});
    getBackupConfig().then(([c]) => { setEnabled(c.enabled); if (c.dir) setDir(c.dir); setFrequency(c.frequency); }).catch(() => {});
  }, []);

  const pick = async () => {
    const picked = await openDialog({ directory: true, multiple: false });
    if (typeof picked === "string") { setDir(picked); setError(""); }
  };
  const useCloud = async (c: CloudFolder) => {
    try { setDir(await invoke<string>("prepare_backup_folder", { root: c.root })); setError(""); }
    catch (e) { setError(trError(e)); }
  };

  const activate = async () => {
    if (pw !== pw2) { setError(t("Les mots de passe ne correspondent pas")); return; }
    setBusy(true); setError("");
    try {
      const [current] = await getBackupConfig();
      await setBackupConfig({ ...current, enabled: true, dir, frequency, password: pw });
      setEnabled(true);
    } catch (e) { setError(trError(e)); }
    finally { setBusy(false); }
  };

  const input = "w-full bg-panel border border-border rounded-lg px-3 py-2 text-sm text-primary outline-none focus:border-accent/50";
  return (
    <div>
      <StepTitle icon={<ArchiveRestore size={16} />} title={t("Sauvegardez automatiquement")} text={t("Une copie de toutes vos notes, chaque jour ou chaque semaine, dans le dossier de votre choix. Idéalement en ligne (OneDrive…) ou sur une clé USB.")} />
      {enabled ? (
        <p className="flex items-center gap-2 text-sm text-green-600 px-4 py-3 rounded-xl bg-green-500/5 border border-green-500/25 break-all">
          <Check size={16} className="shrink-0" />{t("Sauvegarde automatique activée : {dir}", { dir })}
        </p>
      ) : (
        <div className="flex flex-col gap-2.5 px-4 py-3 rounded-xl bg-hover/60 border border-border">
          <div className="flex flex-wrap gap-2">
            {clouds.map((c) => (
              <button key={c.root} onClick={() => useCloud(c)} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-panel border border-border text-xs text-secondary hover:text-primary hover:border-accent/40 transition-colors">
                <Cloud size={12} className="text-accent" />{c.label}
              </button>
            ))}
            <button onClick={pick} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-panel border border-border text-xs text-secondary hover:text-primary hover:border-accent/40 transition-colors">
              <FolderOpen size={12} />{t("Choisir un dossier…")}
            </button>
          </div>
          {dir && <p className="text-[11px] text-muted break-all">{dir}</p>}
          <select value={frequency} onChange={(e) => setFrequency(e.target.value as "daily" | "weekly")} className="self-start bg-panel border border-border rounded-lg px-2 py-1.5 text-xs text-secondary outline-none">
            <option value="daily">{t("Chaque jour")}</option>
            <option value="weekly">{t("Chaque semaine")}</option>
          </select>
          <p className="text-[11px] text-muted">
            {hasPassword
              ? t("Vos notes sont protégées : les sauvegardes doivent l'être aussi (8 caractères minimum).")
              : t("Mot de passe des sauvegardes (facultatif, conseillé pour un dossier en ligne, 8 caractères minimum) :")}
          </p>
          <div className="flex gap-2">
            <input type="password" value={pw} onChange={(e) => { setPw(e.target.value); setError(""); }} placeholder={t("Mot de passe")} className={input} />
            <input type="password" value={pw2} onChange={(e) => { setPw2(e.target.value); setError(""); }} placeholder={t("Confirmer")} className={input} />
          </div>
          {error && <p className="text-xs text-red-400">{error}</p>}
          <button onClick={activate} disabled={!dir || busy || (hasPassword && !pw)} className="self-start flex items-center gap-1.5 px-4 py-2 rounded-lg bg-accent hover:bg-accent-hover text-white text-sm font-medium transition-colors disabled:opacity-40">
            {busy ? <Loader2 size={13} className="animate-spin" /> : <ArchiveRestore size={13} />}{t("Activer la sauvegarde")}
          </button>
        </div>
      )}
    </div>
  );
}

function DoneStep({ mode, onDone }: { mode: "first" | "revisit"; onDone: () => void }) {
  const t = useT();
  const lang = useLang((s) => s.lang);
  const { settings, hasPassword } = useStore();
  const setup = useAiSetup();
  const [backupOn, setBackupOn] = useState(false);
  useEffect(() => { getBackupConfig().then(([c]) => setBackupOn(c.enabled)).catch(() => {}); }, []);

  const aiState = aiReady(settings) ? "ok" : setup.phase === "engine" || setup.phase === "model" ? "running" : "no";
  const rows: { label: string; state: "ok" | "running" | "no" }[] = [
    { label: t("Langue et apparence"), state: "ok" },
    { label: aiState === "running" ? t("IA : installation en cours") : t("IA"), state: aiState },
    { label: t("Mot de passe"), state: hasPassword ? "ok" : "no" },
    { label: t("Sauvegarde automatique"), state: backupOn ? "ok" : "no" },
  ];

  const finish = (then?: () => void) => { onDone(); then?.(); };
  const openData = () => { localStorage.setItem("natia_settings_cat", "data"); useStore.getState().toggleSettings(); };

  return (
    <div className="flex flex-col items-center text-center gap-4 pt-2 pb-4">
      <div className="w-14 h-14 rounded-full bg-green-500/15 text-green-600 flex items-center justify-center"><Check size={28} /></div>
      <div>
        <h2 className="text-lg font-semibold text-primary">{t("Tout est prêt")}</h2>
        <p className="text-xs text-muted mt-1">{t("Ce qui n'est pas fait se règle à tout moment dans les paramètres.")}</p>
      </div>
      <ul className="w-full max-w-sm flex flex-col gap-1.5 text-left">
        {rows.map((r) => (
          <li key={r.label} className="flex items-center gap-2 text-sm">
            {r.state === "ok" ? <Check size={14} className="text-green-600" /> : r.state === "running" ? <Loader2 size={14} className="text-accent animate-spin" /> : <span className="w-3.5 h-px bg-muted mx-px" />}
            <span className={r.state === "no" ? "text-muted" : "text-secondary"}>{r.label}</span>
          </li>
        ))}
      </ul>
      {mode === "first" ? (
        <div className="w-full max-w-sm flex flex-col gap-2 mt-2">
          <button onClick={() => finish(() => { openWelcomeNote(lang).catch(() => {}); })} className="py-2.5 rounded-lg bg-accent hover:bg-accent-hover text-white text-sm font-medium transition-colors">
            {t("Découvrir NATIA avec la note de bienvenue")}
          </button>
          <button onClick={() => finish(openData)} className="py-2 rounded-lg bg-hover border border-border text-sm text-secondary hover:text-primary transition-colors">
            {t("Importer mes notes (Obsidian, Notion, sauvegarde)")}
          </button>
          <button onClick={() => finish(() => { useStore.getState().createNote().catch(() => {}); })} className="py-1.5 text-xs text-muted hover:text-primary transition-colors">
            {t("Commencer avec une note vide")}
          </button>
        </div>
      ) : (
        <button onClick={onDone} className="w-full max-w-sm py-2.5 rounded-lg bg-accent hover:bg-accent-hover text-white text-sm font-medium transition-colors">
          {t("Fermer")}
        </button>
      )}
    </div>
  );
}
