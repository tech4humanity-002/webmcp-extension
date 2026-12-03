import test from 'node:test';
import assert from 'node:assert/strict';
import { executeThroughT4HPolicy, matchT4HPolicy, type T4HExecutionReceipt } from '../../extension/sidepanel/services/t4h/chrome-agent-gate.mjs';

const origin = 'https://trial.example';
const schema = {
  type: 'object',
  properties: { query: { type: 'string', minLength: 1, maxLength: 30 } },
  required: ['query'],
  additionalProperties: false,
};
const outputSchema = {
  type: 'object',
  properties: {
    matches: { type: 'number' },
    token: { type: 'string' },
    authorization: { type: 'string' },
  },
  required: ['matches'],
  additionalProperties: true,
};
const tool = { name: 'search_catalog', description: 'Search catalogue', inputSchema: schema, outputSchema, readOnlyHint: true };
const policy = [{ origin, name: tool.name, risk: 'read-only', inputSchema: schema, outputSchema }];
const allowed = [origin];
const base = {
  tool,
  input: { query: 'shoes' },
  origin,
  expectedOrigin: origin,
  allowedOrigins: allowed,
  policy,
  tabId: 7,
  executeTabTool: async () => ({ matches: 2, token: 'must-not-leak' }),
  onBeforeDispatch: async () => {},
  sourceRevision: 'test-revision',
  environment: 'TEST',
};

test('exact deployment policy dispatches read-only tool and emits redacted receipt', async () => {
  let pending: T4HExecutionReceipt | undefined;
  let changedTab = 0;
  const result = await executeThroughT4HPolicy({
    ...base,
    onBeforeDispatch: async (receipt) => { pending = receipt; },
    onTabChanged: (tabId) => { changedTab = tabId; },
    executeTabTool: async (_name, _input, _frame, _tab, options) => {
      options?.onTabChanged?.(9);
      return { matches: 2, token: 'must-not-leak' };
    },
  });
  assert.equal(result.outcome, 'success');
  assert.equal(result.evidence.dispatched, true);
  assert.equal(result.evidence.tabId, 7);
  assert.equal(changedTab, 9);
  assert.ok(pending);
  assert.equal(pending.outcome, 'unknown');
  assert.equal(pending.errorCode, 'dispatch-started');
  assert.equal(result.receipt.outcome, 'success');
  assert.equal(result.receipt.sourceRevision, 'test-revision');
  assert.equal((result.receipt.resultSummary as { type: string }).type, 'object');
  assert.equal(JSON.stringify(result.receipt).includes('must-not-leak'), false);
});

test('page readOnlyHint cannot authorise a tool missing from deployment policy', async () => {
  let dispatched = false;
  const result = await executeThroughT4HPolicy({
    ...base,
    policy: [],
    executeTabTool: async () => { dispatched = true; return {}; },
  });
  assert.equal(result.outcome, 'denied');
  assert.equal(result.reason, 'tool-not-allowlisted');
  assert.equal(result.evidence.dispatched, false);
  assert.equal(dispatched, false);
});

test('origin drift, unapproved iframe and schema drift all fail before dispatch', async () => {
  let dispatched = false;
  const originDrift = await executeThroughT4HPolicy({ ...base, expectedOrigin: 'https://other.example', executeTabTool: async () => { dispatched = true; return {}; } });
  const iframe = await executeThroughT4HPolicy({ ...base, frameId: 4, executeTabTool: async () => { dispatched = true; return {}; } });
  const schemaDrift = await executeThroughT4HPolicy({ ...base, tool: { ...tool, inputSchema: { type: 'object' } }, executeTabTool: async () => { dispatched = true; return {}; } });
  assert.equal(originDrift.reason, 'page-origin-changed');
  assert.equal(iframe.reason, 'frame-origin-not-independently-verified');
  assert.equal(schemaDrift.reason, 'tool-schema-drift');
  assert.equal(dispatched, false);
});

test('provider outputSchema drift is denied before dispatch', async () => {
  let dispatched = false;
  const result = await executeThroughT4HPolicy({
    ...base,
    tool: { ...tool, outputSchema: { type: 'string' } },
    executeTabTool: async () => { dispatched = true; return {}; },
  });
  assert.equal(result.outcome, 'denied');
  assert.equal(result.reason, 'tool-output-schema-drift');
  assert.equal(dispatched, false);
});

test('older Chrome without provider outputSchema falls back to deployment policy', async () => {
  const result = await executeThroughT4HPolicy({
    ...base,
    tool: { ...tool, outputSchema: undefined },
    executeTabTool: async () => ({ matches: 3 }),
  });
  assert.equal(result.outcome, 'success');
  assert.deepEqual(result.value, { matches: 3 });
});

