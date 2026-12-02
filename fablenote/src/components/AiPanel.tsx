import { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import {
  AlertTriangle,
  ArrowRight,
  Bug,
  Brain,
  BrainCircuit,
  CheckCheck,
  ChevronDown,
  Download,
  FileText,
  Languages,
  ListChecks,
  Loader2,
  Mail,
  MessagesSquare,
  PenLine,
  Plus,
  RefreshCw,
  Send,
  Sparkles,
  Tag,
  X,
  Zap,
} from "lucide-react";
import CloudAiNotice, { onlineProviderLabel } from "./CloudAiNotice";
import { fetchModels } from "../hooks/useOllama";
import { CorrectionModal } from "./ai/CorrectionModal";
import { OpButton } from "./ai/OpButton";
import { NoAiBanner } from "./ai/NoAiBanner";
import { aiReady } from "../lib/aiSetup";
import { aiChat, aiStream, activeModel } from "../lib/aiInvoke";
import { buildMemoryContext } from "../lib/memoryContext";
import { locale, msg, tr, trError, useT } from "../i18n";
import { useStore } from "../store";
import PromptLangPicker from "./PromptLangPicker";
import { promptLang } from "../i18n/prompts";
import { addTagsToNote, addTasksToNote, parseTags, parseTasks, tagsPrompt, tasksPrompt } from "../lib/noteAssist";
import Tip from "./Tooltip";
import { addAiLog } from "../debug/logger";
import { AddKeyForm } from "./ai/AddKeyForm";
import { AiDebugTab } from "./ai/AiDebugTab";
import {
  ApiKey, INTENSITY, OP_LABELS, PullProgress, SortProposal, Tab, TraceEntry,
  TRANSLATE_LANGS, capitalize,
} from "./ai/shared";

export default function AiPanel({ onOpenConv }: { onOpenConv: () => void }) {
  const { activeNote, settings, saveSettings, folders, toggleAiPanel, updateNote, renameNote, moveNote, createFolder, loadNotes, loadFolders, memoryEnabled, memoryNodes } = useStore();
  const memoryActive = memoryEnabled && memoryNodes.length > 0;
  const t = useT();
  const opLabel = (op: string) => t(OP_LABELS[op] ?? op);

  const [activeTab, setActiveTab] = useState<Tab>("ops");
  const [models, setModels] = useState<string[]>([]);
  const [selectedModel, setSelectedModel] = useState(settings.default_model);
  const [shadowPrompt, setShadowPrompt] = useState(settings.global_shadow_prompt);
  useEffect(() => { setShadowPrompt(settings.global_shadow_prompt); }, [settings.global_shadow_prompt]);
  const [localProvider, setLocalProvider] = useState(settings.ai_provider);
  // Connection-based routing
  const [apiConnections, setApiConnections] = useState<ApiKey[]>([]);
  const [activeConnectionId, setActiveConnectionId] = useState<string | null>(null);
  const [showAddKey, setShowAddKey] = useState(false);
  const [providerMenuOpen, setProviderMenuOpen] = useState(false);

  // Connection test
  const [connTestStatus, setConnTestStatus] = useState<"idle" | "testing" | "ok" | "error">("idle");
  const [connTestMsg, setConnTestMsg] = useState("");

  // Debug mode
  const [errorLog, setErrorLog] = useState<{ time: string; op: string; msg: string }[]>([]);

  // Auto-switch back to ops if debug mode is disabled while on trace tab
  useEffect(() => {
    if (!settings.debug_mode && activeTab === "trace") setActiveTab("ops");
  }, [settings.debug_mode]);

  const logError = (op: string, msg: string) => {
    const time = new Date().toLocaleTimeString(locale());
    setErrorLog((prev) => [{ time, op, msg }, ...prev].slice(0, 100));
    addAiLog(`✗ ${op}`, msg);
  };

  const effectiveSettings = { ...settings, ai_provider: localProvider };

  // Modèles installés de l'IA intégrée, pour en changer sans passer par les paramètres.
  const [localModels, setLocalModels] = useState<{ id: string; name: string }[]>([]);
  useEffect(() => {
    if (localProvider !== "local") return;
    invoke<{
      models: { id: string; name: string; installed: boolean }[];
      custom_models?: { id: string; name: string; available: boolean }[];
    }>("llm_status")
      .then((s) => setLocalModels([
        ...s.models.filter((m) => m.installed),
        // Modèles personnels (.gguf ajoutés dans les paramètres).
        ...(s.custom_models ?? []).filter((m) => m.available),
      ]))
      .catch(() => setLocalModels([]));
  }, [localProvider]);
  /** Nom affiché du modèle intégré choisi (un modèle personnel a un identifiant illisible). */
  const localModelName = localModels.find((m) => m.id === settings.local_model)?.name ?? settings.local_model;
  const chooseLocalModel = (id: string) => {
    const st = useStore.getState();
    st.saveSettings({ ...st.settings, local_model: id }).catch(() => {});
  };
  const isConnectionActive = activeConnectionId !== null;
  const activeConnectionInfo = apiConnections.find((c) => c.id === activeConnectionId);
  // Les connexions par clé API visent toujours un service en ligne ; seul Ollama reste local.
  const onlineService = isConnectionActive
    ? activeConnectionInfo?.provider || activeConnectionInfo?.name || t("un service en ligne")
    : onlineProviderLabel(localProvider);

  useEffect(() => {
    setConnTestStatus("idle");
    setConnTestMsg("");
  }, [activeConnectionId]);

  const loadConnections = async () => {
    try { setApiConnections(await invoke<ApiKey[]>("get_api_keys")); } catch { /* ignore */ }
  };

  useEffect(() => { loadConnections(); }, []);

  // doChat/doStream: route to connection or classic provider
  const doChat = async (sys: string, msg: string): Promise<string> => {
    if (isConnectionActive) {
      return invoke<string>("connection_chat", {
        connectionId: activeConnectionId,
        system: sys,
        message: msg,
        temperature: settings.temperature ?? 0.7,
      });
    }
    return aiChat(effectiveSettings, sys, msg, selectedModel);
  };

  const doStream = async (sys: string, msg: string, history: { role: string; content: string }[] = []): Promise<void> => {
    const maxMsgs = settings.context_messages ?? 0;
    const trimmedHistory = maxMsgs > 0 ? history.slice(-maxMsgs) : history;
    if (isConnectionActive) {
      return invoke<void>("connection_stream", {
        connectionId: activeConnectionId,
        system: sys,
        message: msg,
        history: trimmedHistory,
        temperature: settings.temperature ?? 0.7,
      });
    }
    return aiStream(effectiveSettings, sys, msg, trimmedHistory, selectedModel);
  };

  const [showShadow, setShowShadow] = useState(false);
  const [response, setResponse] = useState("");
  const [isRunning, setIsRunning] = useState(false);
  const [error, setError] = useState("");
  const [activeOp, setActiveOp] = useState<string | null>(null);
  const [appliedMsg, setAppliedMsg] = useState("");
  const [sortProposals, setSortProposals] = useState<SortProposal[]>([]);

  // Correction / Formalize modals
  const [pendingCorrection, setPendingCorrection] = useState<{
    original: string;
    proposed: string;
    html: string;
  } | null>(null);
  const [pendingFormalize, setPendingFormalize] = useState<{
    original: string;
    proposed: string;
    html: string;
  } | null>(null);

  // Translate lang & continue tracking
  const [translateFrom, setTranslateFrom] = useState("auto");
  const [translateLang, setTranslateLang] = useState("anglais");
  const [responseOp, setResponseOp] = useState<string | null>(null);

  const handleSummarize = async () => {
    if (!activeNote || isRunning) return;
    setError(""); setResponse(""); setAppliedMsg(""); setResponseOp(null);
    setIsRunning(true); setActiveOp("Résumer");
    const plainText = getPlainText();
    const fullMessage = `${settings.summary_prompt}\n\n${plainText}`;
    const traceBase: TraceEntry = {
      operation: "Résumer", model: activeModel(effectiveSettings, selectedModel), system: shadowPrompt,
      user: fullMessage.slice(0, 600), response: "", elapsed: 0, status: "running", error: "",
    };
    setLastTrace(traceBase); startTimeRef.current = Date.now(); startTimer();
    try {
      const result = await doChat(shadowPrompt, fullMessage);
      stopTimer();
      const elapsed = Math.round((Date.now() - startTimeRef.current) / 100) / 10;
      setLastTrace({ ...traceBase, response: result.slice(0, 600), elapsed, status: "done" });
      setResponse(result);
      setResponseOp("summarize");
    } catch (e: unknown) {
      stopTimer();
      const msg = e instanceof Error ? e.message : trError(e);
      setLastTrace({ ...traceBase, error: msg, elapsed: Math.round((Date.now() - startTimeRef.current) / 100) / 10, status: "error" });
      setError(t("Erreur : {e}", { e: msg }));
      logError("Résumer", msg);
    } finally { setIsRunning(false); setActiveOp(null); }
  };

  // Tags proposés / tâches extraites : choisis un par un avant d'être ajoutés à la note.
  const [assist, setAssist] = useState<{ kind: "tags" | "tasks"; items: { text: string; on: boolean }[] } | null>(null);

  // Propositions faites pour une autre note : on les oublie.
  useEffect(() => { setAssist(null); }, [activeNote?.id]);

  const runAssist = async (kind: "tags" | "tasks") => {
    if (!activeNote || isRunning) return;
    const label = kind === "tags" ? "Tags" : "Tâches";
    setError(""); setResponse(""); setAppliedMsg(""); setResponseOp(null); setAssist(null);
    setIsRunning(true); setActiveOp(label);
    const text = getPlainText();
    const allTags = [...new Set(useStore.getState().notes.flatMap((n) => n.tags))];
    const message = kind === "tags" ? tagsPrompt(text, allTags, promptLang()) : tasksPrompt(text, promptLang());
    const traceBase: TraceEntry = {
      operation: label, model: activeModel(effectiveSettings, selectedModel), system: shadowPrompt,
      user: message.slice(0, 600), response: "", elapsed: 0, status: "running", error: "",
    };
    setLastTrace(traceBase); startTimeRef.current = Date.now(); startTimer();
    try {
      const result = await doChat(shadowPrompt, message);
      stopTimer();
      setLastTrace({ ...traceBase, response: result.slice(0, 600), elapsed: Math.round((Date.now() - startTimeRef.current) / 100) / 10, status: "done" });
      const items = kind === "tags" ? parseTags(result, allTags, activeNote.tags) : parseTasks(result);
      if (items.length === 0) {
        setAppliedMsg(kind === "tags" ? t("Aucun nouveau tag à proposer") : t("Aucune tâche trouvée dans la note"));
        setTimeout(() => setAppliedMsg(""), 3000);
      } else {
        setAssist({ kind, items: items.map((text) => ({ text, on: true })) });
      }
    } catch (e: unknown) {
      stopTimer();
      const m = e instanceof Error ? e.message : trError(e);
      setLastTrace({ ...traceBase, error: m, status: "error" });
      setError(t("Erreur : {e}", { e: m }));
      logError(label, m);
    } finally { setIsRunning(false); setActiveOp(null); }
  };

  const applyAssist = async () => {
    if (!assist || !activeNote) return;
    const chosen = assist.items.filter((i) => i.on).map((i) => i.text);
    try {
      if (assist.kind === "tags") await addTagsToNote(activeNote.id, chosen);
      else await addTasksToNote(activeNote.id, chosen);
      setAssist(null);
      setAppliedMsg(assist.kind === "tags"
        ? t("✓ {n} tag(s) ajouté(s)", { n: chosen.length })
        : t("✓ {n} tâche(s) ajoutée(s) à la fin de la note", { n: chosen.length }));
      setTimeout(() => setAppliedMsg(""), 3000);
    } catch (e) {
      setError(t("Erreur : {e}", { e: trError(e) }));
    }
  };

  const insertSummary = async () => {
    if (!activeNote || !response) return;
    const summaryHtml = `<blockquote><p><strong>${t("Résumé :")}</strong> ${response.trim()}</p></blockquote>`;
    const newContent = summaryHtml + (activeNote.content || "");
    await updateNote(activeNote.id, activeNote.title, newContent, activeNote.tags, activeNote.folder, "Résumé IA");
    setResponse(""); setResponseOp(null);
    setAppliedMsg(t("✓ Résumé inséré en début de note"));
    setTimeout(() => setAppliedMsg(""), 2500);
  };

  // Quick message
  const [quickInput, setQuickInput] = useState("");
  const [quickResponse, setQuickResponse] = useState("");
  const [quickLoading, setQuickLoading] = useState(false);

  const runQuick = async () => {
    const msg = quickInput.trim();
    if (!msg || quickLoading) return;
    setQuickLoading(true);
    setQuickResponse("");
    try {
      const sys = memoryActive ? shadowPrompt + buildMemoryContext(memoryNodes) : shadowPrompt;
      const result = await doChat(sys, msg);
      setQuickResponse(result);
      setQuickInput("");
    } catch (e: unknown) {
      setQuickResponse(t("Erreur : {e}", { e: e instanceof Error ? e.message : trError(e) }));
    } finally {
      setQuickLoading(false);
    }
  };

  // Model download
  const [showPullInput, setShowPullInput] = useState(false);
  const [pullModel, setPullModel] = useState("");
  const [isPulling, setIsPulling] = useState(false);
  const [pullProgress, setPullProgress] = useState<PullProgress | null>(null);
  const [pullError, setPullError] = useState("");

  // Model refresh state
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Trace tab state
  const [lastTrace, setLastTrace] = useState<TraceEntry | null>(null);
  const [traceHistory, setTraceHistory] = useState<TraceEntry[]>([]);
  const lastFinalizedRef = useRef<TraceEntry | null>(null);

  const responseRef = useRef<HTMLDivElement>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startTimeRef = useRef<number>(0);
  const pullUnlistenRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (pullUnlistenRef.current) { pullUnlistenRef.current(); pullUnlistenRef.current = null; }
    };
  }, []);

  useEffect(() => {
    if (!lastTrace || lastTrace.status === "running") return;
    if (lastFinalizedRef.current === lastTrace) return;
    lastFinalizedRef.current = lastTrace;
    setTraceHistory((prev) => [lastTrace, ...prev].slice(0, 6));
  }, [lastTrace]);

  useEffect(() => {
    if (settings.ai_provider === "ollama") refreshModels();
  }, [settings.ollama_url, settings.ai_provider]);

  useEffect(() => {
    setSelectedModel(settings.default_model);
    setShadowPrompt(settings.global_shadow_prompt);
  }, [settings]);

  useEffect(() => {
    if (responseRef.current) {
      responseRef.current.scrollTop = responseRef.current.scrollHeight;
    }
  }, [response]);

  // Feed AI operation lifecycle into the global debug logger
  useEffect(() => {
    if (!lastTrace) return;
    if (lastTrace.status === "running") {
      addAiLog(`▶ ${lastTrace.operation}`, lastTrace.model);
    } else if (lastTrace.status === "done") {
      addAiLog(`✓ ${lastTrace.operation}`, `${lastTrace.model} · ${lastTrace.elapsed}s · ~${Math.round((lastTrace.system.length + lastTrace.user.length) / 4)} tok`);
    }
    // errors are already pushed via logError()
  }, [lastTrace?.status, lastTrace?.operation]);

  const refreshModels = async () => {
    setIsRefreshing(true);
    try {
      const ms = await fetchModels(settings.ollama_url);
      const names = ms.map((m) => m.name);
      setModels(names);
      if (names.length > 0 && !names.includes(selectedModel)) {
        setSelectedModel(names[0]);
      }
    } catch {
      // silently fail
    } finally {
      setIsRefreshing(false);
    }
  };

  const startTimer = () => {
    startTimeRef.current = Date.now();
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setLastTrace((t) => t ? { ...t, elapsed: Math.round((Date.now() - startTimeRef.current) / 100) / 10 } : t);
    }, 200);
  };

  const stopTimer = () => {
    if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
  };

  const runOperation = async (
    operationKey: keyof typeof settings,
    userContent: string,
    opLabel: string,
    onSuccess?: (result: string) => Promise<void>
  ) => {
    if (!activeNote || isRunning) return;
    setError("");
    setResponse("");
    setAppliedMsg("");
    setIsRunning(true);
    setActiveOp(opLabel);

    const prompt = settings[operationKey] as string;
    const fullMessage = `${prompt}\n\n${userContent}`;
    const truncatedUser = fullMessage.length > 600 ? fullMessage.substring(0, 600) + "…" : fullMessage;

    const traceBase: TraceEntry = {
      operation: opLabel,
      model: activeModel(effectiveSettings, selectedModel),
      system: shadowPrompt,
      user: truncatedUser,
      response: "",
      elapsed: 0,
      status: "running",
      error: "",
    };
    setLastTrace(traceBase);
    startTimeRef.current = Date.now();
    startTimer();

    try {
      const result = await doChat(shadowPrompt, fullMessage);
      stopTimer();
      const elapsed = Math.round((Date.now() - startTimeRef.current) / 100) / 10;
      const truncatedResp = result.length > 600 ? result.substring(0, 600) + "…" : result;
      setLastTrace({ ...traceBase, response: truncatedResp, elapsed, status: "done" });

      if (onSuccess) {
        await onSuccess(result);
        setAppliedMsg(t("✓ Appliqué"));
        setTimeout(() => setAppliedMsg(""), 2500);
      } else {
        setResponse(result);
      }
    } catch (e: unknown) {
      stopTimer();
      const msg = e instanceof Error ? e.message : trError(e);
      const elapsed = Math.round((Date.now() - startTimeRef.current) / 100) / 10;
      setLastTrace({ ...traceBase, error: msg, elapsed, status: "error" });
      setError(t("Erreur : {e}", { e: msg }));
      logError(opLabel, msg);
    } finally {
      setIsRunning(false);
      setActiveOp(null);
    }
  };

  const getPlainText = () => {
    const div = document.createElement("div");
    div.innerHTML = activeNote?.content ?? "";
    return div.textContent ?? "";
  };

  const handleCorrect = async () => {
    if (!activeNote || isRunning) return;
    setError("");
    setResponse("");
    setAppliedMsg("");
    setIsRunning(true);
    setActiveOp("Corriger");

    const prompt = settings.correct_prompt as string;
    const plainText = getPlainText();
    const fullMessage = `${prompt}\n\n${plainText}`;
    const truncatedUser = fullMessage.length > 600 ? fullMessage.substring(0, 600) + "…" : fullMessage;

    const traceBase: TraceEntry = {
      operation: "Corriger",
      model: activeModel(effectiveSettings, selectedModel),
      system: shadowPrompt,
      user: truncatedUser,
      response: "",
      elapsed: 0,
      status: "running",
      error: "",
    };
    setLastTrace(traceBase);
    startTimeRef.current = Date.now();
    startTimer();

    try {
      const result = await doChat(shadowPrompt, fullMessage);
      stopTimer();
      const elapsed = Math.round((Date.now() - startTimeRef.current) / 100) / 10;
      const truncatedResp = result.length > 600 ? result.substring(0, 600) + "…" : result;
      setLastTrace({ ...traceBase, response: truncatedResp, elapsed, status: "done" });

      const html = result
        .split(/\n{2,}/)
        .map((p) => `<p>${p.replace(/\n/g, "<br>")}</p>`)
        .join("");
      setPendingCorrection({ original: plainText, proposed: result, html });
    } catch (e: unknown) {
      stopTimer();
      const msg = e instanceof Error ? e.message : trError(e);
      const elapsed = Math.round((Date.now() - startTimeRef.current) / 100) / 10;
      setLastTrace({ ...traceBase, error: msg, elapsed, status: "error" });
      setError(t("Erreur : {e}", { e: msg }));
      logError("Corriger", msg);
    } finally {
      setIsRunning(false);
      setActiveOp(null);
    }
  };

  const handleRename = () =>
    runOperation("rename_prompt", getPlainText(), "Renommer", async (result) => {
      if (!activeNote) return;
      const title = result.trim().replace(/^["'«»]+|["'«»]+$/g, "");
      await renameNote(activeNote.id, title);
    });

  const extractJson = (raw: string): string => {
    let s = raw.replace(/```(?:json)?/gi, "").replace(/```/g, "").trim();
    const start = s.indexOf("[");
    if (start === -1) throw new Error(tr("Pas de tableau JSON trouvé. Réponse reçue : {r}", { r: s.slice(0, 300) }));
    let depth = 0;
    let end = -1;
    for (let i = start; i < s.length; i++) {
      if (s[i] === "[") depth++;
      else if (s[i] === "]") { depth--; if (depth === 0) { end = i; break; } }
    }
    if (end === -1) throw new Error(tr("Tableau JSON non fermé"));
    return s.slice(start, end + 1);
  };

  const resolveFolder = (suggested: string | null, existingFolders: string[]): string | null => {
    if (!suggested) return null;
    const match = existingFolders.find((f) => f.toLowerCase() === suggested.toLowerCase());
    return match ?? suggested;
  };

  const applyProposals = async () => {
    const toApply = sortProposals.filter((p) => p.accepted);
    if (toApply.length === 0) { setSortProposals([]); return; }
    setIsRunning(true);
    try {
      const existingFolders = useStore.getState().folders;
      const toCreate = new Set<string>();
      for (const { suggestedFolder } of toApply) {
        if (suggestedFolder && !existingFolders.find((f) => f.toLowerCase() === suggestedFolder.toLowerCase())) {
          toCreate.add(suggestedFolder);
        }
      }
      for (const f of toCreate) await createFolder(f);
      for (const { id, suggestedFolder } of toApply) {
        const allFolders = useStore.getState().folders;
        await moveNote(id, resolveFolder(suggestedFolder, allFolders));
      }
      await loadNotes();
      await loadFolders();
      setSortProposals([]);
      setAppliedMsg(t("✓ {n} note(s) déplacée(s)", { n: toApply.length }));
      setTimeout(() => setAppliedMsg(""), 3000);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : trError(e);
      setError(t("Erreur : {e}", { e: msg }));
      logError("Appliquer tri", msg);
    } finally {
      setIsRunning(false);
    }
  };

  const stripHtml = (html: string) => {
    const div = document.createElement("div");
    div.innerHTML = html;
    return (div.textContent ?? "").replace(/\s+/g, " ").trim();
  };

  const handleSort = async () => {
    if (isRunning) return;
    const { notes } = useStore.getState();
    if (notes.length === 0) return;

    setError("");
    setResponse("");
    setAppliedMsg("");
    setIsRunning(true);
    setActiveOp("Trier");

    // Fetch full content for each note
    let fullNotes: { id: string; title: string; content: string; tags: string[]; folder: string | null }[] = [];
    try {
      fullNotes = await Promise.all(
        notes.map((n) =>
          invoke<{ id: string; title: string; content: string; tags: string[]; folder: string | null }>(
            "get_note", { id: n.id }
          )
        )
      );
    } catch {
      fullNotes = notes.map((n) => ({ ...n, content: "" }));
    }

    const folderList = folders.length > 0
      ? folders.map((f, i) => `  ${i + 1}. "${f}"`).join("\n")
      : `  ${tr("(aucun dossier existant)")}`;

    const notesList = fullNotes
      .map((n, i) => {
        const snippet = stripHtml(n.content ?? "").slice(0, 250);
        let block = `NOTE ${i + 1}\nid: ${n.id}\n${tr("titre")}: "${n.title}"`;
        if (snippet) block += `\n${tr("contenu")}: ${snippet}`;
        return block;
      })
      .join("\n\n");

    const sortSystem = tr("Tu es un assistant de classement de notes scolaires ou personnelles. Tu dois associer chaque note au dossier thématique le plus approprié, en te basant sur le titre et le contenu. Ne te trompe pas : une note sur les mathématiques va dans le dossier mathématiques, une note sur l'histoire va dans le dossier histoire, etc. Réponds uniquement en JSON valide, sans aucun autre texte.");

    const instruction = [
      tr("DOSSIERS DISPONIBLES (utilise exactement ces noms si le sujet correspond) :"),
      folderList,
      "",
      tr("NOTES À CLASSER :"),
      notesList,
      "",
      tr("CONSIGNE : Pour chaque note, identifie le sujet principal (maths, histoire, physique, etc.) et choisis le dossier correspondant dans la liste ci-dessus. Si aucun dossier ne correspond, propose un nom court et descriptif. Ne mets jamais une note dans un mauvais dossier : une note sur les maths va dans le dossier maths, pas ailleurs."),
      "",
      tr("Réponds UNIQUEMENT avec ce JSON (rien d'autre, pas de texte, pas de ```) :"),
      `[{"id":"${tr("ID_EXACT_DE_LA_NOTE")}","folder":"${tr("NomDuDossier")}"},...]`,
    ].join("\n");

    const fullMessage = instruction;
    const truncatedUser = fullMessage.length > 1500 ? fullMessage.substring(0, 1500) + "…" : fullMessage;

    const traceBase: TraceEntry = {
      operation: "Trier",
      model: activeModel(effectiveSettings, selectedModel),
      system: sortSystem,
      user: truncatedUser,
      response: "",
      elapsed: 0,
      status: "running",
      error: "",
    };
    setLastTrace(traceBase);
    startTimeRef.current = Date.now();
    startTimer();

    try {
      const result = await doChat(sortSystem, fullMessage);
      stopTimer();
      const elapsed = Math.round((Date.now() - startTimeRef.current) / 100) / 10;
      const truncatedResp = result.length > 600 ? result.substring(0, 600) + "…" : result;
      setLastTrace({ ...traceBase, response: truncatedResp, elapsed, status: "done" });

      try {
        const jsonStr = extractJson(result);
        const assignments: { id: string; folder: string | null }[] = JSON.parse(jsonStr);
        const existingFolders = useStore.getState().folders;
        const proposals: SortProposal[] = [];
        for (const { id, folder } of assignments) {
          const note = fullNotes.find((n) => n.id === id);
          if (!note) continue;
          const resolved = resolveFolder(folder, existingFolders);
          const current = note.folder ?? null;
          if (resolved !== current) {
            proposals.push({ id, title: note.title, currentFolder: current, suggestedFolder: resolved, accepted: true });
          }
        }
        if (proposals.length === 0) {
          setAppliedMsg(t("✓ Toutes les notes sont déjà bien placées"));
          setTimeout(() => setAppliedMsg(""), 3000);
        } else {
          setSortProposals(proposals);
        }
      } catch (parseErr: unknown) {
        const detail = parseErr instanceof Error ? parseErr.message : String(parseErr);
        setError(t("L'IA n'a pas retourné du JSON valide — {d}", { d: detail }));
      }
    } catch (e: unknown) {
      stopTimer();
      const msg = e instanceof Error ? e.message : trError(e);
      const elapsed = Math.round((Date.now() - startTimeRef.current) / 100) / 10;
      setLastTrace({ ...traceBase, error: msg, elapsed, status: "error" });
      setError(t("Erreur : {e}", { e: msg }));
      logError("Trier", msg);
    } finally {
      setIsRunning(false);
      setActiveOp(null);
    }
  };

  const handleFormalize = async () => {
    if (!activeNote || isRunning) return;
    setError(""); setResponse(""); setAppliedMsg("");
    setIsRunning(true); setActiveOp("Formaliser");
    const plainText = getPlainText();
    const fullMessage = `${settings.formalize_prompt}\n\n${plainText}`;
    const traceBase: TraceEntry = {
      operation: "Formaliser", model: activeModel(effectiveSettings, selectedModel), system: shadowPrompt,
      user: fullMessage.slice(0, 600), response: "", elapsed: 0, status: "running", error: "",
    };
    setLastTrace(traceBase); startTimeRef.current = Date.now(); startTimer();
    try {
      const result = await doChat(shadowPrompt, fullMessage);
      stopTimer();
      const elapsed = Math.round((Date.now() - startTimeRef.current) / 100) / 10;
      setLastTrace({ ...traceBase, response: result.slice(0, 600), elapsed, status: "done" });
      const html = result.split(/\n{2,}/).map((p) => `<p>${p.replace(/\n/g, "<br>")}</p>`).join("");
      setPendingFormalize({ original: plainText, proposed: result, html });
    } catch (e: unknown) {
      stopTimer();
      const msg = e instanceof Error ? e.message : trError(e);
      setLastTrace({ ...traceBase, error: msg, elapsed: Math.round((Date.now() - startTimeRef.current) / 100) / 10, status: "error" });
      setError(t("Erreur : {e}", { e: msg }));
      logError("Formaliser", msg);
    } finally { setIsRunning(false); setActiveOp(null); }
  };

  const handleTranslate = async () => {
    if (!activeNote || isRunning) return;
    setError(""); setResponse(""); setAppliedMsg(""); setResponseOp(null);
    setIsRunning(true); setActiveOp("Traduire");
    const plainText = getPlainText();
    const instructionLine = translateFrom !== "auto"
      ? tr("Traduis le texte suivant du {from} en {to}.", { from: tr(translateFrom), to: tr(translateLang) })
      : tr("Traduis le texte suivant en {to}.", { to: tr(translateLang) });
    const fullMessage = `${instructionLine} ${settings.translate_prompt}\n\n${plainText}`;
    const traceBase: TraceEntry = {
      operation: "Traduire", model: activeModel(effectiveSettings, selectedModel), system: shadowPrompt,
      user: fullMessage.slice(0, 600), response: "", elapsed: 0, status: "running", error: "",
    };
    setLastTrace(traceBase); startTimeRef.current = Date.now(); startTimer();
    try {
      const result = await doChat(shadowPrompt, fullMessage);
      stopTimer();
      const elapsed = Math.round((Date.now() - startTimeRef.current) / 100) / 10;
      setLastTrace({ ...traceBase, response: result.slice(0, 600), elapsed, status: "done" });
      setResponse(result);
      setResponseOp("translate");
    } catch (e: unknown) {
      stopTimer();
      const msg = e instanceof Error ? e.message : trError(e);
      setLastTrace({ ...traceBase, error: msg, elapsed: Math.round((Date.now() - startTimeRef.current) / 100) / 10, status: "error" });
      setError(t("Erreur : {e}", { e: msg }));
      logError("Traduire", msg);
    } finally { setIsRunning(false); setActiveOp(null); }
  };

  const handleContinue = async () => {
    if (!activeNote || isRunning) return;
    setError(""); setResponse(""); setAppliedMsg(""); setResponseOp(null);
    setIsRunning(true); setActiveOp("Continuer");
    const plainText = getPlainText();
    const fullMessage = `${settings.continue_prompt}\n\n${plainText}`;
    const traceBase: TraceEntry = {
      operation: "Continuer", model: activeModel(effectiveSettings, selectedModel), system: shadowPrompt,
      user: fullMessage.slice(0, 600), response: "", elapsed: 0, status: "running", error: "",
    };
    setLastTrace(traceBase); startTimeRef.current = Date.now(); startTimer();
    try {
      const result = await doChat(shadowPrompt, fullMessage);
      stopTimer();
      const elapsed = Math.round((Date.now() - startTimeRef.current) / 100) / 10;
      setLastTrace({ ...traceBase, response: result.slice(0, 600), elapsed, status: "done" });
      setResponse(result);
      setResponseOp("continue");
    } catch (e: unknown) {
      stopTimer();
      const msg = e instanceof Error ? e.message : trError(e);
      setLastTrace({ ...traceBase, error: msg, elapsed: Math.round((Date.now() - startTimeRef.current) / 100) / 10, status: "error" });
      setError(t("Erreur : {e}", { e: msg }));
      logError("Continuer", msg);
    } finally { setIsRunning(false); setActiveOp(null); }
  };

  const insertContinuation = async () => {
    if (!activeNote || !response) return;
    const added = response.split(/\n{2,}/).map((p) => `<p>${p.replace(/\n/g, "<br>")}</p>`).join("");
    const newContent = activeNote.content + added;
    await updateNote(activeNote.id, activeNote.title, newContent, activeNote.tags, activeNote.folder, "Continuation IA");
    setResponse(""); setResponseOp(null);
    setAppliedMsg(t("✓ Texte inséré à la fin"));
    setTimeout(() => setAppliedMsg(""), 2500);
  };

  const startPull = async () => {
    const name = pullModel.trim();
    if (!name || isPulling) return;
    setPullError("");
    setPullProgress(null);
    setIsPulling(true);

    if (pullUnlistenRef.current) pullUnlistenRef.current();
    pullUnlistenRef.current = await listen<PullProgress>("ollama-pull-progress", (event) => {
      setPullProgress(event.payload);
    });

    try {
      await invoke("ollama_pull", { baseUrl: settings.ollama_url, model: name });
      await refreshModels();
      setSelectedModel(name);
      setPullModel("");
      setShowPullInput(false);
    } catch (e: unknown) {
      setPullError(e instanceof Error ? e.message : trError(e));
    } finally {
      setIsPulling(false);
      setPullProgress(null);
      if (pullUnlistenRef.current) { pullUnlistenRef.current(); pullUnlistenRef.current = null; }
    }
  };

  return (
    <>
    {pendingCorrection && (
      <CorrectionModal
        title={t("Correction proposée par l'IA")}
        subtitle={t("Modifications surlignées — vert : ajouts · rouge barré : suppressions")}
        original={pendingCorrection.original}
        proposed={pendingCorrection.proposed}
        html={pendingCorrection.html}
        applyLabel={t("Appliquer la correction")}
        onApply={async (html) => {
          if (!activeNote) return;
          await updateNote(activeNote.id, activeNote.title, html, activeNote.tags, activeNote.folder, "Correction IA");
          setPendingCorrection(null);
          setAppliedMsg(t("✓ Correction appliquée"));
          setTimeout(() => setAppliedMsg(""), 2500);
        }}
        onCancel={() => setPendingCorrection(null)}
      />
    )}
    {pendingFormalize && (
      <CorrectionModal
        title={t("Email formalisé par l'IA")}
        subtitle={t("Aperçu de la version formelle — cliquez sur « Remplacer la note » pour l'appliquer")}
        original={pendingFormalize.original}
        proposed={pendingFormalize.proposed}
        html={pendingFormalize.html}
        applyLabel={t("Remplacer la note")}
        onApply={async (html) => {
          if (!activeNote) return;
          await updateNote(activeNote.id, activeNote.title, html, activeNote.tags, activeNote.folder, "Formalisation IA");
          setPendingFormalize(null);
          setAppliedMsg(t("✓ Note formalisée"));
          setTimeout(() => setAppliedMsg(""), 2500);
        }}
        onCancel={() => setPendingFormalize(null)}
      />
    )}
    <div className="flex flex-col h-full">
      {/* Header with tabs */}
      <div className="shrink-0 border-b border-border">
        <div className="flex items-center justify-between px-3 py-2.5">
          <div className="flex items-center gap-1.5">
            <div className="relative shrink-0">
              {isRunning
                ? <Loader2 size={14} className="text-accent animate-spin" />
                : <BrainCircuit size={14} className={error ? "text-amber-400" : "text-accent"} />
              }
              {error && !isRunning && (
                <button
                  onClick={() => setError("")}
                  title={error}
                  className="absolute -top-1.5 -right-1.5 w-3 h-3 rounded-full bg-amber-400 flex items-center justify-center hover:bg-amber-300 transition-colors"
                >
                  <AlertTriangle size={7} className="text-black" />
                </button>
              )}
            </div>
            <div className="flex items-center gap-0.5 ml-1">
              <button
                onClick={() => setActiveTab("ops")}
                className={`px-2.5 py-1 rounded text-xs font-medium transition-colors ${
                  activeTab === "ops"
                    ? "text-primary bg-hover"
                    : "text-muted hover:text-primary"
                }`}
              >
                {t("Opérations")}
              </button>
              {settings.debug_mode && (
                <button
                  onClick={() => setActiveTab("trace")}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium transition-colors ${
                    activeTab === "trace"
                      ? "text-amber-400 bg-amber-400/10"
                      : "text-muted hover:text-primary"
                  }`}
                >
                  <Bug size={10} />
                  {t("Débogage")}
                </button>
              )}
            </div>
          </div>
          <button onClick={toggleAiPanel} aria-label={t("Fermer")} className="text-muted hover:text-primary transition-colors p-1">
            <X size={15} />
          </button>
        </div>
        {/* Barre compacte : sélecteur fournisseur + jauge de longueur */}
        {activeTab === "ops" && (() => {
          const activeConn = apiConnections.find((c) => c.id === activeConnectionId);
          const dotColor = isConnectionActive
            ? activeConn?.color ?? "#888888"
            : localProvider === "claude_cli" ? "#f97316" : localProvider === "local" ? "#22c55e" : "#a1a1aa";
          const currentName = isConnectionActive
            ? activeConn?.name ?? t("Connexion")
            : localProvider === "claude_cli" ? "Claude CLI" : localProvider === "local" ? t("IA intégrée") : "Ollama";
          const currentSub = isConnectionActive
            ? activeConn?.model || activeConn?.provider || ""
            : localProvider === "claude_cli" ? "claude" : localProvider === "local" ? (localModelName || t("aucun modèle")) : selectedModel;

          const intensityIdx = Math.max(0, INTENSITY.findIndex((l) => l.key === (settings.prompt_intensity ?? "medium")));
          const intensityActive = INTENSITY[intensityIdx];

          const pick = (fn: () => void) => { fn(); setProviderMenuOpen(false); };

          return (
            <div className="flex items-center gap-2 px-3 pb-2">
              {/* Sélecteur fournisseur (dropdown) */}
              <div className="relative flex-1 min-w-0">
                <button
                  onClick={() => setProviderMenuOpen((o) => !o)}
                  aria-label={t("Choisir le fournisseur IA")}
                  aria-expanded={providerMenuOpen}
                  className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg border transition-colors ${
                    providerMenuOpen ? "bg-hover border-accent/40" : "bg-hover border-border hover:border-accent/30"
                  }`}
                >
                  <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: dotColor }} />
                  <span className="flex-1 min-w-0 text-left flex items-baseline gap-1.5">
                    <span className="text-xs font-medium text-primary truncate">{currentName}</span>
                    {currentSub && <span className="text-[10px] text-muted truncate">{currentSub}</span>}
                  </span>
                  <ChevronDown size={12} className={`text-muted shrink-0 transition-transform ${providerMenuOpen ? "rotate-180" : ""}`} />
                </button>

                {providerMenuOpen && (
                  <>
                    <div className="fixed inset-0 z-40" onClick={() => setProviderMenuOpen(false)} />
                    <div className="absolute left-0 right-0 top-full mt-1 z-50 bg-panel border border-border rounded-lg shadow-xl py-1 max-h-64 overflow-y-auto">
                      <button
                        onClick={() => pick(() => { setLocalProvider("local"); setActiveConnectionId(null); })}
                        className="w-full flex items-center gap-2 px-3 py-2 text-left hover:bg-hover transition-colors"
                      >
                        <span className="w-2 h-2 rounded-full shrink-0 bg-green-500" />
                        <span className="flex-1 min-w-0">
                          <span className="block text-xs font-medium text-primary">{t("IA intégrée")}</span>
                          <span className="block text-[10px] text-muted truncate">{t("sur ce PC")} · {localModelName || t("aucun modèle")}</span>
                        </span>
                        {!isConnectionActive && localProvider === "local" && <CheckCheck size={12} className="text-accent shrink-0" />}
                      </button>
                      <button
                        onClick={() => pick(() => { setLocalProvider("ollama"); setActiveConnectionId(null); })}
                        className="w-full flex items-center gap-2 px-3 py-2 text-left hover:bg-hover transition-colors"
                      >
                        <span className="w-2 h-2 rounded-full shrink-0 bg-zinc-400" />
                        <span className="flex-1 min-w-0">
                          <span className="block text-xs font-medium text-primary">Ollama</span>
                          <span className="block text-[10px] text-muted truncate">{selectedModel || t("aucun modèle")}</span>
                        </span>
                        {!isConnectionActive && localProvider === "ollama" && <CheckCheck size={12} className="text-accent shrink-0" />}
                      </button>
                      <button
                        onClick={() => pick(() => { setLocalProvider("claude_cli"); setActiveConnectionId(null); })}
                        className="w-full flex items-center gap-2 px-3 py-2 text-left hover:bg-hover transition-colors"
                      >
                        <span className="w-2 h-2 rounded-full shrink-0 bg-orange-500" />
                        <span className="flex-1 min-w-0">
                          <span className="block text-xs font-medium text-primary">Claude CLI</span>
                          <span className="block text-[10px] text-muted truncate">{t("commande locale · abonnement Claude")}</span>
                        </span>
                        {!isConnectionActive && localProvider === "claude_cli" && <CheckCheck size={12} className="text-accent shrink-0" />}
                      </button>
                      {apiConnections.length > 0 && <div className="my-1 border-t border-border" />}
                      {apiConnections.map((conn) => (
                        <button
                          key={conn.id}
                          onClick={() => pick(() => { setActiveConnectionId(conn.id); setLocalProvider("ollama"); })}
                          className="w-full flex items-center gap-2 px-3 py-2 text-left hover:bg-hover transition-colors"
                        >
                          <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: conn.color }} />
                          <span className="flex-1 min-w-0">
                            <span className="block text-xs font-medium text-primary truncate">{conn.name}</span>
                            <span className="block text-[10px] text-muted truncate">{conn.provider}{conn.model ? ` · ${conn.model}` : ""}</span>
                          </span>
                          {activeConnectionId === conn.id && <CheckCheck size={12} className="text-accent shrink-0" />}
                        </button>
                      ))}
                      <div className="my-1 border-t border-border" />
                      <button
                        onClick={() => pick(() => setShowAddKey(true))}
                        className="w-full flex items-center gap-2 px-3 py-2 text-left hover:bg-hover transition-colors text-accent"
                      >
                        <Plus size={12} className="shrink-0" />
                        <span className="text-xs font-medium">{t("Ajouter une clé API")}</span>
                      </button>
                    </div>
                  </>
                )}
              </div>

              {/* Jauge de longueur des réponses (signal 5 barres) */}
              <div className="flex flex-col items-center gap-0.5 shrink-0" role="radiogroup" aria-label={t("Longueur des réponses IA")}>
                <div className="flex items-end gap-[3px] h-[18px]">
                  {INTENSITY.map((lvl, i) => {
                    const lit = i <= intensityIdx;
                    return (
                      <Tip key={lvl.key} label={`${t(lvl.label)} — ${t(lvl.desc)}`} side="bottom">
                        <button
                          onClick={() => saveSettings({ ...settings, prompt_intensity: lvl.key })}
                          role="radio"
                          aria-checked={intensityActive.key === lvl.key}
                          aria-label={`${t(lvl.label)} — ${t(lvl.desc)}`}
                          className="rounded-[2px] transition-all hover:opacity-80"
                          style={{
                            width: 7,
                            height: 6 + i * 3,
                            backgroundColor: lit ? intensityActive.color : "var(--color-border)",
                          }}
                        />
                      </Tip>
                    );
                  })}
                </div>
                <span className="text-[10px] leading-none font-medium" style={{ color: intensityActive.color }}>
                  {t(intensityActive.label)}
                </span>
              </div>
            </div>
          );
        })()}
        {activeTab === "ops" && <CloudAiNotice service={onlineService} className="mx-3 mb-2" />}
        {activeTab === "ops" && !isConnectionActive && !aiReady(effectiveSettings) && <NoAiBanner />}

        {/* Inline add-key form */}
        {activeTab === "ops" && showAddKey && (
          <AddKeyForm
            onAdded={async (id) => {
              await loadConnections();
              setActiveConnectionId(id);
              setLocalProvider("ollama");
              setShowAddKey(false);
            }}
            onCancel={() => setShowAddKey(false)}
          />
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-3 flex flex-col gap-3">

        {/* ── OPERATIONS TAB ──────────────────────────────────────────────────── */}
        {activeTab === "ops" && (
          <>
            {/* Model selector / Connection test */}
            <div>
              {isConnectionActive ? (
                (() => {
                  const conn = apiConnections.find(c => c.id === activeConnectionId);
                  if (!conn) return null;
                  const testConn = async () => {
                    setConnTestStatus("testing");
                    setConnTestMsg("");
                    try {
                      await invoke<string>("connection_chat", {
                        connectionId: conn.id,
                        system: tr("Tu es un assistant de test."),
                        message: tr("Réponds juste « OK » sans rien d'autre."),
                        temperature: 0.0,
                      });
                      setConnTestStatus("ok");
                      setConnTestMsg(t("Connexion opérationnelle"));
                    } catch (e) {
                      setConnTestStatus("error");
                      setConnTestMsg(trError(e));
                    }
                  };
                  const providerLabel: Record<string, string> = {
                    anthropic: "Anthropic", claude: "Anthropic", gemini: "Google Gemini",
                    openai: "OpenAI", mistral: "Mistral AI", groq: "Groq",
                  };
                  return (
                    <div className="flex flex-col gap-2 p-3 bg-hover rounded-xl border border-border">
                      <div className="flex items-center justify-between">
                        <div className="flex flex-col min-w-0">
                          <span className="text-[10px] text-muted uppercase tracking-wide">
                            {providerLabel[conn.provider] ?? conn.provider}
                          </span>
                          <span className="text-sm font-medium truncate" style={{ color: conn.color }}>{conn.name}</span>
                          <span className="text-[11px] text-secondary truncate">{conn.model || t("modèle par défaut")}</span>
                        </div>
                        <button
                          onClick={testConn}
                          disabled={connTestStatus === "testing"}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-panel border border-border text-xs text-secondary hover:text-primary hover:border-accent/40 disabled:opacity-50 transition-colors shrink-0"
                          aria-label={t("Tester la connexion")}
                        >
                          {connTestStatus === "testing"
                            ? <Loader2 size={11} className="animate-spin text-accent" />
                            : connTestStatus === "ok"
                            ? <CheckCheck size={11} className="text-green-400" />
                            : connTestStatus === "error"
                            ? <AlertTriangle size={11} className="text-red-400" />
                            : <Zap size={11} />}
                          {connTestStatus === "testing" ? t("Test…") : t("Tester")}
                        </button>
                      </div>
                      {connTestStatus !== "idle" && (
                        <div className={`text-[11px] px-2 py-1.5 rounded-lg border ${
                          connTestStatus === "ok"
                            ? "text-green-400 bg-green-400/10 border-green-400/20"
                            : connTestStatus === "error"
                            ? "text-red-400 bg-red-400/10 border-red-400/20"
                            : "text-muted bg-hover border-border"
                        }`}>
                          {connTestMsg || t("Test en cours…")}
                        </div>
                      )}
                    </div>
                  );
                })()
              ) : localProvider === "ollama" ? (
                <>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs text-muted">{t("Modèle Ollama")}</label>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={refreshModels}
                        disabled={isRefreshing}
                        title={t("Rafraîchir la liste")}
                        className="p-0.5 rounded text-muted hover:text-primary transition-colors disabled:opacity-40"
                      >
                        <RefreshCw size={11} className={isRefreshing ? "animate-spin" : ""} />
                      </button>
                      <button
                        onClick={() => { setShowPullInput((s) => !s); setPullError(""); }}
                        title={t("Télécharger un modèle")}
                        className={`p-0.5 rounded transition-colors ${showPullInput ? "text-accent" : "text-muted hover:text-primary"}`}
                      >
                        <Plus size={12} />
                      </button>
                    </div>
                  </div>
                  <div className="relative">
                    <select
                      value={selectedModel}
                      onChange={(e) => setSelectedModel(e.target.value)}
                      className="w-full bg-hover border border-border rounded-lg px-3 py-1.5 text-sm text-primary outline-none appearance-none cursor-pointer"
                    >
                      {models.length === 0 && (
                        <option value={selectedModel}>{selectedModel || t("Aucun modèle")}</option>
                      )}
                      {models.map((m) => (
                        <option key={m} value={m}>{m}</option>
                      ))}
                    </select>
                    <ChevronDown size={13} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted pointer-events-none" />
                  </div>

                  {showPullInput && (
                    <div className="mt-2 flex flex-col gap-1.5">
                      <div className="flex gap-1.5">
                        <input
                          value={pullModel}
                          onChange={(e) => setPullModel(e.target.value)}
                          onKeyDown={(e) => { if (e.key === "Enter") startPull(); if (e.key === "Escape") setShowPullInput(false); }}
                          placeholder={t("ex : llama3.2:3b")}
                          disabled={isPulling}
                          className="flex-1 bg-hover border border-border rounded-lg px-2.5 py-1.5 text-xs text-primary outline-none focus:border-accent/50 transition-colors placeholder-muted"
                        />
                        <button
                          onClick={startPull}
                          disabled={isPulling || !pullModel.trim()}
                          className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-accent hover:bg-accent-hover disabled:opacity-50 text-white text-xs transition-colors shrink-0"
                        >
                          {isPulling ? <Loader2 size={11} className="animate-spin" /> : <Download size={11} />}
                          {isPulling ? "…" : t("Télécharger")}
                        </button>
                      </div>
                      {isPulling && pullProgress && (
                        <div className="flex flex-col gap-1">
                          <div className="h-1 rounded-full bg-hover overflow-hidden">
                            <div
                              className="h-full bg-accent rounded-full transition-all duration-300"
                              style={{ width: `${pullProgress.total > 0 ? pullProgress.percent : 5}%` }}
                            />
                          </div>
                          <p className="text-[10px] text-muted truncate">
                            {pullProgress.status}{pullProgress.total > 0 && ` — ${pullProgress.percent}%`}
                          </p>
                        </div>
                      )}
                      {pullError && (
                        <p className="text-[10px] text-red-400 bg-red-400/10 rounded px-2 py-1">{pullError}</p>
                      )}
                    </div>
                  )}
                </>
              ) : localProvider === "local" && localModels.length > 0 ? (
                <>
                  <p className="text-xs text-muted mb-1.5">{t("IA intégrée · sur ce PC")}</p>
                  <div className="relative">
                    <select
                      value={settings.local_model}
                      onChange={(e) => chooseLocalModel(e.target.value)}
                      className="w-full bg-hover border border-border rounded-lg px-3 py-1.5 text-sm text-primary outline-none appearance-none cursor-pointer"
                    >
                      {!localModels.some((m) => m.id === settings.local_model) && (
                        <option value={settings.local_model}>{settings.local_model || t("Aucun modèle")}</option>
                      )}
                      {localModels.map((m) => (
                        <option key={m.id} value={m.id}>{m.name}</option>
                      ))}
                    </select>
                    <ChevronDown size={13} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted pointer-events-none" />
                  </div>
                </>
              ) : (
                <div className="flex items-center gap-2 px-3 py-2 bg-hover rounded-lg border border-border">
                  <Zap size={12} className="text-accent shrink-0" />
                  <div className="flex flex-col min-w-0">
                    <span className="text-[10px] text-muted uppercase tracking-wide">
                      {localProvider === "local" ? t("IA intégrée · sur ce PC") : localProvider === "claude" ? "Anthropic Claude" : localProvider === "openai" ? "OpenAI" : localProvider === "gemini" ? "Google Gemini" : localProvider === "claude_cli" ? "Claude Code CLI" : "Mistral AI"}
                    </span>
                    <span className="text-xs text-primary truncate">{activeModel(effectiveSettings)}</span>
                  </div>
                </div>
              )}
            </div>

            {/* Shadow prompt */}
            <div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setShowShadow((s) => !s)}
                  className="flex items-center gap-1.5 text-xs text-muted hover:text-primary transition-colors flex-1"
                >
                  {showShadow ? "▲" : "▼"}
                  <span className="ml-0.5">{t("Prompt système")}</span>
                </button>
                <PromptLangPicker compact />
              </div>
              {showShadow && (
                <textarea
                  value={shadowPrompt}
                  onChange={(e) => setShadowPrompt(e.target.value)}
                  rows={4}
                  className="mt-1.5 w-full bg-hover border border-border rounded-lg px-3 py-2 text-xs text-primary outline-none resize-none focus:border-accent/50 transition-colors"
                />
              )}
            </div>

            {/* Quick message */}
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <p className="text-xs text-muted uppercase tracking-wider">{t("Message rapide")}</p>
                  {memoryActive && (
                    <span title={memoryNodes.length === 1 ? t("{n} nœud de mémoire pris en compte", { n: 1 }) : t("{n} nœuds de mémoire pris en compte", { n: memoryNodes.length })}>
                      <Brain size={10} className="text-accent/70" />
                    </span>
                  )}
                </div>
                <button
                  onClick={onOpenConv}
                  className="flex items-center gap-1 text-xs text-accent hover:text-accent/80 transition-colors"
                  title={t("Ouvrir une conversation complète")}
                >
                  <MessagesSquare size={11} />
                  {t("Conversation")}
                </button>
              </div>
              <div className="flex gap-1.5">
                <input
                  value={quickInput}
                  onChange={(e) => setQuickInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); runQuick(); } }}
                  placeholder={t("Posez une question…")}
                  disabled={quickLoading}
                  className="flex-1 bg-hover border border-border rounded-lg px-2.5 py-1.5 text-xs text-primary outline-none focus:border-accent/50 transition-colors placeholder-muted disabled:opacity-50"
                />
                <button
                  onClick={runQuick}
                  disabled={quickLoading || !quickInput.trim()}
                  className="w-8 flex items-center justify-center rounded-lg bg-accent hover:bg-accent-hover disabled:opacity-40 text-white transition-colors shrink-0"
                >
                  {quickLoading ? <Loader2 size={11} className="animate-spin" /> : <Send size={11} />}
                </button>
              </div>
              {quickResponse && (
                <div className="bg-hover rounded-lg px-3 py-2 text-xs text-secondary max-h-28 overflow-y-auto whitespace-pre-wrap leading-relaxed border border-border/50">
                  {quickResponse}
                  <button
                    onClick={() => setQuickResponse("")}
                    className="block mt-1.5 text-[10px] text-muted hover:text-primary transition-colors"
                  >
                    {t("Fermer")}
                  </button>
                </div>
              )}
            </div>

            {/* Operations */}
            <div className="flex flex-col gap-1.5">
              <p className="text-xs text-muted uppercase tracking-wider">{t("Opérations")}</p>
              <OpButton
                icon={<CheckCheck size={14} />}
                label={t("Corriger")}
                description={t("Propose les corrections avant de les appliquer")}
                active={activeOp === "Corriger"}
                loading={isRunning && activeOp === "Corriger"}
                onClick={handleCorrect}
              />
              <OpButton
                icon={<FileText size={14} />}
                label={t("Résumer")}
                description={t("Résumé · insérable en début de note")}
                active={activeOp === "Résumer"}
                loading={isRunning && activeOp === "Résumer"}
                onClick={handleSummarize}
              />
              <OpButton
                icon={<Tag size={14} />}
                label={t("Proposer des tags")}
                description={t("Choisissez lesquels ajouter à la note")}
                active={activeOp === "Tags"}
                loading={isRunning && activeOp === "Tags"}
                onClick={() => runAssist("tags")}
              />
              <OpButton
                icon={<ListChecks size={14} />}
                label={t("Extraire les tâches")}
                description={t("Les actions du texte, en cases à cocher à la fin de la note")}
                active={activeOp === "Tâches"}
                loading={isRunning && activeOp === "Tâches"}
                onClick={() => runAssist("tasks")}
              />
              <OpButton
                icon={<Tag size={14} />}
                label={t("Renommer")}
                description={t("Applique le titre automatiquement")}
                active={activeOp === "Renommer"}
                loading={isRunning && activeOp === "Renommer"}
                onClick={handleRename}
              />
              <OpButton
                icon={<Sparkles size={14} />}
                label={t("Trier toutes les notes")}
                description={t("En développement · Organisation par IA")}
                active={activeOp === "Trier"}
                loading={isRunning && activeOp === "Trier"}
                onClick={handleSort}
                badge={t("bêta")}
              />
              <OpButton
                icon={<Mail size={14} />}
                label={t("Formaliser")}
                description={t("Reformule en email professionnel")}
                active={activeOp === "Formaliser"}
                loading={isRunning && activeOp === "Formaliser"}
                onClick={handleFormalize}
              />
              <OpButton
                icon={<PenLine size={14} />}
                label={t("Continuer")}
                description={t("L'IA prolonge le texte de la note")}
                active={activeOp === "Continuer"}
                loading={isRunning && activeOp === "Continuer"}
                onClick={handleContinue}
              />
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center gap-1.5 px-1">
                  <div className="relative flex-1">
                    <select
                      value={translateFrom}
                      onChange={(e) => setTranslateFrom(e.target.value)}
                      className="w-full bg-hover border border-border rounded-lg px-2 py-1.5 text-[11px] text-secondary outline-none appearance-none cursor-pointer"
                    >
                      <option value="auto">{t("Détection auto.")}</option>
                      {TRANSLATE_LANGS.map((l) => (
                        <option key={l} value={l}>{capitalize(t(l))}</option>
                      ))}
                    </select>
                    <ChevronDown size={10} className="absolute right-1.5 top-1/2 -translate-y-1/2 text-muted pointer-events-none" />
                  </div>
                  <ArrowRight size={12} className="text-muted shrink-0" />
                  <div className="relative flex-1">
                    <select
                      value={translateLang}
                      onChange={(e) => setTranslateLang(e.target.value)}
                      className="w-full bg-hover border border-border rounded-lg px-2 py-1.5 text-[11px] text-secondary outline-none appearance-none cursor-pointer"
                    >
                      {TRANSLATE_LANGS.map((l) => (
                        <option key={l} value={l}>{capitalize(t(l))}</option>
                      ))}
                    </select>
                    <ChevronDown size={10} className="absolute right-1.5 top-1/2 -translate-y-1/2 text-muted pointer-events-none" />
                  </div>
                </div>
                <OpButton
                  icon={<Languages size={14} />}
                  label={t("Traduire")}
                  description={`${translateFrom === "auto" ? t("Auto") : capitalize(t(translateFrom))} → ${capitalize(t(translateLang))}`}
                  active={activeOp === "Traduire"}
                  loading={isRunning && activeOp === "Traduire"}
                  onClick={handleTranslate}
                />
              </div>
            </div>

            {/* Applied feedback */}
            {appliedMsg && (
              <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-accent/10 border border-accent/20">
                <span className="text-xs text-accent font-medium">{appliedMsg}</span>
              </div>
            )}

            {/* Sort proposals */}
            {sortProposals.length > 0 && (
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <p className="text-xs text-muted">{t("{n} déplacement(s) proposé(s)", { n: sortProposals.length })}</p>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => setSortProposals((p) => p.map((x) => ({ ...x, accepted: true })))}
                      className="text-[10px] text-accent hover:underline"
                    >{t("Tout accepter")}</button>
                    <span className="text-muted text-[10px]">/</span>
                    <button
                      onClick={() => setSortProposals((p) => p.map((x) => ({ ...x, accepted: false })))}
                      className="text-[10px] text-muted hover:text-primary hover:underline"
                    >{t("Tout refuser")}</button>
                  </div>
                </div>
                <div className="flex flex-col gap-1 max-h-52 overflow-y-auto">
                  {sortProposals.map((p) => (
                    <button
                      key={p.id}
                      onClick={() => setSortProposals((prev) => prev.map((x) => x.id === p.id ? { ...x, accepted: !x.accepted } : x))}
                      className={`flex items-start gap-2 px-2.5 py-2 rounded-lg text-left text-xs transition-colors border ${
                        p.accepted ? "bg-accent/10 border-accent/30" : "bg-hover border-transparent opacity-40"
                      }`}
                    >
                      <span className={`mt-0.5 w-3.5 h-3.5 rounded border flex-shrink-0 flex items-center justify-center transition-colors ${
                        p.accepted ? "bg-accent border-accent" : "border-muted"
                      }`}>
                        {p.accepted && <span className="text-white text-[8px] leading-none">✓</span>}
                      </span>
                      <span className="flex-1 min-w-0">
                        <span className="font-medium text-primary block truncate">{p.title}</span>
                        <span className="text-muted text-[10px]">
                          {p.currentFolder ?? t("Racine")} → <span className="text-accent">{p.suggestedFolder ?? t("Racine")}</span>
                        </span>
                      </span>
                    </button>
                  ))}
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={applyProposals}
                    disabled={isRunning || sortProposals.every((p) => !p.accepted)}
                    className="flex-1 text-xs py-1.5 rounded-lg bg-accent hover:bg-accent-hover disabled:opacity-40 text-white transition-colors"
                  >
                    {t("Appliquer ({a}/{n})", { a: sortProposals.filter((p) => p.accepted).length, n: sortProposals.length })}
                  </button>
                  <button
                    onClick={() => setSortProposals([])}
                    className="px-3 text-xs py-1.5 rounded-lg bg-hover hover:bg-active text-muted hover:text-primary transition-colors"
                  >✕</button>
                </div>
              </div>
            )}

            {/* Tags proposés / tâches extraites */}
            {assist && (
              <div className="flex flex-col gap-2">
                <p className="text-xs text-muted">{assist.kind === "tags" ? t("Tags proposés") : t("Tâches trouvées")}</p>
                <div className={assist.kind === "tags" ? "flex flex-wrap gap-1.5" : "flex flex-col gap-1 max-h-56 overflow-y-auto"}>
                  {assist.items.map((item, i) => {
                    const toggle = () => setAssist((a) => a && { ...a, items: a.items.map((x, j) => (j === i ? { ...x, on: !x.on } : x)) });
                    return assist.kind === "tags" ? (
                      <button
                        key={i}
                        onClick={toggle}
                        aria-pressed={item.on}
                        className={`text-xs px-2 py-0.5 rounded-full border transition-colors ${item.on ? "bg-accent/15 border-accent/40 text-accent" : "bg-hover border-border text-muted line-through"}`}
                      >
                        #{item.text}
                      </button>
                    ) : (
                      <label key={i} className="flex items-start gap-2 px-2 py-1 rounded-lg bg-hover text-xs text-secondary cursor-pointer">
                        <input type="checkbox" checked={item.on} onChange={toggle} className="mt-0.5 accent-[var(--color-accent)]" />
                        <span className={item.on ? "" : "line-through text-muted"}>{item.text}</span>
                      </label>
                    );
                  })}
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={applyAssist}
                    disabled={!assist.items.some((i) => i.on)}
                    className="flex-1 text-xs py-1.5 rounded-lg bg-accent hover:bg-accent-hover disabled:opacity-40 text-white transition-colors"
                  >
                    {assist.kind === "tags"
                      ? t("Ajouter les tags ({n})", { n: assist.items.filter((i) => i.on).length })
                      : t("Ajouter à la note ({n})", { n: assist.items.filter((i) => i.on).length })}
                  </button>
                  <button
                    onClick={() => setAssist(null)}
                    className="px-3 text-xs py-1.5 rounded-lg bg-hover hover:bg-active text-muted hover:text-primary transition-colors"
                  >✕</button>
                </div>
              </div>
            )}

            {/* Other operation response */}
            {(response || error) && (
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <p className="text-xs text-muted">{t("Réponse")}</p>
                  {isRunning && (
                    <span className="flex items-center gap-1 text-xs text-accent">
                      <Loader2 size={10} className="animate-spin" />
                      {t("en cours…")}
                    </span>
                  )}
                </div>
                {error && (
                  <p className="text-xs text-red-400 bg-red-400/10 rounded-lg px-3 py-2">{error}</p>
                )}
                {response && (
                  <div
                    ref={responseRef}
                    className="bg-hover rounded-lg px-3 py-2 text-xs text-secondary max-h-48 overflow-y-auto whitespace-pre-wrap leading-relaxed"
                  >
                    {response}
                  </div>
                )}
                {!isRunning && response && (
                  <div className="flex gap-2">
                    {responseOp === "continue" && (
                      <button
                        onClick={insertContinuation}
                        className="flex-1 text-xs py-1.5 rounded-lg bg-accent hover:bg-accent-hover text-white transition-colors"
                      >
                        {t("Insérer à la fin")}
                      </button>
                    )}
                    {responseOp === "summarize" && (
                      <button
                        onClick={insertSummary}
                        className="flex-1 text-xs py-1.5 rounded-lg bg-accent hover:bg-accent-hover text-white transition-colors"
                      >
                        {t("Insérer en début de note")}
                      </button>
                    )}
                    <button
                      onClick={() => { setResponse(""); setError(""); setResponseOp(null); }}
                      className={`text-xs py-1.5 rounded-lg bg-hover hover:bg-active text-muted hover:text-primary transition-colors ${(responseOp === "continue" || responseOp === "summarize") ? "px-4" : "w-full"}`}
                    >
                      {t("Fermer")}
                    </button>
                  </div>
                )}
              </div>
            )}
          </>
        )}

        {/* ── DEBUG TAB ──────────────────────────────────────────────── */}
        {activeTab === "trace" && (
          <AiDebugTab
            providerLabel={isConnectionActive
              ? (apiConnections.find(c => c.id === activeConnectionId)?.name ?? t("connexion"))
              : localProvider}
            sessionModel={isConnectionActive
              ? (apiConnections.find(c => c.id === activeConnectionId)?.model || "auto")
              : activeModel(effectiveSettings, selectedModel)}
            model={activeModel(effectiveSettings, selectedModel)}
            localProvider={localProvider}
            errorCount={errorLog.length}
            models={models}
            isRefreshing={isRefreshing}
            refreshModels={refreshModels}
            lastTrace={lastTrace}
            traceHistory={traceHistory}
            clearHistory={() => { setTraceHistory([]); lastFinalizedRef.current = null; }}
            opLabel={opLabel}
            stream={(msg) => doStream(shadowPrompt, msg, [])}
            logError={logError}
          />
        )}
      </div>
    </div>
    </>
  );
}

