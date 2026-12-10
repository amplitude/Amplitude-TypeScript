import {
  getPageTitle,
  DEFAULT_PAGE_VIEW_EVENT,
  replaceSensitiveString,
  BrowserConfig,
  BrowserClient,
  EnrichmentPlugin,
  Event,
  IdentifyOperation,
  IdentifyUserProperties,
  ILogger,
  CampaignParser,
  getGlobalScope,
  BASE_CAMPAIGN,
  BrowserStorage,
  omitUndefined,
  getCurrentPageViewId,
  getOrCreatePageViewId,
  AMPLITUDE_EVENT_PROP_SDK_INITIALIZATION_OFFSET,
  getSdkInitializationOffset,
} from '@amplitude/analytics-core';
import { CreatePageViewTrackingPlugin, Options } from './typings/page-view-tracking';
import { ENABLE_REPLACE_STATE_TRACKING } from './constants';

export { DEFAULT_PAGE_VIEW_EVENT as defaultPageViewEvent } from '@amplitude/analytics-core';
export { PAGE_VIEW_SESSION_STORAGE_KEY } from '@amplitude/analytics-core';

type PageViewSessionStorage = {
  pageViewId: string;
};

export const pageViewTrackingPlugin: CreatePageViewTrackingPlugin = (options: Options = {}) => {
  let amplitude: BrowserClient | undefined;
  const globalScope = getGlobalScope();
  let loggerProvider: ILogger | undefined = undefined;
  let isTracking = false;
  let isServerEnvironment = false;
  let localConfig: BrowserConfig;
  let sessionStorage: BrowserStorage<PageViewSessionStorage> | undefined;
  const { trackOn, trackHistoryChanges, eventType = DEFAULT_PAGE_VIEW_EVENT } = options;

  const getDecodeURI = (locationStr: string): string => {
    let decodedLocationStr = locationStr;
    try {
      decodedLocationStr = decodeURI(locationStr);
    } catch (e) {
      /* istanbul ignore next */
      loggerProvider?.error('Malformed URI sequence: ', e);
    }

    return decodedLocationStr;
  };

  const createPageViewEvent = async (pageViewId: string | undefined): Promise<Event> => {
    // Scroll and viewport are read before the campaign await so a later change stays off this event.
    // The init offset was sampled when the plugin was installed, so this read does not move it.
    const minPageY = readMinPageY();
    const viewportWidth = readViewportWidth();
    const sdkInitializationOffset = getSdkInitializationOffset(localConfig.apiKey);
    /* istanbul ignore next */
    const locationHREF = getDecodeURI((typeof location !== 'undefined' && location.href) || '');
    return {
      event_type: eventType,
      event_properties: {
        ...(await getCampaignParams()),
        '[Amplitude] Page Domain':
          /* istanbul ignore next */ (typeof location !== 'undefined' && location.hostname) || '',
        '[Amplitude] Page Location': locationHREF,
        '[Amplitude] Page Path':
          /* istanbul ignore next */ (typeof location !== 'undefined' && getDecodeURI(location.pathname)) || '',
        '[Amplitude] Page Title': /* istanbul ignore next */ getPageTitle(replaceSensitiveString),
        '[Amplitude] Page URL': locationHREF.split('?')[0],
        '[Amplitude] Min Page Y': minPageY,
        '[Amplitude] Viewport Width': viewportWidth,
        [AMPLITUDE_EVENT_PROP_SDK_INITIALIZATION_OFFSET]: sdkInitializationOffset,
        '[Amplitude] Page View ID': pageViewId,
      },
    };
  };

  const shouldTrackOnPageLoad = () => typeof trackOn === 'undefined' || (typeof trackOn === 'function' && trackOn());

  /* istanbul ignore next */
  let previousURL: string | null = typeof location !== 'undefined' ? location.href : null;

  const trackHistoryPageView = async (): Promise<void> => {
    const newURL = location.href;
    const shouldTrackPageView =
      shouldTrackHistoryPageView(trackHistoryChanges, newURL, previousURL || '') && shouldTrackOnPageLoad();
    // Note: Update `previousURL` in the same clock tick as `shouldTrackHistoryPageView()`
    // This was previously done after `amplitude?.track(await createPageViewEvent());` and
    // causes a concurrency issue where app triggers `pushState` twice with the same URL target
    // but `previousURL` is only updated after the second `pushState` producing two page viewed events
    previousURL = newURL;

    if (shouldTrackPageView) {
      // Reuse the id already minted for this project and URL, if another SDK instance
      // initialized first. Otherwise mint one and publish it for autocapture.
      let pageViewId: string | undefined;
      if (sessionStorage) {
        pageViewId = getOrCreatePageViewId(localConfig.apiKey, currentHref());
      }

      /* istanbul ignore next */
      loggerProvider?.log('Tracking page view event');
      amplitude?.track(await createPageViewEvent(pageViewId));
    }
  };

  /* istanbul ignore next */
  const handlePageChange = () => {
    void trackHistoryPageView();
  };

  const plugin: EnrichmentPlugin = {
    name: '@amplitude/plugin-page-view-tracking-browser',
    type: 'enrichment',

    setup: async (config: BrowserConfig, client: BrowserClient) => {
      amplitude = client;
      localConfig = config;

      loggerProvider = config.loggerProvider;
      loggerProvider.log('Installing @amplitude/plugin-page-view-tracking-browser');

      // Page views require browser location and history; never emit an empty SSR event.
      isServerEnvironment =
        typeof document === 'undefined' ||
        typeof location === 'undefined' ||
        !globalScope?.history ||
        typeof globalScope.addEventListener !== 'function';
      if (isServerEnvironment) {
        return;
      }

      isTracking = true;
      // Freeze the navigation-to-init offset now, including when the first page view is deferred.
      getSdkInitializationOffset(localConfig.apiKey);
      // The setup guard already verified the required browser APIs.
      const browserScope = globalScope as NonNullable<typeof globalScope>;
      // init session storage
      try {
        sessionStorage = new BrowserStorage<PageViewSessionStorage>(browserScope.sessionStorage);
      } catch (error) {
        /* istanbul ignore next */
        loggerProvider?.debug('sessionStorage is not available in this environment.');
      }

      browserScope.addEventListener('popstate', handlePageChange);

      /* istanbul ignore next */
      // There is no global browser listener for changes to history, so we have
      // to modify pushState and replaceState directly.
      // https://stackoverflow.com/a/64927639
      (['pushState', 'replaceState'] as const).forEach((method) => {
        if (method === 'replaceState' && !ENABLE_REPLACE_STATE_TRACKING) {
          return;
        }
        // eslint-disable-next-line @typescript-eslint/unbound-method
        browserScope.history[method] = new Proxy(browserScope.history[method], {
          apply: (target, thisArg, args: Parameters<History['pushState']>) => {
            const prevUrl = location.href;
            const result = target.apply(thisArg, args);
            // Routers also replace state during hydration without navigating.
            if (isTracking && (method === 'pushState' || location.href !== prevUrl)) {
              handlePageChange();
            }
            return result;
          },
        });
      });

      if (shouldTrackOnPageLoad()) {
        loggerProvider.log('Tracking page view event');
        // Reuse the id already minted for this project and URL, if another SDK instance
        // initialized first. Otherwise mint one and publish it for autocapture.
        let pageViewId: string | undefined;

        if (sessionStorage) {
          pageViewId = getOrCreatePageViewId(localConfig.apiKey, currentHref());
        }

        amplitude.track(await createPageViewEvent(pageViewId));
      }
    },

    execute: async (event: Event) => {
      if (isServerEnvironment) {
        return event;
      }

      // Only engagement replays have already received their page context and counter.
      // Other delayed events, including Video Analytics, still need normal enrichment.
      if (event.extra?.engagedTimeReplay === true) return event;

      if (trackOn === 'attribution' && isCampaignEvent(event)) {
        /* istanbul ignore next */ // loggerProvider should be defined by the time execute is invoked
        loggerProvider?.log('Enriching campaign event to page view event with campaign parameters');
        // Retrieve the current page view id. Do not mint a new one for attribution.
        let pageViewId: string | undefined;
        if (sessionStorage) {
          pageViewId = getCurrentPageViewId(localConfig.apiKey);
        }

        const pageViewEvent = await createPageViewEvent(pageViewId);
        event.event_type = pageViewEvent.event_type;
        event.event_properties = {
          ...event.event_properties,
          ...pageViewEvent.event_properties,
        };
      }

      // Update the pageCounter for the page view event
      if (localConfig && event.event_type === eventType) {
        localConfig.pageCounter = !localConfig.pageCounter ? 1 : localConfig.pageCounter + 1;
        event.event_properties = {
          ...event.event_properties,
          '[Amplitude] Page Counter': localConfig.pageCounter,
        };
      }
      return event;
    },

    teardown: async () => {
      if (typeof globalScope?.removeEventListener === 'function') {
        globalScope.removeEventListener('popstate', handlePageChange);
        isTracking = false;
      }
    },
  };
  return plugin;
};

