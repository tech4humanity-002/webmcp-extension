const CAPABILITIES = Object.freeze({
  language_detector: Object.freeze({
    id: "language_detector", api: "LanguageDetector", stage: "stable", method: "detect",
    output: "language-detection", requiredOptions: []
  }),
  translator: Object.freeze({
    id: "translator", api: "Translator", stage: "stable", method: "translate",
    output: "text", requiredOptions: ["sourceLanguage", "targetLanguage"]
  }),
  summarizer: Object.freeze({
    id: "summarizer", api: "Summarizer", stage: "stable", method: "summarize",
    output: "text", requiredOptions: []
  }),
  writer: Object.freeze({
    id: "writer", api: "Writer", stage: "developer-trial", method: "write",
    output: "text", requiredOptions: []
  }),
  rewriter: Object.freeze({
    id: "rewriter", api: "Rewriter", stage: "developer-trial", method: "rewrite",
    output: "text", requiredOptions: []
  }),
  prompt: Object.freeze({
    id: "prompt", api: "LanguageModel", stage: "stable", method: "prompt",
    output: "text", requiredOptions: []
  }),
  proofreader: Object.freeze({
    id: "proofreader", api: "Proofreader", stage: "origin-trial", method: "proofread",
    output: "proofread", requiredOptions: []
  })
});

const MAX_INPUT_CHARS = 50_000;
const MAX_OUTPUT_CHARS = 100_000;
const AVAILABILITY = new Set(["unavailable", "downloadable", "downloading", "available"]);

const OPTION_KEYS = Object.freeze({
  language_detector: ["expectedInputLanguages"],
  translator: ["sourceLanguage", "targetLanguage"],
  summarizer: ["type", "format", "length", "preference", "sharedContext", "expectedInputLanguages", "expectedContextLanguages", "outputLanguage", "context"],
  writer: ["tone", "format", "length", "sharedContext", "expectedInputLanguages", "expectedContextLanguages", "outputLanguage", "context"],
  rewriter: ["tone", "format", "length", "sharedContext", "expectedInputLanguages", "expectedContextLanguages", "outputLanguage", "context"],
  prompt: ["samplingMode", "expectedInputs", "expectedOutputs"],
  proofreader: ["expectedInputLanguages"]
});

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function validLanguageList(value) {
  return Array.isArray(value) && value.length <= 10 && value.every(item => typeof item === "string" && item.length >= 2 && item.length <= 40);
}

function validPromptExpectations(value) {
  return Array.isArray(value) && value.length <= 5 && value.every(item =>
    isRecord(item) && item.type === "text" &&
    (item.languages === undefined || (Array.isArray(item.languages) && item.languages.length <= 10 && item.languages.every(language => typeof language === "string" && language.length >= 2 && language.length <= 10))) &&
    Object.keys(item).every(key => key === "type" || key === "languages")
  );
}

