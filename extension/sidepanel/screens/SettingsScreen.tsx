/**
 * Copyright 2026 Google LLC
 * SPDX-License-Identifier: Apache-2.0
 */

import { useId } from 'react';
import { CloseIcon, DeviceIcon, ShieldIcon } from '../components/Icons.js';
import { Switch } from '../components/Switch.js';
import type { ExtensionPreferences } from '../services/extensionPreferences.js';

export interface SettingsScreenProps {
  sensitiveActionAlerts: boolean;
  onToggleSensitiveActionAlerts: () => void;
  extensionPreferences: ExtensionPreferences;
  onToggleExtensionPreference: (key: keyof ExtensionPreferences) => void;
  onDeviceModel: boolean;
  onToggleOnDeviceModel: () => void;
  onDeviceModelSupported: boolean;
  responseInProgress?: boolean;
  receiptCount?: number;
  unresolvedReceiptCount?: number;
  policyStatus?: string;
  onExportReceipts?: () => void;
  onClose: () => void;
}

const EXTENSION_PREFERENCES: Array<{
  key: keyof ExtensionPreferences;
  title: string;
  description: string;
}> = [
  {
    key: 'operatorVerificationPrompts',
    title: 'Operator verification prompts',
    description: 'Offer an identity check when the active person needs to be re-established. Mandatory risk and policy checks still apply when this is off.',
  },
  {
    key: 'trustedDeviceRecognition',
    title: 'Trusted-device recognition',
    description: 'Enable the preferred experience for recognising and managing previously trusted devices. Device trust does not prove who is operating the device.',
  },
  {
    key: 'crossDeviceContinuity',
    title: 'Continue across devices',
    description: 'Enable the preferred experience for resuming authorised tasks and context on another connected device.',
  },
  {
    key: 'coordinationRouting',
    title: 'People and task routing',
    description: 'Offer prompts to route information, requests and tasks to the right person, space or channel.',
  },
  {
    key: 'availabilityChecks',
    title: 'Availability-aware coordination',
    description: 'Offer to check whether a person is available and suggest authorised alternatives when they are not.',
  },
  {
    key: 'contextSignals',
    title: 'Additional context signals',
    description: 'Allow supported context signals such as device, session, network and permission-based location to inform risk. These signals are not identity proof.',
  },
  {
    key: 'coordinationMeasurement',
    title: 'Coordination improvement measurement',
    description: 'Enable measurement of avoidable waiting, handoffs, interruptions and repeated effort, subject to applicable privacy controls.',
  },
];

