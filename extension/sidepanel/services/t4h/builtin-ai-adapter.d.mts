export type T4HBuiltinAiToolPolicyEntry = {
  origin: string;
  name: string;
  risk: "read-only";
  timeoutMs: number;
  maxOutputBytes: number;
  inputSchema: Record<string, unknown>;
  outputSchema: Record<string, unknown>;
};

export function getBuiltinAiToolPolicy(options: { origin: string }): T4HBuiltinAiToolPolicyEntry[];
