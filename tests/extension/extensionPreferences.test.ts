import test from 'node:test';
import assert from 'node:assert/strict';

import {
  DEFAULT_EXTENSION_PREFERENCES,
  loadExtensionPreferences,
  saveExtensionPreferences,
} from '../../extension/sidepanel/services/extensionPreferences.js';

test('extension preferences default to off until a user enables them', () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: () => null, setItem: () => {} },
  });
  try {
    assert.deepEqual(loadExtensionPreferences(), DEFAULT_EXTENSION_PREFERENCES);
    assert.equal(DEFAULT_EXTENSION_PREFERENCES.operatorVerificationPrompts, false);
    assert.equal(DEFAULT_EXTENSION_PREFERENCES.trustedDeviceRecognition, false);
  } finally {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else delete (globalThis as { localStorage?: unknown }).localStorage;
  }
});

test('extension preferences persist and reload all user-selected capability switches', () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const values = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
    },
  });
  try {
    const selected = {
      ...DEFAULT_EXTENSION_PREFERENCES,
      operatorVerificationPrompts: true,
      crossDeviceContinuity: true,
      coordinationRouting: true,
    };
    saveExtensionPreferences(selected);
    assert.deepEqual(loadExtensionPreferences(), selected);
  } finally {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else delete (globalThis as { localStorage?: unknown }).localStorage;
  }
});
