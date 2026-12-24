// Reasoning levels: what each model admits and which one its API uses when none is asked for. From TESTify.
import type { Language } from "../api";
import { say } from "../i18n";
import type { ApiProvider, ModelChoice } from "./config";

export type Reasoning = { levels: string[]; /** The one the API uses by itself, when known. */ default?: string };
/** What is known of a model when choosing it. Price in dollars per million tokens. */
export type ModelInfo = { reasoning: Reasoning | null; price?: { input: number; output: number }; /** It could not be read. */ error?: string };
const ORDER = ["none", "off", "on", "minimal", "low", "medium", "high", "xhigh", "max"];
const NAMES: Record<string, [string, string]> = { none: ["Sin razonar", "No reasoning"], off: ["Sin razonar", "No reasoning"], on: ["Razonando", "Reasoning"], minimal: ["Mínimo", "Minimal"], low: ["Bajo", "Low"], medium: ["Medio", "Medium"], high: ["Alto", "High"], xhigh: ["Muy alto", "Very high"], max: ["Máximo", "Maximum"] };
export const levelName = (level: string, lang: Language = "es") => (NAMES[level] ? say(lang, ...NAMES[level]) : level);

export function reasoningOf(levels: unknown[], fallback?: unknown): Reasoning | null {
  const clean = [...new Set(levels.filter((l): l is string => typeof l === "string" && /^[\w-]{1,24}$/.test(l)))].sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b));
  if (clean.length < 2) return null;
  return { levels: clean, ...(typeof fallback === "string" && clean.includes(fallback) ? { default: fallback } : {}) };
}
/** What each catalogue publishes about the model. */
export function catalogReasoning(provider: ApiProvider, m: any): Reasoning | null {
  if (provider === "openrouter") {
    const r = m?.reasoning;
    if (!r || typeof r !== "object") return null;
    const off = r.mandatory !== true && r.default_enabled === false;
    if (Array.isArray(r.supported_efforts) && r.supported_efforts.length) return reasoningOf(off ? [...r.supported_efforts, "none"] : r.supported_efforts, off ? "none" : r.default_effort);
    // It can only be turned on or off.
    return r.mandatory === true || typeof r.default_enabled !== "boolean" ? null : reasoningOf(["off", "on"], r.default_enabled ? "on" : "off");
  }
  if (provider === "anthropic") {
    const effort = m?.capabilities?.effort;
    if (!effort?.supported) return null;
    // Its catalogue does not say the default one; the documentation does. Nothing is said of those we do not know.
    const known = /^claude-(?:opus-5-[56]|sonnet-5-6|haiku-5-5)(?:-\d{8})?$/.test(m.id) ? "medium" : /^claude-(?:opus-4-[5-8]|opus-5|sonnet-4-6|sonnet-5|sonnet-5-5|fable-5|fable-5-[12])(?:-\d{8})?$/.test(m.id) ? "high" : undefined;
    return reasoningOf(["low", "medium", "high", "xhigh", "max"].filter((l) => effort[l]?.supported), known);
  }
  if (provider === "lmstudio") return reasoningOf(m?.capabilities?.reasoning?.allowed_options ?? [], m?.capabilities?.reasoning?.default);
  if (provider === "ollama") {
    const name = (v: unknown) => (v === true ? "on" : v === false ? "off" : v);
    return Array.isArray(m?.thinking?.values) ? reasoningOf(m.thinking.values.map(name), name(m.thinking.default)) : null;
  }
  return null;
}
/** Those no catalogue publishes, from the provider’s documentation. Their default is not a named level. */
export function documentedReasoning(provider: ApiProvider, id: string): Reasoning | null {
  if (provider !== "gemini" || !/^(?:models\/)?gemini-2\.5-(?:pro|flash)/.test(id)) return null;
  return reasoningOf([...(id.includes("-pro") ? [] : ["none"]), "minimal", "low", "medium", "high"]);
}
/** The same model in OpenRouter’s public catalogue, for providers that do not publish their levels. */
export function sameModel(provider: ApiProvider, id: string, rows: any[]): any {
  const makers: Partial<Record<ApiProvider, string>> = { openai: "openai", gemini: "google", deepseek: "deepseek", xiaomi: "xiaomi" }, maker = makers[provider];
  if (!maker && provider !== "groq" && provider !== "cerebras") return undefined;
  const clean = id.toLowerCase().replace(/^models\//, ""), undated = clean.replace(/-\d{4}-\d{2}-\d{2}$/, "");
  const find = (name: string) => rows.find((m) => typeof m?.id === "string" && (maker ? m.id === `${maker}/${name}` : m.id === name || m.id.split("/")[1] === name));
  return find(clean) ?? find(undated);
}
/** How each provider is asked for a level. With none chosen nothing is sent: the API decides. */
export function reasoningBody({ provider, reasoning: level }: ModelChoice): Record<string, unknown> {
  if (!level) return {};
  if (provider === "openrouter") return { reasoning: level === "on" ? { enabled: true } : level === "off" ? { enabled: false } : { effort: level } };
  if (provider === "anthropic") return { output_config: { effort: level } };
  if (level === "none" && (provider === "deepseek" || provider === "xiaomi")) return { thinking: { type: "disabled" } };
  return { reasoning_effort: level === "off" ? "none" : level === "on" ? "medium" : level };
}
