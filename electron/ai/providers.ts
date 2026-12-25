// The provider client of Nodus Imago and TESTify, reduced to what Harmonia needs:
// one answer that follows a JSON schema, and the catalogue of models.
import type { Secrets } from "./secrets";
import { PROVIDERS, isLoopbackUrl, providerBase, type ApiProfile, type ApiProvider, type ModelChoice, type ProviderModel } from "../../shared/ai/config";
import { catalogReasoning, documentedReasoning, levelName, reasoningBody, sameModel, type ModelInfo } from "../../shared/ai/reasoning";

export type CompletionRequest = {
  choice: ModelChoice;
  profiles: Partial<Record<ApiProvider, ApiProfile>>;
  remoteEnabled: boolean;
  prompt: string;
  system: string;
  minIntervalMs?: number;
  maxTokens?: number;
  /** JSON schema the answer must follow. */
  schema?: { name: string; schema: object };
};
/** A failure that asking again would not solve: key, connection, model. */
export class ApiFailure extends Error {
  fatal = true;
  constructor(message: string, public status = 0) {
    super(message);
  }
}
const geminiNativeBase = (base: string) => base.replace(/\/openai$/, "");
export class ApiProviders {
  private nextRequest = new Map<string, number>();
  private limits = new Map<string, number>();
  /** Models that refuse structured answers: they are asked for the JSON in words only. */
  private unstructured = new Set<string>();
  constructor(
    public secrets: Secrets,
    public fetcher: typeof fetch = fetch,
    public authorizeEndpoint?: (provider: ApiProvider, base: string) => Promise<boolean>,
    /** The language of the messages. */
    public say: (es: string, en: string) => string = (es) => es,
  ) {}
  keyStatus() {
    return {
      encryptionAvailable: this.secrets.encryption.available(),
      providers: Object.fromEntries(
        Object.keys(PROVIDERS).map((p) => [
          p,
          !!this.secrets.get(p as ApiProvider),
        ]),
      ),
    };
  }
  private async request(
    provider: ApiProvider,
    base: string,
    route: string,
    body: unknown,
    signal: AbortSignal,
    expectedBase?: string,
    limits: { bytes: number; timeoutMs: number } = { bytes: 8 * 2 ** 20, timeoutMs: 120_000 },
  ) {
    const response = await this.open(provider, base, route, body, signal, expectedBase, limits.timeoutMs);
    let bytes = 0;
    const chunks: Uint8Array[] = [];
    if (!response.body) throw new ApiFailure(this.say("El proveedor devolvió una respuesta vacía.", "The provider returned an empty answer."));
    for await (const chunk of response.body as any) {
      bytes += chunk.length;
      if (bytes > limits.bytes)
        throw new ApiFailure(this.say("La respuesta del proveedor es demasiado grande.", "The provider’s answer is too large."));
      chunks.push(chunk);
    }
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  }
  /** Sends one request (with key checks and retries) and returns the open response. */
  private async open(
    provider: ApiProvider,
    base: string,
    route: string,
    body: unknown,
    signal: AbortSignal,
    expectedBase?: string,
    timeoutMs = 120_000,
  ): Promise<Response> {
    const key = this.secrets.get(provider);
    if (key) {
      const official = PROVIDERS[provider].baseUrl;
      const expected =
        expectedBase ?? (official ? providerBase(provider, {}) : null);
      if (
        base !== expected &&
        !(await this.authorizeEndpoint?.(provider, base))
      )
        throw new ApiFailure(
          this.say("Autoriza el destino personalizado antes de enviarle una clave guardada.", "Authorise the custom address before a saved key is sent to it."),
        );
    }
    if (!key && !isLoopbackUrl(base))
      throw new ApiFailure(this.say(`Falta la clave de ${PROVIDERS[provider].label}. Guárdala en Ajustes, apartado IA.`, `The key for ${PROVIDERS[provider].label} is missing. Save it in Settings, AI section.`));
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (provider === "anthropic") {
      if (key) headers["x-api-key"] = key;
      headers["anthropic-version"] = "2023-06-01";
    } else if (provider === "gemini" && expectedBase) {
      // Gemini's native endpoints (embeddings) take the key in their own header.
      if (key) headers["x-goog-api-key"] = key;
    } else if (key) headers.Authorization = `Bearer ${key}`;
    for (let attempt = 0; attempt < 4; attempt++) {
      const timeout = AbortSignal.timeout(timeoutMs),
        combined = AbortSignal.any([signal, timeout]);
      let response: Response;
      try {
        response = await this.fetcher(base + route, {
          method: body ? "POST" : "GET",
          headers,
          body: body ? JSON.stringify(body) : undefined,
          signal: combined,
          redirect: "error",
        });
      } catch (error) {
        if (signal.aborted) throw new Error(this.say("Solicitud cancelada.", "Request cancelled."));
        throw new ApiFailure(
          this.say("No se pudo conectar con el proveedor. Comprueba la dirección y la conexión.", "Could not reach the provider. Check the address and the connection."),
        );
      }
      if (response.ok) return response;
      if ([429, 500, 502, 503, 504].includes(response.status) && attempt < 3) {
        const delay = Math.min(
          30_000,
          Math.max(
            1000,
            Number(response.headers.get("retry-after")) * 1000 ||
              1000 * 2 ** attempt,
          ),
        );
        await new Promise<void>((resolve, reject) => {
          const abort = () => {
            clearTimeout(timer);
            reject(new Error(this.say("Solicitud cancelada.", "Request cancelled.")));
          };
          const timer = setTimeout(() => {
            signal.removeEventListener("abort", abort);
            resolve();
          }, delay);
          signal.addEventListener("abort", abort, { once: true });
        });
        continue;
      }
      // No credit left, or the spending limit of the key reached: that is all there is to say.
      const spent = response.status === 402 || (response.status === 403 && /limit exceeded|credit|quota|balance/i.test((await response.text().catch(() => "")).slice(0, 4000)));
      if (spent) throw new ApiFailure(this.say(`${PROVIDERS[provider].label}: la clave no tiene saldo o ha llegado a su límite de gasto. Amplíalo en la web del proveedor y vuelve a intentarlo.`, `${PROVIDERS[provider].label}: the key has no credit left or has reached its spending limit. Raise it on the provider’s website and try again.`), response.status);
      throw new ApiFailure(
        this.say(`${PROVIDERS[provider].label}: error ${response.status}. Revisa la clave y el modelo elegido.`, `${PROVIDERS[provider].label}: error ${response.status}. Check the key and the chosen model.`),
        response.status,
      );
    }
    throw new ApiFailure(this.say("El proveedor no está disponible.", "The provider is not available."));
  }
  /** Whether the provider accepts the saved key. Null when it cannot be known now. OpenRouter's catalogue is public, so it proves nothing. */
  async keyWorks(provider: ApiProvider, profiles: CompletionRequest["profiles"], remoteEnabled: boolean): Promise<boolean | null> {
    const base = providerBase(provider, profiles);
    if (!this.secrets.get(provider) || (!remoteEnabled && !isLoopbackUrl(base))) return null;
    try { await (await this.open(provider, base, provider === "openrouter" ? "/key" : "/models", null, new AbortController().signal, undefined, 15_000)).body?.cancel(); return true; }
    catch (error) { return error instanceof ApiFailure && [401, 403].includes(error.status!) ? false : null; }
  }
  async complete(input: CompletionRequest, signal: AbortSignal): Promise<string> {
    const id = `${input.choice.provider}|${input.choice.model}`;
    const refused = (error: unknown) => !signal.aborted && error instanceof ApiFailure && [400, 404, 422].includes(error.status);
    if (input.schema && !this.unstructured.has(id))
      try {
        return await this.answer(input, signal);
      } catch (error) {
        if (!refused(error)) throw error;
      }
    try {
      const answer = await this.answer({ ...input, schema: undefined }, signal);
      if (input.schema) this.unstructured.add(id);
      return answer;
    } catch (error) {
      // The level is never changed behind the user’s back: another one could cost more or answer worse.
      if (refused(error) && input.choice.reasoning) throw new ApiFailure(`${(error as Error).message} ${this.say(`Puede que «${input.choice.model}» no admita el nivel de razonamiento «${levelName(input.choice.reasoning)}»: prueba con el que trae por defecto.`, `“${input.choice.model}” may not accept the reasoning level “${levelName(input.choice.reasoning, "en")}”: try its default one.`)}`, (error as ApiFailure).status);
      throw error;
    }
  }
  private async answer(input: CompletionRequest, signal: AbortSignal): Promise<string> {
    const { provider, model } = input.choice,
      base = providerBase(provider, input.profiles),
      anthropic = provider === "anthropic";
    if (!input.remoteEnabled && !isLoopbackUrl(base))
      throw new ApiFailure(this.say("Las conexiones con proveedores de IA están desactivadas. Actívalas en Ajustes, apartado IA. No se ha enviado nada.", "Connections to AI providers are turned off. Turn them on in Settings, AI section. Nothing has been sent."));
    const user = { role: "user", content: input.prompt };
    // Reasoning counts as output: a high level needs room from the start.
    const budgets = textOutputBudgets(this.limits.get(`${provider}|${model}`), /^(?:high|xhigh|max)$/.test(input.choice.reasoning ?? "") ? 32768 : input.maxTokens);
    const { output_config: effort, ...thinking } = reasoningBody(input.choice);
    for (const [attempt, tokens] of budgets.entries()) {
      await this.waitForCompletion(provider, input.minIntervalMs, signal);
      let result: any;
      try {
        result = await this.request(
          provider,
          base,
          anthropic ? "/messages" : "/chat/completions",
          anthropic
            ? { model, max_tokens: tokens, system: input.system, messages: [user], ...(input.schema || effort ? { output_config: { ...(effort as object | undefined), ...(input.schema ? { format: { type: "json_schema", schema: input.schema.schema } } : {}) } } : {}) }
            : {
                model,
                messages: [{ role: "system", content: input.system }, user],
                ...(provider === "openai" ? { max_completion_tokens: tokens } : { max_tokens: tokens }),
                stream: false,
                ...thinking,
                ...(input.schema ? { response_format: { type: "json_schema", json_schema: { ...input.schema, strict: true } } } : {}),
                // OpenRouter: only servers that neither keep the data nor train on them, and that really follow the schema.
                ...(provider === "openrouter" ? { provider: { data_collection: "deny", ...(input.schema ? { require_parameters: true } : {}) } } : {}),
              },
          signal,
          undefined,
          { bytes: 8 * 2 ** 20, timeoutMs: 6 * 60_000 },
        );
      } catch (error) {
        // The provider admits no more room than the attempt before.
        if (attempt && !signal.aborted) throw new Error(this.say(...TRUNCATED_ANSWER));
        throw error;
      }
      if (isOutputLimit(anthropic ? result.stop_reason : result.choices?.[0]?.finish_reason)) continue;
      const text = anthropic
        ? result.content?.filter((p: any) => p.type === "text").map((p: any) => p.text).join("\n")
        : result.choices?.[0]?.message?.content;
      if (typeof text !== "string" || !text.trim()) throw new Error(this.say("El modelo no devolvió texto. Vuelve a intentarlo o prueba otro.", "The model returned no text. Try again, or try another one."));
      return text;
    }
    throw new Error(this.say(...TRUNCATED_ANSWER));
  }
  private async waitForCompletion(provider: ApiProvider, minIntervalMs: number | undefined, signal: AbortSignal) {
    if (signal.aborted) throw new Error(this.say("Solicitud cancelada.", "Request cancelled."));
    const start = Math.max(Date.now(), this.nextRequest.get(provider) ?? 0);
    this.nextRequest.set(
      provider,
      start + Math.min(60000, Math.max(0, minIntervalMs ?? 0)),
    );
    if (start > Date.now())
      await new Promise<void>((resolve, reject) => {
        const abort = () => {
          clearTimeout(timer);
          reject(new Error(this.say("Solicitud cancelada.", "Request cancelled.")));
        };
        const timer = setTimeout(() => {
          signal.removeEventListener("abort", abort);
          resolve();
        }, start - Date.now());
        signal.addEventListener("abort", abort, { once: true });
      });
  }
  /**
   * A provider's catalogue, as Nodus lists it: each model with its name,
   * context, whether it accepts images and whether it returns them. Sorted by
   * id; OpenRouter by upstream provider, then id. OpenRouter's catalogue is
   * public, so it is read without a key when none is saved.
   */
  async list(
    provider: ApiProvider,
    profiles: Partial<Record<ApiProvider, ApiProfile>>,
    remoteEnabled: boolean,
    signal: AbortSignal,
  ): Promise<ProviderModel[]> {
    const base = providerBase(provider, profiles);
    if (!remoteEnabled && !isLoopbackUrl(base))
      throw new ApiFailure(
        this.say("Permite las conexiones con proveedores para consultar este catálogo.", "Allow connections to providers to read this catalogue."),
      );
    const limits = { bytes: 32 * 2 ** 20, timeoutMs: 30_000 };
    let result: any;
    if (provider === "gemini")
      result = await this.request(
        provider,
        geminiNativeBase(base),
        "/models?pageSize=1000",
        null,
        signal,
        geminiNativeBase(providerBase(provider, {})),
        limits,
      );
    else if (provider === "anthropic")
      result = await this.request(provider, base, "/models?limit=1000", null, signal, undefined, limits);
    else if (provider === "openrouter" && !this.secrets.get(provider) && base === providerBase(provider, {}))
      result = await this.publicCatalog(`${base}/models`, signal, limits);
    else result = await this.request(provider, base, "/models", null, signal, undefined, limits);
    const rows: any[] = Array.isArray(result?.data) ? result.data : Array.isArray(result?.models) ? result.models : [];
    const models = rows.map((m) => catalogModel(provider, m)).filter((m): m is ProviderModel => !!m);
    for (const m of models) if (m.maxOutputTokens) this.limits.set(`${provider}|${m.id}`, m.maxOutputTokens);
    return provider === "openrouter"
      ? models.sort((a, b) => (a.group === b.group ? a.id.localeCompare(b.id) : (a.group ?? "").localeCompare(b.group ?? "")))
      : models.sort((a, b) => a.id.localeCompare(b.id));
  }
  private catalogs = new Map<string, { at: number; rows: Promise<any[]> }>();
  /** A list from the provider, kept for an hour. If it fails, it is asked for again next time. */
  private remembered(key: string, load: () => Promise<any>): Promise<any[]> {
    const old = this.catalogs.get(key);
    if (old && Date.now() - old.at < 3_600_000) return old.rows;
    const rows = load().then((r) => (Array.isArray(r?.data) ? r.data : Array.isArray(r?.models) ? r.models : [r]));
    this.catalogs.set(key, { at: Date.now(), rows });
    rows.catch(() => this.catalogs.delete(key));
    return rows;
  }
  /**
   * Which reasoning levels a model admits and which is its default. Its provider says so; those that do not
   * publish it are looked up in OpenRouter's public catalogue, which receives nothing of the user's.
   */
  async info(choice: ModelChoice, profiles: Partial<Record<ApiProvider, ApiProfile>>, remoteEnabled: boolean, signal: AbortSignal): Promise<ModelInfo> {
    const { provider, model } = choice, limits = { bytes: 32 * 2 ** 20, timeoutMs: 30_000 };
    try {
      const base = providerBase(provider, profiles);
      if (!remoteEnabled && !isLoopbackUrl(base)) return { reasoning: null };
      if (provider === "ollama" || provider === "lmstudio") {
        const root = base.replace(/\/v1$/, ""), rows = await this.remembered(`${base}|${provider === "ollama" ? model : ""}`, () => provider === "ollama" ? this.request(provider, root, "/api/show", { model }, signal, root, limits) : this.request(provider, root, "/api/v1/models", null, signal, root, limits));
        const own = provider === "ollama" ? rows[0] : rows.find((m) => m?.key === model || m?.id === model || m?.loaded_instances?.some?.((i: any) => i?.id === model));
        return { reasoning: catalogReasoning(provider, own) };
      }
      if (provider === "anthropic") {
        const rows = await this.remembered(base, () => this.request(provider, base, "/models?limit=1000", null, signal, undefined, limits));
        return { reasoning: catalogReasoning(provider, rows.find((m) => m?.id === model)) };
      }
      if (provider === "custom") return { reasoning: null };
      const open = providerBase("openrouter", {}), rows = await this.remembered(open, () => this.publicCatalog(`${open}/models`, signal, limits));
      if (provider !== "openrouter") return { reasoning: catalogReasoning("openrouter", sameModel(provider, model, rows)) ?? documentedReasoning(provider, model) };
      const own = rows.find((m) => m?.id === model), price = { input: Number(own?.pricing?.prompt) * 1e6, output: Number(own?.pricing?.completion) * 1e6 };
      return { reasoning: catalogReasoning(provider, own), ...(price.input >= 0 && price.output >= 0 ? { price } : {}) };
    } catch (error) {
      return { reasoning: null, error: (error as Error).message };
    }
  }
  /** A public catalogue (OpenRouter's), read without any key. */
  private async publicCatalog(url: string, signal: AbortSignal, limits: { bytes: number; timeoutMs: number }) {
    let response: Response;
    try {
      response = await this.fetcher(url, {
        signal: AbortSignal.any([signal, AbortSignal.timeout(limits.timeoutMs)]),
        redirect: "error",
      });
    } catch {
      if (signal.aborted) throw new Error(this.say("Solicitud cancelada.", "Request cancelled."));
      throw new ApiFailure(this.say("No se pudo conectar con el proveedor. Comprueba la dirección y la conexión.", "Could not reach the provider. Check the address and the connection."));
    }
    if (!response.ok) throw new ApiFailure(this.say(`Error ${response.status} al consultar el catálogo.`, `Error ${response.status} while reading the catalogue.`));
    const text = await response.text();
    if (text.length > limits.bytes) throw new ApiFailure(this.say("La respuesta del proveedor es demasiado grande.", "The provider’s answer is too large."));
    return JSON.parse(text);
  }
}

