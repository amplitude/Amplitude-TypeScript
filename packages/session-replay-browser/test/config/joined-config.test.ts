/* eslint-disable @typescript-eslint/no-unsafe-call */
import { LogLevel, ILogger, ServerZone, RemoteConfig, Source } from '@amplitude/analytics-core';
import * as core from '@amplitude/analytics-core';
import { SessionReplayOptions } from 'src/typings/session-replay';
import {
  SessionReplayJoinedConfigGenerator,
  createSessionReplayJoinedConfigGenerator,
  removeInvalidSelectorsFromPrivacyConfig,
  isCachedRemoteConfigStale,
  MAX_CACHED_REMOTE_CONFIG_AGE_MS,
} from '../../src/config/joined-config';
import { SessionReplayLocalConfig } from '../../src/config/local-config';
import { PrivacyConfig, UGCFilterRule } from '../../src/config/types';
import { DEFAULT_URL_CHANGE_POLLING_INTERVAL } from '../../src/constants';

// Mock remote config storage
let mockRemoteConfig: RemoteConfig | null = null;
let mockRemoteConfigSource: Source = 'cache';
let mockRemoteConfigLastFetch: Date = new Date();

// Mock RemoteConfigClient - will be recreated for each test
let mockRemoteConfigClient: any;

let MockedRemoteConfigClient: jest.SpyInstance;
let originalRemoteConfigClient: typeof core.RemoteConfigClient;

type MockedLogger = jest.Mocked<ILogger>;
const samplingConfig = {
  sample_rate: 0.4,
  capture_enabled: true,
};
const privacyConfig: Required<Omit<PrivacyConfig, 'maskTextFn' | 'maskInputFn'>> = {
  defaultMaskLevel: 'medium',
  blockSelector: ['.anotherClassName'],
  maskSelector: [],
  unmaskSelector: [],
  maskAttributes: [],
  urlMaskLevels: [],
};

const mockLoggerProvider: MockedLogger = {
  error: jest.fn(),
  log: jest.fn(),
  disable: jest.fn(),
  enable: jest.fn(),
  warn: jest.fn(),
  debug: jest.fn(),
};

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
  privacyConfig: {},
};

const mockLocalConfig = new SessionReplayLocalConfig('static_key', mockOptions);

