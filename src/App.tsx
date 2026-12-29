import { OCTAVES_OFF } from "./octaves";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Award, CircleAlert, Info } from "lucide-react";
import { releaseNotesUpTo } from "../shared/releaseNotes";
import { listen } from "./listen";
import { ErrorBoundary } from "./components/ui";
import { dropped, ImportDialog } from "./components/ImportDialog";
import { MiniPlayer } from "./components/MiniPlayer";
import { NotificationsPanel, useAnnouncements } from "./components/NotificationsPanel";
import { Header, Sidebar } from "./components/Shell";
import { TabBar } from "./components/TabBar";
import { PHONE, useMedia } from "./media";
import { UpdateBanner, type UpdateInstallation } from "./components/UpdateBanner";
import { WhatsNewModal } from "./components/WhatsNewModal";
import { keepAwake } from "./web/midi";
import { useLanguage, useT } from "./i18n";
import type { FileIn } from "./music/importer";
import { composing, tutoring, useJob } from "./ai";
import { Composer } from "./screens/Composer";
import { Course } from "./screens/Course";
import { Exercises } from "./screens/Exercises";
import { Home } from "./screens/Home";
import { Improvise } from "./screens/Improvise";
import { Lesson } from "./screens/Lesson";
import { Library } from "./screens/Library";
import { Placement } from "./screens/Placement";
import { Onboarding } from "./screens/Onboarding";
import { Piece } from "./screens/Piece";
import { Practice } from "./screens/Practice";
import { Sight } from "./screens/Sight";
import { Stage } from "./screens/Stage";
import { Starter } from "./screens/Starter";
import { Technique } from "./screens/Technique";
import { Theory } from "./screens/Theory";
import { Tutor } from "./screens/Tutor";
import { achievementName, Progress } from "./screens/Progress";
import { Settings } from "./screens/Settings";
import { useApp } from "./state";