function validateApiOptions(definition, options) {
  if (!isRecord(options)) return "options-invalid";
  const allowed = new Set(OPTION_KEYS[definition.id] ?? []);
  const unsupported = Object.keys(options).find(key => !allowed.has(key));
  if (unsupported) return "unsupported-option:" + unsupported;
  for (const key of ["sharedContext", "context"]) {
    if (options[key] !== undefined && (typeof options[key] !== "string" || options[key].length > 4_000)) return "option-invalid:" + key;
  }
  for (const key of ["expectedInputLanguages", "expectedContextLanguages"]) {
    if (options[key] !== undefined && !validLanguageList(options[key])) return "option-invalid:" + key;
  }
  if (options.outputLanguage !== undefined && (typeof options.outputLanguage !== "string" || options.outputLanguage.length < 2 || options.outputLanguage.length > 40)) return "option-invalid:outputLanguage";
  const enumsByCapability = {
    summarizer: {
      type: ["key-points", "tldr", "teaser", "headline"],
      format: ["markdown", "plain-text"],
      length: ["short", "medium", "long"],
      preference: ["auto", "speed", "capability"]
    },
    writer: {
      tone: ["formal", "neutral", "casual"],
      format: ["markdown", "plain-text"],
      length: ["short", "medium", "long"]
    },
    rewriter: {
      tone: ["as-is", "more-formal", "more-casual"],
      format: ["as-is", "markdown", "plain-text"],
      length: ["as-is", "shorter", "longer"]
    },
    prompt: {
      samplingMode: ["most-predictable", "predictable", "slightly-predictable", "balanced", "slightly-creative", "creative", "most-creative"]
    }
  };
  for (const [key, allowedValues] of Object.entries(enumsByCapability[definition.id] ?? {})) {
    if (options[key] !== undefined && !allowedValues.includes(options[key])) return "option-invalid:" + key;
  }
  for (const key of ["expectedInputs", "expectedOutputs"]) {
    if (options[key] !== undefined && !validPromptExpectations(options[key])) return "option-invalid:" + key;
  }
  for (const key of ["sourceLanguage", "targetLanguage"]) {
    if (options[key] !== undefined && (typeof options[key] !== "string" || options[key].length < 2 || options[key].length > 40)) return "option-invalid:" + key;
  }
  return null;
}

function errorName(error) {
  return typeof error?.name === "string" && /^[A-Za-z][A-Za-z0-9]{0,60}$/.test(error.name)
    ? error.name
    : "OperationError";
}

function contextFor(scope) {
  return scope?.chrome?.runtime?.id ? "extension" : "web";
}

function apiFor(scope, definition) {
  try { return scope?.[definition.api] ?? null; } catch { return null; }
}

function validLanguageResults(value) {
  return Array.isArray(value) && value.length <= 50 && value.every(item =>
    isRecord(item) &&
    typeof item.detectedLanguage === "string" && item.detectedLanguage.length <= 40 &&
    typeof item.confidence === "number" && Number.isFinite(item.confidence) &&
    item.confidence >= 0 && item.confidence <= 1
  );
}

function validProofreadResult(value) {
  return isRecord(value) &&
    typeof value.correctedInput === "string" && value.correctedInput.length <= MAX_OUTPUT_CHARS &&
    Array.isArray(value.corrections) && value.corrections.length <= 2_000 &&
    value.corrections.every(item => isRecord(item) &&
      Number.isSafeInteger(item.startIndex) && item.startIndex >= 0 &&
      Number.isSafeInteger(item.endIndex) && item.endIndex >= item.startIndex &&
      typeof item.correction === "string" && item.correction.length <= 2_000
    );
}

function validateOutput(definition, value) {
  if (definition.output === "language-detection") return validLanguageResults(value);
  if (definition.output === "proofread") return validProofreadResult(value);
  return typeof value === "string" && value.length <= MAX_OUTPUT_CHARS;
}

function availabilityOptions(definition, options) {
  const result = { ...options };
  delete result.context;
  delete result.sharedContext;
  delete result.signal;
  delete result.monitor;
  return result;
}

function createOptions(definition, options, signal, onProgress) {
  const result = { ...options, signal };
  delete result.context;
  delete result.signal;
  delete result.monitor;
  if (typeof onProgress === "function") {
    result.monitor = monitor => {
      if (typeof monitor?.addEventListener !== "function") return;
      monitor.addEventListener("downloadprogress", event => {
        onProgress({
          loaded: Number.isFinite(event?.loaded) ? event.loaded : null,
          total: Number.isFinite(event?.total) ? event.total : null
        });
      });
    };
  }
  return result;
}

function methodOptions(definition, options, signal) {
  const result = { signal };
  if (typeof options.context === "string" && ["summarizer", "writer", "rewriter"].includes(definition.id)) {
    result.context = options.context;
  }
  return result;
}

