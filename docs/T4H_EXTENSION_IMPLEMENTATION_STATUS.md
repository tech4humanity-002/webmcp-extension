# T4H Extension Standard: Implementation Status

**Updated:** 7 December 2026  
**Implementation branch:** `main`  
**Specification:** [T4H_EXTENSION_STANDARD.md](./T4H_EXTENSION_STANDARD.md)

This status separates code that exists from preferences saved by the new setup page and capabilities that still require service integration.

## Implemented and present in the repository

| Capability | Current implementation | Status |
|---|---|---|
| Extension setup surface | Existing Settings screen extended with an Extension setup heading and capability groups | Implemented |
| User preference persistence | Versioned `localStorage` record: `t4h.extension.preferences.v1` | Implemented |
| User-selectable capability preferences | Operator verification prompts, trusted-device recognition, cross-device continuity, people/task routing, availability checks, context signals, coordination measurement | UI and persistence implemented; runtime integrations pending |
| Sensitive action alerts | Existing permission preference retained and clarified as a prompt preference, not identity or authority | Existing behaviour retained |
| Consequential action confirmation | Existing permission flow always prompts for consequential tool calls, regardless of sensitive-action-alert preference | Existing enforcement retained |
| T4H origin/tool/schema policy | Deployment-owned policy checks exact origin, tool name and schemas | Existing enforcement retained |
| Capability receipts | Local receipt ledger, interrupted-run reconciliation and export | Existing implementation retained |
| On-device model preference | Existing browser Prompt API setting | Existing implementation retained |

## Explicitly not implemented by this change

- UCASMA identity-provider integration.
- Proof that the active operator is the person whose account is signed in.
- Trusted-device enrolment, pairing, ownership verification and remote revocation.
- Step-up authentication or passkey challenges for protected decisions.
- Contextual role and task-specific authority service integration.
- Cross-device task/session continuity.
- People availability, delegate resolution and cross-channel routing.
- SOCme/CHI measurement pipeline.
- Centralised evidence integration beyond the extension's existing local capability receipts.

The new switches save user preferences only. They do not claim to activate the integrations listed above. Mandatory execution-policy and consequential-action safeguards remain separate from these preferences.

## Verification status

- The setup screen and preference wiring have been committed to `main`.
- Unit tests were updated to cover the new setup controls.
- New unit tests cover default-off preferences and persistence/reload.
- The repository CI workflow defines typecheck, build, unit tests and Chrome smoke tests.
- At the time this status was written, GitHub reported zero workflow runs for this repository. Therefore no CI, build or Chrome smoke-test pass is claimed.

## Next implementation sequence

1. Run the repository's existing typecheck, build, unit and Chrome smoke suites in an authorised runner.
2. Resolve any failures before extending the runtime.
3. Define the UCASMA verification contract: authenticated account, device trust, active operator assurance, assurance freshness and revocation.
4. Integrate the operator verification decision at the protected-action boundary, not merely at login or in the UI.
5. Connect policy/authority checks and decision receipts to the existing T4H services.
6. Implement device enrolment, trusted-device lifecycle and cross-device continuity.
7. Integrate people availability, bounded delegation and destination routing.
8. Wire optional preferences to those services as each integration becomes operational, and show capability readiness in setup.

## Non-negotiable design rule

**Built in and available does not mean automatically enabled. Enabled does not mean authorised. Device trust does not prove the active operator's identity. Authentication does not grant task authority. Only an explicit, authorised decision can approve a protected action.**


## Chromium 160 WebMCP compatibility update — 13 December 2026

The vendored browser adapter now treats both `undefined` and `null` provider `outputSchema` values as absent metadata. Chrome 160 returns null for unset Tool interface schema/annotation members. The extension continues to validate every result against the deployment-owned output schema; null provider metadata does not disable output validation.

The existing `getToolSource()` helper already prefers `tool.source` and retains `tool.window` only as a compatibility fallback. The adapter passes the original Tool instance to `executeTool()`; it must not spread, clone or JSON-serialise browser-owned Tool interface objects.

Core compatibility implementation and tests are tracked in [tech4humanity-002/webMCP PR #23](https://github.com/tech4humanity-002/webMCP/pull/23). This extension change is source synchronisation only. It does not change permissions, tool allowlists, extension manifest permissions or production configuration.


### Chrome 152–155 WebMCP input compatibility — 13 December 2026

Live Browser Run qualification on Chrome 152 confirmed that native `getTools()` returns stringified `inputSchema` values and `executeTool()` rejects JavaScript object arguments with `Failed to parse input arguments`. JSON-stringified arguments succeed. Chrome 155 changes `inputSchema` to a JavaScript object and accepts plain object invocation arguments.

The vendored adapter now selects the argument representation from the discovered tool's `inputSchema` type: string schema means JSON-stringified arguments; object schema means plain object arguments. The original browser-owned Tool object is passed unchanged. This preserves Chrome 152–154 compatibility without compromising Chrome 155–160 Tool identity handling.

Chrome 160 null `outputSchema` remains treated as absent provider metadata; deployment-owned output-schema validation remains mandatory. Null `inputSchema` remains denied.
