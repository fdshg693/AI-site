/** TEMPORARY: see lib/upstream-diag.js. Remove once the cause of the 403 is known. */
import "../lib/load-local-env.js";
import { app } from "@azure/functions";
import { runProbes } from "../lib/upstream-diag.js";

/** One run per instance: callers cannot spend more than one set of probes. */
let result;

app.http("suggest-diag", {
  methods: ["GET"],
  authLevel: "anonymous",
  handler: async () => {
    const apiKey = process.env.OPENROUTER_API_KEY?.trim();
    const headers = { "Cache-Control": "no-store" };
    if (!apiKey) return { status: 503, headers, jsonBody: { error: "unavailable" } };
    result ??= runProbes({ apiKey });
    return { status: 200, headers, jsonBody: await result };
  },
});