async function settleWithin(promise, timeoutMs, signal) {
  let timer;
  let abortHandler;
  const races = [Promise.resolve(promise).then(value => ({ value }), error => ({ error }))];
  races.push(new Promise(resolve => {
    timer = setTimeout(() => resolve({ timedOut: true }), timeoutMs);
  }));
  if (signal) {
    races.push(new Promise(resolve => {
      if (signal.aborted) return resolve({ aborted: true });
      abortHandler = () => resolve({ aborted: true });
      signal.addEventListener("abort", abortHandler, { once: true });
    }));
  }
  try {
    return await Promise.race(races);
  } finally {
    clearTimeout(timer);
    if (abortHandler) signal.removeEventListener("abort", abortHandler);
  }
}

/** Explicit user-gesture path for downloading/warming a browser-managed model. */
export async function prepareBuiltinAiCapability({ capability, options = {}, scope = globalThis, signal, onProgress } = {}) {
  const definition = CAPABILITIES[capability];
  if (!definition) return { status: "blocked", reason: "unknown-capability" };
  const optionError = validateApiOptions(definition, options);
  if (optionError) return { status: "blocked", capability, reason: optionError };
  if (definition.requiredOptions.some(key => typeof options[key] !== "string" || !options[key])) {
    return { status: "blocked", capability, reason: "required-options-missing" };
  }
  if (signal?.aborted) return { status: "cancelled", capability, reason: "caller-aborted" };
  if (scope?.navigator?.userActivation?.isActive !== true) {
    return { status: "blocked", capability, reason: "user-activation-required" };
  }
  const api = apiFor(scope, definition);
  if (!api || typeof api.create !== "function") {
    return { status: "unavailable", capability, api: definition.api, stage: definition.stage, reason: "api-not-present-or-incomplete" };
  }

  // Invoke create before the first await so the browser can observe the click's transient activation.
  let createPromise;
  try {
    createPromise = api.create(createOptions(definition, options, signal, onProgress));
  } catch (error) {
    return { status: "failed", capability, api: definition.api, stage: definition.stage, reason: errorName(error) };
  }
  let session;
  let cleanupError;
  try {
    session = await createPromise;
    if (!session || typeof session.destroy !== "function") {
      throw Object.assign(new Error("Model session destroy lifecycle unavailable"), { name: "NotSupportedError" });
    }
  } catch (error) {
    return { status: signal?.aborted || errorName(error) === "AbortError" ? "cancelled" : "failed", capability, api: definition.api, stage: definition.stage, reason: errorName(error) };
  } finally {
    if (session && typeof session.destroy === "function") {
      try { await session.destroy(); } catch (error) { cleanupError = error; }
    }
  }
  if (cleanupError) return { status: "partial", capability, api: definition.api, stage: definition.stage, availability: "prepared", reason: "session-cleanup-failed" };
  return { status: "ready", capability, api: definition.api, stage: definition.stage, availability: "prepared", cleanup: "destroyed" };
}

export function getBuiltinAiCapabilityDefinitions() {
  return Object.values(CAPABILITIES).map(item => ({ ...item }));
}

/**
 * Feature and model availability inspection. Never creates a model session or downloads a model.
 * Translator availability requires a source/target language pair.
 */
