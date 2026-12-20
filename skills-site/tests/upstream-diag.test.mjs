import assert from "node:assert/strict";
import test from "node:test";
import { PROBES, redact, runProbes, summarizeError } from "../api/src/lib/upstream-diag.js";

test("redact masks keys, ids, emails, urls, and amounts", () => {
  const masked = redact(
    "Key sk-or-v1-abc123 of user_2abCD (me@example.com) used $1.50; see https://openrouter.ai/x 0123456789abcdef0123",
  );
  assert.doesNotMatch(masked, /abc123|user_2|example\.com|1\.50|openrouter\.ai|0123456789/);
  assert.equal(redact("This model is not available in your region."), "This model is not available in your region.");
});

test("summarizeError drops fields that are not needed", () => {
  const summary = summarizeError(
    JSON.stringify({
      error: { code: 403, message: "blocked", metadata: { provider_name: "Azure", raw: "secret" } },
      user_id: "user_secret",
    }),
  );
  assert.equal(summary.provider, "Azure");
  assert.doesNotMatch(JSON.stringify(summary), /secret/);
  assert.equal(summarizeError("<title>Denied</title>").title, "Denied");
});

test("runProbes reports every probe and never returns the key", async () => {
  const result = await runProbes({
    apiKey: "sk-or-v1-secret",
    fetchImpl: async (_url, init) =>
      Response.json(
        { error: { code: 403, message: `denied ${init.headers.Authorization}` } },
        { status: 403, headers: { "cf-ray": "abc-HKG" } },
      ),
  });
  assert.deepEqual(Object.keys(result), Object.keys(PROBES));
  assert.equal(result.qwen.edge, "HKG");
  assert.doesNotMatch(JSON.stringify(result), /secret/);
});
