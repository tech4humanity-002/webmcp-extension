# T4H WebMCP execution policy trial

## Purpose

This fork adds a T4H-controlled execution boundary to the Google Chrome Labs WebMCP example extension. It is a controlled engineering trial, not a production-ready universal agent and not an official MCP or WebMCP specification.

The trial demonstrates:

1. Deployment-owned exact-origin, tool-name, input-schema and output-schema allowlisting.
2. Live-tab origin revalidation immediately before dispatch.
3. JSON serialisation, input/output validation, redaction and bounded payloads.
4. Durable pending and final capability receipts.
5. Fail-closed handling for missing policy, origin drift, schema drift, invalid outputs, unverified frames and receipt-storage failure.

## Current trial profile

When enabled with an exact origin, the policy permits eight read-only tools:

- `get_flights`
- `browser_ai_detect_language`
- `browser_ai_translate`
- `browser_ai_summarize`
- `browser_ai_write`
- `browser_ai_rewrite`
- `browser_ai_prompt`
- `browser_ai_proofread`

The seven browser AI tools wrap Chrome's Language Detector, Translator, Summarizer, Writer, Rewriter, Prompt/LanguageModel and Proofreader APIs. Their lifecycle stage is metadata only; actual support is determined by runtime feature detection and `availability()`.

The trial remains narrow:

- One exact origin, supplied by `T4H_TRIAL_ORIGIN`.
- Top-level frame only (`frameId === 0`).
- All eight tools are read-only. `book_flight`, `delete_account` and other unlisted tools are rejected before dispatch.
- Maximum input size: 65,536 bytes.
- Maximum output size: 32,768 bytes.
- General page-tool timeout: 5 seconds.
- Browser AI task timeout: 30 seconds, deployment-owned. Callers may lower but cannot raise it.
- Receipt retention: the most recent 500 entries in `chrome.storage.local`.

## Configuration

Set the exact site origin in `.env`:

```env
T4H_POLICY_ENABLED=true
T4H_TRIAL_ORIGIN=https://trial.example.test
```

Use only the scheme and host, with no path, wildcard or trailing slash. HTTPS is required except for localhost development origins. The origin is compiled into the deployment-owned policy. The policy is not learned from page metadata, prompt text, model output, tool descriptions or annotations.

The default build has no allowed origin or tools. If `T4H_TRIAL_ORIGIN` is empty, all page tools are blocked. This is intentional fail-closed behaviour. Do not enable a production origin until the owner approves that exact origin and the release gates have receipts.

## Input and output contracts

Every allowed tool must match the deployment-owned input and output JSON Schemas.

- Input is validated before dispatch.
- If Chrome exposes provider `outputSchema` metadata (Chrome 159+), it must exactly match the deployment-owned schema. A mismatch is denied before dispatch.
- On older Chrome versions without provider outputSchema metadata, the deployment-owned schema is used as the fallback.
- Output is redacted first, then validated against the deployment-owned output schema before it is returned to the model. JSON-serialized structured results are parsed for validation while the original serialized result is preserved for the model.
- Invalid output is withheld from the model and produces a failed receipt.

The browser AI adapter generates the seven AI policy entries from the same shared tool definitions, preventing provider/policy schema drift. The policy generator requires one exact HTTPS or localhost origin and rejects wildcards.

## Browser AI execution boundary

- Browser AI tools execute only when the model is already `available`.
- `downloadable` or `downloading` returns `model-preparation-required`. An agent tool call never starts a model download.
- Model preparation is a separate direct-user-gesture action. The provider example calls the browser API's `create()` synchronously from that gesture before awaiting it.
- Each task creates a fresh session, performs one operation, validates the result, and destroys the session. Cleanup failure downgrades the result to PARTIAL.
- No cloud fallback is used. Arbitrary Prompt API tool callbacks are not passed to the browser model.
- The tools return content only. They do not mutate the page, submit forms, or execute remote actions.
- Generated content is treated as untrusted and is spotlighted before the model sees it.

## Execution and receipt lifecycle

For an allowlisted call, the extension:

