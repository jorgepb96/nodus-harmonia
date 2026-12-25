// Providers and addresses: the same ones as Nodus Research, Nodus Imago and TESTify.
export const PROVIDERS = {
  anthropic: { label: "Anthropic", baseUrl: "https://api.anthropic.com/v1" },
  openai: { label: "OpenAI", baseUrl: "https://api.openai.com/v1" },
  openrouter: { label: "OpenRouter", baseUrl: "https://openrouter.ai/api/v1" },
  gemini: {
    label: "Google Gemini",
    baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
  },
  groq: { label: "Groq", baseUrl: "https://api.groq.com/openai/v1" },
  cerebras: { label: "Cerebras", baseUrl: "https://api.cerebras.ai/v1" },
  deepseek: { label: "DeepSeek", baseUrl: "https://api.deepseek.com" },
  xiaomi: { label: "Xiaomi MiMo", baseUrl: "https://api.xiaomimimo.com/v1" },
  ollama: { label: "Ollama", baseUrl: "http://127.0.0.1:11434/v1" },
  lmstudio: { label: "LM Studio", baseUrl: "http://127.0.0.1:1234/v1" },
  custom: { label: "OpenAI compatible", baseUrl: "" },
} as const;
export type ApiProvider = keyof typeof PROVIDERS;
/** `reasoning`: the level chosen; without it, the API's own default. */
export type ModelChoice = { provider: ApiProvider; model: string; reasoning?: string };
/**
 * A provider's endpoint and its favourite models: the ones starred in
 * Settings, offered by every model selector (as Nodus's favourites).
 */
export type ApiProfile = { baseUrl: string; models: string[] };
/** A model of a provider's catalogue, with what the listing says about it. */
export type ProviderModel = {
  id: string;
  name?: string;
  /** OpenRouter: the upstream provider, the part of the id before «/». */
  group?: string;
  /** Most tokens of context, when the catalogue publishes it. */
  contextLength?: number;
  maxOutputTokens?: number;
  structuredOutput?: "schema" | "json";
};
export function isLoopbackUrl(value: string) {
  try {
    const u = new URL(value);
    return ["127.0.0.1", "localhost", "[::1]"].includes(u.hostname);
  } catch {
    return false;
  }
}
/**
 * Whether a provider is reached over the network with the endpoint saved:
 * every cloud provider, and a local server or gateway outside this computer.
 * Its key can only be entered while remote APIs are allowed.
 */
export function remoteProvider(provider: ApiProvider, profiles: Partial<Record<ApiProvider, ApiProfile>>) {
  const base = profiles[provider]?.baseUrl || PROVIDERS[provider].baseUrl;
  return !base || !isLoopbackUrl(base);
}
export function providerBase(
  provider: ApiProvider,
  profiles: Partial<Record<ApiProvider, ApiProfile>>,
): string {
  const value = (profiles[provider]?.baseUrl || PROVIDERS[provider].baseUrl)
    .trim()
    .replace(/\/+$/, "");
  const u = new URL(value);
  if (
    u.username ||
    u.password ||
    u.search ||
    u.hash ||
    !["https:", "http:"].includes(u.protocol) ||
    (u.protocol === "http:" && !isLoopbackUrl(value))
  )
    throw new Error("Usa HTTPS, o HTTP solo para servicios de este equipo. No incluyas claves en la URL.");
  return u.href.replace(/\/+$/, "");
}
export function modelChoiceLabel(choice: ModelChoice) {
  return PROVIDERS[choice.provider].label + " · " + choice.model;
}
/** What the user has set up: providers, favourites and the model of each feature. Keys live apart, encrypted. */
export interface AiSettings { /** False for whoever prefers the app without AI: its sections are not shown. */ wanted: boolean; remoteEnabled: boolean; profiles: Partial<Record<ApiProvider, ApiProfile>>; composer: ModelChoice | null; tutor: ModelChoice | null }
export const DEFAULT_AI: AiSettings = { wanted: true, remoteEnabled: false, profiles: {}, composer: null, tutor: null };
export interface AiStatus { encryptionAvailable: boolean; providers: Record<string, boolean> }
