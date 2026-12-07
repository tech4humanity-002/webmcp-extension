/**
 * User-selected extension preferences.
 *
 * These preferences control optional experience features only. Security
 * policy, consequential-action confirmation and other mandatory controls
 * remain enforced independently and cannot be disabled here.
 */

export interface ExtensionPreferences {
  operatorVerificationPrompts: boolean;
  trustedDeviceRecognition: boolean;
  crossDeviceContinuity: boolean;
  coordinationRouting: boolean;
  availabilityChecks: boolean;
  contextSignals: boolean;
  coordinationMeasurement: boolean;
}

export const DEFAULT_EXTENSION_PREFERENCES: ExtensionPreferences = Object.freeze({
  operatorVerificationPrompts: false,
  trustedDeviceRecognition: false,
  crossDeviceContinuity: false,
  coordinationRouting: false,
  availabilityChecks: false,
  contextSignals: false,
  coordinationMeasurement: false,
});

const STORAGE_KEY = 't4h.extension.preferences.v1';

export function loadExtensionPreferences(): ExtensionPreferences {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_EXTENSION_PREFERENCES };
    const saved = JSON.parse(raw) as Partial<ExtensionPreferences>;
    return {
      operatorVerificationPrompts: saved.operatorVerificationPrompts === true,
      trustedDeviceRecognition: saved.trustedDeviceRecognition === true,
      crossDeviceContinuity: saved.crossDeviceContinuity === true,
      coordinationRouting: saved.coordinationRouting === true,
      availabilityChecks: saved.availabilityChecks === true,
      contextSignals: saved.contextSignals === true,
      coordinationMeasurement: saved.coordinationMeasurement === true,
    };
  } catch {
    return { ...DEFAULT_EXTENSION_PREFERENCES };
  }
}

export function saveExtensionPreferences(preferences: ExtensionPreferences): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(preferences));
}