1. Resolves the requested tool from the active tab's discovered WebMCP tools.
2. Reads the live tab URL and checks it against the origin captured for the turn.
3. Matches exact origin, tool name, input schema and output schema against deployment-owned policy.
4. Canonicalises and validates JSON input and checks its size.
5. Writes a pending receipt before dispatch. If this write fails, execution is refused.
6. Calls the existing extension `executeTabTool` adapter through the read-only invoker, with the policy-owned timeout and output limit.
7. Redacts sensitive fields, validates the result schema and writes a final receipt.

Chrome 156 returned structured WebMCP object results as JSON strings in the live fixture. The shared invoker handles those strings for redaction and output-schema validation while preserving ordinary text strings. Receipts include a run ID, source revision, environment, origin, tool name, policy decision, timestamps, outcome, redacted result summary and error code. They do not store raw arguments or returned page data.

Receipt writes are serialised in the extension context to prevent concurrent read-modify-write operations from dropping records. A pending receipt is retained if final persistence fails after dispatch. On extension startup and before a new dispatch, stale pending receipts older than 15 seconds are reconciled to UNKNOWN with errorCode `interrupted-execution-unverified`; recovery is idempotent and never infers success or replays the tool. Active in-process runs are excluded from reconciliation. Settings surfaces pending or unverified outcomes and warns the user to check page state before retrying.

Receipts are stored in `chrome.storage.local` and can be exported from **Settings → T4H execution policy**. They prove what the extension observed and recorded, not a downstream business transaction or external side effect.

## Important limitations

- A local timeout stops waiting for a page tool; it does not prove that the page handler stopped. A timed-out call is recorded as dispatched and uncertain. Verify page state before retrying.
- Only the top frame is permitted. Same-origin and cross-origin iframe authority is not independently established by this trial.
- The allowlist is build-time configuration, not a remotely managed policy service.
- The upstream permission prompt remains a separate user-experience control. The T4H gate is the final execution authority for this trial.
- The receipt ledger is local to the browser profile and capped at 500 entries. Export it if longer retention is required.
- The trial profile has no write-capability pathway. A future write-capability design must define authority, consent, risk, idempotency, recovery and verification separately; it must not reuse the read-only invoker.

## Verification

```bash
npm run typecheck
npm run test:unit
npm run test:smoke
npm run build
```

Current verification:

- Extension unit suite: 244/244 passed.
- Chrome smoke suite: 29/29 passed, including a deterministic fake Summarizer execution through exact-origin policy, output validation, durable receipt and session cleanup.
- Shared `webMCP` core suite: 92/92 passed.
- Chrome 158 exposes LanguageDetector, Translator, Summarizer and LanguageModel in the tested web context. Their availability returned `downloadable`; no real model session or model download was started.
- Chrome 158 WebMCP registration was verified with the WebMCP feature enabled. Chrome 158 predates native outputSchema support, so the smoke test exercised deployment-owned output-schema fallback. Chrome 159 native outputSchema discovery remains unverified.
- The smoke test uses a fake Summarizer. It proves adapter and harness behaviour, not real model quality, hardware eligibility or download behaviour.

## Source provenance

The browser-agent base is forked from [`GoogleChromeLabs/webmcp-extension`](https://github.com/GoogleChromeLabs/webmcp-extension).

- `browser-adapter.mjs` and `builtin-ai-adapter.mjs` are vendored from `tech4humanity-002/webMCP` commit `01b757f2f279627144b45605ccc9f758798dcf2c`.
- `trial-core.mjs` remains pinned to `tech4humanity-002/webMCP` commit `e4358afa4130bed28f0a76bb9676208621117236`.
- `chrome-agent-gate.mjs` retains extension-specific durable receipts and implements exact-origin input/output-schema enforcement and per-tool execution bounds.

## Release boundary

This trial is not approved for production deployment. The next release gate requires Chrome 159 native outputSchema testing, real model preparation and task execution, trial-token testing for Writer/Rewriter/Proofreader, browser upgrade testing, receipt export/recovery testing and a separate threat review for any write capability. No production site is modified by these tests.
