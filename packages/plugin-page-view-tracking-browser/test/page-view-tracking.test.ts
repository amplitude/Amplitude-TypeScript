import {
  Logger,
  UUID,
  BrowserClient,
  BrowserConfig,
  LogLevel,
  getGlobalScope,
  CookieStorage,
  FetchTransport,
  clearPageViewState,
  clearSdkInitializationOffset,
  getCurrentPageViewId,
  BASE_CAMPAIGN,
} from '@amplitude/analytics-core';
import {
  defaultPageViewEvent,
  pageViewTrackingPlugin,
  shouldTrackHistoryPageView,
  PAGE_VIEW_SESSION_STORAGE_KEY,
} from '../src/page-view-tracking';

jest.mock('@amplitude/analytics-core', () => {
  const actual = jest.requireActual<typeof import('@amplitude/analytics-core')>('@amplitude/analytics-core');
  return {
    ...actual,
    UUID: jest.fn(function (...args) {
      // Call through to original
      return actual.UUID(...args);
    }),
    getGlobalScope: jest.fn(() => (typeof window !== 'undefined' ? window : undefined)),
  };
});

// Mock BrowserClient implementation
const createMockBrowserClient = (): jest.Mocked<BrowserClient> => {
  const mockClient = {
    init: jest.fn(),
    add: jest.fn(),
    remove: jest.fn(),
    track: jest.fn(),
    logEvent: jest.fn(),
    identify: jest.fn(),
    groupIdentify: jest.fn(),
    setGroup: jest.fn(),
    revenue: jest.fn(),
    flush: jest.fn(),
    getUserId: jest.fn(),
    setUserId: jest.fn(),
    getDeviceId: jest.fn(),
    setDeviceId: jest.fn(),
    getSessionId: jest.fn(),
    setSessionId: jest.fn(),
    extendSession: jest.fn(),
    reset: jest.fn(),
    setOptOut: jest.fn(),
    setTransport: jest.fn(),
    getOptOut: jest.fn(),
    getIdentity: jest.fn(),
    setIdentity: jest.fn(),
    _setDiagnosticsSampleRate: jest.fn(),
  } as jest.Mocked<BrowserClient>;

  // Set up default return values for methods that return promises
  mockClient.track.mockReturnValue({
    promise: Promise.resolve({
      code: 200,
      message: '',
      event: {
        event_type: '[Amplitude] Page Viewed',
      },
    }),
  });

  return mockClient;
};

