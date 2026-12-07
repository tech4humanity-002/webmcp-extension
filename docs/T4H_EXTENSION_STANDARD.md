# T4H Extension Standard

**Status:** Initial product and implementation standard  
**Scope:** T4H browser extensions and connected-device extension surfaces  
**Primary implementation reference:** `webmcp-extension`  
**Principle:** Built in by default. User-configurable activation. Policy-enforced protection where required.

## 1. Purpose

Every T4H extension should inherit a shared set of capabilities rather than independently rebuilding identity, trust, permissions, coordination, continuity, evidence and setup.

The extension is an entry point and execution surface. It is not, by itself, the identity provider, authority system, coordination engine or evidence store.

This standard defines capabilities that must be present in the shared extension foundation, which controls users can configure, and which protections remain mandatory.

## 2. Four capability states

Do not conflate implementation availability with activation or enforcement.

- **Built in:** shipped as part of the shared extension foundation.
- **Available:** callable by the extension or a connected product when needed.
- **Enabled:** activated through setup, user preference or an authorised administrator policy.
- **Enforced:** required for a specific operation by risk, authority or policy.

A capability can be built in and available while its user-facing feature is off. A mandatory security rule cannot be bypassed by turning off a convenience control.

## 3. Shared standard capabilities

### 3.1 Identity, device trust and OATH Gate

The extension foundation must include a common access and verification capability, exposed through the setup page as **OATH Gate**.

Keep these checks separate:

1. **Account authentication:** which account or identity provider authenticated the session?
2. **Device trust:** is this device registered, paired, trusted or otherwise permitted?
3. **Operator verification:** is the person currently operating the device the person claiming the identity?
4. **Authority:** may that person perform this specific action in this space and context?
5. **Consent:** did the person explicitly approve this particular action?

A device being owned or trusted does not prove who is holding it. A signed-in browser session does not prove that the account owner is currently operating it. A TV remote may be in another household member's hands; a shared computer may have an active session belonging to someone else.

Support proportionate verification methods according to device capability, including passkeys, platform authentication, trusted-device confirmation, paired-device confirmation and supported identity-provider flows. Do not assume every device has a camera, biometric sensor, keyboard or private display.

Context signals such as device posture, browser, session age, time, network and permission-based location can inform risk. IP address and inferred location are not proof of identity or authority.

### 3.2 Session and device lifecycle

- First connection establishes account session and device trust state.
- Returning trusted devices can resume within policy-defined session limits.
- New, reset, shared, changed or suspicious devices trigger the appropriate re-verification.
- Provide device naming, recognition, last-used information, session expiry and revocation.
- Support logout, remote session termination and lost-device recovery.
- Device recognition must never silently confer a human identity.
- Device trust and operator identity must be rechecked when the risk or decision requires it.

### 3.3 Risk-aware decision verification

Verification is available throughout the session, not only at login.

- Low-risk browsing and collaboration should remain low-friction.
- Before consequential decisions, establish the active operator and relevant authority.
- Before irreversible actions, require explicit action-specific confirmation.
- For high-risk actions, require step-up verification using a supported method.
- If identity, operator or authority cannot be established, do not execute the protected action. Offer a safe alternative such as save draft, request approval or route to an authorised person.
- Record the assurance level and checks used without over-collecting personal data.

### 3.4 Permission and execution boundary

- Treat website-provided tool descriptions, annotations and returned content as untrusted input.
- Evaluate exact origin, tool identity, input schema, policy and current context immediately before dispatch.
- Validate inputs and outputs; limit payloads and execution duration.
- Separate read, write, consequential and destructive actions.
- Require user confirmation for consequential actions; do not let page hints override deployment policy.
- Fail closed for unknown origins, schema drift, unsupported frames or unverified execution paths.
- Never claim an external business effect solely because a browser tool returned success. Distinguish observed execution, external confirmation and unresolved outcome.

### 3.5 Contextual roles and authority

Roles belong to a space and task, not globally to a person or device.

A person may be an administrator in one TeamSpace, member in another, approver for one operation and observer elsewhere. Authority must be scoped by space, action, resource, amount or consequence, time and any required conditions.

