import { useEffect, useMemo, useRef, useState } from "react";
import * as d3 from "d3";
import { invoke } from "@tauri-apps/api/core";
import { Share2, Search, X } from "lucide-react";
import { useStore } from "../store";
import {
  buildGraph, closeLinkGraph, folderColors, matchTitle, neighborhood, nodeRadius, topFolder,
  type GraphEdge, type GraphNode, type GraphScope,
} from "../lib/linkGraph";
import { useT } from "../i18n";
import { useDialogFocus } from "../lib/useDialogFocus";

// Graphe des liens [[…]] entre notes. Dessiné sur un canvas (des milliers de notes restent
// fluides) avec la simulation de forces de d3 ; molette = zoom, glisser = déplacer.

type SimNode = GraphNode & d3.SimulationNodeDatum;
type SimEdge = d3.SimulationLinkDatum<SimNode>;

/** Au-delà, l'animation de mise en place est calculée d'un coup (pas d'images intermédiaires). */
const INSTANT_LAYOUT = 1500;

const reducedMotion = () => !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
const cssVar = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

export default function LinkGraph() {
  const t = useT();
  const dialogRef = useDialogFocus();
  const notes = useStore((s) => s.notes);
  const activeId = useStore((s) => s.activeNote?.id ?? null);
  const theme = useStore((s) => s.theme);

  const [links, setLinks] = useState<[string, string][] | null>(null);
  const [error, setError] = useState("");
  const [scope, setScope] = useState<GraphScope>("all");
  const [depth, setDepth] = useState(1);
  const [orphans, setOrphans] = useState(false);
  const [query, setQuery] = useState("");
  /** Avancement (0 à 1) de la mise en place calculée sans animation ; null : rien en cours. */
  const [layout, setLayout] = useState<number | null>(null);

  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    invoke<[string, string][]>("get_note_links").then(setLinks).catch((e) => { setError(String(e)); setLinks([]); });
    searchRef.current?.focus();
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); closeLinkGraph(); } };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);

  const full = useMemo(() => buildGraph(notes, links ?? [], orphans), [notes, links, orphans]);
  const graph = useMemo(() => {
    if (scope === "local" && activeId) {
      // La note ouverte est montrée même sans lien.
      const withActive = full.nodes.some((n) => n.id === activeId)
        ? full
        : buildGraph(notes.filter((n) => n.id === activeId || full.nodes.some((x) => x.id === n.id)), links ?? [], true);
      return neighborhood(withActive, activeId, depth);
    }
    return full;
  }, [full, scope, depth, activeId, notes, links]);
  const matches = useMemo(() => matchTitle(graph.nodes, query), [graph.nodes, query]);
  const matchList = useMemo(() => graph.nodes.filter((n) => matches.has(n.id)).slice(0, 8), [graph.nodes, matches]);

  const open = (id: string) => { closeLinkGraph(); useStore.getState().selectNote(id); };

  // Couleurs des dossiers et légende (les plus présents).
  const colors = useMemo(() => folderColors(graph.nodes), [graph.nodes]);
  const legend = useMemo(() => [...colors.entries()].slice(0, 8).map(([name, color]) => ({ name, color })), [colors]);

  // État partagé avec le dessin, sans relancer la simulation à chaque survol.
  const view = useRef({ transform: d3.zoomIdentity, hover: null as SimNode | null, matches, activeId });
  view.current.matches = matches;
  view.current.activeId = activeId;
  const redraw = useRef<() => void>(() => {});
  useEffect(() => { redraw.current(); }, [matches, activeId, theme]);

  useEffect(() => {
    const canvas = canvasRef.current, wrap = wrapRef.current;
    if (!canvas || !wrap || links === null) return;
    const ctx = canvas.getContext("2d")!;
    const nodes: SimNode[] = graph.nodes.map((n) => ({ ...n }));
    const byId = new Map(nodes.map((n) => [n.id, n]));
    const edges: SimEdge[] = graph.edges.map((e: GraphEdge) => ({ source: byId.get(e.source)!, target: byId.get(e.target)! }));
    const neighbors = new Map<string, Set<string>>();
    for (const e of graph.edges) {
      (neighbors.get(e.source) ?? neighbors.set(e.source, new Set()).get(e.source)!).add(e.target);
      (neighbors.get(e.target) ?? neighbors.set(e.target, new Set()).get(e.target)!).add(e.source);
    }
    // Les titres des notes les plus reliées restent toujours affichés.
    const hubs = new Set([...nodes].sort((a, b) => b.degree - a.degree).slice(0, 12).filter((n) => n.degree > 1).map((n) => n.id));

    let width = 0, height = 0;
    let laying = false;
    const resize = () => {
      const dpr = window.devicePixelRatio || 1;
      width = wrap.clientWidth; height = wrap.clientHeight;
      canvas.width = Math.round(width * dpr); canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`; canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      draw();
    };

    function draw() {
      if (laying) return; // positions provisoires : on dessine une fois la mise en place finie
      const { transform: tf, hover, matches: found, activeId: active } = view.current;
      const folders = colors;
      const theme = {
        edge: cssVar("--color-border") || "#888", muted: cssVar("--color-muted") || "#888",
        text: cssVar("--color-primary") || "#222", accent: cssVar("--color-accent") || "#d97757", base: cssVar("--color-base") || "#fff",
      };
      ctx.save();
      ctx.clearRect(0, 0, width, height);
      ctx.translate(tf.x, tf.y);
      ctx.scale(tf.k, tf.k);
      const near = hover ? neighbors.get(hover.id) ?? new Set<string>() : null;
      const lit = (id: string) => !hover || id === hover.id || near!.has(id);

      ctx.lineWidth = 1 / tf.k;
      for (const e of edges) {
        const s = e.source as SimNode, d = e.target as SimNode;
        const on = hover && (s.id === hover.id || d.id === hover.id);
        ctx.strokeStyle = on ? theme.accent : theme.edge;
        ctx.globalAlpha = hover && !on ? 0.15 : on ? 0.9 : 0.6;
        ctx.beginPath(); ctx.moveTo(s.x!, s.y!); ctx.lineTo(d.x!, d.y!); ctx.stroke();
      }
      for (const n of nodes) {
        const r = nodeRadius(n.degree);
        ctx.globalAlpha = lit(n.id) ? 1 : 0.2;
        ctx.fillStyle = n.id === active ? theme.accent : folders.get(topFolder(n.folder) ?? "") ?? theme.muted;
        ctx.beginPath(); ctx.arc(n.x!, n.y!, r, 0, Math.PI * 2); ctx.fill();
        if (found.has(n.id) || n.id === active) {
          ctx.strokeStyle = theme.accent; ctx.lineWidth = 2 / tf.k;
          ctx.beginPath(); ctx.arc(n.x!, n.y!, r + 3 / tf.k, 0, Math.PI * 2); ctx.stroke();
        }
      }
      // Titres : en zoomant, autour du survol, pour la note ouverte, les résultats et les notes centrales.
      ctx.font = `${12 / tf.k}px ui-sans-serif, system-ui, "Segoe UI", sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      for (const n of nodes) {
        const show = tf.k > 1.6 || n.id === active || found.has(n.id) || hubs.has(n.id) || (hover && lit(n.id));
        if (!show || (hover && !lit(n.id))) continue;
        const label = n.title.length > 40 ? `${n.title.slice(0, 39)}…` : n.title;
        const y = n.y! + nodeRadius(n.degree) + 3 / tf.k;
        ctx.globalAlpha = 1;
        ctx.lineWidth = 3 / tf.k; ctx.strokeStyle = theme.base; ctx.strokeText(label, n.x!, y);
        ctx.fillStyle = n.id === hover?.id ? theme.accent : theme.text; ctx.fillText(label, n.x!, y);
      }
      ctx.restore();
    }
    redraw.current = draw;

    const sim = d3.forceSimulation<SimNode>(nodes)
      .force("link", d3.forceLink<SimNode, SimEdge>(edges).distance(nodes.length > 200 ? 45 : 80).strength(0.5))
      // Peu de notes : bien écartées, pour lire les titres ; beaucoup : plus serrées.
      .force("charge", d3.forceManyBody<SimNode>().strength(nodes.length > 800 ? -25 : nodes.length > 200 ? -70 : -260).distanceMax(600))
      .force("x", d3.forceX<SimNode>(0).strength(0.04))
      .force("y", d3.forceY<SimNode>(0).strength(0.04))
      .force("collide", d3.forceCollide<SimNode>((n) => nodeRadius(n.degree) + 2))
      .on("tick", draw);
    // Sans animation (mouvement réduit, ou trop de notes pour animer) : la mise en place est
    // calculée par tranches de quelques millisecondes, la fenêtre reste réactive. Au-delà de
    // INSTANT_LAYOUT notes, elle converge plus vite (un peu moins fine, invisible à cette échelle).
    let layoutFrame = 0;
    const quiet = reducedMotion() || nodes.length > INSTANT_LAYOUT;
    if (quiet) {
      sim.stop();
      if (nodes.length > INSTANT_LAYOUT) sim.alphaDecay(0.06);
      const total = Math.min(300, Math.ceil(Math.log(sim.alphaMin()) / Math.log(1 - sim.alphaDecay())));
      let done = 0;
      laying = true;
      setLayout(0);
      const step = () => {
        const start = performance.now();
        while (done < total && performance.now() - start < 12) { sim.tick(); done++; }
        if (done < total) { setLayout(done / total); layoutFrame = requestAnimationFrame(step); return; }
        laying = false;
        setLayout(null);
        fit();
        draw();
      };
      layoutFrame = requestAnimationFrame(step);
    }

    // Vue centrée sur l'ensemble, ou sur la note ouverte dans la vue « autour de la note ».
    const sel = d3.select(canvas);
    const zoom = d3.zoom<HTMLCanvasElement, unknown>()
      .scaleExtent([0.1, 6])
      .on("zoom", (ev) => { view.current.transform = ev.transform; draw(); });
    const find = (ev: { x: number; y: number }) => {
      const [x, y] = view.current.transform.invert([ev.x, ev.y]);
      const n = sim.find(x, y, 14 / view.current.transform.k);
      return n ?? null;
    };
    const drag = d3.drag<HTMLCanvasElement, unknown, SimNode>()
      .subject((ev) => find(ev) ?? (undefined as unknown as SimNode))
      .on("start", (ev) => { if (!ev.active && !reducedMotion()) sim.alphaTarget(0.2).restart(); ev.subject.fx = ev.subject.x; ev.subject.fy = ev.subject.y; })
      .on("drag", (ev) => {
        const [x, y] = view.current.transform.invert([ev.sourceEvent.offsetX, ev.sourceEvent.offsetY]);
        ev.subject.fx = x; ev.subject.fy = y;
        if (reducedMotion()) { ev.subject.x = x; ev.subject.y = y; draw(); }
      })
      .on("end", (ev) => { if (!ev.active) sim.alphaTarget(0); ev.subject.fx = null; ev.subject.fy = null; });
    sel.call(drag).call(zoom).on("dblclick.zoom", null);

    const fit = () => {
      if (!nodes.length) return;
      const xs = nodes.map((n) => n.x!), ys = nodes.map((n) => n.y!);
      const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
      const k = Math.max(0.15, Math.min(2, 0.85 / Math.max((x1 - x0 + 80) / width, (y1 - y0 + 80) / height)));
      sel.call(zoom.transform, d3.zoomIdentity.translate(width / 2, height / 2).scale(k).translate(-(x0 + x1) / 2, -(y0 + y1) / 2));
    };

    const onMove = (ev: PointerEvent) => {
      const n = find({ x: ev.offsetX, y: ev.offsetY });
      if (n !== view.current.hover) { view.current.hover = n; canvas.style.cursor = n ? "pointer" : "grab"; draw(); }
    };
    const onLeave = () => { view.current.hover = null; draw(); };
    const onClick = (ev: MouseEvent) => {
      if (ev.defaultPrevented) return;
      const n = find({ x: ev.offsetX, y: ev.offsetY });
      if (n) open(n.id);
    };
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerleave", onLeave);
    canvas.addEventListener("click", onClick);
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);
    resize();
    // Cadrage une fois la mise en place à peu près stable (sans animation : à la fin du calcul).
    const fitTimer = quiet ? undefined : setTimeout(fit, 700);

    return () => {
      clearTimeout(fitTimer);
      cancelAnimationFrame(layoutFrame);
      sim.stop();
      ro.disconnect();
      sel.on(".zoom", null).on(".drag", null);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerleave", onLeave);
      canvas.removeEventListener("click", onClick);
      redraw.current = () => {};
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [graph, links, colors]);

  const seg = (on: boolean) => `px-2.5 py-1 rounded-md text-xs transition-colors ${on ? "bg-accent/15 text-accent" : "text-muted hover:text-primary hover:bg-hover"}`;

  return (
    <div ref={dialogRef} tabIndex={-1} className="fixed inset-0 z-[300] flex items-center justify-center" role="dialog" aria-modal="true" aria-label={t("Graphe des liens")}>
      <div className="fixed inset-0 bg-black/40" onClick={closeLinkGraph} />
      <div className="relative z-10 w-[1200px] max-w-[96vw] h-[86vh] bg-panel border border-border rounded-xl shadow-2xl flex flex-col overflow-hidden">
        <div className="flex items-center gap-3 px-4 py-3 border-b border-border flex-wrap">
          <Share2 size={15} className="text-accent" aria-hidden />
          <h2 className="text-sm font-semibold text-primary">{t("Graphe des liens")}</h2>
          <span className="text-[11px] text-muted tabular-nums">
            {t("{n} notes · {m} liens", { n: graph.nodes.length, m: graph.edges.length })}
          </span>
          <div className="flex items-center gap-0.5" role="group" aria-label={t("Notes affichées")}>
            <button className={seg(scope === "all")} aria-pressed={scope === "all"} onClick={() => setScope("all")}>{t("Toutes les notes")}</button>
            <button className={seg(scope === "local")} aria-pressed={scope === "local"} onClick={() => setScope("local")} disabled={!activeId} title={activeId ? undefined : t("Ouvrez d'abord une note")}>
              {t("Autour de la note ouverte")}
            </button>
          </div>
          {scope === "local" && (
            <div className="flex items-center gap-0.5" role="group" aria-label={t("Distance en liens")}>
              <span className="text-[11px] text-muted mr-1">{t("Distance")}</span>
              {[1, 2, 3].map((d) => (
                <button key={d} className={seg(depth === d)} aria-pressed={depth === d} onClick={() => setDepth(d)}>{d}</button>
              ))}
            </div>
          )}
          {scope === "all" && (
            <label className="flex items-center gap-1.5 text-xs text-secondary cursor-pointer">
              <input type="checkbox" checked={orphans} onChange={(e) => setOrphans(e.target.checked)} className="accent-[var(--color-accent)]" />
              {t("Notes sans lien")}
            </label>
          )}
          <div className="relative ml-auto">
            <div className="flex items-center gap-2 bg-hover rounded-lg px-2.5 py-1.5 w-56">
              <Search size={13} className="text-muted shrink-0" aria-hidden />
              <input
                ref={searchRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter" && matchList[0]) open(matchList[0].id); }}
                placeholder={t("Trouver une note…")}
                aria-label={t("Trouver une note dans le graphe")}
                className="bg-transparent text-xs text-primary placeholder-muted outline-none w-full"
              />
            </div>
            {query.trim() && (
              <ul className="absolute right-0 top-full mt-1 w-72 max-h-64 overflow-y-auto bg-panel border border-border rounded-lg shadow-xl z-20 py-1" aria-label={t("Résultats")}>
                {matchList.length === 0 && <li className="px-3 py-1.5 text-xs text-muted">{t("Aucune note")}</li>}
                {matchList.map((n) => (
                  <li key={n.id}>
                    <button onClick={() => open(n.id)} className="w-full text-left px-3 py-1.5 text-xs text-primary hover:bg-hover truncate">
                      {n.title} <span className="text-muted">· {n.degree === 1 ? t("1 lien") : t("{n} liens", { n: n.degree })}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <button onClick={closeLinkGraph} aria-label={t("Fermer")} className="p-1 rounded text-muted hover:text-primary hover:bg-hover transition-colors">
            <X size={15} />
          </button>
        </div>

        <div ref={wrapRef} className="relative flex-1 min-h-0 bg-base">
          <canvas
            ref={canvasRef}
            className="absolute inset-0 cursor-grab"
            role="img"
            aria-label={t("Graphe : {n} notes reliées par {m} liens. Utilisez la recherche pour ouvrir une note.", { n: graph.nodes.length, m: graph.edges.length })}
          />
          {layout !== null && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 pointer-events-none" role="status">
              <p className="text-xs text-secondary">{t("Mise en place du graphe… {p} %", { p: Math.round(layout * 100) })}</p>
              <div className="w-40 h-1 rounded-full bg-hover overflow-hidden"><div className="h-full bg-accent" style={{ width: `${layout * 100}%` }} /></div>
            </div>
          )}
          {links !== null && graph.nodes.length === 0 && (
            <div className="absolute inset-0 flex items-center justify-center p-8">
              <p className="max-w-sm text-center text-sm text-muted leading-relaxed">
                {error || t("Aucun lien entre vos notes pour l'instant. Tapez [[ dans une note pour en relier une autre : les liens apparaîtront ici.")}
              </p>
            </div>
          )}
          {legend.length > 0 && (
            <ul className="absolute left-3 bottom-3 flex flex-col gap-1 bg-panel/85 border border-border rounded-lg px-2.5 py-2 text-[11px] text-secondary" aria-label={t("Dossiers")}>
              {legend.map((f) => (
                <li key={f.name} className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full" style={{ background: f.color }} />{f.name}</li>
              ))}
            </ul>
          )}
          <p className="absolute right-3 bottom-3 text-[10px] text-muted/80 pointer-events-none">
            {t("Molette : zoom · Glisser : déplacer · Clic : ouvrir")}
          </p>
        </div>
      </div>
    </div>
  );
}
