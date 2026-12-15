import {
  AutocaptureOptions,
  type ElementInteractionsOptions,
  BrowserConfig,
  CustomEnrichmentOptions,
  EngagedTimeOptions,
  RemoteConfig,
  NetworkTrackingOptionsRemoteConfig,
  translateRemoteConfigToLocal,
  mergeUrls,
  transformNetworkTrackingRemoteConfig,
} from '@amplitude/analytics-core';

/** Wire representation of engagement options, including primary and secondary event names. */
export interface EngagedTimeOptionsRemoteConfig extends EngagedTimeOptions {
  enabled?: boolean;
}

export interface AutocaptureOptionsRemoteConfig extends AutocaptureOptions {
  engagedTimeTracking?: boolean | EngagedTimeOptionsRemoteConfig;
  elementInteractions?: boolean | ElementInteractionsOptionsRemoteConfig;
  networkTracking?: boolean | NetworkTrackingOptionsRemoteConfig;
}
export interface ElementInteractionsOptionsRemoteConfig extends ElementInteractionsOptions {
  /**
   * Related to pageUrlAllowlist but holds regex strings which will be initialized and appended to pageUrlAllowlist
   */
  pageUrlAllowlistRegex?: string[];
}

// Type alias for the remote config structure we expect (this is what comes from the filtered browserSDK config)
type RemoteConfigBrowserSDK = {
  autocapture?: AutocaptureOptionsRemoteConfig | boolean;
  customEnrichment?: CustomEnrichmentOptions | boolean;
};

// Both plugins support the same local filters. A remote enable is not a new set of filters.
function mergeInteractions<T extends ElementInteractionsOptions>(
  local: T | boolean | undefined,
  remote: T | boolean,
): T | boolean {
  if (!local || typeof local !== 'object' || !remote) return remote;
  // The plugins normalize their options in place. Keep the init snapshot independent.
  if (remote === true) return { ...local };
  const merged = { ...local, ...remote };
  // The plugin caps the mask list, so local entries must come first.
  if (local.maskTextRegex) {
    merged.maskTextRegex = local.maskTextRegex.concat(remote.maskTextRegex || []);
  }
  if (local.pageUrlExcludelist) {
    merged.pageUrlExcludelist = local.pageUrlExcludelist.concat(remote.pageUrlExcludelist || []);
  }
  if (local.shouldTrackEventResolver) merged.shouldTrackEventResolver = local.shouldTrackEventResolver;
  if (local.dataAttributePrefix !== undefined) merged.dataAttributePrefix = local.dataAttributePrefix;
  return merged;
}

const interactionDefaults = (enabled: boolean): AutocaptureOptions => ({
  attribution: enabled,
  fileDownloads: enabled,
  formInteractions: enabled,
  pageViews: enabled,
  sessions: enabled,
  webVitals: enabled,
  elementInteractions: enabled,
  frustrationInteractions: enabled,
});

/**
 * Updates the browser config in place by applying remote configuration settings.
 * Primarily merges autocapture settings from the remote config into the browser config.
 *
 * @param remoteConfig - The remote configuration to apply, or null if none available
 * @param browserConfig - The browser config object to update (modified in place)
 * @param initialAutocapture - Options supplied at init, before any cached response
 */
export function updateBrowserConfigWithRemoteConfig(
  remoteConfig: RemoteConfig | null,
  browserConfig: BrowserConfig,
  initialAutocapture = browserConfig.autocapture,
): void {
  if (!remoteConfig) {
    return;
  }

  // translate remote config to local compatible format
  translateRemoteConfigToLocal(remoteConfig);

  try {
    const typedRemoteConfig = remoteConfig as RemoteConfigBrowserSDK;

    if ('autocapture' in typedRemoteConfig) {
      const local = typeof initialAutocapture === 'object' ? initialAutocapture : {};
      const incoming = typedRemoteConfig.autocapture;
      const current = incoming === true ? {} : browserConfig.autocapture;
      // Expand a global enable only when there are local settings to carry forward.
      const remote: AutocaptureOptionsRemoteConfig | boolean | undefined =
        incoming === true &&
        (local.elementInteractions || local.frustrationInteractions || local.networkTracking === false)
          ? { ...interactionDefaults(true), pageUrlEnrichment: true, networkTracking: true }
          : incoming;

      if (typeof remote === 'boolean') {
        browserConfig.autocapture = remote;
      } else if (remote) {
        const options = { ...remote };
        const { frustrationInteractions } = options;
        let { elementInteractions } = options;
        if (elementInteractions !== undefined) {
          if (
            typeof elementInteractions === 'object' &&
            elementInteractions &&
            elementInteractions.pageUrlAllowlistRegex?.length
          ) {
            const { pageUrlAllowlistRegex, pageUrlAllowlist = [] } = elementInteractions;
            elementInteractions = {
              ...elementInteractions,
              pageUrlAllowlist: mergeUrls(pageUrlAllowlist, pageUrlAllowlistRegex, browserConfig.loggerProvider),
            };
            delete elementInteractions.pageUrlAllowlistRegex;
          }
          options.elementInteractions = mergeInteractions(local.elementInteractions, elementInteractions);
        }
        if (frustrationInteractions !== undefined) {
          options.frustrationInteractions = mergeInteractions(local.frustrationInteractions, frustrationInteractions);
        }
        if (local.networkTracking === false) {
          options.networkTracking = false;
        } else {
          const network = transformNetworkTrackingRemoteConfig(options.networkTracking, browserConfig.loggerProvider);
          if (network) options.networkTracking = network;
        }
        browserConfig.autocapture = {
          ...(typeof current === 'boolean' ? interactionDefaults(current) : current),
          ...options,
        };
      }

      // Override default tracking options if autocapture is updated by remote config
      browserConfig.defaultTracking = browserConfig.autocapture;
    }

    if ('customEnrichment' in typedRemoteConfig && typedRemoteConfig.customEnrichment !== null) {
      // Respect a locally-explicit false: if the user disabled custom enrichment at init time,
      // remote config must not re-enable it.
      if (browserConfig.customEnrichment !== false) {
        browserConfig.customEnrichment = typedRemoteConfig.customEnrichment;
      }
    }
  } catch (e) {
    browserConfig.loggerProvider.error('Failed to apply remote configuration because of error: ', e);
  }
}