export async function inspectBuiltinAiCapabilities({ scope = globalThis, optionsByCapability = {}, timeoutMs = 10_000 } = {}) {
  const context = contextFor(scope);
  const boundedTimeout = Number.isSafeInteger(timeoutMs) && timeoutMs >= 100 && timeoutMs <= 10_000 ? timeoutMs : 10_000;
  const optionsMap = isRecord(optionsByCapability) ? optionsByCapability : {};
  const results = await Promise.all(Object.values(CAPABILITIES).map(async definition => {
    const api = apiFor(scope, definition);
    const featureDetected = Boolean(api && typeof api.create === "function");
    const item = {
      id: definition.id,
      api: definition.api,
      stage: definition.stage,
      context,
      featureDetected,
      availability: "not-checked"
    };
    if (!featureDetected) {
      item.reason = "api-not-present";
    } else if (typeof api.availability !== "function") {
      item.availability = "unknown";
      item.reason = "availability-method-missing";
    } else {
      const options = optionsMap[definition.id] ?? {};
      const optionError = validateApiOptions(definition, options);
      if (optionError) {
        item.availability = "invalid-options";
        item.reason = optionError;
      } else if (definition.requiredOptions.some(key => typeof options[key] !== "string" || !options[key])) {
        item.availability = "requires-options";
        item.reason = "availability-options-required";
      } else {
        let availabilityPromise;
        try { availabilityPromise = api.availability(availabilityOptions(definition, options)); }
        catch (error) {
          item.availability = "failed";
          item.reason = errorName(error);
          return item;
        }
        const outcome = await settleWithin(availabilityPromise, boundedTimeout);
        if (outcome.timedOut) {
          item.availability = "timeout";
          item.reason = "availability-timeout";
        } else if (outcome.error) {
          item.availability = "failed";
          item.reason = errorName(outcome.error);
        } else {
          item.availability = AVAILABILITY.has(outcome.value) ? outcome.value : "unknown";
          if (item.availability === "unknown") item.reason = "availability-response-unrecognised";
        }
      }
    }
    return item;
  }));
  return { context, capabilities: results };
}

/**
 * Execute one explicitly requested browser-native AI task. Each call gets a fresh session,
 * receives cancellation, validates its result and destroys the session before returning.
 * No cloud or polyfill fallback is attempted.
 */
export async function runBuiltinAiTask({
  capability,
  input,
  options = {},
  scope = globalThis,
  signal,
  onProgress,
  maxInputChars = MAX_INPUT_CHARS,
  availabilityTimeoutMs = 10_000
} = {}) {
  const definition = CAPABILITIES[capability];
  if (!definition) return { status: "blocked", reason: "unknown-capability" };
  const inputLimit = Number.isSafeInteger(maxInputChars) && maxInputChars >= 1 && maxInputChars <= MAX_INPUT_CHARS ? maxInputChars : MAX_INPUT_CHARS;
  if (typeof input !== "string" || input.length === 0 || input.length > inputLimit) {
    return { status: "blocked", capability, reason: "input-invalid-or-too-large" };
  }
  const optionError = validateApiOptions(definition, options);
  if (optionError) return { status: "blocked", capability, reason: optionError };
  if (definition.requiredOptions.some(key => typeof options[key] !== "string" || !options[key])) {
    return { status: "blocked", capability, reason: "required-options-missing" };
  }
  if (signal?.aborted) return { status: "cancelled", capability, reason: "caller-aborted" };

  const api = apiFor(scope, definition);
  if (!api || typeof api.create !== "function" || typeof api.availability !== "function") {
    return { status: "unavailable", capability, api: definition.api, stage: definition.stage, reason: "api-not-present-or-incomplete" };
  }

  const boundedAvailabilityTimeout = Number.isSafeInteger(availabilityTimeoutMs) && availabilityTimeoutMs >= 100 && availabilityTimeoutMs <= 10_000 ? availabilityTimeoutMs : 10_000;
  let availabilityPromise;
  try { availabilityPromise = api.availability(availabilityOptions(definition, options)); }
  catch (error) { return { status: "failed", capability, api: definition.api, stage: definition.stage, reason: errorName(error) }; }
  const availabilityOutcome = await settleWithin(availabilityPromise, boundedAvailabilityTimeout, signal);
  if (availabilityOutcome.aborted) return { status: "cancelled", capability, api: definition.api, stage: definition.stage, reason: "caller-aborted" };
  if (availabilityOutcome.timedOut) return { status: "partial", capability, api: definition.api, stage: definition.stage, availability: "timeout", reason: "availability-timeout" };
  if (availabilityOutcome.error) return { status: signal?.aborted ? "cancelled" : "failed", capability, api: definition.api, stage: definition.stage, reason: errorName(availabilityOutcome.error) };
  const availability = availabilityOutcome.value;
  if (!AVAILABILITY.has(availability)) {
    return { status: "partial", capability, api: definition.api, stage: definition.stage, availability: "unknown", reason: "availability-response-unrecognised" };
  }
  if (availability === "unavailable") {
    return { status: "unavailable", capability, api: definition.api, stage: definition.stage, availability };
  }
  if (availability === "downloadable" || availability === "downloading") {
    return { status: "blocked", capability, api: definition.api, stage: definition.stage, availability, reason: "model-preparation-required" };
  }
  if (signal?.aborted) return { status: "cancelled", capability, api: definition.api, stage: definition.stage, availability, reason: "caller-aborted" };

  let session;
  let value;
  let executionError;
  let cleanupError;
  try {
    session = await api.create(createOptions(definition, options, signal, onProgress));
    if (!session || typeof session.destroy !== "function" || typeof session[definition.method] !== "function") {
      throw Object.assign(new Error("Required model method or destroy lifecycle unavailable"), { name: "NotSupportedError" });
    }
    value = await session[definition.method](input, methodOptions(definition, options, signal));
    if (!validateOutput(definition, value)) {
      throw Object.assign(new Error("Model result did not match the capability output contract"), { name: "DataError" });
    }
  } catch (error) {
    executionError = error;
  } finally {
    if (session && typeof session.destroy === "function") {
      try { await session.destroy(); } catch (error) { cleanupError = error; }
    }
  }

  if (executionError) {
    return {
      status: signal?.aborted || errorName(executionError) === "AbortError" ? "cancelled" : "failed",
      capability, api: definition.api, stage: definition.stage, availability,
      reason: errorName(executionError),
      ...(cleanupError ? { cleanup: "failed" } : {})
    };
  }
  if (cleanupError) {
    return { status: "partial", capability, api: definition.api, stage: definition.stage, availability, value, reason: "session-cleanup-failed" };
  }
  return { status: "success", capability, api: definition.api, stage: definition.stage, availability, value, cleanup: "destroyed" };
}

