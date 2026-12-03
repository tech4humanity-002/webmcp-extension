# T4H browser-native AI integration

**Status:** PARTIAL — adapter and extension integration verified; real model execution and Chrome 159 native outputSchema discovery remain unverified.

## Capabilities

| WebMCP tool | Browser API | Programme stage |
|---|---|---|
| `browser_ai_detect_language` | Language Detector | Stable |
| `browser_ai_translate` | Translator | Stable |
| `browser_ai_summarize` | Summarizer | Stable |
| `browser_ai_write` | Writer | Developer trial |
| `browser_ai_rewrite` | Rewriter | Developer trial |
| `browser_ai_prompt` | Prompt / LanguageModel | Stable: Chrome 148 web, 138 extensions |
| `browser_ai_proofread` | Proofreader | Origin trial |

The stage is programme metadata. Actual support is determined by feature detection and the browser API's `availability()` result.

## Safety and execution

- All seven tools are read-only. They return content and do not mutate the page, submit forms or call remote providers.
- Model preparation is separate from tool execution. `prepareBuiltinAiCapability()` calls `create()` directly from a user gesture. WebMCP task tools never initiate downloads; `downloadable` or `downloading` returns `model-preparation-required`.
- A fresh session is created per task, the result is shape-validated, and the session is destroyed. Cleanup failure downgrades the result to PARTIAL.
- The shared deployment policy generator binds each tool to one exact origin, exact input schema, exact output schema, a 30-second timeout and a 32 KiB output limit.
- The harness validates output after redaction. If Chrome exposes native `outputSchema` metadata, it must match the deployment policy. On older Chrome, the deployment-owned output schema is used. Invalid output is withheld from the model and produces a failed receipt.
- No cloud fallback is used. Arbitrary Prompt API tool callbacks are not passed to the browser model.

## Verification

- Extension unit suite: 244/244 passed.
- Extension Chrome smoke suite: 29/29 passed. The browser AI smoke test registers seven tools and executes a deterministic fake Summarizer through the exact-origin policy, output validation, receipt ledger and session cleanup.
- Shared `webMCP` core suite: 92/92 passed.
- Chrome 158 exposed LanguageDetector, Translator, Summarizer and LanguageModel. The four stable APIs returned `downloadable`; no real model session or download was started. Writer, Rewriter and Proofreader were not exposed in the tested web context.
- Chrome 158 WebMCP registration was verified with the WebMCP feature enabled. Native `outputSchema` metadata is a Chrome 159 capability and remains unverified.

## Release gates

1. Verify native outputSchema discovery and drift rejection in Chrome 159+.
2. Run a real model preparation and task for Language Detector, Translator, Summarizer and Prompt with explicit user activation; record model and cleanup receipts.
3. Test Writer, Rewriter and Proofreader with the required trial entitlements.
4. Confirm device eligibility, local processing and mobile limitations.
5. Do not enable a production origin until the owner approves the exact origin and the release gates have receipts.
