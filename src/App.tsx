import { useCallback, useEffect, useRef, useState } from "react";
import { createEngine, type Engine, type TimeOfDay } from "./three/engine";
import { Animations, Exhibitors, Hero, Practical, Sources } from "./components/Chapters";
import { POIS, type Poi } from "./data/event";

const CHAPTERS = ["Ouverture", "Les étals", "Animations", "Infos pratiques", "Sources"];
const TIMES: { id: TimeOfDay; icon: string; label: string }[] = [
  { id: "dusk", icon: "🌇", label: "Crépuscule" },
  { id: "night", icon: "🌙", label: "Nuit féérique" },
  { id: "day", icon: "☀️", label: "Jour d'hiver" },
];

export default function App() {
  const stage = useRef<HTMLDivElement>(null);
  const engine = useRef<Engine | null>(null);
  const markers = useRef(new Map<string, HTMLElement>());
  const sections = useRef<(HTMLElement | null)[]>([]);
  const bar = useRef<HTMLDivElement>(null);
  const percent = useRef<HTMLSpanElement>(null);

  const [chapter, setChapter] = useState(0);
  const [free, setFree] = useState(false);
  const [time, setTime] = useState<TimeOfDay>("dusk");
  const [snow, setSnow] = useState(60);
  const [panelOpen, setPanelOpen] = useState(false);
  const [poi, setPoi] = useState<Poi | null>(null);
  const [poiList, setPoiList] = useState(false);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  const openPoi = useCallback((id: string) => {
    setPoi(POIS.find((p) => p.id === id) ?? null);
    setPoiList(false);
    setPanelOpen(false);
  }, []);

  useEffect(() => {
    try {
      engine.current = createEngine(stage.current!, { onPoi: openPoi, markers: markers.current });
      setReady(true);
    } catch (error) {
      console.error(error);
      setFailed(true);
    }
    return () => {
      engine.current?.dispose();
      engine.current = null;
    };
  }, [openPoi]);

  // Défilement → progression de la caméra (palier sur chaque chapitre).
  useEffect(() => {
    const update = () => {
      const vh = window.innerHeight;
      const center = window.scrollY + vh / 2;
      const zones = sections.current.map((el) => {
        const top = el!.offsetTop;
        const h = el!.offsetHeight;
        const half = Math.min(vh, h) / 2;
        return [top + half, top + h - half];
      });
      let t = 0;
      for (let i = 0; i < zones.length; i++) {
        if (center >= zones[i][0]) t = i;
        const next = zones[i + 1];
        if (next && center > zones[i][1] && center < next[0]) t = i + (center - zones[i][1]) / (next[0] - zones[i][1]);
      }
      engine.current?.setProgress(t);
      const max = document.documentElement.scrollHeight - vh;
      const ratio = max > 0 ? Math.min(1, window.scrollY / max) : 0;
      if (bar.current) bar.current.style.transform = `scaleX(${ratio})`;
      if (percent.current) percent.current.textContent = `${Math.round(ratio * 100)} %`;
      setChapter(Math.round(t));
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  useEffect(() => {
    engine.current?.setFree(free);
    document.documentElement.style.overflow = free ? "hidden" : "";
  }, [free]);
  useEffect(() => engine.current?.setTime(time), [time]);
  useEffect(() => engine.current?.setSnow(snow / 100), [snow]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (poi || poiList || panelOpen) {
        setPoi(null);
        setPoiList(false);
        setPanelOpen(false);
      } else setFree(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [poi, poiList, panelOpen]);

  const goTo = (i: number) => {
    setFree(false);
    document.documentElement.style.overflow = "";
    const el = sections.current[i];
    if (!el) return;
    // Sur mobile, on s'arrête au début du palier : la scène reste visible au-dessus du panneau.
    const narrow = window.innerWidth < 900;
    const offset = narrow || i === CHAPTERS.length - 1 ? 0 : Math.max(0, (el.offsetHeight - window.innerHeight) / 2);
    window.scrollTo({ top: el.offsetTop + offset, behavior: "smooth" });
  };

  const section = (i: number) => (el: HTMLElement | null) => {
    sections.current[i] = el;
  };

  return (
    <div className="relative text-slate-50">
      <div ref={stage} className="fixed inset-x-0 top-0 h-lvh bg-[#1b2150]" aria-label="Diorama voxel 3D du Marché du Canigou" />
      <div className="vignette pointer-events-none fixed inset-0" />

      {/* Marqueurs des points d'intérêt */}
      <div className="pointer-events-none fixed inset-x-0 top-0 h-lvh overflow-hidden">
        {POIS.map((p) => (
          <button
            key={p.id}
            ref={(el) => {
              if (el) markers.current.set(p.id, el);
              else markers.current.delete(p.id);
            }}
            className={`marker ${free || chapter === 0 ? "" : "marker-dim"}`}
            style={{ visibility: "hidden" }}
            onClick={() => openPoi(p.id)}
            aria-label={`Informations : ${p.title}`}
            title={p.title}
          >
            <span aria-hidden>{p.icon}</span>
          </button>
        ))}
      </div>

      {/* Barre supérieure */}
      <header className="pointer-events-none fixed inset-x-0 top-0 z-30 flex items-start justify-between gap-2 p-3 sm:p-4">
        <button className="glass pointer-events-auto flex items-center gap-2 px-3 py-2 text-left" onClick={() => goTo(0)}>
          <span className="display text-lg leading-none text-teal-300">▲</span>
          <span className="display hidden text-xs leading-tight font-black uppercase min-[520px]:block">
            Marché du Canigou
            <span className="block font-semibold text-slate-300">Saint-Estève</span>
          </span>
        </button>
        <div className="pointer-events-auto flex gap-2">
          <button className="glass chip" onClick={() => { setPoiList(!poiList); setPanelOpen(false); setPoi(null); }} aria-expanded={poiList}>
            📍 <span className="hidden sm:inline">Points d'intérêt</span>
          </button>
          <button className="glass chip" onClick={() => { setPanelOpen(!panelOpen); setPoiList(false); setPoi(null); }} aria-expanded={panelOpen}>
            ❄ <span className="hidden sm:inline">Ambiance</span>
          </button>
          <button className={`chip ${free ? "rounded-2xl bg-amber-300 text-slate-950" : "glass"}`} onClick={() => setFree(!free)} aria-pressed={free}>
            {free ? "✕ Visite guidée" : "⟳ Mode libre"}
          </button>
        </div>
        <div className="absolute inset-x-0 top-0 h-0.5 bg-white/10">
          <div ref={bar} className="h-full origin-left scale-x-0 bg-gradient-to-r from-teal-300 to-amber-300" />
        </div>
      </header>

      {/* Panneau d'ambiance */}
      {panelOpen && (
        <aside className="glass fixed top-18 right-3 z-40 w-64 p-4 sm:right-4">
          <p className="label mb-2">Moment de la journée</p>
          <div className="space-y-1">
            {TIMES.map((t) => (
              <button
                key={t.id}
                onClick={() => setTime(t.id)}
                aria-pressed={time === t.id}
                className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-bold transition ${time === t.id ? "bg-teal-400 text-slate-950" : "bg-white/8 hover:bg-white/15"}`}
              >
                <span aria-hidden>{t.icon}</span> {t.label}
              </button>
            ))}
          </div>
          <label className="mt-4 block">
            <span className="label flex justify-between">
              Neige <span>{snow === 0 ? "coupée" : `${snow} %`}</span>
            </span>
            <input type="range" min={0} max={100} step={5} value={snow} onChange={(e) => setSnow(+e.target.value)} className="mt-2 w-full accent-teal-300" />
          </label>
          <p className="label mt-3 flex justify-between border-t border-white/10 pt-3">
            Progression de la visite <span ref={percent}>{`${Math.round((chapter / (CHAPTERS.length - 1)) * 100)} %`}</span>
          </p>
        </aside>
      )}

      {poiList && (
        <aside className="glass fixed top-18 right-3 z-40 max-h-[70svh] w-72 overflow-y-auto p-2 sm:right-4">
          {POIS.map((p) => (
            <button key={p.id} onClick={() => openPoi(p.id)} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-semibold hover:bg-white/10">
              <span aria-hidden>{p.icon}</span> {p.title}
            </button>
          ))}
        </aside>
      )}

      {/* Navigation par chapitres */}
      {!free && (
        <nav className="fixed top-1/2 right-2 z-20 flex -translate-y-1/2 flex-col gap-1 sm:right-4" aria-label="Chapitres">
          {CHAPTERS.map((c, i) => (
            <button key={c} onClick={() => goTo(i)} className="group flex items-center justify-end gap-2 p-1.5" aria-label={c} aria-current={chapter === i}>
              <span className="glass hidden px-2 py-1 text-xs font-bold opacity-0 transition group-hover:opacity-100 md:block">{c}</span>
              <span className={`block w-2 rounded-full shadow transition-all ${chapter === i ? "h-6 bg-amber-300" : "h-2 bg-white/60"}`} />
            </button>
          ))}
        </nav>
      )}

      {/* Chapitres du scrollytelling */}
      <main className={`pointer-events-none relative z-10 transition-opacity duration-500 ${free ? "invisible opacity-0" : ""}`}>
        <section ref={section(0)} className="chapter chapter-hero">
          <Hero onStart={() => goTo(1)} onExplore={() => setFree(true)} />
        </section>
        <section ref={section(1)} className="chapter"><Exhibitors /></section>
        <section ref={section(2)} className="chapter"><Animations /></section>
        <section ref={section(3)} className="chapter"><Practical /></section>
        <section ref={section(4)} className="chapter chapter-last"><Sources onTop={() => goTo(0)} /></section>
      </main>

      {free && (
        <div className="pointer-events-none fixed inset-x-0 bottom-4 z-20 flex flex-col items-center gap-2 px-3">
          <div className="pointer-events-auto flex gap-2">
            <button className="glass chip text-lg" onClick={() => engine.current?.zoom(0.82)} aria-label="Zoomer">＋</button>
            <button className="glass chip text-lg" onClick={() => engine.current?.zoom(1.22)} aria-label="Dézoomer">－</button>
          </div>
          <p className="glass px-4 py-2 text-center text-xs font-semibold">
            Glissez pour tourner · molette ou pincement pour zoomer · touchez une pastille · Échap pour quitter
          </p>
        </div>
      )}

      {/* Fiche contextuelle */}
      {poi && (
        <div role="dialog" aria-label={poi.title} className="glass poi-card fixed right-3 bottom-3 left-3 z-50 p-5 sm:right-8 sm:bottom-6 sm:left-auto sm:w-96">
          <button className="absolute top-2 right-3 p-2 text-lg" onClick={() => setPoi(null)} aria-label="Fermer">✕</button>
          <span className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold tracking-widest uppercase ${poi.status === "confirmé" ? "bg-teal-300 text-slate-950" : "bg-amber-200 text-slate-950"}`}>
            {poi.status === "confirmé" ? "✓ Info sourcée" : "Évocation artistique"}
          </span>
          <h2 className="display mt-3 pr-6 text-xl font-black">{poi.icon} {poi.title}</h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-100">{poi.text}</p>
          {poi.facts && (
            <ul className="mt-3 space-y-1 border-t border-white/10 pt-3 text-xs text-amber-100">
              {poi.facts.map((f) => <li key={f}>• {f}</li>)}
            </ul>
          )}
        </div>
      )}

      {!ready && !failed && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-[#10163a] text-sm font-bold">Installation des étals…</div>
      )}
      {failed && (
        <p className="glass fixed top-20 left-1/2 z-50 -translate-x-1/2 px-4 py-3 text-center text-sm">
          La 3D (WebGL) n'est pas disponible sur cet appareil. Les informations restent consultables.
        </p>
      )}
    </div>
  );
}
