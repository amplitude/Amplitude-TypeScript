import {
  type BrowserClient,
  type BrowserConfig,
  BrowserStorage,
  type EnrichmentPlugin,
  type Event,
  getDecodeURI,
  getGlobalScope,
  getPageTitle,
  type ILogger,
  type PageUrlEnrichmentOptions,
  replaceSensitiveString,
  SpecialEventType,
} from '@amplitude/analytics-core';

export const CURRENT_PAGE_STORAGE_KEY = 'AMP_CURRENT_PAGE';
export const PREVIOUS_PAGE_STORAGE_KEY = 'AMP_PREVIOUS_PAGE';
export const URL_INFO_STORAGE_KEY = 'AMP_URL_INFO';

export type URLInfo = {
  [CURRENT_PAGE_STORAGE_KEY]?: string;
  [PREVIOUS_PAGE_STORAGE_KEY]?: string;
};

enum PreviousPageType {
  Direct = 'direct', // for no prev page or referrer
  Internal = 'internal', // for internal domains - exact domain matches or when current and previous page are both internal domains
  External = 'external', // for different domains
}

// session_end is generated when a new session starts and is backdated to the end
// of the previous session. By that point `location` already reflects the first
// page of the new session, so enriching it would attach the wrong page URL (the
// next session's landing page) rather than the ended session's last page. Skip it
// and let the page URL be derived from previous events via a persisted property.
const SESSION_END_EVENT_TYPE = 'session_end';

export const EXCLUDED_DEFAULT_EVENT_TYPES = new Set<string>([
  SpecialEventType.IDENTIFY,
  SpecialEventType.GROUP_IDENTIFY,
  SpecialEventType.REVENUE,
  SESSION_END_EVENT_TYPE,
]);

export const isPageUrlEnrichmentEnabled = (option: unknown): boolean => {
  if (typeof option === 'boolean') {
    return option;
  }
  if (typeof option === 'object' && option !== null && 'pageUrlEnrichment' in option) {
    return Boolean((option as { pageUrlEnrichment?: boolean }).pageUrlEnrichment);
  }
  return false;
};