test('missing or invalid deployment outputSchema denies before dispatch', async () => {
  let dispatched = false;
  const missing = await executeThroughT4HPolicy({
    ...base,
    policy: [{ origin, name: tool.name, risk: 'read-only', inputSchema: schema }],
    executeTabTool: async () => { dispatched = true; return {}; },
  });
  const invalid = await executeThroughT4HPolicy({
    ...base,
    policy: [{ ...policy[0], outputSchema: { type: 'object', unknownKeyword: true } }],
    executeTabTool: async () => { dispatched = true; return {}; },
  });
  assert.equal(missing.reason, 'output-schema-policy-required');
  assert.equal(invalid.reason, 'output-schema-policy-invalid');
  assert.equal(dispatched, false);
});

test('invalid tool output is failed after dispatch and is not returned to the model', async () => {
  const result = await executeThroughT4HPolicy({
    ...base,
    executeTabTool: async () => ({ matches: 'two', token: 'secret' }),
  });
  assert.equal(result.outcome, 'failed');
  assert.equal(result.reason, 'output-schema-invalid');
  assert.equal(result.value, undefined);
  assert.equal(result.evidence.dispatched, true);
  assert.equal(result.receipt.outcome, 'failed');
  assert.equal(result.receipt.resultSummary, null);
});

test('invalid per-tool timeout and output limits are denied before dispatch', async () => {
  let dispatched = false;
  const invalidTimeout = await executeThroughT4HPolicy({
    ...base,
    policy: [{ ...policy[0], timeoutMs: 30_001 }],
    executeTabTool: async () => { dispatched = true; return { matches: 1 }; },
  });
  const invalidOutputLimit = await executeThroughT4HPolicy({
    ...base,
    policy: [{ ...policy[0], maxOutputBytes: 32_769 }],
    executeTabTool: async () => { dispatched = true; return { matches: 1 }; },
  });
  assert.equal(invalidTimeout.reason, 'tool-timeout-policy-invalid');
  assert.equal(invalidOutputLimit.reason, 'tool-output-limit-policy-invalid');
  assert.equal(dispatched, false);
});

test('deployment timeout bounds a slow read-only tool', async () => {
  const result = await executeThroughT4HPolicy({
    ...base,
    policy: [{ ...policy[0], timeoutMs: 5, maxOutputBytes: 1024 }],
    executeTabTool: async () => new Promise(() => {}),
  });
  assert.equal(result.outcome, 'timeout');
  assert.equal(result.receipt.policyDecision.timeoutMs, 5);
  assert.equal(result.receipt.policyDecision.maxOutputBytes, 1024);
});

test('receipt persistence failure blocks dispatch', async () => {
  let dispatched = false;
  const result = await executeThroughT4HPolicy({
    ...base,
    onBeforeDispatch: async () => { throw new Error('storage unavailable'); },
    executeTabTool: async () => { dispatched = true; return {}; },
  });
  assert.equal(result.outcome, 'denied');
  assert.equal(result.reason, 'receipt-ledger-unavailable');
  assert.equal(dispatched, false);
});

test('invalid arguments are rejected before dispatch', async () => {
  let dispatched = false;
  const result = await executeThroughT4HPolicy({
    ...base,
    input: { query: 'x'.repeat(31) },
    executeTabTool: async () => { dispatched = true; return {}; },
  });
  assert.equal(result.outcome, 'denied');
  assert.equal(result.reason, 'input-schema-invalid');
  assert.equal(dispatched, false);
});

test('policy comparison is exact and ignores page annotations', () => {
  assert.equal(matchT4HPolicy({ origin, tool, policy }).allowed, true);
  assert.equal(matchT4HPolicy({ origin, tool: { ...tool, readOnlyHint: false }, policy }).allowed, true);
  assert.equal(matchT4HPolicy({ origin: 'https://other.example', tool, policy }).allowed, false);
});


test('a timed-out page handler is recorded as uncertain and marked as dispatched', async () => {
  const result = await executeThroughT4HPolicy({
    ...base,
    timeoutMs: 5,
    executeTabTool: async () => new Promise(() => {}),
  });
  assert.equal(result.outcome, 'timeout');
  assert.equal(result.reason, 'execution-timeout');
  assert.equal(result.evidence.dispatched, true);
  assert.equal(result.receipt.outcome, 'timeout');
});


test('JSON-serialized Chrome results redact sensitive fields before returning and recording a receipt', async () => {
  const result = await executeThroughT4HPolicy({
    ...base,
    executeTabTool: async () => JSON.stringify({ authorization: 'private', matches: 2 }),
  });
  assert.equal(result.outcome, 'success');
  assert.equal(result.value, JSON.stringify({ authorization: '[REDACTED]', matches: 2 }));
  assert.equal((result.receipt.resultSummary as { type: string }).type, 'json-string');
  assert.deepEqual((result.receipt.resultSummary as { keys: string[] }).keys, ['authorization', 'matches']);
  assert.equal(JSON.stringify(result.receipt).includes('private'), false);
});
