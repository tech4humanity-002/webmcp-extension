/**
 * Copyright 2026 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createSmokeSession, smokeSkipReason, type SmokeSessionContext } from './chromeHarness.js';
import { frame0ToolName, submitPromptInSidebar, waitForExecutedToolCount, SIDEBAR_POLLING } from './sidePanelHelpers.js';

const CHAT_ID = 't4h-browser-ai-policy';
const RECEIPT_STORAGE_KEY = 't4h.executionReceipts.v1';
const TOOL_NAME = 'browser_ai_summarize';
const INPUT_TEXT = 'A short local browser model fixture input.';

describe('Smoke — T4H browser-native AI tool policy', { skip: smokeSkipReason(), timeout: 90_000 }, () => {
  let session: SmokeSessionContext;

  before(async () => {
    session = await createSmokeSession({ dismissConsent: true, testPage: '/browser-ai-test', t4hPolicy: true });
  });

  after(async () => {
    await session?.close();
  });

  it('executes the browser AI adapter through exact-origin policy, validates output and destroys its session', async () => {
    const { server, page, sidebar } = session;
    server.enqueueReplies(
      {
        chatId: CHAT_ID,
        text: '',
        functionCalls: [{ id: 'browser-ai-1', name: frame0ToolName(TOOL_NAME), args: { text: INPUT_TEXT } }],
      },
      { chatId: CHAT_ID, text: 'The browser-native AI tool completed under T4H policy.' },
    );

    await submitPromptInSidebar(sidebar, `Summarise this: ${INPUT_TEXT}`);
    const executed = await waitForExecutedToolCount(page, 1);
    await sidebar.waitForFunction(
      (text) => document.body.innerText.includes(text),
      SIDEBAR_POLLING,
      'The browser-native AI tool completed under T4H policy.',
    );
    assert.deepEqual(executed, [{ name: TOOL_NAME, args: { text: INPUT_TEXT } }]);
    await page.waitForFunction(() => (window as unknown as { __aiSessionDestroyCount?: number }).__aiSessionDestroyCount === 1);

    const receipts = await sidebar.evaluate(async (key) => {
      const stored = await chrome.storage.local.get(key);
      return stored[key] as Array<Record<string, unknown>>;
    }, RECEIPT_STORAGE_KEY);
    const receipt = receipts.find((item) => item.toolName === TOOL_NAME);
    assert.ok(receipt, 'Expected a durable browser AI execution receipt');
    assert.equal(receipt.outcome, 'success');
    assert.equal(receipt.origin, new URL(server.baseUrl).origin);
    const policyDecision = receipt.policyDecision as { timeoutMs: number; maxOutputBytes: number };
    assert.equal(policyDecision.timeoutMs, 30_000);
    assert.equal(policyDecision.maxOutputBytes, 32_768);
    assert.equal(receipt.environment, 'TEST');
    assert.equal((receipt.resultSummary as { type: string }).type, 'json-string');
    assert.equal(JSON.stringify(receipt).includes(INPUT_TEXT), false, 'Receipt must not contain raw model input');
    assert.equal(JSON.stringify(receipt).includes('Smoke summary:'), false, 'Receipt must not contain generated model output');

    const toolResponse = server.chatRequests
      .flatMap((request) => request.toolResponses ?? [])
      .find((entry) => entry.functionResponse.name === frame0ToolName(TOOL_NAME));
    assert.ok(toolResponse, 'Expected the validated tool result to be returned to the model');
    assert.equal(typeof toolResponse.functionResponse.response.result, 'string');
    assert.equal(toolResponse.functionResponse.response.error, undefined);
  });
});