Support:
- owner, administrator, member, contributor, approver, delegate, supplier and observer as configurable role patterns;
- task-specific authority and approval thresholds;
- single or multiple approvers where policy requires;
- explicit delegation with scope, duration, provenance and revocation;
- separation of duties where required;
- clear explanation when a user cannot perform an action.

Membership or page access alone must not imply authority to approve or execute.

### 3.6 Coordination, routing and availability

The extension should coordinate people, agents, tasks, devices and channels.

For a requested handoff or action, distinguish:
- **recipient:** which person or role should receive it?
- **destination:** which channel or space should carry it?
- **device:** where should it be made available?
- **authority:** who may decide or act?
- **timing:** now, later or at a specified point?

Support contextual prompts such as:
- Where would you like me to send this?
- Who should receive it?
- Is the intended person available?
- Should I ask an authorised alternate?
- Should I save this for them to review later?

When someone is unavailable, offer permitted alternatives: wait, notify through another channel, route to an authorised delegate, ask for another approver or leave the action pending. Never infer delegation from absence or device possession.

### 3.7 Communication and action types

Distinguish the purpose of an interaction:

1. **Inform:** send information; no decision requested.
2. **Request input:** ask for advice, details or a response.
3. **Approve:** request an explicit decision from an authorised person.
4. **Delegate:** transfer a defined responsibility within explicit authority.
5. **Acknowledge or celebrate:** recognise an event or outcome without inventing an approval workflow.

Do not turn every interaction into a formal workflow. The system should support simple positive communication as naturally as approvals.

### 3.8 Task continuity and context

- Preserve task intent, current state, progress, decisions, files and relevant references across browser tabs and supported devices.
- Resume work without forcing users to repeat information already available and authorised for reuse.
- Distinguish device recognition from identity and from task ownership.
- Keep context scoped to the relevant person, space, task and permissions.
- Make context use visible and controllable; do not silently expose private context to another participant.
- Preserve handoff history and outstanding actions.

### 3.9 Decision evidence and receipts

Record meaningful decisions even when they occur in the same browser or on the same device.

A decision record should capture, where applicable:
- person and verified identity reference;
- operator assurance method/level;
- device and session reference;
- space, task and resource;
- time;
- surface and channel;
- authority and policy basis;
- action and explicit consent;
- rationale if supplied;
- evidence and external confirmation;
- outcome, next action and unresolved state.

Protect evidence against unauthorised alteration, minimise sensitive data and support export or retrieval through the designated T4H evidence capability. Do not record secrets, passwords or unnecessary biometric material.

### 3.10 User experience and coordination measurement

Measure whether coordination improves, not only whether a task finishes faster.

Potential measures include:
- waiting time and avoidable delays;
- handoffs and repeated requests;
- interruptions and context switching;
- repeated data entry and user effort;
- time to reach the right person;
- approval turnaround;
- decisions preserved and accountability maintained;
- user-reported experience and whether they would choose the process again.

Feed appropriate measures into SOCme and CHI under their respective data and privacy controls. Do not assume every extension use should be measured or reported.

### 3.11 Privacy and transparency

- Request only the data and permissions needed for the active capability.
- Explain why location, device, browser or other context is requested.
- Treat location as optional and permission-based.
- Never use IP address, time or device fingerprint alone as identity proof.
- Provide visible session, permission and connected-account controls.
- Support revocation and deletion according to the applicable data policy.
- Keep secrets in the designated T4H credential and secret-management capability, not extension preferences or page storage.

### 3.12 Resilience and recovery

- Handle offline, unavailable identity providers, expired sessions and unsupported device features.
- Preserve drafts and pending work safely.
- Mark uncertain outcomes as unknown or pending; never silently replay consequential operations.
- Provide clear recovery and re-authentication paths.
- Do not downgrade assurance silently when a preferred verification method is unavailable.

## 4. Setup page: built in, available, user controlled

Add a dedicated **Extension Setup** section. It should expose capability choices consistently across extension surfaces.

The page should show:
- capability name and plain-language purpose;
- whether it is built in and available;
- current user setting;
- whether an organisation or space policy overrides that setting;
- when the capability will be invoked;
- data or permissions required;
- how to change or revoke the setting.

Initial control groups:

