import type { RemoteConfig } from '@amplitude/analytics-core';
import type { ElementSelectorRemoteConfig } from '@amplitude/element-selector';

/**
 * The element-selector settings autocapture applies from its remote config: shadow DOM settings on
 * `elementInteractions` override the ones on `elementSelector`.
 *
 * Part of the public API (see `src/index.ts`).
 *
 * @param remoteConfig The `autocapture` remote-config object.
 */
export const getElementSelectorRemoteConfig = (remoteConfig: RemoteConfig): ElementSelectorRemoteConfig | undefined => {
  let remoteElementSelector = remoteConfig['elementSelector'] as ElementSelectorRemoteConfig | undefined;
  // Remote payloads are untrusted; narrow via `typeof` below rather than trusting the shape.
  const remoteElementInteractions = (remoteConfig['elementInteractions'] ?? {}) as {
    shadowDomEnabled?: unknown;
    maxShadowDomDepth?: unknown;
  };
  if (typeof remoteElementInteractions.shadowDomEnabled === 'boolean') {
    remoteElementSelector = {
      ...(remoteElementSelector ?? {}),
      shadowDomEnabled: remoteElementInteractions.shadowDomEnabled,
    };
  }
  if (typeof remoteElementInteractions.maxShadowDomDepth === 'number') {
    remoteElementSelector = {
      ...(remoteElementSelector ?? {}),
      maxShadowDomDepth: remoteElementInteractions.maxShadowDomDepth,
    };
  }
  return remoteElementSelector;
};
