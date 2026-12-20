/** TEMPORARY: finds out why OpenRouter returns 403 in production. Remove once the cause is known. */
import { EMBEDDING_PROVIDER, OPENROUTER_EMBEDDINGS_URL } from "./embeddings.js";
import { DEFAULT_MODEL, OPENROUTER_URL } from "./suggest-core.js";

const PROBE_TIMEOUT_MS = 20_000;

const embedding = (model, extra = {}) => ({
  url: OPENROUTER_EMBEDDINGS_URL,
  body: { model, input: "test", ...extra },
});

export const PROBES = {
  "openai-any": embedding("openai/text-embedding-3-small"),
  "openai-azure": embedding("openai/text-embedding-3-small", { provider: EMBEDDING_PROVIDER }),
  qwen: embedding("qwen/qwen3-embedding-8b"),
  "bge-m3": embedding("baai/bge-m3"),
  chat: {
    url: OPENROUTER_URL,
    body: {
      model: DEFAULT_MODEL,
      messages: [{ role: "user", content: "Reply with OK." }],
      max_tokens: 16,
    },
  },
};

/** Mask anything that could identify the key or the account, then shorten. */
export function redact(value) {
  if (typeof value !== "string") return undefined;
  return value
    .replace(/https?:\/\/\S+/g, "[url]")
    .replace(/\S+@\S+/g, "[email]")
    .replace(/\bsk-\S+/gi, "[key]")
    .replace(/\b(?:user|org|key|ws|workspace)_\w+/gi, "[id]")
    .replace(/\b(?=\w*\d)[\w-]{16,}\b/g, "[id]")
    .replace(/\$\s?[\d.,]+/g, "[amount]")
    .slice(0, 200);
}

/** Keep only the parts of an error response that explain the rejection. */
export function summarizeError(text) {
  let error;
  try {
    error = JSON.parse(text)?.error;
  } catch {
    return { format: "non-json", title: redact(/<title>([^<]*)<\/title>/i.exec(text)?.[1]) };
  }
  return {
    format: "json",
    code: typeof error?.code === "number" ? error.code : redact(error?.code),
    message: redact(error?.message),
    errorType: redact(error?.metadata?.error_type),
    provider: redact(error?.metadata?.provider_name),
  };
}

async function probe({ url, body }, { apiKey, fetchImpl }) {
  try {
    const response = await fetchImpl(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(PROBE_TIMEOUT_MS),
    });
    const text = await response.text();
    const result = {
      status: response.status,
      // Cloudflare's data center code (e.g. HKG), which shows where the request entered.
      edge: /-([A-Z]{3})$/.exec(response.headers.get("cf-ray") ?? "")?.[1],
    };
    return response.ok ? result : { ...result, ...summarizeError(text) };
  } catch (error) {
    return { status: null, failure: error?.name };
  }
}

export async function runProbes({ apiKey, fetchImpl = fetch }) {
  const entries = Object.entries(PROBES).map(async ([name, request]) => [
    name,
    await probe(request, { apiKey, fetchImpl }),
  ]);
  return Object.fromEntries(await Promise.all(entries));
}