const STATUS_VALUES = ["success", "unavailable", "blocked", "failed", "cancelled", "partial"];
const OUTPUT_PROPERTIES = Object.freeze({
  status: { type: "string", enum: STATUS_VALUES },
  capability: { type: "string" },
  api: { type: "string" },
  stage: { type: "string" },
  availability: { type: "string" },
  reason: { type: "string" },
  cleanup: { type: "string" }
});

const LANGUAGE_OPTIONS = {
  expectedInputLanguages: { type: "array", maxItems: 10, items: { type: "string", minLength: 2, maxLength: 40 } }
};
const SHARED_TEXT_OPTIONS = {
  sharedContext: { type: "string", maxLength: 4_000 },
  expectedInputLanguages: LANGUAGE_OPTIONS.expectedInputLanguages,
  expectedContextLanguages: LANGUAGE_OPTIONS.expectedInputLanguages,
  outputLanguage: { type: "string", minLength: 2, maxLength: 40 }
};
function textInputSchema(extra = {}, optionsSchema = {}, requiredExtra = []) {
  return {
    type: "object",
    properties: {
      text: { type: "string", minLength: 1, maxLength: MAX_INPUT_CHARS },
      ...extra,
      ...(Object.keys(optionsSchema).length ? { options: { type: "object", properties: optionsSchema, additionalProperties: false } } : {})
    },
    required: ["text", ...requiredExtra],
    additionalProperties: false
  };
}

