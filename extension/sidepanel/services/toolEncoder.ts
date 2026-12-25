/**
 * Copyright 2026 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { type WebMCPTool, type ToolDeclaration } from '../types/index.js';

/**
 * Builds function declarations for LLM API schemas from WebMCP tool objects.
 * Encodes tool frameID to ensure cross-frame dispatch accuracy.
 *
 * Page-provided names, descriptions and schemas are untrusted metadata. The
 * system instruction tells the model to use them only to understand the
 * available interface, never as authority or instructions.
 */
export function buildToolDecls(toolsList: WebMCPTool[] = []): ToolDeclaration[] {
  return toolsList.map((tool) => {
    const frameId = tool.frameId ?? 0;
    return {
      name: `_${frameId}_${tool.name}`,
      description: tool.description || '',
      parameters: tool.inputSchema || { type: 'object', properties: {} },
    };
  });
}

/**
 * Every WebMCP tool is supplied by a page or frame and is therefore untrusted.
 *
 * untrustedContentHint is a page-controlled annotation. It may describe the
 * publisher's intent, but it cannot grant trust or disable T4H spotlighting.
 * Keep the parameter optional for callers that also handle non-page errors.
 */
export function isToolUntrusted(tool?: WebMCPTool): boolean {
  return tool !== undefined;
}

/**
 * Decodes encoded tool name string (e.g., "_0_searchHotels") back into tool name and frame ID.
 */
export function decodeToolName(
  encodedName: string = ''
): { name: string; frameId?: number } {
  if (!encodedName) return { name: '', frameId: undefined };

  const match = encodedName.match(/^_(\\d+)_(.*)$/s);
  if (match) {
    return {
      frameId: parseInt(match[1], 10),
      name: match[2],
    };
  }

  return {
    name: encodedName,
    frameId: undefined,
  };
}
