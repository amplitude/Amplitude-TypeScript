import { AmplitudeReactNative } from '../src/react-native-client';
import { ReactNativeDiagnosticsStorage } from '../src/diagnostics/diagnostics-storage';
import * as core from '@amplitude/analytics-core';
import * as Capture from '../src/amp-capture';
import * as CookieMigration from '../src/cookie-migration';
import {
  Status,
  UserSession,
  Event,
  getAnalyticsConnector,
  getCookieName as getStorageKey,
  RemoteConfigClient,
} from '@amplitude/analytics-core';
import { AppState, Platform } from 'react-native';
import { isWeb } from '../src/utils/platform';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Config from '../src/config';
import * as NetworkChecker from '../src/plugins/network-connectivity-checker';
import { FRUSTRATION_PLUGIN_NAME } from '../src/plugins/frustration-plugin';
import * as joinedConfig from '../src/config/joined-config';
import { useDefaultConfig } from './helpers/default';
import {
  DEFAULT_APPLICATION_BACKGROUNDED_EVENT,
  DEFAULT_APPLICATION_OPENED_EVENT,
  DEFAULT_ELEMENT_INTERACTED_EVENT,
  DEFAULT_ELEMENT_RAGE_CLICKED_EVENT,
  DEFAULT_SCREEN_VIEWED_EVENT,
  DEFAULT_SESSION_END_EVENT,
  DEFAULT_SESSION_START_EVENT,
  SCREEN_NAME,
  TARGET_ACCESSIBILITY_LABEL,
  TARGET_ACTION,
  TARGET_COMPONENT,
  TARGET_ELEMENT,
  TARGET_TEST_ID,
} from '../src/constants';

const mockRemoteConfigClient = {
  subscribe: jest
    .fn()
    .mockImplementation(
      (_configKey: string, _eventType: string, callback: (remoteConfig: any, source: any, lastFetch: Date) => void) => {
        callback(null, 'cache', new Date());
      },
    ),
  unsubscribe: jest.fn(),
  updateConfigs: jest.fn(),
};
let MockedRemoteConfigClient: jest.SpyInstance;
let originalRemoteConfigClient: typeof RemoteConfigClient;

