import {
  CallbackInfo,
  DeliveryMode,
  EU_SERVER_URL,
  RemoteConfigClient,
  RemoteConfigInfo,
  US_SERVER_URL,
} from '../../src/remote-config/remote-config';
import { ILogger } from '../../src/logger';
import { RemoteConfigLocalStorage } from '../../src/remote-config/remote-config-localstorage';
import { translateRemoteConfigToLocal } from '../../src/config/joined-config';

jest.mock('../../src/remote-config/remote-config-localstorage');
const mockUuid = 'uuid123456789';
jest.mock('../../src/utils/uuid', () => ({
  __esModule: true, // This is important for ES modules
  UUID: jest.fn(() => mockUuid),
}));
jest.mock('../../src/remote-config/remote-config', () => {
  // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
  const actual = jest.requireActual('../../src/remote-config/remote-config');
  // eslint-disable-next-line @typescript-eslint/no-unsafe-return
  return {
    ...actual,
    FETCHED_KEYS: ['test_key_1', 'test_key_2'],
  };
});

const mockLogger: ILogger = {
  disable: jest.fn(),
  enable: jest.fn(),
  debug: jest.fn(),
  log: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
};
const mockStorage = {
  fetchConfig: jest.fn(),
  setConfig: jest.fn(),
};
const mockApiKey = 'test-api-key';
const testKey = 'browser';

