/** Chooses a favourite model and, if it reasons, how much. The levels are the ones its provider publishes. From TESTify. */
import { useEffect, useState } from "react";
import { KeyRound } from "lucide-react";
import { PROVIDERS, type ModelChoice } from "../../shared/ai/config";
import { levelName, type ModelInfo } from "../../shared/ai/reasoning";
import { favourites } from "../ai";
import { useLanguage, useT } from "../i18n";
import { useApp } from "../state";
import { Button } from "./ui";

function useModelInfo(value: ModelChoice | null): ModelInfo | null {
  const { settings } = useApp(), [info, setInfo] = useState<{ key: string; info: ModelInfo } | null>(null);
  const key = value ? `${value.provider}|${value.model}|${settings.ai.remoteEnabled}|${settings.ai.profiles[value.provider]?.baseUrl ?? ""}` : "";
  useEffect(() => {
    if (!value) return; let live = true;
    window.harmonia.call("aiModelInfo", { provider: value.provider, model: value.model }).then((i) => live && setInfo({ key, info: i }), () => live && setInfo({ key, info: { reasoning: null } }));
    return () => { live = false; };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return info?.key === key ? info.info : null;
}
export function ModelPicker({ feature }: { feature: "composer" | "tutor" }) {
  const { settings, setSettings, go } = useApp(), t = useT(), lang = useLanguage(), ai = settings.ai, list = favourites(ai), value = ai[feature], info = useModelInfo(value), r = info?.reasoning;
  const set = (v: ModelChoice | null) => setSettings({ ai: { ...ai, [feature]: v } }), code = (v: ModelChoice) => `${v.provider}|${v.model}`;
  // With one favourite there is nothing to choose; and what one feature uses is offered to the other.
  const other = ai[feature === "composer" ? "tutor" : "composer"], first = !value && list.length ? (other && list.some((x) => code(x) === code(other)) ? other : list[0]) : null, key = first ? code(first) : "";
  useEffect(() => { if (first) set(first); }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!list.length && !value) return <div className="ai-setup"><KeyRound size={20} /><div><b>{t("Conecta un modelo de IA", "Connect an AI model")}</b><p className="muted">{t("Usa tu propia clave de un proveedor, o un modelo gratuito en tu ordenador con Ollama o LM Studio.", "Use your own key from a provider, or a free model on your computer with Ollama or LM Studio.")}</p></div><Button primary onClick={() => go({ at: "settings", tab: "ai" })}>{t("Configurar", "Set up")}</Button></div>;
  const groups = [...new Set(list.map((x) => x.provider))], levels = r?.levels ?? [], unsure = value?.reasoning && !levels.includes(value.reasoning), name = (l: string) => levelName(l, lang), slow = /^(high|xhigh|max)$/.test(value?.reasoning ?? r?.default ?? "") ? levels.find((l) => l === "low" || l === "medium") : undefined;
  return (
    <div className="model-picker"><label className="field"><span>{t("Modelo", "Model")}</span><select data-model={feature} value={value ? code(value) : ""} onChange={(e) => { const [p, ...m] = e.target.value.split("|"); set({ provider: p as ModelChoice["provider"], model: m.join("|") }); }}>
      {value && !list.some((x) => code(x) === code(value)) && <option value={code(value)}>{PROVIDERS[value.provider].label} · {value.model}</option>}
      {groups.map((p) => <optgroup key={p} label={PROVIDERS[p].label}>{list.filter((x) => x.provider === p).map((x) => <option key={x.model} value={code(x)}>{x.model}</option>)}</optgroup>)}</select></label>
      {value && (r || value.reasoning) && <label className="field"><span>{t("Razonamiento", "Reasoning")}</span><select data-reasoning={feature} title={t("Cuánto piensa antes de contestar. Más nivel tarda y cuesta más.", "How much it thinks before answering. More takes longer and costs more.")} value={value.reasoning ?? ""} onChange={(e) => set({ provider: value.provider, model: value.model, ...(e.target.value ? { reasoning: e.target.value } : {}) })}>
        <option value="">{t("Por defecto", "Default")}{r?.default ? ` (${name(r.default).toLowerCase()})` : ""}</option>{unsure && <option value={value.reasoning}>{name(value.reasoning!)}{info ? ` · ${t("sin confirmar", "unconfirmed")}` : ""}</option>}{levels.map((l) => <option key={l} value={l}>{name(l)}</option>)}</select></label>}
      {feature === "composer" && value && slow && <p className="muted slow-model">{t("Con este nivel piensa mucho antes de escribir, y una pieza larga tarda varios minutos.", "At this level it thinks a lot before writing, and a long piece takes several minutes.")} <button type="button" className="link" data-testid="faster" onClick={() => set({ provider: value.provider, model: value.model, reasoning: slow })}>{t(`Más rápido: ${name(slow).toLowerCase()}`, `Faster: ${name(slow).toLowerCase()}`)}</button></p>}
      {info?.price && <small className="muted">{t(`${info.price.input.toLocaleString("es")} $ por millón de tokens de entrada y ${info.price.output.toLocaleString("es")} $ de salida`, `$${info.price.input.toLocaleString(lang)} per million tokens in and $${info.price.output.toLocaleString(lang)} out`)}</small>}</div>
  );
}