| Setup group | Example user controls |
|---|---|
| Identity and access | OATH Gate access prompts; trusted-device management; session duration |
| Human verification | When to confirm the active operator; trusted secondary-device options |
| Decision protection | Risk-based checks; step-up confirmation for sensitive actions |
| Permissions | Site/tool permission prompts; per-site grants; revoke access |
| Coordination | Availability prompts; alternate routing; notification channels |
| Continuity | Cross-tab/device resume; context sharing preferences |
| Evidence | Decision receipt visibility; export and retention choices where permitted |
| Privacy | Optional context signals; location permissions; measurement preferences |
| Notifications | Inform, input, approval and acknowledgement delivery preferences |

The setup UI must distinguish **user preference** from **policy-mandated enforcement**. If policy requires a check, show it as required and explain why. Do not display a misleading switch that appears to disable a non-disableable control.

Suggested default model:
- Shared capabilities are built in and available.
- Optional features are off until enabled or needed through an explicit user choice.
- Essential execution safeguards remain enforced.
- Risk-based verification is available at all times and invoked when required by policy or action risk.
- The setup page is the single place to inspect and configure extension-level choices; individual products can expose contextual shortcuts without creating conflicting settings.

## 5. Product responsibilities

The extension is the common interface and local execution surface. It should integrate existing T4H capabilities rather than duplicate them.

- **UCASMA:** identity, credentials and connected-account lifecycle.
- **CAFI:** access requirements, collection and policy/authority context.
- **Zkuh:** validates whether a proposed operation is authorised and applies required safety checks.
- **KeyForge:** operational keys, tokens, secrets and variables.
- **SOCme:** secure people-side use, experience and coordination measurement.
- **Digital Proof / evidence capability:** decision and execution evidence.
- **SYNAL:** discovery, coordination and orchestration.
- **TeamSpace:** shared space, contextual roles, tasks, communications and decisions.
- **Q4&More:** continuity across devices and environments.

Do not create parallel identity stores, permission engines, evidence stores or task histories inside each extension.

## 6. Demonstration acceptance scenarios

The standard should be validated against real browser/device execution, not a static mock-up alone.

1. **Open collaboration:** create or open a shared space with no preconfigured approval workflow. People can collaborate normally.
2. **Risk emerges:** a user attempts a consequential action. The system explains what is missing and introduces only the required controls.
3. **Shared TV:** a registered TV is trusted, but another household member picks up the remote. The system does not assume the account owner is operating it.
4. **Shared computer:** an authenticated browser session is open, but a different person is now at the keyboard. Protected decisions require operator verification.
5. **Cross-device approval:** an authorised person receives an approval request on a trusted personal device, verifies identity and authority, and explicitly approves.
6. **Unavailable approver:** the intended approver is unavailable. The system offers only explicitly authorised routing or delegation alternatives.
7. **Simple acknowledgement:** a positive message can be sent without imposing an unnecessary approval workflow.
8. **Same-browser evidence:** a decision made in the current browser creates the appropriate receipt.
9. **Revocation:** a lost device or session is revoked and cannot continue using prior trust.
10. **Policy override:** a user preference cannot disable a mandatory security check.
11. **Recovery:** interrupted or uncertain consequential execution is marked pending/unknown and is not automatically replayed.

## 7. Implementation sequence

1. Audit current extension setup, permissions, session handling, policy gate and receipt implementation.
2. Map existing features to this standard. Mark each as implemented, partial, missing or not applicable, with file/test evidence.
3. Define shared capability interfaces and settings schema before duplicating UI or state.
4. Add the Extension Setup page controls and policy-override visibility.
5. Implement or integrate identity, trusted-device and operator-verification hooks through UCASMA and the existing T4H trust stack.
6. Wire contextual authority, risk and consent checks into the execution boundary.
7. Add coordination routing, continuity and evidence integrations.
8. Test the acceptance scenarios on supported browser and device surfaces.
9. Build, test and produce a release receipt before claiming production readiness.

## 8. Scope boundary

This document establishes the shared extension standard and the setup-page model. It does not claim that all listed capabilities are implemented today. Existing repository functionality must be audited before implementation is assigned, and no new standalone service should be created where an existing T4H capability can be reused.