export const pageUrlEnrichmentPlugin = ({ internalDomains = [] }: PageUrlEnrichmentOptions = {}): EnrichmentPlugin => {
  const globalScope = getGlobalScope();
  let sessionStorage: BrowserStorage<URLInfo> | undefined = undefined;
  let isStorageEnabled = false;
  let loggerProvider: ILogger | undefined = undefined;

  let isProxied = false;
  let isTracking = false;

  const getHostname = (url: string): string | undefined => {
    let hostname: string | undefined;

    try {
      hostname = new URL(url).hostname;
    } catch (e) {
      /* istanbul ignore next */
      loggerProvider?.error('Could not parse URL: ', e);
    }

    return hostname;
  };

  const getPrevPageType = (previousPage: string) => {
    const currentDomain = (typeof location !== 'undefined' && location.hostname) || '';
    const previousPageDomain = previousPage ? getHostname(previousPage) : undefined;

    if (!previousPageDomain) {
      return PreviousPageType.Direct;
    }

    const isCurrentInternal = internalDomains.some((domain) => currentDomain.indexOf(domain) !== -1);
    const isPrevInternal = internalDomains.some((domain) => previousPageDomain.indexOf(domain) !== -1);

    if (currentDomain === previousPageDomain || (isPrevInternal && isCurrentInternal)) {
      return PreviousPageType.Internal;
    }

    return PreviousPageType.External;
  };

  const saveURLInfo = async () => {
    if (sessionStorage && isStorageEnabled) {
      const URLInfo = await sessionStorage.get(URL_INFO_STORAGE_KEY);
      const currentURL = getDecodeURI((typeof location !== 'undefined' && location.href) || '');
      const storedCurrentURL = URLInfo?.[CURRENT_PAGE_STORAGE_KEY] || '';

      let previousURL: string | undefined;
      if (currentURL === storedCurrentURL) {
        previousURL = URLInfo?.[PREVIOUS_PAGE_STORAGE_KEY] || '';
      } else if (storedCurrentURL) {
        previousURL = storedCurrentURL;
      } else {
        previousURL = document.referrer || '';
      }

      await sessionStorage.set(URL_INFO_STORAGE_KEY, {
        [CURRENT_PAGE_STORAGE_KEY]: currentURL,
        [PREVIOUS_PAGE_STORAGE_KEY]: previousURL,
      });
    }
  };

  const saveUrlInfoWrapper = () => {
    void saveURLInfo();
  };

  const plugin: EnrichmentPlugin = {
    name: '@amplitude/plugin-page-url-enrichment-browser',
    type: 'enrichment',

    setup: async (config: BrowserConfig, _: BrowserClient) => {
      loggerProvider = config.loggerProvider;
      loggerProvider.log('Installing @amplitude/plugin-page-url-enrichment-browser');

      isTracking = true;

      if (globalScope) {
        try {
          sessionStorage = new BrowserStorage<URLInfo>(globalScope.sessionStorage);
        } catch (error) {
          /* istanbul ignore next */
          loggerProvider?.debug('sessionStorage is not available in this environment.');
        }
        isStorageEnabled = (await sessionStorage?.isEnabled()) ?? false;

        if (sessionStorage && isStorageEnabled) {
          const referrer = (typeof document !== 'undefined' && document.referrer) || '';
          const referrerHostname = referrer ? getHostname(referrer) : undefined;
          const currentHostname = (typeof location !== 'undefined' && location.hostname) || '';
          const currentURL = getDecodeURI((typeof location !== 'undefined' && location.href) || '');

          const existingURLInfo = await sessionStorage.get(URL_INFO_STORAGE_KEY);
          const storedCurrentURL = existingURLInfo?.[CURRENT_PAGE_STORAGE_KEY] || '';

          // document.referrer is preserved across pushState navigations and full-page
          // reloads, so a different referrer hostname alone does not prove an external
          // arrival. Also require the stored "current" to differ from location.href —
          // that's what distinguishes a genuine new landing in this tab from a refresh
          // of an already-tracked page (where storage holds the truthful previous).
          const arrivedFromDifferentOrigin =
            !!referrerHostname && referrerHostname !== currentHostname && storedCurrentURL !== currentURL;

          if (arrivedFromDifferentOrigin) {
            // sessionStorage survives same-tab cross-origin trips (siteA -> external -> siteA),
            // leaving stale "current" that would wrongly become "previous". document.referrer
            // is the truthful previous, so overwrite — at the cost of dropping the prior siteA page.
            await sessionStorage.set(URL_INFO_STORAGE_KEY, {
              [CURRENT_PAGE_STORAGE_KEY]: currentURL,
              [PREVIOUS_PAGE_STORAGE_KEY]: referrer,
            });
          } else {
            await saveURLInfo();
          }
        }

        globalScope.addEventListener('popstate', saveUrlInfoWrapper);

        if (!isProxied) {
          /* istanbul ignore next */
          // There is no global browser listener for changes to history, so we have
          // to modify pushState and replaceState directly.
          // https://stackoverflow.com/a/64927639
          // eslint-disable-next-line @typescript-eslint/unbound-method
          globalScope.history.pushState = new Proxy(globalScope.history.pushState, {
            apply: (target, thisArg, [state, unused, url]) => {
              target.apply(thisArg, [state, unused, url]);
              if (isTracking) {
                saveUrlInfoWrapper();
              }
            },
          });

          // eslint-disable-next-line @typescript-eslint/unbound-method
          globalScope.history.replaceState = new Proxy(globalScope.history.replaceState, {
            apply: (target, thisArg, [state, unused, url]) => {
              target.apply(thisArg, [state, unused, url]);
              if (isTracking) {
                saveUrlInfoWrapper();
              }
            },
          });

          isProxied = true;
        }
      }
    },
    execute: async (event: Event) => {
      // Only engagement replays have already received their page context and counter.
      // Other delayed events, including Video Analytics, still need normal enrichment.
      if (event.extra?.engagedTimeReplay === true) return event;
      const locationHREF = getDecodeURI((typeof location !== 'undefined' && location.href) || '');

      if (sessionStorage && isStorageEnabled) {
        // setup() seeds AMP_URL_INFO via saveURLInfo(), and pushState/replaceState/popstate
        // keep it in sync, so we just read the previous page here.
        const URLInfo = await sessionStorage.get(URL_INFO_STORAGE_KEY);
        const previousPage = URLInfo?.[PREVIOUS_PAGE_STORAGE_KEY] || '';

        // no need to proceed to add additional properties if the event is one of the default event types to be excluded
        if (EXCLUDED_DEFAULT_EVENT_TYPES.has(event.event_type)) {
          return event;
        }

        event.event_properties = {
          ...(event.event_properties || {}),
          '[Amplitude] Page Domain': addIfNotExist(
            event,
            '[Amplitude] Page Domain',
            (typeof location !== 'undefined' && location.hostname) || '',
          ),
          '[Amplitude] Page Location': addIfNotExist(event, '[Amplitude] Page Location', locationHREF),
          '[Amplitude] Page Path': addIfNotExist(
            event,
            '[Amplitude] Page Path',
            (typeof location !== 'undefined' && getDecodeURI(location.pathname)) || '',
          ),
          '[Amplitude] Page Title': addIfNotExist(
            event,
            '[Amplitude] Page Title',
            getPageTitle(replaceSensitiveString),
          ),
          '[Amplitude] Page URL': addIfNotExist(event, '[Amplitude] Page URL', locationHREF.split('?')[0]),
          '[Amplitude] Previous Page Location': previousPage,
          '[Amplitude] Previous Page Type': getPrevPageType(previousPage),
        };
      }

      return event;
    },
    teardown: async () => {
      if (globalScope) {
        globalScope.removeEventListener('popstate', saveUrlInfoWrapper);

        isTracking = false;
      }

      if (sessionStorage && isStorageEnabled) {
        await sessionStorage.set(URL_INFO_STORAGE_KEY, {});
      }
    },
  };

  return plugin;
};

function addIfNotExist(event: Event, key: string, value: string): string {
  if (!event.event_properties) {
    event.event_properties = {};
  }

  if ((event.event_properties as { [key: string]: any })[key] === undefined) {
    return value;
  }

  return (event.event_properties as { [key: string]: any })[key] as string;
}
