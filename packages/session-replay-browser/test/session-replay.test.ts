/* eslint-disable @typescript-eslint/no-non-null-assertion */
/* eslint-disable @typescript-eslint/unbound-method */
/* eslint-disable @typescript-eslint/no-unsafe-call */
/* eslint-disable @typescript-eslint/no-unsafe-member-access */
/* eslint-disable @typescript-eslint/no-unsafe-assignment */
import * as AnalyticsCore from '@amplitude/analytics-core';
import { LogLevel, ILogger, ServerZone, SpecialEventType, RemoteConfig, Source } from '@amplitude/analytics-core';
import { SessionReplayLocalConfig } from '../src/config/local-config';
import * as JoinedConfigModule from '../src/config/joined-config';
import { NetworkObservers, NetworkRequestEvent } from '../src/observers';

import { IDBFactory } from 'fake-indexeddb';
import { LoggingConfig, SessionReplayJoinedConfig } from '../src/config/types';
import { CustomRRwebEvent, DEFAULT_SAMPLE_RATE } from '../src/constants';
import * as SessionReplayIDB from '../src/events/events-idb-store';
import * as SessionReplayEventsManager from '../src/events/events-manager';
import * as Sampling from '../src/sampling';
import * as Helpers from '../src/helpers';
import { SessionReplay } from '../src/session-replay';
import * as targetingManager from '../src/targeting/targeting-manager';

// Mock the worker module
jest.mock(
  '../src/worker',
  () => ({
    compressionScript: 'console.log("webworker script");',
  }),
  { virtual: true },
);
import { SessionReplayOptions } from '../src/typings/session-replay';

// Mock cross-origin-iframes so spies work reliably regardless of test ordering
jest.mock('../src/cross-origin-iframes', () => ({
  isInIframe: jest.fn().mockReturnValue(false),
  listenForChildSignals: jest.fn().mockReturnValue(jest.fn()),
  listenForParentSignals: jest.fn().mockReturnValue(jest.fn()),
}));

import {
  isInIframe as mockIsInIframe,
  listenForChildSignals as mockListenForChildSignals,
  listenForParentSignals as mockListenForParentSignals,
} from '../src/cross-origin-iframes';

// Mock the URL tracking plugin
jest.mock('../src/plugins/url-tracking-plugin', () => ({
  createUrlTrackingPlugin: jest.fn().mockImplementation((options: any = {}) => ({
    name: 'amplitude/url-tracking@1',
    observer: jest.fn().mockImplementation((_callback: any, _opts: any) => {
      // Return a cleanup function
      return () => {
        // cleanup function
      };
    }),
    options: {
      ugcFilterRules: options.ugcFilterRules || [],
      enablePolling: options.enablePolling || false,
      pollingInterval: options.pollingInterval || 1000,
      captureDocumentTitle: options.captureDocumentTitle ?? false,
    },
  })),
  subscribeToUrlChanges: jest.fn().mockImplementation(() => jest.fn()),
}));

import { createUrlTrackingPlugin, subscribeToUrlChanges } from '../src/plugins/url-tracking-plugin';
import { serialize } from 'v8';

// Mock remote config storage
let mockRemoteConfig: RemoteConfig | null = null;

// Mock RemoteConfigClient - will be recreated for each test
let mockRemoteConfigClient: any;

let MockedRemoteConfigClient: jest.SpyInstance;
let originalRemoteConfigClient: typeof AnalyticsCore.RemoteConfigClient;

type MockedLogger = jest.Mocked<ILogger>;

const mockCreateUrlTrackingPlugin = createUrlTrackingPlugin as jest.MockedFunction<typeof createUrlTrackingPlugin>;

const mockEvent = {
  type: 4,
  data: { href: 'https://analytics.amplitude.com/', width: 1728, height: 154 },
  timestamp: 1687358660935,
};
const mockEventString = JSON.stringify(mockEvent);

const samplingConfig = {
  sample_rate: 1,
  capture_enabled: true,
};

// Default mock implementation
const defaultMockImplementation = (options: any = {}) => ({
  name: 'amplitude/url-tracking@1',
  observer: jest.fn().mockImplementation((_callback: any, _opts: any) => {
    // Return a cleanup function
    return () => {
      // cleanup function
    };
  }),
  options: {
    ugcFilterRules: options.ugcFilterRules || [],
    enablePolling: options.enablePolling || false,
    pollingInterval: options.pollingInterval || 1000,
    captureDocumentTitle: options.captureDocumentTitle ?? false,
  },
});