const TOOL_SPECS = Object.freeze({
  language_detector: Object.freeze({ name: "browser_ai_detect_language", inputSchema: textInputSchema({}, LANGUAGE_OPTIONS), outputValueSchema: {
    type: "array", maxItems: 50, items: { type: "object", properties: { detectedLanguage: { type: "string" }, confidence: { type: "number", minimum: 0, maximum: 1 } }, required: ["detectedLanguage", "confidence"], additionalProperties: false }
  } }),
  translator: Object.freeze({ name: "browser_ai_translate", inputSchema: textInputSchema({
    sourceLanguage: { type: "string", minLength: 2, maxLength: 40 }, targetLanguage: { type: "string", minLength: 2, maxLength: 40 }
  }, {}, ["sourceLanguage", "targetLanguage"]), outputValueSchema: { type: "string", maxLength: MAX_OUTPUT_CHARS } }),
  summarizer: Object.freeze({ name: "browser_ai_summarize", inputSchema: textInputSchema({ context: { type: "string", maxLength: 4_000 } }, {
    type: { type: "string", enum: ["key-points", "tldr", "teaser", "headline"] },
    format: { type: "string", enum: ["markdown", "plain-text"] },
    length: { type: "string", enum: ["short", "medium", "long"] },
    preference: { type: "string", enum: ["auto", "speed", "capability"] },
    ...SHARED_TEXT_OPTIONS
  }), outputValueSchema: { type: "string", maxLength: MAX_OUTPUT_CHARS } }),
  writer: Object.freeze({ name: "browser_ai_write", inputSchema: textInputSchema({ context: { type: "string", maxLength: 4_000 } }, {
    tone: { type: "string", enum: ["formal", "neutral", "casual"] },
    format: { type: "string", enum: ["markdown", "plain-text"] },
    length: { type: "string", enum: ["short", "medium", "long"] },
    ...SHARED_TEXT_OPTIONS
  }), outputValueSchema: { type: "string", maxLength: MAX_OUTPUT_CHARS } }),
  rewriter: Object.freeze({ name: "browser_ai_rewrite", inputSchema: textInputSchema({ context: { type: "string", maxLength: 4_000 } }, {
    tone: { type: "string", enum: ["as-is", "more-formal", "more-casual"] },
    format: { type: "string", enum: ["as-is", "markdown", "plain-text"] },
    length: { type: "string", enum: ["as-is", "shorter", "longer"] },
    ...SHARED_TEXT_OPTIONS
  }), outputValueSchema: { type: "string", maxLength: MAX_OUTPUT_CHARS } }),
  prompt: Object.freeze({ name: "browser_ai_prompt", inputSchema: textInputSchema({}, {
    samplingMode: { type: "string", enum: ["most-predictable", "predictable", "slightly-predictable", "balanced", "slightly-creative", "creative", "most-creative"] },
    expectedInputs: { type: "array", maxItems: 5, items: { type: "object", properties: { type: { const: "text" }, languages: { type: "array", maxItems: 10, items: { type: "string", minLength: 2, maxLength: 10 } } }, required: ["type"], additionalProperties: false } },
    expectedOutputs: { type: "array", maxItems: 5, items: { type: "object", properties: { type: { const: "text" }, languages: { type: "array", maxItems: 10, items: { type: "string", minLength: 2, maxLength: 10 } } }, required: ["type"], additionalProperties: false } }
  }), outputValueSchema: { type: "string", maxLength: MAX_OUTPUT_CHARS } }),
  proofreader: Object.freeze({ name: "browser_ai_proofread", inputSchema: textInputSchema({}, LANGUAGE_OPTIONS), outputValueSchema: {
    type: "object", properties: {
      correctedInput: { type: "string", maxLength: MAX_OUTPUT_CHARS },
      corrections: { type: "array", maxItems: 2000, items: { type: "object", properties: { startIndex: { type: "integer", minimum: 0 }, endIndex: { type: "integer", minimum: 0 }, correction: { type: "string" } }, required: ["startIndex", "endIndex", "correction"], additionalProperties: true } }
    }, required: ["correctedInput", "corrections"], additionalProperties: true
  } })
});

