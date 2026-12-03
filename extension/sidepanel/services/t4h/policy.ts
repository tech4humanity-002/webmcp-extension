/**
 * Build-time T4H policy. A normal build has no allowed origin or tools until
 * T4H_POLICY_ENABLED=true and an exact T4H_TRIAL_ORIGIN are supplied. The
 * enabled trial permits read-only flight lookup and browser-native AI tools.
 * These entries are deployment-owned; page annotations never grant authority.
 */
import { getBuiltinAiToolPolicy } from './builtin-ai-adapter.mjs';

export const T4H_POLICY_ENABLED = process.env.T4H_POLICY_ENABLED === 'true';
export const T4H_TRIAL_ORIGIN = process.env.T4H_TRIAL_ORIGIN || '';
export const T4H_SOURCE_REVISION = process.env.T4H_SOURCE_REVISION || 'UNPINNED';
export const T4H_ENVIRONMENT = T4H_TRIAL_ORIGIN ? 'TEST' : 'DEV';

export const T4H_ALLOWED_ORIGINS = Object.freeze(
  T4H_POLICY_ENABLED && T4H_TRIAL_ORIGIN ? [T4H_TRIAL_ORIGIN] : [],
);

function deepFreeze<T>(value: T): T {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.values(value as Record<string, unknown>).forEach((child) => deepFreeze(child));
    Object.freeze(value);
  }
  return value;
}

const getFlightsPolicy = {
  origin: T4H_TRIAL_ORIGIN,
  name: 'get_flights',
  risk: 'read-only' as const,
  inputSchema: {
    type: 'object',
    properties: { destination: { type: 'string' } },
    additionalProperties: false,
  },
  outputSchema: {
    type: 'object',
    properties: {
      flights: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            code: { type: 'string' },
            destination: { type: 'string' },
            price: { type: 'string' },
          },
          required: ['code', 'destination', 'price'],
          additionalProperties: false,
        },
      },
      authorization: { type: 'string' },
    },
    required: ['flights', 'authorization'],
    additionalProperties: false,
  },
};

const browserAiPolicy = T4H_POLICY_ENABLED && T4H_TRIAL_ORIGIN
  ? getBuiltinAiToolPolicy({ origin: T4H_TRIAL_ORIGIN })
  : [];

export const T4H_ALLOWED_TOOLS = Object.freeze(
  T4H_POLICY_ENABLED && T4H_TRIAL_ORIGIN
    ? [deepFreeze(getFlightsPolicy), ...browserAiPolicy.map((entry) => deepFreeze(entry))]
    : [],
);
