import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs"; import http from "node:http"; import os from "node:os"; import path from "node:path";
import type { AddressInfo } from "node:net";
import { ApiProviders } from "../electron/ai/providers";
import { Secrets } from "../electron/ai/secrets";
import { providerBase, type ApiProvider } from "../shared/ai/config";
import { catalogReasoning, reasoningBody } from "../shared/ai/reasoning";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "harmonia-ai-")), box = { available: () => true, encrypt: (k: string) => Buffer.from(k).map((b) => b ^ 90) as Buffer, decrypt: (d: Buffer) => Buffer.from(d.map((b) => b ^ 90)).toString() };
let n = 0; const secrets = (on = true) => new Secrets(path.join(dir, String(++n)), { ...box, available: () => on });
test.after(() => fs.rmSync(dir, { recursive: true, force: true }));
type Seen = { url: string; headers: http.IncomingHttpHeaders; body: any };
async function server(f: (s: Seen, k: number) => [number, unknown]) { const seen: Seen[] = [], s = http.createServer((q, r) => { let b = ""; q.on("data", (d) => (b += d)); q.on("end", () => { const x = { url: q.url!, headers: q.headers, body: b ? JSON.parse(b) : null }; seen.push(x); const [code, out] = f(x, seen.length); r.writeHead(code, { "content-type": "application/json" }); r.end(JSON.stringify(out)); }); }); await new Promise<void>((ok) => s.listen(0, "127.0.0.1", ok)); return { seen, base: `http://127.0.0.1:${(s.address() as AddressInfo).port}/v1`, close: () => new Promise((ok) => s.close(ok)) }; }
const said = (text: string, why = "stop") => ({ choices: [{ message: { content: text }, finish_reason: why }] });
const input = (base: string, o: object = {}) => ({ choice: { provider: "custom" as ApiProvider, model: "m" }, profiles: { custom: { baseUrl: base, models: ["m"] } }, remoteEnabled: true, system: "S", prompt: "P", schema: { name: "x", schema: { type: "object" } }, ...o });
const go = () => new AbortController().signal;