const contextOf = (...values: unknown[]) =>
  values.find((v): v is number => typeof v === "number" && Number.isSafeInteger(v) && v >= 1024);
const outputLimitOf = (...values: unknown[]) =>
  values.find((v): v is number => typeof v === "number" && Number.isSafeInteger(v) && v > 0);

/** A stop reason that means the model ran out of room, not that it finished. */
export function isOutputLimit(reason: unknown) {
  return typeof reason === "string" && ["length", "max_tokens", "max_output_tokens"].includes(reason.toLowerCase());
}
/**
 * Output budgets for a free-text answer (AI properties), in order: generous
 * from the first try, because a reasoning model spends part of the budget
 * thinking, then larger on each retry; never above what the model can return.
 */
export function textOutputBudgets(outputLimit = Infinity, first?: number) {
  const steps = [Math.max(first ?? 0, 8192), 16384, 32768, 65536].map((n) => Math.min(n, outputLimit));
  return steps.filter((n, i) => i === 0 || n > steps[i - 1]);
}
const TRUNCATED_ANSWER = ["El modelo se quedó sin espacio de respuesta incluso con el máximo que admite. Prueba otro modelo.", "The model ran out of room for its answer even with the most it allows. Try another model."] as const;
/** One row of a provider's /models answer, as a catalogue model. */
function catalogModel(provider: ApiProvider, m: any): ProviderModel | null {
  if (provider === "gemini") {
    if (typeof m?.name !== "string") return null;
    const id = m.name.replace(/^models\//, ""),
      methods: string[] = Array.isArray(m.supportedGenerationMethods) ? m.supportedGenerationMethods : [];
    return {
      id,
      ...(typeof m.displayName === "string" ? { name: m.displayName } : {}),
      contextLength: contextOf(m.inputTokenLimit),
      maxOutputTokens: outputLimitOf(m.outputTokenLimit),
    };
  }
  if (typeof m?.id !== "string" || !m.id.trim()) return null;
  const output: string[] | undefined = m.architecture?.output_modalities ?? m.output_modalities;
  const parameters = Array.isArray(m.supported_parameters) ? m.supported_parameters : [];
  const structuredOutput = parameters.includes("structured_outputs") || m.capabilities?.structured_outputs?.supported === true
    ? "schema" : parameters.includes("response_format") ? "json" : undefined;
  return {
    id: m.id,
    ...(typeof m.name === "string" ? { name: m.name } : typeof m.display_name === "string" ? { name: m.display_name } : {}),
    ...(provider === "openrouter" ? { group: m.id.includes("/") ? m.id.split("/")[0] : "other" } : {}),
    contextLength: contextOf(m.context_length, m.top_provider?.context_length, m.context_window, m.max_context_length, m.max_model_len, m.max_input_tokens),
    maxOutputTokens: outputLimitOf(m.max_output_tokens, m.max_completion_tokens, m.top_provider?.max_completion_tokens),
    ...(structuredOutput ? { structuredOutput } : {}),
  };
}

