import {
  AutocaptureOptions,
  type ElementInteractionsOptions,
  BrowserConfig,
  CustomEnrichmentOptions,
  EngagedTimeOptions,
  RemoteConfig,
  NetworkTrackingOptionsRemoteConfig,
  safeJsonStringify,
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
  if (!local || typeof local !== 'object' || remote === false) return remote;
  if (remote === true) return local;
  const merged = { ...local, ...remote };
  // The plugin caps the mask list, so local entries must come first.
  if (local.maskTextRegex) {
    merged.maskTextRegex = local.maskTextRegex.concat(remote.maskTextRegex ?? []);
  }
  if (local.pageUrlExcludelist) {
    merged.pageUrlExcludelist = local.pageUrlExcludelist.concat(remote.pageUrlExcludelist ?? []);
  }
  if (local.shouldTrackEventResolver) merged.shouldTrackEventResolver = local.shouldTrackEventResolver;
  if (local.dataAttributePrefix !== undefined) merged.dataAttributePrefix = local.dataAttributePrefix;
  return merged;
}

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
    browserConfig.loggerProvider.debug(
      'Update browser config with remote configuration:',
      safeJsonStringify(remoteConfig),
    );

    // type cast error will be thrown if remoteConfig is not a valid RemoteConfigBrowserSDK
    // and it will be caught by the try-catch block
    const typedRemoteConfig = remoteConfig as RemoteConfigBrowserSDK;

    // merge remoteConfig.autocapture and browserConfig.autocapture
    // if a field is in remoteConfig.autocapture, use that value
    // if a field is not in remoteConfig.autocapture, use the value from browserConfig.autocapture
    if (typedRemoteConfig && 'autocapture' in typedRemoteConfig) {
      const local = typeof initialAutocapture === 'object' ? initialAutocapture : undefined;
      if (typeof typedRemoteConfig.autocapture === 'boolean') {
        const enabled = typedRemoteConfig.autocapture;
        browserConfig.autocapture =
          enabled &&
          local &&
          (typeof local.elementInteractions === 'object' ||
            typeof local.frustrationInteractions === 'object' ||
            local.networkTracking === false)
            ? {
                attribution: true,
                fileDownloads: true,
                formInteractions: true,
                pageViews: true,
                sessions: true,
                webVitals: true,
                elementInteractions: mergeInteractions(local.elementInteractions, true),
                frustrationInteractions: mergeInteractions(local.frustrationInteractions, true),
                networkTracking: local.networkTracking !== false,
              }
            : enabled;
      }

      if (typeof typedRemoteConfig.autocapture === 'object' && typedRemoteConfig.autocapture !== null) {
        const transformedAutocaptureRemoteConfig = { ...typedRemoteConfig.autocapture };

        if (browserConfig.autocapture === undefined) {
          browserConfig.autocapture = typedRemoteConfig.autocapture;
        }

        // Handle Element Interactions config initialization
        if (
          typeof typedRemoteConfig.autocapture.elementInteractions === 'object' &&
          typedRemoteConfig.autocapture.elementInteractions !== null &&
          typedRemoteConfig.autocapture.elementInteractions.pageUrlAllowlistRegex?.length
        ) {
          transformedAutocaptureRemoteConfig.elementInteractions = {
            ...typedRemoteConfig.autocapture.elementInteractions,
          };
          const transformedRcElementInteractions = transformedAutocaptureRemoteConfig.elementInteractions;

          // combine exact allow list and regex allow list into just 'pageUrlAllowlist'
          const exactAllowList = transformedRcElementInteractions.pageUrlAllowlist ?? [];
          const urlsRegex = typedRemoteConfig.autocapture.elementInteractions.pageUrlAllowlistRegex;
          transformedRcElementInteractions.pageUrlAllowlist = mergeUrls(
            exactAllowList,
            urlsRegex,
            browserConfig.loggerProvider,
          );

          // clean up the regex allow list
          delete transformedRcElementInteractions.pageUrlAllowlistRegex;
        }

        // Handle Network Tracking config initialization
        const transformedNetworkTracking = transformNetworkTrackingRemoteConfig(
          typedRemoteConfig.autocapture.networkTracking,
          browserConfig.loggerProvider,
        );
        if (transformedNetworkTracking) {
          transformedAutocaptureRemoteConfig.networkTracking = transformedNetworkTracking;
        }

        const { elementInteractions, frustrationInteractions } = transformedAutocaptureRemoteConfig;
        if (elementInteractions !== undefined) {
          transformedAutocaptureRemoteConfig.elementInteractions = mergeInteractions(
            local?.elementInteractions,
            elementInteractions,
          );
        }
        if (frustrationInteractions !== undefined) {
          transformedAutocaptureRemoteConfig.frustrationInteractions = mergeInteractions(
            local?.frustrationInteractions,
            frustrationInteractions,
          );
        }
        if (local?.networkTracking === false) transformedAutocaptureRemoteConfig.networkTracking = false;

        if (typeof browserConfig.autocapture === 'boolean') {
          browserConfig.autocapture = {
            attribution: browserConfig.autocapture,
            fileDownloads: browserConfig.autocapture,
            formInteractions: browserConfig.autocapture,
            pageViews: browserConfig.autocapture,
            sessions: browserConfig.autocapture,
            elementInteractions: browserConfig.autocapture,
            webVitals: browserConfig.autocapture,
            frustrationInteractions: browserConfig.autocapture,
            ...transformedAutocaptureRemoteConfig,
          };
        }

        if (typeof browserConfig.autocapture === 'object') {
          browserConfig.autocapture = {
            ...browserConfig.autocapture,
            ...transformedAutocaptureRemoteConfig,
          };
        }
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

    browserConfig.loggerProvider.debug('Browser config after remote config update:', safeJsonStringify(browserConfig));
  } catch (e) {
    browserConfig.loggerProvider.error('Failed to apply remote configuration because of error: ', e);
  }
}