function outputSchemaFor(valueSchema) {
  return {
    type: "object",
    properties: { ...OUTPUT_PROPERTIES, value: valueSchema },
    required: ["status", "capability", "api", "stage"],
    anyOf: [
      { type: "object", properties: { status: { const: "success" } }, required: ["value"], additionalProperties: true },
      { type: "object", properties: { status: { enum: STATUS_VALUES.filter(value => value !== "success") } }, additionalProperties: true }
    ],
    additionalProperties: false
  };
}

function cloneJson(value) {
  return JSON.parse(JSON.stringify(value));
}

/**
 * Generate the deployment-owned static allowlist entries for one exact origin.
 * The caller must commit/use this output as policy and separately allow the same origin.
 */
export function getBuiltinAiToolPolicy({ origin } = {}) {
  if (typeof origin !== "string" || !origin || origin.includes("*")) {
    throw new TypeError("An exact HTTPS or localhost origin is required");
  }
  let parsed;
  try { parsed = new URL(origin); } catch { throw new TypeError("Origin is invalid"); }
  const localHttp = parsed.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(parsed.hostname);
  if (parsed.origin !== origin || (parsed.protocol !== "https:" && !localHttp)) {
    throw new TypeError("Origin must be an exact HTTPS origin or localhost development origin");
  }
  return Object.entries(TOOL_SPECS).map(([capability, spec]) => ({
    origin,
    name: spec.name,
    risk: "read-only",
    timeoutMs: 30_000,
    maxOutputBytes: 32_768,
    inputSchema: cloneJson(spec.inputSchema),
    outputSchema: cloneJson(outputSchemaFor(spec.outputValueSchema))
  }));
}

function optionsForTool(capability, input) {
  const options = isRecord(input.options) ? { ...input.options } : {};
  if (capability === "translator") {
    options.sourceLanguage = input.sourceLanguage;
    options.targetLanguage = input.targetLanguage;
  }
  if (typeof input.context === "string") options.context = input.context;
  return options;
}

/** Register seven browser-native AI operations as read-only WebMCP tools. */
export async function registerBuiltinAiTools({ documentRef = globalThis.document, scope = globalThis, signal } = {}) {
  const context = documentRef?.modelContext;
  if (!context || typeof context.registerTool !== "function") {
    return { status: "unavailable", reason: "webmcp-registerTool-unavailable", registered: [] };
  }
  const registrationController = new AbortController();
  const abortRegistration = () => registrationController.abort();
  if (signal?.aborted) return { status: "cancelled", reason: "registration-aborted", registered: [] };
  signal?.addEventListener("abort", abortRegistration, { once: true });
  const tools = Object.entries(TOOL_SPECS).map(([capability, spec]) => {
    const definition = CAPABILITIES[capability];
    return {
      name: spec.name,
      description: `Runs the browser-native ${definition.api} API locally when available. Explicitly invoked only. Returns a draft/result and does not mutate the page or send content to a cloud provider. API stage: ${definition.stage}.`,
      inputSchema: cloneJson(spec.inputSchema),
      outputSchema: cloneJson(outputSchemaFor(spec.outputValueSchema)),
      annotations: { readOnlyHint: true, untrustedContentHint: true },
      execute: async (input, execution = {}) => {
        const result = await runBuiltinAiTask({
          capability,
          input: input?.text,
          options: optionsForTool(capability, input ?? {}),
          scope,
          signal: execution.signal ?? signal
        });
        return {
          ...result,
          capability: result.capability ?? capability,
          api: result.api ?? definition.api,
          stage: result.stage ?? definition.stage
        };
      }
    };
  });
  const registered = [];
  try {
    for (const tool of tools) {
      if (signal?.aborted) return { status: "cancelled", reason: "registration-aborted", registered };
      await context.registerTool(tool, { signal: registrationController.signal });
      registered.push(tool.name);
    }
  } catch (error) {
    registrationController.abort();
    return { status: signal?.aborted || errorName(error) === "AbortError" ? "cancelled" : "failed", reason: errorName(error), registered: [] };
  } finally {
    signal?.removeEventListener("abort", abortRegistration);
  }
  return { status: "registered", registered };
}