/* istanbul ignore next */
const currentHref = (): string => (typeof location !== 'undefined' && location.href) || '';

/** Top of the viewport (`scrollY`) when the page view event is created. */
const readMinPageY = (): number => {
  const scope = getGlobalScope();
  if (!scope) {
    return 0;
  }
  const offset = scope.scrollY ?? scope.pageYOffset ?? 0;
  return Math.floor(offset);
};

/** `window.innerWidth` when the page view event is created. Same property as other autocapture events. */
const readViewportWidth = (): number => {
  const scope = getGlobalScope();
  if (!scope) {
    return 0;
  }
  return scope.innerWidth ?? 0;
};

const getCampaignParams = async () => omitUndefined(await new CampaignParser().parse());

const isCampaignEvent = (event: Event) => {
  if (event.event_type === '$identify' && event.user_properties) {
    const properties = event.user_properties as IdentifyUserProperties;
    const $set = properties[IdentifyOperation.SET] || {};
    const $unset = properties[IdentifyOperation.UNSET] || {};
    const userProperties = [...Object.keys($set), ...Object.keys($unset)];
    return Object.keys(BASE_CAMPAIGN).every((value) => userProperties.includes(value));
  }
  return false;
};

export const shouldTrackHistoryPageView = (
  trackingOption: Options['trackHistoryChanges'],
  newURLStr: string,
  oldURLStr: string,
): boolean => {
  switch (trackingOption) {
    case 'pathOnly': {
      if (oldURLStr == '') return true;
      const newURL = new URL(newURLStr);
      const oldURL = new URL(oldURLStr);
      const newBaseStr = newURL.origin + newURL.pathname;
      const oldBaseStr = oldURL.origin + oldURL.pathname;
      return newBaseStr !== oldBaseStr;
    }
    default:
      return newURLStr !== oldURLStr;
  }
};