test("keys are kept encrypted, one file each, and never in plain text", () => {
  const s = secrets(); s.set("openai", " sk-secret "); assert.equal(s.get("openai"), "sk-secret"); const f = path.join(s.directory, "ai_key_openai.bin"); assert.ok(!fs.readFileSync(f).includes("sk-secret")); if (process.platform !== "win32") assert.equal(fs.statSync(f).mode & 0o777, 0o600);
  s.set("openai", ""); assert.equal(s.get("openai"), null); assert.throws(() => secrets(false).set("openai", "k"), /almacén seguro/); assert.throws(() => s.set("../x" as never, "k"));
});
test("addresses: https, or this computer, and no keys inside", () => { const p = (baseUrl: string) => () => providerBase("custom", { custom: { baseUrl, models: [] } }); for (const bad of ["http://example.com/v1", "https://a:b@example.com", "https://example.com?key=1", "ftp://x"]) assert.throws(p(bad)); assert.equal(p("https://example.com/v1/")(), "https://example.com/v1"); });
test("a saved key is tried at once: accepted, refused, or impossible to know", async () => {
  let code = 200; const s = await server(() => [code, { data: [] }]), k = secrets(); k.set("custom", "abc"); const ai = new ApiProviders(k, fetch, async () => true), profiles = { custom: { baseUrl: s.base, models: [] } };
  const works = () => ai.keyWorks("custom", profiles, true); assert.equal(await works(), true); assert.equal(s.seen[0].headers.authorization, "Bearer abc"); code = 401; assert.equal(await works(), false); code = 404; assert.equal(await works(), null);
  assert.equal(await ai.keyWorks("openrouter", profiles, true), null, "nothing saved, nothing asked"); await s.close(); assert.equal(await works(), null);
});
test("the answer is asked with its schema and comes back whole", async () => {
  const s = await server(() => [200, said("{}")]), api = new ApiProviders(secrets()); assert.equal(await api.complete(input(s.base), go()), "{}"); const b = s.seen[0].body; assert.equal(b.response_format.json_schema.strict, true); assert.equal(b.messages[1].content, "P"); assert.equal(s.seen[0].headers.authorization, undefined); await s.close();
});
test("a model without structured answers is asked in words, and remembered", async () => {
  const s = await server((x) => (x.body.response_format ? [400, {}] : [200, said("ok")])), api = new ApiProviders(secrets()); assert.equal(await api.complete(input(s.base), go()), "ok"); await api.complete(input(s.base), go()); assert.deepEqual(s.seen.map((x) => Boolean(x.body.response_format)), [true, false, false]); await s.close();
});
test("an answer cut short is asked again with more room", async () => { const s = await server((_, k) => [200, said("x", k === 1 ? "length" : "stop")]); await new ApiProviders(secrets()).complete(input(s.base), go()); assert.ok(s.seen[1].body.max_tokens > s.seen[0].body.max_tokens); await s.close(); });
test("nothing leaves while connections are off, and a key only goes where it was authorised", async () => {
  let calls = 0; const f = (async () => { calls++; return new Response("{}"); }) as typeof fetch, k = secrets(); k.set("custom", "key");
  await assert.rejects(new ApiProviders(k, f).complete(input("https://example.com/v1", { remoteEnabled: false }), go()), /desactivadas/); await assert.rejects(new ApiProviders(k, f, async () => false).complete(input("https://example.com/v1"), go()), /Autoriza el destino/);
  await assert.rejects(new ApiProviders(secrets(), f).complete(input("", { choice: { provider: "openai", model: "m" }, profiles: {} }), go()), /Falta la clave de OpenAI/); assert.equal(calls, 0);
});
test("failures are told plainly, in the chosen language, without the key", async () => {
  const s = await server((_, k) => (k === 1 ? [401, { error: "bad sk-1" }] : [402, {}])), k = secrets(); k.set("custom", "sk-1"); const api = new ApiProviders(k, fetch, async () => true, (_, en) => en);
  await assert.rejects(api.complete(input(s.base), go()), (e: Error) => /error 401\. Check the key/.test(e.message) && !e.message.includes("sk-1")); await assert.rejects(api.complete(input(s.base), go()), /no credit left/); await s.close();
});
test("cancelling stops the request", async () => { const c = new AbortController(), api = new ApiProviders(secrets(), ((_: string, o: RequestInit) => new Promise((_ok, bad) => o.signal!.addEventListener("abort", () => bad(new Error("aborted"))))) as typeof fetch), p = api.complete(input("http://127.0.0.1:1/v1"), c.signal); setTimeout(() => c.abort(), 20); await assert.rejects(p, /cancelada/); });
test("Anthropic and OpenRouter get their own shape", async () => {
  const bodies: any[] = [], f = (async (_: string, o: RequestInit) => { bodies.push(JSON.parse(String(o.body))); return Response.json(bodies.length === 1 ? { content: [{ type: "text", text: "a" }], stop_reason: "end_turn" } : said("b")); }) as unknown as typeof fetch, k = secrets(); k.set("anthropic", "a"); k.set("openrouter", "b"); const api = new ApiProviders(k, f);
  assert.equal(await api.complete(input("", { choice: { provider: "anthropic", model: "c", reasoning: "high" }, profiles: {} }), go()), "a"); assert.equal(bodies[0].output_config.effort, "high"); assert.equal(bodies[0].output_config.format.type, "json_schema");
  await api.complete(input("", { choice: { provider: "openrouter", model: "c", reasoning: "low" }, profiles: {} }), go()); assert.deepEqual(bodies[1].reasoning, { effort: "low" }); assert.equal(bodies[1].provider.data_collection, "deny");
});
test("models are listed and reasoning levels read from the catalogue", async () => {
  const s = await server(() => [200, { data: [{ id: "b", context_length: 128000 }, { id: "a" }, {}] }]); assert.deepEqual((await new ApiProviders(secrets()).list("custom", { custom: { baseUrl: s.base, models: [] } }, true, go())).map((m) => m.id), ["a", "b"]); await s.close();
  assert.deepEqual(catalogReasoning("openrouter", { reasoning: { supported_efforts: ["high", "low", "medium"], default_effort: "medium" } }), { levels: ["low", "medium", "high"], default: "medium" }); assert.deepEqual(reasoningBody({ provider: "openai", model: "x" }), {}); assert.deepEqual(reasoningBody({ provider: "openai", model: "x", reasoning: "high" }), { reasoning_effort: "high" });
});