export function SettingsScreen({
  sensitiveActionAlerts,
  onToggleSensitiveActionAlerts,
  extensionPreferences,
  onToggleExtensionPreference,
  onDeviceModel,
  onToggleOnDeviceModel,
  onDeviceModelSupported,
  responseInProgress = false,
  receiptCount = 0,
  unresolvedReceiptCount = 0,
  policyStatus = 'Not configured',
  onExportReceipts,
  onClose,
}: SettingsScreenProps) {
  const alertsDescId = useId();
  const modelDescId = useId();
  const modelLockedId = useId();
  const modelLocked = onDeviceModelSupported && responseInProgress;

  return (
    <div className="settings-view">
      <div className="settings-card">
        <div className="settings-card__header">
          <h1 className="settings-title">Extension setup</h1>
          <button
            type="button"
            className="settings-close-btn"
            onClick={onClose}
            aria-label="Close settings"
            title="Close settings"
          >
            <CloseIcon size={20} color="var(--color-blue-title)" />
          </button>
        </div>

        <div className="settings-section">
          <h2 className="settings-section__title">Access and permissions</h2>
          <div className="settings-item">
            <div className="settings-item__icon">
              <ShieldIcon size={24} color="var(--color-on-surface-variant)" />
            </div>
            <div className="settings-item__content">
              <span className="settings-item__title">Sensitive action alerts</span>
              <p id={alertsDescId} className="settings-item__desc">
                Prompt before tools make ordinary changes. Consequential actions still require confirmation when alerts are off. This is not an identity or authority check.
              </p>
            </div>
            <div className="settings-item__control">
              <Switch
                checked={sensitiveActionAlerts}
                onChange={onToggleSensitiveActionAlerts}
                aria-label="Sensitive action alerts"
                aria-describedby={alertsDescId}
              />
            </div>
          </div>
        </div>

        <div className="settings-section">
          <h2 className="settings-section__title">T4H extension capabilities</h2>
          <p className="settings-section__intro">
            These capabilities are part of the shared extension standard. Switch on the experiences you want available. Mandatory security and execution-policy checks remain active independently.
          </p>
          <div className="settings-capability-status" role="status">
            <strong>Built into the standard:</strong> capability availability is separate from activation. These switches save your preferences; connected identity, device and coordination services must be integrated before those functions can operate.
          </div>
          {EXTENSION_PREFERENCES.map(({ key, title, description }) => {
            const descriptionId = `extension-pref-${key}`;
            return (
              <div className="settings-item" key={key}>
                <div className="settings-item__content">
                  <span className="settings-item__title">{title}</span>
                  <p id={descriptionId} className="settings-item__desc">{description}</p>
                </div>
                <div className="settings-item__control">
                  <Switch
                    checked={extensionPreferences[key]}
                    onChange={() => onToggleExtensionPreference(key)}
                    aria-label={title}
                    aria-describedby={descriptionId}
                  />
                </div>
              </div>
            );
          })}
          <div className="settings-capability-status settings-capability-status--required">
            <strong>Always retained where required:</strong> consequential-action confirmation, deployment policy enforcement, action-specific authority checks when integrated, and required evidence receipts. These cannot be disabled by preference switches.
          </div>
        </div>

        <div className="settings-section">
          <h2 className="settings-section__title">T4H execution policy and evidence</h2>
          <div className="settings-item settings-item--stacked">
            <div className="settings-item__content">
              <span className="settings-item__title">{policyStatus}</span>
              <p className="settings-item__desc">
                Only exact origin, tool name and input schema matches in the deployment policy can run. This trial allows read-only tools only. Writes and unverified iframe tools are blocked.
              </p>
              <p className="settings-item__desc">
                {receiptCount} capability receipt{receiptCount === 1 ? '' : 's'} stored locally in this extension. Receipts contain execution metadata, not tool inputs or returned page data.
              </p>
              {unresolvedReceiptCount > 0 && (
                <p className="settings-item__desc" role="alert">
                  {unresolvedReceiptCount} execution outcome{unresolvedReceiptCount === 1 ? ' is' : 's are'} pending or unverified. Check the page state before retrying.
                </p>
              )}
              {onExportReceipts && (
                <button
                  type="button"
                  className="settings-export-btn"
                  onClick={onExportReceipts}
                  disabled={receiptCount === 0}
                >
                  Export capability receipts
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="settings-section">
          <h2 className="settings-section__title">Model</h2>
          <div className="settings-item">
            <div className="settings-item__icon">
              <DeviceIcon size={24} color="var(--color-on-surface-variant)" />
            </div>
            <div className="settings-item__content">
              <span className="settings-item__title">On-device model</span>
              <p id={modelDescId} className="settings-item__desc">
                {onDeviceModelSupported
                  ? 'Run the model in your browser with the Prompt API, instead of sending prompts and page data to the backend server. No API key needed.'
                  : 'Unavailable: this browser does not expose the Prompt API. Prompts go to the backend server.'}
              </p>
              {modelLocked && (
                <p id={modelLockedId} className="settings-item__desc">
                  Can be changed once the current response has finished.
                </p>
              )}
            </div>
            <div className="settings-item__control">
              <Switch
                checked={onDeviceModel}
                onChange={onToggleOnDeviceModel}
                disabled={!onDeviceModelSupported || responseInProgress}
                aria-label="On-device model"
                aria-describedby={modelLocked ? `${modelDescId} ${modelLockedId}` : modelDescId}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