describe('SessionReplayJoinedConfigGenerator', () => {
  beforeEach(() => {
    mockRemoteConfig = {
      sr_sampling_config: samplingConfig,
      sr_privacy_config: {},
    };
    mockRemoteConfigSource = 'cache';
    mockRemoteConfigLastFetch = new Date();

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
            callback(mockRemoteConfig, mockRemoteConfigSource, mockRemoteConfigLastFetch);
            return 'mock-subscription-id';
          },
        ),
      unsubscribe: jest.fn(() => true),
      updateConfigs: jest.fn(),
    };

    // Set up RemoteConfigClient mock
    originalRemoteConfigClient = core.RemoteConfigClient;
    //
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    MockedRemoteConfigClient = jest.fn().mockImplementation(() => mockRemoteConfigClient);
    Object.defineProperty(core, 'RemoteConfigClient', {
      value: MockedRemoteConfigClient,
      writable: true,
      configurable: true,
    });
  });

  afterEach(() => {
    jest.resetAllMocks();

    // Clean up RemoteConfigClient mock
    if (MockedRemoteConfigClient) {
      Object.defineProperty(core, 'RemoteConfigClient', {
        value: originalRemoteConfigClient,
        writable: true,
        configurable: true,
      });
    }
  });

  describe('generateJoinedConfig', () => {
    let joinedConfigGenerator: SessionReplayJoinedConfigGenerator;
    beforeEach(async () => {
      jest.spyOn(document, 'createDocumentFragment').mockReturnValue({
        querySelector: () => true,
      } as unknown as DocumentFragment);
      joinedConfigGenerator = await createSessionReplayJoinedConfigGenerator('static_key', mockOptions);
    });

    describe('remote config subscription', () => {
      // SR-4234: subscribing in 'all' mode races a synchronous localStorage cache read
      // against the network fetch, and the cache always wins. This pins the fix —
      // subscribe must use a wait-for-remote delivery mode so the SDK prefers the live
      // config and only falls back to cache after the budget elapses.
      test('subscribes with { timeout } delivery mode (not "all")', async () => {
        await joinedConfigGenerator.generateJoinedConfig();
        // eslint-disable-next-line @typescript-eslint/unbound-method
        expect(mockRemoteConfigClient.subscribe).toHaveBeenCalledWith(
          'configs.sessionReplay',
          expect.objectContaining({ timeout: expect.any(Number) }),
          expect.any(Function),
        );
        // eslint-disable-next-line @typescript-eslint/unbound-method
        const deliveryMode = mockRemoteConfigClient.subscribe.mock.calls[0][1];
        expect(deliveryMode).not.toBe('all');
        expect(deliveryMode.timeout).toBeGreaterThan(0);
      });
    });

    describe('stale cached remote config', () => {
      test('disables capture when the cached config is older than the max age', async () => {
        mockRemoteConfigSource = 'cache';
        mockRemoteConfigLastFetch = new Date(Date.now() - MAX_CACHED_REMOTE_CONFIG_AGE_MS - 1000);
        jest.spyOn(mockLoggerProvider, 'error').mockImplementationOnce(() => {
          return;
        });

        const { joinedConfig, remoteConfig } = await joinedConfigGenerator.generateJoinedConfig();

        expect(joinedConfig.captureEnabled).toBe(false);
        expect(remoteConfig).toBeUndefined();
        // eslint-disable-next-line @typescript-eslint/unbound-method
        expect(mockLoggerProvider.error).toHaveBeenCalledWith(
          'Failed to generate joined config: ',
          expect.objectContaining({ message: 'Cached remote config is too old to use' }),
        );
      });

      test('uses a cached config that is within the max age', async () => {
        mockRemoteConfigSource = 'cache';
        mockRemoteConfigLastFetch = new Date(Date.now() - MAX_CACHED_REMOTE_CONFIG_AGE_MS + 60 * 1000);

        const { joinedConfig, remoteConfig } = await joinedConfigGenerator.generateJoinedConfig();

        expect(joinedConfig.captureEnabled).toBe(true);
        expect(remoteConfig?.sr_sampling_config).toEqual(samplingConfig);
      });

      test('does not apply the max age to a config fetched from remote', async () => {
        mockRemoteConfigSource = 'remote';
        mockRemoteConfigLastFetch = new Date(0);

        const { joinedConfig, remoteConfig } = await joinedConfigGenerator.generateJoinedConfig();

        expect(joinedConfig.captureEnabled).toBe(true);
        expect(remoteConfig?.sr_sampling_config).toEqual(samplingConfig);
      });
    });

    describe('semantic capture configuration', () => {
      test('remote family overrides preserve other local families and can kill capture', async () => {
        mockRemoteConfig = {
          sr_semantic_config: { enabled: false, families: { context: false } },
        };
        const generator = await createSessionReplayJoinedConfigGenerator('static_key', {
          ...mockOptions,
          semanticCapture: { enabled: true, sampleRate: 0.25, families: { context: true, visibility: false } },
        });
        const { joinedConfig, remoteConfig } = await generator.generateJoinedConfig();
        expect(joinedConfig.semanticCapture).toEqual({
          enabled: false,
          sampleRate: 0.25,
          families: { context: false, visibility: false },
        });
        expect(remoteConfig?.sr_semantic_config?.enabled).toBe(false);
      });

      test('remote controls preserve the local createCapture callback and cannot inject or replace it', async () => {
        const factory = jest.fn(() => {
          throw new Error('not called during configuration');
        });
        const remoteFactory = jest.fn();
        mockRemoteConfig = { sr_semantic_config: { enabled: true, sampleRate: 0.5, createCapture: remoteFactory } };
        const generator = await createSessionReplayJoinedConfigGenerator('static_key', {
          ...mockOptions,
          semanticCapture: { enabled: false, createCapture: factory },
        });
        const { joinedConfig } = await generator.generateJoinedConfig();
        expect(joinedConfig.semanticCapture).toEqual({
          enabled: true,
          sampleRate: 0.5,
          families: {},
          createCapture: factory,
        });
        const withoutCreateCapture = await joinedConfigGenerator.generateJoinedConfig();
        expect(withoutCreateCapture.joinedConfig.semanticCapture).not.toHaveProperty('createCapture');
        expect(factory).not.toHaveBeenCalled();
        expect(remoteFactory).not.toHaveBeenCalled();
      });

      test('a partial remote semantic config does not enable capture by default', async () => {
        mockRemoteConfig = { sr_semantic_config: { families: { context: true } } };
        const { joinedConfig } = await joinedConfigGenerator.generateJoinedConfig();
        expect(joinedConfig.semanticCapture).toEqual({ enabled: false, families: { context: true } });
      });

      test.each([NaN, Infinity, -0.1, 1.1])('invalid remote semantic sampleRate %s disables capture', async (rate) => {
        mockRemoteConfig = { sr_semantic_config: { enabled: true, sampleRate: rate } };
        const { joinedConfig } = await joinedConfigGenerator.generateJoinedConfig();
        expect(joinedConfig.semanticCapture?.sampleRate).toBe(0);
        // eslint-disable-next-line @typescript-eslint/unbound-method
        expect(mockLoggerProvider.warn).toHaveBeenCalledWith(expect.stringContaining('Invalid semantic sampleRate'));
      });

      test.each([0, 1])('valid remote semantic sampleRate %s is retained', async (rate) => {
        mockRemoteConfig = { sr_semantic_config: { enabled: true, sampleRate: rate } };
        const { joinedConfig } = await joinedConfigGenerator.generateJoinedConfig();
        expect(joinedConfig.semanticCapture?.sampleRate).toBe(rate);
      });
    });

    describe('with successful sampling config fetch', () => {
      test('should use sample_rate and capture_enabled from API', async () => {
        mockRemoteConfig = {
          sr_sampling_config: samplingConfig,
        };
        const { joinedConfig: config } = await joinedConfigGenerator.generateJoinedConfig();
        expect(config).toEqual({
          ...mockLocalConfig,
          optOut: mockLocalConfig.optOut,
          sampleRate: samplingConfig.sample_rate,
          captureEnabled: samplingConfig.capture_enabled,
        });
      });

      test.each([
        { 샘플링_설정: { 캡처_활성화: true } },
        { sr_foo: 'invalid' },
        { sr_foo: 1 },
        { sr_foo: false },
        { sr_foo: undefined },
        { sr_foo: null },
        { sr_foo: {} },
        { sr_foo: [] },
      ])('should ignore improper config keys', async (inputConfig) => {
        mockRemoteConfig = inputConfig as any;
        const { joinedConfig: config } = await joinedConfigGenerator.generateJoinedConfig();
        expect(config).toStrictEqual({
          ...mockLocalConfig,
          captureEnabled: true,
          optOut: mockLocalConfig.optOut,
          interactionConfig: undefined,
          loggingConfig: undefined,
        });
      });

      test('should use sample_rate only from API', async () => {
        mockRemoteConfig = {
          sr_sampling_config: { sample_rate: samplingConfig.sample_rate },
        };
        const { joinedConfig: config } = await joinedConfigGenerator.generateJoinedConfig();
        expect(config).toEqual({
          ...mockLocalConfig,
          optOut: mockLocalConfig.optOut,
          sampleRate: samplingConfig.sample_rate,
          captureEnabled: false,
        });
      });
      test('should use capture_enabled only from API', async () => {
        mockRemoteConfig = {
          sr_sampling_config: { capture_enabled: false },
        };
        const { joinedConfig: config } = await joinedConfigGenerator.generateJoinedConfig();
        expect(config).toEqual({
          ...mockLocalConfig,
          optOut: mockLocalConfig.optOut,
          captureEnabled: false,
        });
      });
      test('should use min_session_duration_ms from API', async () => {
        mockRemoteConfig = {
          sr_sampling_config: { ...samplingConfig, min_session_duration_ms: 3000 },
        };
        const { joinedConfig: config } = await joinedConfigGenerator.generateJoinedConfig();
        expect(config.minSessionDurationMs).toBe(3000);
      });
      test('should clamp min_session_duration_ms above ceiling and warn', async () => {
        mockRemoteConfig = {
          sr_sampling_config: { ...samplingConfig, min_session_duration_ms: 30_000_000 },
        };
        const { joinedConfig: config } = await joinedConfigGenerator.generateJoinedConfig();
        expect(config.minSessionDurationMs).toBe(60_000);
        // eslint-disable-next-line @typescript-eslint/unbound-method
        expect(mockLocalConfig.loggerProvider.warn).toHaveBeenCalledWith(
          expect.stringContaining('exceeds 60000ms ceiling; clamping'),
        );
      });
      test('should drop negative min_session_duration_ms and warn', async () => {
        mockRemoteConfig = {
          sr_sampling_config: { ...samplingConfig, min_session_duration_ms: -100 },
        };
        const { joinedConfig: config } = await joinedConfigGenerator.generateJoinedConfig();
        expect(config.minSessionDurationMs).toBeUndefined();
        // eslint-disable-next-line @typescript-eslint/unbound-method
        expect(mockLocalConfig.loggerProvider.warn).toHaveBeenCalledWith(expect.stringContaining('is negative'));
      });
      test('should drop non-finite min_session_duration_ms and warn', async () => {
        mockRemoteConfig = {
          sr_sampling_config: { ...samplingConfig, min_session_duration_ms: 'not-a-number' as unknown as number },
        };
        const { joinedConfig: config } = await joinedConfigGenerator.generateJoinedConfig();
        expect(config.minSessionDurationMs).toBeUndefined();
        // eslint-disable-next-line @typescript-eslint/unbound-method
        expect(mockLocalConfig.loggerProvider.warn).toHaveBeenCalledWith(
          expect.stringContaining('not a finite number'),
        );
      });
      test('should drop NaN min_session_duration_ms and warn', async () => {
        mockRemoteConfig = {
          sr_sampling_config: { ...samplingConfig, min_session_duration_ms: NaN },
        };
        const { joinedConfig: config } = await joinedConfigGenerator.generateJoinedConfig();
        expect(config.minSessionDurationMs).toBeUndefined();
      });
      test('should set captureEnabled to true if no values returned from API', async () => {
        mockRemoteConfig = {
          sr_sampling_config: {} as any,
        };
        const { joinedConfig: config } = await joinedConfigGenerator.generateJoinedConfig();
        expect(config).toEqual({
          ...mockLocalConfig,
          optOut: mockLocalConfig.optOut,
          captureEnabled: true,
        });
      });
    });

    describe('with unsuccessful sampling config fetch', () => {
      test('should log error when no remote config', async () => {
        mockRemoteConfig = null;
        jest.spyOn(mockLoggerProvider, 'error').mockImplementationOnce(() => {
          return;
        });
        await joinedConfigGenerator.generateJoinedConfig();
        // eslint-disable-next-line @typescript-eslint/unbound-method
        expect(mockLoggerProvider.error).toHaveBeenCalledWith(
          'Failed to generate joined config: ',
          expect.objectContaining({
            message: 'No remote config received',
          }),
        );
      });
      test('should set captureEnabled to false when no remote config', async () => {
        mockRemoteConfig = null;
        const { joinedConfig: config } = await joinedConfigGenerator.generateJoinedConfig();
        expect(config).toEqual({
          ...mockLocalConfig,
          optOut: mockLocalConfig.optOut,
          captureEnabled: false,
        });
      });
      test('should set return an undefined remote config', async () => {
        mockRemoteConfig = null;
        const { localConfig } = await joinedConfigGenerator.generateJoinedConfig();
        expect(localConfig).toEqual(mockLocalConfig);
      });
    });
    describe('with successful privacy config fetch', () => {
      const privacySelectorTest = async (
        remotePrivacyConfig?: PrivacyConfig,
        configGenerator: SessionReplayJoinedConfigGenerator = joinedConfigGenerator,
      ) => {
        mockRemoteConfig = {
          sr_privacy_config: remotePrivacyConfig,
        };
        const { joinedConfig } = await configGenerator.generateJoinedConfig();
        return joinedConfig;
      };

      test('should join string block selector from API', async () => {
        const config = await privacySelectorTest(
          privacyConfig,
          await createSessionReplayJoinedConfigGenerator('static_key', {
            ...mockOptions,
            privacyConfig: {
              blockSelector: '.className',
            },
          }),
        );
        expect(config).toEqual({
          ...mockLocalConfig,
          captureEnabled: true,
          optOut: mockLocalConfig.optOut,
          privacyConfig: {
            ...privacyConfig,
            maskSelector: undefined,
            unmaskSelector: ['.amp-unmask'],
            blockSelector: ['.className', '.anotherClassName'],
          },
        });
      });

      test('should preserve local maskTextFn and maskInputFn when joining remote privacy config', async () => {
        const maskTextFn = jest.fn();
        const maskInputFn = jest.fn();
        const config = await privacySelectorTest(
          { defaultMaskLevel: 'conservative' },
          await createSessionReplayJoinedConfigGenerator('static_key', {
            ...mockOptions,
            privacyConfig: { maskTextFn, maskInputFn },
          }),
        );
        expect(config.privacyConfig?.maskTextFn).toBe(maskTextFn);
        expect(config.privacyConfig?.maskInputFn).toBe(maskInputFn);
        expect(config.privacyConfig?.defaultMaskLevel).toBe('conservative');
      });

      test.each(['block', 'mask'])('should join %p selector from API', async (selectorType) => {
        const config = await privacySelectorTest(
          {
            [`${selectorType}Selector`]: ['.remoteClassName'],
          },
          await createSessionReplayJoinedConfigGenerator('static_key', {
            ...mockOptions,
            privacyConfig: {
              [`${selectorType}Selector`]: ['.localClassName'],
            },
          }),
        );
        expect(config).toEqual({
          ...mockLocalConfig,
          captureEnabled: true,
          optOut: mockLocalConfig.optOut,
          privacyConfig: {
            ...{
              defaultMaskLevel: 'medium',
              blockSelector: undefined,
              maskSelector: undefined,
              unmaskSelector: ['.amp-unmask'],
              maskAttributes: [],
              urlMaskLevels: [],
            },
            ...{ [`${selectorType}Selector`]: ['.localClassName', '.remoteClassName'] },
          },
        });
      });

      test('should join "unmask" selector from API', async () => {
        const config = await privacySelectorTest(
          { unmaskSelector: ['.remoteClassName'] },
          await createSessionReplayJoinedConfigGenerator('static_key', {
            ...mockOptions,
            privacyConfig: { unmaskSelector: ['.localClassName'] },
          }),
        );
        expect(config).toEqual({
          ...mockLocalConfig,
          captureEnabled: true,
          optOut: mockLocalConfig.optOut,
          loggingConfig: undefined,
          interactionConfig: undefined,
          privacyConfig: {
            defaultMaskLevel: 'medium',
            blockSelector: undefined,
            maskSelector: undefined,
            unmaskSelector: ['.amp-unmask', '.localClassName', '.remoteClassName'],
            maskAttributes: [],
            urlMaskLevels: [],
          },
        });
      });

      test('should dedupe .amp-unmask when user explicitly passes it alongside the auto-injected default', async () => {
        const config = await privacySelectorTest(
          { unmaskSelector: ['.remoteClassName'] },
          await createSessionReplayJoinedConfigGenerator('static_key', {
            ...mockOptions,
            privacyConfig: { unmaskSelector: ['.amp-unmask', '.localClassName'] },
          }),
        );
        expect(config.privacyConfig?.unmaskSelector).toEqual(['.amp-unmask', '.localClassName', '.remoteClassName']);
      });

      test('resolves identical selectors in config order, then gives remote rules precedence', async () => {
        const config = await privacySelectorTest(
          {
            blockSelector: '.remote-block',
            maskSelector: ['.remote-mask', '.remote-unmask'],
            unmaskSelector: ['.remote-unmask'],
          },
          await createSessionReplayJoinedConfigGenerator('static_key', {
            ...mockOptions,
            privacyConfig: {
              blockSelector: ['.local-block', '.local-mask'],
              maskSelector: ['.local-mask', '.local-unmask'],
              unmaskSelector: ['.local-unmask', '.remote-block', '.remote-mask'],
            },
          }),
        );
        expect(config.privacyConfig?.blockSelector).toEqual(['.local-block', '.remote-block']);
        expect(config.privacyConfig?.maskSelector).toEqual(['.local-mask', '.remote-mask']);
        expect(config.privacyConfig?.unmaskSelector).toEqual(['.local-unmask', '.amp-unmask', '.remote-unmask']);
      });

      test('should use default mask level from API', async () => {
        const config = await privacySelectorTest({
          ...privacyConfig,
          defaultMaskLevel: 'light',
        });
        expect(config).toStrictEqual({
          ...mockLocalConfig,
          captureEnabled: true,
          optOut: mockLocalConfig.optOut,
          loggingConfig: undefined,
          privacyConfig: {
            ...privacyConfig,
            defaultMaskLevel: 'light',
            maskSelector: undefined,
            unmaskSelector: ['.amp-unmask'],
          },
          interactionConfig: undefined,
        });
      });

      test('should use block selector from local if no API response', async () => {
        const config = await privacySelectorTest(
          {},
          await createSessionReplayJoinedConfigGenerator('static_key', {
            ...mockOptions,
            privacyConfig: {
              blockSelector: '.className',
            },
          }),
        );
        expect(config).toEqual({
          ...mockLocalConfig,
          captureEnabled: true,
          optOut: mockLocalConfig.optOut,
          privacyConfig: {
            defaultMaskLevel: 'medium',
            blockSelector: ['.className'],
            maskSelector: undefined,
            unmaskSelector: ['.amp-unmask'],
            maskAttributes: [],
            urlMaskLevels: [],
          },
        });
      });

      test('should update to remote config when local privacy config is undefined', async () => {
        mockRemoteConfig = {
          sr_privacy_config: privacyConfig,
        };
        const configGenerator = await createSessionReplayJoinedConfigGenerator('static_key', {
          ...mockOptions,
          privacyConfig: undefined,
        });
        const { joinedConfig: config } = await configGenerator.generateJoinedConfig();
        expect(config).toEqual({
          ...mockLocalConfig,
          captureEnabled: true,
          optOut: mockLocalConfig.optOut,
          privacyConfig: {
            ...privacyConfig,
            maskSelector: undefined,
            unmaskSelector: ['.amp-unmask'],
          },
        });
      });

      describe('with maskAttributes config', () => {
        test('should merge local and remote maskAttributes', async () => {
          const config = await privacySelectorTest(
            { maskAttributes: ['aria-label'] },
            await createSessionReplayJoinedConfigGenerator('static_key', {
              ...mockOptions,
              privacyConfig: { maskAttributes: ['placeholder'] },
            }),
          );
          expect(config.privacyConfig?.maskAttributes).toEqual(['placeholder', 'aria-label']);
        });

        test('should deduplicate maskAttributes present in both local and remote', async () => {
          const config = await privacySelectorTest(
            { maskAttributes: ['placeholder', 'aria-label'] },
            await createSessionReplayJoinedConfigGenerator('static_key', {
              ...mockOptions,
              privacyConfig: { maskAttributes: ['placeholder'] },
            }),
          );
          expect(config.privacyConfig?.maskAttributes).toEqual(['placeholder', 'aria-label']);
        });

        test('should use only local maskAttributes when remote has none', async () => {
          const config = await privacySelectorTest(
            {},
            await createSessionReplayJoinedConfigGenerator('static_key', {
              ...mockOptions,
              privacyConfig: { maskAttributes: ['placeholder'] },
            }),
          );
          expect(config.privacyConfig?.maskAttributes).toEqual(['placeholder']);
        });

        test('should use only remote maskAttributes when local has none', async () => {
          const config = await privacySelectorTest({ maskAttributes: ['aria-label'] });
          expect(config.privacyConfig?.maskAttributes).toEqual(['aria-label']);
        });

        test('should produce empty maskAttributes when neither local nor remote has any', async () => {
          const config = await privacySelectorTest({});
          expect(config.privacyConfig?.maskAttributes).toEqual([]);
        });
      });

      describe('with urlMaskLevels config', () => {
        const remoteRule = { match: 'https://example.com/admin/*', maskLevel: 'conservative' as const };
        const localRule = { match: 'https://example.com/public/*', maskLevel: 'light' as const };

        test('should prepend remote urlMaskLevels before local (remote has priority)', async () => {
          const config = await privacySelectorTest(
            { urlMaskLevels: [remoteRule] },
            await createSessionReplayJoinedConfigGenerator('static_key', {
              ...mockOptions,
              privacyConfig: { urlMaskLevels: [localRule] },
            }),
          );
          expect(config.privacyConfig?.urlMaskLevels).toEqual([remoteRule, localRule]);
        });

        test('should use only local urlMaskLevels when remote has none', async () => {
          const config = await privacySelectorTest(
            {},
            await createSessionReplayJoinedConfigGenerator('static_key', {
              ...mockOptions,
              privacyConfig: { urlMaskLevels: [localRule] },
            }),
          );
          expect(config.privacyConfig?.urlMaskLevels).toEqual([localRule]);
        });

        test('should use only remote urlMaskLevels when local has none', async () => {
          const config = await privacySelectorTest({ urlMaskLevels: [remoteRule] });
          expect(config.privacyConfig?.urlMaskLevels).toEqual([remoteRule]);
        });

        test('should produce empty urlMaskLevels when neither local nor remote has any', async () => {
          const config = await privacySelectorTest({});
          expect(config.privacyConfig?.urlMaskLevels).toEqual([]);
        });

        test('remote defaultMaskLevel wins over local defaultMaskLevel', async () => {
          // P1: remote config must override local when both specify defaultMaskLevel.
          // Local says 'conservative'; remote says 'light' — joined config must reflect 'light'.
          const config = await privacySelectorTest(
            { defaultMaskLevel: 'light' },
            await createSessionReplayJoinedConfigGenerator('static_key', {
              ...mockOptions,
              privacyConfig: { defaultMaskLevel: 'conservative' },
            }),
          );
          expect(config.privacyConfig?.defaultMaskLevel).toBe('light');
        });

        test('local urlMaskLevels are preserved when sr_privacy_config is absent from remote', async () => {
          // P1: when the remote response has no sr_privacy_config key at all, the joined config
          // should fall back to the local config as-is — local urlMaskLevels must not be lost.
          const localRule = { match: 'https://example.com/admin/*', maskLevel: 'conservative' as const };
          mockRemoteConfig = {
            sr_sampling_config: samplingConfig,
            // intentionally no sr_privacy_config key
          };
          const configGenerator = await createSessionReplayJoinedConfigGenerator('static_key', {
            ...mockOptions,
            privacyConfig: { urlMaskLevels: [localRule] },
          });
          const { joinedConfig: config } = await configGenerator.generateJoinedConfig();
          expect(config.privacyConfig?.urlMaskLevels).toEqual([localRule]);
        });
      });
    });

    describe('SessionReplayLocalConfig privacyConfig', () => {
      test('should include .amp-unmask in unmaskSelector when no privacyConfig is provided', () => {
        const config = new SessionReplayLocalConfig('static_key', {
          ...mockOptions,
          privacyConfig: undefined,
        });
        expect(config.privacyConfig?.unmaskSelector).toEqual(['.amp-unmask']);
      });

      test('should include .amp-unmask in unmaskSelector when privacyConfig has no unmaskSelector', () => {
        const config = new SessionReplayLocalConfig('static_key', {
          ...mockOptions,
          privacyConfig: { blockSelector: '.block-me' },
        });
        expect(config.privacyConfig?.unmaskSelector).toEqual(['.amp-unmask']);
      });

      test('should prepend .amp-unmask before user-provided unmaskSelector entries', () => {
        const config = new SessionReplayLocalConfig('static_key', {
          ...mockOptions,
          privacyConfig: { unmaskSelector: ['.custom-unmask', '#my-id'] },
        });
        expect(config.privacyConfig?.unmaskSelector).toEqual(['.amp-unmask', '.custom-unmask', '#my-id']);
      });

      test('should dedupe .amp-unmask when user explicitly includes it in unmaskSelector', () => {
        const config = new SessionReplayLocalConfig('static_key', {
          ...mockOptions,
          privacyConfig: { unmaskSelector: ['.amp-unmask', '.foo'] },
        });
        expect(config.privacyConfig?.unmaskSelector).toEqual(['.amp-unmask', '.foo']);
      });

      test('should preserve other privacyConfig properties alongside the injected unmaskSelector', () => {
        const config = new SessionReplayLocalConfig('static_key', {
          ...mockOptions,
          privacyConfig: {
            blockSelector: '.block-me',
            maskSelector: ['.mask-me'],
            defaultMaskLevel: 'conservative',
          },
        });
        expect(config.privacyConfig).toEqual({
          blockSelector: '.block-me',
          maskSelector: ['.mask-me'],
          defaultMaskLevel: 'conservative',
          unmaskSelector: ['.amp-unmask'],
        });
      });

      test('should always set privacyConfig (never undefined)', () => {
        const config = new SessionReplayLocalConfig('static_key', {
          ...mockOptions,
          privacyConfig: undefined,
        });
        expect(config.privacyConfig).toBeDefined();
      });
    });

    describe('with interaction config', () => {
      test('should validate UGC filter rules when provided', () => {
        const validRules = [
          { selector: 'https://example.com/user/*', replacement: 'https://example.com/user/user_id' },
          { selector: 'https://example.com/product/*', replacement: 'https://example.com/product/product_id' },
        ];
        const config = new SessionReplayLocalConfig('static_key', {
          ...mockOptions,
          interactionConfig: {
            enabled: true,
            batch: false,
            ugcFilterRules: validRules,
          },
        });
        expect(config.interactionConfig?.ugcFilterRules).toEqual(validRules);
      });

      test('should set urlChangePollingInterval to default value when not provided', () => {
        const config = new SessionReplayLocalConfig('static_key', mockOptions);
        expect(config.urlChangePollingInterval).toBe(DEFAULT_URL_CHANGE_POLLING_INTERVAL);
      });

      test('should set urlChangePollingInterval to custom value when provided', () => {
        const customInterval = 2000;
        const config = new SessionReplayLocalConfig('static_key', {
          ...mockOptions,
          urlChangePollingInterval: customInterval,
        });
        expect(config.urlChangePollingInterval).toBe(customInterval);
      });

      test('should set urlChangePollingInterval to 0 when explicitly set to 0', () => {
        const config = new SessionReplayLocalConfig('static_key', {
          ...mockOptions,
          urlChangePollingInterval: 0,
        });
        expect(config.urlChangePollingInterval).toBe(0);
      });

      test('should default captureAdoptedStyleSheets to true when not provided', () => {
        const config = new SessionReplayLocalConfig('static_key', mockOptions);
        expect(config.captureAdoptedStyleSheets).toBe(true);
      });

      test('should set captureAdoptedStyleSheets to true when provided', () => {
        const config = new SessionReplayLocalConfig('static_key', {
          ...mockOptions,
          captureAdoptedStyleSheets: true,
        });
        expect(config.captureAdoptedStyleSheets).toBe(true);
      });

      test('should set captureAdoptedStyleSheets to false when provided', () => {
        const config = new SessionReplayLocalConfig('static_key', {
          ...mockOptions,
          captureAdoptedStyleSheets: false,
        });
        expect(config.captureAdoptedStyleSheets).toBe(false);
      });

      test('should throw error for invalid UGC filter rules with non-string selector', () => {
        const invalidRules = [{ selector: 123, replacement: 'replacement' }] as unknown as UGCFilterRule[];
        expect(() => {
          new SessionReplayLocalConfig('static_key', {
            ...mockOptions,
            interactionConfig: {
              enabled: true,
              batch: false,
              ugcFilterRules: invalidRules,
            },
          });
        }).toThrow('ugcFilterRules must be an array of objects with selector and replacement properties');
      });

      test('should throw error for invalid UGC filter rules with non-string replacement', () => {
        const invalidRules = [{ selector: 'pattern', replacement: 456 }] as unknown as UGCFilterRule[];
        expect(() => {
          new SessionReplayLocalConfig('static_key', {
            ...mockOptions,
            interactionConfig: {
              enabled: true,
              batch: false,
              ugcFilterRules: invalidRules,
            },
          });
        }).toThrow('ugcFilterRules must be an array of objects with selector and replacement properties');
      });

      test('should throw error for invalid UGC filter rules with invalid glob pattern', () => {
        const invalidRules = [{ selector: 'invalid[pattern', replacement: 'replacement' }];
        expect(() => {
          new SessionReplayLocalConfig('static_key', {
            ...mockOptions,
            interactionConfig: {
              enabled: true,
              batch: false,
              ugcFilterRules: invalidRules,
            },
          });
        }).toThrow('ugcFilterRules must be an array of objects with valid globs');
      });
    });

    describe('with interaction config ugcFilterRules', () => {
      let configGenerator: SessionReplayJoinedConfigGenerator;

      beforeEach(async () => {
        configGenerator = await createSessionReplayJoinedConfigGenerator('static_key', mockOptions);
      });

      test('should preserve local ugcFilterRules when remote config has no ugcFilterRules', async () => {
        const localUgcFilterRules = [
          { selector: 'https://example.com/local/*', replacement: 'https://example.com/local/local_id' },
        ];
        const remoteInteractionConfig = {
          enabled: true,
          batch: true,
        };

        const localConfigGenerator = await createSessionReplayJoinedConfigGenerator('static_key', {
          ...mockOptions,
          interactionConfig: {
            enabled: true,
            batch: false,
            ugcFilterRules: localUgcFilterRules,
          },
        });

        mockRemoteConfig = {
          sr_interaction_config: remoteInteractionConfig,
        };

        const { joinedConfig: config } = await localConfigGenerator.generateJoinedConfig();
        expect(config.interactionConfig).toEqual({
          ...remoteInteractionConfig,
          ugcFilterRules: localUgcFilterRules,
        });
      });

      test('should use remote ugcFilterRules when local config has no ugcFilterRules', async () => {
        const remoteUgcFilterRules = [
          { selector: 'https://example.com/remote/*', replacement: 'https://example.com/remote/remote_id' },
        ];
        const remoteInteractionConfig = {
          enabled: true,
          batch: true,
          ugcFilterRules: remoteUgcFilterRules,
        };

        mockRemoteConfig = {
          sr_interaction_config: remoteInteractionConfig,
        };

        const { joinedConfig: config } = await configGenerator.generateJoinedConfig();
        expect(config.interactionConfig).toEqual(remoteInteractionConfig);
      });

      test('should handle undefined interaction config', async () => {
        mockRemoteConfig = {
          sr_interaction_config: undefined,
        };
        const { joinedConfig: config } = await configGenerator.generateJoinedConfig();
        expect(config.interactionConfig).toBeUndefined();
      });

      test('should handle empty ugcFilterRules array', async () => {
        const localUgcFilterRules: UGCFilterRule[] = [];
        const remoteInteractionConfig = {
          enabled: true,
          batch: true,
        };

        const localConfigGenerator = await createSessionReplayJoinedConfigGenerator('static_key', {
          ...mockOptions,
          interactionConfig: {
            enabled: true,
            batch: false,
            ugcFilterRules: localUgcFilterRules,
          },
        });

        mockRemoteConfig = {
          sr_interaction_config: remoteInteractionConfig,
        };

        const { joinedConfig: config } = await localConfigGenerator.generateJoinedConfig();
        expect(config.interactionConfig).toEqual({
          ...remoteInteractionConfig,
          ugcFilterRules: localUgcFilterRules,
        });
      });
    });
  });

  describe('removeInvalidSelectorsFromPrivacyConfig', () => {
    test('should handle string block selector correctly', async () => {
      const privacyConfig = {
        blockSelector: 'FASE<:F>!@<?#>!#<',
      };
      const updatedPrivacyConfig = removeInvalidSelectorsFromPrivacyConfig(privacyConfig, mockLoggerProvider);
      expect(updatedPrivacyConfig).toStrictEqual({
        blockSelector: undefined,
        maskSelector: undefined,
        unmaskSelector: undefined,
      });
    });
  });

  describe('generateJoinedConfig with undefined privacyConfig on joined config', () => {
    test('should fall back to empty object when config.privacyConfig is undefined', async () => {
      // Directly instantiate with a local config that has privacyConfig stripped,
      // exercising the `config.privacyConfig ?? {}` branch in joined-config.ts.
      // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
      const generator = new SessionReplayJoinedConfigGenerator(mockRemoteConfigClient, {
        ...mockLocalConfig,
        privacyConfig: undefined,
      } as any);
      mockRemoteConfig = { sr_privacy_config: { blockSelector: ['.remote-block'] } };
      const { joinedConfig } = await generator.generateJoinedConfig();
      expect(joinedConfig.privacyConfig?.blockSelector).toEqual(['.remote-block']);
    });
  });

  describe('createSessionReplayJoinedConfigGenerator with config server url', () => {
    test('should create a SessionReplayJoinedConfigGenerator with the correct remote config client', async () => {
      const configServerUrl = 'https://config.amplitude.com';
      const joinedConfigGenerator = await createSessionReplayJoinedConfigGenerator('static_key', {
        ...mockOptions,
        configServerUrl,
      });

      // Verify RemoteConfigClient was called with the correct parameters (5th arg is the
      // optional handleFetchConfig custom transport, undefined when not configured).
      expect(MockedRemoteConfigClient).toHaveBeenCalledWith(
        'static_key',
        mockLoggerProvider,
        ServerZone.EU,
        configServerUrl,
        undefined,
      );

      // Verify the generator was created successfully
      expect(joinedConfigGenerator).toBeInstanceOf(SessionReplayJoinedConfigGenerator);
    });

    test('should pass undefined configServerUrl when not provided', async () => {
      await createSessionReplayJoinedConfigGenerator('static_key', mockOptions);

      // Verify RemoteConfigClient was called with undefined for configServerUrl
      expect(MockedRemoteConfigClient).toHaveBeenCalledWith(
        'static_key',
        mockLoggerProvider,
        ServerZone.EU,
        undefined,
        undefined,
      );
    });

    test('uses the shared HTTP client for the remote config request', async () => {
      const httpClient = { send: jest.fn().mockResolvedValue({ status: 200 }) };
      await createSessionReplayJoinedConfigGenerator('static_key', { ...mockOptions, httpClient });
      const customFetch = MockedRemoteConfigClient.mock.calls[0][4] as core.RemoteConfigCustomFetch;
      const request: core.RemoteConfigFetchRequest = {
        url: 'https://example.com/config',
        method: 'GET',
        headers: {},
        signal: new AbortController().signal,
      };
      await customFetch(request);
      expect(httpClient.send).toHaveBeenCalledWith(request.url, {
        method: 'GET',
        headers: request.headers,
        signal: request.signal,
      });
    });

    test('should pass handleFetchConfig through to RemoteConfigClient as the custom transport', async () => {
      const handleFetchConfig = jest.fn(() =>
        Promise.resolve({ ok: true, json: () => Promise.resolve({}) } as Response),
      );

      await createSessionReplayJoinedConfigGenerator('static_key', { ...mockOptions, handleFetchConfig });

      // The customer's handleFetchConfig must arrive as the 5th (customFetch) constructor arg.
      expect(MockedRemoteConfigClient).toHaveBeenCalledWith(
        'static_key',
        mockLoggerProvider,
        ServerZone.EU,
        undefined,
        handleFetchConfig,
      );
    });
  });
});

describe('isCachedRemoteConfigStale', () => {
  const now = 1_800_000_000_000;

  test('is not stale within the max age', () => {
    expect(isCachedRemoteConfigStale(new Date(now - MAX_CACHED_REMOTE_CONFIG_AGE_MS), now)).toBe(false);
  });

  test('is stale past the max age', () => {
    expect(isCachedRemoteConfigStale(new Date(now - MAX_CACHED_REMOTE_CONFIG_AGE_MS - 1), now)).toBe(true);
  });

  test('is stale when lastFetch is missing or invalid', () => {
    expect(isCachedRemoteConfigStale(undefined, now)).toBe(true);
    expect(isCachedRemoteConfigStale(new Date('not a date'), now)).toBe(true);
  });

  test('defaults to the current time', () => {
    expect(isCachedRemoteConfigStale(new Date())).toBe(false);
  });
});