describe('RemoteConfigClient', () => {
  let client: RemoteConfigClient;
  let loggerDebug: jest.SpyInstance;
  let loggerError: jest.SpyInstance;
  let storageFetchConfig: jest.SpyInstance;

  beforeEach(() => {
    loggerDebug = jest.spyOn(mockLogger, 'debug');
    loggerError = jest.spyOn(mockLogger, 'error');
    storageFetchConfig = jest.spyOn(mockStorage, 'fetchConfig');

    (RemoteConfigLocalStorage as jest.Mock).mockImplementation(() => mockStorage);
    client = new RemoteConfigClient(mockApiKey, mockLogger);

    // Clears only the call history but keeps the original mock implementation
    jest.clearAllMocks();
  });

  describe('constructor', () => {
    test('should initialize correctly', () => {
      expect(client.serverUrl).toBe(US_SERVER_URL);
      expect(client.apiKey).toBe(mockApiKey);
      expect(client.configGroup).toBe('browser');
      expect(client.logger).toBeDefined();
      expect(client.storage).toBeDefined();

      const usClient = new RemoteConfigClient(mockApiKey, mockLogger, 'US');
      expect(usClient.serverUrl).toBe(US_SERVER_URL);

      const euClient = new RemoteConfigClient(mockApiKey, mockLogger, 'EU');
      expect(euClient.serverUrl).toBe(EU_SERVER_URL);
    });

    test('should use custom serverUrl when provided', () => {
      const customServerUrl = 'https://custom-proxy.example.com/config';
      const customClient = new RemoteConfigClient(mockApiKey, mockLogger, 'US', customServerUrl);
      expect(customClient.serverUrl).toBe(customServerUrl);
    });

    test('should prioritize custom serverUrl over serverZone', () => {
      const customServerUrl = 'https://my-proxy.company.com/amplitude-config';
      const euClientWithCustomUrl = new RemoteConfigClient(mockApiKey, mockLogger, 'EU', customServerUrl);
      expect(euClientWithCustomUrl.serverUrl).toBe(customServerUrl);
      expect(euClientWithCustomUrl.serverUrl).not.toBe(EU_SERVER_URL);
    });
  });

  describe('subscribe', () => {
    test('should set callback info and call subscribeAll', async () => {
      const subscribeAll = jest.spyOn(client, 'subscribeAll');
      subscribeAll.mockImplementation(jest.fn());
      const callback = jest.fn();
      const callbackInfo = {
        id: mockUuid,
        key: testKey,
        deliveryMode: 'all',
        callback: callback,
      };

      expect(client.callbackInfos.length).toBe(0);
      client.subscribe(testKey, 'all', callback);
      expect(client.callbackInfos.length).toBe(1);
      expect(client.callbackInfos[0]).toEqual(callbackInfo);
      expect(subscribeAll).toHaveBeenCalledTimes(1);
      expect(subscribeAll).toHaveBeenCalledWith(callbackInfo);
    });

    test('should set callback info and call subscribeWaitForRemote', async () => {
      const subscribeWaitForRemote = jest.spyOn(client, 'subscribeWaitForRemote');
      subscribeWaitForRemote.mockImplementation(jest.fn());
      const timeout = 5000;
      const callback = jest.fn();
      const callbackInfo = {
        id: mockUuid,
        key: testKey,
        deliveryMode: { timeout: timeout },
        callback: callback,
      };

      expect(client.callbackInfos.length).toBe(0);
      client.subscribe(testKey, { timeout: timeout }, callback);
      expect(client.callbackInfos.length).toBe(1);
      expect(client.callbackInfos[0]).toEqual(callbackInfo);
      expect(subscribeWaitForRemote).toHaveBeenCalledTimes(1);
      expect(subscribeWaitForRemote).toHaveBeenCalledWith(callbackInfo, timeout);
    });
  });

  describe('unsubscribe', () => {
    test('should remove callback', () => {
      const callbackInfo = {
        id: mockUuid,
        key: testKey,
        deliveryMode: 'all' as DeliveryMode,
        callback: jest.fn(),
      };
      client.callbackInfos.push(callbackInfo);

      expect(client.callbackInfos.length).toBe(1);
      const result = client.unsubscribe(mockUuid);
      expect(client.callbackInfos.length).toBe(0);
      expect(loggerDebug).toHaveBeenCalledWith(
        `Remote config client unsubscribe succeeded removing callback with id ${mockUuid}.`,
      );
      expect(result).toBe(true);
    });

    test('should log when id does not exit', () => {
      const callbackInfo = {
        id: mockUuid,
        key: testKey,
        deliveryMode: 'all' as DeliveryMode,
        callback: jest.fn(),
      };
      client.callbackInfos.push(callbackInfo);

      expect(client.callbackInfos.length).toBe(1);
      const testId = 'id-does-not-exist';
      const result = client.unsubscribe(testId);
      expect(client.callbackInfos.length).toBe(1);
      expect(loggerDebug).toHaveBeenCalledWith(
        `Remote config client unsubscribe failed because callback with id ${testId} doesn't exist.`,
      );
      expect(result).toBe(false);
    });
  });

  describe('updateConfigs', () => {
    test('should call fetch, storage set, and call callbacks', async () => {
      const fetch = jest.spyOn(client, 'fetch');
      const sendCallback = jest.spyOn(client, 'sendCallback');
      const remoteConfigInfo = {
        remoteConfig: { key: 'value' },
        lastFetch: new Date(),
      };
      const fetchPromise = Promise.resolve(remoteConfigInfo);
      fetch.mockReturnValueOnce(fetchPromise);

      const callbackInfo = {
        id: mockUuid,
        key: testKey,
        deliveryMode: 'all' as DeliveryMode,
        callback: jest.fn(),
      };
      client.callbackInfos.push(callbackInfo);

      await client.updateConfigs();
      expect(fetch).toHaveBeenCalledTimes(1);
      expect(mockStorage.setConfig).toHaveBeenCalledWith(remoteConfigInfo);
      expect(sendCallback).toHaveBeenCalledWith(callbackInfo, remoteConfigInfo, 'remote');
      expect(client.lastSuccessfulFetch).toEqual(expect.any(Number));
    });

    test('should skip fetch if called within 5 minutes of last successful fetch', async () => {
      const fetch = jest.spyOn(client, 'fetch');
      const remoteConfigInfo = {
        remoteConfig: { key: 'value' },
        lastFetch: new Date(),
      };
      fetch.mockReturnValueOnce(Promise.resolve(remoteConfigInfo));

      // First call should succeed
      await client.updateConfigs();
      expect(fetch).toHaveBeenCalledTimes(1);
      expect(client.lastSuccessfulFetch).toEqual(expect.any(Number));

      // Second call within 5 minutes should be skipped
      await client.updateConfigs();
      expect(fetch).toHaveBeenCalledTimes(1); // Still 1, not called again
      expect(loggerDebug).toHaveBeenCalledWith('Remote config client skipping updateConfigs: Too recent');
    });

    test('should allow fetch if called after 5 minutes of last successful fetch', async () => {
      const fetch = jest.spyOn(client, 'fetch');
      const remoteConfigInfo = {
        remoteConfig: { key: 'value' },
        lastFetch: new Date(),
      };
      fetch.mockReturnValue(Promise.resolve(remoteConfigInfo));

      // First call
      await client.updateConfigs();
      expect(fetch).toHaveBeenCalledTimes(1);

      // Set lastSuccessfulFetch to 6 minutes ago
      const sixMinutesAgo = Date.now() - 6 * 60 * 1000;
      client.lastSuccessfulFetch = sixMinutesAgo;

      // Second call should succeed
      await client.updateConfigs();
      expect(fetch).toHaveBeenCalledTimes(2);
    });

    test('should not update lastSuccessfulFetch if fetch returns null config', async () => {
      const fetch = jest.spyOn(client, 'fetch');
      const remoteConfigInfo = {
        remoteConfig: null, // Failed fetch
        lastFetch: new Date(),
      };
      fetch.mockReturnValueOnce(Promise.resolve(remoteConfigInfo));

      expect(client.lastSuccessfulFetch).toBeNull();
      await client.updateConfigs();
      expect(fetch).toHaveBeenCalledTimes(1);
      expect(client.lastSuccessfulFetch).toBeNull(); // Should still be null
    });

    test('should skip future updateConfigs calls after invalid API key response', async () => {
      global.fetch = jest.fn(() =>
        Promise.resolve({
          ok: false,
          status: 401,
          text: () => Promise.resolve('Invalid API key'),
        } as Response),
      );

      await client.updateConfigs();
      expect(global.fetch).toHaveBeenCalledTimes(1);

      await client.updateConfigs();
      expect(global.fetch).toHaveBeenCalledTimes(1);
      expect(loggerDebug).toHaveBeenCalledWith('Remote config client skipping fetch: Invalid API key');
      expect(loggerError).toHaveBeenCalledTimes(1);
      expect(loggerError).toHaveBeenCalledWith(
        expect.stringContaining('Remote config client fetch failed with 401. Invalid API key'),
      );
    });
  });

  describe('getOrCreateFetchPromise', () => {
    test('should create a new fetch promise if none exists', async () => {
      const fetch = jest.spyOn(client, 'fetch');
      const remoteConfigInfo = {
        remoteConfig: { key: 'value' },
        lastFetch: new Date(),
      };
      fetch.mockReturnValueOnce(Promise.resolve(remoteConfigInfo));

      expect(client.fetchPromise).toBeNull();
      const promise = client.getOrCreateFetchPromise();
      expect(client.fetchPromise).not.toBeNull();

      const result = await promise;
      expect(result).toEqual(remoteConfigInfo);
      expect(fetch).toHaveBeenCalledTimes(1);
      expect(client.lastSuccessfulFetch).toEqual(expect.any(Number));
    });

    test('should return existing fetch promise if one is in flight', async () => {
      const fetch = jest.spyOn(client, 'fetch');
      const remoteConfigInfo = {
        remoteConfig: { key: 'value' },
        lastFetch: new Date(),
      };
      // Mock fetch to take some time
      fetch.mockImplementation(
        () =>
          new Promise((resolve) => {
            setTimeout(() => {
              resolve(remoteConfigInfo);
            }, 100);
          }),
      );

      // Call getOrCreateFetchPromise twice quickly
      const promise1 = client.getOrCreateFetchPromise();
      const promise2 = client.getOrCreateFetchPromise();

      // Should return the same promise
      expect(promise1).toBe(promise2);
      expect(fetch).toHaveBeenCalledTimes(1); // Only one fetch call

      const [result1, result2] = await Promise.all([promise1, promise2]);
      expect(result1).toEqual(remoteConfigInfo);
      expect(result2).toEqual(remoteConfigInfo);
    });

    test('should clear fetchPromise after promise settles successfully', async () => {
      const fetch = jest.spyOn(client, 'fetch');
      const remoteConfigInfo = {
        remoteConfig: { key: 'value' },
        lastFetch: new Date(),
      };
      fetch.mockReturnValueOnce(Promise.resolve(remoteConfigInfo));

      expect(client.fetchPromise).toBeNull();
      const promise = client.getOrCreateFetchPromise();
      expect(client.fetchPromise).not.toBeNull();

      await promise;
      expect(client.fetchPromise).toBeNull();
    });

    test('should clear fetchPromise after promise settles with failure', async () => {
      const fetch = jest.spyOn(client, 'fetch');
      const remoteConfigInfo = {
        remoteConfig: null, // Failed fetch
        lastFetch: new Date(),
      };
      fetch.mockReturnValueOnce(Promise.resolve(remoteConfigInfo));

      expect(client.fetchPromise).toBeNull();
      const promise = client.getOrCreateFetchPromise();
      expect(client.fetchPromise).not.toBeNull();

      await promise;
      expect(client.fetchPromise).toBeNull();
      expect(client.lastSuccessfulFetch).toBeNull(); // Should not update on failure
    });

    test('should allow new fetch promise after previous one completes', async () => {
      const fetch = jest.spyOn(client, 'fetch');
      const remoteConfigInfo = {
        remoteConfig: { key: 'value' },
        lastFetch: new Date(),
      };
      fetch.mockReturnValue(Promise.resolve(remoteConfigInfo));

      // First fetch
      const promise1 = client.getOrCreateFetchPromise();
      await promise1;
      expect(client.fetchPromise).toBeNull();

      // Second fetch should create a new promise
      const promise2 = client.getOrCreateFetchPromise();
      expect(promise2).not.toBe(promise1);
      expect(client.fetchPromise).not.toBeNull();
      await promise2;

      expect(fetch).toHaveBeenCalledTimes(2);
    });

    test('should short-circuit and skip fetch when API key is invalid', async () => {
      const fetch = jest.spyOn(client, 'fetch');
      client.isLastFetchInvalidApiKey = true;

      const result = await client.getOrCreateFetchPromise();

      expect(fetch).not.toHaveBeenCalled();
      expect(result.remoteConfig).toBeNull();
      expect(result.lastFetch).toBeInstanceOf(Date);
      expect(loggerDebug).toHaveBeenCalledWith('Remote config client skipping fetch: Invalid API key');
    });
  });

  describe('subscribeAll', () => {
    test('should batch multiple simultaneous subscribe calls into one request', async () => {
      const fetch = jest.spyOn(client, 'fetch');
      const sendCallback = jest.spyOn(client, 'sendCallback');
      const remoteConfigInfo = {
        remoteConfig: { key: 'value' },
        lastFetch: new Date(),
      };
      // Mock fetch to take some time
      fetch.mockImplementation(
        () =>
          new Promise((resolve) => {
            setTimeout(() => {
              resolve(remoteConfigInfo);
            }, 100);
          }),
      );
      storageFetchConfig.mockReturnValue(
        new Promise((resolve) => {
          setTimeout(() => {
            resolve(remoteConfigInfo);
          }, 200);
        }),
      );

      const callback1 = jest.fn();
      const callback2 = jest.fn();

      const callbackInfo1 = {
        id: 'id1',
        key: testKey,
        deliveryMode: 'all' as DeliveryMode,
        callback: callback1,
      };
      const callbackInfo2 = {
        id: 'id2',
        key: testKey,
        deliveryMode: 'all' as DeliveryMode,
        callback: callback2,
      };

      // Call subscribeAll twice simultaneously
      await Promise.all([client.subscribeAll(callbackInfo1), client.subscribeAll(callbackInfo2)]);

      // Should only make one fetch call (batched)
      expect(fetch).toHaveBeenCalledTimes(1);
      // But both callbacks should be called
      expect(sendCallback).toHaveBeenCalledWith(callbackInfo1, remoteConfigInfo, 'remote');
      expect(sendCallback).toHaveBeenCalledWith(callbackInfo2, remoteConfigInfo, 'remote');
    });

    test('should return remote only if remote returns first', async () => {
      // fetch() returns immediately
      const fetch = jest.spyOn(client, 'fetch');
      const sendCallback = jest.spyOn(client, 'sendCallback');
      const remoteConfigInfo = {
        remoteConfig: { a: { b: 1 } },
        lastFetch: new Date(),
      };
      const fetchPromise = Promise.resolve(remoteConfigInfo);
      fetch.mockReturnValueOnce(fetchPromise);

      // storage.fetchConfig() returns after 1s
      storageFetchConfig.mockImplementation(
        () =>
          new Promise((resolve) => {
            setTimeout(() => {
              resolve(remoteConfigInfo);
            }, 1000);
          }),
      );

      const callbackInfo = {
        id: mockUuid,
        key: testKey,
        deliveryMode: 'all' as DeliveryMode,
        callback: jest.fn(),
      };
      await client.subscribeAll(callbackInfo);

      expect(fetch).toHaveBeenCalledTimes(1);
      expect(mockStorage.fetchConfig).toHaveBeenCalledTimes(1);
      expect(loggerDebug).toHaveBeenCalledWith(
        expect.stringContaining('Remote config client subscription all mode fetched from remote:'),
      );
      expect(sendCallback).toHaveBeenCalledWith(callbackInfo, remoteConfigInfo, 'remote');
      expect(mockStorage.setConfig).toHaveBeenCalledWith(remoteConfigInfo);
    });

    test('should return cache and then remote if cache returns first', async () => {
      // fetch() returns after 1s
      const fetch = jest.spyOn(client, 'fetch');
      const sendCallback = jest.spyOn(client, 'sendCallback');
      const remoteConfigInfo = {
        remoteConfig: { a: { b: 1 } },
        lastFetch: new Date(),
      };
      fetch.mockImplementation(
        () =>
          new Promise((resolve) => {
            setTimeout(() => {
              resolve(remoteConfigInfo);
            }, 1000);
          }),
      );

      // storage.fetchConfig() returns immediately
      storageFetchConfig.mockReturnValueOnce(Promise.resolve(remoteConfigInfo));

      const callbackInfo = {
        id: mockUuid,
        key: testKey,
        deliveryMode: 'all' as DeliveryMode,
        callback: jest.fn(),
      };
      await client.subscribeAll(callbackInfo);
      // Wait 1s for fetch() returns
      await new Promise((resolve) => setTimeout(resolve, 1000));

      expect(fetch).toHaveBeenCalledTimes(1);
      expect(mockStorage.fetchConfig).toHaveBeenCalledTimes(1);
      expect(loggerDebug).toHaveBeenCalledWith(
        expect.stringContaining('Remote config client subscription all mode fetched from cache:'),
      );
      expect(loggerDebug).toHaveBeenCalledWith(
        expect.stringContaining('Remote config client subscription all mode fetched from remote:'),
      );
      expect(sendCallback).toHaveBeenCalledWith(callbackInfo, remoteConfigInfo, 'remote');
      expect(sendCallback).toHaveBeenCalledWith(callbackInfo, remoteConfigInfo, 'cache');
      expect(mockStorage.setConfig).toHaveBeenCalledTimes(1);
    });

    test('should skip cache callback when cache is empty (first time user) but still return remote', async () => {
      // fetch() returns after 1s with valid data
      const fetch = jest.spyOn(client, 'fetch');
      const sendCallback = jest.spyOn(client, 'sendCallback');
      const remoteFetchResult = {
        remoteConfig: { a: { b: 1 } },
        lastFetch: new Date(),
      };
      fetch.mockImplementation(
        () =>
          new Promise((resolve) => {
            setTimeout(() => {
              resolve(remoteFetchResult);
            }, 1000);
          }),
      );

      // storage.fetchConfig() returns immediately with null remoteConfig (first time user)
      const emptyCacheResult = {
        remoteConfig: null,
        lastFetch: new Date(),
      };
      storageFetchConfig.mockReturnValueOnce(Promise.resolve(emptyCacheResult));

      const callbackInfo = {
        id: mockUuid,
        key: testKey,
        deliveryMode: 'all' as DeliveryMode,
        callback: jest.fn(),
      };
      await client.subscribeAll(callbackInfo);
      // Wait 1s for fetch() returns
      await new Promise((resolve) => setTimeout(resolve, 1000));

      expect(fetch).toHaveBeenCalledTimes(1);
      expect(mockStorage.fetchConfig).toHaveBeenCalledTimes(1);
      // Should log that callback is skipped for empty cache
      expect(loggerDebug).toHaveBeenCalledWith(
        'Remote config client skips sending callback because cache is empty (first time user).',
      );
      expect(loggerDebug).toHaveBeenCalledWith(
        expect.stringContaining('Remote config client subscription all mode fetched from remote:'),
      );
      // Should only send callback for remote, NOT for cache
      expect(sendCallback).toHaveBeenCalledTimes(1);
      expect(sendCallback).toHaveBeenCalledWith(callbackInfo, remoteFetchResult, 'remote');
      expect(sendCallback).not.toHaveBeenCalledWith(callbackInfo, emptyCacheResult, 'cache');
      expect(mockStorage.setConfig).toHaveBeenCalledTimes(1);
    });

    test('should keep the cached config when the remote fetch fails', async () => {
      const cachedConfig = {
        remoteConfig: { a: { b: 1 } },
        lastFetch: new Date(),
      };
      const failedFetch = {
        remoteConfig: null,
        lastFetch: new Date(),
      };
      jest.spyOn(client, 'fetch').mockResolvedValue(failedFetch);
      storageFetchConfig.mockResolvedValue(cachedConfig);

      await client.subscribeAll({
        id: mockUuid,
        key: testKey,
        deliveryMode: 'all' as DeliveryMode,
        callback: jest.fn(),
      });

      expect(mockStorage.setConfig).not.toHaveBeenCalled();
      expect(loggerDebug).toHaveBeenCalledWith('Remote config client skipping storage update: Fetch failed');
    });

    test('should replace the cached config when a successful fetch returns no remote config', async () => {
      storageFetchConfig.mockResolvedValue({
        remoteConfig: { stale: true },
        lastFetch: new Date(),
      });
      global.fetch = jest.fn(() =>
        Promise.resolve({
          ok: true,
          status: 200,
          json: () => Promise.resolve(null),
        } as Response),
      );

      await client.subscribeAll({
        id: mockUuid,
        key: testKey,
        deliveryMode: 'all' as DeliveryMode,
        callback: jest.fn(),
      });

      expect(mockStorage.setConfig).toHaveBeenCalledTimes(1);
      expect(mockStorage.setConfig).toHaveBeenCalledWith(expect.objectContaining({ remoteConfig: null }));
    });

    test('should replace the cached config when the server returns an empty config', async () => {
      storageFetchConfig.mockResolvedValue({
        remoteConfig: { stale: true },
        lastFetch: new Date(),
      });
      global.fetch = jest.fn(() =>
        Promise.resolve({
          ok: true,
          status: 200,
          json: () => Promise.resolve({}),
        } as Response),
      );

      await client.subscribeAll({
        id: mockUuid,
        key: testKey,
        deliveryMode: 'all' as DeliveryMode,
        callback: jest.fn(),
      });

      expect(mockStorage.setConfig).toHaveBeenCalledTimes(1);
      expect(mockStorage.setConfig).toHaveBeenCalledWith(expect.objectContaining({ remoteConfig: {} }));
    });

    test.each([401, 403])('should clear the cached config when the config endpoint returns %s', async (status) => {
      storageFetchConfig.mockResolvedValue({
        remoteConfig: { stale: true },
        lastFetch: new Date(),
      });
      global.fetch = jest.fn(() =>
        Promise.resolve({
          ok: false,
          status,
          text: () => Promise.resolve('unauthorized'),
        } as Response),
      );

      await client.subscribeAll({
        id: mockUuid,
        key: testKey,
        deliveryMode: 'all' as DeliveryMode,
        callback: jest.fn(),
      });

      expect(mockStorage.setConfig).toHaveBeenCalledTimes(1);
      expect(mockStorage.setConfig).toHaveBeenCalledWith(expect.objectContaining({ remoteConfig: null }));
      expect(loggerDebug).toHaveBeenCalledWith('Remote config client clearing stored config: Invalid API key');
    });

    test('should keep the cached config when the server returns 500', async () => {
      storageFetchConfig.mockResolvedValue({
        remoteConfig: { stale: true },
        lastFetch: new Date(),
      });
      jest.spyOn(client, 'getJitterDelay').mockReturnValue(0);
      global.fetch = jest.fn(() =>
        Promise.resolve({
          ok: false,
          status: 500,
          text: () => Promise.resolve('unavailable'),
        } as Response),
      );

      await client.subscribeAll({
        id: mockUuid,
        key: testKey,
        deliveryMode: 'all' as DeliveryMode,
        callback: jest.fn(),
      });

      expect(mockStorage.setConfig).not.toHaveBeenCalled();
      expect(loggerDebug).toHaveBeenCalledWith('Remote config client skipping storage update: Fetch failed');
    });

    test('should not persist a subscriber mutation of the delivered config', async () => {
      const remoteConfigInfo = {
        remoteConfig: { a: { enabled: true, b: 1 } },
        lastFetch: new Date(),
      };
      jest.spyOn(client, 'fetch').mockResolvedValue(remoteConfigInfo);
      storageFetchConfig.mockResolvedValue({ remoteConfig: null, lastFetch: new Date() });

      await client.subscribeAll({
        id: mockUuid,
        key: 'a',
        deliveryMode: 'all' as DeliveryMode,
        // Mirrors `translateRemoteConfigToLocal`, which normalizes the payload
        // it is handed by deleting `enabled`.
        callback: (config) => delete (config as { enabled?: boolean }).enabled,
      });

      expect(mockStorage.setConfig).toHaveBeenCalledWith({
        remoteConfig: { a: { enabled: true, b: 1 } },
        lastFetch: remoteConfigInfo.lastFetch,
      });
    });
  });

  describe('subscribeWaitForRemote', () => {
    test('should batch multiple simultaneous subscribe calls into one request', async () => {
      const fetch = jest.spyOn(client, 'fetch');
      const sendCallback = jest.spyOn(client, 'sendCallback');
      const remoteConfigInfo = {
        remoteConfig: { key: 'value' },
        lastFetch: new Date(),
      };
      // Mock fetch to take some time but less than timeout
      fetch.mockImplementation(
        () =>
          new Promise((resolve) => {
            setTimeout(() => {
              resolve(remoteConfigInfo);
            }, 100);
          }),
      );

      const callback1 = jest.fn();
      const callback2 = jest.fn();

      const callbackInfo1 = {
        id: 'id1',
        key: testKey,
        deliveryMode: { timeout: 1000 } as DeliveryMode,
        callback: callback1,
      };
      const callbackInfo2 = {
        id: 'id2',
        key: testKey,
        deliveryMode: { timeout: 1000 } as DeliveryMode,
        callback: callback2,
      };

      // Call subscribeWaitForRemote twice simultaneously
      await Promise.all([
        client.subscribeWaitForRemote(callbackInfo1, 1000),
        client.subscribeWaitForRemote(callbackInfo2, 1000),
      ]);

      // Should only make one fetch call (batched)
      expect(fetch).toHaveBeenCalledTimes(1);
      // But both callbacks should be called
      expect(sendCallback).toHaveBeenCalledWith(callbackInfo1, remoteConfigInfo, 'remote');
      expect(sendCallback).toHaveBeenCalledWith(callbackInfo2, remoteConfigInfo, 'remote');
    });

    test('should return remote', async () => {
      // fetch() returns immediately
      const fetch = jest.spyOn(client, 'fetch');
      const sendCallback = jest.spyOn(client, 'sendCallback');
      const remoteConfigInfo = {
        remoteConfig: null,
        lastFetch: new Date(),
      };
      fetch.mockReturnValueOnce(Promise.resolve(remoteConfigInfo));

      const callbackInfo = {
        id: mockUuid,
        key: testKey,
        deliveryMode: 'all' as DeliveryMode,
        callback: jest.fn(),
      };
      await client.subscribeWaitForRemote(callbackInfo, 1000);

      expect(fetch).toHaveBeenCalledTimes(1);
      expect(loggerDebug).toHaveBeenCalledWith(
        'Remote config client subscription wait for remote mode returns from remote.',
      );
      expect(sendCallback).toHaveBeenCalledWith(callbackInfo, remoteConfigInfo, 'remote');
    });

    test('should return cache if remote fetch exceed timeout', async () => {
      // fetch() returns in 1.5s
      const fetch = jest.spyOn(client, 'fetch');
      const sendCallback = jest.spyOn(client, 'sendCallback');
      const remoteConfigInfo = {
        remoteConfig: { a: { b: 1 } },
        lastFetch: new Date(),
      };
      fetch.mockImplementation(
        () =>
          new Promise((resolve) => {
            setTimeout(() => {
              resolve(remoteConfigInfo);
            }, 1500);
          }),
      );

      // storage.fetchConfig() returns immediately
      storageFetchConfig.mockReturnValueOnce(Promise.resolve(remoteConfigInfo));

      const callbackInfo = {
        id: mockUuid,
        key: testKey,
        deliveryMode: 'all' as DeliveryMode,
        callback: jest.fn(),
      };
      await client.subscribeWaitForRemote(callbackInfo, 1000);

      expect(fetch).toHaveBeenCalledTimes(1);
      expect(loggerDebug).toHaveBeenCalledWith(
        'Remote config client subscription wait for remote mode exceeded timeout. Try to fetch from cache.',
      );
      expect(storageFetchConfig).toHaveBeenCalledTimes(1);
      expect(loggerDebug).toHaveBeenCalledWith(
        'Remote config client subscription wait for remote mode returns a cached copy.',
      );
      expect(sendCallback).toHaveBeenCalledWith(callbackInfo, remoteConfigInfo, 'cache');
    });

    test('should cache a remote config that arrives after the timeout', async () => {
      jest.useFakeTimers();
      try {
        const fetch = jest.spyOn(client, 'fetch');
        const storageSetConfig = jest.spyOn(mockStorage, 'setConfig');
        const cachedConfigInfo = {
          remoteConfig: { a: { b: 1 } },
          lastFetch: new Date(0),
        };
        const lateConfigInfo = {
          remoteConfig: { a: { b: 2 } },
          lastFetch: new Date(),
        };
        fetch.mockImplementation(
          () =>
            new Promise((resolve) => {
              setTimeout(() => {
                resolve(lateConfigInfo);
              }, 2000);
            }),
        );
        storageFetchConfig.mockReturnValueOnce(Promise.resolve(cachedConfigInfo));

        const callback = jest.fn();
        const callbackInfo = {
          id: mockUuid,
          key: undefined,
          deliveryMode: { timeout: 1000 } as DeliveryMode,
          callback,
        };
        const subscription = client.subscribeWaitForRemote(callbackInfo, 1000);
        await jest.advanceTimersByTimeAsync(1000);
        await subscription;

        // The subscriber gets the cached copy, and nothing is written to the cache yet.
        expect(callback).toHaveBeenCalledWith(cachedConfigInfo.remoteConfig, 'cache', cachedConfigInfo.lastFetch);
        expect(storageSetConfig).not.toHaveBeenCalled();

        // When the fetch completes, its result is written to the cache for next time.
        await jest.advanceTimersByTimeAsync(1000);
        expect(storageSetConfig).toHaveBeenCalledTimes(1);
        expect(storageSetConfig).toHaveBeenCalledWith(lateConfigInfo);
        expect(callback).toHaveBeenCalledTimes(1);
      } finally {
        jest.useRealTimers();
      }
    });

    test('should not cache a late remote result without a config', async () => {
      jest.useFakeTimers();
      try {
        const fetch = jest.spyOn(client, 'fetch');
        const storageSetConfig = jest.spyOn(mockStorage, 'setConfig');
        fetch.mockImplementation(
          () =>
            new Promise((resolve) => {
              setTimeout(() => {
                resolve({ remoteConfig: null, lastFetch: new Date() });
              }, 2000);
            }),
        );
        storageFetchConfig.mockReturnValueOnce(Promise.resolve({ remoteConfig: null, lastFetch: new Date() }));

        const callbackInfo = {
          id: mockUuid,
          key: undefined,
          deliveryMode: { timeout: 1000 } as DeliveryMode,
          callback: jest.fn(),
        };
        const subscription = client.subscribeWaitForRemote(callbackInfo, 1000);
        await jest.advanceTimersByTimeAsync(2000);
        await subscription;

        expect(storageSetConfig).not.toHaveBeenCalled();
      } finally {
        jest.useRealTimers();
      }
    });

    test('should keep the cache when a late remote fetch fails', async () => {
      jest.useFakeTimers();
      try {
        const fetch = jest.spyOn(client, 'fetch');
        const storageSetConfig = jest.spyOn(mockStorage, 'setConfig');
        fetch.mockImplementation(
          () =>
            new Promise((_, reject) => {
              setTimeout(() => {
                reject(new Error('network error'));
              }, 2000);
            }),
        );
        storageFetchConfig.mockReturnValueOnce(
          Promise.resolve({ remoteConfig: { a: { b: 1 } }, lastFetch: new Date() }),
        );

        const callbackInfo = {
          id: mockUuid,
          key: undefined,
          deliveryMode: { timeout: 1000 } as DeliveryMode,
          callback: jest.fn(),
        };
        const subscription = client.subscribeWaitForRemote(callbackInfo, 1000);
        await jest.advanceTimersByTimeAsync(2000);
        await subscription;

        expect(storageSetConfig).not.toHaveBeenCalled();
      } finally {
        jest.useRealTimers();
      }
    });

    test('should return nil if remote fetch exceed timeout and cache is empty', async () => {
      // fetch() returns in 1.5s
      const fetch = jest.spyOn(client, 'fetch');
      const sendCallback = jest.spyOn(client, 'sendCallback');
      const remoteConfigInfo = {
        remoteConfig: null, // cache is empty
        lastFetch: new Date(),
      };
      fetch.mockImplementation(
        () =>
          new Promise((resolve) => {
            setTimeout(() => {
              resolve(remoteConfigInfo);
            }, 1500);
          }),
      );

      // storage.fetchConfig() returns immediately
      storageFetchConfig.mockReturnValueOnce(Promise.resolve(remoteConfigInfo));

      const callbackInfo = {
        id: mockUuid,
        key: testKey,
        deliveryMode: 'all' as DeliveryMode,
        callback: jest.fn(),
      };
      await client.subscribeWaitForRemote(callbackInfo, 1000);

      expect(fetch).toHaveBeenCalledTimes(1);
      expect(loggerDebug).toHaveBeenCalledWith(
        'Remote config client subscription wait for remote mode exceeded timeout. Try to fetch from cache.',
      );
      expect(storageFetchConfig).toHaveBeenCalledTimes(1);
      expect(loggerDebug).toHaveBeenCalledWith(
        'Remote config client subscription wait for remote mode failed to fetch cache.',
      );
      expect(sendCallback).toHaveBeenCalledWith(callbackInfo, remoteConfigInfo, 'remote');
    });
  });

  describe('sendCallback', () => {
    let callback: jest.Mock;
    let remoteConfigInfo: RemoteConfigInfo;

    beforeEach(() => {
      callback = jest.fn();
      remoteConfigInfo = {
        remoteConfig: {
          a: {
            b: {
              c: 1,
            },
            d: 2,
          },
        },
        lastFetch: new Date(),
      };
    });

    test('should call callback with filtered config if key exists', () => {
      const callbackInfo: CallbackInfo = {
        id: mockUuid,
        key: 'a.b',
        deliveryMode: 'all' as DeliveryMode,
        callback,
      };

      client.sendCallback(callbackInfo, remoteConfigInfo, 'remote');

      expect(callback).toHaveBeenCalledWith(
        { c: 1 }, // Expected filtered config
        'remote',
        remoteConfigInfo.lastFetch,
      );
      expect(callbackInfo.lastCallback).toBeDefined();
    });

    test('should call callback with filtered config with real example', () => {
      const autocapture = {
        sessions: true,
        pageViews: true,
        elementInteractions: {
          pageUrlAllowlistRegex: [],
          actionClickAllowlist: ['div', 'span', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6'],
          pageUrlAllowlist: ['https://www.test.com'],
          cssSelectorAllowlist: [
            'a',
            'button',
            'input',
            'select',
            'textarea',
            'label',
            'video',
            'audio',
            '[contenteditable="true" i]',
            '[data-amp-default-track]',
            '.amp-default-track',
          ],
          dataAttributePrefix: 'data-amp-track-',
        },
        fileDownloads: true,
        formInteractions: true,
      };
      remoteConfigInfo = {
        remoteConfig: {
          configs: {
            analyticsSDK: {
              browserSDK: {
                autocapture: autocapture,
              },
            },
          },
        },
        lastFetch: new Date(),
      };
      const callbackInfo: CallbackInfo = {
        id: mockUuid,
        key: 'configs.analyticsSDK.browserSDK',
        deliveryMode: 'all' as DeliveryMode,
        callback,
      };

      client.sendCallback(callbackInfo, remoteConfigInfo, 'remote');

      expect(callback).toHaveBeenCalledWith(
        { autocapture: autocapture }, // Expected filtered config
        'remote',
        remoteConfigInfo.lastFetch,
      );
      expect(callbackInfo.lastCallback).toBeDefined();
    });

    test('should call callback with null if key is not found', () => {
      const callbackInfo: CallbackInfo = {
        id: mockUuid,
        key: 'x.y', // Non-existent key
        deliveryMode: 'all' as DeliveryMode,
        callback,
      };

      client.sendCallback(callbackInfo, remoteConfigInfo, 'remote');

      expect(callback).toHaveBeenCalledWith(null, 'remote', remoteConfigInfo.lastFetch);
      expect(callbackInfo.lastCallback).toBeDefined();
    });

    test('should call callback with full config if key is empty', () => {
      const callbackInfo: CallbackInfo = {
        id: mockUuid,
        key: '',
        deliveryMode: 'all' as DeliveryMode,
        callback,
      };

      client.sendCallback(callbackInfo, remoteConfigInfo, 'remote');

      expect(callback).toHaveBeenCalledWith(remoteConfigInfo.remoteConfig, 'remote', remoteConfigInfo.lastFetch);
      expect(callbackInfo.lastCallback).toBeDefined();
    });

    test('should call callback with full config if key is undefined', () => {
      const callbackInfo: CallbackInfo = {
        id: mockUuid,
        key: undefined,
        deliveryMode: 'all' as DeliveryMode,
        callback,
      };

      client.sendCallback(callbackInfo, remoteConfigInfo, 'remote');

      expect(callback).toHaveBeenCalledWith(remoteConfigInfo.remoteConfig, 'remote', remoteConfigInfo.lastFetch);
      expect(callbackInfo.lastCallback).toBeDefined();
    });

    test('should not let one subscriber mutation reach another subscriber or the source config', () => {
      remoteConfigInfo = {
        remoteConfig: { a: { b: { enabled: true, c: 1 } } },
        lastFetch: new Date(),
      };
      const mutatingCallbackInfo: CallbackInfo = {
        id: 'mutating',
        key: 'a',
        deliveryMode: 'all' as DeliveryMode,
        callback: (config) => delete (config as { b: { enabled?: boolean } }).b.enabled,
      };
      const observingCallbackInfo: CallbackInfo = {
        id: 'observing',
        key: 'a.b',
        deliveryMode: 'all' as DeliveryMode,
        callback,
      };

      client.sendCallback(mutatingCallbackInfo, remoteConfigInfo, 'remote');
      client.sendCallback(observingCallbackInfo, remoteConfigInfo, 'remote');

      expect(callback).toHaveBeenCalledWith({ enabled: true, c: 1 }, 'remote', remoteConfigInfo.lastFetch);
      expect(remoteConfigInfo.remoteConfig).toEqual({ a: { b: { enabled: true, c: 1 } } });
    });

    test('should deliver the config as-is when it cannot be cloned', () => {
      const circular: Record<string, unknown> = { enabled: true };
      circular.self = circular;
      remoteConfigInfo = {
        remoteConfig: { a: circular },
        lastFetch: new Date(),
      };
      const callbackInfo: CallbackInfo = {
        id: mockUuid,
        key: 'a',
        deliveryMode: 'all' as DeliveryMode,
        callback,
      };

      const loggerWarn = jest.spyOn(mockLogger, 'warn');
      client.sendCallback(callbackInfo, remoteConfigInfo, 'remote');

      expect(callback).toHaveBeenCalledWith(circular, 'remote', remoteConfigInfo.lastFetch);
      expect(loggerWarn).toHaveBeenCalledWith(
        'Remote config client failed to clone config, fallback to returning the original object',
      );
    });
  });

  // The browser SDK subscribes to `configs.analyticsSDK.browserSDK` and runs
  // `translateRemoteConfigToLocal` on the delivery, which strips `enabled` from
  // every node it normalizes. Autocapture's element-selector engine subscribes
  // to a key nested under it and arms only on an explicit `enabled`, so both
  // subscribers must see the payload as the server sent it.
  describe('delivery to nested keys alongside a normalizing subscriber', () => {
    const elementSelectorKey = 'configs.analyticsSDK.browserSDK.autocapture.elementSelector';

    test('should deliver enabled, and cache it, after another subscriber normalizes its copy', async () => {
      const remoteConfigInfo = {
        remoteConfig: {
          configs: {
            analyticsSDK: {
              browserSDK: {
                autocapture: {
                  elementSelector: { enabled: true, explicitTrackingAttribute: 'data-amp-track-id' },
                },
              },
            },
          },
        },
        lastFetch: new Date(),
      };
      jest.spyOn(client, 'fetch').mockResolvedValue(remoteConfigInfo);
      storageFetchConfig.mockResolvedValue({ remoteConfig: null, lastFetch: new Date() });

      const elementSelectorDeliveries: unknown[] = [];
      await client.subscribeAll({
        id: 'browser-sdk',
        key: 'configs.analyticsSDK.browserSDK',
        deliveryMode: 'all' as DeliveryMode,
        callback: (config) => translateRemoteConfigToLocal(config as Record<string, unknown>),
      });
      await client.subscribeAll({
        id: 'element-selector',
        key: elementSelectorKey,
        deliveryMode: 'all' as DeliveryMode,
        callback: (config) => elementSelectorDeliveries.push(config),
      });

      expect(elementSelectorDeliveries).toEqual([{ enabled: true, explicitTrackingAttribute: 'data-amp-track-id' }]);
      expect(mockStorage.setConfig).toHaveBeenLastCalledWith(remoteConfigInfo);
      expect(remoteConfigInfo.remoteConfig.configs.analyticsSDK.browserSDK.autocapture.elementSelector).toEqual({
        enabled: true,
        explicitTrackingAttribute: 'data-amp-track-id',
      });
    });
  });

  describe('fetch', () => {
    test('should return successful response when fetch succeeds', async () => {
      const mockResponse = {
        remoteConfig: { key: 'value' },
        lastFetch: new Date(),
      };
      global.fetch = jest.fn(() =>
        Promise.resolve({
          ok: true,
          json: () => Promise.resolve(mockResponse.remoteConfig),
        } as Response),
      );

      const result = await client.fetch();

      expect(result.remoteConfig).toEqual(mockResponse.remoteConfig);
      expect(result.lastFetch).toBeInstanceOf(Date);
    });

    test('should retry and succeed when the first attempt fails', async () => {
      const mockResponse = {
        remoteConfig: { key: 'value' },
        lastFetch: new Date(),
      };

      global.fetch = jest
        .fn()
        .mockResolvedValueOnce({
          ok: false,
          status: 500,
          text: () => Promise.resolve('Server error'),
        } as Response)
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve(mockResponse.remoteConfig),
        } as Response);

      const result = await client.fetch(2);

      expect(result.remoteConfig).toEqual(mockResponse.remoteConfig);
      expect(result.lastFetch).toBeInstanceOf(Date);
      expect(loggerDebug).toHaveBeenCalledWith(expect.stringContaining('failed with 500'));
    });

    test('should not retry on bad request response', async () => {
      global.fetch = jest.fn(() =>
        Promise.resolve({
          ok: false,
          status: 400,
          text: () => Promise.resolve('Bad Request'),
        } as Response),
      );

      const result = await client.fetch(3);
      expect(result.remoteConfig).toBeNull();
      expect(result.lastFetch).toBeInstanceOf(Date);
      expect(global.fetch).toHaveBeenCalledTimes(1);
      expect(loggerDebug).toHaveBeenCalledTimes(1);
      expect(loggerDebug).toHaveBeenCalledWith(expect.stringContaining('failed with 400'));
    });

    test('should not retry on invalid API key response', async () => {
      global.fetch = jest.fn(() =>
        Promise.resolve({
          ok: false,
          status: 401,
          text: () => Promise.resolve('Invalid API key'),
        } as Response),
      );

      const result = await client.fetch(3);
      expect(result.remoteConfig).toBeNull();
      expect(result.lastFetch).toBeInstanceOf(Date);
      expect(global.fetch).toHaveBeenCalledTimes(1);
      expect(client.isLastFetchInvalidApiKey).toBe(true);
      expect(loggerDebug).toHaveBeenCalledTimes(1);
      expect(loggerDebug).toHaveBeenCalledWith(expect.stringContaining('failed with 401'));
      expect(loggerError).toHaveBeenCalledTimes(1);
      expect(loggerError).toHaveBeenCalledWith(
        expect.stringContaining('Remote config client fetch failed with 401. Invalid API key'),
      );
    });

    test('should not retry on forbidden (403) response and treat as invalid API key', async () => {
      global.fetch = jest.fn(() =>
        Promise.resolve({
          ok: false,
          status: 403,
          text: () => Promise.resolve('Forbidden'),
        } as Response),
      );

      const result = await client.fetch(3);
      expect(result.remoteConfig).toBeNull();
      expect(result.lastFetch).toBeInstanceOf(Date);
      expect(global.fetch).toHaveBeenCalledTimes(1);
      expect(client.isLastFetchInvalidApiKey).toBe(true);
      expect(loggerDebug).toHaveBeenCalledTimes(1);
      expect(loggerDebug).toHaveBeenCalledWith(expect.stringContaining('failed with 403'));
      expect(loggerError).toHaveBeenCalledTimes(1);
      expect(loggerError).toHaveBeenCalledWith(
        expect.stringContaining('Remote config client fetch failed with 403. Invalid API key'),
      );
    });

    test('should skip future fetches after a 403 response', async () => {
      global.fetch = jest.fn(() =>
        Promise.resolve({
          ok: false,
          status: 403,
          text: () => Promise.resolve('Forbidden'),
        } as Response),
      );

      // First call triggers the 403
      await client.getOrCreateFetchPromise();
      expect(global.fetch).toHaveBeenCalledTimes(1);
      expect(client.isLastFetchInvalidApiKey).toBe(true);

      jest.clearAllMocks();

      // Subsequent call should be skipped entirely
      const result = await client.getOrCreateFetchPromise();
      expect(global.fetch).not.toHaveBeenCalled();
      expect(result.remoteConfig).toBeNull();
      expect(loggerDebug).toHaveBeenCalledWith('Remote config client skipping fetch: Invalid API key');
    });

    test('should retry on rate limit and recover', async () => {
      global.fetch = jest
        .fn()
        .mockResolvedValueOnce({
          ok: false,
          status: 429,
          text: () => Promise.resolve('Rate Limited'),
        } as Response)
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ key: 'value' }),
        } as Response);

      const result = await client.fetch(3);
      expect(result.remoteConfig).toEqual({ key: 'value' });
      expect(result.lastFetch).toBeInstanceOf(Date);
      expect(global.fetch).toHaveBeenCalledTimes(2);
      expect(loggerDebug).toHaveBeenCalledWith(expect.stringContaining('failed with 429'));
    });

    test('should retry and fail after maximum retries', async () => {
      global.fetch = jest.fn(() =>
        Promise.resolve({
          ok: false,
          status: 500,
          text: () => Promise.resolve('Server error'),
        } as Response),
      );

      const result = await client.fetch(2);
      expect(result.remoteConfig).toBeNull();
      expect(result.lastFetch).toBeInstanceOf(Date);
      expect(loggerDebug).toHaveBeenCalledTimes(2);
      expect(loggerDebug).toHaveBeenCalledWith(expect.stringContaining('failed with 500'));
    });

    test('should handle network errors and retry', async () => {
      global.fetch = jest
        .fn()
        .mockRejectedValueOnce(new Error('Network Error'))
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ key: 'value' }),
        } as Response);

      const result = await client.fetch(2);
      expect(result.remoteConfig).toEqual({ key: 'value' });
      expect(result.lastFetch).toBeInstanceOf(Date);
      expect(loggerDebug).toHaveBeenCalledWith(expect.stringContaining('is rejected because:'), expect.any(Error));
    });

    test('should retry and fail after max retries on network error', async () => {
      global.fetch = jest.fn(() => Promise.reject(new Error('Network Error')));

      const result = await client.fetch(2);
      expect(result.remoteConfig).toBeNull();
      expect(result.lastFetch).toBeInstanceOf(Date);
      expect(loggerDebug).toHaveBeenCalledTimes(2);
      expect(loggerDebug).toHaveBeenCalledWith(expect.stringContaining('is rejected because:'), expect.any(Error));
    });

    test('should retry on invalid JSON and eventually fail', async () => {
      global.fetch = jest.fn(() =>
        Promise.resolve({
          ok: true,
          json: () => Promise.reject(new SyntaxError('Invalid JSON')),
        } as Response),
      );

      const result = await client.fetch(3);
      expect(result.remoteConfig).toBeNull();
      expect(result.lastFetch).toBeInstanceOf(Date);
      expect(loggerDebug).toHaveBeenCalledTimes(3);
      expect(loggerDebug).toHaveBeenCalledWith(
        expect.stringContaining('is rejected because:'),
        expect.any(SyntaxError),
      );
    });

    test('should handle request timeout with AbortController', async () => {
      // Mock a fetch that respects the AbortController signal
      global.fetch = jest.fn((_url: string | URL | Request, options?: RequestInit) => {
        return new Promise<Response>((resolve, reject) => {
          const timeoutId = setTimeout(() => {
            resolve({
              ok: true,
              json: () => Promise.resolve({ key: 'value' }),
            } as Response);
          }, 1500); // Takes 1.5 seconds

          // Listen for abort signal
          if (options?.signal) {
            const abortHandler = () => {
              clearTimeout(timeoutId);
              const error = new Error('The operation was aborted');
              error.name = 'AbortError';
              reject(error);
            };

            if (options.signal.aborted) {
              abortHandler();
            } else {
              options.signal.addEventListener('abort', abortHandler);
            }
          }
        });
      });

      const result = await client.fetch(2);
      expect(result.remoteConfig).toBeNull();
      expect(loggerDebug).toHaveBeenCalledWith(expect.stringContaining('timed out after 1000ms'));
    });

    test('should clear timeout when request completes successfully', async () => {
      const clearTimeoutSpy = jest.spyOn(global, 'clearTimeout');

      global.fetch = jest.fn((_url: string | URL | Request, _options?: RequestInit) => {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ key: 'value' }),
        } as Response);
      });

      const result = await client.fetch(1);
      expect(result.remoteConfig).toEqual({ key: 'value' });
      expect(clearTimeoutSpy).toHaveBeenCalled();

      clearTimeoutSpy.mockRestore();
    });
  });

  describe('customFetch (custom transport)', () => {
    test('invokes the custom transport with a fully-formed request instead of fetch', async () => {
      global.fetch = jest.fn();
      const customFetch = jest.fn(
        (_request: { url: string; method: string; headers: Record<string, string>; signal?: AbortSignal }) =>
          Promise.resolve({ ok: true, json: () => Promise.resolve({ key: 'value' }) } as Response),
      );
      const customClient = new RemoteConfigClient(mockApiKey, mockLogger, 'US', undefined, customFetch);

      const result = await customClient.fetch();

      expect(global.fetch).not.toHaveBeenCalled();
      expect(customFetch).toHaveBeenCalledTimes(1);
      const request = customFetch.mock.calls[0][0];
      expect(request.method).toBe('GET');
      expect(request.url).toContain('/config/test-api-key');
      expect(request.headers.Accept).toBe('*/*');
      expect(request.signal).toBeInstanceOf(AbortSignal);
      expect(result.remoteConfig).toEqual({ key: 'value' });
    });

    test('falls back to the built-in fetch when no custom transport is provided', async () => {
      global.fetch = jest.fn(() =>
        Promise.resolve({ ok: true, json: () => Promise.resolve({ key: 'value' }) } as Response),
      );
      const result = await client.fetch();

      expect(global.fetch).toHaveBeenCalledTimes(1);
      expect(result.remoteConfig).toEqual({ key: 'value' });
    });

    test('retry stays in the client around the custom transport (5xx then 200)', async () => {
      global.fetch = jest.fn();
      const customFetch = jest
        .fn()
        .mockResolvedValueOnce({ ok: false, status: 500, text: () => Promise.resolve('err') } as Response)
        .mockResolvedValueOnce({ ok: true, json: () => Promise.resolve({ key: 'value' }) } as Response);
      const customClient = new RemoteConfigClient(mockApiKey, mockLogger, 'US', undefined, customFetch);

      const result = await customClient.fetch(2);

      expect(customFetch).toHaveBeenCalledTimes(2);
      expect(result.remoteConfig).toEqual({ key: 'value' });
    });

    test('aborts a hung custom transport on timeout and retries instead of blocking forever', async () => {
      global.fetch = jest.fn();
      // Never-settling transport that ignores the abort signal. The client-side timeout must
      // still reject the await so the retry loop proceeds rather than hanging indefinitely.
      const customFetch = jest.fn(() => new Promise<Response>(() => undefined));
      const customClient = new RemoteConfigClient(mockApiKey, mockLogger, 'US', undefined, customFetch);

      // Returning at all (rather than hanging the test) proves the timeout aborted each hung
      // attempt; both retries ran and the loop gave up with a null config.
      const result = await customClient.fetch(2, 40);

      expect(customFetch).toHaveBeenCalledTimes(2);
      expect(result.remoteConfig).toBeNull();
    });

    test('surfaces a rejected custom transport through the retry loop', async () => {
      global.fetch = jest.fn();
      const customFetch = jest.fn().mockRejectedValue(new Error('network down'));
      const customClient = new RemoteConfigClient(mockApiKey, mockLogger, 'US', undefined, customFetch);

      const result = await customClient.fetch(1);

      expect(customFetch).toHaveBeenCalledTimes(1);
      expect(result.remoteConfig).toBeNull();
    });
  });

  describe('getUrlParams', () => {
    test('should generate correct US URL', () => {
      const expectedUrl = `https://sr-client-cfg.amplitude.com/config/test-api-key?config_group=browser`;
      const url = client.getUrlParams();
      expect(url).toBe(expectedUrl);
    });

    test('should generate correct EU URL', () => {
      client = new RemoteConfigClient(mockApiKey, mockLogger, 'EU');
      const expectedUrl = `https://sr-client-cfg.eu.amplitude.com/config/test-api-key?config_group=browser`;
      const url = client.getUrlParams();
      expect(url).toBe(expectedUrl);
    });

    test('should generate URL with custom server URL', () => {
      const customServerUrl = 'https://my-proxy.example.com/remote-config';
      client = new RemoteConfigClient(mockApiKey, mockLogger, 'US', customServerUrl);
      const expectedUrl = `https://my-proxy.example.com/remote-config/test-api-key?config_group=browser`;
      const url = client.getUrlParams();
      expect(url).toBe(expectedUrl);
    });

    test('should generate URL with a custom config group', () => {
      client = new RemoteConfigClient(mockApiKey, mockLogger, 'US', undefined, undefined, 'android');
      const expectedUrl = `https://sr-client-cfg.amplitude.com/config/test-api-key?config_group=android`;
      const url = client.getUrlParams();
      expect(url).toBe(expectedUrl);
    });

    test('should generate URL with the ios config group', () => {
      client = new RemoteConfigClient(mockApiKey, mockLogger, 'US', undefined, undefined, 'ios');
      const expectedUrl = `https://sr-client-cfg.amplitude.com/config/test-api-key?config_group=ios`;
      const url = client.getUrlParams();
      expect(url).toBe(expectedUrl);
    });
  });
});