describe('react-native-client', () => {
  const API_KEY = 'API_KEY';
  const USER_ID = 'USER_ID';
  const DEVICE_ID = 'DEVICE_ID';
  const attributionConfig = {
    attribution: {
      disabled: true,
    },
  };
  const expectedRemoteConfigGroup = () =>
    Platform.OS === 'ios' || Platform.OS === 'android' ? Platform.OS : 'browser';
  const expectedRemoteConfigSdkKey = () => `configs.analyticsSDK.${expectedRemoteConfigGroup()}SDK`;

  beforeEach(() => {
    originalRemoteConfigClient = core.RemoteConfigClient;
    MockedRemoteConfigClient = jest.fn().mockImplementation(() => mockRemoteConfigClient);
    Object.defineProperty(core, 'RemoteConfigClient', {
      value: MockedRemoteConfigClient,
      writable: true,
      configurable: true,
    });
  });

  afterEach(async () => {
    jest.clearAllMocks();
    // clean up cookies (web-only — RN has no `document`)
    if (typeof document !== 'undefined') {
      document.cookie = 'AMP_API_KEY=null; expires=-1';
    }
    if (!isWeb()) {
      await AsyncStorage.clear();
    }
    if (MockedRemoteConfigClient) {
      Object.defineProperty(core, 'RemoteConfigClient', {
        value: originalRemoteConfigClient,
        writable: true,
        configurable: true,
      });
    }
  });

  describe('init', () => {
    test('should initialize client', async () => {
      const parseOldCookies = jest.spyOn(CookieMigration, 'parseOldCookies').mockResolvedValueOnce({
        optOut: false,
      });
      const client = new AmplitudeReactNative();
      await client.init(API_KEY, USER_ID, {
        ...attributionConfig,
      }).promise;
      expect(parseOldCookies).toHaveBeenCalledTimes(1);
    });

    test('should initialize without error when apiKey is undefined', async () => {
      const parseOldCookies = jest.spyOn(CookieMigration, 'parseOldCookies').mockResolvedValueOnce({
        optOut: false,
      });
      const client = new AmplitudeReactNative();
      // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
      await client.init(undefined as any, USER_ID, {
        ...attributionConfig,
      }).promise;
      expect(parseOldCookies).toHaveBeenCalledTimes(1);
    });

    test('should read from old cookies config', async () => {
      const parseOldCookies = jest.spyOn(CookieMigration, 'parseOldCookies').mockResolvedValueOnce({
        optOut: false,
        deviceId: DEVICE_ID,
        sessionId: 1,
        lastEventTime: Date.now() - 1000,
      });
      const cookieStorage = new core.MemoryStorage<UserSession>();
      const client = new AmplitudeReactNative();
      await client.init(API_KEY, USER_ID, {
        optOut: false,
        cookieStorage,
        ...attributionConfig,
      }).promise;
      expect(client.getDeviceId()).toBe(DEVICE_ID);
      expect(client.getSessionId()).toBe(1);
      expect(parseOldCookies).toHaveBeenCalledTimes(1);
    });

    test('should call prevent concurrent init executions', async () => {
      const parseOldCookies = jest.spyOn(CookieMigration, 'parseOldCookies').mockResolvedValueOnce({
        optOut: false,
      });
      const useNodeConfig = jest.spyOn(Config, 'useReactNativeConfig');
      const client = new AmplitudeReactNative();
      await Promise.all([
        client.init(API_KEY, USER_ID, {
          ...attributionConfig,
        }).promise,
        client.init(API_KEY, USER_ID, {
          ...attributionConfig,
        }).promise,
        client.init(API_KEY, USER_ID, {
          ...attributionConfig,
        }).promise,
      ]);
      // NOTE: `parseOldCookies` and `useNodeConfig` are only called once despite multiple init calls
      expect(parseOldCookies).toHaveBeenCalledTimes(1);
      expect(useNodeConfig).toHaveBeenCalledTimes(1);
    });

    test('should remove previous app state listener when re-init', async () => {
      jest.spyOn(CookieMigration, 'parseOldCookies').mockResolvedValue({ optOut: false });

      const client = new AmplitudeReactNative();
      await client.init(API_KEY, USER_ID, { ...attributionConfig }).promise;

      const remove = jest.fn();
      (client as any).appStateChangeHandler = { remove };

      await client.init(API_KEY, USER_ID, { ...attributionConfig }).promise;
      expect(remove).toHaveBeenCalledTimes(1);
    });

    test('should read from new cookies config', async () => {
      const parseOldCookies = jest.spyOn(CookieMigration, 'parseOldCookies').mockResolvedValueOnce({
        optOut: false,
      });
      const cookieStorage = new core.MemoryStorage<UserSession>();
      jest.spyOn(cookieStorage, 'set').mockResolvedValue();
      jest.spyOn(cookieStorage, 'get').mockResolvedValue({
        sessionId: 1,
        deviceId: DEVICE_ID,
        optOut: false,
      });
      const client = new AmplitudeReactNative();
      await client.init(API_KEY, USER_ID, {
        optOut: true,
        cookieStorage,
        ...attributionConfig,
      }).promise;
      expect(client.getDeviceId()).toBe(DEVICE_ID);
      expect(client.getSessionId()).not.toBe(1);
      expect(parseOldCookies).toHaveBeenCalledTimes(1);
    });

    test('should track attributions', async () => {
      const parseOldCookies = jest.spyOn(CookieMigration, 'parseOldCookies').mockResolvedValueOnce({
        optOut: false,
      });
      const client = new AmplitudeReactNative();
      const runAttributionStrategy = jest
        .spyOn(client, 'runAttributionStrategy')
        .mockReturnValueOnce(Promise.resolve(undefined));
      await client.init(API_KEY, USER_ID).promise;
      expect(parseOldCookies).toHaveBeenCalledTimes(1);
      expect(runAttributionStrategy).toHaveBeenCalledTimes(1);
    });

    test('should track attributions with config', async () => {
      const parseOldCookies = jest.spyOn(CookieMigration, 'parseOldCookies').mockResolvedValueOnce({
        optOut: false,
      });
      const client = new AmplitudeReactNative();
      const runAttributionStrategy = jest
        .spyOn(client, 'runAttributionStrategy')
        .mockReturnValueOnce(Promise.resolve(undefined));
      await client.init(API_KEY, USER_ID, {
        attribution: {
          excludeReferrers: [],
          initialEmptyValue: '',
        },
      }).promise;
      expect(parseOldCookies).toHaveBeenCalledTimes(1);
      expect(runAttributionStrategy).toHaveBeenCalledTimes(1);
    });

    test('should set user id and device id in analytics connector', async () => {
      const cookieStorage = new core.MemoryStorage<UserSession>();
      jest.spyOn(cookieStorage, 'set').mockResolvedValue();
      jest.spyOn(cookieStorage, 'get').mockResolvedValueOnce(undefined).mockResolvedValue({
        sessionId: 1,
        deviceId: DEVICE_ID,
        optOut: false,
      });
      const client = new AmplitudeReactNative();
      await client.init(API_KEY, USER_ID, {
        optOut: true,
        cookieStorage,
        ...attributionConfig,
      }).promise;
      expect(client.getDeviceId()).toBe(DEVICE_ID);
      expect(client.getUserId()).toBe(USER_ID);
      const identity = getAnalyticsConnector().identityStore.getIdentity();
      expect(identity.deviceId).toBe(DEVICE_ID);
      expect(identity.userId).toBe(USER_ID);
    });

    test('should use the configured analytics connector instance for identity and events', async () => {
      const instanceName = 'custom-instance';
      const client = new AmplitudeReactNative();
      await client.init(API_KEY, USER_ID, {
        deviceId: DEVICE_ID,
        instanceName,
        optOut: false,
        ...attributionConfig,
      }).promise;

      const connector = getAnalyticsConnector(instanceName);
      expect(connector.identityStore.getIdentity()).toMatchObject({
        deviceId: DEVICE_ID,
        userId: USER_ID,
      });

      client.setUserId('updated-user-id');
      client.setDeviceId('updated-device-id');
      expect(connector.identityStore.getIdentity()).toMatchObject({
        deviceId: 'updated-device-id',
        userId: 'updated-user-id',
      });

      const track = jest.spyOn(client, 'track').mockReturnValueOnce({
        promise: Promise.resolve({
          code: 200,
          message: '',
          event: { event_type: 'experiment-event' },
        }),
      });
      connector.eventBridge.logEvent({
        eventType: 'experiment-event',
        eventProperties: { source: 'experiment' },
      });

      expect(track).toHaveBeenCalledWith('experiment-event', { source: 'experiment' });
    });

    test('should normalize an empty analytics connector instance name', async () => {
      const client = new AmplitudeReactNative();
      await client.init(API_KEY, USER_ID, {
        deviceId: DEVICE_ID,
        instanceName: '',
        optOut: false,
        ...attributionConfig,
      }).promise;

      const connector = getAnalyticsConnector();
      expect(connector.identityStore.getIdentity()).toMatchObject({
        deviceId: DEVICE_ID,
        userId: USER_ID,
      });

      const track = jest.spyOn(client, 'track').mockReturnValueOnce({
        promise: Promise.resolve({
          code: 200,
          message: '',
          event: { event_type: 'experiment-event' },
        }),
      });
      connector.eventBridge.logEvent({
        eventType: 'experiment-event',
        eventProperties: { source: 'experiment' },
      });

      expect(track).toHaveBeenCalledWith('experiment-event', { source: 'experiment' });
    });

    test('should set up event bridge and track events', async () => {
      const client = new AmplitudeReactNative();
      await client.init(API_KEY, USER_ID, {
        optOut: false,
        ...attributionConfig,
      }).promise;
      const track = jest.spyOn(client, 'track').mockReturnValueOnce({
        promise: Promise.resolve({
          code: 200,
          message: '',
          event: {
            event_type: 'event_type',
          },
        }),
      });
      getAnalyticsConnector().eventBridge.logEvent({
        eventType: 'event_type',
        eventProperties: {
          k: 'v',
        },
      });
      expect(track).toHaveBeenCalledTimes(1);
    });

    test('should not use remote config by default', async () => {
      jest.spyOn(CookieMigration, 'parseOldCookies').mockResolvedValueOnce({
        optOut: false,
      });
      const client = new AmplitudeReactNative();
      await client.init(API_KEY, USER_ID, {
        ...attributionConfig,
      }).promise;
      expect(MockedRemoteConfigClient).not.toHaveBeenCalled();
    });

    test('should use remote config when remoteConfig.fetchRemoteConfig is true', async () => {
      jest.spyOn(CookieMigration, 'parseOldCookies').mockResolvedValueOnce({
        optOut: false,
      });
      const client = new AmplitudeReactNative();
      await client.init(API_KEY, USER_ID, {
        remoteConfig: { fetchRemoteConfig: true },
        ...attributionConfig,
      }).promise;
      expect(MockedRemoteConfigClient).toHaveBeenCalledTimes(1);
      const diagnosticsKey = `configs.diagnostics.${expectedRemoteConfigGroup()}SDK`;
      expect(mockRemoteConfigClient.subscribe).toHaveBeenCalledWith(
        diagnosticsKey,
        { timeout: 1000 },
        expect.any(Function),
      );
      expect(mockRemoteConfigClient.subscribe).toHaveBeenCalledWith(
        expectedRemoteConfigSdkKey(),
        'all',
        expect.any(Function),
      );
    });

    test('should NOT use remote config when remoteConfig.fetchRemoteConfig is false', async () => {
      jest.spyOn(CookieMigration, 'parseOldCookies').mockResolvedValueOnce({
        optOut: false,
      });
      const client = new AmplitudeReactNative();
      await client.init(API_KEY, USER_ID, {
        remoteConfig: { fetchRemoteConfig: false },
        ...attributionConfig,
      }).promise;
      expect(MockedRemoteConfigClient).not.toHaveBeenCalled();
    });

    test('should pass remoteConfig.serverUrl to RemoteConfigClient when provided', async () => {
      jest.spyOn(CookieMigration, 'parseOldCookies').mockResolvedValueOnce({
        optOut: false,
      });
      const customServerUrl = 'https://my-proxy.com/remote-config';
      const client = new AmplitudeReactNative();
      await client.init(API_KEY, USER_ID, {
        remoteConfig: {
          fetchRemoteConfig: true,
          serverUrl: customServerUrl,
        },
        ...attributionConfig,
      }).promise;

      expect(MockedRemoteConfigClient).toHaveBeenCalledWith(
        API_KEY,
        expect.anything(),
        'US',
        customServerUrl,
        undefined,
        expectedRemoteConfigGroup(),
        undefined,
      );
    });

    test('should share the same loggerProvider between RemoteConfigClient and final config', async () => {
      jest.spyOn(CookieMigration, 'parseOldCookies').mockResolvedValueOnce({
        optOut: false,
      });
      const client = new AmplitudeReactNative();
      await client.init(API_KEY, USER_ID, {
        remoteConfig: { fetchRemoteConfig: true },
        ...attributionConfig,
      }).promise;

      expect(MockedRemoteConfigClient).toHaveBeenCalledWith(
        API_KEY,
        client.config.loggerProvider,
        'US',
        undefined,
        undefined,
        expectedRemoteConfigGroup(),
        undefined,
      );
    });

    test('should request the android remote config group on android', async () => {
      jest.spyOn(CookieMigration, 'parseOldCookies').mockResolvedValueOnce({
        optOut: false,
      });
      const originalPlatformOS = Platform.OS;
      Platform.OS = 'android';

      try {
        const client = new AmplitudeReactNative();
        await client.init(API_KEY, USER_ID, {
          remoteConfig: { fetchRemoteConfig: true },
          ...attributionConfig,
        }).promise;

        expect(MockedRemoteConfigClient).toHaveBeenCalledWith(
          API_KEY,
          expect.anything(),
          'US',
          undefined,
          undefined,
          'android',
          undefined,
        );
        expect(mockRemoteConfigClient.subscribe).toHaveBeenCalledWith(
          'configs.analyticsSDK.androidSDK',
          'all',
          expect.any(Function),
        );
      } finally {
        Platform.OS = originalPlatformOS;
      }
    });

    test.each([
      {
        platformOS: 'ios',
        expectedQuery: 'config_group=ios',
      },
      {
        platformOS: 'android',
        expectedQuery: 'config_group=android',
      },
    ] as const)(
      'should fetch remote config with $expectedQuery when Platform.OS is $platformOS',
      async ({ platformOS, expectedQuery }) => {
        Object.defineProperty(core, 'RemoteConfigClient', {
          value: originalRemoteConfigClient,
          writable: true,
          configurable: true,
        });
        jest.spyOn(CookieMigration, 'parseOldCookies').mockResolvedValueOnce({
          optOut: false,
        });

        const originalPlatformOS = Platform.OS;
        Platform.OS = platformOS;
        const originalFetch = global.fetch;
        const fetchMock = jest.fn().mockResolvedValue({
          ok: true,
          status: 200,
          json: async () => ({ configs: {} }),
          text: async () => '{}',
        });
        global.fetch = fetchMock as typeof fetch;

        const customServerUrl = 'https://remote-config.test/config';
        const client = new AmplitudeReactNative();
        try {
          await client.init(API_KEY, USER_ID, {
            remoteConfig: {
              fetchRemoteConfig: true,
              serverUrl: customServerUrl,
            },
            ...attributionConfig,
          }).promise;

          expect(fetchMock).toHaveBeenCalled();
          const requestedUrl = String(fetchMock.mock.calls[0]?.[0]);
          expect(requestedUrl).toBe(`${customServerUrl}/${encodeURIComponent(API_KEY)}?${expectedQuery}`);
          expect(fetchMock.mock.calls[0]?.[1]).toEqual(
            expect.objectContaining({
              method: 'GET',
            }),
          );
        } finally {
          client.shutdown();
          Platform.OS = originalPlatformOS;
          global.fetch = originalFetch;
        }
      },
    );

    test('should call updateReactNativeConfigWithRemoteConfig when remoteConfig is not null', async () => {
      jest.spyOn(CookieMigration, 'parseOldCookies').mockResolvedValueOnce({
        optOut: false,
      });
      const mockAnalyticsRemoteConfig = {
        autocapture: {
          sessions: true,
        },
      };
      const mockRemoteConfigClientWithData = {
        subscribe: jest
          .fn()
          .mockImplementation(
            (
              configKey: string,
              _eventType: string,
              callback: (remoteConfig: any, source: any, lastFetch: Date) => void,
            ) => {
              callback(
                configKey === expectedRemoteConfigSdkKey() ? mockAnalyticsRemoteConfig : null,
                'cache',
                new Date(),
              );
            },
          ),
        unsubscribe: jest.fn(),
        updateConfigs: jest.fn(),
      };

      MockedRemoteConfigClient = jest.fn().mockImplementation(() => mockRemoteConfigClientWithData);
      Object.defineProperty(core, 'RemoteConfigClient', {
        value: MockedRemoteConfigClient,
        writable: true,
        configurable: true,
      });

      const updateReactNativeConfigSpy = jest.spyOn(joinedConfig, 'updateReactNativeConfigWithRemoteConfig');

      const client = new AmplitudeReactNative();
      await client.init(API_KEY, USER_ID, {
        remoteConfig: { fetchRemoteConfig: true },
        ...attributionConfig,
      }).promise;

      expect(updateReactNativeConfigSpy).toHaveBeenCalledTimes(1);
      expect(updateReactNativeConfigSpy).toHaveBeenCalledWith(mockAnalyticsRemoteConfig, expect.any(Object));

      updateReactNativeConfigSpy.mockRestore();
    });

    test('should pass custom remote config storage when storageProvider is provided', async () => {
      jest.spyOn(CookieMigration, 'parseOldCookies').mockResolvedValueOnce({
        optOut: false,
      });
      const storageProvider = {
        isEnabled: async () => true,
        get: async () => undefined,
        set: async () => undefined,
        remove: async () => undefined,
        reset: async () => undefined,
        getRaw: async () => undefined,
      };
      const client = new AmplitudeReactNative();
      await client.init(API_KEY, USER_ID, {
        remoteConfig: { fetchRemoteConfig: true },
        storageProvider,
        ...attributionConfig,
      }).promise;

      expect(MockedRemoteConfigClient).toHaveBeenCalledWith(
        API_KEY,
        expect.anything(),
        'US',
        undefined,
        undefined,
        expectedRemoteConfigGroup(),
        expect.objectContaining({
          fetchConfig: expect.any(Function),
          setConfig: expect.any(Function),
        }),
      );
    });

    test('should fetch and persist remote config through storageProvider', async () => {
      jest.spyOn(CookieMigration, 'parseOldCookies').mockResolvedValueOnce({
        optOut: false,
      });
      let stored: unknown = undefined;
      const storageProvider = {
        isEnabled: async () => true,
        get: jest.fn(async () => stored as core.StorageData | Event[] | undefined),
        set: jest.fn(async (_key: string, value: core.StorageData | Event[]) => {
          stored = value;
        }),
        remove: async () => undefined,
        reset: async () => undefined,
        getRaw: async () => undefined,
      };
      const client = new AmplitudeReactNative();
      await client.init(API_KEY, USER_ID, {
        remoteConfig: { fetchRemoteConfig: true },
        storageProvider,
        ...attributionConfig,
      }).promise;

      const remoteConfigStorage = MockedRemoteConfigClient.mock.calls[0][6] as {
        fetchConfig: () => Promise<{ remoteConfig: unknown; lastFetch: Date }>;
        setConfig: (config: { remoteConfig: unknown; lastFetch: Date }) => Promise<boolean>;
      };

      stored = undefined;
      const emptyResult = await remoteConfigStorage.fetchConfig();
      expect(emptyResult.remoteConfig).toBeNull();
      expect(emptyResult.lastFetch).toBeInstanceOf(Date);

      stored = [{ event_type: 'queued' } as Event];
      const arrayResult = await remoteConfigStorage.fetchConfig();
      expect(arrayResult.remoteConfig).toBeNull();

      stored = 'not-an-object';
      const invalidResult = await remoteConfigStorage.fetchConfig();
      expect(invalidResult.remoteConfig).toBeNull();

      stored = {};
      const missingFieldsResult = await remoteConfigStorage.fetchConfig();
      expect(missingFieldsResult.remoteConfig).toBeNull();
      expect(missingFieldsResult.lastFetch).toBeInstanceOf(Date);

      const lastFetch = new Date('2024-01-02T03:04:05.000Z');
      const remoteConfig = {
        configs: {
          analyticsSDK: {
            reactNativeSDK: {
              autocapture: { sessions: true },
            },
          },
        },
      };
      stored = { remoteConfig, lastFetch };
      const cachedResult = await remoteConfigStorage.fetchConfig();
      expect(cachedResult.remoteConfig).toEqual(remoteConfig);
      expect(cachedResult.lastFetch).toEqual(lastFetch);

      stored = { remoteConfig, lastFetch: lastFetch.toISOString() };
      const stringDateResult = await remoteConfigStorage.fetchConfig();
      expect(stringDateResult.lastFetch).toEqual(lastFetch);

      const nextConfig = { remoteConfig, lastFetch };
      await expect(remoteConfigStorage.setConfig(nextConfig)).resolves.toBe(true);
      expect(storageProvider.set).toHaveBeenCalledWith(`AMP_remote_config_${API_KEY.substring(0, 10)}`, nextConfig);
      expect(stored).toEqual(nextConfig);
    });
  });

  if (isWeb()) {
    describe('trackCampaign', () => {
      test('should track campaign', async () => {
        const client = new AmplitudeReactNative();
        const track = jest.spyOn(client, 'track').mockReturnValueOnce({
          promise: Promise.resolve({
            code: 200,
            message: '',
            event: {
              event_type: 'event_type',
            },
          }),
        });
        await client.init(API_KEY, USER_ID, {
          attribution: {
            disabled: false,
          },
        }).promise;
        const result = await client.runAttributionStrategy();
        expect(result).toBe(undefined);
        expect(track).toHaveBeenCalledTimes(1);
      });
    });
  }

  describe('network connectivity checker plugin', () => {
    const NETWORK_CHECKER_PLUGIN_NAME = '@amplitude/plugin-network-checker-react-native';

    let installSpy: jest.SpyInstance;
    let client: AmplitudeReactNative;
    let addSpy: jest.SpyInstance;

    beforeEach(() => {
      jest.spyOn(CookieMigration, 'parseOldCookies').mockResolvedValueOnce({ optOut: false });
      installSpy = jest.spyOn(NetworkChecker, 'networkConnectivityCheckerPlugin');
      client = new AmplitudeReactNative();
      addSpy = jest.spyOn(client, 'add');
    });

    afterEach(() => {
      installSpy.mockRestore();
    });

    test('should install the network connectivity checker by default', async () => {
      await client.init(API_KEY, USER_ID, { ...attributionConfig }).promise;
      expect(installSpy).toHaveBeenCalledTimes(1);
      // Assert it actually lands in the timeline under the expected name.
      expect(addSpy).toHaveBeenCalledWith(expect.objectContaining({ name: NETWORK_CHECKER_PLUGIN_NAME }));
    });

    test('should not install the network connectivity checker when offline is OfflineDisabled', async () => {
      await client.init(API_KEY, USER_ID, {
        ...attributionConfig,
        offline: core.OfflineDisabled,
      }).promise;
      expect(installSpy).not.toHaveBeenCalled();
      // And it never reaches the timeline.
      expect(addSpy).not.toHaveBeenCalledWith(expect.objectContaining({ name: NETWORK_CHECKER_PLUGIN_NAME }));
    });
  });

  describe('getUserId', () => {
    test('should get user id', async () => {
      const client = new AmplitudeReactNative();
      await client.init(API_KEY, USER_ID, {
        ...attributionConfig,
      }).promise;
      expect(client.getUserId()).toBe(USER_ID);
    });

    test('should handle undefined config', async () => {
      const client = new AmplitudeReactNative();
      expect(client.getUserId()).toBe(undefined);
    });
  });

  describe('setUserId', () => {
    test('should set user id', async () => {
      const client = new AmplitudeReactNative();
      await client.init(API_KEY, undefined, {
        ...attributionConfig,
      }).promise;
      expect(client.getUserId()).toBe(undefined);
      client.setUserId(USER_ID);
      expect(client.getUserId()).toBe(USER_ID);
    });

    test('should defer set user id', () => {
      return new Promise<void>((resolve) => {
        const client = new AmplitudeReactNative();
        void client
          .init(API_KEY, undefined, {
            ...attributionConfig,
          })
          .promise.then(() => {
            expect(client.getUserId()).toBe('user@amplitude.com');
            resolve();
          });
        client.setUserId('user@amplitude.com');
      });
    });
  });

  describe('getDeviceId', () => {
    test('should get device id', async () => {
      const client = new AmplitudeReactNative();
      await client.init(API_KEY, undefined, {
        deviceId: DEVICE_ID,
        ...attributionConfig,
      }).promise;
      expect(client.getDeviceId()).toBe(DEVICE_ID);
    });

    test('should handle undefined config', async () => {
      const client = new AmplitudeReactNative();
      expect(client.getDeviceId()).toBe(undefined);
    });
  });

  describe('setDeviceId', () => {
    test('should set device id config', async () => {
      const client = new AmplitudeReactNative();
      await client.init(API_KEY, undefined, {
        ...attributionConfig,
      }).promise;
      client.setDeviceId(DEVICE_ID);
      expect(client.getDeviceId()).toBe(DEVICE_ID);
    });

    test('should defer set device id', () => {
      return new Promise<void>((resolve) => {
        const client = new AmplitudeReactNative();
        void client
          .init(API_KEY, undefined, {
            ...attributionConfig,
          })
          .promise.then(() => {
            expect(client.getDeviceId()).toBe('asdfg');
            resolve();
          });
        client.setDeviceId('asdfg');
      });
    });
  });

  describe('reset', () => {
    test('should reset user id and generate new device id config', async () => {
      const client = new AmplitudeReactNative();
      await client.init(API_KEY).promise;
      client.setUserId(USER_ID);
      client.setDeviceId(DEVICE_ID);
      expect(client.getUserId()).toBe(USER_ID);
      expect(client.getDeviceId()).toBe(DEVICE_ID);
      client.reset();
      expect(client.getUserId()).toBe(undefined);
      expect(client.getDeviceId()).not.toBe(DEVICE_ID);
    }, 10000);
  });

  describe('getSessionId', () => {
    test('should get session id', async () => {
      const client = new AmplitudeReactNative();
      await client.init(API_KEY, undefined, {
        sessionId: 1,
        ...attributionConfig,
      }).promise;
      expect(client.getSessionId()).toBe(1);
    });

    test('should handle undefined config', async () => {
      const client = new AmplitudeReactNative();
      expect(client.getSessionId()).toBe(undefined);
    });
  });

  describe('setSessionId', () => {
    test('should set session id', async () => {
      const client = new AmplitudeReactNative();
      await client.init(API_KEY, undefined, {
        ...attributionConfig,
      }).promise;
      client.setSessionId(1);
      expect(client.getSessionId()).toBe(1);
    });

    test('should defer set session id', () => {
      return new Promise<void>((resolve) => {
        const client = new AmplitudeReactNative();
        void client
          .init(API_KEY, undefined, {
            ...attributionConfig,
          })
          .promise.then(() => {
            expect(client.getSessionId()).toBe(1);
            resolve();
          });
        client.setSessionId(1);
      });
    });
  });

  describe('setOptOut', () => {
    test('should set opt out', async () => {
      const client = new AmplitudeReactNative();
      await client.init(API_KEY, undefined, {
        ...attributionConfig,
      }).promise;
      client.setOptOut(true);
      expect(client.config.optOut).toBe(true);
    });
  });

  describe('upload compression', () => {
    const customServerUrl = 'https://analytics.example.com/upload';
    const defaultServerUrl = 'https://api2.amplitude.com/2/httpapi';
    const value = '購入 🛒';
    const originalFetch = global.fetch;
    const originalXhr = global.XMLHttpRequest;
    const originalPlatform = Platform.OS;
    let client: AmplitudeReactNative;

    class NativeXhrMock {
      setTrackingName() {
        return this;
      }
    }

    class ReplacementXhr extends NativeXhrMock {
      send = jest.fn();
    }

    beforeEach(() => {
      client = new AmplitudeReactNative();
      global.XMLHttpRequest = NativeXhrMock as unknown as typeof XMLHttpRequest;
      jest.spyOn(core.DiagnosticsClient.prototype, 'initializeFlushInterval').mockResolvedValue(undefined);
    });

    afterEach(() => {
      client.shutdown();
      global.fetch = originalFetch;
      global.XMLHttpRequest = originalXhr;
      Platform.OS = originalPlatform;
    });

    test.each([
      ['iOS default endpoint', 'ios', defaultServerUrl, undefined, true, true, NativeXhrMock],
      ['Android default endpoint', 'android', defaultServerUrl, undefined, true, true, NativeXhrMock],
      ['custom endpoint by default', 'ios', customServerUrl, undefined, true, false, NativeXhrMock],
      ['custom endpoint with opt-in', 'ios', customServerUrl, true, true, true, NativeXhrMock],
      ['React Native Web', 'web', defaultServerUrl, undefined, true, false, NativeXhrMock],
      ['replacement fetch', 'ios', defaultServerUrl, undefined, false, false, NativeXhrMock],
      ['replacement XHR', 'ios', defaultServerUrl, undefined, true, false, ReplacementXhr],
    ] as const)('uses the expected encoding for %s', async (_, platform, serverUrl, optIn, polyfill, gzip, xhr) => {
      Platform.OS = platform;
      global.XMLHttpRequest = xhr as unknown as typeof XMLHttpRequest;
      const fetchMock = jest.fn().mockResolvedValue({ status: 200, text: async () => '{"code":200}' });
      global.fetch = Object.assign(fetchMock, { polyfill }) as typeof fetch;
      await client.init(API_KEY, undefined, {
        ...attributionConfig,
        flushIntervalMillis: 0,
        serverUrl: serverUrl === defaultServerUrl ? undefined : serverUrl,
        enableRequestBodyCompression: optIn,
      }).promise;

      const result = await client.track('upload compression test', { value }).promise;

      expect(result).toMatchObject({ code: 200 });
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(fetchMock).toHaveBeenCalledWith(serverUrl, {
        method: 'POST',
        headers: {
          Accept: '*/*',
          'Content-Type': 'application/json',
          ...(gzip ? { 'Content-Encoding': 'gzip' } : {}),
        },
        body: expect.stringContaining(JSON.stringify(value)),
      });
    });

    test('retries the same JSON without gzip after an unsupported media type response', async () => {
      Platform.OS = 'ios';
      const fetchMock = jest
        .fn<Promise<Response>, [string, RequestInit]>()
        .mockResolvedValueOnce({ status: 415, text: async () => '{"error":"Unsupported encoding"}' } as Response)
        .mockResolvedValueOnce({ status: 200, text: async () => '{"code":200}' } as Response);
      global.fetch = Object.assign(fetchMock, { polyfill: true }) as typeof fetch;
      await client.init(API_KEY, undefined, {
        ...attributionConfig,
        flushIntervalMillis: 0,
        serverUrl: customServerUrl,
        enableRequestBodyCompression: true,
      }).promise;

      const result = await client.track('upload compression test', { value }).promise;

      expect(result).toMatchObject({ code: 200 });
      expect(fetchMock).toHaveBeenCalledTimes(2);
      const [[, compressedRequest], [, plainRequest]] = fetchMock.mock.calls;
      expect(compressedRequest.headers).toMatchObject({ 'Content-Encoding': 'gzip' });
      expect(plainRequest.headers).not.toHaveProperty('Content-Encoding');
      expect(plainRequest.body).toBe(compressedRequest.body);
    });

    test.each([
      [false, 1],
      [true, 2],
    ] as const)('stops after a plain upload returns HTTP 415 (compression enabled: %s)', async (enabled, attempts) => {
      Platform.OS = 'ios';
      const fetchMock = jest.fn().mockResolvedValue({ status: 415, text: async () => 'Unsupported Media Type' });
      global.fetch = Object.assign(fetchMock, { polyfill: true }) as typeof fetch;

      const { transportProvider } = Config.getDefaultConfig();
      const result = await transportProvider.send(customServerUrl, { api_key: API_KEY, events: [] }, enabled);

      expect(fetchMock).toHaveBeenCalledTimes(attempts);
      expect(result).toMatchObject({ statusCode: 415, status: Status.Invalid });
    });
  });

  describe('identify', () => {
    test('should track identify', async () => {
      const send = jest.fn().mockReturnValueOnce({
        status: Status.Success,
        statusCode: 200,
        body: {
          eventsIngested: 1,
          payloadSizeBytes: 1,
          serverUploadTime: 1,
        },
      });
      const client = new AmplitudeReactNative();
      await client.init(API_KEY, undefined, {
        transportProvider: {
          send,
        },
        ...attributionConfig,
      }).promise;
      const identifyObject = new core.Identify();
      const result = await client.identify(identifyObject, { user_id: '123', device_id: '123' }).promise;
      expect(result.code).toEqual(200);
      expect(send).toHaveBeenCalledTimes(1);
    });
  });

  describe('groupIdentify', () => {
    test('should track group identify', async () => {
      const send = jest.fn().mockReturnValueOnce({
        status: Status.Success,
        statusCode: 200,
        body: {
          eventsIngested: 1,
          payloadSizeBytes: 1,
          serverUploadTime: 1,
        },
      });
      const client = new AmplitudeReactNative();
      await client.init(API_KEY, undefined, {
        transportProvider: {
          send,
        },
        ...attributionConfig,
      }).promise;
      const identifyObject = new core.Identify();
      const result = await client.groupIdentify('g', '1', identifyObject).promise;
      expect(result.code).toEqual(200);
      expect(send).toHaveBeenCalledTimes(1);
    });
  });

  describe('revenue', () => {
    test('should track revenue', async () => {
      const send = jest.fn().mockReturnValueOnce({
        status: Status.Success,
        statusCode: 200,
        body: {
          eventsIngested: 1,
          payloadSizeBytes: 1,
          serverUploadTime: 1,
        },
      });
      const client = new AmplitudeReactNative();
      await client.init(API_KEY, undefined, {
        transportProvider: {
          send,
        },
        ...attributionConfig,
      }).promise;
      const revenueObject = new core.Revenue();
      const result = await client.revenue(revenueObject).promise;
      expect(result.code).toEqual(200);
      expect(send).toHaveBeenCalledTimes(1);
    });
  });

  describe('session management', () => {
    class AmplitudeReactNativeTest extends AmplitudeReactNative {
      currentTime: number;

      constructor(currentTime: number) {
        super();
        this.currentTime = currentTime;
      }

      currentTimeMillis(): number {
        return this.currentTime;
      }

      setActive(currentTime: number) {
        this.currentTime = currentTime;
        // eslint-disable-next-line @typescript-eslint/ban-ts-comment
        // @ts-ignore
        this.handleAppStateChange('active');
      }

      setBackground(timestamp: number) {
        this.currentTime = timestamp;
        // eslint-disable-next-line @typescript-eslint/ban-ts-comment
        // @ts-ignore
        this.handleAppStateChange('background');
      }
    }

    const sendResponse = {
      status: Status.Success,
      statusCode: 200,
      body: {
        eventsIngested: 1,
        payloadSizeBytes: 1,
        serverUploadTime: 1,
      },
    };

    const clientOptions = (
      send: any,
      cookieStorage: core.MemoryStorage<UserSession>,
      trackingSessionEvents: boolean,
      sessionId?: number,
    ) => ({
      transportProvider: {
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
        send,
      },
      cookieStorage,
      sessionTimeout: 100,
      sessionId,
      trackingSessionEvents,
      ...attributionConfig,
    });

    test('session restore', async () => {
      const send = jest.fn().mockReturnValue(sendResponse);
      const cookieStorage = new core.MemoryStorage<UserSession>();

      const client1 = new AmplitudeReactNativeTest(950);
      await client1.init(API_KEY, undefined, clientOptions(send, cookieStorage, true)).promise;

      client1.setActive(1000);

      expect(client1.config.sessionId).toEqual(950);
      expect(client1.config.lastEventTime).toEqual(1000);
      expect(client1.config.lastEventId).toEqual(1);

      void client1.track({ event_type: 'event-1', time: 1200 });

      expect(client1.config.sessionId).toEqual(950);
      expect(client1.config.lastEventTime).toEqual(1200);
      expect(client1.config.lastEventId).toEqual(2);

      const client2 = new AmplitudeReactNativeTest(1250);
      await client2.init(API_KEY, undefined, clientOptions(send, cookieStorage, true)).promise;

      expect(client2.config.sessionId).toEqual(950);
      expect(client2.config.lastEventTime).toEqual(1250);
      expect(client2.config.lastEventId).toEqual(2);

      void client2.track({ event_type: 'event-2', time: 1270 });

      expect(client2.config.sessionId).toEqual(950);
      expect(client2.config.lastEventTime).toEqual(1270);
      expect(client2.config.lastEventId).toEqual(3);

      const client3 = new AmplitudeReactNativeTest(1300);
      await client3.init(API_KEY, undefined, clientOptions(send, cookieStorage, true)).promise;

      expect(client3.config.sessionId).toEqual(950);
      expect(client3.config.lastEventTime).toEqual(1300);
      expect(client3.config.lastEventId).toEqual(3);

      client3.setActive(1500);

      expect(client3.config.sessionId).toEqual(1500);
      expect(client3.config.lastEventTime).toEqual(1500);
      expect(client3.config.lastEventId).toEqual(5);
    });

    describe('track session events', () => {
      test('should assign session ids and track session_start/session_end events', async () => {
        const send = jest.fn().mockReturnValue(sendResponse);
        const client = new AmplitudeReactNativeTest(950);
        const cookieStorage = new core.MemoryStorage<UserSession>();
        await cookieStorage.set(getStorageKey(API_KEY), { sessionId: 500, lastEventTime: 850, optOut: false });

        await client.init(API_KEY, undefined, clientOptions(send, cookieStorage, true)).promise;

        void client.track({ event_type: 'event-1', time: 1000 });
        void client.track({ event_type: 'event-2', time: 1050 });
        void client.track({ event_type: 'event-3', time: 1200 });
        void client.track({ event_type: 'event-4', time: 1350 });

        client.setActive(1500);

        void client.track({ event_type: 'event-5', time: 1700 });

        client.setBackground(1730);

        void client.track({ event_type: 'event-6', time: 1750 });
        void client.track({ event_type: 'event-7', time: 2000 });

        client.setActive(2050);

        await client.track({ event_type: 'event-8', time: 2200 }).promise;

        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
        const events = send.mock.calls.flatMap((call) => call[1].events as Event[]);
        expect(events.length).toEqual(18);
        events.forEach((event, i) => expect(event.event_id).toEqual(i + 1));

        expect(events[0].event_type).toEqual('session_end');
        expect(events[0].session_id).toEqual(500);
        expect(events[0].time).toEqual(851);

        expect(events[1].event_type).toEqual('session_start');
        expect(events[1].session_id).toEqual(950);
        expect(events[1].time).toEqual(950);

        expect(events[2].event_type).toEqual('event-1');
        expect(events[2].session_id).toEqual(950);
        expect(events[2].time).toEqual(1000);

        expect(events[3].event_type).toEqual('event-2');
        expect(events[3].session_id).toEqual(950);
        expect(events[3].time).toEqual(1050);

        expect(events[4].event_type).toEqual('session_end');
        expect(events[4].session_id).toEqual(950);
        expect(events[4].time).toEqual(1051);

        expect(events[5].event_type).toEqual('session_start');
        expect(events[5].session_id).toEqual(1200);
        expect(events[5].time).toEqual(1200);

        expect(events[6].event_type).toEqual('event-3');
        expect(events[6].session_id).toEqual(1200);
        expect(events[6].time).toEqual(1200);

        expect(events[7].event_type).toEqual('session_end');
        expect(events[7].session_id).toEqual(1200);
        expect(events[7].time).toEqual(1201);

        expect(events[8].event_type).toEqual('session_start');
        expect(events[8].session_id).toEqual(1350);
        expect(events[8].time).toEqual(1350);

        expect(events[9].event_type).toEqual('event-4');
        expect(events[9].session_id).toEqual(1350);
        expect(events[9].time).toEqual(1350);

        expect(events[10].event_type).toEqual('session_end');
        expect(events[10].session_id).toEqual(1350);
        expect(events[10].time).toEqual(1351);

        expect(events[11].event_type).toEqual('session_start');
        expect(events[11].session_id).toEqual(1500);
        expect(events[11].time).toEqual(1500);

        expect(events[12].event_type).toEqual('event-5');
        expect(events[12].session_id).toEqual(1500);
        expect(events[12].time).toEqual(1700);

        expect(events[13].event_type).toEqual('event-6');
        expect(events[13].session_id).toEqual(1500);
        expect(events[13].time).toEqual(1750);

        expect(events[14].event_type).toEqual('session_end');
        expect(events[14].session_id).toEqual(1500);
        expect(events[14].time).toEqual(1751);

        expect(events[15].event_type).toEqual('session_start');
        expect(events[15].session_id).toEqual(2000);
        expect(events[15].time).toEqual(2000);

        expect(events[16].event_type).toEqual('event-7');
        expect(events[16].session_id).toEqual(2000);
        expect(events[16].time).toEqual(2000);

        expect(events[17].event_type).toEqual('event-8');
        expect(events[17].session_id).toEqual(2000);
        expect(events[17].time).toEqual(2200);
      });

      test('should use explicit session ids and track session_start/session_end events', async () => {
        const send = jest.fn().mockReturnValue(sendResponse);
        const client = new AmplitudeReactNativeTest(950);
        const cookieStorage = new core.MemoryStorage<UserSession>();
        await cookieStorage.set(getStorageKey(API_KEY), { sessionId: 500, lastEventTime: 850, optOut: false });

        await client.init(API_KEY, undefined, clientOptions(send, cookieStorage, true, 1000)).promise;

        void client.track({ event_type: 'event-1', time: 1000 });
        void client.track({ event_type: 'event-2', time: 1050 });

        client.currentTime = 1100;
        client.setSessionId(5000);

        void client.track({ event_type: 'event-3', time: 1200 });
        void client.track({ event_type: 'event-4', time: 1350 });

        client.setActive(1500);

        void client.track({ event_type: 'event-5', time: 1700 });

        client.currentTime = 1720;
        client.setSessionId(5050);

        client.setBackground(1730);

        void client.track({ event_type: 'event-6', time: 1750 });
        void client.track({ event_type: 'event-7', time: 2000 });

        client.setActive(2050);

        await client.track({ event_type: 'event-8', time: 2200 }).promise;

        client.setSessionId(6000);

        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
        const events = send.mock.calls.flatMap((call) => call[1].events as Event[]);
        expect(events.length).toEqual(14);
        events.forEach((event, i) => expect(event.event_id).toEqual(i + 1));

        expect(events[0].event_type).toEqual('session_end');
        expect(events[0].session_id).toEqual(500);
        expect(events[0].time).toEqual(851);

        expect(events[1].event_type).toEqual('session_start');
        expect(events[1].session_id).toEqual(1000);
        expect(events[1].time).toEqual(950);

        expect(events[2].event_type).toEqual('event-1');
        expect(events[2].session_id).toEqual(1000);
        expect(events[2].time).toEqual(1000);

        expect(events[3].event_type).toEqual('event-2');
        expect(events[3].session_id).toEqual(1000);
        expect(events[3].time).toEqual(1050);

        expect(events[4].event_type).toEqual('session_end');
        expect(events[4].session_id).toEqual(1000);
        expect(events[4].time).toEqual(1051);

        expect(events[5].event_type).toEqual('session_start');
        expect(events[5].session_id).toEqual(5000);
        expect(events[5].time).toEqual(1100);

        expect(events[6].event_type).toEqual('event-3');
        expect(events[6].session_id).toEqual(5000);
        expect(events[6].time).toEqual(1200);

        expect(events[7].event_type).toEqual('event-4');
        expect(events[7].session_id).toEqual(5000);
        expect(events[7].time).toEqual(1350);

        expect(events[8].event_type).toEqual('event-5');
        expect(events[8].session_id).toEqual(5000);
        expect(events[8].time).toEqual(1700);

        expect(events[9].event_type).toEqual('session_end');
        expect(events[9].session_id).toEqual(5000);
        expect(events[9].time).toEqual(1701);

        expect(events[10].event_type).toEqual('session_start');
        expect(events[10].session_id).toEqual(5050);
        expect(events[10].time).toEqual(1720);

        expect(events[11].event_type).toEqual('event-6');
        expect(events[11].session_id).toEqual(5050);
        expect(events[11].time).toEqual(1750);

        expect(events[12].event_type).toEqual('event-7');
        expect(events[12].session_id).toEqual(5050);
        expect(events[12].time).toEqual(2000);

        expect(events[13].event_type).toEqual('event-8');
        expect(events[13].session_id).toEqual(5050);
        expect(events[13].time).toEqual(2200);
      });
    });

    describe('do not track session events', () => {
      test('should assign session ids and do not track session_start/session_end events', async () => {
        const send = jest.fn().mockReturnValue(sendResponse);
        const client = new AmplitudeReactNativeTest(950);
        const cookieStorage = new core.MemoryStorage<UserSession>();
        await cookieStorage.set(getStorageKey(API_KEY), { sessionId: 500, lastEventTime: 850, optOut: false });

        await client.init(API_KEY, undefined, clientOptions(send, cookieStorage, false)).promise;

        void client.track({ event_type: 'event-1', time: 1000 });
        void client.track({ event_type: 'event-2', time: 1050 });
        void client.track({ event_type: 'event-3', time: 1200 });
        void client.track({ event_type: 'event-4', time: 1350 });

        client.setActive(1500);

        void client.track({ event_type: 'event-5', time: 1700 });

        client.setBackground(1730);

        void client.track({ event_type: 'event-6', time: 1750 });
        void client.track({ event_type: 'event-7', time: 2000 });

        client.setActive(2050);

        await client.track({ event_type: 'event-8', time: 2200 }).promise;

        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
        const events = send.mock.calls.flatMap((call) => call[1].events as Event[]);
        expect(events.length).toEqual(8);
        events.forEach((event, i) => expect(event.event_id).toEqual(i + 1));

        expect(events[0].event_type).toEqual('event-1');
        expect(events[0].session_id).toEqual(950);
        expect(events[0].time).toEqual(1000);

        expect(events[1].event_type).toEqual('event-2');
        expect(events[1].session_id).toEqual(950);
        expect(events[1].time).toEqual(1050);

        expect(events[2].event_type).toEqual('event-3');
        expect(events[2].session_id).toEqual(1200);
        expect(events[2].time).toEqual(1200);

        expect(events[3].event_type).toEqual('event-4');
        expect(events[3].session_id).toEqual(1350);
        expect(events[3].time).toEqual(1350);

        expect(events[4].event_type).toEqual('event-5');
        expect(events[4].session_id).toEqual(1500);
        expect(events[4].time).toEqual(1700);

        expect(events[5].event_type).toEqual('event-6');
        expect(events[5].session_id).toEqual(1500);
        expect(events[5].time).toEqual(1750);

        expect(events[6].event_type).toEqual('event-7');
        expect(events[6].session_id).toEqual(2000);
        expect(events[6].time).toEqual(2000);

        expect(events[7].event_type).toEqual('event-8');
        expect(events[7].session_id).toEqual(2000);
        expect(events[7].time).toEqual(2200);
      });

      test('should use explicit session ids and do not track session_start/session_end events', async () => {
        const send = jest.fn().mockReturnValue(sendResponse);
        const client = new AmplitudeReactNativeTest(950);
        const cookieStorage = new core.MemoryStorage<UserSession>();
        await cookieStorage.set(getStorageKey(API_KEY), { sessionId: 500, lastEventTime: 850, optOut: false });

        await client.init(API_KEY, undefined, clientOptions(send, cookieStorage, false, 1000)).promise;

        void client.track({ event_type: 'event-1', time: 1000 });
        void client.track({ event_type: 'event-2', time: 1050 });

        client.currentTime = 1100;
        client.setSessionId(5000);

        void client.track({ event_type: 'event-3', time: 1200 });
        void client.track({ event_type: 'event-4', time: 1350 });

        client.setActive(1500);

        void client.track({ event_type: 'event-5', time: 1700 });

        client.currentTime = 1720;
        client.setSessionId(5050);

        client.setBackground(1730);

        void client.track({ event_type: 'event-6', time: 1750 });
        void client.track({ event_type: 'event-7', time: 2000 });

        client.setActive(2050);

        await client.track({ event_type: 'event-8', time: 2200 }).promise;

        client.setSessionId(6000);

        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
        const events = send.mock.calls.flatMap((call) => call[1].events as Event[]);
        expect(events.length).toEqual(8);
        events.forEach((event, i) => expect(event.event_id).toEqual(i + 1));

        expect(events[0].event_type).toEqual('event-1');
        expect(events[0].session_id).toEqual(1000);
        expect(events[0].time).toEqual(1000);

        expect(events[1].event_type).toEqual('event-2');
        expect(events[1].session_id).toEqual(1000);
        expect(events[1].time).toEqual(1050);

        expect(events[2].event_type).toEqual('event-3');
        expect(events[2].session_id).toEqual(5000);
        expect(events[2].time).toEqual(1200);

        expect(events[3].event_type).toEqual('event-4');
        expect(events[3].session_id).toEqual(5000);
        expect(events[3].time).toEqual(1350);

        expect(events[4].event_type).toEqual('event-5');
        expect(events[4].session_id).toEqual(5000);
        expect(events[4].time).toEqual(1700);

        expect(events[5].event_type).toEqual('event-6');
        expect(events[5].session_id).toEqual(5050);
        expect(events[5].time).toEqual(1750);

        expect(events[6].event_type).toEqual('event-7');
        expect(events[6].session_id).toEqual(5050);
        expect(events[6].time).toEqual(2000);

        expect(events[7].event_type).toEqual('event-8');
        expect(events[7].session_id).toEqual(5050);
        expect(events[7].time).toEqual(2200);
      });
    });
  });

  describe('autocapture', () => {
    let client: AmplitudeReactNative;
    let trackSpy: jest.SpyInstance;

    const sendResponse = {
      status: Status.Success,
      statusCode: 200,
      body: {
        eventsIngested: 1,
        payloadSizeBytes: 1,
        serverUploadTime: 1,
      },
    };

    const initOptions = (
      autocapture:
        | boolean
        | {
            sessions?: boolean;
            appLifecycles?: boolean;
            elementInteractions?: boolean;
            frustrationInteractions?: boolean | { rageClick?: boolean; errorClick?: boolean };
          },
    ) => ({
      autocapture,
      transportProvider: {
        send: jest.fn().mockResolvedValue(sendResponse),
      },
      ...attributionConfig,
    });

    describe('sessions', () => {
      beforeEach(() => {
        client = new AmplitudeReactNative();
        trackSpy = jest.spyOn(client, 'track');
      });

      afterEach(() => {
        trackSpy.mockClear();
      });

      describe('should track', () => {
        test('when autocapture is true', async () => {
          await client.init(API_KEY, undefined, initOptions(true)).promise;
          expect(trackSpy).toHaveBeenCalledWith({
            event_type: DEFAULT_SESSION_START_EVENT,
            time: expect.any(Number),
            session_id: expect.any(Number),
          });
          // Force a session change; track() does not start sessions while appState is active
          const nextSessionId = (client.config.sessionId ?? 0) + 1;
          client.setSessionId(nextSessionId);
          expect(trackSpy).toHaveBeenCalledWith({
            event_type: DEFAULT_SESSION_END_EVENT,
            time: expect.any(Number),
            session_id: expect.any(Number),
          });
        });

        test('when autocapture is object and .sessions is true', async () => {
          await client.init(API_KEY, undefined, initOptions({ sessions: true })).promise;
          expect(trackSpy).toHaveBeenCalledWith({
            event_type: DEFAULT_SESSION_START_EVENT,
            time: expect.any(Number),
            session_id: expect.any(Number),
          });
          // Force a session change; track() does not start sessions while appState is active
          const nextSessionId = (client.config.sessionId ?? 0) + 1;
          client.setSessionId(nextSessionId);
          expect(trackSpy).toHaveBeenCalledWith({
            event_type: DEFAULT_SESSION_END_EVENT,
            time: expect.any(Number),
            session_id: expect.any(Number),
          });
        });
      });

      describe('should not track', () => {
        test('when autocapture is false', async () => {
          await client.init(API_KEY, undefined, initOptions(false)).promise;
          expect(trackSpy).not.toHaveBeenCalled();
        });

        test('when autocapture is object and .sessions is false', async () => {
          await client.init(API_KEY, undefined, initOptions({ sessions: false })).promise;
          expect(trackSpy).not.toHaveBeenCalled();
        });
      });
    });

    describe('appLifecycles', () => {
      const originalAppState = AppState.currentState;

      beforeEach(() => {
        client = new AmplitudeReactNative();
        trackSpy = jest.spyOn(client, 'track');
        AppState.currentState = 'active';
      });

      afterEach(() => {
        trackSpy.mockClear();
        AppState.currentState = originalAppState;
      });

      test('should track Application Opened on init when app is already active', async () => {
        await client.init(API_KEY, undefined, initOptions({ appLifecycles: true })).promise;
        expect(trackSpy).toHaveBeenCalledWith('[Amplitude] Application Opened');
      });

      test('should not track Application Opened on init when app is background', async () => {
        AppState.currentState = 'background';
        await client.init(API_KEY, undefined, initOptions({ appLifecycles: true })).promise;
        expect(trackSpy).not.toHaveBeenCalledWith('[Amplitude] Application Opened');
      });

      test('should track appLifecycles when it is enabled', async () => {
        await client.init(API_KEY, undefined, initOptions({ appLifecycles: true })).promise;
        (client as any).handleAppStateChange('background');
        expect(trackSpy).toHaveBeenCalledWith(DEFAULT_APPLICATION_BACKGROUNDED_EVENT);
        (client as any).handleAppStateChange('active');
        expect(trackSpy).toHaveBeenCalledWith(DEFAULT_APPLICATION_OPENED_EVENT);
      });

      test('should track Application Opened after background → inactive → active', async () => {
        await client.init(API_KEY, undefined, initOptions({ appLifecycles: true })).promise;
        trackSpy.mockClear();
        (client as any).handleAppStateChange('background');
        (client as any).handleAppStateChange('inactive');
        (client as any).handleAppStateChange('active');
        expect(trackSpy).toHaveBeenCalledWith(DEFAULT_APPLICATION_BACKGROUNDED_EVENT);
        expect(trackSpy).toHaveBeenCalledWith(DEFAULT_APPLICATION_OPENED_EVENT);
      });

      test('should not track Application Opened on inactive → active without background', async () => {
        await client.init(API_KEY, undefined, initOptions({ appLifecycles: true })).promise;
        // App is typically active after init; simulate iOS overlay (Control Center).
        (client as any).appState = 'active';
        (client as any).wasBackgrounded = false;
        trackSpy.mockClear();

        (client as any).handleAppStateChange('inactive');
        (client as any).handleAppStateChange('active');

        expect(trackSpy).not.toHaveBeenCalledWith(DEFAULT_APPLICATION_BACKGROUNDED_EVENT);
        expect(trackSpy).not.toHaveBeenCalledWith(DEFAULT_APPLICATION_OPENED_EVENT);
      });

      test('should not track Application Opened after re-init when background happened with appLifecycles off', async () => {
        await client.init(API_KEY, undefined, initOptions({ appLifecycles: false })).promise;
        (client as any).handleAppStateChange('background');
        expect(trackSpy).not.toHaveBeenCalledWith(DEFAULT_APPLICATION_BACKGROUNDED_EVENT);

        await client.init(API_KEY, undefined, initOptions({ appLifecycles: true })).promise;
        trackSpy.mockClear();
        (client as any).appState = 'background';
        (client as any).handleAppStateChange('active');

        expect(trackSpy).not.toHaveBeenCalledWith(DEFAULT_APPLICATION_OPENED_EVENT);
      });
    });

    describe('elementInteractions', () => {
      beforeEach(() => {
        client = new AmplitudeReactNative();
        trackSpy = jest.spyOn(client, 'track');
      });

      afterEach(() => {
        trackSpy.mockClear();
        jest.restoreAllMocks();
      });

      test('should subscribe to element interactions after the destination plugin is installed', async () => {
        const add = client.add.bind(client);
        jest.spyOn(client, 'add').mockImplementation((plugin) => {
          if (plugin.name === '@amplitude/plugin-network-checker-react-native') {
            const result = add(plugin);
            return {
              promise: result.promise.then(
                () =>
                  new Promise<void>((resolve) => {
                    setTimeout(() => {
                      Capture.ampCapture(jest.fn(), { testID: 'during-init' })();
                      setTimeout(resolve, 0);
                    }, 0);
                  }),
              ),
            };
          }
          return add(plugin);
        });

        await client.init(API_KEY, undefined, {
          ...initOptions({ elementInteractions: true }),
          flushQueueSize: 1,
        }).promise;

        Capture.ampCapture(jest.fn(), { testID: 'after-init' })();

        const elementInteractionIndexes = trackSpy.mock.calls.reduce<number[]>(
          (indexes, [eventType], index) =>
            eventType === DEFAULT_ELEMENT_INTERACTED_EVENT ? [...indexes, index] : indexes,
          [],
        );
        expect(elementInteractionIndexes).toHaveLength(1);
        expect(trackSpy.mock.calls[elementInteractionIndexes[0]][1]).toEqual(
          expect.objectContaining({
            [TARGET_TEST_ID]: 'after-init',
          }),
        );
        const elementInteractionResult = trackSpy.mock.results[elementInteractionIndexes[0]].value;

        await expect(elementInteractionResult.promise).resolves.toEqual(
          expect.objectContaining({
            code: 200,
          }),
        );
      });

      test('should not track element interactions twice when re-init with elementInteractions', async () => {
        await client.init(API_KEY, undefined, initOptions({ elementInteractions: true })).promise;
        await client.init(API_KEY, undefined, initOptions({ elementInteractions: true })).promise;
        trackSpy.mockClear();

        const properties = {
          accessibilityLabel: 'Button accessibility label',
          testID: 'my-button',
          component: 'ButtonHarness',
          element: 'Button',
          action: 'onPress',
        };
        Capture.ampCapture(jest.fn(), properties)();

        expect(trackSpy).toHaveBeenCalledTimes(1);
        expect(trackSpy).toHaveBeenCalledWith(DEFAULT_ELEMENT_INTERACTED_EVENT, {
          [SCREEN_NAME]: undefined,
          [TARGET_ACCESSIBILITY_LABEL]: 'Button accessibility label',
          [TARGET_ACTION]: 'onPress',
          [TARGET_COMPONENT]: 'ButtonHarness',
          [TARGET_ELEMENT]: 'Button',
          [TARGET_TEST_ID]: 'my-button',
        });
      });

      test('should only use Press actions for rage click detection', async () => {
        await client.init(API_KEY, undefined, initOptions({ elementInteractions: true, frustrationInteractions: true }))
          .promise;
        trackSpy.mockClear();
        jest.useFakeTimers();

        try {
          const pressEvent = { nativeEvent: { pageX: 100, pageY: 100 } };
          for (let i = 0; i < core.DEFAULT_RAGE_CLICK_THRESHOLD; i++) {
            Capture.ampCapture(jest.fn(), { action: 'ChangeText' })(pressEvent);
          }
          jest.advanceTimersByTime(core.DEFAULT_RAGE_CLICK_WINDOW_MS);

          expect(trackSpy).not.toHaveBeenCalledWith(DEFAULT_ELEMENT_RAGE_CLICKED_EVENT, expect.anything());

          for (let i = 0; i < core.DEFAULT_RAGE_CLICK_THRESHOLD; i++) {
            Capture.ampCapture(jest.fn(), { action: 'Press' })(pressEvent);
          }
          jest.advanceTimersByTime(core.DEFAULT_RAGE_CLICK_WINDOW_MS);

          expect(trackSpy).toHaveBeenCalledWith(
            DEFAULT_ELEMENT_RAGE_CLICKED_EVENT,
            expect.anything(),
            expect.objectContaining({ time: expect.any(Number) }),
          );
        } finally {
          jest.useRealTimers();
        }
      });

      test('should track rage click with timing, click count, clicks and element properties', async () => {
        await client.init(API_KEY, undefined, initOptions({ elementInteractions: true, frustrationInteractions: true }))
          .promise;
        trackSpy.mockClear();
        jest.useFakeTimers();
        jest.setSystemTime(new Date('2026-01-01T00:00:00Z'));

        try {
          const start = Date.now();
          const gap = 100;
          const pressEvent = { nativeEvent: { pageX: 100, pageY: 100 } };
          for (let i = 0; i < core.DEFAULT_RAGE_CLICK_THRESHOLD; i++) {
            if (i > 0) {
              jest.advanceTimersByTime(gap);
            }
            Capture.ampCapture(jest.fn(), { action: 'Press', testID: 'rage-button' })(pressEvent);
          }
          jest.advanceTimersByTime(core.DEFAULT_RAGE_CLICK_WINDOW_MS);

          const end = start + gap * (core.DEFAULT_RAGE_CLICK_THRESHOLD - 1);
          expect(trackSpy).toHaveBeenCalledWith(
            DEFAULT_ELEMENT_RAGE_CLICKED_EVENT,
            {
              '[Amplitude] Begin Time': start,
              '[Amplitude] End Time': end,
              '[Amplitude] Duration': end - start,
              '[Amplitude] Click Count': core.DEFAULT_RAGE_CLICK_THRESHOLD,
              '[Amplitude] Clicks': Array.from({ length: core.DEFAULT_RAGE_CLICK_THRESHOLD }, (_, i) => ({
                x: 100,
                y: 100,
                time: start + gap * i,
              })),
              [SCREEN_NAME]: undefined,
              [TARGET_ACCESSIBILITY_LABEL]: undefined,
              [TARGET_ACTION]: 'Press',
              [TARGET_COMPONENT]: undefined,
              [TARGET_ELEMENT]: undefined,
              [TARGET_TEST_ID]: 'rage-button',
            },
            { time: start },
          );
        } finally {
          jest.useRealTimers();
        }
      });

      test('should install the frustration plugin and track rage clicks without elementInteractions', async () => {
        await client.init(API_KEY, undefined, initOptions({ frustrationInteractions: true })).promise;
        expect(client.timeline.plugins.map((plugin) => plugin.name)).toContain(FRUSTRATION_PLUGIN_NAME);
        trackSpy.mockClear();
        jest.useFakeTimers();

        try {
          const pressEvent = { nativeEvent: { pageX: 100, pageY: 100 } };
          for (let i = 0; i < core.DEFAULT_RAGE_CLICK_THRESHOLD; i++) {
            Capture.ampCapture(jest.fn(), { action: 'Press' })(pressEvent);
          }
          jest.advanceTimersByTime(core.DEFAULT_RAGE_CLICK_WINDOW_MS);

          expect(trackSpy).not.toHaveBeenCalledWith(DEFAULT_ELEMENT_INTERACTED_EVENT, expect.anything());
          expect(trackSpy).toHaveBeenCalledWith(
            DEFAULT_ELEMENT_RAGE_CLICKED_EVENT,
            expect.anything(),
            expect.objectContaining({ time: expect.any(Number) }),
          );
        } finally {
          jest.useRealTimers();
        }
      });

      test('should tear down all plugins on shutdown so rage clicks stop being tracked', async () => {
        await client.init(API_KEY, undefined, initOptions({ frustrationInteractions: true })).promise;
        const teardownSpies = client.timeline.plugins
          .filter((plugin) => typeof plugin.teardown === 'function')
          .map((plugin) => jest.spyOn(plugin, 'teardown'));
        // At least the network connectivity checker and frustration plugins.
        expect(teardownSpies.length).toBeGreaterThanOrEqual(2);
        trackSpy.mockClear();
        jest.useFakeTimers();

        try {
          const pressEvent = { nativeEvent: { pageX: 100, pageY: 100 } };
          for (let i = 0; i < core.DEFAULT_RAGE_CLICK_THRESHOLD; i++) {
            Capture.ampCapture(jest.fn(), { action: 'Press' })(pressEvent);
          }

          client.shutdown();

          expect(client.timeline.plugins).toHaveLength(0);
          for (const teardownSpy of teardownSpies) {
            expect(teardownSpy).toHaveBeenCalledTimes(1);
          }

          // Pending rage click timer must not fire, and new presses must not be tracked.
          jest.advanceTimersByTime(core.DEFAULT_RAGE_CLICK_WINDOW_MS);
          for (let i = 0; i < core.DEFAULT_RAGE_CLICK_THRESHOLD; i++) {
            Capture.ampCapture(jest.fn(), { action: 'Press' })(pressEvent);
          }
          jest.advanceTimersByTime(core.DEFAULT_RAGE_CLICK_WINDOW_MS);

          expect(trackSpy).not.toHaveBeenCalledWith(
            DEFAULT_ELEMENT_RAGE_CLICKED_EVENT,
            expect.anything(),
            expect.anything(),
          );
        } finally {
          jest.useRealTimers();
        }
      });

      test('should not track rage clicks when frustrationInteractions.rageClick is false', async () => {
        await client.init(API_KEY, undefined, initOptions({ frustrationInteractions: { rageClick: false } })).promise;
        expect(client.timeline.plugins.map((plugin) => plugin.name)).toContain(FRUSTRATION_PLUGIN_NAME);
        trackSpy.mockClear();
        jest.useFakeTimers();

        try {
          const pressEvent = { nativeEvent: { pageX: 100, pageY: 100 } };
          for (let i = 0; i < core.DEFAULT_RAGE_CLICK_THRESHOLD; i++) {
            Capture.ampCapture(jest.fn(), { action: 'Press' })(pressEvent);
          }
          jest.advanceTimersByTime(core.DEFAULT_RAGE_CLICK_WINDOW_MS);

          expect(trackSpy).not.toHaveBeenCalledWith(DEFAULT_ELEMENT_RAGE_CLICKED_EVENT, expect.anything());
        } finally {
          jest.useRealTimers();
        }
      });

      test('should not install the frustration plugin when frustrationInteractions is disabled', async () => {
        await client.init(API_KEY, undefined, initOptions({ elementInteractions: true })).promise;
        expect(client.timeline.plugins.map((plugin) => plugin.name)).not.toContain(FRUSTRATION_PLUGIN_NAME);
      });

      test('should not attach stale screen name to element interactions after re-init', async () => {
        await client.init(API_KEY, undefined, initOptions({ elementInteractions: true })).promise;
        client.trackScreenView('Home');
        await client.init(API_KEY, undefined, initOptions({ elementInteractions: true })).promise;
        trackSpy.mockClear();

        Capture.ampCapture(jest.fn(), { testID: 'my-button' })();

        expect(trackSpy).toHaveBeenCalledWith(
          DEFAULT_ELEMENT_INTERACTED_EVENT,
          expect.objectContaining({
            [SCREEN_NAME]: undefined,
          }),
        );
      });

      test('should not attach stale screen name to element interactions after reset', async () => {
        await client.init(API_KEY, undefined, initOptions({ elementInteractions: true })).promise;
        client.trackScreenView('Home');
        client.reset();
        trackSpy.mockClear();

        Capture.ampCapture(jest.fn(), { testID: 'my-button' })();

        expect(trackSpy).toHaveBeenCalledWith(
          DEFAULT_ELEMENT_INTERACTED_EVENT,
          expect.objectContaining({
            [SCREEN_NAME]: undefined,
          }),
        );
      });
    });

    describe('boolean autocapture', () => {
      beforeEach(() => {
        client = new AmplitudeReactNative();
        trackSpy = jest.spyOn(client, 'track');
      });

      afterEach(() => {
        trackSpy.mockClear();
      });

      test('should enable every capture when autocapture is true', async () => {
        await client.init(API_KEY, undefined, initOptions(true)).promise;
        expect(client.autocapture).toEqual({
          sessions: true,
          appLifecycles: true,
          screenViews: true,
          elementInteractions: true,
          networkTracking: true,
          frustrationInteractions: true,
        });
      });

      test('should enable the same captures whether autocapture true is expanded by the client or by remote config', async () => {
        await client.init(API_KEY, undefined, initOptions(true)).promise;
        const fromClient = client.autocapture;

        // Remote config returning any autocapture object expands the local boolean via the join.
        const localConfig = useDefaultConfig({ autocapture: true });
        joinedConfig.updateReactNativeConfigWithRemoteConfig({ autocapture: {} }, localConfig);

        expect(localConfig.autocapture).toEqual(fromClient);
      });
    });

    describe('re-init', () => {
      beforeEach(() => {
        client = new AmplitudeReactNative();
        trackSpy = jest.spyOn(client, 'track');
      });

      afterEach(() => {
        trackSpy.mockClear();
      });

      test('should clear previous autocapture flags when re-init omits or disables autocapture', async () => {
        await client.init(API_KEY, undefined, initOptions({ sessions: true, appLifecycles: true })).promise;
        expect(client.autocapture).toEqual({ sessions: true, appLifecycles: true });

        await client.init(API_KEY, undefined, initOptions(false)).promise;
        expect(client.autocapture).toBeNull();

        await client.init(API_KEY, undefined, initOptions({ sessions: true, appLifecycles: true })).promise;
        expect(client.autocapture).toEqual({ sessions: true, appLifecycles: true });

        await client.init(API_KEY, undefined, {
          transportProvider: {
            send: jest.fn().mockResolvedValue(sendResponse),
          },
          ...attributionConfig,
        }).promise;
        expect(client.autocapture).toBeNull();
      });
    });
  });

  describe('trackScreenView', () => {
    test('should track screen viewed with screen name property', async () => {
      const client = new AmplitudeReactNative();
      const track = jest.spyOn(client, 'track');
      client.trackScreenView('Home', { category: 'main' });
      expect(track).toHaveBeenCalledWith(
        DEFAULT_SCREEN_VIEWED_EVENT,
        {
          [SCREEN_NAME]: 'Home',
          category: 'main',
        },
        undefined,
      );
    });
  });

  describe('trackScreenViewOnNavigationStateChange', () => {
    test('should track root route name for flat navigation state', async () => {
      const client = new AmplitudeReactNative();
      const track = jest.spyOn(client, 'track');
      client.trackScreenViewOnNavigationStateChange({
        index: 0,
        routes: [{ name: 'Home' }],
      });
      expect(track).toHaveBeenCalledWith(
        DEFAULT_SCREEN_VIEWED_EVENT,
        {
          [SCREEN_NAME]: 'Home',
        },
        undefined,
      );
    });

    test('should track focused leaf route name for nested navigation state', async () => {
      const client = new AmplitudeReactNative();
      const track = jest.spyOn(client, 'track');
      client.trackScreenViewOnNavigationStateChange({
        index: 0,
        routes: [
          {
            name: 'Main',
            state: {
              index: 1,
              routes: [
                { name: 'Home' },
                {
                  name: 'Profile',
                  state: {
                    index: 0,
                    routes: [{ name: 'ProfileDetails' }],
                  },
                },
              ],
            },
          },
        ],
      });
      expect(track).toHaveBeenCalledWith(
        DEFAULT_SCREEN_VIEWED_EVENT,
        {
          [SCREEN_NAME]: 'ProfileDetails',
        },
        undefined,
      );
    });

    test('should no-op when navigation state is undefined', async () => {
      const client = new AmplitudeReactNative();
      const track = jest.spyOn(client, 'track');
      expect(await client.trackScreenViewOnNavigationStateChange(undefined).promise).toBe(undefined);
      expect(track).not.toHaveBeenCalled();
    });

    test('should track initial route from onReady and dedupe the same route on onStateChange', () => {
      const client = new AmplitudeReactNative();
      const track = jest.spyOn(client, 'track');
      const homeState = {
        index: 0,
        routes: [{ name: 'Home' }],
      };

      // onReady: React Navigation does not invoke onStateChange for the initial route.
      client.trackScreenViewOnNavigationStateChange(homeState);
      expect(track).toHaveBeenCalledTimes(1);
      expect(track).toHaveBeenCalledWith(
        DEFAULT_SCREEN_VIEWED_EVENT,
        {
          [SCREEN_NAME]: 'Home',
        },
        undefined,
      );

      // A later onStateChange for the same focused route must not double-count.
      client.trackScreenViewOnNavigationStateChange(homeState);
      expect(track).toHaveBeenCalledTimes(1);
    });

    test('should not track duplicate screen views for the same focused route', () => {
      const client = new AmplitudeReactNative();
      const track = jest.spyOn(client, 'track');
      const homeState = {
        index: 0,
        routes: [{ name: 'Home' }],
      };

      client.trackScreenViewOnNavigationStateChange(homeState);
      client.trackScreenViewOnNavigationStateChange(homeState);
      expect(track).toHaveBeenCalledTimes(1);

      client.trackScreenViewOnNavigationStateChange({
        index: 0,
        routes: [{ name: 'Settings' }],
      });
      expect(track).toHaveBeenCalledTimes(2);
      expect(track).toHaveBeenLastCalledWith(
        DEFAULT_SCREEN_VIEWED_EVENT,
        {
          [SCREEN_NAME]: 'Settings',
        },
        undefined,
      );

      // Returning to a previously viewed screen should track again.
      client.trackScreenViewOnNavigationStateChange(homeState);
      expect(track).toHaveBeenCalledTimes(3);
      expect(track).toHaveBeenLastCalledWith(
        DEFAULT_SCREEN_VIEWED_EVENT,
        {
          [SCREEN_NAME]: 'Home',
        },
        undefined,
      );
    });

    test('should track the same focused route again after reset', () => {
      const client = new AmplitudeReactNative();
      const track = jest.spyOn(client, 'track');
      const homeState = {
        index: 0,
        routes: [{ name: 'Home' }],
      };

      client.trackScreenViewOnNavigationStateChange(homeState);
      expect(track).toHaveBeenCalledTimes(1);

      client.reset();
      client.trackScreenViewOnNavigationStateChange(homeState);
      expect(track).toHaveBeenCalledTimes(2);
      expect(track).toHaveBeenLastCalledWith(
        DEFAULT_SCREEN_VIEWED_EVENT,
        {
          [SCREEN_NAME]: 'Home',
        },
        undefined,
      );
    });
  });

  describe('diagnostics', () => {
    test.each([
      {
        platform: 'ios' as const,
        diagnosticsKey: 'iosSDK',
        diagnosticsConfig: {
          availabilities: { CrashTracking: '1.4.3' },
          sampleRate: 1,
        },
      },
      {
        platform: 'android' as const,
        diagnosticsKey: 'androidSDK',
        diagnosticsConfig: { sampleRate: 1 },
      },
    ])('should pass the $platform diagnostics sample rate to DiagnosticsClient', async (testCase) => {
      const originalPlatform = Platform.OS;
      Platform.OS = testCase.platform;
      const platformRemoteConfigClient = {
        subscribe: jest.fn(
          (
            configKey: string | undefined,
            _deliveryMode: { timeout: number },
            callback: (remoteConfig: any, source: any, date: Date) => void,
          ) => {
            callback(
              configKey === `configs.diagnostics.${testCase.diagnosticsKey}` ? testCase.diagnosticsConfig : null,
              'remote',
              new Date(),
            );
          },
        ),
        unsubscribe: jest.fn(),
        updateConfigs: jest.fn(),
      };
      MockedRemoteConfigClient = jest.fn(() => platformRemoteConfigClient);
      Object.defineProperty(core, 'RemoteConfigClient', { value: MockedRemoteConfigClient });
      const client = new AmplitudeReactNative();
      const addSpy = jest.spyOn(client, 'add');

      try {
        await client.init(API_KEY, undefined, {
          ...useDefaultConfig(),
          remoteConfig: { fetchRemoteConfig: true },
        }).promise;

        expect(MockedRemoteConfigClient).toHaveBeenCalledTimes(1);
        expect(MockedRemoteConfigClient).toHaveBeenCalledWith(
          API_KEY,
          expect.anything(),
          'US',
          undefined,
          undefined,
          testCase.platform,
          expect.objectContaining({
            fetchConfig: expect.any(Function),
            setConfig: expect.any(Function),
          }),
        );
        expect(platformRemoteConfigClient.subscribe).toHaveBeenCalledWith(
          `configs.diagnostics.${testCase.diagnosticsKey}`,
          { timeout: 1000 },
          expect.any(Function),
        );
        expect(platformRemoteConfigClient.subscribe).toHaveBeenCalledWith(
          `configs.analyticsSDK.${testCase.diagnosticsKey}`,
          'all',
          expect.any(Function),
        );
        const destination = addSpy.mock.calls
          .map(([plugin]) => plugin as core.Destination)
          .find((plugin) => plugin.name === 'amplitude');
        expect((destination?.diagnosticsClient as core.DiagnosticsClient).config.sampleRate).toBe(1);
      } finally {
        Platform.OS = originalPlatform;
      }
    });

    test.each([{ sampleRate: '0.5' }, { sampleRate: Number.NaN }, {}])(
      'should keep the default diagnostics sample rate for invalid remote config %#',
      async (remoteConfig) => {
        const originalPlatform = Platform.OS;
        Platform.OS = 'ios';
        const invalidRemoteConfigClient = {
          subscribe: jest.fn(
            (
              configKey: string | undefined,
              _deliveryMode: { timeout: number },
              callback: (config: any, source: any, date: Date) => void,
            ) => {
              callback(configKey === 'configs.diagnostics.iosSDK' ? remoteConfig : null, 'remote', new Date());
            },
          ),
          unsubscribe: jest.fn(),
          updateConfigs: jest.fn(),
        };
        MockedRemoteConfigClient = jest.fn(() => invalidRemoteConfigClient);
        Object.defineProperty(core, 'RemoteConfigClient', { value: MockedRemoteConfigClient });
        const client = new AmplitudeReactNative();
        const addSpy = jest.spyOn(client, 'add');

        try {
          await client.init(API_KEY, undefined, {
            ...useDefaultConfig(),
            remoteConfig: { fetchRemoteConfig: true },
          }).promise;

          const destination = addSpy.mock.calls
            .map(([plugin]) => plugin as core.Destination)
            .find((plugin) => plugin.name === 'amplitude');
          expect((destination?.diagnosticsClient as core.DiagnosticsClient).config.sampleRate).toBe(0);
        } finally {
          Platform.OS = originalPlatform;
        }
      },
    );

    test('should give Destination a diagnostics client backed by the configured RN storage provider', async () => {
      const client = new AmplitudeReactNative();
      const addSpy = jest.spyOn(client, 'add');
      const storageProvider = new core.MemoryStorage<core.ReactNativeStorageData>();

      await client.init(API_KEY, undefined, { ...useDefaultConfig(), storageProvider }).promise;

      const destination = addSpy.mock.calls
        .map(([plugin]) => plugin as core.Destination)
        .find((plugin) => plugin.name === 'amplitude');
      expect(destination).toBeDefined();
      // Without this the analytics.events.sent / .dropped counters never fire on RN.
      const diagnosticsClient = destination?.diagnosticsClient as core.DiagnosticsClient | undefined;
      expect(diagnosticsClient).toBeDefined();
      expect(diagnosticsClient?.storage).toBeInstanceOf(ReactNativeDiagnosticsStorage);
      await diagnosticsClient?.storage?.setTags({ test: 'value' });
      expect(await storageProvider.get(`AMP_diagnostics_${API_KEY.substring(0, 10)}`)).toEqual(
        expect.objectContaining({ tags: { test: 'value' } }),
      );
    });
  });
});
