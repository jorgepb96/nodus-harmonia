/**
 * Providers and models, set up as in Nodus Research, Imago and TESTify: a row per
 * provider with its key (saved encrypted, never shown again), its catalogue on demand,
 * and a star on each model. Starred models are what every selector offers.
 */
import { useCallback, useEffect, useState } from "react";
import { ChevronRight, ShieldCheck, Star, X } from "lucide-react";
import { PROVIDERS, remoteProvider, type AiStatus, type ApiProvider, type ModelChoice, type ProviderModel } from "../../shared/ai/config";
import { favourites } from "../ai";
import { useT } from "../i18n";
import { useApp } from "../state";
import { ModelPicker } from "./ModelPicker";
import { Button, Switch } from "./ui";

const OWN: ApiProvider[] = ["ollama", "lmstudio", "custom"], ORDER = [...(Object.keys(PROVIDERS) as ApiProvider[]).filter((p) => !OWN.includes(p)), ...OWN], LOCAL: ApiProvider[] = ["ollama", "lmstudio"];
const same = (a: ModelChoice, b: ModelChoice) => a.provider === b.provider && a.model === b.model;
const nameOf = (p: ApiProvider, t: ReturnType<typeof useT>) => (p === "custom" ? t("Otro compatible con OpenAI", "Another OpenAI-compatible one") : PROVIDERS[p].label);
export function AiSettings() {
  const t = useT(), { settings, setSettings, notify } = useApp(), ai = settings.ai, [keys, setKeys] = useState<AiStatus | null>(null), [open, setOpen] = useState<ApiProvider | null>(null), list = favourites(ai);
  useEffect(() => { void window.harmonia.call("aiStatus").then(setKeys).catch((e: Error) => notify(e.message, true)); }, [notify]);
  const profile = useCallback((p: ApiProvider, patch: { baseUrl?: string; models?: string[] }) => {
    const old = ai.profiles[p], next = { ...ai, profiles: { ...ai.profiles, [p]: { baseUrl: patch.baseUrl ?? old?.baseUrl ?? PROVIDERS[p].baseUrl, models: patch.models ?? old?.models ?? [] } } }, kept = favourites(next);
    // A feature never points at a model that has stopped being a favourite.
    for (const f of ["composer", "tutor"] as const) if (next[f] && !kept.some((x) => same(x, next[f]!))) next[f] = null;
    setSettings({ ai: next });
  }, [ai, setSettings]);
  const star = (m: ModelChoice) => { const old = ai.profiles[m.provider]?.models ?? []; profile(m.provider, { models: old.includes(m.model) ? old.filter((x) => x !== m.model) : [...old, m.model] }); };
  return (
    <section className="settings-section stack ai-settings"><h2>{t("Inteligencia artificial", "Artificial intelligence")}</h2>
      <p className="muted">{t("Es opcional. Sirve para el Compositor y el Tutor; el resto de la app funciona igual sin ella.", "It is optional. It powers the Composer and the Tutor; the rest of the app works the same without it.")}</p>
      <Switch label={t("Usar las funciones de IA", "Use the AI features")} hint={t("Muestra el Compositor y el Tutor en el menú.", "Shows the Composer and the Tutor in the menu.")} checked={ai.wanted} onChange={(wanted) => setSettings({ ai: { ...ai, wanted } })} />
      {ai.wanted && <><Switch label={t("Permitir conexiones con proveedores de IA", "Allow connections to AI providers")} hint={t("Solo se envía algo cuando compones o pides ejercicios: tu petición y, en el Tutor, tus niveles y resultados. Los modelos de tu propio ordenador no lo necesitan.", "Something is sent only when you compose or ask for exercises: your request and, in the Tutor, your levels and results. Models on your own computer do not need it.")} checked={ai.remoteEnabled} onChange={(remoteEnabled) => setSettings({ ai: { ...ai, remoteEnabled } })} />
      <p className="ai-safe"><ShieldCheck size={18} />{keys && !keys.encryptionAvailable ? t("El almacén seguro del sistema no está disponible: no se pueden guardar claves.", "The system’s secure storage is not available: keys cannot be saved.") : t("Las claves se guardan cifradas en este ordenador, no se vuelven a mostrar y no van en las copias de seguridad.", "Keys are saved encrypted on this computer, are never shown again and are left out of backups.")}</p>
      <h2>{t("Modelos favoritos", "Favourite models")}</h2>
      {list.length ? <><div className="ai-chips">{list.map((m) => <span key={`${m.provider}|${m.model}`}><Star size={12} fill="currentColor" />{PROVIDERS[m.provider].label} · {m.model}<button type="button" aria-label={`${t("Quitar de favoritos", "Remove from favourites")}: ${m.model}`} onClick={() => star(m)}><X size={12} /></button></span>)}</div>
        <div className="ai-features"><div><b>{t("Compositor", "Composer")}</b><ModelPicker feature="composer" /></div><div><b>{t("Tutor", "Tutor")}</b><ModelPicker feature="tutor" /></div></div></> : <p className="muted">{t("Abre un proveedor, carga sus modelos y marca con la estrella los que quieras usar.", "Open a provider, load its models and star the ones you want to use.")}</p>}
      <h2>{t("Proveedores", "Providers")}</h2>
      <div className="provider-list">{ORDER.map((p) => <Provider key={p} p={p} keys={keys} onKeys={setKeys} open={open === p} onOpen={() => setOpen(open === p ? null : p)} profile={profile} star={star} isStar={(m) => list.some((x) => same(x, m))} />)}</div></>}
    </section>
  );
}
function Provider({ p, keys, onKeys, open, onOpen, profile, star, isStar }: { p: ApiProvider; keys: AiStatus | null; onKeys: (k: AiStatus) => void; open: boolean; onOpen: () => void; profile: (p: ApiProvider, patch: { baseUrl?: string; models?: string[] }) => void; star: (m: ModelChoice) => void; isStar: (m: ModelChoice) => boolean }) {
  const t = useT(), { settings } = useApp(), ai = settings.ai, has = Boolean(keys?.providers[p]), saved = ai.profiles[p]?.baseUrl ?? PROVIDERS[p].baseUrl, own = OWN.includes(p), blocked = !ai.remoteEnabled && remoteProvider(p, ai.profiles), name = nameOf(p, t);
  const [key, setKey] = useState(""), [base, setBase] = useState(saved), [manual, setManual] = useState(""), [models, setModels] = useState<ProviderModel[] | null>(null), [text, setText] = useState(""), [busy, setBusy] = useState(false), [error, setError] = useState(""), [works, setWorks] = useState<boolean | null>();
  useEffect(() => setBase(saved), [saved]);
  const run = async (f: () => Promise<void>) => { setBusy(true); setError(""); try { await f(); } catch (e) { setError(t(e instanceof Error ? e.message : String(e))); } finally { setBusy(false); } };
  const saveKey = (k: string) => run(async () => { onKeys(await window.harmonia.call("aiKey", { provider: p, key: k })); setKey(""); setWorks(undefined); if (!k) return; const ok = await window.harmonia.call("aiKeyWorks", { provider: p }); setWorks(ok);
    if (ok === false) setError(t(`${name} no reconoce esta clave. Comprueba que esté completa y activa en su web, y pégala de nuevo.`, `${name} does not recognise this key. Check on its website that it is complete and active, and paste it again.`)); });
  const q = text.trim().toLowerCase(), found = (models ?? []).filter((m) => !q || m.id.toLowerCase().includes(q) || (m.name ?? "").toLowerCase().includes(q)), shown = found.slice(0, 200);
  return (
    <div className={`provider ${open ? "open" : ""}`} data-provider={p}><button type="button" aria-expanded={open} onClick={onOpen}><ChevronRight size={15} /><b>{name}</b><small className={has ? "good" : ""}>{has ? t("Clave guardada", "Key saved") : LOCAL.includes(p) ? t("En tu ordenador", "On your computer") : t("Sin clave", "No key")}</small></button>
      {open && <div className="provider-body">
        {own && <form className="row" onSubmit={(e) => { e.preventDefault(); profile(p, { baseUrl: base.trim() }); }}><label className="field"><span>{t("Dirección", "Address")}</span><input value={base} placeholder="https://…/v1" onChange={(e) => setBase(e.target.value)} /></label><Button type="submit" disabled={base.trim() === saved}>{t("Guardar", "Save")}</Button></form>}
        {blocked && <p className="muted">{t("Activa arriba las conexiones con proveedores para guardar la clave y ver sus modelos.", "Turn on connections to providers above to save the key and see its models.")}</p>}
        <form className="row" onSubmit={(e) => { e.preventDefault(); if (key.trim()) void saveKey(key); }}><label className="field"><span>{own ? t("Clave (si la pide)", "Key (if it needs one)") : t("Clave de API", "API key")}</span><input type="password" autoComplete="off" value={key} disabled={blocked || busy || !keys?.encryptionAvailable} placeholder={has ? "••••••••" : ""} onChange={(e) => setKey(e.target.value)} /></label><Button type="submit" primary={!has} disabled={blocked || busy || !key.trim()}>{t("Guardar", "Save")}</Button>{has && <Button disabled={busy} onClick={() => void saveKey("")}>{t("Borrar clave", "Delete key")}</Button>}</form>
        <div className="row"><Button disabled={blocked || busy} onClick={() => void run(async () => setModels(await window.harmonia.call("aiModels", { provider: p })))}>{busy ? t("Cargando…", "Loading…") : t("Cargar modelos", "Load models")}</Button>{models && <input type="search" className="grow" aria-label={t("Buscar modelo", "Search models")} placeholder={t("Buscar modelo", "Search models")} value={text} onChange={(e) => setText(e.target.value)} />}</div>
        {own && <form className="row" onSubmit={(e) => { e.preventDefault(); const m = { provider: p, model: manual.trim() }; if (m.model && !isStar(m)) star(m); setManual(""); }}><label className="field"><span>{t("O escribe el nombre exacto del modelo", "Or type the exact model name")}</span><input value={manual} onChange={(e) => setManual(e.target.value)} /></label><Button type="submit" disabled={!manual.trim()}>{t("Añadir", "Add")}</Button></form>}
        {works && !error && <p role="status" className="good">{t("La clave funciona.", "The key works.")}</p>}
        {error && <p role="alert" className="bad">{error}</p>}
        {models && <div className="provider-models">{shown.map((m, i) => { const c = { provider: p, model: m.id }, on = isStar(c); return <div key={m.id}>{m.group && m.group !== shown[i - 1]?.group && <h3>{m.group}</h3>}<button type="button" aria-pressed={on} data-star={m.id} onClick={() => star(c)}><Star size={15} fill={on ? "currentColor" : "none"} /><span>{m.id}{m.name && m.name !== m.id && <small>{m.name}</small>}</span>{m.contextLength && <small>{Math.round(m.contextLength / 1000)}K</small>}</button></div>; })}{!found.length && <p className="muted">{t("Ningún modelo coincide.", "No model matches.")}</p>}{found.length > shown.length && <p className="muted">{t(`Se muestran ${shown.length} de ${found.length}. Busca para ver los demás.`, `Showing ${shown.length} of ${found.length}. Search to see the rest.`)}</p>}</div>}
      </div>}</div>
  );
}