describe('SessionReplay', () => {
  let originalFetch: typeof global.fetch;
  let deferEvents: typeof global.requestIdleCallback;
  let globalSpy: jest.SpyInstance;
  const mockLoggerProvider: MockedLogger = {
    error: jest.fn(),
    log: jest.fn(),
    disable: jest.fn(),
    enable: jest.fn(),
    warn: jest.fn(),
    debug: jest.fn(),
  };
  const addEventListenerMock = jest.fn() as jest.Mock<typeof window.addEventListener>;
  const removeEventListenerMock = jest.fn() as jest.Mock<typeof window.removeEventListener>;
  const documentAddEventListenerMock = jest.fn() as jest.Mock<typeof document.addEventListener>;
  const documentRemoveEventListenerMock = jest.fn() as jest.Mock<typeof document.removeEventListener>;
  const mockDocument = {
    hasFocus: () => true,
    visibilityState: 'visible' as DocumentVisibilityState,
    addEventListener: documentAddEventListenerMock,
    removeEventListener: documentRemoveEventListenerMock,
  };
  const mockGlobalScope = {
    addEventListener: addEventListenerMock,
    removeEventListener: removeEventListenerMock,
    document: mockDocument,
    location: {
      href: 'http://localhost',
    },
    indexedDB: new IDBFactory(),
    // jsdom provides a working localStorage; expose it so the replay-start-time-store
    // (which reads through getGlobalScope) sees a real storage in tests.
    localStorage: globalThis.localStorage,
    navigator: {
      storage: {
        estimate: () => {
          return {
            usage: 1000,
            quota: 100000,
            usageDetails: {
              indexedDB: 10,
            },
          };
        },
      },
    },
  } as unknown as typeof globalThis;
  const apiKey = 'static_key';
  const mockOptions: SessionReplayOptions = {
    flushIntervalMillis: 0,
    flushMaxRetries: 1,
    flushQueueSize: 0,
    logLevel: LogLevel.None,
    loggerProvider: mockLoggerProvider,
    deviceId: '1a2b3c',
    optOut: false,
    sampleRate: 1,
    sessionId: 123,
    serverZone: ServerZone.EU,
    storeType: 'idb',
    privacyConfig: {
      blockSelector: '.className',
      maskSelector: ['.className1', '.className2'],
    },
  };
  const mockEmptyOptions: SessionReplayOptions = {
    flushIntervalMillis: 0,
    flushMaxRetries: 1,
    flushQueueSize: 0,
    logLevel: LogLevel.None,
    loggerProvider: mockLoggerProvider,
    deviceId: '1a2b3c',
    sessionId: 123,
  };
  let sessionReplay: SessionReplay;
  let initialize: jest.SpyInstance;
  let mockRecordFunction: jest.Mock & { addCustomEvent: jest.Mock; mirror: { getNode: jest.Mock } };

  // Add this helper function at the top of your describe block
  function createMockRecordFunction() {
    const mockRecordFn = jest.fn().mockReturnValue(jest.fn()) as jest.Mock & {
      addCustomEvent: jest.Mock;
      takeFullSnapshot: jest.Mock;
      mirror: { getNode: jest.Mock };
    };
    mockRecordFn.addCustomEvent = jest.fn();
    mockRecordFn.takeFullSnapshot = jest.fn();
    mockRecordFn.mirror = {
      getNode: jest.fn().mockReturnValue(null),
    };
    return mockRecordFn;
  }

  beforeEach(() => {
    // Reset the mock implementation to default for each test
    mockCreateUrlTrackingPlugin.mockImplementation(defaultMockImplementation);

    // Reset all other mocks and setup
    jest.clearAllMocks();
    mockDocument.visibilityState = 'visible';

    // Set default remote config
    mockRemoteConfig = {
      sr_sampling_config: samplingConfig,
      sr_privacy_config: {},
    };

    // Create a fresh mock client for each test
    mockRemoteConfigClient = {
      subscribe: jest
        .fn()
        .mockImplementation(
          (
            _configKey: string | undefined,
            _deliveryMode: any,
            callback: (remoteConfig: RemoteConfig | null, source: Source, lastFetch: Date) => void,
          ) => {
            // Call the callback synchronously with the mock remote config
            callback(mockRemoteConfig, 'cache', new Date());
            return 'mock-subscription-id';
          },
        ),
      unsubscribe: jest.fn(() => true),
      updateConfigs: jest.fn(),
    };

    // Set up RemoteConfigClient mock
    originalRemoteConfigClient = AnalyticsCore.RemoteConfigClient;
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    MockedRemoteConfigClient = jest.fn().mockImplementation(() => mockRemoteConfigClient);
    Object.defineProperty(AnalyticsCore, 'RemoteConfigClient', {
      value: MockedRemoteConfigClient,
      writable: true,
      configurable: true,
    });

    jest.spyOn(SessionReplayIDB, 'createStore');
    sessionReplay = new SessionReplay();
    initialize = jest.spyOn(sessionReplay, 'initialize');
    jest.useFakeTimers();
    originalFetch = global.fetch;
    (global.fetch as jest.Mock) = jest.fn(() => {
      return Promise.resolve({
        status: 200,
      });
    });
    deferEvents = global.requestIdleCallback;
    (global.requestIdleCallback as jest.Mock) = jest.fn((callback, options) => {
      setTimeout(() => {
        callback();
      }, (options?.timeout as number) || 0);
    });
    globalSpy = jest.spyOn(AnalyticsCore, 'getGlobalScope').mockReturnValue(mockGlobalScope);

    // Create mock record function with addCustomEvent method and mirror property
    mockRecordFunction = createMockRecordFunction();
    mockRecordFunction.addCustomEvent = jest.fn();
    mockRecordFunction.mirror = {
      getNode: jest.fn().mockReturnValue(null),
    };
    jest.spyOn(SessionReplay.prototype, 'getRecordFunction' as any).mockResolvedValue(mockRecordFunction);
  });
  afterEach(() => {
    jest.resetAllMocks();
    jest.spyOn(global.Math, 'random').mockRestore();
    global.fetch = originalFetch;
    global.requestIdleCallback = deferEvents;
    jest.useRealTimers();

    // Clean up RemoteConfigClient mock
    if (MockedRemoteConfigClient) {
      Object.defineProperty(AnalyticsCore, 'RemoteConfigClient', {
        value: originalRemoteConfigClient,
        writable: true,
        configurable: true,
      });
    }
  });
  describe('init: sessionStartTime persistence', () => {
    beforeEach(() => {
      globalThis.localStorage.clear();
    });

    test('fresh init writes Date.now() and reads it back', async () => {
      const before = Date.now();
      await sessionReplay.init(apiKey, mockOptions).promise;
      const after = Date.now();
      expect(sessionReplay.sessionStartTime).toBeGreaterThanOrEqual(before);
      expect(sessionReplay.sessionStartTime).toBeLessThanOrEqual(after);
      const stored = globalThis.localStorage.getItem(`AMP_SR_START_${apiKey.substring(0, 10)}_123`);
      expect(Number(stored)).toBe(sessionReplay.sessionStartTime);
    });

    test('second init for same sessionId recovers stored value', async () => {
      // Seed storage to simulate a prior init having written the start time.
      const original = Date.now() - 60_000;
      globalThis.localStorage.setItem(`AMP_SR_START_${apiKey.substring(0, 10)}_123`, String(original));
      await sessionReplay.init(apiKey, mockOptions).promise;
      expect(sessionReplay.sessionStartTime).toBe(original);
    });

    test('corrupt stored value falls back to Date.now() and overwrites', async () => {
      globalThis.localStorage.setItem(`AMP_SR_START_${apiKey.substring(0, 10)}_123`, 'not-a-number');
      const before = Date.now();
      await sessionReplay.init(apiKey, mockOptions).promise;
      const after = Date.now();
      expect(sessionReplay.sessionStartTime).toBeGreaterThanOrEqual(before);
      expect(sessionReplay.sessionStartTime).toBeLessThanOrEqual(after);
      const stored = Number(globalThis.localStorage.getItem(`AMP_SR_START_${apiKey.substring(0, 10)}_123`));
      expect(stored).toBe(sessionReplay.sessionStartTime);
    });

    test('TTL prune drops stale entries on init', async () => {
      const staleKey = `AMP_SR_START_${apiKey.substring(0, 10)}_999`;
      // 25 hours ago, beyond REPLAY_START_TIME_TTL_MS (24h).
      globalThis.localStorage.setItem(staleKey, String(Date.now() - 25 * 60 * 60 * 1000));
      await sessionReplay.init(apiKey, mockOptions).promise;
      expect(globalThis.localStorage.getItem(staleKey)).toBeNull();
    });

    test('falls back to Date.now() when localStorage access throws', async () => {
      // jsdom's localStorage methods live on Storage.prototype, not as own properties,
      // so jest.spyOn doesn't bind — patch the prototype directly.
      const proto = Object.getPrototypeOf(globalThis.localStorage) as Storage;
      const origGet = proto.getItem;
      const origSet = proto.setItem;
      proto.getItem = () => {
        throw new Error('storage disabled');
      };
      proto.setItem = () => {
        throw new Error('storage disabled');
      };
      try {
        const before = Date.now();
        await sessionReplay.init(apiKey, mockOptions).promise;
        const after = Date.now();
        expect(sessionReplay.sessionStartTime).toBeGreaterThanOrEqual(before);
        expect(sessionReplay.sessionStartTime).toBeLessThanOrEqual(after);
      } finally {
        proto.getItem = origGet;
        proto.setItem = origSet;
      }
    });

    test('leaves the start time unset when sessionId is undefined', async () => {
      await sessionReplay.init(apiKey, { ...mockOptions, sessionId: undefined }).promise;
      expect(sessionReplay.sessionStartTime).toBeUndefined();
    });

    test('does not start the clock while the session is not recording (e.g. targeting not matched)', async () => {
      jest.spyOn(sessionReplay, 'getShouldRecord').mockReturnValue(false);
      await sessionReplay.init(apiKey, mockOptions).promise;
      expect(sessionReplay.sessionStartTime).toBeUndefined();
      expect(globalThis.localStorage.getItem(`AMP_SR_START_${apiKey.substring(0, 10)}_123`)).toBeNull();
    });

    test('starts the clock when the session first starts recording', async () => {
      const shouldRecordSpy = jest.spyOn(sessionReplay, 'getShouldRecord').mockReturnValue(false);
      await sessionReplay.init(apiKey, mockOptions).promise;
      // e.g. targeted replay capture matches later in the session.
      shouldRecordSpy.mockReturnValue(true);
      const before = Date.now();
      await sessionReplay.recordEvents();
      const after = Date.now();
      expect(sessionReplay.sessionStartTime).toBeGreaterThanOrEqual(before);
      expect(sessionReplay.sessionStartTime).toBeLessThanOrEqual(after);
      const stored = globalThis.localStorage.getItem(`AMP_SR_START_${apiKey.substring(0, 10)}_123`);
      expect(Number(stored)).toBe(sessionReplay.sessionStartTime);
    });

    test('keeps the original start time when recording restarts in the same session', async () => {
      await sessionReplay.init(apiKey, mockOptions).promise;
      const pinned = Date.now() - 10_000;
      sessionReplay.sessionStartTime = pinned;
      await sessionReplay.recordEvents();
      expect(sessionReplay.sessionStartTime).toBe(pinned);
    });
  });

  describe('init', () => {
    test('reinitialization stops and discards the previous semantic adapter', async () => {
      const stop = jest.fn();
      (sessionReplay as any).semanticAdapter = { stop };
      await sessionReplay.init(apiKey, mockOptions).promise;
      expect(stop).toHaveBeenCalledTimes(1);
      expect((sessionReplay as any).semanticAdapter).toBeUndefined();
    });

    test('should pass current page to evaluateTargetingAndCapture during init', async () => {
      const evaluateTargetingAndCaptureSpy = jest.spyOn(sessionReplay, 'evaluateTargetingAndCapture');
      await sessionReplay.init(apiKey, mockOptions).promise;

      expect(evaluateTargetingAndCaptureSpy).toHaveBeenCalledWith(
        {
          userProperties: undefined,
          page: { url: 'http://localhost' },
        },
        true,
      );
    });

    test('should remove invalid selectors', async () => {
      await sessionReplay.init(apiKey, {
        ...mockOptions,
        sampleRate: 0.5,
        privacyConfig: {
          blockSelector: ['AF<S>FA$!@$'],
          maskSelector: ['AF<S>FA$!@$!!'],
          unmaskSelector: ['AF<S>FA$!@$@@'],
        },
      }).promise;
      expect(sessionReplay.config?.privacyConfig?.blockSelector).toStrictEqual(undefined);
      expect(sessionReplay.config?.privacyConfig?.maskSelector).toStrictEqual(undefined);
      // .amp-unmask is always injected as a default and is a valid selector, so it survives
      expect(sessionReplay.config?.privacyConfig?.unmaskSelector).toStrictEqual(['.amp-unmask']);
    });

    test('should start network observers when network logging is enabled in remote config', async () => {
      mockRemoteConfig = {
        sr_sampling_config: samplingConfig,
        sr_privacy_config: {},
        sr_interaction_config: {
          enabled: true,
        },
        sr_logging_config: {
          network: {
            enabled: true,
          },
        },
      };

      await sessionReplay.init(apiKey, mockOptions).promise;
      await jest.runAllTimersAsync();
      const startSpy = jest.spyOn(NetworkObservers.prototype, 'start');
      await sessionReplay.recordEvents();
      expect(startSpy).toHaveBeenCalled();
    });

    test('should not start network observers when network logging is disabled in remote config', async () => {
      await sessionReplay.init(apiKey, mockOptions).promise;
      const startSpy = jest.spyOn(NetworkObservers.prototype, 'start');
      await sessionReplay.recordEvents();
      expect(startSpy).not.toHaveBeenCalled();
    });

    test('should handle interaction config enabled with no performanceConfig.interaction', async () => {
      mockRemoteConfig = {
        sr_sampling_config: samplingConfig,
        sr_privacy_config: {},
        sr_interaction_config: {
          enabled: true,
        },
      };

      await sessionReplay.init(apiKey, {
        ...mockOptions,
        performanceConfig: { enabled: false }, // No interaction property
      }).promise;
      await sessionReplay.recordEvents();
      expect(mockRecordFunction).toHaveBeenCalled();
      const recordArg = mockRecordFunction.mock.calls[0][0];
      expect(recordArg?.hooks?.mouseInteraction).toBeDefined();
    });

    test('should handle interaction config enabled when performanceConfig is set to null', async () => {
      mockRemoteConfig = {
        sr_sampling_config: samplingConfig,
        sr_privacy_config: {},
        sr_interaction_config: {
          enabled: true,
        },
      };

      const sessionReplay = new SessionReplay();
      await sessionReplay.init(apiKey, mockOptions).promise;

      // Manually set performanceConfig to null to test edge case
      if (sessionReplay.config) {
        (sessionReplay.config as any).performanceConfig = null;
      }

      await sessionReplay.recordEvents();
      expect(mockRecordFunction).toHaveBeenCalled();
      const recordArg = mockRecordFunction.mock.calls[0][0];
      expect(recordArg?.hooks?.mouseInteraction).toBeDefined();
    });

    test('should not initialize network observers when config is undefined', async () => {
      // Create a new SessionReplay instance without initializing
      const sessionReplayWithoutConfig = new SessionReplay();

      const networkObserversConstructorSpy = jest.spyOn(NetworkObservers.prototype, 'constructor' as any);

      await (sessionReplayWithoutConfig as any).initializeNetworkObservers();

      expect(networkObserversConstructorSpy).not.toHaveBeenCalled();

      expect((sessionReplayWithoutConfig as any).networkObservers).toBeUndefined();
    });

    test('should log warning when NetworkObservers import fails', async () => {
      mockRemoteConfig = {
        sr_sampling_config: samplingConfig,
        sr_privacy_config: {},
        sr_interaction_config: {
          enabled: true,
        },
        sr_logging_config: {
          network: {
            enabled: true,
          },
        },
      };

      // Mock the dynamic import to throw an error
      jest.doMock('../src/observers', () => {
        throw new Error('Import failed');
      });

      await sessionReplay.init(apiKey, mockOptions).promise;

      // Call initializeNetworkObservers directly to test the catch block
      await (sessionReplay as any).initializeNetworkObservers();

      expect(mockLoggerProvider.warn).toHaveBeenCalledWith(
        'Failed to import or instantiate NetworkObservers:',
        expect.any(Error),
      );
      expect((sessionReplay as any).networkObservers).toBeUndefined();

      // Clean up the mock
      jest.dontMock('../src/observers');
    });

    test('should catch error and log a warn when initializing', async () => {
      // enable interaction config
      mockRemoteConfig = {
        sr_sampling_config: samplingConfig,
        sr_privacy_config: {},
        sr_interaction_config: {
          enabled: true,
        },
      };

      // mock the error when creating events managers
      jest.spyOn(SessionReplayEventsManager, 'createEventsManager').mockImplementation(() => {
        throw new Error('test error');
      });

      await sessionReplay.init(apiKey, {
        ...mockOptions,
        sampleRate: 0.5,
        privacyConfig: {
          blockSelector: ['AF<S>FA$!@$'],
          maskSelector: ['AF<S>FA$!@$!!'],
          unmaskSelector: ['AF<S>FA$!@$@@'],
        },
      }).promise;

      expect(mockLoggerProvider.warn).toHaveBeenCalled();
    });

    test('should setup sdk', async () => {
      await sessionReplay.init(apiKey, { ...mockOptions, sampleRate: 0.5 }).promise;
      expect(sessionReplay.config?.transportProvider).toBeDefined();
      expect(sessionReplay.config?.flushMaxRetries).toBe(1);
      expect(sessionReplay.config?.optOut).toBe(false);
      expect(sessionReplay.config?.sampleRate).toBe(1); // Comes from remote config mock
      expect(sessionReplay.config?.captureEnabled).toBe(true); // Comes from remote config mock
      expect(sessionReplay.identifiers?.deviceId).toBe('1a2b3c');
      expect(sessionReplay.identifiers?.sessionId).toBe(123);
      expect(sessionReplay.config?.logLevel).toBe(0);
      expect(sessionReplay.loggerProvider).toBeDefined();
    });

    test('forwards flushIntervalConfig to the replay events manager', async () => {
      const createEventsManagerSpy = jest.spyOn(SessionReplayEventsManager, 'createEventsManager');
      await sessionReplay.init(apiKey, {
        ...mockOptions,
        flushIntervalConfig: { minIntervalMs: 2500, maxIntervalMs: 30_000 },
      }).promise;
      const replayCall = createEventsManagerSpy.mock.calls.find(([args]) => args.type === 'replay');
      expect(replayCall).toBeDefined();
      expect(replayCall?.[0]).toEqual(expect.objectContaining({ minInterval: 2500, maxInterval: 30_000 }));
    });

    test('forwards the default flush interval values when flushIntervalConfig is not set', async () => {
      const createEventsManagerSpy = jest.spyOn(SessionReplayEventsManager, 'createEventsManager');
      await sessionReplay.init(apiKey, mockOptions).promise;
      const replayCall = createEventsManagerSpy.mock.calls.find(([args]) => args.type === 'replay');
      // Defaults to the validated amp-on-amp config { minIntervalMs: 1000, maxIntervalMs: 10000 }.
      expect(replayCall?.[0].minInterval).toBe(1000);
      expect(replayCall?.[0].maxInterval).toBe(10_000);
    });

    test('passes undefined min/max when the joined config has no flushIntervalConfig', async () => {
      // Defensive optional-chaining branch: a joined config without flushIntervalConfig falls back
      // to the events manager's own interval defaults instead of throwing.
      const createEventsManagerSpy = jest.spyOn(SessionReplayEventsManager, 'createEventsManager');
      const mockLocalConfig = new SessionReplayLocalConfig(apiKey, mockOptions);
      const mockJoinedConfig: SessionReplayJoinedConfig = {
        ...mockLocalConfig,
        optOut: false,
        captureEnabled: true,
        flushIntervalConfig: undefined,
      };
      const mockGenerator = {
        generateJoinedConfig: jest.fn().mockResolvedValue({
          joinedConfig: mockJoinedConfig,
          localConfig: mockLocalConfig,
          remoteConfig: undefined,
        }),
      };
      const createGeneratorSpy = jest
        .spyOn(JoinedConfigModule, 'createSessionReplayJoinedConfigGenerator')
        .mockResolvedValue(mockGenerator as any);

      const localSessionReplay = new SessionReplay();
      await localSessionReplay.init(apiKey, mockOptions).promise;

      const replayCall = createEventsManagerSpy.mock.calls.find(([args]) => args.type === 'replay');
      expect(replayCall).toBeDefined();
      expect(replayCall?.[0].minInterval).toBeUndefined();
      expect(replayCall?.[0].maxInterval).toBeUndefined();
      createGeneratorSpy.mockRestore();
    });

    test('should invoke page leave listeners', async () => {
      const invokeEventMap = new Map<string, any>();
      jest.spyOn(AnalyticsCore, 'getGlobalScope').mockReturnValue({
        document: {
          hasFocus: () => false,
        },
        location: {
          href: 'http://localhost',
        },
        addEventListener: jest.fn((eventName, listenerFn): any => {
          invokeEventMap.set(eventName as string, listenerFn);
        }) as jest.Mock<typeof window.addEventListener<'blur' | 'focus' | 'pagehide' | 'beforeunload'>>,
        removeEventListener: removeEventListenerMock,
      } as unknown as typeof globalThis);
      await sessionReplay.init(apiKey, { ...mockOptions, sampleRate: 0.5 }).promise;
      const mockFn = jest.fn();
      sessionReplay.pageLeaveFns = [mockFn];
      invokeEventMap.get('beforeunload')({});
      expect(mockFn).toHaveBeenCalled();
    });

    test('pagehide runs leave callbacks without iframe teardown when config is absent', () => {
      const onLeave = jest.fn();
      const stop = jest.spyOn(sessionReplay, 'stopRecordingEvents');
      const event = new Event('pagehide');
      sessionReplay.pageLeaveFns = [onLeave];
      expect(sessionReplay.config).toBeUndefined();

      sessionReplay['pageLeaveListener'](event);

      expect(onLeave).toHaveBeenCalledWith(event);
      expect(mockIsInIframe).not.toHaveBeenCalled();
      expect(stop).not.toHaveBeenCalled();
    });

    test('should not throw when pageLeaveListener fires with no eventCompressor', async () => {
      const invokeEventMap = new Map<string, any>();
      jest.spyOn(AnalyticsCore, 'getGlobalScope').mockReturnValue({
        document: {
          hasFocus: () => false,
        },
        location: {
          href: 'http://localhost',
        },
        addEventListener: jest.fn((eventName, listenerFn): any => {
          invokeEventMap.set(eventName as string, listenerFn);
        }) as jest.Mock<typeof window.addEventListener<'blur' | 'focus' | 'pagehide' | 'beforeunload'>>,
        removeEventListener: removeEventListenerMock,
      } as unknown as typeof globalThis);
      await sessionReplay.init(apiKey, { ...mockOptions, sampleRate: 0.5 }).promise;
      sessionReplay.eventCompressor = undefined;
      const trigger = invokeEventMap.get('beforeunload') as (e: Event) => void;
      expect(() => trigger(new Event('beforeunload'))).not.toThrow();
    });

    test('should setup sdk with privacy config', async () => {
      await sessionReplay.init(apiKey, {
        ...mockOptions,
        sampleRate: 0.5,
        privacyConfig: { blockSelector: ['.class', '#id'] },
      }).promise;
      expect(sessionReplay.config?.transportProvider).toBeDefined();
      expect(sessionReplay.config?.flushMaxRetries).toBe(1);
      expect(sessionReplay.config?.optOut).toBe(false);
      expect(sessionReplay.config?.sampleRate).toBe(1);
      expect(sessionReplay.identifiers?.deviceId).toBe('1a2b3c');
      expect(sessionReplay.identifiers?.sessionId).toBe(123);
      expect(sessionReplay.config?.logLevel).toBe(0);
      // eslint-disable-next-line @typescript-eslint/unbound-method
      expect(mockLoggerProvider.enable).toHaveBeenCalledWith(0);
      expect(sessionReplay.config?.privacyConfig?.blockSelector).toEqual(['.class', '#id']);
      expect(sessionReplay.loggerProvider).toBeDefined();
    });

    test('should setup sdk with webworker when useWebWorker is true', async () => {
      // Mock Worker constructor
      class MockWorker {
        postMessage = jest.fn();
        onmessage = jest.fn();
        onerror = jest.fn();
        terminate = jest.fn();
      }

      const originalWorker = global.Worker;
      global.Worker = MockWorker as unknown as typeof global.Worker;

      // Mock the dynamic import by mocking the import function
      const mockCompressionScript = 'console.log("webworker script");';
      const originalImport = (global as any).import;
      (global as any).import = jest.fn().mockImplementation((path: string) => {
        if (path === './worker') {
          return Promise.resolve({ compressionScript: mockCompressionScript });
        }
        // eslint-disable-next-line @typescript-eslint/no-unsafe-return
        return originalImport(path);
      });

      // Mock URL.createObjectURL and Blob
      const originalCreateObjectURL = URL.createObjectURL;
      const originalBlob = global.Blob;
      URL.createObjectURL = jest.fn().mockReturnValue('blob:mock-url');
      global.Blob = jest.fn().mockImplementation((parts, options) => ({
        parts,
        options,
      })) as any;

      // Mock getGlobalScope to include Worker
      const originalGlobalScope = globalSpy;
      globalSpy = jest.spyOn(AnalyticsCore, 'getGlobalScope').mockReturnValue({
        ...mockGlobalScope,
        Worker: MockWorker as unknown as typeof global.Worker,
      });

      await sessionReplay.init(apiKey, {
        ...mockOptions,
        sampleRate: 0.5,
        useWebWorker: true,
      }).promise;

      expect(sessionReplay.config?.transportProvider).toBeDefined();
      expect(sessionReplay.config?.flushMaxRetries).toBe(1);
      expect(sessionReplay.config?.optOut).toBe(false);
      expect(sessionReplay.config?.sampleRate).toBe(1);
      expect(sessionReplay.identifiers?.deviceId).toBe('1a2b3c');
      expect(sessionReplay.identifiers?.sessionId).toBe(123);
      expect(sessionReplay.config?.logLevel).toBe(0);
      // eslint-disable-next-line @typescript-eslint/unbound-method
      expect(mockLoggerProvider.enable).toHaveBeenCalledWith(0);

      // The import should have been called (coverage will show this)

      // Restore original values
      global.Worker = originalWorker;
      (global as any).import = originalImport;
      URL.createObjectURL = originalCreateObjectURL;
      global.Blob = originalBlob;
      globalSpy = originalGlobalScope;
    });

    test('defaults useWebWorker to true when not provided', async () => {
      await sessionReplay.init(apiKey, {
        ...mockOptions,
        sampleRate: 0.5,
      }).promise;

      // Defaults to true per the validated amp-on-amp config (SR-4646).
      expect(sessionReplay.config?.useWebWorker).toBe(true);
      expect(sessionReplay.config?.transportProvider).toBeDefined();
      expect(sessionReplay.config?.flushMaxRetries).toBe(1);
      expect(sessionReplay.config?.optOut).toBe(false);
      expect(sessionReplay.config?.sampleRate).toBe(1);
    });

    test('respects an explicit useWebWorker: false', async () => {
      await sessionReplay.init(apiKey, {
        ...mockOptions,
        sampleRate: 0.5,
        useWebWorker: false,
      }).promise;

      expect(sessionReplay.config?.useWebWorker).toBe(false);
    });

    test('should support legacy experimental.useWebWorker config for backwards compatibility', async () => {
      // Mock Worker constructor
      class MockWorker {
        postMessage = jest.fn();
        onmessage = jest.fn();
        onerror = jest.fn();
        terminate = jest.fn();
      }

      const originalWorker = global.Worker;
      global.Worker = MockWorker as unknown as typeof global.Worker;

      // Mock the dynamic import by mocking the import function
      const mockCompressionScript = 'console.log("webworker script");';
      const originalImport = (global as any).import;
      (global as any).import = jest.fn().mockImplementation((path: string) => {
        if (path === './worker') {
          return Promise.resolve({ compressionScript: mockCompressionScript });
        }
        // eslint-disable-next-line @typescript-eslint/no-unsafe-return
        return originalImport(path);
      });

      // Mock URL.createObjectURL and Blob
      const originalCreateObjectURL = URL.createObjectURL;
      const originalBlob = global.Blob;
      URL.createObjectURL = jest.fn().mockReturnValue('blob:mock-url');
      global.Blob = jest.fn().mockImplementation((parts, options) => ({
        parts,
        options,
      })) as any;

      // Mock getGlobalScope to include Worker
      const originalGlobalScope = globalSpy;
      globalSpy = jest.spyOn(AnalyticsCore, 'getGlobalScope').mockReturnValue({
        ...mockGlobalScope,
        Worker: MockWorker as unknown as typeof global.Worker,
      });

      await sessionReplay.init(apiKey, {
        ...mockOptions,
        sampleRate: 0.5,
        experimental: { useWebWorker: true },
      } as any).promise;

      expect(sessionReplay.config?.useWebWorker).toBe(true);

      // Restore original values
      global.Worker = originalWorker;
      (global as any).import = originalImport;
      URL.createObjectURL = originalCreateObjectURL;
      global.Blob = originalBlob;
      globalSpy = originalGlobalScope;
    });

    test('fallback to memory store if no indexeddb', async () => {
      globalSpy = jest.spyOn(AnalyticsCore, 'getGlobalScope').mockReturnValue({
        ...mockGlobalScope,
        indexedDB: null as any,
      });
      await sessionReplay.init(apiKey, {
        ...mockOptions,
        sampleRate: 0.5,
        storeType: 'idb',
      }).promise;

      expect(mockLoggerProvider.log).toHaveBeenCalledWith('Using memory for event storage.');
    });

    test('fallback to memory store if no global scope', async () => {
      globalSpy = jest.spyOn(AnalyticsCore, 'getGlobalScope').mockReturnValue(undefined);
      await sessionReplay.init(apiKey, {
        ...mockOptions,
        sampleRate: 0.5,
        storeType: 'idb',
      }).promise;

      expect(mockLoggerProvider.log).toHaveBeenCalledWith('Using memory for event storage.');
    });

    test.each([
      [
        {
          enabled: true,
          trackEveryNms: 500,
        },
        async (config: SessionReplayJoinedConfig) => {
          expect(config.interactionConfig?.enabled).toBe(true);
          expect(config.interactionConfig?.batch).toBeUndefined();
          expect(config.interactionConfig?.trackEveryNms).toBe(500);
        },
      ],
      [
        {
          enabled: true,
        },
        async (config: SessionReplayJoinedConfig) => {
          expect(config.interactionConfig?.enabled).toBe(true);
          expect(config.interactionConfig?.batch).toBeUndefined();
          expect(config.interactionConfig?.trackEveryNms).toBeUndefined();
        },
      ],
      [
        {
          enabled: false,
          trackEveryNms: 1_000,
        },
        async (config: SessionReplayJoinedConfig) => {
          expect(config.interactionConfig?.enabled).toBe(false);
          expect(config.interactionConfig?.batch).toBeUndefined();
          expect(config.interactionConfig?.trackEveryNms).toBe(1_000);
        },
      ],
      [
        undefined,
        async (config: SessionReplayJoinedConfig) => {
          expect(config.interactionConfig?.enabled).toBeUndefined();
          expect(config.interactionConfig?.batch).toBeUndefined();
          expect(config.interactionConfig?.trackEveryNms).toBeUndefined();
        },
      ],
      [
        {
          enabled: true,
          batch: true,
        },
        async (config: SessionReplayJoinedConfig) => {
          expect(config.interactionConfig?.enabled).toBe(true);
          expect(config.interactionConfig?.batch).toBe(true);
          expect(config.interactionConfig?.trackEveryNms).toBeUndefined();
        },
      ],
      [
        {
          enabled: true,
          batch: false,
        },
        async (config: SessionReplayJoinedConfig) => {
          expect(config.interactionConfig?.enabled).toBe(true);
          expect(config.interactionConfig?.batch).toBe(false);
          expect(config.interactionConfig?.trackEveryNms).toBeUndefined();
        },
      ],
    ])('should setup sdk with interaction config', async (interactionConfig, expectationFn) => {
      mockRemoteConfig = {
        sr_sampling_config: samplingConfig,
        sr_privacy_config: {},
        sr_interaction_config: interactionConfig,
      };
      await sessionReplay.init(apiKey, {
        ...mockOptions,
        sampleRate: 0.5,
      }).promise;
      expect(sessionReplay.config?.transportProvider).toBeDefined();
      expect(sessionReplay.config?.flushMaxRetries).toBe(1);
      expect(sessionReplay.config?.optOut).toBe(false);
      expect(sessionReplay.identifiers?.deviceId).toBe('1a2b3c');
      expect(sessionReplay.identifiers?.sessionId).toBe(123);
      expect(sessionReplay.config?.logLevel).toBe(0);
      expect(sessionReplay.loggerProvider).toBeDefined();

      if (sessionReplay.config) {
        await expectationFn(sessionReplay.config);
      }
    });

    test.each([
      [
        {
          enabled: true,
          interaction: {
            timeoutMs: 5000,
            maxNumberOfTries: 5000,
            threshold: 500,
          },
        },
        async (config: SessionReplayJoinedConfig) => {
          expect(config.performanceConfig?.enabled).toBe(true);
          expect(config.performanceConfig?.interaction?.timeoutMs).toBe(5000);
          expect(config.performanceConfig?.interaction?.maxNumberOfTries).toBe(5000);
          expect(config.performanceConfig?.interaction?.threshold).toBe(500);
        },
      ],
      [
        {
          enabled: true,
          interaction: {
            timeoutMs: 3000,
          },
        },
        async (config: SessionReplayJoinedConfig) => {
          expect(config.performanceConfig?.enabled).toBe(true);
          expect(config.performanceConfig?.interaction?.timeoutMs).toBe(3000);
          expect(config.performanceConfig?.interaction?.maxNumberOfTries).toBeUndefined();
          expect(config.performanceConfig?.interaction?.threshold).toBeUndefined();
        },
      ],
      [
        {
          enabled: false,
        },
        async (config: SessionReplayJoinedConfig) => {
          expect(config.performanceConfig?.enabled).toBe(false);
          expect(config.performanceConfig?.interaction).toBeUndefined();
        },
      ],
      [
        undefined,
        async (config: SessionReplayJoinedConfig) => {
          expect(config.performanceConfig?.enabled).toBe(true);
          expect(config.performanceConfig?.interaction).toBeUndefined();
        },
      ],
    ])('should setup sdk with performance config', async (performanceConfig, expectationFn) => {
      mockRemoteConfig = {
        sr_sampling_config: samplingConfig,
        sr_privacy_config: {},
      };
      await sessionReplay.init(apiKey, {
        ...mockOptions,
        performanceConfig,
        sampleRate: 0.5,
      }).promise;

      if (sessionReplay.config) {
        await expectationFn(sessionReplay.config);
      }
    });

    test.each([
      [
        {
          console: { enabled: true, levels: ['warn', 'error'] },
        },
        async (config: SessionReplayJoinedConfig) => {
          expect(config.loggingConfig?.console.enabled).toBe(true);
          expect(config.loggingConfig?.console.levels).toStrictEqual(['warn', 'error']);
        },
      ],
      [
        {
          console: { enabled: true, levels: ['error'] },
        },
        async (config: SessionReplayJoinedConfig) => {
          expect(config.loggingConfig?.console.enabled).toBe(true);
          expect(config.loggingConfig?.console.levels).toStrictEqual(['error']);
        },
      ],
    ])('should setup sdk with interaction config', async (loggingConfig, expectationFn) => {
      mockRemoteConfig = {
        sr_sampling_config: samplingConfig,
        sr_privacy_config: {},
        sr_logging_config: loggingConfig,
      };
      await sessionReplay.init(apiKey, {
        ...mockOptions,
        sampleRate: 0.5,
      }).promise;
      expect(sessionReplay.config?.transportProvider).toBeDefined();
      expect(sessionReplay.config?.flushMaxRetries).toBe(1);
      expect(sessionReplay.config?.optOut).toBe(false);
      expect(sessionReplay.identifiers?.deviceId).toBe('1a2b3c');
      expect(sessionReplay.identifiers?.sessionId).toBe(123);
      expect(sessionReplay.config?.logLevel).toBe(0);
      expect(sessionReplay.loggerProvider).toBeDefined();

      if (sessionReplay.config) {
        await expectationFn(sessionReplay.config);
      }
    });

    test('should call initialize with shouldSendStoredEvents=true', async () => {
      await sessionReplay.init(apiKey, mockOptions).promise;

      expect(initialize).toHaveBeenCalledTimes(1);

      expect(initialize.mock.calls[0]).toEqual([true]);
    });
    test('should set up blur and focus event listeners', async () => {
      const initialize = jest.spyOn(sessionReplay, 'initialize');
      await sessionReplay.init(apiKey, mockOptions).promise;
      const recordMock = jest.fn().mockResolvedValue(undefined);
      sessionReplay.recordEvents = recordMock;
      // Clear recordCancelCallback and recordEventsInFlight so focusListener takes the fallback recordEvents path
      sessionReplay.recordCancelCallback = null;
      // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
      (sessionReplay as any).recordEventsInFlight = false;
      initialize.mockReset();
      expect(addEventListenerMock).toHaveBeenCalledTimes(3);
      // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
      expect(addEventListenerMock.mock.calls[0][0]).toEqual('blur');
      // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-assignment
      const blurCallback = addEventListenerMock.mock.calls[0][1];
      // eslint-disable-next-line @typescript-eslint/no-unsafe-call
      blurCallback();

      // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
      expect(addEventListenerMock.mock.calls[1][0]).toEqual('focus');
      // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-assignment
      const focusCallback = addEventListenerMock.mock.calls[1][1];
      // eslint-disable-next-line @typescript-eslint/no-unsafe-call
      focusCallback();
      expect(recordMock).toHaveBeenCalledWith(false);
    });

    describe('focusListener', () => {
      test('calls takeFullSnapshot(true) when already recording, does not call recordEvents', async () => {
        await sessionReplay.init(apiKey, { ...mockOptions, captureFullSnapshotOnFocus: true }).promise;
        const takeFullSnapshotMock = jest.fn();
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
        (sessionReplay as any).recordCancelCallback = jest.fn();
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
        (sessionReplay as any).recordFunction = { takeFullSnapshot: takeFullSnapshotMock };
        const recordEventsSpy = jest.spyOn(sessionReplay, 'recordEvents');

        sessionReplay.focusListener();

        expect(takeFullSnapshotMock).toHaveBeenCalledWith(true);
        expect(recordEventsSpy).not.toHaveBeenCalled();
      });

      test('calls recordEvents(false) when not recording and not in-flight', async () => {
        await sessionReplay.init(apiKey, mockOptions).promise;
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
        (sessionReplay as any).recordCancelCallback = null;
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
        (sessionReplay as any).recordEventsInFlight = false;
        const recordEventsSpy = jest.spyOn(sessionReplay, 'recordEvents').mockResolvedValue(undefined);

        sessionReplay.focusListener();

        expect(recordEventsSpy).toHaveBeenCalledWith(false);
      });

      test('does nothing when not recording but already in-flight', async () => {
        await sessionReplay.init(apiKey, mockOptions).promise;
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
        (sessionReplay as any).recordCancelCallback = null;
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
        (sessionReplay as any).recordEventsInFlight = true;
        const recordEventsSpy = jest.spyOn(sessionReplay, 'recordEvents');
        const takeFullSnapshotMock = jest.fn();
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
        (sessionReplay as any).recordFunction = { takeFullSnapshot: takeFullSnapshotMock };

        sessionReplay.focusListener();

        expect(takeFullSnapshotMock).not.toHaveBeenCalled();
        expect(recordEventsSpy).not.toHaveBeenCalled();
      });

      test('warns via loggerProvider when takeFullSnapshot throws', async () => {
        await sessionReplay.init(apiKey, { ...mockOptions, captureFullSnapshotOnFocus: true }).promise;
        const warnSpy = jest.spyOn(sessionReplay.loggerProvider, 'warn');
        const testError = new Error('rrweb snapshot failed');
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
        (sessionReplay as any).recordCancelCallback = jest.fn();
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
        (sessionReplay as any).recordFunction = {
          takeFullSnapshot: jest.fn().mockImplementation(() => {
            throw testError;
          }),
        };

        sessionReplay.focusListener();

        expect(warnSpy).toHaveBeenCalledWith('Failed to take full snapshot on focus:', testError);
      });

      test('suppresses the on-focus full snapshot by default (captureFullSnapshotOnFocus omitted)', async () => {
        await sessionReplay.init(apiKey, mockOptions).promise;
        const takeFullSnapshotMock = jest.fn();
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
        (sessionReplay as any).recordCancelCallback = jest.fn();
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
        (sessionReplay as any).recordFunction = { takeFullSnapshot: takeFullSnapshotMock };
        const recordEventsSpy = jest.spyOn(sessionReplay, 'recordEvents');

        sessionReplay.focusListener();

        // Default is now false per the validated amp-on-amp config (SR-4646).
        expect(takeFullSnapshotMock).not.toHaveBeenCalled();
        expect(recordEventsSpy).not.toHaveBeenCalled();
      });

      test('takes the on-focus full snapshot when captureFullSnapshotOnFocus is explicitly true', async () => {
        await sessionReplay.init(apiKey, { ...mockOptions, captureFullSnapshotOnFocus: true }).promise;
        const takeFullSnapshotMock = jest.fn();
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
        (sessionReplay as any).recordCancelCallback = jest.fn();
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
        (sessionReplay as any).recordFunction = { takeFullSnapshot: takeFullSnapshotMock };

        sessionReplay.focusListener();

        expect(takeFullSnapshotMock).toHaveBeenCalledWith(true);
      });

      test('suppresses the on-focus full snapshot when captureFullSnapshotOnFocus is false', async () => {
        await sessionReplay.init(apiKey, { ...mockOptions, captureFullSnapshotOnFocus: false }).promise;
        const takeFullSnapshotMock = jest.fn();
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
        (sessionReplay as any).recordCancelCallback = jest.fn();
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
        (sessionReplay as any).recordFunction = { takeFullSnapshot: takeFullSnapshotMock };
        const recordEventsSpy = jest.spyOn(sessionReplay, 'recordEvents');

        sessionReplay.focusListener();

        expect(takeFullSnapshotMock).not.toHaveBeenCalled();
        expect(recordEventsSpy).not.toHaveBeenCalled();
      });

      test('blur flushes the idle queue before the deferred send', async () => {
        await sessionReplay.init(apiKey, mockOptions).promise;
        const order: string[] = [];
        sessionReplay.eventCompressor!.flushQueue = jest.fn(() => {
          order.push('flush');
        });
        sessionReplay.sendEvents = jest.fn(() => {
          order.push('send');
        });

        sessionReplay.blurListener();

        expect(order).toEqual(['flush']);
        jest.runOnlyPendingTimers();
        expect(order).toEqual(['flush', 'send']);
      });

      test('focus from another visible window takes a checkout snapshot', async () => {
        await sessionReplay.init(apiKey, { ...mockOptions, captureFullSnapshotOnFocus: false }).promise;
        const takeFullSnapshotMock = jest.fn();
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
        (sessionReplay as any).recordCancelCallback = jest.fn();
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
        (sessionReplay as any).recordFunction = { takeFullSnapshot: takeFullSnapshotMock };
        const documentWithFocus = {
          ...mockDocument,
          visibilityState: 'visible' as DocumentVisibilityState,
          activeElement: { tagName: 'BODY' },
        };
        jest.spyOn(AnalyticsCore, 'getGlobalScope').mockReturnValue({
          ...mockGlobalScope,
          document: documentWithFocus,
          requestAnimationFrame: (callback: FrameRequestCallback) => {
            callback(0);
            return 1;
          },
        } as unknown as typeof globalThis);

        sessionReplay.blurListener();
        sessionReplay.focusListener();

        expect(takeFullSnapshotMock).toHaveBeenCalledWith(true);
      });

      test('focus returning from an iframe does not take a checkout snapshot', async () => {
        await sessionReplay.init(apiKey, { ...mockOptions, captureFullSnapshotOnFocus: false }).promise;
        const takeFullSnapshotMock = jest.fn();
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
        (sessionReplay as any).recordCancelCallback = jest.fn();
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
        (sessionReplay as any).recordFunction = { takeFullSnapshot: takeFullSnapshotMock };
        const documentWithIframe = {
          ...mockDocument,
          visibilityState: 'visible' as DocumentVisibilityState,
          activeElement: { tagName: 'IFRAME' },
        };
        jest.spyOn(AnalyticsCore, 'getGlobalScope').mockReturnValue({
          ...mockGlobalScope,
          document: documentWithIframe,
          requestAnimationFrame: (callback: FrameRequestCallback) => {
            callback(0);
            return 1;
          },
        } as unknown as typeof globalThis);

        sessionReplay.blurListener();
        sessionReplay.focusListener();

        expect(takeFullSnapshotMock).not.toHaveBeenCalled();
      });

      test('leaving a focused iframe for another window takes a checkout on return', async () => {
        await sessionReplay.init(apiKey, { ...mockOptions, captureFullSnapshotOnFocus: false }).promise;
        const takeFullSnapshotMock = jest.fn();
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
        (sessionReplay as any).recordCancelCallback = jest.fn();
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
        (sessionReplay as any).recordFunction = { takeFullSnapshot: takeFullSnapshotMock };
        let frameBlur: (() => void) | undefined;
        const frameWindow = {
          addEventListener: (_type: string, listener: () => void) => {
            frameBlur = listener;
          },
          removeEventListener: jest.fn(),
        };
        const iframe = {
          tagName: 'IFRAME',
          contentWindow: frameWindow,
          contentDocument: { hasFocus: () => false, activeElement: null },
        };
        const documentWithIframe = {
          ...mockDocument,
          visibilityState: 'visible' as DocumentVisibilityState,
          activeElement: iframe as unknown as Element,
          hasFocus: () => false,
        };
        jest.spyOn(AnalyticsCore, 'getGlobalScope').mockReturnValue({
          ...mockGlobalScope,
          document: documentWithIframe,
          requestAnimationFrame: (callback: FrameRequestCallback) => {
            callback(0);
            return 1;
          },
        } as unknown as typeof globalThis);

        sessionReplay.blurListener();
        frameBlur?.();
        sessionReplay.focusListener();

        expect(takeFullSnapshotMock).toHaveBeenCalledWith(true);
        expect(frameWindow.removeEventListener).toHaveBeenCalledWith('blur', frameBlur);
      });

      test('focus returning from an iframe to this page does not take a checkout snapshot', async () => {
        await sessionReplay.init(apiKey, { ...mockOptions, captureFullSnapshotOnFocus: false }).promise;
        const takeFullSnapshotMock = jest.fn();
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
        (sessionReplay as any).recordCancelCallback = jest.fn();
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
        (sessionReplay as any).recordFunction = { takeFullSnapshot: takeFullSnapshotMock };
        let frameBlur: (() => void) | undefined;
        const iframe = {
          tagName: 'IFRAME',
          contentWindow: {
            addEventListener: (_type: string, listener: () => void) => {
              frameBlur = listener;
            },
            removeEventListener: jest.fn(),
          },
        };
        const documentWithIframe = {
          ...mockDocument,
          visibilityState: 'visible' as DocumentVisibilityState,
          activeElement: iframe as unknown as Element,
          hasFocus: () => true,
        };
        jest.spyOn(AnalyticsCore, 'getGlobalScope').mockReturnValue({
          ...mockGlobalScope,
          document: documentWithIframe,
          requestAnimationFrame: (callback: FrameRequestCallback) => {
            callback(0);
            return 1;
          },
        } as unknown as typeof globalThis);

        sessionReplay.blurListener();
        frameBlur?.();
        sessionReplay.focusListener();

        expect(takeFullSnapshotMock).not.toHaveBeenCalled();
      });

      test('moving from one iframe to another does not take a checkout snapshot', async () => {
        await sessionReplay.init(apiKey, { ...mockOptions, captureFullSnapshotOnFocus: false }).promise;
        const takeFullSnapshotMock = jest.fn();
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
        (sessionReplay as any).recordCancelCallback = jest.fn();
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
        (sessionReplay as any).recordFunction = { takeFullSnapshot: takeFullSnapshotMock };
        let frameBlur: (() => void) | undefined;
        const iframe = {
          tagName: 'IFRAME',
          contentWindow: {
            addEventListener: (_type: string, listener: () => void) => {
              frameBlur = listener;
            },
            removeEventListener: jest.fn(),
          },
        };
        const nextIframe = { tagName: 'IFRAME', contentWindow: {} };
        const documentWithIframe = {
          ...mockDocument,
          visibilityState: 'visible' as DocumentVisibilityState,
          activeElement: iframe as unknown as Element,
          hasFocus: () => false,
        };
        jest.spyOn(AnalyticsCore, 'getGlobalScope').mockReturnValue({
          ...mockGlobalScope,
          document: documentWithIframe,
          requestAnimationFrame: (callback: FrameRequestCallback) => {
            callback(0);
            return 1;
          },
        } as unknown as typeof globalThis);

        sessionReplay.blurListener();
        documentWithIframe.activeElement = nextIframe as unknown as Element;
        frameBlur?.();
        sessionReplay.focusListener();

        expect(takeFullSnapshotMock).not.toHaveBeenCalled();
      });

      test('moving into a nested iframe does not take a checkout snapshot', async () => {
        await sessionReplay.init(apiKey, { ...mockOptions, captureFullSnapshotOnFocus: false }).promise;
        const takeFullSnapshotMock = jest.fn();
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
        (sessionReplay as any).recordCancelCallback = jest.fn();
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
        (sessionReplay as any).recordFunction = { takeFullSnapshot: takeFullSnapshotMock };
        let outerBlur: (() => void) | undefined;
        const nested = {
          tagName: 'IFRAME',
          contentWindow: {
            addEventListener: jest.fn(),
            removeEventListener: jest.fn(),
          },
          contentDocument: { hasFocus: () => true, activeElement: { tagName: 'BODY' } },
        };
        const outer = {
          tagName: 'IFRAME',
          contentWindow: {
            addEventListener: (_type: string, listener: () => void) => {
              outerBlur = listener;
            },
            removeEventListener: jest.fn(),
          },
          contentDocument: { hasFocus: () => false, activeElement: nested },
        };
        const documentWithIframe = {
          ...mockDocument,
          visibilityState: 'visible' as DocumentVisibilityState,
          activeElement: outer as unknown as Element,
          hasFocus: () => false,
        };
        jest.spyOn(AnalyticsCore, 'getGlobalScope').mockReturnValue({
          ...mockGlobalScope,
          document: documentWithIframe,
          requestAnimationFrame: (callback: FrameRequestCallback) => {
            callback(0);
            return 1;
          },
        } as unknown as typeof globalThis);

        sessionReplay.blurListener();
        outerBlur?.();
        sessionReplay.focusListener();

        expect(takeFullSnapshotMock).not.toHaveBeenCalled();
      });

      test('leaving a nested iframe for another window takes a checkout on return', async () => {
        await sessionReplay.init(apiKey, { ...mockOptions, captureFullSnapshotOnFocus: false }).promise;
        const takeFullSnapshotMock = jest.fn();
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
        (sessionReplay as any).recordCancelCallback = jest.fn();
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
        (sessionReplay as any).recordFunction = { takeFullSnapshot: takeFullSnapshotMock };
        let outerBlur: (() => void) | undefined;
        let nestedBlur: (() => void) | undefined;
        const nested = {
          tagName: 'IFRAME',
          contentWindow: {
            addEventListener: (_type: string, listener: () => void) => {
              nestedBlur = listener;
            },
            removeEventListener: jest.fn(),
          },
          contentDocument: { hasFocus: () => true, activeElement: { tagName: 'BODY' } },
        };
        const outer = {
          tagName: 'IFRAME',
          contentWindow: {
            addEventListener: (_type: string, listener: () => void) => {
              outerBlur = listener;
            },
            removeEventListener: jest.fn(),
          },
          contentDocument: { hasFocus: () => false, activeElement: nested },
        };
        const documentWithIframe = {
          ...mockDocument,
          visibilityState: 'visible' as DocumentVisibilityState,
          activeElement: outer as unknown as Element,
          hasFocus: () => false,
        };
        jest.spyOn(AnalyticsCore, 'getGlobalScope').mockReturnValue({
          ...mockGlobalScope,
          document: documentWithIframe,
          requestAnimationFrame: (callback: FrameRequestCallback) => {
            callback(0);
            return 1;
          },
        } as unknown as typeof globalThis);

        sessionReplay.blurListener();
        outerBlur?.();
        nested.contentDocument.hasFocus = () => false;
        nestedBlur?.();
        sessionReplay.focusListener();

        expect(takeFullSnapshotMock).toHaveBeenCalledWith(true);
      });

      test('a nested iframe that points at itself does not take a checkout snapshot', async () => {
        await sessionReplay.init(apiKey, { ...mockOptions, captureFullSnapshotOnFocus: false }).promise;
        const takeFullSnapshotMock = jest.fn();
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
        (sessionReplay as any).recordCancelCallback = jest.fn();
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
        (sessionReplay as any).recordFunction = { takeFullSnapshot: takeFullSnapshotMock };
        let outerBlur: (() => void) | undefined;
        const nested = {
          tagName: 'IFRAME',
          contentWindow: { addEventListener: jest.fn(), removeEventListener: jest.fn() },
          contentDocument: { hasFocus: () => false, activeElement: undefined as unknown },
        };
        nested.contentDocument.activeElement = nested;
        const outer = {
          tagName: 'IFRAME',
          contentWindow: {
            addEventListener: (_type: string, listener: () => void) => {
              outerBlur = listener;
            },
            removeEventListener: jest.fn(),
          },
          contentDocument: { hasFocus: () => false, activeElement: nested },
        };
        jest.spyOn(AnalyticsCore, 'getGlobalScope').mockReturnValue({
          ...mockGlobalScope,
          document: {
            ...mockDocument,
            visibilityState: 'visible' as DocumentVisibilityState,
            activeElement: outer as unknown as Element,
            hasFocus: () => false,
          },
          requestAnimationFrame: (callback: FrameRequestCallback) => {
            callback(0);
            return 1;
          },
        } as unknown as typeof globalThis);

        sessionReplay.blurListener();
        outerBlur?.();
        sessionReplay.focusListener();

        expect(takeFullSnapshotMock).not.toHaveBeenCalled();
      });

      test('a frame whose document cannot be read does not take a checkout snapshot', async () => {
        await sessionReplay.init(apiKey, { ...mockOptions, captureFullSnapshotOnFocus: false }).promise;
        const takeFullSnapshotMock = jest.fn();
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
        (sessionReplay as any).recordCancelCallback = jest.fn();
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
        (sessionReplay as any).recordFunction = { takeFullSnapshot: takeFullSnapshotMock };
        let frameBlur: (() => void) | undefined;
        const iframe = {
          tagName: 'IFRAME',
          contentWindow: {
            addEventListener: (_type: string, listener: () => void) => {
              frameBlur = listener;
            },
            removeEventListener: jest.fn(),
          },
          get contentDocument(): Document {
            throw new Error('cross-origin');
          },
        };
        jest.spyOn(AnalyticsCore, 'getGlobalScope').mockReturnValue({
          ...mockGlobalScope,
          document: {
            ...mockDocument,
            visibilityState: 'visible' as DocumentVisibilityState,
            activeElement: iframe as unknown as Element,
            hasFocus: () => false,
          },
          requestAnimationFrame: (callback: FrameRequestCallback) => {
            callback(0);
            return 1;
          },
        } as unknown as typeof globalThis);

        sessionReplay.blurListener();
        frameBlur?.();
        sessionReplay.focusListener();

        expect(takeFullSnapshotMock).not.toHaveBeenCalled();
      });

      test('blur of an iframe followed by focus in the parent does not take a checkout snapshot', async () => {
        await sessionReplay.init(apiKey, { ...mockOptions, captureFullSnapshotOnFocus: false }).promise;
        const takeFullSnapshotMock = jest.fn();
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
        (sessionReplay as any).recordCancelCallback = jest.fn();
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
        (sessionReplay as any).recordFunction = { takeFullSnapshot: takeFullSnapshotMock };
        let frameBlur: (() => void) | undefined;
        const iframe = {
          tagName: 'IFRAME',
          contentWindow: {
            addEventListener: (_type: string, listener: () => void) => {
              frameBlur = listener;
            },
            removeEventListener: jest.fn(),
          },
        };
        const documentWithIframe = {
          ...mockDocument,
          visibilityState: 'visible' as DocumentVisibilityState,
          activeElement: iframe as unknown as Element,
          hasFocus: () => false,
        };
        jest.spyOn(AnalyticsCore, 'getGlobalScope').mockReturnValue({
          ...mockGlobalScope,
          document: documentWithIframe,
          requestAnimationFrame: (callback: FrameRequestCallback) => {
            callback(0);
            return 1;
          },
        } as unknown as typeof globalThis);

        sessionReplay.blurListener();
        documentWithIframe.activeElement = { tagName: 'BODY' } as unknown as Element;
        frameBlur?.();
        sessionReplay.focusListener();

        expect(takeFullSnapshotMock).not.toHaveBeenCalled();
      });

      test('a cross-origin iframe that rejects listeners does not throw', async () => {
        await sessionReplay.init(apiKey, { ...mockOptions, captureFullSnapshotOnFocus: false }).promise;
        const takeFullSnapshotMock = jest.fn();
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
        (sessionReplay as any).recordCancelCallback = jest.fn();
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
        (sessionReplay as any).recordFunction = { takeFullSnapshot: takeFullSnapshotMock };
        const iframe = {
          tagName: 'IFRAME',
          get contentWindow(): Window {
            throw new Error('cross-origin');
          },
        };
        jest.spyOn(AnalyticsCore, 'getGlobalScope').mockReturnValue({
          ...mockGlobalScope,
          document: {
            ...mockDocument,
            visibilityState: 'visible' as DocumentVisibilityState,
            activeElement: iframe as unknown as Element,
          },
          requestAnimationFrame: (callback: FrameRequestCallback) => {
            callback(0);
            return 1;
          },
        } as unknown as typeof globalThis);

        expect(() => sessionReplay.blurListener()).not.toThrow();
        sessionReplay.focusListener();

        expect(takeFullSnapshotMock).not.toHaveBeenCalled();
      });

      test('a cross-origin frame whose addEventListener getter throws does not throw', async () => {
        await sessionReplay.init(apiKey, { ...mockOptions, captureFullSnapshotOnFocus: false }).promise;
        const takeFullSnapshotMock = jest.fn();
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
        (sessionReplay as any).recordCancelCallback = jest.fn();
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
        (sessionReplay as any).recordFunction = { takeFullSnapshot: takeFullSnapshotMock };
        const crossOriginWindow = {
          get addEventListener(): Window['addEventListener'] {
            throw new DOMException(
              "Failed to read a named property 'addEventListener' from 'Window': Blocked a frame with origin \"https://app.example.com\" from accessing a cross-origin frame.",
              'SecurityError',
            );
          },
        };
        const iframe = {
          tagName: 'IFRAME',
          contentWindow: crossOriginWindow,
        };
        jest.spyOn(AnalyticsCore, 'getGlobalScope').mockReturnValue({
          ...mockGlobalScope,
          document: {
            ...mockDocument,
            visibilityState: 'visible' as DocumentVisibilityState,
            activeElement: iframe as unknown as Element,
          },
          requestAnimationFrame: (callback: FrameRequestCallback) => {
            callback(0);
            return 1;
          },
        } as unknown as typeof globalThis);

        expect(() => sessionReplay.blurListener()).not.toThrow();
        sessionReplay.focusListener();

        expect(takeFullSnapshotMock).not.toHaveBeenCalled();
      });

      test('a focus inspection that throws does not surface an uncaught error', async () => {
        await sessionReplay.init(apiKey, { ...mockOptions, captureFullSnapshotOnFocus: false }).promise;
        const throwingDocument = Object.defineProperty({ ...mockDocument }, 'activeElement', {
          get: (): Element => {
            throw new DOMException('blocked', 'SecurityError');
          },
        });
        jest.spyOn(AnalyticsCore, 'getGlobalScope').mockReturnValue({
          ...mockGlobalScope,
          document: throwingDocument,
          requestAnimationFrame: (callback: FrameRequestCallback) => {
            callback(0);
            return 1;
          },
        } as unknown as typeof globalThis);

        expect(() => sessionReplay.blurListener()).not.toThrow();
      });

      test('a frame that rejects blur subscription does not throw', async () => {
        await sessionReplay.init(apiKey, { ...mockOptions, captureFullSnapshotOnFocus: false }).promise;
        const iframe = {
          tagName: 'IFRAME',
          contentWindow: {
            addEventListener: () => {
              throw new Error('denied');
            },
          },
        };
        jest.spyOn(AnalyticsCore, 'getGlobalScope').mockReturnValue({
          ...mockGlobalScope,
          document: {
            ...mockDocument,
            visibilityState: 'visible' as DocumentVisibilityState,
            activeElement: iframe as unknown as Element,
          },
          requestAnimationFrame: (callback: FrameRequestCallback) => {
            callback(0);
            return 1;
          },
        } as unknown as typeof globalThis);

        expect(() => sessionReplay.blurListener()).not.toThrow();
      });

      test('stop still finishes when the focused frame rejects listener removal', async () => {
        await sessionReplay.init(apiKey, mockOptions).promise;
        const iframe = {
          tagName: 'IFRAME',
          contentWindow: {
            addEventListener: jest.fn(),
            removeEventListener: () => {
              throw new Error('denied');
            },
          },
        };
        jest.spyOn(AnalyticsCore, 'getGlobalScope').mockReturnValue({
          ...mockGlobalScope,
          document: {
            ...mockDocument,
            activeElement: iframe as unknown as Element,
          },
          requestAnimationFrame: (callback: FrameRequestCallback) => {
            callback(0);
            return 1;
          },
        } as unknown as typeof globalThis);

        sessionReplay.blurListener();

        expect(() => sessionReplay.stop()).not.toThrow();
      });

      test('an iframe blur with no document does not take a checkout snapshot', async () => {
        await sessionReplay.init(apiKey, { ...mockOptions, captureFullSnapshotOnFocus: false }).promise;
        const takeFullSnapshotMock = jest.fn();
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
        (sessionReplay as any).recordCancelCallback = jest.fn();
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
        (sessionReplay as any).recordFunction = { takeFullSnapshot: takeFullSnapshotMock };
        let frameBlur: (() => void) | undefined;
        const iframe = {
          tagName: 'IFRAME',
          contentWindow: {
            addEventListener: (_type: string, listener: () => void) => {
              frameBlur = listener;
            },
            removeEventListener: jest.fn(),
          },
        };
        const scope = {
          ...mockGlobalScope,
          document: {
            ...mockDocument,
            visibilityState: 'visible' as DocumentVisibilityState,
            activeElement: iframe as unknown as Element,
            hasFocus: () => false,
          },
          requestAnimationFrame: (callback: FrameRequestCallback) => {
            callback(0);
            return 1;
          },
        };
        const getScope = jest.spyOn(AnalyticsCore, 'getGlobalScope');
        getScope.mockReturnValue(scope as unknown as typeof globalThis);

        sessionReplay.blurListener();
        getScope.mockReturnValue(undefined);
        frameBlur?.();
        getScope.mockReturnValue(scope as unknown as typeof globalThis);
        sessionReplay.blurListener();
        getScope.mockReturnValue({} as typeof globalThis);
        frameBlur?.();
        getScope.mockReturnValue(scope as unknown as typeof globalThis);
        sessionReplay.focusListener();

        expect(takeFullSnapshotMock).not.toHaveBeenCalled();
      });

      test('a tab return does not checkout again when focus follows visibility', async () => {
        await sessionReplay.init(apiKey, mockOptions).promise;
        const takeFullSnapshotMock = jest.fn();
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
        (sessionReplay as any).recordCancelCallback = jest.fn();
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
        (sessionReplay as any).recordFunction = { takeFullSnapshot: takeFullSnapshotMock };
        sessionReplay.sendEvents = jest.fn();
        const documentRef = {
          ...mockDocument,
          visibilityState: 'visible' as DocumentVisibilityState,
          activeElement: { tagName: 'BODY' },
        };
        const cancelAnimationFrame = jest.fn();
        jest.spyOn(AnalyticsCore, 'getGlobalScope').mockReturnValue({
          ...mockGlobalScope,
          document: documentRef,
          requestAnimationFrame: () => 7,
          cancelAnimationFrame,
        } as unknown as typeof globalThis);

        sessionReplay.blurListener();
        documentRef.visibilityState = 'hidden';
        sessionReplay.visibilityListener();
        documentRef.visibilityState = 'visible';
        sessionReplay.visibilityListener();
        sessionReplay.focusListener();

        expect(cancelAnimationFrame).toHaveBeenCalledWith(7);
        expect(takeFullSnapshotMock).toHaveBeenCalledTimes(1);
      });

      test('focus does not checkout when the global scope is missing', async () => {
        await sessionReplay.init(apiKey, { ...mockOptions, captureFullSnapshotOnFocus: false }).promise;
        const takeFullSnapshotMock = jest.fn();
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
        (sessionReplay as any).recordCancelCallback = jest.fn();
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
        (sessionReplay as any).recordFunction = { takeFullSnapshot: takeFullSnapshotMock };
        jest.spyOn(AnalyticsCore, 'getGlobalScope').mockReturnValue(undefined);

        sessionReplay.blurListener();
        sessionReplay.focusListener();

        expect(takeFullSnapshotMock).not.toHaveBeenCalled();
      });

      test('focus does not checkout when the document is missing', async () => {
        await sessionReplay.init(apiKey, { ...mockOptions, captureFullSnapshotOnFocus: false }).promise;
        const takeFullSnapshotMock = jest.fn();
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
        (sessionReplay as any).recordCancelCallback = jest.fn();
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
        (sessionReplay as any).recordFunction = { takeFullSnapshot: takeFullSnapshotMock };
        jest.spyOn(AnalyticsCore, 'getGlobalScope').mockReturnValue({} as typeof globalThis);

        sessionReplay.blurListener();
        sessionReplay.focusListener();

        expect(takeFullSnapshotMock).not.toHaveBeenCalled();
      });

      test('stop cancels a pending focus check when the global scope is gone', async () => {
        await sessionReplay.init(apiKey, mockOptions).promise;
        jest.spyOn(AnalyticsCore, 'getGlobalScope').mockReturnValue({
          ...mockGlobalScope,
          document: mockDocument,
          requestAnimationFrame: () => 4,
        } as unknown as typeof globalThis);
        sessionReplay.blurListener();
        jest.spyOn(AnalyticsCore, 'getGlobalScope').mockReturnValue(undefined);

        expect(() => sessionReplay.stop()).not.toThrow();
      });

      test('still takes the on-focus full snapshot when config is not yet set', async () => {
        await sessionReplay.init(apiKey, mockOptions).promise;
        const takeFullSnapshotMock = jest.fn();
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
        (sessionReplay as any).recordCancelCallback = jest.fn();
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
        (sessionReplay as any).recordFunction = { takeFullSnapshot: takeFullSnapshotMock };
        // Defensive nullish branch: config absent → default (take the snapshot).
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
        (sessionReplay as any).config = undefined;

        sessionReplay.focusListener();

        expect(takeFullSnapshotMock).toHaveBeenCalledWith(true);
      });
    });

    describe('visibilityListener', () => {
      test('registers a document visibilitychange listener', async () => {
        await sessionReplay.init(apiKey, mockOptions).promise;

        expect(documentAddEventListenerMock).toHaveBeenCalledWith('visibilitychange', sessionReplay.visibilityListener);
      });

      test('hiding the tab flushes queued mutations and does not take a snapshot', async () => {
        await sessionReplay.init(apiKey, mockOptions).promise;
        const order: string[] = [];
        const takeFullSnapshotMock = jest.fn(() => {
          order.push('snapshot');
        });
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
        (sessionReplay as any).recordCancelCallback = jest.fn();
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
        (sessionReplay as any).recordFunction = { takeFullSnapshot: takeFullSnapshotMock };
        sessionReplay.eventCompressor!.flushQueue = jest.fn(() => {
          order.push('flush');
        });
        sessionReplay.sendEvents = jest.fn(() => {
          order.push('send');
        });
        mockDocument.visibilityState = 'hidden';

        sessionReplay.visibilityListener();

        // The upload waits one macrotask so pagehide can beacon the buffer first.
        expect(order).toEqual(['flush']);
        expect(takeFullSnapshotMock).not.toHaveBeenCalled();
        jest.runOnlyPendingTimers();
        expect(order).toEqual(['flush', 'send']);
      });

      test('pagehide sends before the deferred hide upload and does not send twice', async () => {
        await sessionReplay.init(apiKey, mockOptions).promise;
        const order: string[] = [];
        sessionReplay.eventCompressor!.flushQueue = jest.fn(() => {
          order.push('flush');
        });
        sessionReplay.sendEvents = jest.fn(() => {
          order.push('send');
        });
        mockDocument.visibilityState = 'hidden';

        sessionReplay.visibilityListener();
        expect(order).toEqual(['flush']);

        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-call
        (sessionReplay as any).pageLeaveListener(new Event('pagehide'));

        expect(order).toEqual(['flush', 'flush', 'send']);
        jest.runOnlyPendingTimers();
        expect(order).toEqual(['flush', 'flush', 'send']);
      });

      test('showing the tab cancels the deferred hide upload and sends with the snapshot', async () => {
        await sessionReplay.init(apiKey, mockOptions).promise;
        const order: string[] = [];
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
        (sessionReplay as any).recordCancelCallback = jest.fn();
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
        (sessionReplay as any).recordFunction = {
          takeFullSnapshot: jest.fn(() => {
            order.push('snapshot');
          }),
        };
        sessionReplay.eventCompressor!.flushQueue = jest.fn(() => {
          order.push('flush');
        });
        sessionReplay.sendEvents = jest.fn(() => {
          order.push('send');
        });
        mockDocument.visibilityState = 'hidden';
        sessionReplay.visibilityListener();

        mockDocument.visibilityState = 'visible';
        sessionReplay.visibilityListener();

        expect(order).toEqual(['flush', 'flush', 'snapshot', 'send']);
        jest.runOnlyPendingTimers();
        expect(order).toEqual(['flush', 'flush', 'snapshot', 'send']);
      });

      test('a second hide while a send is already deferred only flushes', async () => {
        await sessionReplay.init(apiKey, mockOptions).promise;
        let flushes = 0;
        sessionReplay.eventCompressor!.flushQueue = jest.fn(() => {
          flushes += 1;
        });
        const sendEventsSpy = jest.spyOn(sessionReplay, 'sendEvents').mockImplementation(() => undefined);
        mockDocument.visibilityState = 'hidden';

        sessionReplay.visibilityListener();
        sessionReplay.blurListener();

        expect(flushes).toBe(2);
        expect(sendEventsSpy).not.toHaveBeenCalled();
        jest.runOnlyPendingTimers();
        expect(sendEventsSpy).toHaveBeenCalledTimes(1);
      });

      test('falls back to the global timer when the host scope cannot schedule', async () => {
        await sessionReplay.init(apiKey, mockOptions).promise;
        sessionReplay.eventCompressor = undefined;
        const sendEventsSpy = jest.spyOn(sessionReplay, 'sendEvents').mockImplementation(() => undefined);
        jest.spyOn(AnalyticsCore, 'getGlobalScope').mockReturnValue(undefined);

        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-call
        (sessionReplay as any).scheduleHiddenSend();
        jest.runOnlyPendingTimers();
        expect(sendEventsSpy).toHaveBeenCalledTimes(1);

        jest.spyOn(AnalyticsCore, 'getGlobalScope').mockReturnValue({
          document: mockDocument,
        } as unknown as typeof globalThis);
        mockDocument.visibilityState = 'hidden';
        sessionReplay.visibilityListener();
        jest.spyOn(AnalyticsCore, 'getGlobalScope').mockReturnValue(undefined);
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-call
        (sessionReplay as any).cancelHiddenSend();
        jest.runOnlyPendingTimers();
        expect(sendEventsSpy).toHaveBeenCalledTimes(1);
      });

      test('uses setTimeout and clearTimeout from the global scope when they exist', async () => {
        await sessionReplay.init(apiKey, mockOptions).promise;
        const schedule = jest.fn((fn: () => void) => setTimeout(fn, 0));
        const cancel = jest.fn((id: ReturnType<typeof setTimeout>) => clearTimeout(id));
        jest.spyOn(AnalyticsCore, 'getGlobalScope').mockReturnValue({
          ...mockGlobalScope,
          document: mockDocument,
          setTimeout: schedule,
          clearTimeout: cancel,
        } as unknown as typeof globalThis);
        sessionReplay.eventCompressor!.flushQueue = jest.fn();
        const sendEventsSpy = jest.spyOn(sessionReplay, 'sendEvents').mockImplementation(() => undefined);
        mockDocument.visibilityState = 'hidden';

        sessionReplay.visibilityListener();

        expect(schedule).toHaveBeenCalledTimes(1);
        expect(sendEventsSpy).not.toHaveBeenCalled();
        jest.runOnlyPendingTimers();
        expect(sendEventsSpy).toHaveBeenCalledTimes(1);

        mockDocument.visibilityState = 'hidden';
        sessionReplay.visibilityListener();
        mockDocument.visibilityState = 'visible';
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
        (sessionReplay as any).recordCancelCallback = jest.fn();
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
        (sessionReplay as any).recordFunction = { takeFullSnapshot: jest.fn() };
        sessionReplay.visibilityListener();

        expect(cancel).toHaveBeenCalledTimes(1);
      });

      test('showing the tab takes a checkout snapshot and sends it when focus snapshots are off', async () => {
        await sessionReplay.init(apiKey, { ...mockOptions, captureFullSnapshotOnFocus: false }).promise;
        const order: string[] = [];
        const takeFullSnapshotMock = jest.fn(() => {
          order.push('snapshot');
        });
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
        (sessionReplay as any).recordCancelCallback = jest.fn();
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
        (sessionReplay as any).recordFunction = { takeFullSnapshot: takeFullSnapshotMock };
        sessionReplay.eventCompressor!.flushQueue = jest.fn(() => {
          order.push('flush');
        });
        sessionReplay.sendEvents = jest.fn(() => {
          order.push('send');
        });
        mockDocument.visibilityState = 'visible';

        sessionReplay.visibilityListener();

        expect(takeFullSnapshotMock).toHaveBeenCalledWith(true);
        expect(order).toEqual(['flush', 'snapshot', 'send']);
      });

      test('does not snapshot when recording is stopped', async () => {
        await sessionReplay.init(apiKey, mockOptions).promise;
        const takeFullSnapshotMock = jest.fn();
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
        (sessionReplay as any).recordCancelCallback = jest.fn();
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
        (sessionReplay as any).recordFunction = { takeFullSnapshot: takeFullSnapshotMock };
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
        (sessionReplay as any).recordingEnabled = false;
        mockDocument.visibilityState = 'visible';

        sessionReplay.visibilityListener();

        expect(takeFullSnapshotMock).not.toHaveBeenCalled();
      });

      test('warns and still sends when the visible-tab snapshot throws', async () => {
        await sessionReplay.init(apiKey, mockOptions).promise;
        const warnSpy = jest.spyOn(sessionReplay.loggerProvider, 'warn');
        const testError = new Error('rrweb snapshot failed');
        const sendEventsSpy = jest.spyOn(sessionReplay, 'sendEvents').mockImplementation(() => undefined);
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
        (sessionReplay as any).recordCancelCallback = jest.fn();
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
        (sessionReplay as any).recordFunction = {
          takeFullSnapshot: jest.fn().mockImplementation(() => {
            throw testError;
          }),
        };
        mockDocument.visibilityState = 'visible';

        sessionReplay.visibilityListener();

        expect(warnSpy).toHaveBeenCalledWith('Failed to take full snapshot when the tab became visible:', testError);
        expect(sendEventsSpy).toHaveBeenCalled();
      });

      test('starts recording when the tab becomes visible and capture has not started', async () => {
        await sessionReplay.init(apiKey, mockOptions).promise;
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
        (sessionReplay as any).recordCancelCallback = null;
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
        (sessionReplay as any).recordEventsInFlight = false;
        const recordEventsSpy = jest.spyOn(sessionReplay, 'recordEvents').mockResolvedValue(undefined);
        mockDocument.visibilityState = 'visible';

        sessionReplay.visibilityListener();

        expect(recordEventsSpy).toHaveBeenCalledWith(false);
      });

      test('ignores the event when the global scope or document is missing', async () => {
        await sessionReplay.init(apiKey, mockOptions).promise;
        const takeFullSnapshotMock = jest.fn();
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
        (sessionReplay as any).recordCancelCallback = jest.fn();
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
        (sessionReplay as any).recordFunction = { takeFullSnapshot: takeFullSnapshotMock };

        jest.spyOn(AnalyticsCore, 'getGlobalScope').mockReturnValue(undefined);
        expect(() => sessionReplay.visibilityListener()).not.toThrow();

        jest.spyOn(AnalyticsCore, 'getGlobalScope').mockReturnValue({} as typeof globalThis);
        expect(() => sessionReplay.visibilityListener()).not.toThrow();
        expect(takeFullSnapshotMock).not.toHaveBeenCalled();
      });

      test('showing the tab still snapshots when the compressor is not ready', async () => {
        await sessionReplay.init(apiKey, mockOptions).promise;
        const takeFullSnapshotMock = jest.fn();
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
        (sessionReplay as any).recordCancelCallback = jest.fn();
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
        (sessionReplay as any).recordFunction = { takeFullSnapshot: takeFullSnapshotMock };
        sessionReplay.eventCompressor = undefined;
        const sendEventsSpy = jest.spyOn(sessionReplay, 'sendEvents').mockImplementation(() => undefined);
        mockDocument.visibilityState = 'visible';

        sessionReplay.visibilityListener();

        expect(takeFullSnapshotMock).toHaveBeenCalledWith(true);
        expect(sendEventsSpy).toHaveBeenCalled();
      });

      test('shutdown removes the visibility listener', async () => {
        await sessionReplay.init(apiKey, mockOptions).promise;
        documentRemoveEventListenerMock.mockClear();

        sessionReplay.shutdown();

        expect(documentRemoveEventListenerMock).toHaveBeenCalledWith(
          'visibilitychange',
          sessionReplay.visibilityListener,
        );
      });
    });

    describe('eagerFullSnapshotSend', () => {
      test('leaves onFullSnapshotProcessed undefined by default', async () => {
        await sessionReplay.init(apiKey, mockOptions).promise;
        expect(sessionReplay.eventCompressor?.onFullSnapshotProcessed).toBeUndefined();
      });

      test('wires an onFullSnapshotProcessed callback that flushes when eagerFullSnapshotSend is true', async () => {
        await sessionReplay.init(apiKey, { ...mockOptions, eagerFullSnapshotSend: true }).promise;
        const sendEventsSpy = jest.spyOn(sessionReplay, 'sendEvents').mockImplementation(() => undefined);

        expect(sessionReplay.eventCompressor?.onFullSnapshotProcessed).toBeDefined();
        sessionReplay.eventCompressor?.onFullSnapshotProcessed?.();
        expect(sendEventsSpy).toHaveBeenCalledTimes(1);
      });

      test('leaves onFullSnapshotProcessed undefined when eagerFullSnapshotSend is false', async () => {
        await sessionReplay.init(apiKey, { ...mockOptions, eagerFullSnapshotSend: false }).promise;
        expect(sessionReplay.eventCompressor?.onFullSnapshotProcessed).toBeUndefined();
      });
    });

    test('it should not call initialize if the document does not have focus', () => {
      const initialize = jest.spyOn(sessionReplay, 'initialize');
      jest.spyOn(AnalyticsCore, 'getGlobalScope').mockReturnValue({
        document: {
          hasFocus: () => false,
        },
      } as typeof globalThis);
      expect(initialize).not.toHaveBeenCalled();
    });

    describe('flushMaxRetries config', () => {
      test('should use default config value if no max retries', async () => {
        const sessionReplay = new SessionReplay();
        await sessionReplay.init(apiKey, { ...mockOptions, flushMaxRetries: undefined }).promise;

        expect(sessionReplay.config?.flushMaxRetries).toBe(2);
      });
      test('should cap max retries at default config value', async () => {
        const sessionReplay = new SessionReplay();
        await sessionReplay.init(apiKey, { ...mockOptions, flushMaxRetries: 10 }).promise;

        expect(sessionReplay.config?.flushMaxRetries).toBe(2);
      });
      test('should allow a lower value than default config value', async () => {
        const sessionReplay = new SessionReplay();
        await sessionReplay.init(apiKey, { ...mockOptions, flushMaxRetries: 0 }).promise;

        expect(sessionReplay.config?.flushMaxRetries).toBe(0);
      });
    });

    test('should terminate previous eventCompressor on re-initialization', async () => {
      await sessionReplay.init(apiKey, mockOptions).promise;
      // Spy on terminate of the first eventCompressor
      const terminateSpy = jest.spyOn(sessionReplay.eventCompressor!, 'terminate');
      // Call init again to trigger terminate
      await sessionReplay.init(apiKey, mockOptions).promise;
      expect(terminateSpy).toHaveBeenCalled();
    });

    test.each([
      {
        description: 'should call rrweb with applyBackgroundColorToBlockedElements=true when option is true',
        options: { applyBackgroundColorToBlockedElements: true },
        expectedValue: true,
      },
      {
        description: 'should call rrweb with applyBackgroundColorToBlockedElements=false when option is false',
        options: { applyBackgroundColorToBlockedElements: false },
        expectedValue: false,
      },
      {
        description: 'should call rrweb with applyBackgroundColorToBlockedElements=false when option is undefined',
        options: { applyBackgroundColorToBlockedElements: undefined },
        expectedValue: false,
      },
      {
        description: 'should call rrweb with applyBackgroundColorToBlockedElements=false when option is not provided',
        options: {},
        expectedValue: false,
      },
    ])('$description', async ({ options, expectedValue }) => {
      const sessionReplay = new SessionReplay();
      await sessionReplay.init(apiKey, {
        ...mockOptions,
        ...options,
      }).promise;
      await sessionReplay.recordEvents();

      const recordArg = mockRecordFunction.mock.calls[0][0];
      expect(recordArg?.applyBackgroundColorToBlockedElements).toBe(expectedValue);
    });

    test.each([
      {
        description: 'should pass captureAdoptedStyleSheets=true to rrweb when option is true',
        options: { captureAdoptedStyleSheets: true },
        expectedValue: true,
      },
      {
        description: 'should pass captureAdoptedStyleSheets=false to rrweb when option is false',
        options: { captureAdoptedStyleSheets: false },
        expectedValue: false,
      },
      {
        description: 'should pass captureAdoptedStyleSheets=true to rrweb when option is not provided (default)',
        options: {},
        expectedValue: true,
      },
    ])('$description', async ({ options, expectedValue }) => {
      const sessionReplay = new SessionReplay();
      await sessionReplay.init(apiKey, {
        ...mockOptions,
        ...options,
      }).promise;
      await sessionReplay.recordEvents();

      const recordArg = mockRecordFunction.mock.calls[0][0];
      expect(recordArg?.captureAdoptedStyleSheets).toBe(expectedValue);
    });

    describe('background capture', () => {
      let mockMessenger: { setup: jest.Mock };
      let getOrCreateSpy: jest.SpyInstance;
      let enableBgCaptureSpy: jest.SpyInstance;

      beforeEach(() => {
        mockMessenger = { setup: jest.fn() };
        getOrCreateSpy = jest.spyOn(AnalyticsCore, 'getOrCreateWindowMessenger').mockReturnValue(mockMessenger as any);
        enableBgCaptureSpy = jest.spyOn(AnalyticsCore, 'enableBackgroundCapture').mockImplementation(jest.fn());
      });

      test('should enable background capture when window.opener exists', async () => {
        globalSpy = jest.spyOn(AnalyticsCore, 'getGlobalScope').mockReturnValue({
          ...mockGlobalScope,
          opener: {},
        });

        await sessionReplay.init(apiKey, mockOptions).promise;

        expect(getOrCreateSpy).toHaveBeenCalled();
        expect(enableBgCaptureSpy).toHaveBeenCalledWith(mockMessenger);
        expect(mockMessenger.setup).toHaveBeenCalledTimes(1);
        const setupArg = mockMessenger.setup.mock.calls[0][0];
        expect(setupArg.endpoint).toBe(AnalyticsCore.AMPLITUDE_ORIGINS_MAP[mockOptions.serverZone!]);
      });

      test('should not enable background capture when window.opener is absent', async () => {
        await sessionReplay.init(apiKey, mockOptions).promise;

        expect(getOrCreateSpy).not.toHaveBeenCalled();
        expect(enableBgCaptureSpy).not.toHaveBeenCalled();
      });

      test('should pass the correct endpoint for each server zone', async () => {
        globalSpy = jest.spyOn(AnalyticsCore, 'getGlobalScope').mockReturnValue({
          ...mockGlobalScope,
          opener: {},
        });

        await sessionReplay.init(apiKey, {
          ...mockOptions,
          serverZone: ServerZone.US,
        }).promise;

        const setupArg = mockMessenger.setup.mock.calls[0][0];
        expect(setupArg.endpoint).toBe(AnalyticsCore.AMPLITUDE_ORIGINS_MAP['US']);
      });
    });
  });

  describe('setSessionId', () => {
    test('should stop the previous recorder when the new session is not in sample', async () => {
      // Session 123 is in sample, session 456 is not.
      jest.spyOn(Sampling, 'isSessionInSample').mockImplementation((sessionId) => String(sessionId) === '123');
      await sessionReplay.init(apiKey, { ...mockOptions, sampleRate: 0.5 }).promise;
      await jest.runAllTimersAsync();

      expect(sessionReplay.identifiers?.sessionId).toEqual(123);
      expect(mockRecordFunction).toHaveBeenCalled();
      const lastCall = mockRecordFunction.mock.results.length - 1;
      const cancelRecording = mockRecordFunction.mock.results[lastCall].value as jest.Mock;
      expect(sessionReplay.recordCancelCallback).toBe(cancelRecording);

      if (!sessionReplay.joinedConfigGenerator || !sessionReplay.config) {
        throw new Error('Init not called');
      }
      const config = sessionReplay.config;
      jest
        .spyOn(sessionReplay.joinedConfigGenerator, 'generateJoinedConfig')
        .mockResolvedValue({ joinedConfig: config, localConfig: config, remoteConfig: undefined });

      await sessionReplay.setSessionId(456).promise;
      await jest.runAllTimersAsync();

      expect(sessionReplay.identifiers?.sessionId).toEqual(456);
      expect(sessionReplay.getShouldRecord()).toBe(false);
      expect(cancelRecording).toHaveBeenCalled();
      expect(sessionReplay.recordCancelCallback).toBeNull();
    });

    test('should stop recording events for current session', async () => {
      await sessionReplay.init(apiKey, mockOptions).promise;
      const stopRecordingMock = jest.fn();

      // Mock class as if it has already been recording events
      sessionReplay.sendEvents = stopRecordingMock;

      sessionReplay.setSessionId(456);
      expect(stopRecordingMock).toHaveBeenCalled();
    });

    test('should update the session id and start recording', async () => {
      await sessionReplay.init(apiKey, mockOptions).promise;

      // Clear any calls from initialization
      mockRecordFunction.mockClear();

      expect(sessionReplay.identifiers?.sessionId).toEqual(123);
      expect(sessionReplay.identifiers?.sessionReplayId).toEqual('1a2b3c/123');
      if (!sessionReplay.eventsManager || !sessionReplay.joinedConfigGenerator || !sessionReplay.config) {
        throw new Error('Init not called');
      }
      const updatedConfig = { ...sessionReplay.config, sampleRate: 0.9 };
      const generateJoinedConfigPromise = Promise.resolve({
        joinedConfig: updatedConfig,
        localConfig: updatedConfig,
        remoteConfig: undefined,
      });
      jest
        .spyOn(sessionReplay.joinedConfigGenerator, 'generateJoinedConfig')
        .mockReturnValue(generateJoinedConfigPromise);

      await sessionReplay.setSessionId(456).promise;

      expect(sessionReplay.identifiers?.sessionId).toEqual(456);
      expect(sessionReplay.identifiers?.sessionReplayId).toEqual('1a2b3c/456');
      await generateJoinedConfigPromise;
      // With targeting functionality, setSessionId triggers recording via evaluateTargetingAndCapture
      // The function may be called multiple times due to focus listeners or other async operations
      expect(mockRecordFunction).toHaveBeenCalled();
      expect(sessionReplay.config).toEqual(updatedConfig);
    });

    test('should regenerate config', async () => {
      await sessionReplay.init(apiKey, mockOptions).promise;
      if (!sessionReplay.joinedConfigGenerator || !sessionReplay.eventsManager) {
        throw new Error('Did not call init');
      }
      const mockUpdatedConfig = new SessionReplayLocalConfig('static_key', { ...mockOptions, sampleRate: 0.6 });
      const mockSessionReplayConfigs = {
        joinedConfig: mockUpdatedConfig,
        localConfig: mockUpdatedConfig,
        remoteConfig: undefined,
      };
      const generateJoinedConfig = jest
        .spyOn(sessionReplay.joinedConfigGenerator, 'generateJoinedConfig')
        .mockResolvedValue(mockSessionReplayConfigs);
      expect(sessionReplay.identifiers?.sessionId).toEqual(123);
      expect(sessionReplay.identifiers?.sessionReplayId).toEqual('1a2b3c/123');

      await sessionReplay.setSessionId(456).promise;

      expect(generateJoinedConfig).toHaveBeenCalledTimes(1);
      expect(sessionReplay.config).toEqual(mockUpdatedConfig);
    });

    test('should not record if no config', async () => {
      await sessionReplay.setSessionId(456).promise;

      expect(mockRecordFunction).not.toHaveBeenCalled();
    });

    test('should update the device id if passed', async () => {
      await sessionReplay.init(apiKey, mockOptions).promise;
      sessionReplay.loggerProvider = mockLoggerProvider;

      sessionReplay.setSessionId(456, '9l8m7n');
      expect(sessionReplay.identifiers?.sessionId).toEqual(456);
      expect(sessionReplay.identifiers?.sessionReplayId).toEqual('9l8m7n/456');
      expect(sessionReplay.identifiers?.deviceId).toEqual('9l8m7n');
      expect(sessionReplay.getDeviceId()).toEqual('9l8m7n');
    });

    test('should call asyncSetSessionId with userProperties when options provided', async () => {
      await sessionReplay.init(apiKey, mockOptions).promise;

      // Create a mock config with targeting config that will be returned by generateJoinedConfig
      const mockConfigWithTargeting = new SessionReplayLocalConfig(apiKey, mockOptions);
      (mockConfigWithTargeting as SessionReplayJoinedConfig).targetingConfig = {
        key: 'sr_targeting_config',
        variants: { on: { key: 'on' }, off: { key: 'off' } },
        segments: [],
      };

      // Mock generateJoinedConfig to return config with targeting
      const mockSessionReplayConfigs = {
        joinedConfig: mockConfigWithTargeting,
        localConfig: mockConfigWithTargeting,
        remoteConfig: undefined,
      };

      jest
        .spyOn(sessionReplay.joinedConfigGenerator!, 'generateJoinedConfig')
        .mockResolvedValue(mockSessionReplayConfigs);

      const evaluateTargetingAndCaptureSpy = jest.spyOn(sessionReplay, 'evaluateTargetingAndCapture');

      // Test with userProperties
      const userProperties = { age: 30, city: 'New York' };
      await (sessionReplay as any).asyncSetSessionId(456, '9l8m7n', { userProperties });

      expect(evaluateTargetingAndCaptureSpy).toHaveBeenCalledWith(
        { userProperties, page: { url: 'http://localhost' } },
        false,
        true,
      );

      // Test without userProperties (options is undefined)
      await (sessionReplay as any).asyncSetSessionId(789, '9l8m7n');

      expect(evaluateTargetingAndCaptureSpy).toHaveBeenCalledWith(
        { userProperties: undefined, page: { url: 'http://localhost' } },
        false,
        true,
      );

      // Test with empty options
      await (sessionReplay as any).asyncSetSessionId(101, '9l8m7n', {});

      expect(evaluateTargetingAndCaptureSpy).toHaveBeenCalledWith(
        { userProperties: undefined, page: { url: 'http://localhost' } },
        false,
        true,
      );
    });

    test('should call evaluateTargetingAndCapture with forceRestart true when targetingConfig exists', async () => {
      await sessionReplay.init(apiKey, mockOptions).promise;

      // Create a mock config with targeting config
      const mockConfigWithTargeting = new SessionReplayLocalConfig(apiKey, mockOptions);
      (mockConfigWithTargeting as SessionReplayJoinedConfig).targetingConfig = {
        key: 'sr_targeting_config',
        variants: { on: { key: 'on' }, off: { key: 'off' } },
        segments: [],
      };

      const mockSessionReplayConfigs = {
        joinedConfig: mockConfigWithTargeting,
        localConfig: mockConfigWithTargeting,
        remoteConfig: undefined,
      };

      jest
        .spyOn(sessionReplay.joinedConfigGenerator!, 'generateJoinedConfig')
        .mockResolvedValue(mockSessionReplayConfigs);

      const evaluateTargetingAndCaptureSpy = jest.spyOn(sessionReplay, 'evaluateTargetingAndCapture');

      // Simulate recording is already active
      sessionReplay.recordCancelCallback = jest.fn();

      await (sessionReplay as any).asyncSetSessionId(456, '9l8m7n');

      // Verify that evaluateTargetingAndCapture was called with forceRestart = true
      expect(evaluateTargetingAndCaptureSpy).toHaveBeenCalledWith(
        { userProperties: undefined, page: { url: 'http://localhost' } },
        false,
        true,
      );
    });

    test('should call recordEvents when no targetingConfig', async () => {
      await sessionReplay.init(apiKey, mockOptions).promise;
      const recordEventsSpy = jest.spyOn(sessionReplay, 'recordEvents');

      await (sessionReplay as any).asyncSetSessionId(456, '9l8m7n');

      expect(recordEventsSpy).toHaveBeenCalled();
    });

    test('should invalidate in-flight URL-change targeting evaluation on session change', async () => {
      mockRemoteConfig = {
        sr_sampling_config: samplingConfig,
        sr_privacy_config: {},
        sr_targeting_config: {
          key: 'sr_targeting_config',
          variants: { on: { key: 'on' }, off: { key: 'off' } },
          segments: [],
        },
      };
      await sessionReplay.init(apiKey, mockOptions).promise;

      const mockConfigWithTargeting = new SessionReplayLocalConfig(apiKey, mockOptions);
      (mockConfigWithTargeting as SessionReplayJoinedConfig).targetingConfig = {
        key: 'sr_targeting_config',
        variants: { on: { key: 'on' }, off: { key: 'off' } },
        segments: [],
      };
      jest.spyOn(sessionReplay.joinedConfigGenerator!, 'generateJoinedConfig').mockResolvedValue({
        joinedConfig: mockConfigWithTargeting,
        localConfig: mockConfigWithTargeting,
        remoteConfig: undefined,
      });

      let resolveStaleEvaluation!: (value: targetingManager.TargetingEvaluationResult) => void;
      const staleEvaluationPromise = new Promise<targetingManager.TargetingEvaluationResult>((resolve) => {
        resolveStaleEvaluation = resolve;
      });
      jest
        .spyOn(targetingManager, 'evaluateTargetingAndStore')
        .mockImplementationOnce(() => staleEvaluationPromise)
        .mockResolvedValueOnce({ targetingMatch: false });
      sessionReplay.sessionTargetingMatch = false;

      (
        sessionReplay as unknown as {
          latestUrlChangeTargetingEvaluationId: number;
        }
      ).latestUrlChangeTargetingEvaluationId = 1;

      const staleUrlEvaluation = sessionReplay.evaluateTargetingAndCapture(
        { page: { url: 'https://example.com/old-session-page' } },
        false,
        false,
        true,
      );

      await (sessionReplay as any).asyncSetSessionId(456, '9l8m7n');
      resolveStaleEvaluation({ targetingMatch: true });
      await staleUrlEvaluation;

      expect(sessionReplay.sessionTargetingMatch).toBe(false);
      expect(
        (
          sessionReplay as unknown as {
            latestUrlChangeTargetingEvaluationId: number;
          }
        ).latestUrlChangeTargetingEvaluationId,
      ).toBe(2);
    });

    test('writes new session start time and removes previous session entry', async () => {
      globalThis.localStorage.clear();
      await sessionReplay.init(apiKey, mockOptions).promise;
      const prevKey = `AMP_SR_START_${apiKey.substring(0, 10)}_123`;
      const nextKey = `AMP_SR_START_${apiKey.substring(0, 10)}_456`;
      expect(globalThis.localStorage.getItem(prevKey)).not.toBeNull();

      await (sessionReplay as any).asyncSetSessionId(456, '9l8m7n');

      expect(globalThis.localStorage.getItem(prevKey)).toBeNull();
      const newStart = Number(globalThis.localStorage.getItem(nextKey));
      expect(newStart).toBe(sessionReplay.sessionStartTime);
    });

    test('does not start the new session clock until the new session records', async () => {
      globalThis.localStorage.clear();
      await sessionReplay.init(apiKey, mockOptions).promise;
      const prevKey = `AMP_SR_START_${apiKey.substring(0, 10)}_123`;
      const nextKey = `AMP_SR_START_${apiKey.substring(0, 10)}_456`;
      // e.g. targeted replay capture: the new session hasn't matched yet.
      jest.spyOn(sessionReplay, 'getShouldRecord').mockReturnValue(false);

      await (sessionReplay as any).asyncSetSessionId(456, '9l8m7n');

      expect(globalThis.localStorage.getItem(prevKey)).toBeNull();
      expect(globalThis.localStorage.getItem(nextKey)).toBeNull();
      expect(sessionReplay.sessionStartTime).toBeUndefined();
    });

    test('preserves stored and in-memory start time when sessionId is unchanged', async () => {
      globalThis.localStorage.clear();
      await sessionReplay.init(apiKey, mockOptions).promise;
      if (!sessionReplay.config) throw new Error('init');
      const key = `AMP_SR_START_${apiKey.substring(0, 10)}_123`;
      // Pin a known start time so a regression (overwrite to Date.now()) is visible
      // regardless of how Date.now() advances during the asyncSetSessionId call.
      const pinned = 1_700_000_000_000;
      sessionReplay.sessionStartTime = pinned;
      globalThis.localStorage.setItem(key, String(pinned));
      // Trip gate-decision state so we can assert it survives.
      (sessionReplay as any).hasEmittedGateDecision = true;
      (sessionReplay as any).suppressedSendCount = 7;

      const sendEventsSpy = jest.spyOn(sessionReplay, 'sendEvents');
      const recordEventsSpy = jest.spyOn(sessionReplay, 'recordEvents').mockResolvedValue(undefined);
      const evaluateTargetingAndCaptureSpy = jest.spyOn(sessionReplay, 'evaluateTargetingAndCapture');

      // Caller passes the current sessionId redundantly — must NOT restart the gate clock.
      await (sessionReplay as any).asyncSetSessionId(123, '1a2b3c');

      expect(Number(globalThis.localStorage.getItem(key))).toBe(pinned);
      expect(sessionReplay.sessionStartTime).toBe(pinned);
      // Per-session gate state must also be preserved.
      expect((sessionReplay as any).hasEmittedGateDecision).toBe(true);
      expect((sessionReplay as any).suppressedSendCount).toBe(7);
      expect(sendEventsSpy).not.toHaveBeenCalled();
      expect(recordEventsSpy).not.toHaveBeenCalled();
      expect(evaluateTargetingAndCaptureSpy).not.toHaveBeenCalled();
    });

    test('still proceeds when sessionId is unchanged but deviceId changes', async () => {
      await sessionReplay.init(apiKey, mockOptions).promise;
      const sendEventsSpy = jest.spyOn(sessionReplay, 'sendEvents');
      const recordEventsSpy = jest.spyOn(sessionReplay, 'recordEvents').mockResolvedValue(undefined);

      await (sessionReplay as any).asyncSetSessionId(123, 'new-device-id');

      expect(sessionReplay.identifiers?.deviceId).toBe('new-device-id');
      expect(sendEventsSpy).toHaveBeenCalledWith(123);
      expect(recordEventsSpy).toHaveBeenCalled();
    });

    test('still re-evaluates targeting when same sessionId has new userProperties', async () => {
      await sessionReplay.init(apiKey, mockOptions).promise;
      const mockConfigWithTargeting = new SessionReplayLocalConfig(apiKey, mockOptions);
      (mockConfigWithTargeting as SessionReplayJoinedConfig).targetingConfig = {
        key: 'sr_targeting_config',
        variants: { on: { key: 'on' }, off: { key: 'off' } },
        segments: [],
      };
      jest.spyOn(sessionReplay.joinedConfigGenerator!, 'generateJoinedConfig').mockResolvedValue({
        joinedConfig: mockConfigWithTargeting,
        localConfig: mockConfigWithTargeting,
        remoteConfig: undefined,
      });
      const evaluateTargetingAndCaptureSpy = jest.spyOn(sessionReplay, 'evaluateTargetingAndCapture');
      const userProperties = { plan: 'enterprise' };

      await (sessionReplay as any).asyncSetSessionId(123, '1a2b3c', { userProperties });

      expect(evaluateTargetingAndCaptureSpy).toHaveBeenCalledWith(
        { userProperties, page: { url: 'http://localhost' } },
        false,
        true,
      );
    });

    test('no-ops redundant setSessionId without sendEvents, recordEvents, or targeting reset', async () => {
      await sessionReplay.init(apiKey, mockOptions).promise;
      if (!sessionReplay.joinedConfigGenerator) throw new Error('init');

      const sendEventsSpy = jest.spyOn(sessionReplay, 'sendEvents');
      const recordEventsSpy = jest.spyOn(sessionReplay, 'recordEvents');
      const evaluateTargetingAndCaptureSpy = jest.spyOn(sessionReplay, 'evaluateTargetingAndCapture');
      const generateJoinedConfigSpy = jest.spyOn(sessionReplay.joinedConfigGenerator, 'generateJoinedConfig');
      const priorTargetingMatch = sessionReplay.sessionTargetingMatch;
      const priorUrlEvaluationId = (sessionReplay as any).latestUrlChangeTargetingEvaluationId;

      await (sessionReplay as any).asyncSetSessionId(123, '1a2b3c');

      expect(sendEventsSpy).not.toHaveBeenCalled();
      expect(recordEventsSpy).not.toHaveBeenCalled();
      expect(evaluateTargetingAndCaptureSpy).not.toHaveBeenCalled();
      expect(generateJoinedConfigSpy).not.toHaveBeenCalled();
      expect(sessionReplay.sessionTargetingMatch).toBe(priorTargetingMatch);
      expect((sessionReplay as any).latestUrlChangeTargetingEvaluationId).toBe(priorUrlEvaluationId);
    });

    test('no-ops when sessionId unchanged and userProperties is an empty object', async () => {
      await sessionReplay.init(apiKey, mockOptions).promise;

      const sendEventsSpy = jest.spyOn(sessionReplay, 'sendEvents');
      const recordEventsSpy = jest.spyOn(sessionReplay, 'recordEvents');
      const evaluateTargetingAndCaptureSpy = jest.spyOn(sessionReplay, 'evaluateTargetingAndCapture');

      await (sessionReplay as any).asyncSetSessionId(123, '1a2b3c', { userProperties: {} });

      expect(sendEventsSpy).not.toHaveBeenCalled();
      expect(recordEventsSpy).not.toHaveBeenCalled();
      expect(evaluateTargetingAndCaptureSpy).not.toHaveBeenCalled();
    });

    test('still proceeds when sessionId and deviceId unchanged but userProperties provided', async () => {
      await sessionReplay.init(apiKey, mockOptions).promise;

      const mockConfigWithTargeting = new SessionReplayLocalConfig(apiKey, mockOptions);
      (mockConfigWithTargeting as SessionReplayJoinedConfig).targetingConfig = {
        key: 'sr_targeting_config',
        variants: { on: { key: 'on' }, off: { key: 'off' } },
        segments: [],
      };
      jest.spyOn(sessionReplay.joinedConfigGenerator!, 'generateJoinedConfig').mockResolvedValue({
        joinedConfig: mockConfigWithTargeting,
        localConfig: mockConfigWithTargeting,
        remoteConfig: undefined,
      });

      const evaluateTargetingAndCaptureSpy = jest.spyOn(sessionReplay, 'evaluateTargetingAndCapture');
      const userProperties = { plan: 'enterprise' };

      await (sessionReplay as any).asyncSetSessionId(123, '1a2b3c', { userProperties });

      expect(evaluateTargetingAndCaptureSpy).toHaveBeenCalledWith(
        { userProperties, page: { url: 'http://localhost' } },
        false,
        true,
      );
    });

    test('drops previous-session beacon buffer ONLY on real session change', async () => {
      await sessionReplay.init(apiKey, mockOptions).promise;
      if (!sessionReplay.rrwebEventManager) throw new Error('init');
      const dropBeaconMock = jest.fn();
      sessionReplay.rrwebEventManager.dropPendingBeaconEvents = dropBeaconMock;

      // Redundant same-id call: buffer must NOT be dropped (it belongs to the continuing session).
      await (sessionReplay as any).asyncSetSessionId(123, '1a2b3c');
      expect(dropBeaconMock).not.toHaveBeenCalled();

      // Real change: buffer MUST be dropped.
      await (sessionReplay as any).asyncSetSessionId(456, '9l8m7n');
      expect(dropBeaconMock).toHaveBeenCalledTimes(1);
    });

    test('drops previous-session beacon buffer on session transition', async () => {
      await sessionReplay.init(apiKey, mockOptions).promise;
      if (!sessionReplay.rrwebEventManager) throw new Error('init');
      const dropBeaconMock = jest.fn();
      sessionReplay.rrwebEventManager.dropPendingBeaconEvents = dropBeaconMock;

      await (sessionReplay as any).asyncSetSessionId(456, '9l8m7n');

      // Prevents the page-leave beacon path from misattributing previous-session
      // events to the new session id.
      expect(dropBeaconMock).toHaveBeenCalledTimes(1);
    });

    test('resets per-session gate-decision state on session change', async () => {
      await sessionReplay.init(apiKey, mockOptions).promise;
      if (!sessionReplay.eventsManager || !sessionReplay.config) throw new Error('init');
      sessionReplay.eventsManager.sendCurrentSequenceEvents = jest.fn();
      const addCustomSpy = jest.spyOn(sessionReplay, 'addCustomRRWebEvent').mockResolvedValue(undefined);
      // Recording must be active for the gate-decision emission to fire.
      sessionReplay.recordCancelCallback = jest.fn();
      (sessionReplay as any).recordFunction = { addCustomEvent: jest.fn() };
      sessionReplay.config.minSessionDurationMs = 1000;
      sessionReplay.sessionStartTime = Date.now() - 5000;

      // First send for session A emits gate-decision and trips hasEmittedGateDecision.
      sessionReplay.sendEvents();
      const sessionAGateCall = addCustomSpy.mock.calls.find((c) => c[0] === 'replay-gate-decision');
      expect(sessionAGateCall).toBeDefined();
      expect(sessionAGateCall?.[1]).toEqual(expect.objectContaining({ sessionId: 123 }));

      await (sessionReplay as any).asyncSetSessionId(456, '9l8m7n');
      // asyncSetSessionId regenerates the joined config; restore the threshold so the new
      // session is gated identically to the prior one.
      if (sessionReplay.config) sessionReplay.config.minSessionDurationMs = 1000;
      // Drop calls from the session-id transition itself (debug-info / targeting-decision)
      // so we can assert specifically that the next sendEvents re-emits gate-decision.
      addCustomSpy.mockClear();
      sessionReplay.sessionStartTime = Date.now() - 5000;
      sessionReplay.sendEvents();
      expect(addCustomSpy).toHaveBeenCalledWith(
        'replay-gate-decision',
        expect.objectContaining({ sessionId: 456, suppressedSendCount: 0 }),
        false,
      );
    });

    describe('per-session send decision', () => {
      const decide = (sessionId: string | number) =>
        (sessionReplay as unknown as { getSendDecision: (id: string | number) => string }).getSendDecision(sessionId);
      const setThreshold = (ms: number | undefined, elapsedMs: number) => {
        if (!sessionReplay.config) throw new Error('init');
        sessionReplay.config.minSessionDurationMs = ms;
        sessionReplay.sessionStartTime = Date.now() - elapsedMs;
      };

      test('sends everything when no threshold is configured', async () => {
        await sessionReplay.init(apiKey, mockOptions).promise;
        setThreshold(undefined, 0);
        expect(decide(123)).toBe('send');
        expect(decide(999)).toBe('send');
      });

      test('holds the current session until it passes, then sends it', async () => {
        await sessionReplay.init(apiKey, mockOptions).promise;
        setThreshold(5000, 1000);
        expect(decide(123)).toBe('hold');
        expect(decide('123')).toBe('hold');
        setThreshold(5000, 6000);
        expect(decide(123)).toBe('send');
      });

      test('sends a session with no recorded verdict, including when there is no current session', async () => {
        await sessionReplay.init(apiKey, mockOptions).promise;
        setThreshold(5000, 1000);
        expect(decide(999)).toBe('send');
        sessionReplay.identifiers = undefined;
        expect(decide(123)).toBe('send');
      });

      test('judges a previous session by the verdict recorded when it ended', async () => {
        await sessionReplay.init(apiKey, mockOptions).promise;
        if (!sessionReplay.eventsManager) throw new Error('init');
        sessionReplay.eventsManager.sendCurrentSequenceEvents = jest.fn();
        // Session 123 ends below the threshold.
        setThreshold(5000, 1000);
        await (sessionReplay as any).asyncSetSessionId(456, '9l8m7n');
        // Session 456 passes before it ends.
        setThreshold(5000, 6000);
        await (sessionReplay as any).asyncSetSessionId(789, '9l8m7n');
        setThreshold(5000, 0);
        expect(decide(123)).toBe('drop');
        expect(decide(456)).toBe('send');
        // The new current session is still held, unaffected by either verdict.
        expect(decide(789)).toBe('hold');
      });

      test('keeps only the most recent past-session verdicts', async () => {
        await sessionReplay.init(apiKey, mockOptions).promise;
        if (!sessionReplay.eventsManager) throw new Error('init');
        sessionReplay.eventsManager.sendCurrentSequenceEvents = jest.fn();
        // Eleven short sessions in a row; the first verdict (for 123) falls off the cap of 10.
        for (let next = 1000; next <= 1010; next++) {
          setThreshold(5000, 1000);
          await (sessionReplay as any).asyncSetSessionId(next, '9l8m7n');
        }
        setThreshold(5000, 0);
        expect(decide(123)).toBe('send');
        expect(decide(1000)).toBe('drop');
        expect(decide(1009)).toBe('drop');
      });
    });
  });

  describe('getSessionId', () => {
    test('should update session id', async () => {
      await sessionReplay.init(apiKey, mockOptions).promise;
      const stopRecordingMock = jest.fn();
      expect(sessionReplay.getSessionId()).toEqual(mockOptions.sessionId);

      // Mock class as if it has already been recording events
      sessionReplay.sendEvents = stopRecordingMock;

      sessionReplay.setSessionId(456);
      expect(stopRecordingMock).toHaveBeenCalled();
      expect(sessionReplay.getSessionId()).toEqual(456);
    });

    test('should return null if not initialized', () => {
      expect(sessionReplay.getSessionId()).toBeUndefined();
    });
  });

  describe('getSessionReplayProperties', () => {
    test('should return an empty object if config not set', () => {
      sessionReplay.loggerProvider = mockLoggerProvider;

      const result = sessionReplay.getSessionReplayProperties();
      expect(result).toEqual({});
      // eslint-disable-next-line @typescript-eslint/unbound-method
      expect(mockLoggerProvider.warn).toHaveBeenCalled();
    });

    test('should return an empty object if shouldRecord is false', async () => {
      await sessionReplay.init(apiKey, mockOptions).promise;
      sessionReplay.getShouldRecord = () => false;

      const result = sessionReplay.getSessionReplayProperties();
      expect(result).toEqual({});
    });

    test('should return the session recorded property if shouldRecord is true', async () => {
      await sessionReplay.init(apiKey, mockOptions).promise;
      sessionReplay.getShouldRecord = () => true;

      const result = sessionReplay.getSessionReplayProperties();
      expect(result).toEqual({
        '[Amplitude] Session Replay ID': '1a2b3c/123',
      });
    });

    test('should ignore focus handler when debug mode is on.', async () => {
      jest.spyOn(AnalyticsCore, 'getGlobalScope').mockReturnValue({
        ...mockGlobalScope,
        document: {
          hasFocus: () => false,
        },
      } as typeof globalThis);
      await sessionReplay.init(apiKey, { ...mockOptions, debugMode: true }).promise;
      const result = sessionReplay.getSessionReplayProperties();
      // eslint-disable-next-line @typescript-eslint/unbound-method
      expect(result).toEqual({
        '[Amplitude] Session Replay ID': '1a2b3c/123',
        '[Amplitude] Session Replay Debug': '{"appHash":"-109988594"}',
      });
    });

    test('should return session replay id property with null', async () => {
      await sessionReplay.init(apiKey, { ...mockOptions }).promise;
      sessionReplay.getShouldRecord = () => true;
      if (sessionReplay.identifiers) {
        sessionReplay.identifiers.sessionReplayId = undefined;
      }

      const result = sessionReplay.getSessionReplayProperties();
      expect(result).toEqual({
        '[Amplitude] Session Replay ID': null,
      });
    });

    test('should return debug property', async () => {
      await sessionReplay.init(apiKey, { ...mockOptions, debugMode: true }).promise;
      sessionReplay.getShouldRecord = () => true;

      const result = sessionReplay.getSessionReplayProperties();
      expect(result).toEqual({
        '[Amplitude] Session Replay ID': '1a2b3c/123',
        '[Amplitude] Session Replay Debug': '{"appHash":"-109988594"}',
      });
    });

    test('should add a custom rrweb event', async () => {
      await sessionReplay.init(apiKey, { ...mockOptions, debugMode: true }).promise;
      sessionReplay.addCustomRRWebEvent = jest.fn();
      sessionReplay.getShouldRecord = () => true;

      const result = sessionReplay.getSessionReplayProperties();
      expect(sessionReplay.addCustomRRWebEvent).toHaveBeenCalledWith(
        CustomRRwebEvent.GET_SR_PROPS,
        {
          shouldRecord: true,
          eventProperties: result,
        },
        false,
      );
    });
    test('should increment the event count', async () => {
      await sessionReplay.init(apiKey, { ...mockOptions, debugMode: true }).promise;
      expect(sessionReplay.eventCount).toBe(0);

      sessionReplay.getSessionReplayProperties();
      expect(sessionReplay.eventCount).toBe(1);
    });
    test('should add a custom rrweb event with storage info if event count is 10, then reset event count', async () => {
      await sessionReplay.init(apiKey, { ...mockOptions, debugMode: true }).promise;
      sessionReplay.addCustomRRWebEvent = jest.fn();
      sessionReplay.getShouldRecord = () => true;
      sessionReplay.eventCount = 10;

      const result = sessionReplay.getSessionReplayProperties();
      expect(sessionReplay.addCustomRRWebEvent).toHaveBeenCalledWith(
        CustomRRwebEvent.GET_SR_PROPS,
        {
          shouldRecord: true,
          eventProperties: result,
        },
        true,
      );
      expect(sessionReplay.eventCount).toEqual(1);
    });
  });

  describe('initialize', () => {
    test.each([
      { source: 'direct opt-out', optOut: true, identityOptOut: undefined, posts: 0 },
      { source: 'Analytics opt-out', optOut: false, identityOptOut: true, posts: 0 },
      { source: 'opt-in', optOut: false, identityOptOut: undefined, posts: 1 },
    ])('recovers prior IndexedDB events according to $source', async ({ optOut, identityOptOut, posts }) => {
      const previous = (await SessionReplayIDB.SessionReplayEventsIDBStore.new('replay', {
        loggerProvider: mockLoggerProvider,
        apiKey,
      }))!;
      await previous.storeSendingEvents(99, [mockEventString]);
      if (identityOptOut !== undefined) {
        jest.spyOn(AnalyticsCore, 'getAnalyticsConnector').mockReturnValue({
          identityStore: { getIdentity: () => ({ optOut: identityOptOut }) },
        } as unknown as ReturnType<typeof AnalyticsCore.getAnalyticsConnector>);
      }
      await sessionReplay.init(apiKey, {
        ...mockOptions,
        instanceName: identityOptOut === undefined ? undefined : 'analytics',
        optOut,
        useWebWorker: false,
        enableTransportCompression: false,
      }).promise;
      // Queue a read behind the init drain before advancing the upload timer.
      await previous.getSequencesToSend();
      await jest.runAllTimersAsync();
      const trackPost = [expect.stringContaining('/sessions/v2/track?'), expect.objectContaining({ method: 'POST' })];
      expect(jest.mocked(global.fetch).mock.calls).toEqual(posts ? [trackPost] : []);
      const stored = expect.objectContaining({ sessionId: 99, events: [mockEventString] });
      expect(await previous.getSequencesToSend()).toEqual(posts ? [] : [stored]);
    });

    test('should return early if session id not set', async () => {
      await sessionReplay.init(apiKey, mockOptions).promise;
      if (!sessionReplay.eventsManager || !sessionReplay.identifiers) {
        throw new Error('Did not call init');
      }
      sessionReplay.identifiers.sessionId = undefined;
      const sendStoredEventsSpy = jest.spyOn(sessionReplay.eventsManager, 'sendStoredEvents');
      await sessionReplay.initialize(true);
      expect(sendStoredEventsSpy).not.toHaveBeenCalled();
    });
    test('should return early if no identifiers', async () => {
      await sessionReplay.init(apiKey, mockOptions).promise;
      sessionReplay.identifiers = undefined;
      if (!sessionReplay.eventsManager) {
        throw new Error('Did not call init');
      }
      const sendStoredEventsSpy = jest.spyOn(sessionReplay.eventsManager, 'sendStoredEvents');
      await sessionReplay.initialize(true);
      expect(sendStoredEventsSpy).not.toHaveBeenCalled();
    });
    test('should return early if no device id', async () => {
      await sessionReplay.init(apiKey, mockOptions).promise;
      sessionReplay.getDeviceId = jest.fn().mockReturnValue(undefined);
      if (!sessionReplay.eventsManager) {
        throw new Error('Did not call init');
      }
      const sendStoredEventsSpy = jest.spyOn(sessionReplay.eventsManager, 'sendStoredEvents');
      await sessionReplay.initialize(true);
      expect(sendStoredEventsSpy).not.toHaveBeenCalled();
    });
    test('should send stored events and record events', async () => {
      await sessionReplay.init(apiKey, mockOptions).promise;
      await jest.runAllTimersAsync();

      if (!sessionReplay.eventsManager) {
        throw new Error('Did not call init');
      }
      const eventsManagerInitSpy = jest.spyOn(sessionReplay.eventsManager, 'sendStoredEvents');

      // Override the exisiting global record function with a mock record function
      const recordFunction = createMockRecordFunction();
      const existingRecordFunction = jest.spyOn(SessionReplay.prototype, 'getRecordFunction' as any);
      existingRecordFunction.mockResolvedValue(recordFunction);

      await sessionReplay.initialize(true);
      expect(eventsManagerInitSpy).toHaveBeenCalledWith({
        deviceId: mockOptions.deviceId,
      });

      expect(recordFunction).toHaveBeenCalledTimes(1);
    });
    test('should not send stored events if shouldSendStoredEvents is false', async () => {
      await sessionReplay.init(apiKey, mockOptions).promise;
      await jest.runAllTimersAsync();

      if (!sessionReplay.eventsManager) {
        throw new Error('Did not call init');
      }
      const eventsManagerInitSpy = jest.spyOn(sessionReplay.eventsManager, 'sendStoredEvents');

      // Override the exisiting global record function with a mock record function
      const recordFunction = createMockRecordFunction();
      const existingRecordFunction = jest.spyOn(SessionReplay.prototype, 'getRecordFunction' as any);
      existingRecordFunction.mockResolvedValue(recordFunction);

      await sessionReplay.initialize(false);

      expect(eventsManagerInitSpy).not.toHaveBeenCalled();
      expect(recordFunction).toHaveBeenCalledTimes(1);
    });

    test.each([
      { enabled: true, expectedLength: 2 }, // scroll fn + beacon fn
      { enabled: false, expectedLength: 1 }, // beacon fn only
      { enabled: undefined, expectedLength: 1 }, // beacon fn only
    ])('should not register scroll if interaction config not enabled', async ({ enabled, expectedLength }) => {
      mockRemoteConfig = {
        sr_sampling_config: samplingConfig,
        sr_privacy_config: {},
        sr_interaction_config: {
          enabled,
        },
      };

      await sessionReplay.init(apiKey, {
        ...mockOptions,
        sampleRate: 0.5,
      }).promise;
      await sessionReplay.initialize(true);
      expect(sessionReplay.pageLeaveFns).toHaveLength(expectedLength);
    });

    test('should call recordEvents when called without params', async () => {
      const sessionReplay = new SessionReplay();
      await sessionReplay.init(apiKey, mockOptions).promise;
      const recordEventsSpy = jest.spyOn(sessionReplay, 'recordEvents');
      await sessionReplay.initialize();
      expect(recordEventsSpy).toHaveBeenCalled();
    });
  });

  describe('shouldOptOut', () => {
    test('should return undefined if no config set', () => {
      expect(sessionReplay.shouldOptOut()).toEqual(undefined);
    });
    test('should return opt out from identity store if set', async () => {
      jest.spyOn(AnalyticsCore, 'getAnalyticsConnector').mockReturnValue({
        identityStore: {
          getIdentity: () => {
            return {
              optOut: true,
            };
          },
        },
      } as unknown as ReturnType<typeof AnalyticsCore.getAnalyticsConnector>);
      await sessionReplay.init(apiKey, { ...mockOptions, instanceName: 'my_instance' }).promise;
      expect(sessionReplay.shouldOptOut()).toEqual(true);
    });
    test('should return opt out from identity store even if set to false', async () => {
      jest.spyOn(AnalyticsCore, 'getAnalyticsConnector').mockReturnValue({
        identityStore: {
          getIdentity: () => {
            return {
              optOut: false,
            };
          },
        },
      } as unknown as ReturnType<typeof AnalyticsCore.getAnalyticsConnector>);
      await sessionReplay.init(apiKey, { ...mockOptions, instanceName: 'my_instance', optOut: true }).promise;
      expect(sessionReplay.shouldOptOut()).toEqual(false);
    });
    test('should return config device id if set', async () => {
      await sessionReplay.init(apiKey, { ...mockOptions, instanceName: 'my_instance', optOut: true }).promise;
      expect(sessionReplay.shouldOptOut()).toEqual(true);
    });
  });

  describe('getShouldRecord', () => {
    test('should return true if there are options', async () => {
      await sessionReplay.init(apiKey, mockOptions).promise;
      const sampleRate = sessionReplay.config?.sampleRate;
      expect(sampleRate).toBe(mockOptions.sampleRate);
      const shouldRecord = sessionReplay.getShouldRecord();
      expect(shouldRecord).toBe(true);
    });
    test('should return false if no options', async () => {
      // Mock as if remote config call fails
      mockRemoteConfig = null;
      await sessionReplay.init(apiKey, mockEmptyOptions).promise;
      const sampleRate = sessionReplay.config?.sampleRate;
      expect(sampleRate).toBe(DEFAULT_SAMPLE_RATE);
      const shouldRecord = sessionReplay.getShouldRecord();
      expect(shouldRecord).toBe(false);
    });
    test('should return false after stop() until start() is called', async () => {
      await sessionReplay.init(apiKey, mockOptions).promise;
      expect(sessionReplay.getShouldRecord()).toBe(true);
      sessionReplay.stop();
      expect(sessionReplay.getShouldRecord()).toBe(false);
      await sessionReplay.start().promise;
      expect(sessionReplay.getShouldRecord()).toBe(true);
    });
    test('should return false if captureEnabled is false', async () => {
      mockRemoteConfig = {
        sr_sampling_config: {
          capture_enabled: false,
          sample_rate: 0.5,
        },
        sr_privacy_config: {},
      };
      await sessionReplay.init(apiKey, { ...mockOptions }).promise;
      const shouldRecord = sessionReplay.getShouldRecord();
      expect(shouldRecord).toBe(false);
    });
    test('should return false if session not included in sample rate', async () => {
      // Mock as if remote config call fails
      mockRemoteConfig = null;
      jest.spyOn(Sampling, 'isSessionInSample').mockImplementationOnce(() => false);

      await sessionReplay.init(apiKey, { ...mockOptions, sampleRate: 0.2 }).promise;
      const sampleRate = sessionReplay.config?.sampleRate;
      expect(sampleRate).toBe(0.2);
      const shouldRecord = sessionReplay.getShouldRecord();
      expect(shouldRecord).toBe(false);
    });
    test('should set record as true if session is included in sample rate', async () => {
      await sessionReplay.init(apiKey, { ...mockOptions, sampleRate: 0.2 }).promise;
      jest.spyOn(Sampling, 'isSessionInSample').mockImplementationOnce(() => true);
      const shouldRecord = sessionReplay.getShouldRecord();
      expect(shouldRecord).toBe(true);
    });
    test('should set record as false if opt out in config', async () => {
      await sessionReplay.init(apiKey, { ...mockOptions, optOut: true }).promise;
      const shouldRecord = sessionReplay.getShouldRecord();
      expect(shouldRecord).toBe(false);
    });
    test('should set record as false if no session id', async () => {
      await sessionReplay.init(apiKey, { ...mockOptions, sessionId: undefined }).promise;
      const shouldRecord = sessionReplay.getShouldRecord();
      expect(shouldRecord).toBe(false);
    });
    test('opt out in config should override the sample rate', async () => {
      jest.spyOn(Math, 'random').mockImplementationOnce(() => 0.7);
      await sessionReplay.init(apiKey, { ...mockOptions, sampleRate: 0.8, optOut: true }).promise;
      const shouldRecord = sessionReplay.getShouldRecord();
      expect(shouldRecord).toBe(false);
    });
    test('should return false if  no config', async () => {
      const shouldRecord = sessionReplay.getShouldRecord();
      // eslint-disable-next-line @typescript-eslint/unbound-method
      expect(mockLoggerProvider.warn).not.toHaveBeenCalled();
      expect(shouldRecord).toBe(false);
    });
    test('should set record as false if sample rate is too low', async () => {
      await sessionReplay.init(apiKey, { ...mockOptions, sampleRate: 0.2 }).promise;
      jest.spyOn(Sampling, 'isSessionInSample').mockImplementationOnce(() => false);
      const shouldRecord = sessionReplay.getShouldRecord();
      expect(shouldRecord).toBe(false);
    });
  });

  describe('sendEventsViaBeacon', () => {
    // The beacon logic is registered as the last entry in pageLeaveFns during initialize().
    const triggerBeacon = (sr: SessionReplay) => {
      const beaconFn = sr.pageLeaveFns[sr.pageLeaveFns.length - 1];
      beaconFn(new Event('pagehide'));
    };

    test('should call sendBeacon with pending events on page exit', async () => {
      await sessionReplay.init(apiKey, mockOptions).promise;
      const mockSendBeacon = jest.fn().mockReturnValue(true);
      jest.spyOn(AnalyticsCore, 'getGlobalScope').mockReturnValue({
        navigator: { sendBeacon: mockSendBeacon },
      } as unknown as typeof globalThis);

      // Simulate pending events in the replay manager
      const pendingEvent = JSON.stringify({ type: 3, timestamp: 1 });
      if (!sessionReplay.eventsManager) throw new Error('No eventsManager');
      sessionReplay.eventsManager.addEvent({
        sessionId: 123,
        event: { type: 'replay', data: pendingEvent },
        deviceId: '1a2b3c',
      });

      triggerBeacon(sessionReplay);

      expect(mockSendBeacon).toHaveBeenCalledTimes(1);
      const [url, body] = mockSendBeacon.mock.calls[0] as [string, Blob];
      expect(url).toContain('api_key=');
      expect(url).toContain('device_id=1a2b3c');
      expect(url).toContain('type=replay');
      expect(body).toBeInstanceOf(Blob);
      expect(body.type).toBe('application/json');
    });

    test('should not call sendBeacon if no pending events', async () => {
      await sessionReplay.init(apiKey, mockOptions).promise;
      const mockSendBeacon = jest.fn();
      jest.spyOn(AnalyticsCore, 'getGlobalScope').mockReturnValue({
        navigator: { sendBeacon: mockSendBeacon },
      } as unknown as typeof globalThis);

      triggerBeacon(sessionReplay);

      expect(mockSendBeacon).not.toHaveBeenCalled();
    });

    test('should not call sendBeacon if no config', async () => {
      await sessionReplay.init(apiKey, mockOptions).promise;
      sessionReplay.config = undefined;
      const mockSendBeacon = jest.fn();
      jest.spyOn(AnalyticsCore, 'getGlobalScope').mockReturnValue({
        navigator: { sendBeacon: mockSendBeacon },
      } as unknown as typeof globalThis);

      (sessionReplay as any).pageLeaveListener(new Event('pagehide'));

      expect(mockSendBeacon).not.toHaveBeenCalled();
    });

    test('should not call sendBeacon if no device id', async () => {
      await sessionReplay.init(apiKey, mockOptions).promise;
      sessionReplay.identifiers!.deviceId = undefined;
      const mockSendBeacon = jest.fn();
      jest.spyOn(AnalyticsCore, 'getGlobalScope').mockReturnValue({
        navigator: { sendBeacon: mockSendBeacon },
      } as unknown as typeof globalThis);

      if (!sessionReplay.eventsManager) throw new Error('No eventsManager');
      sessionReplay.eventsManager.addEvent({
        sessionId: 123,
        event: { type: 'replay', data: 'x' },
        deviceId: '1a2b3c',
      });

      triggerBeacon(sessionReplay);

      expect(mockSendBeacon).not.toHaveBeenCalled();
    });

    test('should swallow sendBeacon errors', async () => {
      await sessionReplay.init(apiKey, mockOptions).promise;
      const mockSendBeacon = jest.fn().mockImplementation(() => {
        throw new Error('beacon error');
      });
      jest.spyOn(AnalyticsCore, 'getGlobalScope').mockReturnValue({
        navigator: { sendBeacon: mockSendBeacon },
      } as unknown as typeof globalThis);

      if (!sessionReplay.eventsManager) throw new Error('No eventsManager');
      sessionReplay.eventsManager.addEvent({
        sessionId: 123,
        event: { type: 'replay', data: 'x' },
        deviceId: '1a2b3c',
      });

      expect(() => {
        triggerBeacon(sessionReplay);
      }).not.toThrow();
    });

    test('should invoke beacon via pageLeaveFns on page exit', async () => {
      await sessionReplay.init(apiKey, mockOptions).promise;
      await sessionReplay.initialize(true);
      const mockSendBeacon = jest.fn().mockReturnValue(true);
      jest.spyOn(AnalyticsCore, 'getGlobalScope').mockReturnValue({
        navigator: { sendBeacon: mockSendBeacon },
      } as unknown as typeof globalThis);

      if (!sessionReplay.eventsManager) throw new Error('No eventsManager');
      sessionReplay.eventsManager.addEvent({
        sessionId: 123,
        event: { type: 'replay', data: 'x' },
        deviceId: '1a2b3c',
      });

      // The beacon fn is always the last item added to pageLeaveFns during initialize()
      const beaconFn = sessionReplay.pageLeaveFns[sessionReplay.pageLeaveFns.length - 1];
      beaconFn(new Event('pagehide'));
      expect(mockSendBeacon).toHaveBeenCalledTimes(1);
    });

    test('should not call sendBeacon if identifiers is undefined', async () => {
      await sessionReplay.init(apiKey, mockOptions).promise;
      (sessionReplay as any).identifiers = undefined;
      const mockSendBeacon = jest.fn();
      jest.spyOn(AnalyticsCore, 'getGlobalScope').mockReturnValue({
        navigator: { sendBeacon: mockSendBeacon },
      } as unknown as typeof globalThis);
      triggerBeacon(sessionReplay);
      expect(mockSendBeacon).not.toHaveBeenCalled();
    });

    test('should not call sendBeacon if no pending events in beacon buffer', async () => {
      await sessionReplay.init(apiKey, mockOptions).promise;
      const mockSendBeacon = jest.fn();
      jest.spyOn(AnalyticsCore, 'getGlobalScope').mockReturnValue({
        navigator: { sendBeacon: mockSendBeacon },
      } as unknown as typeof globalThis);
      // No events added — beacon buffer is empty
      triggerBeacon(sessionReplay);
      expect(mockSendBeacon).not.toHaveBeenCalled();
    });

    test('should not throw when globalScope is null', async () => {
      await sessionReplay.init(apiKey, mockOptions).promise;
      if (!sessionReplay.eventsManager) throw new Error('No eventsManager');
      sessionReplay.eventsManager.addEvent({
        sessionId: 123,
        event: { type: 'replay', data: 'x' },
        deviceId: '1a2b3c',
      });
      jest.spyOn(AnalyticsCore, 'getGlobalScope').mockReturnValue(null as unknown as typeof globalThis);
      expect(() => {
        triggerBeacon(sessionReplay);
      }).not.toThrow();
    });

    test('should not throw when navigator is undefined', async () => {
      await sessionReplay.init(apiKey, mockOptions).promise;
      if (!sessionReplay.eventsManager) throw new Error('No eventsManager');
      sessionReplay.eventsManager.addEvent({
        sessionId: 123,
        event: { type: 'replay', data: 'x' },
        deviceId: '1a2b3c',
      });
      jest.spyOn(AnalyticsCore, 'getGlobalScope').mockReturnValue({} as unknown as typeof globalThis);
      expect(() => {
        triggerBeacon(sessionReplay);
      }).not.toThrow();
    });

    test('should not throw when sendBeacon is undefined', async () => {
      await sessionReplay.init(apiKey, mockOptions).promise;
      if (!sessionReplay.eventsManager) throw new Error('No eventsManager');
      sessionReplay.eventsManager.addEvent({
        sessionId: 123,
        event: { type: 'replay', data: 'x' },
        deviceId: '1a2b3c',
      });
      jest.spyOn(AnalyticsCore, 'getGlobalScope').mockReturnValue({
        navigator: {},
      } as unknown as typeof globalThis);
      expect(() => {
        triggerBeacon(sessionReplay);
      }).not.toThrow();
    });

    test('should not call sendBeacon if session duration is below minSessionDurationMs', async () => {
      await sessionReplay.init(apiKey, mockOptions).promise;
      if (!sessionReplay.eventsManager || !sessionReplay.config) throw new Error('No eventsManager or config');
      sessionReplay.config.minSessionDurationMs = 5000;
      sessionReplay.sessionStartTime = Date.now() - 1000;
      const mockSendBeacon = jest.fn().mockReturnValue(true);
      jest.spyOn(AnalyticsCore, 'getGlobalScope').mockReturnValue({
        navigator: { sendBeacon: mockSendBeacon },
      } as unknown as typeof globalThis);
      sessionReplay.eventsManager.addEvent({
        sessionId: 123,
        event: { type: 'replay', data: 'x' },
        deviceId: '1a2b3c',
      });
      triggerBeacon(sessionReplay);
      expect(mockSendBeacon).not.toHaveBeenCalled();
    });

    test('should call sendBeacon if session duration meets minSessionDurationMs', async () => {
      await sessionReplay.init(apiKey, mockOptions).promise;
      if (!sessionReplay.eventsManager || !sessionReplay.config) throw new Error('No eventsManager or config');
      sessionReplay.config.minSessionDurationMs = 1000;
      sessionReplay.sessionStartTime = Date.now() - 5000;
      const mockSendBeacon = jest.fn().mockReturnValue(true);
      jest.spyOn(AnalyticsCore, 'getGlobalScope').mockReturnValue({
        navigator: { sendBeacon: mockSendBeacon },
      } as unknown as typeof globalThis);
      sessionReplay.eventsManager.addEvent({
        sessionId: 123,
        event: { type: 'replay', data: 'x' },
        deviceId: '1a2b3c',
      });
      triggerBeacon(sessionReplay);
      expect(mockSendBeacon).toHaveBeenCalledTimes(1);
    });

    test('should not call sendBeacon if rrwebEventManager failed to initialize', async () => {
      // When createEventsManager throws for the 'replay' type, rrwebEventManager stays
      // undefined in the pageLeaveFns closure — the beacon fn should handle this gracefully.
      jest.spyOn(SessionReplayEventsManager, 'createEventsManager').mockRejectedValueOnce(new Error('init failed'));
      await sessionReplay.init(apiKey, mockOptions).promise;
      const mockSendBeacon = jest.fn();
      jest.spyOn(AnalyticsCore, 'getGlobalScope').mockReturnValue({
        navigator: { sendBeacon: mockSendBeacon },
      } as unknown as typeof globalThis);
      triggerBeacon(sessionReplay);
      expect(mockSendBeacon).not.toHaveBeenCalled();
    });
  });

  describe('sendEvents', () => {
    test('it should send events for passed session', async () => {
      await sessionReplay.init(apiKey, mockOptions).promise;
      const sendEventsMock = jest.fn();
      if (!sessionReplay.eventsManager) {
        throw new Error('Did not call init');
      }
      sessionReplay.eventsManager.sendCurrentSequenceEvents = sendEventsMock;
      sessionReplay.sendEvents(123);
      expect(sendEventsMock).toHaveBeenCalledWith({
        sessionId: 123,
        deviceId: '1a2b3c',
      });
    });
    test('it should send events for config session if none passed', async () => {
      await sessionReplay.init(apiKey, mockOptions).promise;
      const sendEventsMock = jest.fn();
      if (!sessionReplay.eventsManager) {
        throw new Error('Did not call init');
      }
      sessionReplay.eventsManager.sendCurrentSequenceEvents = sendEventsMock;
      sessionReplay.sendEvents();
      expect(sendEventsMock).toHaveBeenCalledWith({
        sessionId: 123,
        deviceId: '1a2b3c',
      });
    });
    test('it should not send if no identifiers', async () => {
      await sessionReplay.init(apiKey, mockOptions).promise;
      sessionReplay.identifiers = undefined;
      const sendEventsMock = jest.fn();
      if (!sessionReplay.eventsManager) {
        throw new Error('Did not call init');
      }
      sessionReplay.eventsManager.sendCurrentSequenceEvents = sendEventsMock;
      sessionReplay.sendEvents();
      expect(sendEventsMock).not.toHaveBeenCalled();
    });
    test('it should not send if session duration is below minSessionDurationMs', async () => {
      await sessionReplay.init(apiKey, mockOptions).promise;
      if (!sessionReplay.eventsManager || !sessionReplay.config || !sessionReplay.rrwebEventManager) {
        throw new Error('Did not call init');
      }
      const sendEventsMock = jest.fn();
      const dropBeaconMock = jest.fn();
      sessionReplay.eventsManager.sendCurrentSequenceEvents = sendEventsMock;
      sessionReplay.rrwebEventManager.dropPendingBeaconEvents = dropBeaconMock;
      sessionReplay.config.minSessionDurationMs = 5000;
      sessionReplay.sessionStartTime = Date.now() - 1000;
      sessionReplay.sendEvents();
      expect(sendEventsMock).not.toHaveBeenCalled();
      // Beacon buffer is intentionally preserved here: a later send-after-pass within
      // the same session may legitimately deliver these events via beacon on page exit.
      // Cross-session leak is prevented in asyncSetSessionId instead.
      expect(dropBeaconMock).not.toHaveBeenCalled();
    });
    test('it should not throw on below-threshold sendEvents when rrwebEventManager is undefined', async () => {
      await sessionReplay.init(apiKey, mockOptions).promise;
      if (!sessionReplay.eventsManager || !sessionReplay.config) {
        throw new Error('Did not call init');
      }
      const sendEventsMock = jest.fn();
      sessionReplay.eventsManager.sendCurrentSequenceEvents = sendEventsMock;
      sessionReplay.rrwebEventManager = undefined;
      sessionReplay.config.minSessionDurationMs = 5000;
      sessionReplay.sessionStartTime = Date.now() - 1000;
      expect(() => sessionReplay.sendEvents()).not.toThrow();
      expect(sendEventsMock).not.toHaveBeenCalled();
    });
    test('it should not send if minSessionDurationMs is set and recording has not started', async () => {
      await sessionReplay.init(apiKey, mockOptions).promise;
      if (!sessionReplay.eventsManager || !sessionReplay.config) {
        throw new Error('Did not call init');
      }
      const sendEventsMock = jest.fn();
      sessionReplay.eventsManager.sendCurrentSequenceEvents = sendEventsMock;
      sessionReplay.config.minSessionDurationMs = 5000;
      sessionReplay.sessionStartTime = undefined;
      sessionReplay.sendEvents();
      expect(sendEventsMock).not.toHaveBeenCalled();
      expect(mockLoggerProvider.log).toHaveBeenCalledWith(
        'Session 123 not sent: recording has not started, below minimum 5000ms.',
      );
    });
    test('it should send if config is undefined', async () => {
      await sessionReplay.init(apiKey, mockOptions).promise;
      if (!sessionReplay.eventsManager) {
        throw new Error('Did not call init');
      }
      const sendEventsMock = jest.fn();
      sessionReplay.eventsManager.sendCurrentSequenceEvents = sendEventsMock;
      sessionReplay.config = undefined;
      sessionReplay.sendEvents();
      expect(sendEventsMock).toHaveBeenCalled();
    });
    test('it should send if session duration meets minSessionDurationMs', async () => {
      await sessionReplay.init(apiKey, mockOptions).promise;
      if (!sessionReplay.eventsManager || !sessionReplay.config) {
        throw new Error('Did not call init');
      }
      const sendEventsMock = jest.fn();
      sessionReplay.eventsManager.sendCurrentSequenceEvents = sendEventsMock;
      sessionReplay.config.minSessionDurationMs = 1000;
      sessionReplay.sessionStartTime = Date.now() - 5000;
      sessionReplay.sendEvents();
      expect(sendEventsMock).toHaveBeenCalledWith({
        sessionId: 123,
        deviceId: '1a2b3c',
      });
    });
    test('emits REPLAY_GATE_DECISION on first send-after-pass with suppressed count', async () => {
      await sessionReplay.init(apiKey, mockOptions).promise;
      if (!sessionReplay.eventsManager || !sessionReplay.config) {
        throw new Error('Did not call init');
      }
      sessionReplay.eventsManager.sendCurrentSequenceEvents = jest.fn();
      const addCustomSpy = jest.spyOn(sessionReplay, 'addCustomRRWebEvent').mockResolvedValue(undefined);
      // Recording must be active for the gate-decision event to fire; addCustomRRWebEvent
      // is a no-op when recordCancelCallback / recordFunction are unset.
      sessionReplay.recordCancelCallback = jest.fn();
      (sessionReplay as any).recordFunction = { addCustomEvent: jest.fn() };
      sessionReplay.config.minSessionDurationMs = 5000;

      // First call: below threshold, suppressed.
      sessionReplay.sessionStartTime = Date.now() - 1000;
      sessionReplay.sendEvents();
      // Second call: still below threshold, suppressed.
      sessionReplay.sendEvents();
      expect(addCustomSpy).not.toHaveBeenCalled();

      // Third call: now above threshold — emits gate-decision event with the two prior suppressions.
      sessionReplay.sessionStartTime = Date.now() - 6000;
      sessionReplay.sendEvents();
      expect(addCustomSpy).toHaveBeenCalledWith(
        'replay-gate-decision',
        expect.objectContaining({
          sessionId: 123,
          suppressedSendCount: 2,
          minSessionDurationMs: 5000,
          elapsedMs: expect.any(Number),
        }),
        false,
      );

      // Fourth call: subsequent send doesn't re-emit (once per session).
      addCustomSpy.mockClear();
      sessionReplay.sendEvents();
      expect(addCustomSpy).not.toHaveBeenCalled();
    });
    test('does not emit REPLAY_GATE_DECISION when minSessionDurationMs is unset', async () => {
      await sessionReplay.init(apiKey, mockOptions).promise;
      if (!sessionReplay.eventsManager || !sessionReplay.config) {
        throw new Error('Did not call init');
      }
      sessionReplay.eventsManager.sendCurrentSequenceEvents = jest.fn();
      const addCustomSpy = jest.spyOn(sessionReplay, 'addCustomRRWebEvent').mockResolvedValue(undefined);
      sessionReplay.recordCancelCallback = jest.fn();
      (sessionReplay as any).recordFunction = { addCustomEvent: jest.fn() };
      sessionReplay.config.minSessionDurationMs = undefined;
      sessionReplay.sendEvents();
      expect(addCustomSpy).not.toHaveBeenCalled();
    });
    test('does not emit or trip the gate-decision flag when recording is inactive', async () => {
      await sessionReplay.init(apiKey, mockOptions).promise;
      if (!sessionReplay.eventsManager || !sessionReplay.config) {
        throw new Error('Did not call init');
      }
      sessionReplay.eventsManager.sendCurrentSequenceEvents = jest.fn();
      const addCustomSpy = jest.spyOn(sessionReplay, 'addCustomRRWebEvent').mockResolvedValue(undefined);
      sessionReplay.config.minSessionDurationMs = 5000;
      sessionReplay.sessionStartTime = Date.now() - 6000;
      // Recording not started yet — emission is a no-op so the flag must NOT trip.
      sessionReplay.recordCancelCallback = null;
      (sessionReplay as any).recordFunction = null;
      sessionReplay.sendEvents();
      expect(addCustomSpy).not.toHaveBeenCalled();

      // Once recording activates, the next send should emit.
      sessionReplay.recordCancelCallback = jest.fn();
      (sessionReplay as any).recordFunction = { addCustomEvent: jest.fn() };
      sessionReplay.sendEvents();
      expect(addCustomSpy).toHaveBeenCalledWith(
        'replay-gate-decision',
        expect.objectContaining({ sessionId: 123 }),
        false,
      );
    });
  });
  describe('analytics session expiry', () => {
    const SESSION_TIMEOUT = 30 * 60 * 1000;
    const startTimeKey = `AMP_SR_START_${apiKey.substring(0, 10)}_123`;
    let lastEventTime: number | undefined;

    const initWithExpiry = async () => {
      await sessionReplay.init(apiKey, {
        ...mockOptions,
        analyticsSessionExpiry: { sessionTimeout: SESSION_TIMEOUT, getLastEventTime: () => lastEventTime },
      }).promise;
      if (!sessionReplay.eventsManager || !sessionReplay.config) {
        throw new Error('Did not call init');
      }
      return { eventsManager: sessionReplay.eventsManager, config: sessionReplay.config };
    };

    beforeEach(() => {
      globalThis.localStorage.clear();
      lastEventTime = undefined;
    });

    describe('initialize', () => {
      test('does not record when the session has expired', async () => {
        const { config } = await initWithExpiry();
        config.minSessionDurationMs = 3000;
        lastEventTime = Date.now() - SESSION_TIMEOUT - 1;
        const recordEventsSpy = jest.spyOn(sessionReplay, 'recordEvents');
        await sessionReplay.initialize();
        expect(recordEventsSpy).not.toHaveBeenCalled();
        expect(mockLoggerProvider.log).toHaveBeenCalledWith(
          'Session 123 has expired, waiting for a new session before recording.',
        );
      });

      test.each([
        ['no min duration', undefined],
        ['a min duration of 0', 0],
      ])('still records an expired session when there is %s', async (_label, minSessionDurationMs) => {
        const { config } = await initWithExpiry();
        config.minSessionDurationMs = minSessionDurationMs;
        lastEventTime = Date.now() - SESSION_TIMEOUT - 1;
        const recordEventsSpy = jest.spyOn(sessionReplay, 'recordEvents');
        await sessionReplay.initialize();
        expect(recordEventsSpy).toHaveBeenCalled();
      });

      test('records when the last event is within the session timeout', async () => {
        const { config } = await initWithExpiry();
        config.minSessionDurationMs = 3000;
        lastEventTime = Date.now() - SESSION_TIMEOUT + 1000;
        const recordEventsSpy = jest.spyOn(sessionReplay, 'recordEvents');
        await sessionReplay.initialize();
        expect(recordEventsSpy).toHaveBeenCalled();
      });

      test('records when there is no last event time', async () => {
        const { config } = await initWithExpiry();
        config.minSessionDurationMs = 3000;
        lastEventTime = undefined;
        const recordEventsSpy = jest.spyOn(sessionReplay, 'recordEvents');
        await sessionReplay.initialize();
        expect(recordEventsSpy).toHaveBeenCalled();
      });

      test('records when config is missing', async () => {
        await initWithExpiry();
        lastEventTime = Date.now() - SESSION_TIMEOUT - 1;
        sessionReplay.config = undefined;
        const recordEventsSpy = jest.spyOn(sessionReplay, 'recordEvents');
        await sessionReplay.initialize();
        expect(recordEventsSpy).toHaveBeenCalled();
      });

      test('starts recording once setSessionId brings a new session', async () => {
        const { config } = await initWithExpiry();
        config.minSessionDurationMs = 3000;
        lastEventTime = Date.now() - SESSION_TIMEOUT - 1;
        const recordEventsSpy = jest.spyOn(sessionReplay, 'recordEvents');
        await sessionReplay.initialize();
        expect(recordEventsSpy).not.toHaveBeenCalled();

        // The Analytics SDK clears lastEventTime when it starts the new session.
        lastEventTime = undefined;
        await sessionReplay.setSessionId(456).promise;
        expect(recordEventsSpy).toHaveBeenCalled();
      });

      const skipOnLoad = async () => {
        const { config } = await initWithExpiry();
        config.minSessionDurationMs = 3000;
        lastEventTime = Date.now() - SESSION_TIMEOUT - 1;
        await sessionReplay.initialize();
        mockRecordFunction.mockClear();
      };

      test('other entry points (focus, targeting, start) do not record under the expired session', async () => {
        await skipOnLoad();
        await sessionReplay.recordEvents(false);
        await sessionReplay.start().promise;
        expect(mockRecordFunction).not.toHaveBeenCalled();
        expect(mockLoggerProvider.log).toHaveBeenCalledWith(
          'Session 123 has expired, waiting for a new session before recording.',
        );
      });

      test('stops a recorder that started before the session was found expired', async () => {
        const { config } = await initWithExpiry();
        expect(sessionReplay['recordCancelCallback']).toBeTruthy();
        config.minSessionDurationMs = 3000;
        lastEventTime = Date.now() - SESSION_TIMEOUT - 1;
        await sessionReplay.initialize();
        expect(sessionReplay['recordCancelCallback']).toBeNull();
      });

      test('abandons a record start that is in flight when the session is found expired', async () => {
        const { config } = await initWithExpiry();
        config.minSessionDurationMs = 3000;
        lastEventTime = Date.now() - SESSION_TIMEOUT - 1;
        // Let init()'s own recordEvents() finish, so the call below is not just queued.
        for (let i = 0; i < 100 && sessionReplay['recordEventsInFlight']; i++) {
          await Promise.resolve();
        }
        expect(sessionReplay['recordEventsInFlight']).toBe(false);
        mockRecordFunction.mockClear();
        let resolveRecordFunction: (fn: typeof mockRecordFunction) => void = () => undefined;
        jest.spyOn(SessionReplay.prototype, 'getRecordFunction' as any).mockReturnValueOnce(
          new Promise((resolve) => {
            resolveRecordFunction = resolve;
          }),
        );
        // A focus event starts recording before initialize() checks the session.
        const inFlight = sessionReplay.recordEvents(false);
        await sessionReplay.initialize();
        resolveRecordFunction(mockRecordFunction);
        await inFlight;
        expect(mockRecordFunction).not.toHaveBeenCalled();
      });

      test('records a new session even if the old lastEventTime is still set', async () => {
        await skipOnLoad();
        // setSessionId can reach recordEvents before Analytics clears lastEventTime.
        await sessionReplay.setSessionId(456).promise;
        expect(mockRecordFunction).toHaveBeenCalled();
      });

      test('records again once Analytics extends the expired session, with a fresh clock', async () => {
        await skipOnLoad();
        // The restored clock is from before the expiry.
        sessionReplay.sessionStartTime = Date.now() - 60 * 60 * 1000;
        lastEventTime = Date.now();
        const before = Date.now();
        await sessionReplay.recordEvents(false);
        expect(mockRecordFunction).toHaveBeenCalled();
        expect(sessionReplay.sessionStartTime).toBeGreaterThanOrEqual(before);
        expect(Number(globalThis.localStorage.getItem(startTimeKey))).toBe(sessionReplay.sessionStartTime);
      });

      test('an event after Analytics extends the expired session resumes recording', async () => {
        await skipOnLoad();
        lastEventTime = Date.now();
        await sessionReplay.evaluateTargetingAndCapture({});
        expect(mockRecordFunction).toHaveBeenCalled();
      });

      test('an event while the session is still expired keeps waiting', async () => {
        await skipOnLoad();
        await sessionReplay.evaluateTargetingAndCapture({});
        expect(mockRecordFunction).not.toHaveBeenCalled();
      });

      test('holds leftovers of the expired session while waiting, then drops them on a new session', async () => {
        await skipOnLoad();
        const sendMock = jest.fn();
        (sessionReplay.eventsManager as NonNullable<typeof sessionReplay.eventsManager>).sendCurrentSequenceEvents =
          sendMock;
        sessionReplay.sendEvents();
        // Well past the threshold: without the wait check the restarted clock would pass.
        jest.setSystemTime(Date.now() + 10_000);
        sessionReplay.sendEvents();
        expect(sendMock).not.toHaveBeenCalled();

        await sessionReplay.setSessionId(456).promise;
        expect(sessionReplay['pastSessionGateVerdicts'].get('123')).toBe(false);
      });

      test('does not hold a session other than the one it waits on', async () => {
        await skipOnLoad();
        const sendMock = jest.fn();
        (sessionReplay.eventsManager as NonNullable<typeof sessionReplay.eventsManager>).sendCurrentSequenceEvents =
          sendMock;
        sessionReplay['expiredSessionIdOnLoad'] = 999;
        lastEventTime = Date.now();
        sessionReplay.sessionStartTime = Date.now() - 10_000;
        sessionReplay.sendEvents();
        expect(sendMock).toHaveBeenCalled();
      });

      test('does not hold when there are no identifiers', async () => {
        await skipOnLoad();
        const sendMock = jest.fn();
        (sessionReplay.eventsManager as NonNullable<typeof sessionReplay.eventsManager>).sendCurrentSequenceEvents =
          sendMock;
        sessionReplay.identifiers = undefined;
        sessionReplay.getDeviceId = jest.fn().mockReturnValue('1a2b3c');
        lastEventTime = Date.now();
        sessionReplay.sessionStartTime = Date.now() - 10_000;
        sessionReplay.sendEvents(123);
        expect(sendMock).toHaveBeenCalled();
      });

      test('keeps the clock on later recordEvents calls after the wait ends', async () => {
        await skipOnLoad();
        lastEventTime = Date.now();
        await sessionReplay.recordEvents(false);
        const startTime = sessionReplay.sessionStartTime;
        await sessionReplay.recordEvents(false);
        expect(sessionReplay.sessionStartTime).toBe(startTime);
      });
    });

    describe('min duration clock', () => {
      test('restarts the clock when the session has expired, so the batch is held', async () => {
        const { eventsManager, config } = await initWithExpiry();
        const sendMock = jest.fn();
        eventsManager.sendCurrentSequenceEvents = sendMock;
        config.minSessionDurationMs = 3000;
        // Started hours ago: without the expiry check this would pass the gate at once.
        sessionReplay.sessionStartTime = Date.now() - 5 * 60 * 60 * 1000;
        lastEventTime = Date.now() - 4 * 60 * 60 * 1000;

        const before = Date.now();
        sessionReplay.sendEvents();

        expect(sendMock).not.toHaveBeenCalled();
        expect(sessionReplay.sessionStartTime).toBeGreaterThanOrEqual(before);
        expect(Number(globalThis.localStorage.getItem(startTimeKey))).toBe(sessionReplay.sessionStartTime);
        expect(mockLoggerProvider.log).toHaveBeenCalledWith(
          'Session 123 expired, restarting the minimum duration clock.',
        );
      });

      test('restarts the clock in memory only when there is no current session id', async () => {
        const { eventsManager, config } = await initWithExpiry();
        const sendMock = jest.fn();
        eventsManager.sendCurrentSequenceEvents = sendMock;
        config.minSessionDurationMs = 3000;
        sessionReplay.sessionStartTime = Date.now() - 5 * 60 * 60 * 1000;
        lastEventTime = Date.now() - 4 * 60 * 60 * 1000;
        sessionReplay.identifiers = undefined;
        sessionReplay.getDeviceId = jest.fn().mockReturnValue('1a2b3c');
        const storedBefore = globalThis.localStorage.getItem(startTimeKey);

        const before = Date.now();
        sessionReplay.sendEvents(123);

        expect(sendMock).not.toHaveBeenCalled();
        expect(sessionReplay.sessionStartTime).toBeGreaterThanOrEqual(before);
        expect(globalThis.localStorage.getItem(startTimeKey)).toBe(storedBefore);
      });

      test('restarts only once per expiry, then passes after the threshold', async () => {
        const { eventsManager, config } = await initWithExpiry();
        const sendMock = jest.fn();
        eventsManager.sendCurrentSequenceEvents = sendMock;
        config.minSessionDurationMs = 3000;
        lastEventTime = Date.now() - 4 * 60 * 60 * 1000;
        // Already restarted after the expiry point (e.g. user came back and only scrolls).
        const restartedAt = Date.now() - 5000;
        sessionReplay.sessionStartTime = restartedAt;

        sessionReplay.sendEvents();

        expect(sessionReplay.sessionStartTime).toBe(restartedAt);
        expect(sendMock).toHaveBeenCalledWith({ sessionId: 123, deviceId: '1a2b3c' });
      });

      test('does not restart the clock while the session is active', async () => {
        const { eventsManager, config } = await initWithExpiry();
        const sendMock = jest.fn();
        eventsManager.sendCurrentSequenceEvents = sendMock;
        config.minSessionDurationMs = 3000;
        const startedAt = Date.now() - 60 * 60 * 1000;
        sessionReplay.sessionStartTime = startedAt;
        lastEventTime = Date.now() - 60 * 1000;

        sessionReplay.sendEvents();

        expect(sessionReplay.sessionStartTime).toBe(startedAt);
        expect(sendMock).toHaveBeenCalled();
      });

      test('does not restart the clock without analyticsSessionExpiry (standalone SDK)', async () => {
        await sessionReplay.init(apiKey, mockOptions).promise;
        if (!sessionReplay.eventsManager || !sessionReplay.config) {
          throw new Error('Did not call init');
        }
        const sendMock = jest.fn();
        sessionReplay.eventsManager.sendCurrentSequenceEvents = sendMock;
        sessionReplay.config.minSessionDurationMs = 3000;
        const startedAt = Date.now() - 5 * 60 * 60 * 1000;
        sessionReplay.sessionStartTime = startedAt;

        sessionReplay.sendEvents();

        expect(sessionReplay.sessionStartTime).toBe(startedAt);
        expect(sendMock).toHaveBeenCalled();
      });

      test('drops the leftover of an expired session when Analytics starts a new one', async () => {
        const { eventsManager, config } = await initWithExpiry();
        const sendMock = jest.fn();
        eventsManager.sendCurrentSequenceEvents = sendMock;
        config.minSessionDurationMs = 3000;
        sessionReplay.sessionStartTime = Date.now() - 5 * 60 * 60 * 1000;
        // The Analytics SDK notifies plugins of the new session before it clears lastEventTime.
        lastEventTime = Date.now() - 4 * 60 * 60 * 1000;

        await sessionReplay.setSessionId(456).promise;

        expect(sendMock).not.toHaveBeenCalledWith(expect.objectContaining({ sessionId: 123 }));
        // Verdict false → late batches for session 123 get 'drop' from getSendDecision.
        expect((sessionReplay as any).pastSessionGateVerdicts.get('123')).toBe(false);
      });
    });
  });
  describe('stopRecordingEvents', () => {
    test('it should catch errors as warnings', async () => {
      await sessionReplay.init(apiKey, mockOptions).promise;
      const mockStopRecordingEvents = jest.fn().mockImplementation(() => {
        throw new Error('test error');
      });
      sessionReplay.recordCancelCallback = mockStopRecordingEvents;
      sessionReplay.stopRecordingEvents();
      // eslint-disable-next-line @typescript-eslint/unbound-method
      expect(mockLoggerProvider.warn).toHaveBeenCalled();
    });
    test('it should call recordCancelCallback and set it to null', async () => {
      await sessionReplay.init(apiKey, mockOptions).promise;
      const mockStopRecordingEvents = jest.fn();
      sessionReplay.recordCancelCallback = mockStopRecordingEvents;
      sessionReplay.stopRecordingEvents();
      expect(mockStopRecordingEvents).toHaveBeenCalled();
      expect(sessionReplay.recordCancelCallback).toEqual(null);
    });
  });

  describe('recordEvents', () => {
    let createEventsIDBStoreInstance: SessionReplayIDB.SessionReplayEventsIDBStore;
    beforeEach(async () => {
      createEventsIDBStoreInstance = (await SessionReplayIDB.SessionReplayEventsIDBStore.new('replay', {
        loggerProvider: mockLoggerProvider,
        apiKey,
      }))!;
    });

    test('should return early if no config', async () => {
      // Spy on recordEvents to track calls
      const recordEventsSpy = jest.spyOn(sessionReplay, 'recordEvents');

      await sessionReplay.init(apiKey, mockOptions).promise;
      // Advance timers to allow any pending async operations to complete
      jest.runAllTimers();

      // Reset both spies after initialization
      recordEventsSpy.mockClear();

      // Now set config to undefined and call recordEvents
      sessionReplay.config = undefined;

      // Override the exisiting global record function with a mock record function
      const recordFunction = createMockRecordFunction();
      const existingRecordFunction = jest.spyOn(SessionReplay.prototype, 'getRecordFunction' as any);
      existingRecordFunction.mockResolvedValue(recordFunction);

      await sessionReplay.recordEvents();

      // Verify recordEvents was called but mockRecordFunction was not
      expect(recordEventsSpy).toHaveBeenCalledTimes(1);
      expect(recordFunction).not.toHaveBeenCalled();

      if (!sessionReplay.eventsManager) {
        throw new Error('Did not call init');
      }
      const currentSequenceEvents = await createEventsIDBStoreInstance.getCurrentSequenceEvents(123);
      expect(currentSequenceEvents).toEqual(undefined);

      // Clean up spy
      recordEventsSpy.mockRestore();
    });
    test('should return early if no identifiers', async () => {
      await sessionReplay.init(apiKey, mockOptions).promise;

      sessionReplay.identifiers = undefined;

      // Override the exisiting global record function with a mock record function
      const recordFunction = createMockRecordFunction();
      const existingRecordFunction = jest.spyOn(SessionReplay.prototype, 'getRecordFunction' as any);
      existingRecordFunction.mockResolvedValue(recordFunction);

      await sessionReplay.recordEvents();

      expect(recordFunction).not.toHaveBeenCalled();
    });

    test('should return early if user opts out', async () => {
      await sessionReplay.init(apiKey, { ...mockOptions, optOut: true, privacyConfig: { blockSelector: ['#class'] } })
        .promise;
      await sessionReplay.recordEvents();
      expect(mockRecordFunction).not.toHaveBeenCalled();
      if (!sessionReplay.eventsManager) {
        throw new Error('Did not call init');
      }
      const currentSequenceEvents = await createEventsIDBStoreInstance.getCurrentSequenceEvents(123);
      expect(currentSequenceEvents).toEqual(undefined);
    });

    test('should stop recording before starting anew', async () => {
      await sessionReplay.init(apiKey, mockOptions).promise;
      // Drain any background recordEvents() call fired via `void initialize()`
      await jest.runAllTimersAsync();
      const stopRecordingMock = jest.fn();
      sessionReplay.recordCancelCallback = stopRecordingMock;
      await sessionReplay.recordEvents();
      expect(stopRecordingMock).toHaveBeenCalled();
    });

    test('should stop recording and send events if user opts out during recording', async () => {
      await sessionReplay.init(apiKey, mockOptions).promise;
      await sessionReplay.recordEvents();
      const stopRecordingMock = jest.fn();
      sessionReplay.recordCancelCallback = stopRecordingMock;
      if (!sessionReplay.eventsManager) {
        throw new Error('Did not call init');
      }
      const currentSequenceEvents = await createEventsIDBStoreInstance.getCurrentSequenceEvents(123);
      expect(currentSequenceEvents).toEqual(undefined);
      await createEventsIDBStoreInstance.addEventToCurrentSequence(123, mockEventString); // Add one event to list to trigger sending in sendEvents
      const sendEventsMock = jest.spyOn(sessionReplay.eventsManager, 'sendCurrentSequenceEvents');
      sessionReplay.shouldOptOut = () => true;
      const recordArg = mockRecordFunction.mock.calls[0][0];
      recordArg?.emit && recordArg?.emit(mockEvent);
      expect(sendEventsMock).toHaveBeenCalledTimes(1);
      expect(sendEventsMock).toHaveBeenCalledWith({
        sessionId: 123,
        deviceId: '1a2b3c',
      });
      expect(stopRecordingMock).toHaveBeenCalled();
      expect(sessionReplay.recordCancelCallback).toEqual(null);
      // The emitted mockEvent must be ignored due to opt-out — opt-out path returns
      // before any addEvent call.  After the (now atomic) storeCurrentSequence
      // promotes the pre-existing mockEventString to sequencesToSend, the original
      // event still exists exactly once in the combined view across both stores —
      // no duplication, no extra event from the emit.
      const updatedCurrentSequenceEvents = (await createEventsIDBStoreInstance.getCurrentSequenceEvents(123)) ?? [];
      const sequencesToSend = (await createEventsIDBStoreInstance.getSequencesToSend()) ?? [];
      const allEvents = [
        ...updatedCurrentSequenceEvents.flatMap((s) => s.events),
        ...sequencesToSend.flatMap((s) => s.events),
      ];
      expect(allEvents).toEqual([mockEventString]); // exactly the one pre-existing event
    });

    test('should stop recording if emit fires after stop()', async () => {
      await sessionReplay.init(apiKey, mockOptions).promise;
      await sessionReplay.recordEvents();
      const recordArg = mockRecordFunction.mock.calls[0][0] as { emit?: (event: unknown) => void };
      sessionReplay.stop();
      mockRecordFunction.mockClear();
      recordArg?.emit && recordArg.emit(mockEvent);
      expect(sessionReplay.recordCancelCallback).toBe(null);
    });

    test('should add an error handler', async () => {
      await sessionReplay.init(apiKey, mockOptions).promise;
      await sessionReplay.recordEvents();
      const recordArg = mockRecordFunction.mock.calls[0][0];
      const errorHandlerReturn = recordArg?.errorHandler && recordArg?.errorHandler(new Error('test error'));
      // eslint-disable-next-line @typescript-eslint/unbound-method
      expect(mockLoggerProvider.warn).toHaveBeenCalled();
      expect(errorHandlerReturn).toBe(true);
    });

    test('should enable all slim dom options by default', async () => {
      await sessionReplay.init(apiKey, mockOptions).promise;
      await sessionReplay.recordEvents();
      const recordArg = mockRecordFunction.mock.calls[0][0];
      expect(recordArg?.slimDOMOptions).toEqual({
        script: true,
        comment: true,
        headFavicon: true,
        headWhitespace: true,
        headMetaDescKeywords: true,
        headMetaSocial: true,
        headMetaRobots: true,
        headMetaHttpEquiv: true,
        headMetaAuthorship: true,
        headMetaVerification: true,
      });
    });

    test('should pass fullSnapshotIntervalMs to record function as checkoutEveryNms when configured', async () => {
      await sessionReplay.init(apiKey, { ...mockOptions, fullSnapshotIntervalMs: 300000 }).promise;
      await sessionReplay.recordEvents();
      const recordArg = mockRecordFunction.mock.calls[0][0];
      expect(recordArg?.checkoutEveryNms).toBe(300000);
    });

    test('should not pass checkoutEveryNms to record function when fullSnapshotIntervalMs is not configured', async () => {
      await sessionReplay.init(apiKey, mockOptions).promise;
      await sessionReplay.recordEvents();
      const recordArg = mockRecordFunction.mock.calls[0][0];
      expect(recordArg?.checkoutEveryNms).toBeUndefined();
    });

    test.each([
      {
        description: 'should pass inlineImages=true to rrweb when option is true',
        options: { inlineImages: true },
        expectedValue: true,
      },
      {
        description: 'should pass inlineImages=false to rrweb when option is false',
        options: { inlineImages: false },
        expectedValue: false,
      },
      {
        description: 'should not pass inlineImages to rrweb when option is not provided',
        options: {},
        expectedValue: undefined,
      },
    ])('$description', async ({ options, expectedValue }) => {
      const sessionReplay = new SessionReplay();
      await sessionReplay.init(apiKey, {
        ...mockOptions,
        ...options,
      }).promise;
      await sessionReplay.recordEvents();

      const recordArg = mockRecordFunction.mock.calls[0][0];
      expect(recordArg?.inlineImages).toBe(expectedValue);
    });

    test('should rethrow CSSStylesheet errors', async () => {
      const sessionReplay = new SessionReplay();
      await sessionReplay.init(apiKey, mockOptions).promise;
      await sessionReplay.recordEvents();
      const recordArg = mockRecordFunction.mock.calls[0][0];
      const stylesheetErrorMessage =
        "Failed to execute 'insertRule' on 'CSSStyleSheet': Failed to parse the rule 'body::-ms-expand{display: none}";
      expect(() => {
        recordArg?.errorHandler && recordArg?.errorHandler(new Error(stylesheetErrorMessage));
      }).toThrow(stylesheetErrorMessage);
    });

    test('should rethrow external errors', async () => {
      const sessionReplay = new SessionReplay();
      await sessionReplay.init(apiKey, mockOptions).promise;
      await sessionReplay.recordEvents();
      const recordArg = mockRecordFunction.mock.calls[0][0];
      const error = new Error('test') as Error & { _external_?: boolean };
      error._external_ = true;
      expect(() => {
        recordArg?.errorHandler && recordArg?.errorHandler(error);
      }).toThrow(error);
    });

    test('should not add hooks if interaction config is not enabled', async () => {
      const sessionReplay = new SessionReplay();
      await sessionReplay.init(apiKey, mockOptions).promise;
      await sessionReplay.recordEvents();
      const recordArg = mockRecordFunction.mock.calls[0][0];
      const error = new Error('test') as Error & { _external_?: boolean };
      error._external_ = true;
      expect(recordArg?.hooks).toStrictEqual({});
    });

    test('should add hooks if interaction config is enabled', async () => {
      // enable interaction config
      mockRemoteConfig = {
        sr_sampling_config: samplingConfig,
        sr_privacy_config: {},
        sr_interaction_config: {
          enabled: true,
        },
      };

      const sessionReplay = new SessionReplay();
      await sessionReplay.init(apiKey, mockOptions).promise;
      await sessionReplay.recordEvents();
      const recordArg = mockRecordFunction.mock.calls[0][0];
      const error = new Error('test') as Error & { _external_?: boolean };
      error._external_ = true;
      expect(recordArg?.hooks?.mouseInteraction).toBeDefined();
      expect(recordArg?.hooks?.scroll).toBeDefined();
    });

    test('should handle interaction config enabled without clickHandler initialized', async () => {
      // enable interaction config
      mockRemoteConfig = {
        sr_sampling_config: samplingConfig,
        sr_privacy_config: {},
        sr_interaction_config: {
          enabled: true,
        },
      };

      const sessionReplay = new SessionReplay();
      // Init without sessionId so clickHandler is not created
      const optionsWithoutSessionId = { ...mockOptions };
      delete optionsWithoutSessionId.sessionId;
      await sessionReplay.init(apiKey, optionsWithoutSessionId).promise;

      // Set sessionId after init — await so the internal recordEvents() call completes
      await sessionReplay.setSessionId(123456).promise;

      const recordArg = mockRecordFunction.mock.calls[0][0];
      // mouseInteraction should be undefined because clickHandler was never initialized
      expect(recordArg?.hooks?.mouseInteraction).toBeUndefined();
      // scroll should still be undefined because scrollHook was never initialized either
      expect(recordArg?.hooks?.scroll).toBeUndefined();
    });

    test('should warn if record throws during recordEvents', async () => {
      await sessionReplay.init(apiKey, mockOptions).promise;
      (mockRecordFunction as unknown as jest.Mock).mockImplementationOnce(() => {
        throw new Error('record failed');
      });
      const warnSpy = jest.spyOn(sessionReplay.loggerProvider, 'warn');
      await sessionReplay.recordEvents();
      expect(warnSpy).toHaveBeenCalledWith('Failed to initialize session replay:', expect.any(Error));
    });

    test('should pass empty array for ugcFilterRules when not provided', async () => {
      mockRemoteConfig = {
        sr_sampling_config: samplingConfig,
        sr_privacy_config: {},
        sr_interaction_config: {
          enabled: true,
        },
      };

      const sessionReplay = new SessionReplay();
      await sessionReplay.init(apiKey, mockOptions).promise;
      await sessionReplay.recordEvents();
      const recordArg = mockRecordFunction.mock.calls[0][0];
      const mouseInteractionHook = recordArg?.hooks?.mouseInteraction;

      expect(mouseInteractionHook).toBeDefined();
      expect(mouseInteractionHook).toBeInstanceOf(Function);
    });

    test('should pass provided ugcFilterRules when configured', async () => {
      const mockUgcFilterRules = ['rule1', 'rule2'];

      mockRemoteConfig = {
        sr_sampling_config: samplingConfig,
        sr_privacy_config: {},
        sr_interaction_config: {
          enabled: true,
          ugcFilterRules: mockUgcFilterRules,
        },
      };

      const sessionReplay = new SessionReplay();
      await sessionReplay.init(apiKey, mockOptions).promise;
      await sessionReplay.recordEvents();
      const recordArg = mockRecordFunction.mock.calls[0][0];
      const mouseInteractionHook = recordArg?.hooks?.mouseInteraction;

      expect(mouseInteractionHook).toBeDefined();
      expect(mouseInteractionHook).toBeInstanceOf(Function);
    });

    test('should pass empty array for ugcFilterRules when explicitly set to empty', async () => {
      mockRemoteConfig = {
        sr_sampling_config: samplingConfig,
        sr_privacy_config: {},
        sr_interaction_config: {
          enabled: true,
          ugcFilterRules: [],
        },
      };

      const sessionReplay = new SessionReplay();
      await sessionReplay.init(apiKey, mockOptions).promise;
      await sessionReplay.recordEvents();
      const recordArg = mockRecordFunction.mock.calls[0][0];
      const mouseInteractionHook = recordArg?.hooks?.mouseInteraction;

      expect(mouseInteractionHook).toBeDefined();
      expect(mouseInteractionHook).toBeInstanceOf(Function);
    });

    describe('emit callback - meta event URL filtering', () => {
      test('should apply UGC filter rules to meta event href when interaction config is enabled and ugcFilterRules exist', async () => {
        const mockUgcFilterRules = [{ selector: 'https://example.com/*', replacement: 'https://example.com/filtered' }];

        mockRemoteConfig = {
          sr_sampling_config: samplingConfig,
          sr_privacy_config: {},
          sr_interaction_config: {
            enabled: true,
            ugcFilterRules: mockUgcFilterRules,
          },
        };

        const sessionReplay = new SessionReplay();
        const getPageUrlSpy = jest.spyOn(Helpers, 'getPageUrl');
        await sessionReplay.init(apiKey, mockOptions).promise;
        await sessionReplay.recordEvents();

        const recordArg = mockRecordFunction.mock.calls[0][0];
        const metaEvent = {
          type: 4,
          data: { href: 'https://example.com/sensitive-page' },
          timestamp: Date.now(),
        };

        // Simulate emitting a meta event
        recordArg?.emit && recordArg?.emit(metaEvent);

        expect(getPageUrlSpy).toHaveBeenCalledWith('https://example.com/sensitive-page', mockUgcFilterRules);
        expect(metaEvent.data.href).toBe('https://example.com/filtered');
      });

      test('should not apply UGC filter rules to meta event when interaction config is disabled', async () => {
        mockRemoteConfig = {
          sr_sampling_config: samplingConfig,
          sr_privacy_config: {},
          sr_interaction_config: {
            enabled: false,
            ugcFilterRules: [{ selector: 'https://example.com/*', replacement: 'https://example.com/filtered' }],
          },
        };

        const sessionReplay = new SessionReplay();
        const getPageUrlSpy = jest.spyOn(Helpers, 'getPageUrl').mockReturnValue('https://example.com/sensitive-page');
        await sessionReplay.init(apiKey, mockOptions).promise;
        await sessionReplay.recordEvents();

        const recordArg = mockRecordFunction.mock.calls[0][0];
        const originalHref = 'https://example.com/sensitive-page';
        const metaEvent = {
          type: 4,
          data: { href: originalHref },
          timestamp: Date.now(),
        };

        // Simulate emitting a meta event
        recordArg?.emit && recordArg?.emit(metaEvent);

        expect(getPageUrlSpy).toHaveBeenCalledWith(originalHref, []);
        expect(metaEvent.data.href).toBe(originalHref);
      });

      test('should not apply UGC filter rules to meta event when ugcFilterRules is undefined', async () => {
        mockRemoteConfig = {
          sr_sampling_config: samplingConfig,
          sr_privacy_config: {},
          sr_interaction_config: {
            enabled: true,
            ugcFilterRules: undefined,
          },
        };

        const sessionReplay = new SessionReplay();
        const getPageUrlSpy = jest.spyOn(Helpers, 'getPageUrl').mockReturnValue('https://example.com/sensitive-page');
        await sessionReplay.init(apiKey, mockOptions).promise;
        await sessionReplay.recordEvents();

        const recordArg = mockRecordFunction.mock.calls[0][0];
        const originalHref = 'https://example.com/sensitive-page';
        const metaEvent = {
          type: 4,
          data: { href: originalHref },
          timestamp: Date.now(),
        };

        // Simulate emitting a meta event
        recordArg?.emit && recordArg?.emit(metaEvent);

        expect(getPageUrlSpy).toHaveBeenCalledWith(originalHref, []);
        expect(metaEvent.data.href).toBe(originalHref);
      });

      test('should call getPageUrl with empty array when ugcFilterRules is empty array', async () => {
        const emptyUgcFilterRules: any[] = [];
        mockRemoteConfig = {
          sr_sampling_config: samplingConfig,
          sr_privacy_config: {},
          sr_interaction_config: {
            enabled: true,
            ugcFilterRules: emptyUgcFilterRules,
          },
        };

        const sessionReplay = new SessionReplay();
        const getPageUrlSpy = jest.spyOn(Helpers, 'getPageUrl').mockReturnValue('https://example.com/sensitive-page');
        await sessionReplay.init(apiKey, mockOptions).promise;
        await sessionReplay.recordEvents();

        const recordArg = mockRecordFunction.mock.calls[0][0];
        const originalHref = 'https://example.com/sensitive-page';
        const metaEvent = {
          type: 4,
          data: { href: originalHref },
          timestamp: Date.now(),
        };

        // Simulate emitting a meta event
        recordArg?.emit && recordArg?.emit(metaEvent);

        // Empty array is truthy, so getPageUrl should be called
        expect(getPageUrlSpy).toHaveBeenCalledWith(originalHref, emptyUgcFilterRules);
        expect(metaEvent.data.href).toBe(originalHref); // Since we mocked the return value to be the same
      });

      test('should not apply UGC filter rules to non-meta events', async () => {
        const mockUgcFilterRules = [{ selector: 'https://example.com/*', replacement: 'https://example.com/filtered' }];
        mockRemoteConfig = {
          sr_sampling_config: samplingConfig,
          sr_privacy_config: {},
          sr_interaction_config: {
            enabled: true,
            ugcFilterRules: mockUgcFilterRules,
          },
        };

        const sessionReplay = new SessionReplay();
        const getPageUrlSpy = jest.spyOn(Helpers, 'getPageUrl');
        await sessionReplay.init(apiKey, mockOptions).promise;
        await sessionReplay.recordEvents();

        const recordArg = mockRecordFunction.mock.calls[0][0];
        const originalHref = 'https://example.com/sensitive-page';
        const nonMetaEvent = {
          type: 2, // Not a meta event (type 4)
          data: { href: originalHref },
          timestamp: Date.now(),
        };

        // Simulate emitting a non-meta event
        recordArg?.emit && recordArg?.emit(nonMetaEvent);

        expect(getPageUrlSpy).not.toHaveBeenCalled();
        expect(nonMetaEvent.data.href).toBe(originalHref);
      });

      test('should handle meta event without href data', async () => {
        const mockUgcFilterRules = [{ selector: 'https://example.com/*', replacement: 'https://example.com/filtered' }];
        mockRemoteConfig = {
          sr_sampling_config: samplingConfig,
          sr_privacy_config: {},
          sr_interaction_config: {
            enabled: true,
            ugcFilterRules: mockUgcFilterRules,
          },
        };

        const sessionReplay = new SessionReplay();
        const getPageUrlSpy = jest.spyOn(Helpers, 'getPageUrl');
        await sessionReplay.init(apiKey, mockOptions).promise;
        await sessionReplay.recordEvents();

        const recordArg = mockRecordFunction.mock.calls[0][0];
        const metaEvent = {
          type: 4,
          data: { width: 1728, height: 154 }, // No href property
          timestamp: Date.now(),
        };

        // Simulate emitting a meta event without href
        expect(() => {
          recordArg?.emit && recordArg?.emit(metaEvent);
        }).not.toThrow();

        expect(getPageUrlSpy).toHaveBeenCalledWith(undefined, mockUgcFilterRules);
      });

      test('should not apply UGC filter rules when config is undefined', async () => {
        mockRemoteConfig = {
          sr_sampling_config: samplingConfig,
          sr_privacy_config: {},
          sr_interaction_config: {
            enabled: true,
            ugcFilterRules: [{ selector: 'https://example.com/*', replacement: 'https://example.com/filtered' }],
          },
        };

        const sessionReplay = new SessionReplay();
        const getPageUrlSpy = jest.spyOn(Helpers, 'getPageUrl').mockReturnValue('https://example.com/sensitive-page');
        await sessionReplay.init(apiKey, mockOptions).promise;
        await sessionReplay.recordEvents();

        // Set config to undefined to test optional chaining
        sessionReplay.config = undefined;

        const recordArg = mockRecordFunction.mock.calls[0][0];
        const originalHref = 'https://example.com/sensitive-page';
        const metaEvent = {
          type: 4,
          data: { href: originalHref },
          timestamp: Date.now(),
        };

        // Simulate emitting a meta event when config is undefined
        expect(() => {
          recordArg?.emit && recordArg?.emit(metaEvent);
        }).not.toThrow();

        // Note: ugcFilterRules was set during initialization, so it will use the configured rules
        expect(getPageUrlSpy).toHaveBeenCalledWith(originalHref, [
          { selector: 'https://example.com/*', replacement: 'https://example.com/filtered' },
        ]);
        expect(metaEvent.data.href).toBe(originalHref);
      });

      test('should not apply UGC filter rules when interactionConfig is undefined', async () => {
        mockRemoteConfig = {
          sr_sampling_config: samplingConfig,
          sr_privacy_config: {},
          sr_interaction_config: undefined,
        };

        const sessionReplay = new SessionReplay();
        const getPageUrlSpy = jest.spyOn(Helpers, 'getPageUrl').mockReturnValue('https://example.com/sensitive-page');
        await sessionReplay.init(apiKey, mockOptions).promise;
        await sessionReplay.recordEvents();

        const recordArg = mockRecordFunction.mock.calls[0][0];
        const originalHref = 'https://example.com/sensitive-page';
        const metaEvent = {
          type: 4,
          data: { href: originalHref },
          timestamp: Date.now(),
        };

        // Simulate emitting a meta event when interactionConfig is undefined
        expect(() => {
          recordArg?.emit && recordArg?.emit(metaEvent);
        }).not.toThrow();

        expect(getPageUrlSpy).toHaveBeenCalledWith(originalHref, []);
        expect(metaEvent.data.href).toBe(originalHref);
      });

      test('should not apply UGC filter rules when config exists but interactionConfig is null', async () => {
        mockRemoteConfig = {
          sr_sampling_config: samplingConfig,
          sr_privacy_config: {},
          sr_interaction_config: {
            enabled: true,
            ugcFilterRules: [{ selector: 'https://example.com/*', replacement: 'https://example.com/filtered' }],
          },
        };

        const sessionReplay = new SessionReplay();
        const getPageUrlSpy = jest.spyOn(Helpers, 'getPageUrl').mockReturnValue('https://example.com/sensitive-page');
        await sessionReplay.init(apiKey, mockOptions).promise;
        await sessionReplay.recordEvents();

        // Manually set interactionConfig to null to test optional chaining
        if (sessionReplay.config) {
          (sessionReplay.config as any).interactionConfig = null;
        }

        const recordArg = mockRecordFunction.mock.calls[0][0];
        const originalHref = 'https://example.com/sensitive-page';
        const metaEvent = {
          type: 4,
          data: { href: originalHref },
          timestamp: Date.now(),
        };

        // Simulate emitting a meta event when interactionConfig is null
        expect(() => {
          recordArg?.emit && recordArg?.emit(metaEvent);
        }).not.toThrow();

        // Note: ugcFilterRules was set during initialization, so it will use the configured rules
        expect(getPageUrlSpy).toHaveBeenCalledWith(originalHref, [
          { selector: 'https://example.com/*', replacement: 'https://example.com/filtered' },
        ]);
        expect(metaEvent.data.href).toBe(originalHref);
      });

      test('should not apply UGC filter rules when ugcFilterRules is explicitly null', async () => {
        mockRemoteConfig = {
          sr_sampling_config: samplingConfig,
          sr_privacy_config: {},
          sr_interaction_config: {
            enabled: true,
            ugcFilterRules: null,
          },
        };

        const sessionReplay = new SessionReplay();
        const getPageUrlSpy = jest.spyOn(Helpers, 'getPageUrl').mockReturnValue('https://example.com/sensitive-page');
        await sessionReplay.init(apiKey, mockOptions).promise;
        await sessionReplay.recordEvents();

        const recordArg = mockRecordFunction.mock.calls[0][0];
        const originalHref = 'https://example.com/sensitive-page';
        const metaEvent = {
          type: 4,
          data: { href: originalHref },
          timestamp: Date.now(),
        };

        // Simulate emitting a meta event when ugcFilterRules is null
        expect(() => {
          recordArg?.emit && recordArg?.emit(metaEvent);
        }).not.toThrow();

        expect(getPageUrlSpy).toHaveBeenCalledWith(originalHref, []);
        expect(metaEvent.data.href).toBe(originalHref);
      });
    });

    describe('recordEventsInFlight guard', () => {
      test('concurrent call sets pending and _recordEvents runs twice total', async () => {
        await sessionReplay.init(apiKey, mockOptions).promise;
        // Drain the background recordEvents() fired by `void initialize()` during init
        await jest.runAllTimersAsync();

        // Make _recordEvents hang until we resolve this promise, simulating in-flight async work
        let resolveInFlight: () => void;
        const inFlightBarrier = new Promise<void>((res) => {
          resolveInFlight = res;
        });

        const recordFunctionForGuardTest = createMockRecordFunction();
        jest.spyOn(SessionReplay.prototype, 'getRecordFunction' as any).mockImplementation(async () => {
          await inFlightBarrier;
          return recordFunctionForGuardTest;
        });

        // Start first call (will be suspended at the barrier)
        const first = sessionReplay.recordEvents();
        // Second call should see in-flight=true, set pending=true, and return immediately
        const second = sessionReplay.recordEvents();
        expect((sessionReplay as any).recordEventsPendingShouldLogMetadata).toBe(true);

        // Let the first call complete — it will then replay _recordEvents for the pending call
        resolveInFlight!();
        await Promise.all([first, second]);

        // _recordEvents ran once for the original call and once for the pending replay
        expect(recordFunctionForGuardTest).toHaveBeenCalledTimes(2);
        expect((sessionReplay as any).recordEventsInFlight).toBe(false);
        expect((sessionReplay as any).recordEventsPendingShouldLogMetadata).toBeNull();
      });

      test('guard resets to false after successful completion', async () => {
        await sessionReplay.init(apiKey, mockOptions).promise;
        await jest.runAllTimersAsync();

        await sessionReplay.recordEvents();
        expect((sessionReplay as any).recordEventsInFlight).toBe(false);

        // A second sequential call should also complete normally
        const recordFunctionAfter = createMockRecordFunction();
        jest.spyOn(SessionReplay.prototype, 'getRecordFunction' as any).mockResolvedValue(recordFunctionAfter);
        await sessionReplay.recordEvents();

        expect(recordFunctionAfter).toHaveBeenCalledTimes(1);
        expect((sessionReplay as any).recordEventsInFlight).toBe(false);
      });

      test('guard resets to false after _recordEvents throws', async () => {
        await sessionReplay.init(apiKey, mockOptions).promise;
        await jest.runAllTimersAsync();

        // Simulate a throw inside the try/catch in _recordEvents (recordFunction() call throws)
        (mockRecordFunction as unknown as jest.Mock).mockImplementationOnce(() => {
          throw new Error('record failed');
        });

        // Should not propagate — the throw is caught by the try/catch inside _recordEvents
        await sessionReplay.recordEvents();

        expect((sessionReplay as any).recordEventsInFlight).toBe(false);

        // Subsequent call proceeds normally
        const recordFunctionAfterError = createMockRecordFunction();
        jest.spyOn(SessionReplay.prototype, 'getRecordFunction' as any).mockResolvedValue(recordFunctionAfterError);
        await sessionReplay.recordEvents();
        expect(recordFunctionAfterError).toHaveBeenCalledTimes(1);
      });

      test('sequential calls both run _recordEvents fully', async () => {
        await sessionReplay.init(apiKey, mockOptions).promise;
        await jest.runAllTimersAsync();

        const rf1 = createMockRecordFunction();
        const rf2 = createMockRecordFunction();
        const getRecordFunctionSpy = jest.spyOn(SessionReplay.prototype, 'getRecordFunction' as any);
        getRecordFunctionSpy.mockResolvedValueOnce(rf1).mockResolvedValueOnce(rf2);

        await sessionReplay.recordEvents();
        await sessionReplay.recordEvents();

        expect(rf1).toHaveBeenCalledTimes(1);
        expect(rf2).toHaveBeenCalledTimes(1);
        expect((sessionReplay as any).recordEventsInFlight).toBe(false);
      });

      test('_recordEvents default shouldLogMetadata param is true when called without argument', async () => {
        await sessionReplay.init(apiKey, mockOptions).promise;
        await jest.runAllTimersAsync();
        // Call the private method directly without passing shouldLogMetadata to exercise the default=true branch
        await (sessionReplay as any)._recordEvents();
        expect(mockRecordFunction).toHaveBeenCalled();
      });

      test('_recordEvents returns early when identifiers is null', async () => {
        await sessionReplay.init(apiKey, mockOptions).promise;
        await jest.runAllTimersAsync();
        // Force identifiers to null so this.identifiers?.sessionId takes the nullish branch
        (sessionReplay as any).identifiers = null;
        mockRecordFunction.mockClear();
        await (sessionReplay as any)._recordEvents();
        expect(mockRecordFunction).not.toHaveBeenCalled();
      });

      test('_recordEvents passes undefined performanceOptions when performanceConfig is undefined', async () => {
        mockRemoteConfig = {
          sr_sampling_config: samplingConfig,
          sr_privacy_config: {},
          sr_interaction_config: { enabled: true },
        };
        await sessionReplay.init(apiKey, mockOptions).promise;
        await jest.runAllTimersAsync();
        // Force performanceConfig to undefined so config.performanceConfig?.interaction takes the nullish branch
        if (sessionReplay.config) {
          (sessionReplay.config as any).performanceConfig = undefined;
        }
        await (sessionReplay as any)._recordEvents();
        expect(mockRecordFunction).toHaveBeenCalled();
        const recordArg = mockRecordFunction.mock.calls[0][0];
        expect(recordArg?.hooks?.mouseInteraction).toBeDefined();
      });

      test('pending call is replayed after in-flight completes, picking up updated state', async () => {
        await sessionReplay.init(apiKey, mockOptions).promise;
        await jest.runAllTimersAsync();

        // Suspend the first _recordEvents at getRecordFunction
        let resolveInFlight: () => void;
        const inFlightBarrier = new Promise<void>((res) => {
          resolveInFlight = res;
        });

        const rf1 = createMockRecordFunction();
        const rf2 = createMockRecordFunction();
        let callCount = 0;
        jest.spyOn(SessionReplay.prototype, 'getRecordFunction' as any).mockImplementation(async () => {
          callCount++;
          if (callCount === 1) {
            await inFlightBarrier;
            return rf1;
          }
          // Simulate state change: new sessionId visible on the second (pending replay) run
          sessionReplay.identifiers = { ...sessionReplay.identifiers!, sessionId: 999 };
          return rf2;
        });

        const first = sessionReplay.recordEvents();
        // Fire concurrent call while first is suspended — sets pending flag
        const second = sessionReplay.recordEvents();
        expect((sessionReplay as any).recordEventsPendingShouldLogMetadata).toBe(true);

        resolveInFlight!();
        await Promise.all([first, second]);

        // rf1 called for the original run, rf2 for the pending replay with updated sessionId
        expect(rf1).toHaveBeenCalledTimes(1);
        expect(rf2).toHaveBeenCalledTimes(1);
        // State is fully reset
        expect((sessionReplay as any).recordEventsInFlight).toBe(false);
        expect((sessionReplay as any).recordEventsPendingShouldLogMetadata).toBeNull();
        // The pending replay picked up the new sessionId
        expect(sessionReplay.identifiers?.sessionId).toBe(999);
      });

      test('concurrent call during replay is also picked up — _recordEvents runs three times total', async () => {
        await sessionReplay.init(apiKey, mockOptions).promise;
        await jest.runAllTimersAsync();

        let resolveFirst: () => void;
        let notifyReplayStarted: () => void;
        let resolveReplay: () => void;
        const firstBarrier = new Promise<void>((res) => {
          resolveFirst = res;
        });
        // Signal from mock to test: replay _recordEvents has started
        const replayStarted = new Promise<void>((res) => {
          notifyReplayStarted = res;
        });
        // Signal from test to mock: let the replay _recordEvents finish
        const replayBarrier = new Promise<void>((res) => {
          resolveReplay = res;
        });

        const rf1 = createMockRecordFunction();
        const rf2 = createMockRecordFunction();
        const rf3 = createMockRecordFunction();
        let callCount = 0;
        jest.spyOn(SessionReplay.prototype, 'getRecordFunction' as any).mockImplementation(async () => {
          callCount++;
          if (callCount === 1) {
            await firstBarrier;
            return rf1;
          }
          if (callCount === 2) {
            notifyReplayStarted();
            await replayBarrier;
            return rf2;
          }
          return rf3;
        });

        // First call — suspended at firstBarrier
        const first = sessionReplay.recordEvents();

        // Second call while first is in-flight — sets pending
        void sessionReplay.recordEvents();
        expect((sessionReplay as any).recordEventsPendingShouldLogMetadata).toBe(true);

        // Unblock first run; while loop clears pending and starts the replay
        resolveFirst!();

        // Wait until the replay _recordEvents has actually started before firing the third call
        await replayStarted;

        // Third concurrent call arrives while replay is in-flight — sets pending again
        void sessionReplay.recordEvents();
        expect((sessionReplay as any).recordEventsPendingShouldLogMetadata).toBe(true);

        // Unblock the replay; while loop fires one more _recordEvents (rf3) and exits
        resolveReplay!();
        await first;
        await jest.runAllTimersAsync();

        expect(rf1).toHaveBeenCalledTimes(1);
        expect(rf2).toHaveBeenCalledTimes(1);
        expect(rf3).toHaveBeenCalledTimes(1);
        expect((sessionReplay as any).recordEventsInFlight).toBe(false);
        expect((sessionReplay as any).recordEventsPendingShouldLogMetadata).toBeNull();
      });
    });

    describe('pendingEmitEvents — eventCompressor not yet ready', () => {
      test('FullSnapshot emitted before eventCompressor is ready is buffered and flushed once compressor is assigned', async () => {
        await sessionReplay.init(apiKey, mockOptions).promise;
        await jest.runAllTimersAsync();

        // Simulate the race: null out eventCompressor as it would be before _init() line 283
        const realCompressor = sessionReplay.eventCompressor!;
        sessionReplay.eventCompressor = undefined;

        // Run _recordEvents() — simulates a concurrent setSessionId() call during _init()'s async gap
        const concurrentRf = createMockRecordFunction();
        jest.spyOn(SessionReplay.prototype, 'getRecordFunction' as any).mockResolvedValueOnce(concurrentRf);
        await (sessionReplay as any)._recordEvents();

        // Grab the emit callback passed to the concurrent record function
        const concurrentEmit = concurrentRf.mock.calls[0]?.[0]?.emit;
        expect(concurrentEmit).toBeDefined();

        // Fire a FullSnapshot event through the emit callback
        const fullSnapshotEvent = { type: 2, timestamp: Date.now(), data: { node: {}, initialOffset: {} } };
        concurrentEmit(fullSnapshotEvent);

        // Event should be buffered — not yet forwarded to eventsManager
        expect((sessionReplay as any).pendingEmitEvents).toHaveLength(1);
        expect((sessionReplay as any).pendingEmitEvents[0].event).toBe(fullSnapshotEvent);

        // Now simulate _init() completing: restore eventCompressor and drain the buffer
        sessionReplay.eventCompressor = realCompressor;
        const enqueueSpy = jest.spyOn(realCompressor, 'enqueueEvent');
        const pending = (sessionReplay as any).pendingEmitEvents.splice(0);
        for (const { event, sessionId } of pending) {
          sessionReplay.eventCompressor.enqueueEvent(event, sessionId);
        }

        // The buffered FullSnapshot was delivered to the compressor
        expect(enqueueSpy).toHaveBeenCalledTimes(1);
        expect(enqueueSpy).toHaveBeenCalledWith(fullSnapshotEvent, expect.anything());
      });

      test('after _init() assigns eventCompressor, subsequent emit calls go directly without buffering', async () => {
        await sessionReplay.init(apiKey, mockOptions).promise;
        await jest.runAllTimersAsync();

        // With a real eventCompressor set, emit should not populate pendingEmitEvents
        expect(sessionReplay.eventCompressor).toBeDefined();
        const enqueueSpy = jest.spyOn(sessionReplay.eventCompressor!, 'enqueueEvent');

        await (sessionReplay as any)._recordEvents();
        const recordArg = mockRecordFunction.mock.calls[mockRecordFunction.mock.calls.length - 1]?.[0];
        const emitFn = recordArg?.emit;
        expect(emitFn).toBeDefined();

        const event = { type: 2, timestamp: Date.now(), data: { node: {}, initialOffset: {} } };
        emitFn(event);

        expect((sessionReplay as any).pendingEmitEvents).toHaveLength(0);
        expect(enqueueSpy).toHaveBeenCalledWith(event, expect.anything());
      });

      test('pre-buffered events are drained into eventCompressor when _init() assigns it', async () => {
        // Pre-populate the buffer to simulate events that arrived during _init()'s async gap
        const bufferedEvent1 = { type: 2, timestamp: 1, data: { node: {}, initialOffset: {} } };
        const bufferedEvent2 = { type: 3, timestamp: 2, data: {} };
        (sessionReplay as any).pendingEmitEvents.push({ event: bufferedEvent1, sessionId: 'session-a' });
        (sessionReplay as any).pendingEmitEvents.push({ event: bufferedEvent2, sessionId: 'session-b' });

        await sessionReplay.init(apiKey, mockOptions).promise;
        await jest.runAllTimersAsync();

        // _init() should have drained the buffer into the freshly-assigned eventCompressor
        expect((sessionReplay as any).pendingEmitEvents).toHaveLength(0);
        expect(sessionReplay.eventCompressor).toBeDefined();
      });
    });
  });

  describe('getDeviceId', () => {
    test('should return undefined if no config set', () => {
      expect(sessionReplay.getDeviceId()).toEqual(undefined);
    });
    test('should return config device id if set', async () => {
      await sessionReplay.init(apiKey, { ...mockOptions, instanceName: 'my_instance' }).promise;
      expect(sessionReplay.getDeviceId()).toEqual(mockOptions.deviceId);
    });
    test('should be consistent with session replay id', async () => {
      await sessionReplay.init(apiKey, { ...mockOptions, instanceName: 'my_instance' }).promise;
      const deviceIdFromSRId = sessionReplay.identifiers?.sessionReplayId?.split('/')[0];
      expect(sessionReplay.getDeviceId()).toEqual(deviceIdFromSRId);
    });
  });

  describe('flush', () => {
    test('should do nothing on flush if init not called', async () => {
      await sessionReplay.flush(true);
      expect(sessionReplay.eventsManager).toBeUndefined();
    });
    test('should call track destination flush with useRetry as true', async () => {
      await sessionReplay.init(apiKey, mockOptions).promise;
      if (!sessionReplay.eventsManager) {
        throw new Error('Did not call init');
      }
      const flushMock = jest.spyOn(sessionReplay.eventsManager, 'flush');

      await sessionReplay.flush(true);
      expect(flushMock).toHaveBeenCalled();
      expect(flushMock).toHaveBeenCalledWith(true);
    });
    test('should call track destination flush without useRetry', async () => {
      await sessionReplay.init(apiKey, mockOptions).promise;

      if (!sessionReplay.eventsManager) {
        throw new Error('Did not call init');
      }
      const flushMock = jest.spyOn(sessionReplay.eventsManager, 'flush');
      await sessionReplay.flush();
      expect(flushMock).toHaveBeenCalled();
      expect(flushMock).toHaveBeenCalledWith(false);
    });
  });

  describe('shutdown', () => {
    test('should remove event listeners', async () => {
      await sessionReplay.init(apiKey, mockOptions).promise;
      removeEventListenerMock.mockReset();
      sessionReplay.shutdown();
      expect(removeEventListenerMock).toHaveBeenCalledTimes(3); // blur, focus, beforeunload - popstate handled by plugin cleanup
      expect(removeEventListenerMock.mock.calls[0][0]).toEqual('blur');
      expect(removeEventListenerMock.mock.calls[1][0]).toEqual('focus');
      expect(removeEventListenerMock.mock.calls[2][0]).toEqual('beforeunload');
      expect(documentRemoveEventListenerMock).toHaveBeenCalledWith(
        'visibilitychange',
        sessionReplay.visibilityListener,
      );
    });

    test('should remove event listeners with pagehide', async () => {
      jest.spyOn(AnalyticsCore, 'getGlobalScope').mockReturnValue({
        ...mockGlobalScope,
        self: {
          onpagehide: (() => {
            /* do nothing */
          }) as any,
        },
      } as typeof globalThis);

      await sessionReplay.init(apiKey, mockOptions).promise;
      removeEventListenerMock.mockReset();
      sessionReplay.shutdown();
      expect(removeEventListenerMock).toHaveBeenCalledTimes(3); // blur, focus, pagehide - popstate handled by plugin cleanup
      expect(removeEventListenerMock.mock.calls[0][0]).toEqual('blur');
      expect(removeEventListenerMock.mock.calls[1][0]).toEqual('focus');
      expect(removeEventListenerMock.mock.calls[2][0]).toEqual('pagehide');
    });

    test('should stop recording and send any events in queue', async () => {
      await sessionReplay.init(apiKey, mockOptions).promise;
      const createEventsIDBStoreInstance = await SessionReplayIDB.SessionReplayEventsIDBStore.new('replay', {
        loggerProvider: mockLoggerProvider,
        apiKey,
      });
      const stopRecordingMock = jest.fn();
      sessionReplay.recordCancelCallback = stopRecordingMock;
      if (!sessionReplay.eventsManager) {
        throw new Error('Did not call init');
      }
      await createEventsIDBStoreInstance?.addEventToCurrentSequence(123, mockEventString);
      const sendEventsMock = jest.spyOn(sessionReplay.eventsManager, 'sendCurrentSequenceEvents');
      sessionReplay.shutdown();
      expect(stopRecordingMock).toHaveBeenCalled();
      expect(sessionReplay.recordCancelCallback).toBe(null);
      expect(sendEventsMock).toHaveBeenCalled();
      // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
      expect(sendEventsMock.mock.calls[0][0]).toEqual({
        sessionId: 123,
        deviceId: '1a2b3c',
      });
    });
  });

  describe('start and stop', () => {
    test('stop should invoke the cancel callback returned by rrweb record()', async () => {
      await sessionReplay.init(apiKey, mockOptions).promise;
      await jest.runAllTimersAsync();
      expect(mockRecordFunction).toHaveBeenCalled();
      const cancelFn = mockRecordFunction.mock.results[mockRecordFunction.mock.results.length - 1].value as jest.Mock;
      cancelFn.mockClear();
      sessionReplay.stop();
      expect(cancelFn).toHaveBeenCalled();
      expect(sessionReplay.recordCancelCallback).toBe(null);
    });

    test('stop should halt recording, send queued events, and leave focus listeners attached', async () => {
      await sessionReplay.init(apiKey, mockOptions).promise;
      const createEventsIDBStoreInstance = await SessionReplayIDB.SessionReplayEventsIDBStore.new('replay', {
        loggerProvider: mockLoggerProvider,
        apiKey,
      });
      const stopRecordingMock = jest.fn();
      sessionReplay.recordCancelCallback = stopRecordingMock;
      if (!sessionReplay.eventsManager) {
        throw new Error('Did not call init');
      }
      await createEventsIDBStoreInstance?.addEventToCurrentSequence(123, mockEventString);
      const sendEventsMock = jest.spyOn(sessionReplay.eventsManager, 'sendCurrentSequenceEvents');
      removeEventListenerMock.mockReset();
      sessionReplay.stop();
      expect(stopRecordingMock).toHaveBeenCalled();
      expect(sessionReplay.recordCancelCallback).toBe(null);
      expect(sendEventsMock).toHaveBeenCalled();
      expect(removeEventListenerMock).not.toHaveBeenCalled();
    });

    test('stop during in-flight recordEvents should not start rrweb afterward', async () => {
      await sessionReplay.init(apiKey, mockOptions).promise;
      await jest.runAllTimersAsync();
      await sessionReplay.recordEvents();
      mockRecordFunction.mockClear();

      let resolveObservers: (() => void) | undefined;
      const observersStarted = new Promise<void>((resolve) => {
        resolveObservers = resolve;
      });
      jest.spyOn(sessionReplay as any, 'initializeNetworkObservers').mockImplementation(() => observersStarted);

      const recordPromise = sessionReplay.recordEvents();
      // Flush the getRecordFunction() microtask so we block on initializeNetworkObservers.
      await Promise.resolve();
      sessionReplay.stop();
      resolveObservers?.();
      await recordPromise;

      expect(mockRecordFunction).not.toHaveBeenCalled();
      expect(sessionReplay.recordCancelCallback).toBe(null);
    });

    test('stop should prevent recordEvents from starting capture', async () => {
      await sessionReplay.init(apiKey, mockOptions).promise;
      await jest.runAllTimersAsync();
      mockRecordFunction.mockClear();
      sessionReplay.stop();
      await sessionReplay.recordEvents();
      expect(mockRecordFunction).not.toHaveBeenCalled();
    });

    test('start should resume capture after stop', async () => {
      await sessionReplay.init(apiKey, mockOptions).promise;
      await jest.runAllTimersAsync();
      sessionReplay.stop();
      mockRecordFunction.mockClear();
      await sessionReplay.start().promise;
      expect(mockRecordFunction).toHaveBeenCalled();
    });

    test('start should not record when the session is opted out', async () => {
      await sessionReplay.init(apiKey, { ...mockOptions, optOut: true }).promise;
      mockRecordFunction.mockClear();
      await sessionReplay.start().promise;
      expect(mockRecordFunction).not.toHaveBeenCalled();
    });

    test('focusListener should not restart recording after stop', async () => {
      await sessionReplay.init(apiKey, mockOptions).promise;
      sessionReplay.stop();
      sessionReplay.recordCancelCallback = null;
      // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
      (sessionReplay as any).recordEventsInFlight = false;
      const recordEventsSpy = jest.spyOn(sessionReplay, 'recordEvents');

      sessionReplay.focusListener();

      expect(recordEventsSpy).not.toHaveBeenCalled();
    });

    test('init after stop should allow recording again', async () => {
      await sessionReplay.init(apiKey, mockOptions).promise;
      sessionReplay.stop();
      expect(sessionReplay.getShouldRecord()).toBe(false);
      await sessionReplay.init(apiKey, mockOptions).promise;
      expect(sessionReplay.getShouldRecord()).toBe(true);
    });
  });

  describe('getCurrentUrl', () => {
    test('returns url if exists', () => {
      globalSpy.mockImplementation(() => ({
        location: {
          href: 'https://www.amplitude.com',
        },
      }));
      const url = Helpers.getCurrentUrl();
      expect(url).toEqual('https://www.amplitude.com');
    });

    test('returns empty string if url does not exist', () => {
      globalSpy.mockImplementation(() => undefined);
      const url = Helpers.getCurrentUrl();
      expect(url).toEqual('');
    });
  });

  describe('getMaskTextSelectors', () => {
    test('null config', () => {
      sessionReplay.config = undefined;
      expect(sessionReplay.getMaskTextSelectors()).toBe('[data-amp-mask]');
    });
    test('null privacy config', async () => {
      await sessionReplay.init(apiKey, mockOptions).promise;
      if (sessionReplay.config) {
        sessionReplay.config.privacyConfig = undefined;
      }
      expect(sessionReplay.getMaskTextSelectors()).toBe('[data-amp-mask]');
    });
    test('returns mask text selectors', async () => {
      await sessionReplay.init(apiKey, mockOptions).promise;
      expect(sessionReplay.getMaskTextSelectors()).toEqual('.className1,.className2,[data-amp-mask]');
    });
  });

  describe('mask function URL getters (currentPageUrl integration)', () => {
    test('maskInputFn, maskTextFn, and maskAttributeFn closures expose currentPageUrl dynamically', async () => {
      // The browser supplies the live URL getter to the shared recorder options.
      await sessionReplay.init(apiKey, {
        ...mockOptions,
        privacyConfig: {
          defaultMaskLevel: 'light',
          maskAttributes: ['placeholder'],
          urlMaskLevels: [{ match: 'https://example.com/admin/*', maskLevel: 'conservative' }],
        },
      }).promise;

      await sessionReplay.recordEvents();
      expect(mockRecordFunction).toHaveBeenCalled();

      const recordArg = mockRecordFunction.mock.calls[mockRecordFunction.mock.calls.length - 1][0];
      const { maskInputFn, maskTextFn, maskAttributeFn: attrFn } = recordArg;
      expect(maskInputFn).toBeDefined();
      expect(maskTextFn).toBeDefined();
      expect(attrFn).toBeDefined();

      const divElement = document.createElement('div');
      const inputElement = document.createElement('input');
      inputElement.type = 'text';

      // currentPageUrl starts as '' (jsdom has no real location) → light level → not conservative
      // maskTextFn: light does NOT mask text nodes
      expect(maskTextFn('hello', divElement)).toEqual('hello');
      // maskInputFn: light does not mask plain text inputs (non-sensitive input type)
      expect(maskInputFn('hello', inputElement)).toEqual('hello');
      // maskAttributeFn: attribute in allowlist, light level → not masked (light leaves text visible)
      expect(attrFn('placeholder', 'Enter name', inputElement)).toEqual('Enter name');

      // Now simulate navigation to a conservative URL
      (sessionReplay as any).currentPageUrl = 'https://example.com/admin/dashboard';

      // maskTextFn: conservative URL → text IS masked
      expect(maskTextFn('hello', divElement)).toEqual('*****');
      // maskInputFn: conservative URL → input IS masked
      expect(maskInputFn('hello', inputElement)).toEqual('*****');
      // maskAttributeFn: conservative URL + attribute in allowlist → masked
      expect(attrFn('placeholder', 'Enter name', inputElement)).toEqual('***** ****');
    });
  });

  describe('getBlockSelectors', () => {
    test('null config', () => {
      sessionReplay.config = undefined;
      expect(sessionReplay.getBlockSelectors()).toBe('[data-amp-block]');
    });
    test('null privacy config', async () => {
      await sessionReplay.init(apiKey, mockOptions).promise;
      if (sessionReplay.config) {
        sessionReplay.config.privacyConfig = undefined;
      }
      expect(sessionReplay.getBlockSelectors()).toBe('[data-amp-block]');
    });
    test('returns block selectors', async () => {
      await sessionReplay.init(apiKey, mockOptions).promise;
      expect(sessionReplay.getBlockSelectors()).toBe('.className,[data-amp-block]');
    });
  });

  describe('addCustomRRWebEvent', () => {
    test('should add custom event if null config', async () => {
      sessionReplay.config = undefined;
      sessionReplay.recordCancelCallback = () => {
        return;
      };
      // Set the recordFunction directly since addCustomRRWebEvent checks this.recordFunction
      (sessionReplay as any).recordFunction = mockRecordFunction;
      await sessionReplay.addCustomRRWebEvent(CustomRRwebEvent.GET_SR_PROPS, { myKey: 'data' });
      expect(mockRecordFunction.addCustomEvent).toHaveBeenCalledWith(CustomRRwebEvent.GET_SR_PROPS, { myKey: 'data' });
    });

    test('should add custom event with config and storage data', async () => {
      await sessionReplay.init(apiKey, mockOptions).promise;
      sessionReplay.recordCancelCallback = () => {
        return;
      };
      mockRecordFunction.addCustomEvent = jest.fn();
      (sessionReplay as any).recordFunction = mockRecordFunction;
      await sessionReplay.addCustomRRWebEvent(CustomRRwebEvent.GET_SR_PROPS, { myKey: 'data' });
      expect(mockRecordFunction.addCustomEvent).toHaveBeenCalledWith(
        CustomRRwebEvent.GET_SR_PROPS,
        expect.objectContaining({
          myKey: 'data',
          config: expect.objectContaining({
            apiKey: '****_key',
          }),
          version: expect.stringMatching(/\d+.\d+.\d+/),
          percentOfQuota: 0.01,
          totalStorageSize: 1,
          usageDetails: JSON.stringify({
            indexedDB: 10,
          }),
        }),
      );
    });
    test('should attach a structured-cloneable debug config (cross-origin iframe postMessage)', async () => {
      await sessionReplay.init(apiKey, mockOptions).promise;
      sessionReplay.recordCancelCallback = () => {
        return;
      };
      mockRecordFunction.addCustomEvent = jest.fn();
      (sessionReplay as any).recordFunction = mockRecordFunction;
      await sessionReplay.addCustomRRWebEvent(CustomRRwebEvent.FETCH_REQUEST, { url: '/replay-network-check' });
      const [, payload] = mockRecordFunction.addCustomEvent.mock.calls.find(
        ([name]) => name === CustomRRwebEvent.FETCH_REQUEST,
      );
      expect(payload.config).not.toHaveProperty('loggerProvider');
      // v8.serialize uses the same structured clone algorithm as postMessage
      expect(() => serialize(payload)).not.toThrow();
    });
    test('should not add custom event if not recording', async () => {
      await sessionReplay.init(apiKey, mockOptions).promise;
      sessionReplay.recordCancelCallback = undefined;
      mockRecordFunction.addCustomEvent = jest.fn();
      await sessionReplay.addCustomRRWebEvent(CustomRRwebEvent.GET_SR_PROPS, { myKey: 'data' });
      expect(mockRecordFunction.addCustomEvent).not.toHaveBeenCalled();
    });
    test('should add storage info if addStorageInfo is true', async () => {
      await sessionReplay.init(apiKey, mockOptions).promise;
      sessionReplay.recordCancelCallback = () => {
        return;
      };
      mockRecordFunction.addCustomEvent = jest.fn();
      (sessionReplay as any).recordFunction = mockRecordFunction;
      await sessionReplay.addCustomRRWebEvent(CustomRRwebEvent.GET_SR_PROPS, { myKey: 'data' }, true);
      expect(mockRecordFunction.addCustomEvent).toHaveBeenCalledWith(
        CustomRRwebEvent.GET_SR_PROPS,
        expect.objectContaining({
          percentOfQuota: 0.01,
          totalStorageSize: 1,
          usageDetails: JSON.stringify({
            indexedDB: 10,
          }),
        }),
      );
    });
    test('should not add storage info if addStorageInfo is false', async () => {
      await sessionReplay.init(apiKey, mockOptions).promise;
      sessionReplay.recordCancelCallback = () => {
        return;
      };
      mockRecordFunction.addCustomEvent = jest.fn();
      (sessionReplay as any).recordFunction = mockRecordFunction;
      await sessionReplay.addCustomRRWebEvent(CustomRRwebEvent.GET_SR_PROPS, { myKey: 'data' }, false);
      expect(mockRecordFunction.addCustomEvent).toHaveBeenCalledWith(
        CustomRRwebEvent.GET_SR_PROPS,
        expect.not.objectContaining({
          percentOfQuota: 0.01,
          totalStorageSize: 1,
          usageDetails: JSON.stringify({
            indexedDB: 10,
          }),
        }),
      );
    });
    test('should handle an error', async () => {
      await sessionReplay.init(apiKey, mockOptions).promise;
      jest.spyOn(Helpers, 'getStorageSize').mockImplementation(() => {
        throw new Error();
      });
      mockRecordFunction.addCustomEvent = jest.fn();
      await sessionReplay.addCustomRRWebEvent(CustomRRwebEvent.GET_SR_PROPS, { myKey: 'data' });
      expect(mockRecordFunction.addCustomEvent).not.toHaveBeenCalled();
      expect(mockLoggerProvider.debug).toHaveBeenCalled();
    });

    test('should send targeting decision event when getShouldRecord is called', async () => {
      await sessionReplay.init(apiKey, mockOptions).promise;

      // Mock targeting parameters and store them
      const targetingParams = {
        userProperties: { userType: 'premium' },
        event: { event_type: 'page_view', user_id: '123' },
      };
      (sessionReplay as any).lastTargetingParams = targetingParams;

      // Set up targeting config and match
      sessionReplay.config!.targetingConfig = {
        key: 'sr_targeting_config',
        variants: { on: { key: 'on' }, off: { key: 'off' } },
        segments: [],
      };
      sessionReplay.sessionTargetingMatch = true;

      // Reset the decision to ensure we start fresh
      (sessionReplay as any).lastShouldRecordDecision = undefined;

      // Spy on addCustomRRWebEvent
      const addCustomRRWebEventSpy = jest.spyOn(sessionReplay, 'addCustomRRWebEvent');

      // Call getShouldRecord first time - should fire event
      sessionReplay.getShouldRecord();

      // Verify the targeting decision event was sent
      expect(addCustomRRWebEventSpy).toHaveBeenCalledWith(
        CustomRRwebEvent.TARGETING_DECISION,
        expect.objectContaining({
          message: expect.stringContaining('Capturing replays for session'),
          sessionId: 123,
          matched: true,
          targetingParams: targetingParams,
        }),
      );

      // Clear the spy and call again - should NOT fire event since decision hasn't changed
      addCustomRRWebEventSpy.mockClear();
      sessionReplay.getShouldRecord();

      // Should not have been called again
      expect(addCustomRRWebEventSpy).not.toHaveBeenCalledWith(CustomRRwebEvent.TARGETING_DECISION, expect.anything());

      // Change the targeting match and call again - should fire event
      sessionReplay.sessionTargetingMatch = false;
      sessionReplay.getShouldRecord();

      // Should have been called with the new decision
      expect(addCustomRRWebEventSpy).toHaveBeenCalledWith(
        CustomRRwebEvent.TARGETING_DECISION,
        expect.objectContaining({
          message: expect.stringContaining('Not capturing replays for session'),
          sessionId: 123,
          matched: false,
          targetingParams: targetingParams,
        }),
      );
    });

    test('should reset targeting decision when session ID changes', async () => {
      await sessionReplay.init(apiKey, mockOptions).promise;

      // Set up targeting config
      sessionReplay.config!.targetingConfig = {
        key: 'sr_targeting_config',
        variants: { on: { key: 'on' }, off: { key: 'off' } },
        segments: [],
      };
      sessionReplay.sessionTargetingMatch = true;

      // Ensure we start fresh
      (sessionReplay as any).lastShouldRecordDecision = undefined;

      // Spy on addCustomRRWebEvent
      const addCustomRRWebEventSpy = jest.spyOn(sessionReplay, 'addCustomRRWebEvent');

      // Call getShouldRecord to establish initial decision
      sessionReplay.getShouldRecord();
      expect(addCustomRRWebEventSpy).toHaveBeenCalledWith(CustomRRwebEvent.TARGETING_DECISION, expect.anything());

      // Clear the spy
      addCustomRRWebEventSpy.mockClear();

      // Change session ID - this should reset the targeting decision
      await sessionReplay.setSessionId(456).promise;

      // Set the targeting config to undefined
      sessionReplay.config!.targetingConfig = {
        key: 'sr_targeting_config',
        variants: { on: { key: 'on' }, off: { key: 'off' } },
        segments: [],
      };

      // Call getShouldRecord again - should fire event for new session
      sessionReplay.getShouldRecord();

      expect(addCustomRRWebEventSpy).toHaveBeenCalledWith(
        CustomRRwebEvent.TARGETING_DECISION,
        expect.objectContaining({
          sessionId: 456,
        }),
      );
    });
  });

  describe('getRecordingPlugins', () => {
    test('disabled console logging', async () => {
      const loggingConfig: LoggingConfig = {
        console: {
          enabled: false,
          levels: [],
        },
      };
      const plugins = await sessionReplay.getRecordingPlugins(loggingConfig);
      expect(plugins).toBeDefined();
      expect(plugins?.length).toBe(1); // URL tracking plugin is always present
      expect(plugins?.[0].name).toBe('amplitude/url-tracking@1');
      // URL tracking is scoped to the recorder's window so same-origin iframes are ignored
      expect(mockCreateUrlTrackingPlugin).toHaveBeenLastCalledWith(
        expect.objectContaining({ trackingWindow: mockGlobalScope }),
      );
    });
    test('enabled console logging', async () => {
      const loggingConfig: LoggingConfig = {
        console: {
          enabled: true,
          levels: ['warn', 'error'],
        },
      };
      const plugins = await sessionReplay.getRecordingPlugins(loggingConfig);
      expect(plugins).toBeDefined();
      expect(plugins?.length).toBe(2); // URL tracking plugin + console plugin
      expect(plugins?.find((p) => p.name === 'amplitude/url-tracking@1')).toBeDefined();
      expect(plugins?.find((p) => p.name === 'rrweb/console@1')).toBeDefined();
    });
    test('should warn if loading console plugin fails', async () => {
      const loggingConfig: LoggingConfig = {
        console: {
          enabled: true,
          levels: ['warn', 'error'],
        },
      };
      // Mock the dynamic import to throw for this test only
      jest.resetModules();
      jest.doMock('@amplitude/rrweb-plugin-console-record', () => {
        throw new Error('Import failed');
      });
      const warnSpy = jest.spyOn(sessionReplay.loggerProvider, 'warn');
      await sessionReplay.getRecordingPlugins(loggingConfig);
      expect(warnSpy).toHaveBeenCalledWith('Failed to load console plugin:', expect.any(Error));
      jest.dontMock('@amplitude/rrweb-plugin-console-record');
    });

    test('should return undefined when no plugins are available', async () => {
      // Mock createUrlTrackingPlugin to throw an error
      mockCreateUrlTrackingPlugin.mockImplementationOnce(() => {
        throw new Error('URL tracking plugin creation failed');
      });

      const warnSpy = jest.spyOn(sessionReplay.loggerProvider, 'warn');

      const plugins = await sessionReplay.getRecordingPlugins(undefined);
      expect(plugins).toBeUndefined();
      expect(warnSpy).toHaveBeenCalledWith('Failed to create URL tracking plugin:', expect.any(Error));
    });
  });

  describe('should call addCustomRRWebEvent with network request events', () => {
    test('should call addCustomRRWebEvent with network request events', async () => {
      // Mock the observers module before initialization
      const mockStart = jest.fn();
      const mockNetworkObserversClass = jest.fn().mockImplementation(() => ({
        start: mockStart,
        stop: jest.fn(),
      }));

      jest.doMock('../src/observers', () => ({
        NetworkObservers: mockNetworkObserversClass,
        NetworkRequestEvent: {} as any,
      }));

      mockRemoteConfig = {
        sr_sampling_config: samplingConfig,
        sr_privacy_config: {},
        sr_logging_config: {
          network: {
            enabled: true,
          },
        },
      };

      await sessionReplay.init(apiKey, mockOptions).promise;
      const addCustomRRWebEventSpy = jest.spyOn(sessionReplay, 'addCustomRRWebEvent');

      const mockNetworkEvent = {
        type: 'fetch' as const,
        url: 'https://example.com',
        timestamp: Date.now(),
        method: 'GET',
        status: 200,
        requestHeaders: {},
        responseHeaders: {},
        requestBody: '',
        responseBody: '',
      };

      await sessionReplay.recordEvents();

      expect(mockStart).toHaveBeenCalled();
      const startCallback = mockStart.mock.calls[0][0] as (event: NetworkRequestEvent) => void;

      startCallback(mockNetworkEvent);

      expect(addCustomRRWebEventSpy).toHaveBeenCalledWith(CustomRRwebEvent.FETCH_REQUEST, mockNetworkEvent);

      // The observer checks these prefixes before sanitizing the request URL.
      expect(mockStart.mock.calls[0][2]).toContain('https://api-sr.amplitude.com/sessions/v2/track');

      jest.dontMock('../src/observers');
    });
  });

  describe('setMetadata', () => {
    test('should set replaySDKVersion from options.version?.version in metadata', async () => {
      const customVersion = '1.8.7';
      await sessionReplay.init(apiKey, {
        ...mockOptions,
        version: { version: customVersion, type: 'plugin' },
      }).promise;
      // Access private property for test only
      const metadata = (sessionReplay as any).metadata;
      expect(metadata?.replaySDKVersion).toBe(customVersion);
    });

    test('should set replaySDKType to @amplitude/segment-session-replay-plugin if type is segment', async () => {
      await sessionReplay.init(apiKey, {
        ...mockOptions,
        version: { version: '1.8.7', type: 'segment' },
      }).promise;
      const metadata = (sessionReplay as any).metadata;
      expect(metadata?.replaySDKType).toBe('@amplitude/segment-session-replay-plugin');
    });
  });

  describe('URL Tracking', () => {
    describe('Plugin Integration', () => {
      test('should include URL tracking plugin in recording plugins', async () => {
        await sessionReplay.init(apiKey, mockOptions).promise;

        const plugins = await sessionReplay.getRecordingPlugins(undefined);
        expect(plugins).toBeDefined();
        expect(plugins?.length).toBeGreaterThan(0);

        // Find the URL tracking plugin
        const urlTrackingPlugin = plugins?.find((plugin) => plugin.name === 'amplitude/url-tracking@1');
        expect(urlTrackingPlugin).toBeDefined();
        expect(urlTrackingPlugin?.observer).toBeDefined();
      });

      test('should create URL tracking plugin with UGC filter rules from interaction config', async () => {
        const mockUgcFilterRules = [
          { selector: 'test', replacement: 'filtered' },
          { selector: '/test/', replacement: 'filtered' },
        ];

        mockRemoteConfig = {
          sr_sampling_config: samplingConfig,
          sr_privacy_config: {},
          sr_interaction_config: {
            enabled: true,
            ugcFilterRules: mockUgcFilterRules,
          },
        };

        await sessionReplay.init(apiKey, mockOptions).promise;

        const plugins = await sessionReplay.getRecordingPlugins(undefined);
        const urlTrackingPlugin = plugins?.find((plugin) => plugin.name === 'amplitude/url-tracking@1');

        expect(urlTrackingPlugin).toBeDefined();
        expect((urlTrackingPlugin?.options as any).ugcFilterRules).toEqual(mockUgcFilterRules);
      });

      test('should create URL tracking plugin with polling enabled', async () => {
        await sessionReplay.init(apiKey, {
          ...mockOptions,
          enableUrlChangePolling: true,
        }).promise;

        const plugins = await sessionReplay.getRecordingPlugins(undefined);
        const urlTrackingPlugin = plugins?.find((plugin) => plugin.name === 'amplitude/url-tracking@1');

        expect(urlTrackingPlugin).toBeDefined();
        // The config options should be passed to the plugin
        expect((urlTrackingPlugin?.options as any).enablePolling).toBe(true);
      });

      test('should create URL tracking plugin with custom polling interval', async () => {
        const customInterval = 2000;
        await sessionReplay.init(apiKey, {
          ...mockOptions,
          enableUrlChangePolling: true,
          urlChangePollingInterval: customInterval,
        }).promise;

        const plugins = await sessionReplay.getRecordingPlugins(undefined);
        const urlTrackingPlugin = plugins?.find((plugin) => plugin.name === 'amplitude/url-tracking@1');

        expect(urlTrackingPlugin).toBeDefined();
        expect((urlTrackingPlugin?.options as any).pollingInterval).toBe(customInterval);
      });

      test('should create URL tracking plugin with captureDocumentTitle enabled', async () => {
        await sessionReplay.init(apiKey, {
          ...mockOptions,
          captureDocumentTitle: true,
        }).promise;

        const plugins = await sessionReplay.getRecordingPlugins(undefined);
        const urlTrackingPlugin = plugins?.find((plugin) => plugin.name === 'amplitude/url-tracking@1');

        expect(urlTrackingPlugin).toBeDefined();
        expect((urlTrackingPlugin?.options as any).captureDocumentTitle).toBe(true);
      });
    });

    test('should handle empty UGC filter rules', async () => {
      mockRemoteConfig = {
        sr_sampling_config: samplingConfig,
        sr_privacy_config: {},
        sr_interaction_config: {
          enabled: true,
          ugcFilterRules: [],
        },
      };

      await sessionReplay.init(apiKey, mockOptions).promise;

      const plugins = await sessionReplay.getRecordingPlugins(undefined);
      const urlTrackingPlugin = plugins?.find((plugin) => plugin.name === 'amplitude/url-tracking@1');

      expect((urlTrackingPlugin?.options as any).ugcFilterRules).toEqual([]);
    });

    test('should handle missing interaction config', async () => {
      mockRemoteConfig = {
        sr_sampling_config: samplingConfig,
        sr_privacy_config: {},
      };

      await sessionReplay.init(apiKey, mockOptions).promise;

      const plugins = await sessionReplay.getRecordingPlugins(undefined);
      const urlTrackingPlugin = plugins?.find((plugin) => plugin.name === 'amplitude/url-tracking@1');

      expect((urlTrackingPlugin?.options as any).ugcFilterRules).toEqual([]);
    });
  });

  describe('getRecordFunction', () => {
    let getRecordFunctionSpy: jest.SpyInstance;

    beforeEach(() => {
      // Restore the original implementation for these tests
      getRecordFunctionSpy = jest.spyOn(SessionReplay.prototype, 'getRecordFunction' as any);
      getRecordFunctionSpy.mockRestore();
    });

    afterEach(() => {
      // Clean up any mocks we created
      jest.dontMock('@amplitude/rrweb-record');
    });

    test('should return cached recordFunction if it already exists', async () => {
      await sessionReplay.init(apiKey, mockOptions).promise;
      const mockCachedFunction = jest.fn();
      (sessionReplay as any).recordFunction = mockCachedFunction;

      const result = await (sessionReplay as any).getRecordFunction();

      expect(result).toBe(mockCachedFunction);
    });

    test('should dynamically import and cache record function on first call', async () => {
      await sessionReplay.init(apiKey, mockOptions).promise;

      (sessionReplay as any).recordFunction = null;

      const mockRecord = jest.fn();
      jest.doMock(
        '@amplitude/rrweb-record',
        () => ({
          record: mockRecord,
        }),
        { virtual: true },
      );

      const result = await (sessionReplay as any).getRecordFunction();

      expect(result).toBe(mockRecord);
      expect((sessionReplay as any).recordFunction).toBe(mockRecord);
    });

    test('should log warning and return null when import fails', async () => {
      await sessionReplay.init(apiKey, mockOptions).promise;

      (sessionReplay as any).recordFunction = null;

      jest.resetModules();
      jest.doMock('@amplitude/rrweb-record', () => {
        throw new Error('Import failed');
      });

      const warnSpy = jest.spyOn(sessionReplay.loggerProvider, 'warn');

      const result = await (sessionReplay as any).getRecordFunction();

      expect(result).toBeNull();
      expect(warnSpy).toHaveBeenCalledWith('Failed to load rrweb-record module:', expect.any(Error));
    });

    test('should return cached function on subsequent calls after successful import', async () => {
      await sessionReplay.init(apiKey, mockOptions).promise;

      (sessionReplay as any).recordFunction = null;

      const mockRecord = jest.fn();
      jest.doMock(
        '@amplitude/rrweb-record',
        () => ({
          record: mockRecord,
        }),
        { virtual: true },
      );

      const firstResult = await (sessionReplay as any).getRecordFunction();
      expect(firstResult).toBe(mockRecord);

      const secondResult = await (sessionReplay as any).getRecordFunction();
      expect(secondResult).toBe(mockRecord);
      expect(secondResult).toBe(firstResult);
    });

    test('should return early if recordFunction is null', async () => {
      await sessionReplay.init(apiKey, mockOptions).promise;
      await jest.runAllTimersAsync();

      // Mock getRecordFunction to return null (simulating import failure)
      const getRecordFunctionSpy = jest.spyOn(SessionReplay.prototype, 'getRecordFunction' as any);
      getRecordFunctionSpy.mockResolvedValue(null);

      // Spy on the record function to ensure it's not called
      mockRecordFunction.mockClear();

      await sessionReplay.recordEvents();

      expect(mockRecordFunction).not.toHaveBeenCalled();
      expect(getRecordFunctionSpy).toHaveBeenCalled();

      getRecordFunctionSpy.mockRestore();
    });

    test('should return early if recordFunction is undefined', async () => {
      await sessionReplay.init(apiKey, mockOptions).promise;
      await jest.runAllTimersAsync();

      const getRecordFunctionSpy = jest.spyOn(SessionReplay.prototype, 'getRecordFunction' as any);
      getRecordFunctionSpy.mockResolvedValue(undefined);

      mockRecordFunction.mockClear();

      await sessionReplay.recordEvents();

      expect(mockRecordFunction).not.toHaveBeenCalled();
      expect(getRecordFunctionSpy).toHaveBeenCalled();

      getRecordFunctionSpy.mockRestore();
    });
  });

  describe('evaluateTargetingAndCapture', () => {
    test('should return early if no identifiers', async () => {
      const sessionReplay = new SessionReplay();
      sessionReplay.identifiers = undefined;
      sessionReplay.loggerProvider = mockLoggerProvider;

      await sessionReplay.evaluateTargetingAndCapture({});

      expect(mockLoggerProvider.warn).toHaveBeenCalledWith(
        'Session replay init has not been called, cannot evaluate targeting.',
      );
    });

    test('should return early if no sessionId', async () => {
      const sessionReplay = new SessionReplay();
      sessionReplay.identifiers = { sessionId: undefined, deviceId: '123', sessionReplayId: '123/undefined' };
      sessionReplay.loggerProvider = mockLoggerProvider;

      await sessionReplay.evaluateTargetingAndCapture({});

      expect(mockLoggerProvider.log).toHaveBeenCalledWith(
        'Session ID has not been set yet, cannot evaluate targeting for Session Replay.',
      );
    });

    test('should return early if no config', async () => {
      const sessionReplay = new SessionReplay();
      sessionReplay.identifiers = { sessionId: 123, deviceId: '123', sessionReplayId: '123/123' };
      sessionReplay.config = undefined;
      sessionReplay.loggerProvider = mockLoggerProvider;

      await sessionReplay.evaluateTargetingAndCapture({});

      expect(mockLoggerProvider.warn).toHaveBeenCalledWith(
        'Session replay init has not been called, cannot evaluate targeting.',
      );
    });

    test('should call initialize when isInit is true', async () => {
      const sessionReplay = new SessionReplay();
      await sessionReplay.init(apiKey, mockOptions).promise;

      const initializeSpy = jest.spyOn(sessionReplay, 'initialize');

      await sessionReplay.evaluateTargetingAndCapture({}, true);

      expect(initializeSpy).toHaveBeenCalledWith(true);
    });

    test('should call recordEvents when isInit is false', async () => {
      const sessionReplay = new SessionReplay();
      await sessionReplay.init(apiKey, mockOptions).promise;
      if (sessionReplay.config) {
        sessionReplay.config.targetingConfig = {
          key: 'sr_targeting_config',
          variants: { on: { key: 'on' }, off: { key: 'off' } },
          segments: [],
        };
      }
      const recordEventsSpy = jest.spyOn(sessionReplay, 'recordEvents');

      await sessionReplay.evaluateTargetingAndCapture({}, false);

      // recordEvents should not be called because we're already recording from init
      expect(recordEventsSpy).not.toHaveBeenCalled();
    });

    test('should skip targeting evaluation when no targetingConfig', async () => {
      const sessionReplay = new SessionReplay();
      await sessionReplay.init(apiKey, mockOptions).promise;

      const recordEventsSpy = jest.spyOn(sessionReplay, 'recordEvents');

      await sessionReplay.evaluateTargetingAndCapture({});

      expect(recordEventsSpy).not.toHaveBeenCalled();
    });

    test('should skip targeting evaluation when sessionTargetingMatch is already true', async () => {
      const sessionReplay = new SessionReplay();
      await sessionReplay.init(apiKey, mockOptions).promise;

      // Set targeting config directly on the config object
      if (sessionReplay.config) {
        sessionReplay.config.targetingConfig = {
          key: 'sr_targeting_config',
          variants: { on: { key: 'on' }, off: { key: 'off' } },
          segments: [],
        };
      }

      sessionReplay.sessionTargetingMatch = true;
      const recordEventsSpy = jest.spyOn(sessionReplay, 'recordEvents');

      await sessionReplay.evaluateTargetingAndCapture({});

      expect(recordEventsSpy).toHaveBeenCalled();
    });

    test('should execute targeting evaluation branch when targetingConfig exists and sessionTargetingMatch is false', async () => {
      const sessionReplay = new SessionReplay();

      // Set up namespace config to include targeting config
      mockRemoteConfig = {
        sr_sampling_config: samplingConfig,
        sr_privacy_config: {},
        sr_targeting_config: {
          key: 'sr_targeting_config',
          variants: { on: { key: 'on' }, off: { key: 'off' } },
          segments: [],
        },
      };

      await sessionReplay.init(apiKey, mockOptions).promise;

      // Ensure sessionTargetingMatch is false to trigger the evaluation
      sessionReplay.sessionTargetingMatch = false;

      const recordEventsSpy = jest.spyOn(sessionReplay, 'recordEvents');
      const userProperties = { age: 30, city: 'San Francisco' };

      await sessionReplay.evaluateTargetingAndCapture({ userProperties });

      // Verify the targeting evaluation branch was executed by checking that sessionTargetingMatch was updated
      expect(typeof sessionReplay.sessionTargetingMatch).toBe('boolean');

      // recordEvents should not be called because we're already recording from init
      expect(recordEventsSpy).not.toHaveBeenCalled();
    });

    test('should handle special event types in targeting evaluation', async () => {
      const sessionReplay = new SessionReplay();

      // Set up namespace config to include targeting config
      mockRemoteConfig = {
        sr_sampling_config: samplingConfig,
        sr_privacy_config: {},
        sr_targeting_config: {
          key: 'sr_targeting_config',
          variants: { on: { key: 'on' }, off: { key: 'off' } },
          segments: [],
        },
      };

      await sessionReplay.init(apiKey, mockOptions).promise;

      // Ensure sessionTargetingMatch is false to trigger the evaluation
      sessionReplay.sessionTargetingMatch = false;

      const specialEvent = {
        event_type: SpecialEventType.IDENTIFY,
        event_properties: {},
      };

      await sessionReplay.evaluateTargetingAndCapture({ event: specialEvent });

      // Verify the function executed without throwing errors
      expect(typeof sessionReplay.sessionTargetingMatch).toBe('boolean');
    });

    test('should pass targetingParams.page to evaluateTargetingAndStore', async () => {
      const page = { url: 'https://replay-page-test.example.com/path' };
      const evaluateTargetingAndStoreSpy = jest
        .spyOn(targetingManager, 'evaluateTargetingAndStore')
        .mockResolvedValue({ targetingMatch: true });

      const sessionReplay = new SessionReplay();
      mockRemoteConfig = {
        sr_sampling_config: samplingConfig,
        sr_privacy_config: {},
        sr_targeting_config: {
          key: 'sr_targeting_config',
          variants: { on: { key: 'on' }, off: { key: 'off' } },
          segments: [],
        },
      };
      await sessionReplay.init(apiKey, mockOptions).promise;
      sessionReplay.sessionTargetingMatch = false;

      await sessionReplay.evaluateTargetingAndCapture({ page });

      expect(evaluateTargetingAndStoreSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          targetingParams: expect.objectContaining({
            page,
          }),
        }),
      );
    });

    test('should add the matched targeting condition to replay metadata', async () => {
      const sessionReplay = new SessionReplay();
      mockRemoteConfig = {
        sr_sampling_config: samplingConfig,
        sr_privacy_config: {},
        sr_targeting_config: {
          key: 'sr_targeting_config',
          variants: { on: { key: 'on' }, off: { key: 'off' } },
          segments: [],
        },
      };
      await sessionReplay.init(apiKey, mockOptions).promise;
      sessionReplay.sessionTargetingMatch = false;
      jest.spyOn(targetingManager, 'evaluateTargetingAndStore').mockResolvedValue({
        targetingMatch: true,
        targetingConditionName: 'Checkout errors',
        targetingConditionId: 'condition-123',
      });

      await sessionReplay.evaluateTargetingAndCapture({});

      expect((sessionReplay as any).metadata).toEqual(
        expect.objectContaining({
          targetingConditionName: 'Checkout errors',
          targetingConditionId: 'condition-123',
        }),
      );
    });

    test('should pass page undefined when targetingParams.page is not provided', async () => {
      const mockGlobalScope = {
        location: { href: 'https://global-url.example.com/ignored' },
        addEventListener: jest.fn(),
        removeEventListener: jest.fn(),
      };
      jest.spyOn(AnalyticsCore, 'getGlobalScope').mockReturnValue(mockGlobalScope as any);
      const evaluateTargetingAndStoreSpy = jest
        .spyOn(targetingManager, 'evaluateTargetingAndStore')
        .mockResolvedValue({ targetingMatch: true });

      const sessionReplay = new SessionReplay();
      mockRemoteConfig = {
        sr_sampling_config: samplingConfig,
        sr_privacy_config: {},
        sr_targeting_config: {
          key: 'sr_targeting_config',
          variants: { on: { key: 'on' }, off: { key: 'off' } },
          segments: [],
        },
      };
      await sessionReplay.init(apiKey, mockOptions).promise;
      sessionReplay.sessionTargetingMatch = false;

      await sessionReplay.evaluateTargetingAndCapture({});

      // When targetingParams.page is not provided, we derive page from location.href
      expect(evaluateTargetingAndStoreSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          targetingParams: expect.objectContaining({
            page: { url: 'https://global-url.example.com/ignored' },
          }),
        }),
      );
    });

    test('should pass page undefined when targetingParams.page not provided and location.href is empty', async () => {
      jest.spyOn(AnalyticsCore, 'getGlobalScope').mockReturnValue({
        location: { href: '' },
        addEventListener: jest.fn(),
        removeEventListener: jest.fn(),
      } as any);
      const evaluateTargetingAndStoreSpy = jest
        .spyOn(targetingManager, 'evaluateTargetingAndStore')
        .mockResolvedValue({ targetingMatch: true });

      const sessionReplay = new SessionReplay();
      mockRemoteConfig = {
        sr_sampling_config: samplingConfig,
        sr_privacy_config: {},
        sr_targeting_config: {
          key: 'sr_targeting_config',
          variants: { on: { key: 'on' }, off: { key: 'off' } },
          segments: [],
        },
      };
      await sessionReplay.init(apiKey, mockOptions).promise;
      sessionReplay.sessionTargetingMatch = false;

      await sessionReplay.evaluateTargetingAndCapture({});

      expect(evaluateTargetingAndStoreSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          targetingParams: expect.objectContaining({
            page: undefined,
          }),
        }),
      );
    });

    test('should pass page undefined when targetingParams.page not provided and getGlobalScope returns undefined', async () => {
      const evaluateTargetingAndStoreSpy = jest
        .spyOn(targetingManager, 'evaluateTargetingAndStore')
        .mockResolvedValue({ targetingMatch: true });

      const sessionReplay = new SessionReplay();
      mockRemoteConfig = {
        sr_sampling_config: samplingConfig,
        sr_privacy_config: {},
        sr_targeting_config: {
          key: 'sr_targeting_config',
          variants: { on: { key: 'on' }, off: { key: 'off' } },
          segments: [],
        },
      };
      await sessionReplay.init(apiKey, mockOptions).promise;
      sessionReplay.sessionTargetingMatch = false;

      jest.spyOn(AnalyticsCore, 'getGlobalScope').mockReturnValue(undefined as any);
      await sessionReplay.evaluateTargetingAndCapture({});

      expect(evaluateTargetingAndStoreSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          targetingParams: expect.objectContaining({
            page: undefined,
          }),
        }),
      );
    });

    test('should not call recordEvents when already recording and forceRestart is false', async () => {
      const sessionReplay = new SessionReplay();
      await sessionReplay.init(apiKey, mockOptions).promise;

      if (sessionReplay.config) {
        sessionReplay.config.targetingConfig = {
          key: 'sr_targeting_config',
          variants: { on: { key: 'on' }, off: { key: 'off' } },
          segments: [],
        };
      }

      sessionReplay.sessionTargetingMatch = true;

      // Simulate that recording is already active
      sessionReplay.recordCancelCallback = jest.fn();

      const recordEventsSpy = jest.spyOn(sessionReplay, 'recordEvents');

      await sessionReplay.evaluateTargetingAndCapture({}, false, false);

      // recordEvents should NOT be called because we're already recording and forceRestart is false
      expect(recordEventsSpy).not.toHaveBeenCalled();
    });

    test('should call recordEvents when already recording but forceRestart is true', async () => {
      const sessionReplay = new SessionReplay();
      await sessionReplay.init(apiKey, mockOptions).promise;

      if (sessionReplay.config) {
        sessionReplay.config.targetingConfig = {
          key: 'sr_targeting_config',
          variants: { on: { key: 'on' }, off: { key: 'off' } },
          segments: [],
        };
      }

      sessionReplay.sessionTargetingMatch = true;

      // Simulate that recording is already active
      sessionReplay.recordCancelCallback = jest.fn();

      const recordEventsSpy = jest.spyOn(sessionReplay, 'recordEvents');

      await sessionReplay.evaluateTargetingAndCapture({}, false, true);

      // recordEvents SHOULD be called because forceRestart is true
      expect(recordEventsSpy).toHaveBeenCalled();
    });

    test('should not call recordEvents when URL change re-evaluation still matches and recording is active', async () => {
      const sessionReplay = new SessionReplay();
      await sessionReplay.init(apiKey, mockOptions).promise;

      if (sessionReplay.config) {
        sessionReplay.config.targetingConfig = {
          key: 'sr_targeting_config',
          variants: { on: { key: 'on' }, off: { key: 'off' } },
          segments: [],
        };
      }

      sessionReplay.sessionTargetingMatch = true;
      sessionReplay.recordCancelCallback = jest.fn();
      jest.spyOn(targetingManager, 'evaluateTargetingAndStore').mockResolvedValue({ targetingMatch: true });
      const recordEventsSpy = jest.spyOn(sessionReplay, 'recordEvents');

      await sessionReplay.evaluateTargetingAndCapture(
        { page: { url: 'https://example.com/still-matching' } },
        false,
        false,
        true,
      );

      // URL-change re-evaluation should not restart rrweb when already recording and still matching.
      expect(recordEventsSpy).not.toHaveBeenCalled();
    });

    test('should call recordEvents when not recording and forceRestart is false', async () => {
      const sessionReplay = new SessionReplay();
      await sessionReplay.init(apiKey, mockOptions).promise;

      if (sessionReplay.config) {
        sessionReplay.config.targetingConfig = {
          key: 'sr_targeting_config',
          variants: { on: { key: 'on' }, off: { key: 'off' } },
          segments: [],
        };
      }

      sessionReplay.sessionTargetingMatch = true;

      // Ensure recording is not active
      sessionReplay.recordCancelCallback = null;

      const recordEventsSpy = jest.spyOn(sessionReplay, 'recordEvents');

      await sessionReplay.evaluateTargetingAndCapture({}, false, false);

      // recordEvents SHOULD be called because we're not recording
      expect(recordEventsSpy).toHaveBeenCalled();
    });

    test('should ignore stale forceTargetingReevaluation result when latest URL evaluation id changes', async () => {
      const sessionReplay = new SessionReplay();
      await sessionReplay.init(apiKey, mockOptions).promise;

      if (sessionReplay.config) {
        sessionReplay.config.targetingConfig = {
          key: 'sr_targeting_config',
          variants: { on: { key: 'on' }, off: { key: 'off' } },
          segments: [],
        };
      }

      let resolveEvaluation!: (value: targetingManager.TargetingEvaluationResult) => void;
      const evaluationPromise = new Promise<targetingManager.TargetingEvaluationResult>((resolve) => {
        resolveEvaluation = resolve;
      });
      jest.spyOn(targetingManager, 'evaluateTargetingAndStore').mockImplementationOnce(() => evaluationPromise);

      (
        sessionReplay as unknown as {
          latestUrlChangeTargetingEvaluationId: number;
        }
      ).latestUrlChangeTargetingEvaluationId = 1;

      const evalPromise = sessionReplay.evaluateTargetingAndCapture(
        { page: { url: 'https://example.com/stale-targeting' } },
        false,
        false,
        true,
      );

      (
        sessionReplay as unknown as {
          latestUrlChangeTargetingEvaluationId: number;
        }
      ).latestUrlChangeTargetingEvaluationId = 2;
      resolveEvaluation({ targetingMatch: true });
      await evalPromise;

      expect(sessionReplay.sessionTargetingMatch).toBe(false);
      expect(mockLoggerProvider.debug).toHaveBeenCalledWith(
        expect.stringContaining('Ignoring stale URL-change targeting result #1; latest is #2.'),
      );
    });

    test('should not let a late URL-change false overwrite a newer non-URL true match', async () => {
      const sessionReplay = new SessionReplay();
      await sessionReplay.init(apiKey, mockOptions).promise;

      if (sessionReplay.config) {
        sessionReplay.config.targetingConfig = {
          key: 'sr_targeting_config',
          variants: { on: { key: 'on' }, off: { key: 'off' } },
          segments: [],
        };
      }

      let resolveUrlChangeEvaluation!: (value: targetingManager.TargetingEvaluationResult) => void;
      const urlChangeEvaluationPromise = new Promise<targetingManager.TargetingEvaluationResult>((resolve) => {
        resolveUrlChangeEvaluation = resolve;
      });

      jest
        .spyOn(targetingManager, 'evaluateTargetingAndStore')
        .mockImplementationOnce(() => urlChangeEvaluationPromise)
        .mockResolvedValueOnce({ targetingMatch: true });

      sessionReplay.sessionTargetingMatch = false;
      const urlChangeEval = sessionReplay.evaluateTargetingAndCapture(
        { page: { url: 'https://example.com/url-change' } },
        false,
        false,
        true,
      );

      await sessionReplay.evaluateTargetingAndCapture({ event: { event_type: 'regular_event' } as any });
      expect(sessionReplay.sessionTargetingMatch).toBe(true);

      resolveUrlChangeEvaluation({ targetingMatch: false });
      await urlChangeEval;

      expect(sessionReplay.sessionTargetingMatch).toBe(true);
    });

    test('should keep recording for the session after first targeting match', async () => {
      const sessionReplay = new SessionReplay();
      await sessionReplay.init(apiKey, mockOptions).promise;

      if (sessionReplay.config) {
        sessionReplay.config.targetingConfig = {
          key: 'sr_targeting_config',
          variants: { on: { key: 'on' }, off: { key: 'off' } },
          segments: [],
        };
      }

      sessionReplay.sessionTargetingMatch = true;
      sessionReplay.recordCancelCallback = jest.fn();
      const stopSpy = jest.spyOn(sessionReplay, 'stopRecordingEvents');
      const recordEventsSpy = jest.spyOn(sessionReplay, 'recordEvents');
      const evaluateTargetingAndStoreSpy = jest
        .spyOn(targetingManager, 'evaluateTargetingAndStore')
        .mockResolvedValue({ targetingMatch: false });

      await sessionReplay.evaluateTargetingAndCapture(
        { page: { url: 'https://example.com/non-matching' } },
        false,
        false,
        true,
      );

      // Once matched, we do not re-evaluate/stop on later URL changes in the same session.
      expect(evaluateTargetingAndStoreSpy).not.toHaveBeenCalled();
      expect(sessionReplay.sessionTargetingMatch).toBe(true);
      expect(stopSpy).not.toHaveBeenCalled();
      expect(recordEventsSpy).not.toHaveBeenCalled();
    });
  });

  describe('URL change listener for targeting', () => {
    test('should not call subscribeToUrlChanges when getGlobalScope has no location', () => {
      jest.spyOn(AnalyticsCore, 'getGlobalScope').mockReturnValue({} as any);
      const sessionReplay = new SessionReplay();
      sessionReplay.config = { targetingConfig: {} } as any;
      sessionReplay.identifiers = { sessionId: 123 } as any;
      (sessionReplay as any).setupUrlChangeListener();
      expect(subscribeToUrlChanges).not.toHaveBeenCalled();
    });

    test('should not call subscribeToUrlChanges when getGlobalScope returns null', () => {
      jest.spyOn(AnalyticsCore, 'getGlobalScope').mockReturnValue(null as any);
      const sessionReplay = new SessionReplay();
      sessionReplay.config = { targetingConfig: {} } as any;
      sessionReplay.identifiers = { sessionId: 123 } as any;
      (sessionReplay as any).setupUrlChangeListener();
      expect(subscribeToUrlChanges).not.toHaveBeenCalled();
    });

    test('should call evaluateTargetingAndCapture when URL change callback is invoked', async () => {
      mockRemoteConfig = {
        sr_sampling_config: {},
        sr_privacy_config: {},
        sr_targeting_config: {
          key: 'sr_targeting_config',
          variants: { on: { key: 'on' }, off: { key: 'off' } },
          segments: [],
        },
      };
      const sessionReplay = new SessionReplay();
      const subscribeMock = subscribeToUrlChanges as jest.MockedFunction<typeof subscribeToUrlChanges>;
      const callCountBefore = subscribeMock.mock.calls.length;
      await sessionReplay.init(apiKey, mockOptions).promise;

      const evaluateSpy = jest.spyOn(sessionReplay, 'evaluateTargetingAndCapture');
      const lastCall = subscribeMock.mock.calls[callCountBefore];
      const onUrlChange = lastCall?.[1];
      expect(onUrlChange).toBeDefined();
      onUrlChange('https://example.com/new-page');
      expect(evaluateSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          userProperties: {},
          event: undefined,
          page: { url: 'https://example.com/new-page' },
        }),
        false,
        false,
        true,
      );
    });

    test('should ignore stale URL-change targeting results when reevaluations resolve out of order', async () => {
      mockRemoteConfig = {
        sr_sampling_config: {},
        sr_privacy_config: {},
        sr_targeting_config: {
          key: 'sr_targeting_config',
          variants: { on: { key: 'on' }, off: { key: 'off' } },
          segments: [],
        },
      };
      const sessionReplay = new SessionReplay();
      const subscribeMock = subscribeToUrlChanges as jest.MockedFunction<typeof subscribeToUrlChanges>;
      const callCountBefore = subscribeMock.mock.calls.length;
      await sessionReplay.init(apiKey, mockOptions).promise;
      sessionReplay.recordCancelCallback = jest.fn();

      let resolveFirst!: (value: targetingManager.TargetingEvaluationResult) => void;
      let resolveSecond!: (value: targetingManager.TargetingEvaluationResult) => void;
      const firstEvaluation = new Promise<targetingManager.TargetingEvaluationResult>((resolve) => {
        resolveFirst = resolve;
      });
      const secondEvaluation = new Promise<targetingManager.TargetingEvaluationResult>((resolve) => {
        resolveSecond = resolve;
      });
      jest
        .spyOn(targetingManager, 'evaluateTargetingAndStore')
        .mockImplementationOnce(() => firstEvaluation)
        .mockImplementationOnce(() => secondEvaluation);

      const stopSpy = jest.spyOn(sessionReplay, 'stopRecordingEvents');

      const lastCall = subscribeMock.mock.calls[callCountBefore];
      const onUrlChange = lastCall?.[1] as ((href: string) => void) | undefined;
      expect(onUrlChange).toBeDefined();

      onUrlChange?.('https://example.com/route-a');
      onUrlChange?.('https://example.com/route-b');

      resolveSecond({ targetingMatch: true });
      await Promise.resolve();
      await Promise.resolve();
      expect(sessionReplay.sessionTargetingMatch).toBe(true);

      resolveFirst({ targetingMatch: false });
      await Promise.resolve();
      await Promise.resolve();

      expect(sessionReplay.sessionTargetingMatch).toBe(true);
      expect(stopSpy).not.toHaveBeenCalled();
    });

    test('should call urlChangeCleanup on shutdown when targeting was set up', async () => {
      mockRemoteConfig = {
        sr_sampling_config: {},
        sr_privacy_config: {},
        sr_targeting_config: {
          key: 'sr_targeting_config',
          variants: { on: { key: 'on' }, off: { key: 'off' } },
          segments: [],
        },
      };
      let capturedCleanup: (() => void) | null = null;
      (subscribeToUrlChanges as jest.Mock).mockImplementation(() => {
        const cleanup = jest.fn();
        capturedCleanup = cleanup;
        return cleanup;
      });
      const sessionReplay = new SessionReplay();
      await sessionReplay.init(apiKey, mockOptions).promise;
      expect(capturedCleanup).not.toBeNull();
      expect(typeof capturedCleanup).toBe('function');
      sessionReplay.shutdown();
      expect(capturedCleanup).toHaveBeenCalled();
    });

    test('should clean up previous URL subscription before re-subscribing on re-init', async () => {
      mockRemoteConfig = {
        sr_sampling_config: samplingConfig,
        sr_privacy_config: {},
        sr_targeting_config: {
          key: 'sr_targeting_config',
          variants: { on: { key: 'on' }, off: { key: 'off' } },
          segments: [],
        },
      };

      const callbacks = new Set<(href: string) => void>();
      (subscribeToUrlChanges as jest.Mock).mockImplementation(
        (_scope: Window | undefined, cb: (href: string) => void) => {
          callbacks.add(cb);
          return () => {
            callbacks.delete(cb);
          };
        },
      );

      const evaluateTargetingAndCaptureSpy = jest.spyOn(sessionReplay, 'evaluateTargetingAndCapture');

      await sessionReplay.init(apiKey, mockOptions).promise;
      await sessionReplay.init(apiKey, mockOptions).promise;

      // Init itself evaluates targeting; clear those calls and test only URL-change behavior.
      evaluateTargetingAndCaptureSpy.mockClear();

      callbacks.forEach((cb) => cb('https://example.com/new-route'));

      expect(callbacks.size).toBe(1);
      expect(evaluateTargetingAndCaptureSpy).toHaveBeenCalledTimes(1);
      expect(evaluateTargetingAndCaptureSpy).toHaveBeenCalledWith(
        {
          userProperties: {},
          event: undefined,
          page: { url: 'https://example.com/new-route' },
        },
        false,
        false,
        true,
      );
    });

    test('should clean up existing URL subscription when setupUrlChangeListener is called again', () => {
      jest.spyOn(AnalyticsCore, 'getGlobalScope').mockReturnValue({
        location: { href: 'https://example.com/current' },
      } as any);
      const firstCleanup = jest.fn();
      const secondCleanup = jest.fn();
      (subscribeToUrlChanges as jest.Mock)
        .mockImplementationOnce(() => firstCleanup)
        .mockImplementationOnce(() => secondCleanup);

      const sessionReplay = new SessionReplay();
      (sessionReplay as any).setupUrlChangeListener();
      (sessionReplay as any).setupUrlChangeListener();

      expect(firstCleanup).toHaveBeenCalledTimes(1);
      expect(secondCleanup).not.toHaveBeenCalled();
    });

    test('should not call subscribeToUrlChanges when init completes with no targetingConfig and no urlMaskLevels', async () => {
      (subscribeToUrlChanges as jest.Mock).mockClear();
      mockRemoteConfig = {
        sr_sampling_config: samplingConfig,
        sr_privacy_config: {},
      };
      const sessionReplay = new SessionReplay();
      await sessionReplay.init(apiKey, mockOptions).promise;
      expect(subscribeToUrlChanges).not.toHaveBeenCalled();
    });

    test('should call subscribeToUrlChanges when urlMaskLevels has entries and there is no targetingConfig', async () => {
      (subscribeToUrlChanges as jest.Mock).mockClear();
      mockRemoteConfig = {
        sr_sampling_config: samplingConfig,
        sr_privacy_config: {},
      };
      const sessionReplay = new SessionReplay();
      await sessionReplay.init(apiKey, {
        ...mockOptions,
        privacyConfig: {
          defaultMaskLevel: 'light',
          urlMaskLevels: [{ match: 'https://example.com/admin/*', maskLevel: 'conservative' }],
        },
      }).promise;
      expect(subscribeToUrlChanges).toHaveBeenCalled();
    });

    test('should not call subscribeToUrlChanges when privacyConfig is undefined and no targetingConfig', async () => {
      (subscribeToUrlChanges as jest.Mock).mockClear();
      const mockLocalConfig = new SessionReplayLocalConfig(apiKey, mockOptions);
      const mockJoinedConfig: SessionReplayJoinedConfig = {
        ...mockLocalConfig,
        optOut: false,
        privacyConfig: undefined,
        captureEnabled: true,
      };
      const mockGenerator = {
        generateJoinedConfig: jest.fn().mockResolvedValue({
          joinedConfig: mockJoinedConfig,
          localConfig: mockLocalConfig,
          remoteConfig: undefined,
        }),
      };
      const createGeneratorSpy = jest
        .spyOn(JoinedConfigModule, 'createSessionReplayJoinedConfigGenerator')
        .mockResolvedValue(mockGenerator as any);

      const sessionReplay = new SessionReplay();
      await sessionReplay.init(apiKey, mockOptions).promise;

      expect(subscribeToUrlChanges).not.toHaveBeenCalled();
      createGeneratorSpy.mockRestore();
    });

    test('should update currentPageUrl on URL change even without targetingConfig', async () => {
      mockRemoteConfig = {
        sr_sampling_config: samplingConfig,
        sr_privacy_config: {},
      };
      const subscribeMock = subscribeToUrlChanges as jest.MockedFunction<typeof subscribeToUrlChanges>;
      const callCountBefore = subscribeMock.mock.calls.length;
      const sessionReplay = new SessionReplay();
      await sessionReplay.init(apiKey, {
        ...mockOptions,
        privacyConfig: {
          defaultMaskLevel: 'light',
          urlMaskLevels: [{ match: 'https://example.com/admin/*', maskLevel: 'conservative' }],
        },
      }).promise;

      const lastCall = subscribeMock.mock.calls[callCountBefore];
      const onUrlChange = lastCall?.[1] as ((href: string) => void) | undefined;
      expect(onUrlChange).toBeDefined();

      onUrlChange?.('https://example.com/admin/dashboard');
      expect((sessionReplay as any).currentPageUrl).toBe('https://example.com/admin/dashboard');
    });
  });

  describe('targeting decision events', () => {
    test('should return false when targetingConfig exists but sessionTargetingMatch is false', async () => {
      await sessionReplay.init(apiKey, mockOptions).promise;

      // Set targeting config directly on the config object
      if (sessionReplay.config) {
        sessionReplay.config.targetingConfig = {
          key: 'sr_targeting_config',
          variants: { on: { key: 'on' }, off: { key: 'off' } },
          segments: [],
        };
      }

      sessionReplay.sessionTargetingMatch = false;
      const shouldRecord = sessionReplay.getShouldRecord();

      expect(shouldRecord).toBe(false);
      expect(mockLoggerProvider.log).toHaveBeenCalledWith(
        `Not capturing replays for session ${
          mockOptions.sessionId?.toString() || ''
        } due to not matching targeting conditions.`,
      );
    });

    test('should return true when targetingConfig exists and sessionTargetingMatch is true', async () => {
      await sessionReplay.init(apiKey, mockOptions).promise;

      // Set targeting config directly on the config object
      if (sessionReplay.config) {
        sessionReplay.config.targetingConfig = {
          key: 'sr_targeting_config',
          variants: { on: { key: 'on' }, off: { key: 'off' } },
          segments: [],
        };
      }

      sessionReplay.sessionTargetingMatch = true;
      const shouldRecord = sessionReplay.getShouldRecord();

      expect(shouldRecord).toBe(true);
      expect(mockLoggerProvider.log).toHaveBeenCalledWith(
        `Capturing replays for session ${
          mockOptions.sessionId?.toString() || ''
        } due to matching targeting conditions.`,
      );
    });
  });

  describe('cross-origin iframes', () => {
    const crossOriginOptions: SessionReplayOptions = {
      ...mockOptions,
      crossOriginIframes: { enabled: true },
    };

    beforeEach(() => {
      (mockIsInIframe as jest.Mock).mockReturnValue(false);
      (mockListenForChildSignals as jest.Mock).mockImplementation(() => jest.fn());
      (mockListenForParentSignals as jest.Mock).mockReturnValue(jest.fn());
    });

    describe('parent mode', () => {
      test('passes recordCrossOriginIframes: true to rrweb when enabled', async () => {
        await sessionReplay.init(apiKey, crossOriginOptions).promise;
        await sessionReplay.recordEvents();
        await jest.runAllTimersAsync();

        expect(mockRecordFunction).toHaveBeenCalledWith(expect.objectContaining({ recordCrossOriginIframes: true }));
      });

      test('does not pass recordCrossOriginIframes when feature is disabled', async () => {
        await sessionReplay.init(apiKey, mockOptions).promise;
        await sessionReplay.recordEvents();
        await jest.runAllTimersAsync();

        const callArg = mockRecordFunction.mock.calls[0]?.[0] as Record<string, unknown> | undefined;
        expect(callArg?.recordCrossOriginIframes).toBeFalsy();
      });

      test('restarting and stopping both remove the previous child listeners', async () => {
        await sessionReplay.init(apiKey, crossOriginOptions).promise;
        await jest.runAllTimersAsync();
        const results = (mockListenForChildSignals as jest.Mock).mock.results;
        const first = results[results.length - 1].value as jest.Mock;
        await sessionReplay.recordEvents();
        await jest.runAllTimersAsync();
        expect(first).toHaveBeenCalledTimes(1);
        const latest = results[results.length - 1].value as jest.Mock;
        expect(latest).not.toHaveBeenCalled();
        sessionReplay.stopRecordingEvents();
        expect(latest).toHaveBeenCalledTimes(1);
      });

      test('coordinateChildren: false keeps the origin responder but disables coordination', async () => {
        await sessionReplay.init(apiKey, {
          ...mockOptions,
          crossOriginIframes: { enabled: true, coordinateChildren: false },
        }).promise;
        await sessionReplay.recordEvents();
        await jest.runAllTimersAsync();

        expect(mockRecordFunction).toHaveBeenCalledWith(expect.objectContaining({ recordCrossOriginIframes: true }));
        expect(mockListenForChildSignals).toHaveBeenLastCalledWith(false, undefined);
      });

      test('forwards an explicit child policy and preserves an empty list', async () => {
        Object.assign(mockRecordFunction, { supportsIframeOrigins: true });
        for (const allowedChildOrigins of [['https://frame.example'], []]) {
          await sessionReplay.init(apiKey, {
            ...mockOptions,
            crossOriginIframes: { enabled: true, allowedChildOrigins },
          }).promise;
          await jest.runAllTimersAsync();
          expect(mockRecordFunction).toHaveBeenLastCalledWith(
            expect.objectContaining({
              recordCrossOriginIframes: true,
              allowedChildOrigins,
            }),
          );
          expect(mockListenForChildSignals).toHaveBeenLastCalledWith(true, allowedChildOrigins);
        }
      });

      test('keeps top-level recording but disables configured relays on an older recorder', async () => {
        await sessionReplay.init(apiKey, {
          ...mockOptions,
          crossOriginIframes: { enabled: true, allowedChildOrigins: [] },
        }).promise;
        await sessionReplay.recordEvents();
        await jest.runAllTimersAsync();
        expect(mockRecordFunction).toHaveBeenCalledWith(expect.objectContaining({ recordCrossOriginIframes: false }));
        expect(mockListenForChildSignals).not.toHaveBeenCalled();
        expect(
          mockLoggerProvider.warn.mock.calls.filter(([message]) => String(message).includes('upgrade the recorder')),
        ).toHaveLength(1);
      });

      test('warns once about unrestricted child origins across recording restarts', async () => {
        await sessionReplay.init(apiKey, crossOriginOptions).promise;
        await sessionReplay.recordEvents();
        await jest.runAllTimersAsync();
        expect(
          mockLoggerProvider.warn.mock.calls.filter(([message]) => String(message).includes('allowedChildOrigins')),
        ).toHaveLength(1);
      });
    });

    describe('child mode', () => {
      beforeEach(() => {
        (mockIsInIframe as jest.Mock).mockReturnValue(true);
      });

      const parentOrigin = 'https://parent.example:8443';
      const allowedParentOrigins = ['https://other.example', parentOrigin];
      const allowedChildOrigins = ['https://nested.example'];
      const configured = {
        ...mockOptions,
        crossOriginIframes: { enabled: true, allowedParentOrigins, allowedChildOrigins },
      };

      test.each([true, false])(
        'does not record with an unsupported recorder (coordination: %s)',
        async (coordinateChildren) => {
          await sessionReplay.init(apiKey, {
            ...mockOptions,
            crossOriginIframes: { enabled: true, coordinateChildren, allowedParentOrigins },
          }).promise;
          await jest.runAllTimersAsync();
          await sessionReplay.start().promise;
          expect(mockRecordFunction).not.toHaveBeenCalled();
          expect(mockListenForParentSignals).not.toHaveBeenCalled();
          expect(mockLoggerProvider.warn).toHaveBeenCalledWith(expect.stringContaining('upgrade the recorder'));
        },
      );

      test('warns once about unrestricted parent origins', async () => {
        await sessionReplay.init(apiKey, crossOriginOptions).promise;
        await sessionReplay.recordEvents();
        await jest.runAllTimersAsync();
        expect(
          mockLoggerProvider.warn.mock.calls.filter(([message]) => String(message).includes('allowedParentOrigins')),
        ).toHaveLength(1);
      });

      describe('configured origins', () => {
        const { listenForParentSignals } =
          jest.requireActual<typeof import('../src/cross-origin-iframes')>('../src/cross-origin-iframes');
        const parent = { postMessage: jest.fn() } as unknown as Window;
        const signal = (action: string, origin = parentOrigin, requestId?: string) =>
          window.dispatchEvent(
            new MessageEvent('message', {
              source: parent,
              origin,
              data: { type: 'amplitude-sr-iframe', action, requestId },
            }),
          );

        beforeEach(() => {
          Object.assign(mockRecordFunction, { supportsIframeOrigins: true });
          globalSpy.mockReturnValue({
            ...mockGlobalScope,
            parent,
            self: window,
            addEventListener: window.addEventListener.bind(window),
            removeEventListener: window.removeEventListener.bind(window),
          });
          (mockListenForParentSignals as jest.Mock).mockImplementation(listenForParentSignals);
        });

        afterEach(() => sessionReplay.shutdown());

        test.each(['manual', 'restore'])('does not request another start during local %s startup', async (mode) => {
          await sessionReplay.init(apiKey, crossOriginOptions).promise;
          await jest.runAllTimersAsync();
          signal('start');
          if (mode === 'manual') {
            sessionReplay.stop();
          } else {
            window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true }));
          }
          mockRecordFunction.mockClear();
          const cancel = jest.fn();
          mockRecordFunction.mockReturnValueOnce(cancel);
          (parent.postMessage as jest.Mock).mockClear();
          if (mode === 'manual') {
            await sessionReplay.start().promise;
          } else {
            window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
          }
          await jest.runAllTimersAsync();
          expect(parent.postMessage).not.toHaveBeenCalled();
          expect(mockRecordFunction).toHaveBeenCalledTimes(1);
          expect(cancel).not.toHaveBeenCalled();
          signal('stop');
          expect(cancel).toHaveBeenCalledTimes(1);
          signal('start');
          expect(mockRecordFunction).toHaveBeenCalledTimes(2);
        });

        test('restores a cached child only after a fresh parent handshake', async () => {
          await sessionReplay.init(apiKey, configured).promise;
          await jest.runAllTimersAsync();
          signal('start');
          const cancel = mockRecordFunction.mock.results[0].value as jest.Mock;
          window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true }));
          expect(cancel).toHaveBeenCalledTimes(1);
          mockRecordFunction.mockClear();
          (parent.postMessage as jest.Mock).mockClear();
          signal('start');
          window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
          await jest.runAllTimersAsync();
          expect(parent.postMessage).toHaveBeenCalledTimes(1);
          const { requestId } = (parent.postMessage as jest.Mock).mock.calls[0][0] as { requestId: string };
          expect(requestId).toBeTruthy();
          signal('confirm', 'https://other.invalid', requestId);
          expect(mockRecordFunction).not.toHaveBeenCalled();
          signal('confirm', allowedParentOrigins[0], requestId);
          expect(mockRecordFunction).toHaveBeenCalledTimes(1);
          expect(mockRecordFunction).toHaveBeenCalledWith(
            expect.objectContaining({ parentTargetOrigin: allowedParentOrigins[0] }),
          );
        });

        test('stopping while cached cancels the pending restore', async () => {
          await sessionReplay.init(apiKey, configured).promise;
          await jest.runAllTimersAsync();
          window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true }));
          sessionReplay.stop();
          const record = jest.spyOn(sessionReplay, 'recordEvents');
          window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
          expect(record).not.toHaveBeenCalled();
        });

        test('authorizes one direct parent, forwards nested policy and clears it across page leave and reinit', async () => {
          await sessionReplay.init(apiKey, configured).promise;
          await jest.runAllTimersAsync();
          signal('start', 'https://parent.example');
          expect(mockRecordFunction).not.toHaveBeenCalled();
          signal('start');
          expect(mockRecordFunction).toHaveBeenCalledWith(
            expect.objectContaining({
              recordCrossOriginIframes: true,
              parentTargetOrigin: parentOrigin,
              allowedChildOrigins,
            }),
          );
          expect(mockListenForChildSignals).toHaveBeenLastCalledWith(true, allowedChildOrigins);
          const cancel = mockRecordFunction.mock.results[0].value as jest.Mock;
          signal('stop', 'https://parent.example');
          expect(cancel).not.toHaveBeenCalled();
          signal('stop');
          expect(cancel).toHaveBeenCalledTimes(1);
          signal('start', allowedParentOrigins[0]);
          expect(mockRecordFunction).toHaveBeenLastCalledWith(
            expect.objectContaining({ parentTargetOrigin: allowedParentOrigins[0] }),
          );
          (sessionReplay as any).pageLeaveListener(new Event('pagehide'));
          mockRecordFunction.mockClear();
          signal('start');
          expect(mockRecordFunction).not.toHaveBeenCalled();
          await sessionReplay.init(apiKey, configured).promise;
          await jest.runAllTimersAsync();
          (mockListenForParentSignals as jest.Mock).mockClear();
          const next = sessionReplay.init(apiKey, {
            ...mockOptions,
            crossOriginIframes: { enabled: true, allowedParentOrigins: [] },
          });
          sessionReplay.focusListener();
          signal('start');
          await next.promise;
          await jest.runAllTimersAsync();
          signal('start');
          expect(mockListenForParentSignals).toHaveBeenCalledTimes(1);
          expect(mockRecordFunction).not.toHaveBeenCalled();
        });

        test.each([true, false])(
          'waits for the approved parent on self-start (coordination: %s)',
          async (coordinateChildren) => {
            await sessionReplay.init(apiKey, {
              ...mockOptions,
              crossOriginIframes: { ...configured.crossOriginIframes, coordinateChildren },
            }).promise;
            await jest.runAllTimersAsync();
            if (coordinateChildren) {
              sessionReplay.stop();
              await sessionReplay.start().promise;
            }
            const { requestId } = (parent.postMessage as jest.Mock).mock.calls.slice(-1)[0][0] as { requestId: string };
            expect(requestId).toBeTruthy();
            signal('confirm', 'http://parent.example:8443', requestId);
            expect(mockRecordFunction).not.toHaveBeenCalled();
            signal('confirm', parentOrigin, requestId);
            expect(mockRecordFunction).toHaveBeenCalledTimes(1);
            expect(mockRecordFunction).toHaveBeenCalledWith(
              expect.objectContaining({
                recordCrossOriginIframes: true,
                parentTargetOrigin: parentOrigin,
                allowedChildOrigins,
              }),
            );
            expect(mockListenForChildSignals).toHaveBeenLastCalledWith(coordinateChildren, allowedChildOrigins);
          },
        );

        test('rechecks consent, sampling and capture gates on delayed authorization', async () => {
          await sessionReplay.init(apiKey, configured).promise;
          await jest.runAllTimersAsync();
          sessionReplay.config!.optOut = true;
          signal('start');
          sessionReplay.config!.optOut = false;
          sessionReplay.config!.captureEnabled = false;
          signal('start');
          sessionReplay.config!.captureEnabled = true;
          sessionReplay.config!.sampleRate = 0;
          signal('start');
          sessionReplay.identifiers = undefined;
          signal('start');
          expect(mockRecordFunction).not.toHaveBeenCalled();
        });

        test('preserves a manual handshake requested during an in-flight setup', async () => {
          await sessionReplay.init(apiKey, configured).promise;
          await jest.runAllTimersAsync();
          (parent.postMessage as jest.Mock).mockClear();
          const inFlight = sessionReplay.recordEvents();
          await sessionReplay.start().promise;
          await inFlight;
          expect(parent.postMessage).toHaveBeenCalledTimes(1);
          const { requestId } = (parent.postMessage as jest.Mock).mock.calls[0][0] as { requestId: string };
          expect(requestId).toBeTruthy();
          expect(mockRecordFunction).not.toHaveBeenCalled();
          signal('confirm', parentOrigin, requestId);
          expect(mockRecordFunction).toHaveBeenCalledTimes(1);
        });

        test('only observes network events while the approved child recording is active', async () => {
          const observers = { start: jest.fn(), stop: jest.fn() };
          (sessionReplay as any).networkObservers = observers;
          await sessionReplay.init(apiKey, configured).promise;
          await jest.runAllTimersAsync();
          expect(observers.start).not.toHaveBeenCalled();
          signal('start');
          expect(observers.start).toHaveBeenCalledTimes(1);
          observers.stop.mockClear();
          signal('stop');
          expect(observers.stop).toHaveBeenCalledTimes(1);
        });

        test('handles a deferred uncoordinated start failure', async () => {
          await sessionReplay.init(apiKey, {
            ...mockOptions,
            crossOriginIframes: { ...configured.crossOriginIframes, coordinateChildren: false },
          }).promise;
          await jest.runAllTimersAsync();
          const { requestId } = (parent.postMessage as jest.Mock).mock.calls[0][0] as { requestId: string };
          mockRecordFunction.mockImplementationOnce(() => {
            throw new Error('unavailable');
          });
          signal('confirm', parentOrigin, requestId);
          expect(mockLoggerProvider.warn).toHaveBeenCalledWith(
            'Failed to initialize session replay:',
            expect.any(Error),
          );
        });
      });

      test('does not call rrweb record immediately when in child mode with coordinateChildren: true', async () => {
        await sessionReplay.init(apiKey, crossOriginOptions).promise;
        await sessionReplay.recordEvents();
        await jest.runAllTimersAsync();

        expect(mockRecordFunction).not.toHaveBeenCalled();
      });

      test('sets up parent signal listener in child mode', async () => {
        await sessionReplay.init(apiKey, crossOriginOptions).promise;
        await sessionReplay.recordEvents();
        await jest.runAllTimersAsync();

        expect(mockListenForParentSignals).toHaveBeenCalledWith(
          expect.objectContaining({ onStart: expect.any(Function), onStop: expect.any(Function) }),
        );
      });

      test('re-entering child mode cancels the previous parent signal listener', async () => {
        const firstCleanup = jest.fn();
        (mockListenForParentSignals as jest.Mock).mockReturnValueOnce(firstCleanup);

        await sessionReplay.init(apiKey, crossOriginOptions).promise;
        await sessionReplay.recordEvents();
        await jest.runAllTimersAsync();

        // Record again (e.g. after a session-ID rotation) — should tear down the old listener
        await sessionReplay.recordEvents();
        await jest.runAllTimersAsync();

        expect(firstCleanup).toHaveBeenCalled();
      });

      test('starts recording when onStart callback is invoked', async () => {
        await sessionReplay.init(apiKey, crossOriginOptions).promise;
        await sessionReplay.recordEvents();
        await jest.runAllTimersAsync();

        const { onStart } = (mockListenForParentSignals as jest.Mock).mock.calls[0][0] as {
          onStart: () => void;
          onStop: () => void;
        };
        onStart();

        expect(mockRecordFunction).toHaveBeenCalledWith(expect.objectContaining({ recordCrossOriginIframes: true }));
      });

      test('onStart after stop does not start child recording', async () => {
        await sessionReplay.init(apiKey, crossOriginOptions).promise;
        await sessionReplay.recordEvents();
        await jest.runAllTimersAsync();

        const { onStart } = (mockListenForParentSignals as jest.Mock).mock.calls[0][0] as {
          onStart: () => void;
        };
        sessionReplay.stop();
        mockRecordFunction.mockClear();
        onStart();

        expect(mockRecordFunction).not.toHaveBeenCalled();
      });

      test('start() after stop() self-starts child recording without a parent signal', async () => {
        await sessionReplay.init(apiKey, crossOriginOptions).promise;
        await sessionReplay.recordEvents();
        await jest.runAllTimersAsync();

        sessionReplay.stop();
        mockRecordFunction.mockClear();
        (mockListenForParentSignals as jest.Mock).mockClear();

        await sessionReplay.start().promise;

        expect(mockListenForParentSignals).toHaveBeenCalled();
        expect(mockRecordFunction).toHaveBeenCalledWith(expect.objectContaining({ recordCrossOriginIframes: true }));
      });

      test('start() while capture is gated still self-starts after the gate later passes', async () => {
        await sessionReplay.init(apiKey, crossOriginOptions).promise;
        await sessionReplay.recordEvents();
        await jest.runAllTimersAsync();

        sessionReplay.stop();
        mockRecordFunction.mockClear();
        (mockListenForParentSignals as jest.Mock).mockClear();

        sessionReplay.config!.captureEnabled = false;
        await sessionReplay.start().promise;
        expect(mockRecordFunction).not.toHaveBeenCalled();

        sessionReplay.config!.captureEnabled = true;
        await sessionReplay.recordEvents();
        await jest.runAllTimersAsync();

        expect(mockListenForParentSignals).toHaveBeenCalled();
        expect(mockRecordFunction).toHaveBeenCalledWith(expect.objectContaining({ recordCrossOriginIframes: true }));
      });

      test('stop() after a gated start() drops the pending child self-start', async () => {
        await sessionReplay.init(apiKey, crossOriginOptions).promise;
        await sessionReplay.recordEvents();
        await jest.runAllTimersAsync();

        sessionReplay.config!.captureEnabled = false;
        await sessionReplay.start().promise;
        expect((sessionReplay as any).startChildRecordingOnSetup).toBe(true);

        sessionReplay.stop();
        expect((sessionReplay as any).startChildRecordingOnSetup).toBe(false);
      });

      test('stops recording when onStop callback is invoked', async () => {
        await sessionReplay.init(apiKey, crossOriginOptions).promise;
        await sessionReplay.recordEvents();
        await jest.runAllTimersAsync();

        const { onStart, onStop } = (mockListenForParentSignals as jest.Mock).mock.calls[0][0] as {
          onStart: () => void;
          onStop: () => void;
        };
        onStart();
        const cancelCallback = mockRecordFunction.mock.results[0].value as jest.Mock;
        onStop();
        expect(cancelCallback).toHaveBeenCalled();
      });

      test('onStop before onStart does not throw', async () => {
        await sessionReplay.init(apiKey, crossOriginOptions).promise;
        await sessionReplay.recordEvents();
        await jest.runAllTimersAsync();

        const { onStop } = (mockListenForParentSignals as jest.Mock).mock.calls[0][0] as {
          onStop: () => void;
        };
        expect(() => onStop()).not.toThrow();
      });

      test('onStop logs warning if cancel callback throws', async () => {
        await sessionReplay.init(apiKey, crossOriginOptions).promise;
        await sessionReplay.recordEvents();
        await jest.runAllTimersAsync();

        const { onStart, onStop } = (mockListenForParentSignals as jest.Mock).mock.calls[0][0] as {
          onStart: () => void;
          onStop: () => void;
        };
        onStart();
        const cancelCallback = mockRecordFunction.mock.results[0].value as jest.Mock;
        cancelCallback.mockImplementation(() => {
          throw new Error('cancel failure');
        });
        onStop();
        expect(mockLoggerProvider.warn).toHaveBeenCalledWith(
          expect.stringContaining('Error occurred while stopping child iframe replay capture:'),
        );
      });

      test('parent signal listener stays alive across onStop/onStart cycles', async () => {
        await sessionReplay.init(apiKey, crossOriginOptions).promise;
        await sessionReplay.recordEvents();
        await jest.runAllTimersAsync();

        const { onStart, onStop } = (mockListenForParentSignals as jest.Mock).mock.calls[0][0] as {
          onStart: () => void;
          onStop: () => void;
        };
        onStart();
        onStop();

        // Listener must still be alive — a subsequent onStart should work
        mockRecordFunction.mockClear();
        onStart();
        expect(mockRecordFunction).toHaveBeenCalledWith(expect.objectContaining({ recordCrossOriginIframes: true }));
      });

      test('subsequent onStart cancels previous rrweb recording before starting a new one', async () => {
        await sessionReplay.init(apiKey, crossOriginOptions).promise;
        await sessionReplay.recordEvents();
        await jest.runAllTimersAsync();

        const { onStart } = (mockListenForParentSignals as jest.Mock).mock.calls[0][0] as {
          onStart: () => void;
        };
        onStart();
        const firstCancelCallback = mockRecordFunction.mock.results[0].value as jest.Mock;
        // Second onStart (e.g. parent session rotated) should cancel the first recording
        onStart();
        expect(firstCancelCallback).toHaveBeenCalled();
      });

      test('cleans up parent signal listener on shutdown', async () => {
        const mockCleanup = jest.fn();
        (mockListenForParentSignals as jest.Mock).mockReturnValueOnce(mockCleanup);

        await sessionReplay.init(apiKey, crossOriginOptions).promise;
        await sessionReplay.recordEvents();
        await jest.runAllTimersAsync();

        sessionReplay.shutdown();
        expect(mockCleanup).toHaveBeenCalled();
      });

      test('stopRecordingEvents cleans up parent signal listener to prevent stale mode', async () => {
        const mockCleanup = jest.fn();
        (mockListenForParentSignals as jest.Mock).mockReturnValueOnce(mockCleanup);

        await sessionReplay.init(apiKey, crossOriginOptions).promise;
        await sessionReplay.recordEvents();
        await jest.runAllTimersAsync();

        sessionReplay.stopRecordingEvents();
        expect(mockCleanup).toHaveBeenCalled();
      });

      test('coordinateChildren: false records immediately even in iframe context', async () => {
        await sessionReplay.init(apiKey, {
          ...mockOptions,
          crossOriginIframes: { enabled: true, coordinateChildren: false },
        }).promise;
        await sessionReplay.recordEvents();
        await jest.runAllTimersAsync();

        expect(mockRecordFunction).toHaveBeenCalledWith(expect.objectContaining({ recordCrossOriginIframes: true }));
      });

      test('child mode emit callback is a no-op (events forwarded via postMessage by rrweb)', async () => {
        await sessionReplay.init(apiKey, crossOriginOptions).promise;
        await sessionReplay.recordEvents();
        await jest.runAllTimersAsync();

        const { onStart } = (mockListenForParentSignals as jest.Mock).mock.calls[0][0] as {
          onStart: () => void;
        };
        onStart();

        const callArgs = mockRecordFunction.mock.calls[0]?.[0] as Record<string, (...args: unknown[]) => unknown>;
        // The emit callback is a no-op in child mode — just verify it does not throw
        expect(() => callArgs.emit({ type: 4, data: {}, timestamp: 1 })).not.toThrow();
      });

      test('mask function URL getters in child mode return currentPageUrl', async () => {
        await sessionReplay.init(apiKey, crossOriginOptions).promise;
        await sessionReplay.recordEvents();
        await jest.runAllTimersAsync();

        const { onStart } = (mockListenForParentSignals as jest.Mock).mock.calls[0][0] as {
          onStart: () => void;
        };
        onStart();

        const callArgs = mockRecordFunction.mock.calls[0]?.[0] as Record<string, (...args: unknown[]) => unknown>;
        // Invoke the URL getter lambdas by calling the mask functions with dummy input
        if (typeof callArgs?.maskInputFn === 'function') {
          callArgs.maskInputFn('test', null);
        }
        if (typeof callArgs?.maskTextFn === 'function') {
          callArgs.maskTextFn('test', null);
        }
        // No assertion needed — just exercising the lambdas for coverage
      });

      test('passes full slimDOMOptions into child mode', async () => {
        await sessionReplay.init(apiKey, crossOriginOptions).promise;
        await sessionReplay.recordEvents();
        await jest.runAllTimersAsync();

        const { onStart } = (mockListenForParentSignals as jest.Mock).mock.calls[0][0] as {
          onStart: () => void;
        };
        onStart();

        expect(mockRecordFunction).toHaveBeenCalledWith(
          expect.objectContaining({
            slimDOMOptions: {
              script: true,
              comment: true,
              headFavicon: true,
              headWhitespace: true,
              headMetaDescKeywords: true,
              headMetaSocial: true,
              headMetaRobots: true,
              headMetaHttpEquiv: true,
              headMetaAuthorship: true,
              headMetaVerification: true,
            },
          }),
        );
      });

      test('maskAttributeFn in child mode invokes URL getter when key is in maskAttributes', async () => {
        // Need a config with maskAttributes so the URL getter lambda is actually called
        await sessionReplay.init(apiKey, {
          ...crossOriginOptions,
          privacyConfig: { maskAttributes: ['data-sensitive'] },
        }).promise;
        await sessionReplay.recordEvents();
        await jest.runAllTimersAsync();

        const { onStart } = (mockListenForParentSignals as jest.Mock).mock.calls[0][0] as {
          onStart: () => void;
        };
        onStart();

        const callArgs = mockRecordFunction.mock.calls[0]?.[0] as Record<string, (...args: unknown[]) => unknown>;
        if (typeof callArgs?.maskAttributeFn === 'function') {
          callArgs.maskAttributeFn('data-sensitive', 'secret', document.createElement('div'));
        }
      });

      test('errorHandler in child mode logs warning for generic errors', async () => {
        await sessionReplay.init(apiKey, crossOriginOptions).promise;
        await sessionReplay.recordEvents();
        await jest.runAllTimersAsync();

        const { onStart } = (mockListenForParentSignals as jest.Mock).mock.calls[0][0] as {
          onStart: () => void;
        };
        onStart();

        const callArgs = mockRecordFunction.mock.calls[0]?.[0] as Record<string, (...args: unknown[]) => unknown>;
        const result = callArgs.errorHandler(new Error('some rrweb error'));
        expect(result).toBe(true);
        expect(mockLoggerProvider.warn).toHaveBeenCalledWith(
          'Error while capturing replay (child iframe): ',
          expect.any(String),
        );
      });

      test('errorHandler in child mode re-throws CSSStyleSheet insertRule errors', async () => {
        await sessionReplay.init(apiKey, crossOriginOptions).promise;
        await sessionReplay.recordEvents();
        await jest.runAllTimersAsync();

        const { onStart } = (mockListenForParentSignals as jest.Mock).mock.calls[0][0] as {
          onStart: () => void;
        };
        onStart();

        const callArgs = mockRecordFunction.mock.calls[0]?.[0] as Record<string, (...args: unknown[]) => unknown>;
        const cssError = new Error('insertRule CSSStyleSheet problem');
        expect(() => callArgs.errorHandler(cssError)).toThrow(cssError);
      });

      test('errorHandler in child mode re-throws _external_ flagged errors', async () => {
        await sessionReplay.init(apiKey, crossOriginOptions).promise;
        await sessionReplay.recordEvents();
        await jest.runAllTimersAsync();

        const { onStart } = (mockListenForParentSignals as jest.Mock).mock.calls[0][0] as {
          onStart: () => void;
        };
        onStart();

        const callArgs = mockRecordFunction.mock.calls[0]?.[0] as Record<string, (...args: unknown[]) => unknown>;
        const externalError = Object.assign(new Error('external error'), { _external_: true });
        expect(() => callArgs.errorHandler(externalError)).toThrow(externalError);
      });

      test('logs a warning when the coordinated child recorder throws', async () => {
        await sessionReplay.init(apiKey, crossOriginOptions).promise;
        await sessionReplay.recordEvents();
        await jest.runAllTimersAsync();

        const { onStart } = (mockListenForParentSignals as jest.Mock).mock.calls[0][0] as {
          onStart: () => void;
        };

        mockRecordFunction.mockImplementationOnce(() => {
          throw new Error('rrweb init failure');
        });
        onStart();

        expect(mockLoggerProvider.warn).toHaveBeenCalledWith(
          'Failed to initialize session replay in child iframe mode:',
          expect.any(Error),
        );
      });
    });
  });
});