export function App() {
  const { route, go, back, info, settings, setSettings, toast, progress, notify } = useApp(), t = useT(), lang = useLanguage(), notices = useAnnouncements(), [bell, setBell] = useState<HTMLElement | null>(null), [news, setNews] = useState<"startup" | "all" | null>(null), [files, setFiles] = useState<FileIn[] | null>(null), [over, setOver] = useState(false);
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem("harmonia.sidebar") === "0"), fold = () => { setCollapsed(!collapsed); localStorage.setItem("harmonia.sidebar", collapsed ? "1" : "0"); };
  const phone = useMedia(PHONE), immersive = route.at === "practice" || route.at === "stage" || route.at === "lesson" || route.at === "placement", content = useRef<HTMLDivElement>(null), at = JSON.stringify(route), place = route.at === "technique" && route.study ? "study" : at;
  // The first run has its own welcome; from then on, each new version tells what it brings, once.
  useEffect(() => { if (!settings.onboarded) return; if (!settings.seenVersion) setSettings({ seenVersion: info.version }); else if (settings.seenVersion !== info.version) setNews("startup"); }, [settings.onboarded]); // eslint-disable-line react-hooks/exhaustive-deps
  const closeNews = useCallback(() => { setNews(null); setSettings({ seenVersion: info.version }); }, [info.version, setSettings]);
  useEffect(() => { if (route.at !== "library") content.current?.scrollTo({ top: 0 }); }, [place]); // eslint-disable-line react-hooks/exhaustive-deps -- choosing in a study does not move the page
  useEffect(() => { if (route.at === "practice" || route.at === "placement" || route.at === "exercises") listen.close(); }, [at]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { keepAwake(immersive || route.at === "exercises" || route.at === "technique" || route.at === "improvise"); }, [at, immersive]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const tell = () => notify(t("Tu piano manda esas notas en otra octava. Ve a Ajustes > Piano y pulsa «Comprobar las teclas».", "Your piano is sending those notes in another octave. Go to Settings > Piano and press “Check the keys”."), true); window.addEventListener(OCTAVES_OFF, tell); return () => window.removeEventListener(OCTAVES_OFF, tell); }, [notify, t]);
  const lock = useRef(false), [asked, setAsked] = useState(false), installation = useMemo<UpdateInstallation>(() => ({ requested: asked, request: async () => {
    if (lock.current) return; lock.current = true; setAsked(true);
    // The installer can accept the request before the window has closed: only a failure opens it again.
    try { await window.harmonia.call("updateInstall"); } catch (e) { lock.current = false; setAsked(false); notify(e instanceof Error ? e.message : String(e), true); }
  } }), [asked, notify]);
  useEffect(() => { const k = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key === "f" && route.at !== "library" && !immersive) { e.preventDefault(); go({ at: "library" }); setTimeout(() => document.querySelector<HTMLInputElement>(".search input")?.focus(), 80); } if (e.altKey && e.key === "ArrowLeft" && !immersive) back(); }; window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [route.at, immersive, go, back]);
  const known = useRef(new Set(progress.achievements.map((a) => a.id))), [won, setWon] = useState<string | null>(null);
  useEffect(() => { const fresh = progress.achievements.filter((a) => !known.current.has(a.id)); known.current = new Set(progress.achievements.map((a) => a.id)); if (fresh.length && fresh.length < 4) setWon(fresh[fresh.length - 1].id); }, [progress.achievements]);
  useEffect(() => { if (!won) return; const id = setTimeout(() => setWon(null), 5200); return () => clearTimeout(id); }, [won]);
  // A piece or a session that arrives while the player is elsewhere says so.
  const piece = useJob(composing), session = useJob(tutoring), told = useRef("");
  useEffect(() => { const k = piece.result || (session.result === "round" ? "" : session.result && `s${session.result}`); if (!k || told.current === k) return; told.current = k; if (route.at === "composer" || route.at === "tutor") return; notify(piece.result ? t("Tu pieza ya está en Compositor IA", "Your piece is ready in AI Composer") : t("Tu sesión ya está en Tutor IA", "Your session is ready in AI Tutor")); }, [piece.result, session.result]); // eslint-disable-line react-hooks/exhaustive-deps
  const [shown, setShown] = useState<typeof toast>(null);
  useEffect(() => { if (!toast) return; setShown(toast); const id = setTimeout(() => setShown(null), toast.bad ? 8000 : 3500); return () => clearTimeout(id); }, [toast]);
  if (!settings.onboarded) return <ErrorBoundary message={t("Algo ha fallado", "Something went wrong")} action={t("Reintentar", "Try again")}><Onboarding /></ErrorBoundary>;
  const screen = () => {
    switch (route.at) {
      case "home": return <Home />; case "course": return <Course stage={route.stage} module={route.module} key={route.module} />; case "theory": return <Theory topic={route.topic} />; case "exercises": return <Exercises type={route.type} level={route.level} />; case "progress": return <Progress />; case "technique": return <Technique study={route.study} family={route.family} key={at} />;
      case "library": return <Library genre={route.genre} text={route.text} only={route.only} collection={route.collection} key={at} />; case "piece": return <Piece work={route.work} version={route.version} key={at} />;
      case "improvise": return <Improvise id={route.id} key={at} />; case "sight": return <Sight />; case "starter": return <Starter id={route.id} key={route.id} />;
      case "composer": return <Composer preset={route.preset} collection={route.collection} key={at} />; case "tutor": return <Tutor session={route.session} />;
      case "settings": return <Settings tab={route.tab} onWhatsNew={() => setNews("all")} installation={installation} />; case "lesson": return <Lesson id={route.id} step={route.step} done={route.done} key={route.id} />; case "placement": return <Placement />; case "practice": return <Practice route={route} key={at} />; case "stage": return <Stage route={route} key={route.version} />;
    }
  };
  return (
    <div className={`app ${immersive ? "immersive" : ""} ${collapsed ? "collapsed" : ""} ${info.platform === "darwin" ? "darwin" : ""}`} data-route={route.at} onDragOver={(e) => { if (!immersive && e.dataTransfer.types.includes("Files")) setOver(true); }} onDragLeave={(e) => { if (!e.relatedTarget) setOver(false); }} onDrop={(e) => { setOver(false); if (immersive || !e.dataTransfer.files.length) return; e.preventDefault(); void dropped(e.dataTransfer).then(setFiles); }}>
      {!immersive && <><div className="app-top"><Header unread={notices.unread} collapsed={collapsed} onCollapse={fold} onBell={(e) => { const el = e.currentTarget; setBell((b) => (b ? null : el)); }} /><UpdateBanner installation={installation} /></div>{!phone && <Sidebar onImport={() => setFiles([])} />}</>}
      <div className="content" ref={content}>
        <ErrorBoundary key={route.at === "stage" ? `stage ${route.version}` : at} message={t("Algo ha fallado en esta pantalla", "Something went wrong on this screen")} action={t("Volver a empezar", "Start again")}>{screen()}</ErrorBoundary>
        {!immersive && <MiniPlayer />}
      </div>
      {!immersive && phone && <TabBar />}
      {bell && !immersive && <NotificationsPanel anchor={bell} onClose={() => setBell(null)} announcements={notices.announcements} enabled={notices.enabled} onMarkRead={notices.markRead} onRefresh={notices.refresh} onClear={notices.clear} onOpenSettings={() => { setBell(null); go({ at: "settings", tab: "updates" }); }} />}
      {news && !immersive && <WhatsNewModal current={info.version} notes={releaseNotesUpTo(info.version)} startup={news === "startup"} onClose={closeNews} />}
      {files && <ImportDialog files={files} onClose={() => setFiles(null)} />}
      {over && <div className="drop-veil">{t("Suelta para importar", "Drop to import")}</div>}
      <div className="toasts" aria-live="polite">{shown && <p className={shown.bad ? "bad" : ""} role={shown.bad ? "alert" : undefined}>{shown.bad ? <CircleAlert size={18} /> : <Info size={18} />}{shown.text}</p>}{won && <p className="won"><Award size={22} /><span><small>{t("Nuevo logro", "New achievement")}</small>{achievementName(won, lang)}</span></p>}</div>
    </div>
  );
}
