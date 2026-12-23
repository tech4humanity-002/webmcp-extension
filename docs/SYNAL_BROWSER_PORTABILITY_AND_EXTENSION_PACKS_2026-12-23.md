# SYNAL Browser Portability, WebMCP Findings and Extension Packs

**Record date:** 23 December 2026  
**Purpose:** Preserve the current decisions, research findings, existing implementation evidence and release changes in one place before further implementation.  
**Product:** SYNAL  
**Technical reference implementation:** [T4H WebMCP Extension](https://github.com/tech4humanity-002/webmcp-extension)

## Executive decision

Ship the working Chrome path first. Do not make Firefox or Safari support a release dependency.

SYNAL uses one shared agent and capability model across supported environments. Browser extensions are environment adapters and user-facing control surfaces, not the foundation of the agent architecture. Extension packs are portable, versioned product configurations distributed through SYNAL. WebMCP is an optional website capability where the browser exposes it; it is not the universal transport or a prerequisite for SYNAL to operate.

Preserve the existing Chrome implementation and its safeguards. Add Firefox compatibility as an isolated test/adapter track. Treat Safari as a separate Web Extension and iOS packaging track, with non-WebMCP fallbacks. Keep all browser-specific APIs behind adapters.

## 1. Findings: browser and WebMCP position

### Chrome

- The current T4H implementation is a Chrome Manifest V3 side-panel extension with a local Node.js model companion.
- The repository README records 244/244 extension unit tests, 29/29 Chrome smoke tests and 92/92 shared WebMCP core tests. These are repository-reported results; they have not been rerun as part of this write-up.
- The implementation includes deployment-owned origin/tool/schema policy, explicit consequential-action confirmation, fail-closed behaviour for unknown origins and unverified frames, and local capability receipts.
- Chrome's WebMCP API is evolving. The official update notes record the move from `navigator.modelContext` to `document.modelContext`, changes to `executeTool()`, optional `outputSchema`, and `waitForToolsUntil()`. Use feature detection and a versioned adapter rather than assuming one API shape indefinitely.
- Current code and setup instructions are documented in the [extension README](https://github.com/tech4humanity-002/webmcp-extension/blob/main/README.md).

Official reference: [Chrome WebMCP updates](https://developer.chrome.com/docs/ai/webmcp/updates).

### Firefox

- Mozilla changed its standards position on WebMCP from neutral to positive and closed its standards-position issue on 16 December 2026. This is a standards-position change, not proof that WebMCP is enabled by default in a production Firefox release.
- Firefox 162 has an experimental WebMCP path behind preferences `dom.modelcontext.enabled` and `dom.modelcontext.testing.enabled`.
- Playwright documents Firefox WebMCP access through `page.webmcp` and `frame.webmcp`, with the relevant Firefox preferences. This provides a repeatable test route; it does not certify the SYNAL extension itself as Firefox-compatible.
- Treat Firefox as an implementation/testing opportunity now, but label it experimental until a real supported Firefox build passes the SYNAL test suite.

References:
- [Mozilla standards position issue #1412](https://github.com/mozilla/standards-positions/issues/1412)
- [Playwright WebMCP API and Firefox preferences](https://playwright.dev/docs/api/class-webmcp)

### Safari and iOS

- WebKit's public standards position on WebMCP is oppose. Its stated concerns include overlap with HTML/ARIA semantics, ambiguity and verifiability of tool descriptions, consent, privacy, security and cross-origin access. Playwright's current WebMCP documentation explicitly says WebKit does not implement the API. Do not plan around native Safari WebMCP being available.
- A WebKit standards position is not the same thing as proof about every Safari binary. T4H has already deployed a native-only Safari probe to both WebMCP origins. The probe must be run in real Safari and produce a browser-generated receipt before any native support claim is made.
- The 9–11 December Safari interoperability record says the probe pages were deployed, but real Safari execution remained NOT VERIFIED. The shared Chrome Origin Trial token endpoint had returned HTTP 503. A later 11 December correction changed token delivery to an external JavaScript path, but the runtime secret was still absent/too short and the endpoint continued returning 503. This is a Chrome token-delivery issue, not evidence of Safari support.
- Safari MCP is a separate developer-facing MCP server for inspecting/debugging Safari. It does not mean a website exposes WebMCP tools to an agent.
- Safari on iOS supports Web Extensions packaged inside an iOS app and distributed through Apple's app distribution process. It is not a direct install of the Chrome extension. Build a Safari Web Extension target and package it with an iOS host app; validate on actual iPhone/iPad Safari. Do not treat a Playwright WebKit run as iOS Safari proof.

References:
- [WebKit WebMCP standards position issue #670](https://github.com/WebKit/standards-positions/issues/670)
- [Playwright WebMCP browser implementation note](https://playwright.dev/docs/api/class-webmcp)
- [Apple: Safari Web Extensions on iPhone](https://support.apple.com/guide/iphone/get-extensions-to-customize-safari-iphab0432bf6/ios)
- [Apple/WebKit: Safari MCP server for developers](https://webkit.org/blog/18136/introducing-the-safari-mcp-server-for-web-developers/)

### Other browser ecosystem signal

Opera announced WebMCP support in its built-in AI experiences across Opera One, GX, Air and Neon in December 2026. This reinforces the value of a shared capability contract and feature detection. It does not justify a bespoke Opera implementation before demand or a compatibility failure requires one.

Reference: [Opera announcement, 10 December 2026](https://investor.opera.com/news-releases/news-release-details/opera-first-browser-company-let-its-built-ai-work-websites-ai).

## 2. Existing T4H implementation evidence and gaps

### Verified in repository documentation

- `tech4humanity-002/webmcp-extension` is the current Chrome MV3 implementation with local Node companion.
- The extension has a policy boundary that treats website-provided tool annotations as hints, not authority. Exact origin, tool name and schema are checked against deployment-owned policy before dispatch.
- Consequential actions require explicit confirmation. Unverified iframe execution is blocked. Unknown origin/schema states fail closed.
- Receipts distinguish observed tool execution from proof of an external business effect.
- The extension's current local server is part of the install/run path. Its packaging, lifecycle, update and connectivity requirements must be considered in release qualification; do not assume the current developer setup is a finished consumer installation experience.

### Known incomplete or unverified

- No completed Firefox adapter or end-to-end Firefox compatibility receipt was found in the inspected recent repository history.
- No completed Safari iOS extension package or real-device receipt was found in the inspected material.
- The deployed Safari native-only probe had not yet produced a real Safari browser receipt in the 9–11 December evidence.
- The Chrome Origin Trial token delivery path had a recorded HTTP 503 issue. Keep this isolated from the extension release path; it must not block shipping the ordinary Chrome extension.
- The current extension README's test totals are historical repository evidence, not a fresh CI result for this record.

Primary T4H records:
- [Chrome extension implementation](https://github.com/tech4humanity-002/webmcp-extension)
- [Safari execution receipt, 9 December](https://github.com/tech4humanity-002/mcp-protocol-standard/blob/main/docs/receipts/SAFARI-WEBMCP-EXECUTION-RECEIPT-2026-12-09.md)
- [Safari interoperability record, 9 December](https://github.com/tech4humanity-002/mcp-protocol-standard/blob/main/docs/SAFARI-WEBMCP-INTEROPERABILITY-2026-12-09.md)
- [Multi-form capability reconciliation, 10 December](https://github.com/tech4humanity-002/T4H-command-centre/blob/main/runtime/inbox/t4h-multi-form-capability-reconciliation-2026-12-10.md)

## 3. Architecture decisions

1. **Shared agent layer:** agent identity, instructions, memory/context references, task state, budgets, model preferences and capability requirements are independent of browser.
2. **Shared runtime contract:** common task, tool, permission, policy, receipt and error contracts. Browser-specific details do not leak into agent or pack definitions.
3. **Environment adapters:** Chromium, Firefox, Safari/WebKit, desktop, mobile and cloud are adapters over the shared contract. Implement only the adapters needed for a real supported release.
4. **WebMCP is optional:** use it when a page and browser expose it. Otherwise use permitted extension APIs, accessibility/DOM interaction, existing MCP/API connectors or a user handoff. Do not silently pretend these routes are equivalent; label the execution path in the receipt.
5. **Separate permission scopes:** browser installation, access to a signed-in website session, access to page content, and permission to invoke a particular tool/action are distinct grants. One must never imply another.
6. **Trust boundary:** page descriptions, annotations and returned content are untrusted. Enforce exact origin, tool identity, schema, policy and action risk immediately before dispatch. Consequential operations require action-specific confirmation.
7. **Portable configuration:** packs contain declarative configuration and references, not browser-specific executable assumptions. Adapter-specific capabilities are declared and checked at install/activation.
8. **No forced rewrite:** preserve the current Chrome path. Add adapters behind stable interfaces and test independently. Do not change working Chrome production behaviour merely to accommodate an experimental Firefox API or Safari fallback.

## 4. Extension packs: product definition

Extension packs are preconfigured, installable SYNAL capability bundles. Their commercial value is reduced setup, integration, configuration and ongoing maintenance. Do not market a pack as unique intelligence merely because it groups an agent, tools or prompts.

A pack may include:

- agent role/profile and task instructions;
- workflows, triggers and reusable task templates;
- tool and connector references, with required scopes;
- browser/environment capability requirements and adapter mappings;
- permission presets and risk classifications, subject to user and organisation policy;
- resource allowances/budgets and model preferences;
- setup steps, test fixtures and acceptance checks;
- version, compatibility declaration, changelog and update channel;
- support/maintenance entitlement and commercial licence reference.

A pack must not contain raw credentials, API keys, session cookies or private user data. Secrets are provisioned through the designated credential/secret service. A pack cannot override the user's permissions, organisation policy or runtime safety gates.

### Pack lifecycle

1. Discover pack and inspect publisher, purpose, capabilities, permissions, data access, price and compatibility.
2. Install into the user's SYNAL workspace/account.
3. Resolve dependencies and request only the scopes actually needed.
4. Show the effective permissions, resource allowance and policy overrides before activation.
5. Run setup validation and a safe dry-run where applicable.
6. Activate, with version and configuration recorded.
7. Update with visible change notes and compatibility checks; allow rollback to a prior compatible version.
8. Uninstall and revoke pack-scoped grants without deleting user-owned work or shared agent memory.

### Pack manifest: minimum contract

The first implementation should use a versioned, declarative manifest. Exact schema and signing format are implementation work, not yet claimed as built.

Required fields:
- `manifest_version`, `pack_id`, `version`, `publisher`, `name`, `description`;
- `agent_profiles`, `workflows`, `tools`, `connectors`;
- `environment_requirements` and `adapter_capabilities`;
- `permissions`, `data_access`, `risk_classes`;
- `resource_allowances`, `model_preferences`;
- `dependencies`, `compatibility`, `setup_checks`;
- `licence`, `pricing_reference`, `support_policy`, `release_notes`.

The runtime must reject unknown mandatory manifest versions, missing dependencies, incompatible adapters and permission requests that cannot be satisfied. It must not silently broaden grants.

### Commercial position

- Free capability should remain useful; payment should buy convenience, specialised configuration, premium integrations, higher resource allowances, support or maintained workflows.
- Make the one-click installation and ongoing maintenance benefit explicit. Validate willingness to pay rather than assuming a bundle is inherently valuable.
- Keep pack price and subscription/usage allowance separate and transparent.
- Do not make browser portability or the user's own agent configuration hostage to a pack subscription. Uninstalling a paid pack must not erase user-owned data or shared agent state.

## 5. Change register

| Priority | Change | Acceptance evidence |
|---|---|---|
| P0 | Release and package the current Chrome extension path without waiting for other browsers | Clean install, setup, update/uninstall, permissions, smoke test, user-facing release notes |
| P0 | Audit and remove developer-only friction from the Chrome install path, including the local Node companion lifecycle | Fresh-machine install and launch test; no undocumented manual steps; secure local service lifecycle |
| P0 | Publish the shared agent/runtime/adapter boundary and pack manifest contract | Contract tests and one working pack loaded through it |
| P1 | Add Firefox WebExtension compatibility adapter and Playwright Firefox WebMCP test profile | Real Firefox build test: discovery, schema, invocation, frame behaviour, permissions, cancellation and receipts |
| P1 | Add capability detection and graceful fallback when WebMCP is absent or disabled | Same user task tested through WebMCP and permitted fallback, with distinct receipts |
| P1 | Prototype Safari Web Extension adapter and iOS host-app package | Signed development build installed on physical iPhone/iPad; permissions, lifecycle, update and browser interaction tests |
| P2 | Add Opera compatibility through the shared Chromium adapter unless testing identifies a concrete divergence | Compatibility test; no bespoke adapter without evidence |
| P2 | Build pack catalogue, install/update/rollback/uninstall and entitlement integration | End-to-end pack lifecycle tests, permission diff and revocation receipts |

## 6. Delivery sequence and release gates

### Release 1: Chrome shipping path

- Keep current Chrome implementation and policy gate.
- Resolve the consumer install and local companion lifecycle.
- Test on a clean supported Chrome installation, not only the developer machine.
- Verify install, first-run consent, model configuration, tab lifecycle, tool discovery, read-only invocation, consequential confirmation, denied actions, origin/schema mismatch, receipt export, update and uninstall.
- Publish the known limitations. Do not claim general WebMCP website coverage or real-world business effect verification from a tool response alone.

### Release 1.x: shared pack foundation

- Define and validate the manifest.
- Convert one existing, useful SYNAL workflow into a pack as the first end-to-end vertical slice.
- Test install, dependency resolution, effective permission review, dry-run, activation, update, rollback, uninstall and revocation.
- Measure setup time and user willingness to pay before building a large catalogue.

### Parallel compatibility work

- Firefox: enable the experimental WebMCP preferences in a controlled Playwright test profile; validate WebExtension compatibility separately from native WebMCP.
- Safari: build the Safari Web Extension adapter and iOS wrapper as a separate deliverable. Reuse the shared runtime contract; do not require WebMCP.
- Keep both tracks from blocking the Chrome release.

## 7. Explicit non-goals and guardrails

- Do not build a new agent swarm or duplicate agent runtime to justify extension packs.
- Do not treat extension packs as a separate intelligence architecture.
- Do not make WebMCP mandatory for browser operation.
- Do not claim Firefox production support based on Mozilla's standards position or an experimental preference.
- Do not claim Safari native WebMCP support based on a deployed probe, Safari MCP server, Playwright WebKit or an extension.
- Do not equate browser login with identity assurance, website permission or action authority.
- Do not expose credentials or session cookies in pack manifests, extension storage, logs or receipts.
- Do not hold Chrome shipping for unresolved Origin Trial token delivery, Firefox or Safari.
- Do not broaden the current Chrome permissions or remove existing safety checks to make compatibility tests pass.

## 8. Evidence and status vocabulary

Use these labels in subsequent reports:

- **IMPLEMENTED:** code exists in the named repository/ref.
- **TESTED:** an identified test ran and passed; include command/build/browser and result.
- **DEPLOYED:** a named artifact/version was deployed; include URL or deployment receipt.
- **VERIFIED ON DEVICE:** tested in the actual named browser/device and version.
- **NOT VERIFIED:** no qualifying execution evidence exists.
- **BLOCKED:** a specific dependency prevents the named test or delivery step.
- **PLANNED:** decision recorded; implementation not yet present.

Never upgrade a status based on a document being written, a probe being deployed, a browser vendor announcement or an unexecuted test.

## 9. Immediate next work

1. Complete Chrome release packaging and clean-machine install verification.
2. Extract the shared runtime/adapter contract from the current Chrome implementation without changing its behaviour.
3. Define the first real extension pack from an existing SYNAL workflow and prove its full lifecycle.
4. Add Firefox experimental compatibility tests.
5. Start Safari Web Extension/iOS packaging separately, retaining the native-only probe as a distinct standards test.

**Decision owner:** SYNAL product direction.  
**Implementation home:** existing T4H repositories and shared runtime; reuse before creating new services.