describe('pageViewTrackingPlugin', () => {
  const mockConfig: BrowserConfig = {
    apiKey: UUID(),
    flushIntervalMillis: 0,
    flushMaxRetries: 0,
    flushQueueSize: 0,
    logLevel: LogLevel.None,
    loggerProvider: new Logger(),
    offline: false,
    optOut: false,
    serverUrl: undefined,
    transportProvider: new FetchTransport(),
    useBatch: false,
    cookieOptions: {
      domain: '.amplitude.com',
      expiration: 365,
      sameSite: 'Lax',
      secure: false,
      upgrade: true,
    },
    cookieStorage: new CookieStorage(),
    sessionTimeout: 30 * 60 * 1000,
    trackingOptions: {
      ipAddress: true,
      language: true,
      platform: true,
    },
    pageCounter: 0,
  };

  beforeAll(() => {
    Object.defineProperty(window, 'location', {
      value: {
        hostname: '',
        href: '',
        pathname: '',
        search: '',
      },
      writable: true,
    });
  });

  beforeEach(() => {
    clearPageViewState();
    window.sessionStorage.removeItem(PAGE_VIEW_SESSION_STORAGE_KEY);
    (window.location as any) = {
      hostname: '',
      href: '',
      pathname: '',
      search: '',
    };
    Object.defineProperty(window, 'scrollY', { configurable: true, writable: true, value: 0 });
    Object.defineProperty(window, 'pageYOffset', { configurable: true, writable: true, value: 0 });
    Object.defineProperty(window, 'innerWidth', { configurable: true, writable: true, value: 1024 });
    clearSdkInitializationOffset();
    jest.spyOn(performance, 'now').mockReturnValue(0);
  });

  test.each([undefined, false, true])(
    'counts delayed events unless explicitly marked as engagement replay: %p',
    async (replay) => {
      const config = { ...mockConfig, pageCounter: 0 };
      const plugin = pageViewTrackingPlugin({ trackOn: () => false });
      await plugin.setup?.(config, createMockBrowserClient());
      const event = {
        event_type: defaultPageViewEvent,
        delay: { id: 'delay', timeout: 1000 },
        extra: { engagedTimeReplay: replay },
        event_properties: { '[Amplitude] Page Counter': 42 },
      };
      const result = await plugin.execute?.(event);
      expect(result?.event_properties).toMatchObject({ '[Amplitude] Page Counter': replay === true ? 42 : 1 });
      expect(config.pageCounter).toBe(replay === true ? 0 : 1);
      await plugin.execute?.({ event_type: defaultPageViewEvent });
      expect(config.pageCounter).toBe(replay === true ? 1 : 2);
      await plugin.teardown?.();
    },
  );

  describe('setup', () => {
    test.each([undefined, 'all', 'pathOnly'] as const)(
      'disables replaceState page views while preserving pushState and popstate with %s',
      async (trackHistoryChanges) => {
        const amplitude = createMockBrowserClient();
        mockWindowLocationFromURL(new URL('https://www.example.com/home'));
        const replaceState = jest.spyOn(window.history, 'replaceState').mockImplementation(() => {
          mockWindowLocationFromURL(new URL('https://www.example.com/replaced'));
        });
        const plugin = pageViewTrackingPlugin({ trackHistoryChanges });
        await plugin.setup?.(mockConfig, amplitude);
        try {
          // The page-view plugin leaves other history consumers and native behavior alone.
          expect(Object.getOwnPropertyDescriptor(window.history, 'replaceState')?.value).toBe(replaceState);
          window.history.replaceState({ route: true }, '', '/replaced');
          await new Promise((resolve) => setTimeout(resolve, 0));
          expect(location.href).toBe('https://www.example.com/replaced');
          expect(amplitude.track.mock.calls).toHaveLength(1);

          // The disabled replacement must not advance the page-view URL baseline.
          window.history.pushState(null, '', '/replaced');
          await new Promise((resolve) => setTimeout(resolve, 0));
          expect(amplitude.track.mock.calls).toHaveLength(2);

          mockWindowLocationFromURL(new URL('https://www.example.com/home'));
          window.dispatchEvent(new PopStateEvent('popstate'));
          await new Promise((resolve) => setTimeout(resolve, 0));
          expect(amplitude.track.mock.calls).toHaveLength(3);
        } finally {
          await plugin.teardown?.();
        }
      },
    );

    test('does not emit an initial page view without browser location', async () => {
      const originalLocation = Object.getOwnPropertyDescriptor(global, 'location');
      Object.defineProperty(global, 'location', { configurable: true, value: undefined });

      try {
        const amplitude = createMockBrowserClient();
        const plugin = pageViewTrackingPlugin();
        await expect(plugin.setup?.(mockConfig, amplitude)).resolves.toBeUndefined();
        expect(amplitude.track.mock.calls).toHaveLength(0);
      } finally {
        if (originalLocation) {
          Object.defineProperty(global, 'location', originalLocation);
        } else {
          Reflect.deleteProperty(global, 'location');
        }
      }
    });

    test('does not emit a page view when browser navigation APIs are unavailable', async () => {
      const getScope = getGlobalScope as jest.Mock;
      const originalImplementation = getScope.getMockImplementation();
      getScope.mockReturnValue(undefined);

      try {
        const amplitude = createMockBrowserClient();
        const plugin = pageViewTrackingPlugin();
        await expect(plugin.setup?.(mockConfig, amplitude)).resolves.toBeUndefined();
        expect(amplitude.track.mock.calls).toHaveLength(0);
      } finally {
        getScope.mockImplementation(originalImplementation);
      }
    });

    test.each([
      { trackHistoryChanges: undefined },
      { trackHistoryChanges: 'pathOnly' as const },
      { trackHistoryChanges: 'all' as const },
    ])('should track dynamic page view', async (options) => {
      mockConfig.pageCounter = 0;

      const amplitude = createMockBrowserClient();
      const track = jest.spyOn(amplitude, 'track').mockReturnValue({
        promise: Promise.resolve({
          code: 200,
          message: '',
          event: {
            event_type: '[Amplitude] Page Viewed',
          },
        }),
      });

      const oldURL = new URL('https://www.example.com/home');
      mockWindowLocationFromURL(oldURL);
      const plugin = pageViewTrackingPlugin(options);
      await plugin.setup?.(mockConfig, amplitude);

      const newURL = new URL('https://www.example.com/about');
      mockWindowLocationFromURL(newURL);
      window.history.pushState(undefined, newURL.href);

      // Page view tracking on push state executes async
      // Block event loop for 1s before asserting
      await new Promise((resolve) => setTimeout(resolve, 1000));

      // Expect session storage to match the latest page view id
      const sessionStorageItem = window.sessionStorage.getItem(PAGE_VIEW_SESSION_STORAGE_KEY);
      expect(sessionStorageItem).toBeDefined();
      const sessionStorageItemJson = JSON.parse(sessionStorageItem as string) as { pageViewId: string };
      const pageViewIdSessionStorage = sessionStorageItemJson.pageViewId;

      expect(track).toHaveBeenNthCalledWith(2, {
        event_properties: {
          '[Amplitude] Page Domain': newURL.hostname,
          '[Amplitude] Page Location': newURL.toString(),
          '[Amplitude] Page Path': newURL.pathname,
          '[Amplitude] Page Title': '',
          '[Amplitude] Page URL': newURL.toString(),
          '[Amplitude] Page View ID': pageViewIdSessionStorage,
          '[Amplitude] Min Page Y': 0,
          '[Amplitude] Viewport Width': 1024,
          '[Amplitude] SDK Initialization Offset': 0,
        },
        event_type: '[Amplitude] Page Viewed',
      });
      expect(track).toHaveBeenCalledTimes(2);
    });

    test.each([
      undefined,
      {},
      {
        trackOn: undefined,
      },
      {
        trackOn: () => true,
        eventType: 'Page Viewed',
      },
    ])('should track initial page view', async (options) => {
      mockConfig.pageCounter = 0;
      const amplitude = createMockBrowserClient();
      const search = 'utm_source=google&utm_medium=cpc&utm_campaign=brand&utm_term=keyword&utm_content=adcopy';
      const hostname = 'www.example.com';
      const pathname = '/path/to/page';
      const url = new URL(`https://${hostname}${pathname}?${search}`);
      mockWindowLocationFromURL(url);
      const track = jest.spyOn(amplitude, 'track').mockReturnValueOnce({
        promise: Promise.resolve({
          code: 200,
          message: '',
          event: {
            event_type: '[Amplitude] Page Viewed',
          },
        }),
      });
      const plugin = pageViewTrackingPlugin(options);
      await plugin.setup?.(mockConfig, amplitude);
      expect(track).toHaveBeenCalledWith({
        event_properties: {
          '[Amplitude] Page Domain': hostname,
          '[Amplitude] Page Location': url.toString(),
          '[Amplitude] Page Path': pathname,
          '[Amplitude] Page Title': '',
          '[Amplitude] Page URL': `https://${hostname}${pathname}`,
          '[Amplitude] Page View ID': expect.any(String),
          '[Amplitude] Min Page Y': 0,
          '[Amplitude] Viewport Width': 1024,
          '[Amplitude] SDK Initialization Offset': 0,
          utm_source: 'google',
          utm_medium: 'cpc',
          utm_campaign: 'brand',
          utm_term: 'keyword',
          utm_content: 'adcopy',
        },
        event_type: options?.eventType ?? '[Amplitude] Page Viewed',
      });
      expect(track).toHaveBeenCalledTimes(1);
    });

    test('should keep the SDK initialization offset from plugin setup on later page views', async () => {
      clearSdkInitializationOffset();
      jest.spyOn(performance, 'now').mockReturnValue(2500.7);

      const amplitude = createMockBrowserClient();
      const track = jest.spyOn(amplitude, 'track');
      const url = new URL('https://www.example.com/late-init');
      mockWindowLocationFromURL(url);
      const plugin = pageViewTrackingPlugin();
      await plugin.setup?.(mockConfig, amplitude);

      expect(track).toHaveBeenCalledWith(
        expect.objectContaining({
          event_properties: expect.objectContaining({
            '[Amplitude] SDK Initialization Offset': 2500,
          }),
        }),
      );

      jest.spyOn(performance, 'now').mockReturnValue(9000);
      const nextURL = new URL('https://www.example.com/later');
      mockWindowLocationFromURL(nextURL);
      window.history.pushState(undefined, nextURL.href);
      await new Promise((resolve) => setTimeout(resolve, 1000));

      expect(track).toHaveBeenNthCalledWith(
        2,
        expect.objectContaining({
          event_properties: expect.objectContaining({
            '[Amplitude] Page Location': nextURL.toString(),
            '[Amplitude] SDK Initialization Offset': 2500,
          }),
        }),
      );
    });

    test('should report Min Page Y and viewport width from where the page view starts', async () => {
      Object.defineProperty(window, 'scrollY', { configurable: true, writable: true, value: 480.8 });
      Object.defineProperty(window, 'pageYOffset', { configurable: true, writable: true, value: 10 });
      Object.defineProperty(window, 'innerWidth', { configurable: true, writable: true, value: 390 });

      const amplitude = createMockBrowserClient();
      const track = jest.spyOn(amplitude, 'track');
      const url = new URL('https://www.example.com/scrolled');
      mockWindowLocationFromURL(url);
      const plugin = pageViewTrackingPlugin();
      await plugin.setup?.(mockConfig, amplitude);

      expect(track).toHaveBeenCalledWith(
        expect.objectContaining({
          event_type: '[Amplitude] Page Viewed',
          event_properties: expect.objectContaining({
            '[Amplitude] Min Page Y': 480,
            '[Amplitude] Viewport Width': 390,
          }),
        }),
      );

      Object.defineProperty(window, 'scrollY', { configurable: true, writable: true, value: undefined });
      Object.defineProperty(window, 'pageYOffset', { configurable: true, writable: true, value: 220.2 });
      Object.defineProperty(window, 'innerWidth', { configurable: true, writable: true, value: 768 });
      const nextURL = new URL('https://www.example.com/restored');
      mockWindowLocationFromURL(nextURL);
      window.history.pushState(undefined, nextURL.href);
      await new Promise((resolve) => setTimeout(resolve, 1000));

      expect(track).toHaveBeenNthCalledWith(
        2,
        expect.objectContaining({
          event_properties: expect.objectContaining({
            '[Amplitude] Page Location': nextURL.toString(),
            '[Amplitude] Min Page Y': 220,
            '[Amplitude] Viewport Width': 768,
          }),
        }),
      );
    });

    test.each([
      {
        trackOn: 'attribution' as const,
      },
      {
        trackOn: () => false,
      },
    ])('should not track initial page view', async (options) => {
      const amplitude = createMockBrowserClient();
      const track = jest.spyOn(amplitude, 'track');
      const plugin = pageViewTrackingPlugin(options);
      await plugin.setup?.(mockConfig, amplitude);
      expect(track).toHaveBeenCalledTimes(0);
    });

    test('should handle sessionStorage throwing (e.g. sandboxed iframe) and continue without session storage', async () => {
      const logger = new Logger();
      const debugSpy = jest.spyOn(logger, 'debug');
      const configWithLogger = { ...mockConfig, loggerProvider: logger };

      // Build scope without spreading window so sessionStorage getter is only invoked when plugin accesses it
      const scopeWithThrowingSessionStorage = {
        addEventListener: window.addEventListener.bind(window),
        removeEventListener: window.removeEventListener.bind(window),
        history: window.history,
        get sessionStorage() {
          throw new DOMException('The operation is insecure', 'SecurityError');
        },
      };
      (getGlobalScope as jest.Mock).mockReturnValue(scopeWithThrowingSessionStorage);

      const amplitude = createMockBrowserClient();
      jest.spyOn(amplitude, 'track').mockReturnValue({
        promise: Promise.resolve({
          code: 200,
          message: '',
          event: { event_type: '[Amplitude] Page Viewed' },
        }),
      });

      const plugin = pageViewTrackingPlugin();
      await expect(plugin.setup?.(configWithLogger, amplitude)).resolves.not.toThrow();
      expect(debugSpy).toHaveBeenCalledWith(
        expect.stringContaining('sessionStorage is not available in this environment'),
      );

      (getGlobalScope as jest.Mock).mockImplementation(() => (typeof window !== 'undefined' ? window : undefined));
    });

    test.each([
      { trackHistoryChanges: 'pathOnly' as const },
      {
        trackOn: () => {
          return !location.search.includes('about');
        },
      },
    ])('should not track dynamic page view', async (options) => {
      const amplitude = createMockBrowserClient();
      const track = jest.spyOn(amplitude, 'track').mockReturnValue({
        promise: Promise.resolve({
          code: 200,
          message: '',
          event: {
            event_type: '[Amplitude] Page Viewed',
          },
        }),
      });

      const oldURL = new URL('https://www.example.com?page=home');
      mockWindowLocationFromURL(oldURL);

      const plugin = pageViewTrackingPlugin(options);
      await plugin.setup?.(mockConfig, amplitude);

      const newURL = new URL('https://www.example.com?page=about');
      mockWindowLocationFromURL(newURL);
      window.history.pushState(undefined, newURL.href);

      // Page view tracking on push state executes async
      // Block event loop for 1s before asserting
      await new Promise((resolve) => setTimeout(resolve, 1000));

      expect(track).toHaveBeenCalledTimes(1);
    });

    test('should track dynamic page view with decoded URI location info', async () => {
      mockConfig.pageCounter = 0;

      const amplitude = createMockBrowserClient();
      const track = jest.spyOn(amplitude, 'track').mockReturnValue({
        promise: Promise.resolve({
          code: 200,
          message: '',
          event: {
            event_type: '[Amplitude] Page Viewed',
          },
        }),
      });

      const oldURL = new URL('https://www.example.com');
      mockWindowLocationFromURL(oldURL);
      const plugin = pageViewTrackingPlugin();
      await plugin.setup?.(mockConfig, amplitude);

      // https://www.example.com/home-шеллы?x=test
      const newURL = new URL('https://www.example.com/home-%D1%88%D0%B5%D0%BB%D0%BB%D1%8B?x=test');
      mockWindowLocationFromURL(newURL);
      window.history.pushState(undefined, newURL.href);

      // Page view tracking on push state executes async
      // Block event loop for 1s before asserting
      await new Promise((resolve) => setTimeout(resolve, 1000));

      expect(track).toHaveBeenNthCalledWith(1, {
        event_properties: {
          '[Amplitude] Page Domain': oldURL.hostname,
          '[Amplitude] Page Location': oldURL.toString(),
          '[Amplitude] Page Path': oldURL.pathname,
          '[Amplitude] Page Title': '',
          '[Amplitude] Page URL': oldURL.toString(),
          '[Amplitude] Page View ID': expect.any(String),
          '[Amplitude] Min Page Y': 0,
          '[Amplitude] Viewport Width': 1024,
          '[Amplitude] SDK Initialization Offset': 0,
        },
        event_type: '[Amplitude] Page Viewed',
      });

      expect(track).toHaveBeenNthCalledWith(2, {
        event_properties: {
          '[Amplitude] Page Domain': newURL.hostname,
          '[Amplitude] Page Location': 'https://www.example.com/home-шеллы?x=test',
          '[Amplitude] Page Path': '/home-шеллы',
          '[Amplitude] Page Title': '',
          '[Amplitude] Page URL': 'https://www.example.com/home-шеллы',
          '[Amplitude] Page View ID': expect.any(String),
          '[Amplitude] Min Page Y': 0,
          '[Amplitude] Viewport Width': 1024,
          '[Amplitude] SDK Initialization Offset': 0,
        },
        event_type: '[Amplitude] Page Viewed',
      });

      expect(track).toHaveBeenCalledTimes(2);
    });

    test('should track dynamic page view with malformed location info', async () => {
      mockConfig.pageCounter = 0;

      const amplitude = createMockBrowserClient();
      const track = jest.spyOn(amplitude, 'track').mockReturnValue({
        promise: Promise.resolve({
          code: 200,
          message: '',
          event: {
            event_type: '[Amplitude] Page Viewed',
          },
        }),
      });

      const oldURL = new URL('https://www.example.com');
      mockWindowLocationFromURL(oldURL);
      const plugin = pageViewTrackingPlugin();
      await plugin.setup?.(mockConfig, amplitude);

      const malformedPath = '/home-%D1%88%D0%B5%D0BB%D0%BB%D1%8B'; // Invalid encoding string
      const malformedURL = `https://www.example.com${malformedPath}`;
      const malformedLocation = `https://www.example.com${malformedPath}?x=test`;
      const newURL = new URL(malformedLocation);
      mockWindowLocationFromURL(newURL);
      window.history.pushState(undefined, newURL.href);

      // Page view tracking on push state executes async
      // Block event loop for 1s before asserting
      await new Promise((resolve) => setTimeout(resolve, 1000));

      expect(track).toHaveBeenNthCalledWith(1, {
        event_properties: {
          '[Amplitude] Page Domain': oldURL.hostname,
          '[Amplitude] Page Location': oldURL.toString(),
          '[Amplitude] Page Path': oldURL.pathname,
          '[Amplitude] Page Title': '',
          '[Amplitude] Page URL': oldURL.toString(),
          '[Amplitude] Page View ID': expect.any(String),
          '[Amplitude] Min Page Y': 0,
          '[Amplitude] Viewport Width': 1024,
          '[Amplitude] SDK Initialization Offset': 0,
        },
        event_type: '[Amplitude] Page Viewed',
      });

      expect(track).toHaveBeenNthCalledWith(2, {
        event_properties: {
          '[Amplitude] Page Domain': newURL.hostname,
          '[Amplitude] Page Location': malformedLocation,
          '[Amplitude] Page Path': malformedPath,
          '[Amplitude] Page Title': '',
          '[Amplitude] Page URL': malformedURL,
          '[Amplitude] Page View ID': expect.any(String),
          '[Amplitude] Min Page Y': 0,
          '[Amplitude] Viewport Width': 1024,
          '[Amplitude] SDK Initialization Offset': 0,
        },
        event_type: '[Amplitude] Page Viewed',
      });

      expect(track).toHaveBeenCalledTimes(2);
    });

    test('should track dynamic page view with regular location info', async () => {
      mockConfig.pageCounter = 0;

      const amplitude = createMockBrowserClient();
      const track = jest.spyOn(amplitude, 'track').mockReturnValue({
        promise: Promise.resolve({
          code: 200,
          message: '',
          event: {
            event_type: '[Amplitude] Page Viewed',
          },
        }),
      });

      const oldURL = new URL('https://www.example.com');
      mockWindowLocationFromURL(oldURL);
      const plugin = pageViewTrackingPlugin();
      await plugin.setup?.(mockConfig, amplitude);

      const newBaseURL = `https://www.example.com/home-shell`;
      const newURL = new URL(`${newBaseURL}?x=test`);
      mockWindowLocationFromURL(newURL);
      window.history.pushState(undefined, newURL.href);

      // Page view tracking on push state executes async
      // Block event loop for 1s before asserting
      await new Promise((resolve) => setTimeout(resolve, 1000));

      expect(track).toHaveBeenNthCalledWith(1, {
        event_properties: {
          '[Amplitude] Page Domain': oldURL.hostname,
          '[Amplitude] Page Location': oldURL.toString(),
          '[Amplitude] Page Path': oldURL.pathname,
          '[Amplitude] Page Title': '',
          '[Amplitude] Page URL': oldURL.toString(),
          '[Amplitude] Page View ID': expect.any(String),
          '[Amplitude] Min Page Y': 0,
          '[Amplitude] Viewport Width': 1024,
          '[Amplitude] SDK Initialization Offset': 0,
        },
        event_type: '[Amplitude] Page Viewed',
      });

      expect(track).toHaveBeenNthCalledWith(2, {
        event_properties: {
          '[Amplitude] Page Domain': newURL.hostname,
          '[Amplitude] Page Location': newURL.toString(),
          '[Amplitude] Page Path': newURL.pathname,
          '[Amplitude] Page Title': '',
          '[Amplitude] Page URL': newBaseURL,
          '[Amplitude] Page View ID': expect.any(String),
          '[Amplitude] Min Page Y': 0,
          '[Amplitude] Viewport Width': 1024,
          '[Amplitude] SDK Initialization Offset': 0,
        },
        event_type: '[Amplitude] Page Viewed',
      });

      expect(track).toHaveBeenCalledTimes(2);
    });

    test('should share one page view id across sdk instances for the same project', async () => {
      const href = 'https://www.example.com/shared';
      mockWindowLocationFromURL(new URL(href));
      const amplitudeA = createMockBrowserClient();
      const amplitudeB = createMockBrowserClient();
      const trackA = jest.spyOn(amplitudeA, 'track').mockReturnValue({
        promise: Promise.resolve({
          code: 200,
          message: '',
          event: { event_type: '[Amplitude] Page Viewed' },
        }),
      });
      const trackB = jest.spyOn(amplitudeB, 'track').mockReturnValue({
        promise: Promise.resolve({
          code: 200,
          message: '',
          event: { event_type: '[Amplitude] Page Viewed' },
        }),
      });
      const pluginA = pageViewTrackingPlugin();
      const pluginB = pageViewTrackingPlugin();

      await pluginA.setup?.(mockConfig, amplitudeA);
      await pluginB.setup?.(mockConfig, amplitudeB);

      const pageViewIdA = pageViewIdFrom(trackA, 0);
      const pageViewIdB = pageViewIdFrom(trackB, 0);
      expect(pageViewIdA).toEqual(expect.any(String));
      expect(pageViewIdB).toBe(pageViewIdA);
      expect(getCurrentPageViewId(mockConfig.apiKey)).toBe(pageViewIdA);

      const nextURL = new URL('https://www.example.com/shared/next');
      mockWindowLocationFromURL(nextURL);
      window.history.pushState(undefined, nextURL.href);
      await new Promise((resolve) => setTimeout(resolve, 50));

      const nextPageViewIdA = pageViewIdFrom(trackA, 1);
      const nextPageViewIdB = pageViewIdFrom(trackB, 1);
      expect(nextPageViewIdA).toEqual(expect.any(String));
      expect(nextPageViewIdA).not.toBe(pageViewIdA);
      expect(nextPageViewIdB).toBe(nextPageViewIdA);
      expect(getCurrentPageViewId(mockConfig.apiKey)).toBe(nextPageViewIdA);

      await pluginA.teardown?.();
      await pluginB.teardown?.();
    });

    test('should keep separate page view ids for different projects', async () => {
      mockWindowLocationFromURL(new URL('https://www.example.com/projects'));
      const amplitudeA = createMockBrowserClient();
      const amplitudeB = createMockBrowserClient();
      const trackA = jest.spyOn(amplitudeA, 'track').mockReturnValue({
        promise: Promise.resolve({
          code: 200,
          message: '',
          event: { event_type: '[Amplitude] Page Viewed' },
        }),
      });
      const trackB = jest.spyOn(amplitudeB, 'track').mockReturnValue({
        promise: Promise.resolve({
          code: 200,
          message: '',
          event: { event_type: '[Amplitude] Page Viewed' },
        }),
      });
      const otherConfig = { ...mockConfig, apiKey: 'other-api-key' };
      const pluginA = pageViewTrackingPlugin();
      const pluginB = pageViewTrackingPlugin();

      await pluginA.setup?.(mockConfig, amplitudeA);
      await pluginB.setup?.(otherConfig, amplitudeB);

      const pageViewIdA = pageViewIdFrom(trackA, 0);
      const pageViewIdB = pageViewIdFrom(trackB, 0);
      expect(pageViewIdA).toEqual(expect.any(String));
      expect(pageViewIdB).toEqual(expect.any(String));
      expect(pageViewIdB).not.toBe(pageViewIdA);
      expect(getCurrentPageViewId(mockConfig.apiKey)).toBe(pageViewIdA);
      expect(getCurrentPageViewId(otherConfig.apiKey)).toBe(pageViewIdB);

      await pluginA.teardown?.();
      await pluginB.teardown?.();
    });
  });

  describe('execute', () => {
    test('does not convert attribution events into page views during SSR', async () => {
      mockConfig.pageCounter = 0;
      const originalDocument = Object.getOwnPropertyDescriptor(global, 'document');
      const getScope = getGlobalScope as jest.Mock;
      const originalImplementation = getScope.getMockImplementation();
      const amplitude = createMockBrowserClient();

      Object.defineProperty(global, 'document', { configurable: true, value: undefined });
      getScope.mockReturnValue(undefined);

      try {
        const plugin = pageViewTrackingPlugin({ trackOn: 'attribution' });
        await expect(plugin.setup?.(mockConfig, amplitude)).resolves.toBeUndefined();
        const event = {
          event_type: '$identify',
          user_properties: { $set: { utm_source: 'test' }, $unset: { utm_medium: '-' } },
        };
        const result = await plugin.execute?.(event);
        expect(result).toBe(event);
        expect(result?.event_type).toBe('$identify');
        expect(mockConfig.pageCounter).toBe(0);
        expect(amplitude.track.mock.calls).toHaveLength(0);
      } finally {
        if (originalDocument) {
          Object.defineProperty(global, 'document', originalDocument);
        }
        getScope.mockImplementation(originalImplementation);
      }
    });

    test('does not register page tracking when a window-like scope lacks history', async () => {
      mockConfig.pageCounter = 0;
      const getScope = getGlobalScope as jest.Mock;
      const originalImplementation = getScope.getMockImplementation();
      getScope.mockReturnValue({ addEventListener: jest.fn() });

      try {
        const amplitude = createMockBrowserClient();
        const plugin = pageViewTrackingPlugin({ trackOn: 'attribution' });
        await expect(plugin.setup?.(mockConfig, amplitude)).resolves.toBeUndefined();

        const event = {
          event_type: '$identify',
          user_properties: { $set: { utm_source: 'test' } },
        };
        expect(await plugin.execute?.(event)).toBe(event);
        expect(event.event_type).toBe('$identify');
        expect(mockConfig.pageCounter).toBe(0);
        expect(amplitude.track.mock.calls).toHaveLength(0);
      } finally {
        getScope.mockImplementation(originalImplementation);
      }
    });

    test('keeps empty viewport metrics if the global scope disappears after setup', async () => {
      const getScope = getGlobalScope as jest.Mock;
      const originalImplementation = getScope.getMockImplementation();
      const amplitude = createMockBrowserClient();
      const plugin = pageViewTrackingPlugin({ trackOn: 'attribution' });

      try {
        await plugin.setup?.(mockConfig, amplitude);
        getScope.mockReturnValue(undefined);

        const event = await plugin.execute?.({
          event_type: '$identify',
          user_properties: {
            $set: { utm_source: 'amp-test' },
            $unset: Object.fromEntries(Object.keys(BASE_CAMPAIGN).map((key) => [key, '-'])),
          },
        });

        expect(event?.event_type).toBe('[Amplitude] Page Viewed');
        const properties = event?.event_properties as Record<string, unknown> | undefined;
        expect(properties?.['[Amplitude] Min Page Y']).toBe(0);
        expect(properties?.['[Amplitude] Viewport Width']).toBe(0);
      } finally {
        getScope.mockImplementation(originalImplementation);
      }
    });

    test('does not rewrite attribution when a window-like scope lacks event listeners', async () => {
      mockConfig.pageCounter = 0;
      const getScope = getGlobalScope as jest.Mock;
      const originalImplementation = getScope.getMockImplementation();
      getScope.mockReturnValue({ history: window.history });

      try {
        const amplitude = createMockBrowserClient();
        const plugin = pageViewTrackingPlugin({ trackOn: 'attribution' });
        await expect(plugin.setup?.(mockConfig, amplitude)).resolves.toBeUndefined();
        const event = {
          event_type: '$identify',
          user_properties: { $set: { utm_source: 'test' } },
        };
        const result = await plugin.execute?.(event);
        expect(result).toBe(event);
        expect(result?.event_type).toBe('$identify');
        expect(mockConfig.pageCounter).toBe(0);
        expect(amplitude.track.mock.calls).toHaveLength(0);
      } finally {
        getScope.mockImplementation(originalImplementation);
      }
    });

    test('should track page view on attribution', async () => {
      const amplitude = createMockBrowserClient();
      const plugin = pageViewTrackingPlugin({
        trackOn: 'attribution',
      });
      await plugin.setup?.(mockConfig, amplitude);
      const event = await plugin.execute?.({
        event_type: '$identify',
        user_properties: {
          $set: {
            utm_source: 'amp-test',
          },
          $setOnce: {
            initial_dclid: 'EMPTY',
            initial_fbclid: 'EMPTY',
            initial_gbraid: 'EMPTY',
            initial_gclid: 'EMPTY',
            initial_ko_click_id: 'EMPTY',
            initial_li_fat_id: 'EMPTY',
            initial_msclkid: 'EMPTY',
            initial_wbraid: 'EMPTY',
            initial_referrer: 'EMPTY',
            initial_referring_domain: 'EMPTY',
            initial_rdt_cid: 'EMPTY',
            initial_ttclid: 'EMPTY',
            initial_twclid: 'EMPTY',
            initial_utm_campaign: 'EMPTY',
            initial_utm_content: 'EMPTY',
            initial_utm_id: 'EMPTY',
            initial_utm_medium: 'EMPTY',
            initial_utm_source: 'amp-test',
            initial_utm_term: 'EMPTY',
          },
          $unset: {
            dclid: '-',
            fbclid: '-',
            gbraid: '-',
            gclid: '-',
            ko_click_id: '-',
            li_fat_id: '-',
            msclkid: '-',
            wbraid: '-',
            referrer: '-',
            referring_domain: '-',
            rdt_cid: '-',
            ttclid: '-',
            twclid: '-',
            utm_campaign: '-',
            utm_content: '-',
            utm_id: '-',
            utm_medium: '-',
            utm_term: '-',
          },
        },
      });
      expect(event?.event_type).toBe('[Amplitude] Page Viewed');
    });

    test('does not enrich attribution when the browser scope is unavailable', async () => {
      const getScope = getGlobalScope as jest.Mock;
      const originalImplementation = getScope.getMockImplementation();
      getScope.mockReturnValue(undefined);

      try {
        const amplitude = createMockBrowserClient();
        const plugin = pageViewTrackingPlugin({ trackOn: 'attribution' });
        await plugin.setup?.(mockConfig, amplitude);

        const event = {
          event_type: '$identify',
          user_properties: { $set: { utm_source: 'amp-test' } },
        };
        const result = await plugin.execute?.(event);

        expect(result).toBe(event);
        expect(result?.event_type).toBe('$identify');
        expect(amplitude.track.mock.calls).toHaveLength(0);
      } finally {
        getScope.mockImplementation(originalImplementation);
      }
    });

    test('should track attribution page view when session storage is empty', async () => {
      const amplitude = createMockBrowserClient();
      const plugin = pageViewTrackingPlugin({
        trackOn: 'attribution',
      });

      // Clear session storage
      window.sessionStorage.setItem(PAGE_VIEW_SESSION_STORAGE_KEY, 'undefined');

      await plugin.setup?.(mockConfig, amplitude);
      const event = await plugin.execute?.({
        event_type: '$identify',
        user_properties: {
          $set: {
            utm_source: 'amp-test',
          },
          $setOnce: {
            initial_dclid: 'EMPTY',
            initial_fbclid: 'EMPTY',
            initial_gbraid: 'EMPTY',
            initial_gclid: 'EMPTY',
            initial_ko_click_id: 'EMPTY',
            initial_li_fat_id: 'EMPTY',
            initial_msclkid: 'EMPTY',
            initial_wbraid: 'EMPTY',
            initial_referrer: 'EMPTY',
            initial_referring_domain: 'EMPTY',
            initial_rdt_cid: 'EMPTY',
            initial_ttclid: 'EMPTY',
            initial_twclid: 'EMPTY',
            initial_utm_campaign: 'EMPTY',
            initial_utm_content: 'EMPTY',
            initial_utm_id: 'EMPTY',
            initial_utm_medium: 'EMPTY',
            initial_utm_source: 'amp-test',
            initial_utm_term: 'EMPTY',
          },
          $unset: {
            dclid: '-',
            fbclid: '-',
            gbraid: '-',
            gclid: '-',
            ko_click_id: '-',
            li_fat_id: '-',
            msclkid: '-',
            wbraid: '-',
            referrer: '-',
            referring_domain: '-',
            rdt_cid: '-',
            ttclid: '-',
            twclid: '-',
            utm_campaign: '-',
            utm_content: '-',
            utm_id: '-',
            utm_medium: '-',
            utm_term: '-',
          },
        },
      });

      expect(event?.event_type).toBe('[Amplitude] Page Viewed');
      expect(event?.event_properties).not.toHaveProperty('[Amplitude] Page View ID');
    });

    test('should return same event if it is not attribution event', async () => {
      const plugin = pageViewTrackingPlugin({
        trackOn: 'attribution',
      });
      const sentEvent = {
        event_type: '$identify',
        user_properties: {},
      };
      const event = await plugin.execute?.(sentEvent);
      expect(event).toBe(sentEvent);
    });

    test('should return same event if it does not have user_properties', async () => {
      const plugin = pageViewTrackingPlugin({
        trackOn: 'attribution',
      });

      const sentEvent = {
        event_type: '$identify',
      };
      const event = await plugin.execute?.(sentEvent);
      expect(event).toBe(sentEvent);
    });

    test('should return same event if it is not identify event', async () => {
      const plugin = pageViewTrackingPlugin({
        trackOn: 'attribution',
      });

      const sentEvent = {
        event_type: '[Amplitude] Page Viewed',
      };
      const event = await plugin.execute?.(sentEvent);
      expect(event).toBe(sentEvent);
    });

    test('should set the pageCounter', async () => {
      const config = { ...mockConfig };
      config.pageCounter = 0;
      const amplitude = createMockBrowserClient();
      jest.spyOn(amplitude, 'track').mockReturnValue({
        promise: Promise.resolve({
          code: 200,
          message: '',
          event: {
            event_type: defaultPageViewEvent,
          },
        }),
      });

      const plugin = pageViewTrackingPlugin();
      await plugin.setup?.(config, amplitude);
      await plugin.execute?.({ event_type: defaultPageViewEvent });
      expect(config.pageCounter).toBe(1);

      await plugin.execute?.({ event_type: defaultPageViewEvent });
      expect(config.pageCounter).toBe(2);
    });

    test('should not set the pageCounter', async () => {
      const config = { ...mockConfig };
      config.pageCounter = 0;
      const amplitude = createMockBrowserClient();
      jest.spyOn(amplitude, 'track').mockReturnValue({
        promise: Promise.resolve({
          code: 200,
          message: '',
          event: {
            event_type: defaultPageViewEvent,
          },
        }),
      });

      const plugin = pageViewTrackingPlugin();
      await plugin.setup?.(config, amplitude);
      await plugin.execute?.({ event_type: 'other event' });
      expect(config.pageCounter).toBe(0);
    });
  });

  describe('teardown', () => {
    test('does not attempt to remove listeners when no global scope is available', async () => {
      const getScope = getGlobalScope as jest.Mock;
      const originalImplementation = getScope.getMockImplementation();
      getScope.mockReturnValue(undefined);

      try {
        const plugin = pageViewTrackingPlugin();
        await expect(plugin.teardown?.()).resolves.toBeUndefined();
      } finally {
        getScope.mockImplementation(originalImplementation);
      }
    });

    test('should call remove listeners', async () => {
      const amplitude = createMockBrowserClient();
      const removeEventListener = jest.spyOn(window, 'removeEventListener');
      jest.spyOn(amplitude, 'track').mockReturnValueOnce({
        promise: Promise.resolve({
          code: 200,
          message: '',
          event: {
            event_type: 'event_type',
          },
        }),
      });
      const plugin = pageViewTrackingPlugin();
      await plugin.setup?.(mockConfig, amplitude);
      await plugin.teardown?.();
      expect(removeEventListener).toHaveBeenCalledTimes(1);
    });

    test('should call remove listeners without proxy', async () => {
      const removeEventListener = jest.spyOn(window, 'removeEventListener');
      const plugin = pageViewTrackingPlugin();
      await plugin.teardown?.();
      expect(removeEventListener).toHaveBeenCalledTimes(1);
    });

    test('should not restore history.pushState after teardown', async () => {
      /* eslint-disable @typescript-eslint/unbound-method */
      const history = window.history;
      const originalPushState = history.pushState;
      const plugin = pageViewTrackingPlugin({
        trackHistoryChanges: 'all',
      });
      expect(history.pushState).toBe(originalPushState);
      await plugin.setup?.(mockConfig, createMockBrowserClient());
      expect(history.pushState).not.toBe(originalPushState);
      await plugin.teardown?.();
      expect(history.pushState).not.toBe(originalPushState);
      /* eslint-enable @typescript-eslint/unbound-method */
    });
  });

  test('shouldTrackHistoryPageView pathOnly option', () => {
    const url1 = 'https://www.example.com/path/to/page';
    const url2 = 'https://www.example.com/path/to/page?query=1';
    expect(shouldTrackHistoryPageView('all', url1, url2)).toBe(true);
    expect(shouldTrackHistoryPageView('pathOnly', url1, url2)).toBe(false);
  });

  test('shouldTrackHistoryPageView pathOnly option with hash route', () => {
    const url1 = 'https://www.example.com/path/to/page';
    const url2 = 'https://www.example.com/path/to/page#home';
    expect(shouldTrackHistoryPageView('all', url1, url2)).toBe(true);
    expect(shouldTrackHistoryPageView('pathOnly', url1, url2)).toBe(false);
  });

  test('shouldTrackHistoryPageView pathOnly option with null previous url', () => {
    const url1 = 'https://www.example.com/path/to/page';
    const url2 = '';
    expect(shouldTrackHistoryPageView('all', url1, url2)).toBe(true);
    expect(shouldTrackHistoryPageView('pathOnly', url1, url2)).toBe(true);
  });
});

const pageViewIdFrom = (track: jest.SpyInstance, callIndex: number): unknown => {
  const event = track.mock.calls[callIndex]?.[0] as { event_properties?: Record<string, unknown> } | undefined;
  return event?.event_properties?.['[Amplitude] Page View ID'];
};

const mockWindowLocationFromURL = (url: URL) => {
  window.location.href = url.toString();
  window.location.search = url.search;
  window.location.hostname = url.hostname;
  window.location.pathname = url.pathname;
};
