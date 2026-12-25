/** The shortest way to a working model: a provider, its key and one model for everything. The rest is in Settings. */
import { useEffect, useMemo, useState } from "react";
import { Check, ShieldCheck } from "lucide-react";
import { PROVIDERS, remoteProvider, type AiStatus, type ApiProvider, type ProviderModel } from "../../shared/ai/config";
import type { ModelInfo } from "../../shared/ai/reasoning";
import { cheap, sortedForStart, TRIED } from "../../shared/ai/cheap";
import { useLanguage, useT } from "../i18n";
import { useApp } from "../state";
import { Button } from "./ui";

const OFFERED: ApiProvider[] = ["openrouter", "gemini", "openai", "anthropic", "deepseek", "groq", "cerebras", "xiaomi", "ollama", "lmstudio"], LOCAL: ApiProvider[] = ["ollama", "lmstudio"];
export function AiQuickSetup() {
  const t = useT(), lang = useLanguage(), { settings, setSettings } = useApp(), ai = settings.ai, chosen = ai.composer;
  const [p, setP] = useState<ApiProvider>(chosen?.provider ?? "openrouter"), [keys, setKeys] = useState<AiStatus | null>(null), [key, setKey] = useState(""), [models, setModels] = useState<ProviderModel[] | null>(null), [text, setText] = useState(""), [busy, setBusy] = useState(false), [error, setError] = useState(""), [info, setInfo] = useState<{ model: string; info: ModelInfo } | null>(null);
  const local = LOCAL.includes(p), has = Boolean(keys?.providers[p]), name = PROVIDERS[p].label;
  useEffect(() => { void window.harmonia.call("aiStatus").then(setKeys).catch((e: Error) => setError(e.message)); }, []);
  const list = useMemo(() => sortedForStart(models ?? [], text), [models, text]);
  const connect = async () => {
    setBusy(true); setError(""); setModels(null);
    try {
      // Pasting a key and pressing the button is what allows the connection; nothing else turns it on here.
      if (!ai.remoteEnabled && remoteProvider(p, ai.profiles)) { await window.harmonia.call("settingsSet", { ai: { ...ai, remoteEnabled: true } }); setSettings({ ai: { ...ai, remoteEnabled: true } }); }
      if (key.trim()) {
        setKeys(await window.harmonia.call("aiKey", { provider: p, key: key.trim() })); setKey("");
        if ((await window.harmonia.call("aiKeyWorks", { provider: p })) === false) { setError(t(`${name} no reconoce esta clave. Comprueba que esté completa y activa en su web, y pégala de nuevo.`, `${name} does not recognise this key. Check on its website that it is complete and active, and paste it again.`)); return; }
      }
      setModels(await window.harmonia.call("aiModels", { provider: p }));
    } catch (e) { setError(t(e instanceof Error ? e.message : String(e))); } finally { setBusy(false); }
  };
  const pick = (model: string) => {
    const old = ai.profiles[p], choice = { provider: p, model };
    setSettings({ ai: { ...ai, profiles: { ...ai.profiles, [p]: { baseUrl: old?.baseUrl ?? PROVIDERS[p].baseUrl, models: [...new Set([...(old?.models ?? []), model])] } }, composer: choice, tutor: choice } });
    void window.harmonia.call("aiModelInfo", choice).then((i) => setInfo({ model, info: i })).catch(() => {});
  };
  const price = info && info.model === chosen?.model ? info.info.price : undefined;
  return (
    <div className="ai-quick">
      <label className="field"><span>{t("Proveedor", "Provider")}</span><select data-testid="quick-provider" value={p} onChange={(e) => { setP(e.target.value as ApiProvider); setModels(null); setError(""); setKey(""); setText(""); }}><optgroup label={t("Con clave de API", "With an API key")}>{OFFERED.filter((x) => !LOCAL.includes(x)).map((x) => <option key={x} value={x}>{PROVIDERS[x].label}</option>)}</optgroup><optgroup label={t("En tu ordenador, gratis", "On your computer, free")}>{LOCAL.map((x) => <option key={x} value={x}>{PROVIDERS[x].label}</option>)}</optgroup></select></label>
      <form className="row" onSubmit={(e) => { e.preventDefault(); if (!busy && (local || has || key.trim())) void connect(); }}>
        {local ? <p className="muted grow">{t(`${name} tiene que estar abierto y con un modelo descargado.`, `${name} has to be open, with a model downloaded.`)}</p> : <label className="field grow"><span>{t("Clave de API", "API key")}</span><input type="password" autoComplete="off" data-testid="quick-key" value={key} disabled={busy || keys?.encryptionAvailable === false} placeholder={has ? t("Guardada", "Saved") : t("Pégala aquí", "Paste it here")} onChange={(e) => setKey(e.target.value)} /></label>}
        <Button type="submit" primary={!chosen} data-testid="quick-connect" disabled={busy || !(local || has || key.trim())}>{busy ? t("Conectando…", "Connecting…") : t("Conectar", "Connect")}</Button></form>
      {!local && <p className="ai-safe"><ShieldCheck size={18} />{keys?.encryptionAvailable === false ? t("El almacén seguro del sistema no está disponible: no se pueden guardar claves.", "The system’s secure storage is not available: keys cannot be saved.") : t("La clave se guarda cifrada en este ordenador. Solo se envía algo cuando compones o pides ejercicios.", "The key is saved encrypted on this computer. Something is sent only when you compose or ask for exercises.")}</p>}
      {error && <p role="alert" className="bad">{error}</p>}
      {models && <><div className="ai-advice"><b>{t("Elige un modelo barato", "Choose a cheap model")}</b><p className="muted">{t("Para piezas y ejercicios basta y sobra. Los más económicos salen primero; puedes cambiarlo cuando quieras.", "It is more than enough for pieces and exercises. The cheapest families come first; you can change it whenever you like.")}</p></div>
        {models.length > 8 && <input type="search" aria-label={t("Buscar modelo", "Search models")} placeholder={t("Buscar modelo", "Search models")} value={text} onChange={(e) => setText(e.target.value)} />}
        <div className="quick-models" role="radiogroup" aria-label={t("Modelo", "Model")}>{list.slice(0, 60).map((m) => { const on = chosen?.provider === p && chosen.model === m.id; return <button type="button" role="radio" aria-checked={on} key={m.id} data-quick-model={m.id} onClick={() => pick(m.id)}><i className="tick">{on && <Check size={13} strokeWidth={3} />}</i><span>{m.id}</span>{TRIED.test(m.id) ? <small className="good">{t("Probado con la app", "Tried with the app")}</small> : cheap(m.id) ? <small>{t("Económico", "Low cost")}</small> : null}</button>; })}{!list.length && <p className="muted">{t("Ningún modelo coincide.", "No model matches.")}</p>}</div></>}
      {chosen && <p role="status" className="good">{t("Modelo elegido", "Chosen model")}: {PROVIDERS[chosen.provider].label} · {chosen.model}{price ? `. ${t(`${price.input.toLocaleString("es")} $ por millón de tokens de entrada y ${price.output.toLocaleString("es")} $ de salida`, `$${price.input.toLocaleString(lang)} per million tokens in and $${price.output.toLocaleString(lang)} out`)}` : ""}</p>}
    </div>
  );
}
