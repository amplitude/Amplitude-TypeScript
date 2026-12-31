// FIXME: remove these eslint rules
/* eslint-disable @typescript-eslint/no-unsafe-member-access */
/* eslint-disable @typescript-eslint/no-unsafe-call */
/* eslint-disable @typescript-eslint/no-unsafe-return */
/* eslint-disable @typescript-eslint/no-unsafe-assignment */
/* eslint-disable @typescript-eslint/no-require-imports */
/* eslint-disable @typescript-eslint/no-var-requires */

jest.mock('react-native');

jest.mock('../src/logger', () => require('./utils/logger'));

import { init, start, stop, getSessionId, teardown, setOptOut, type SessionReplayConfig } from '../src/index';
import { NativeModules } from 'react-native';
import { LogLevel } from '@amplitude/analytics-types';

const mockNativeModules = NativeModules as jest.Mocked<typeof NativeModules>;

describe('Session Replay Integration Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.resetModules();
  });

  it('should allow complete workflow using exported functions', async () => {
    const testConfig: SessionReplayConfig = {
      apiKey: 'test-api-key',
      serverZone: 'US',
      logLevel: LogLevel.Warn,
      sessionId: 12345,
    };

    await init(testConfig);
    expect(mockNativeModules.AMPNativeSessionReplay.setup).toHaveBeenCalledWith(
      expect.objectContaining({
        apiKey: 'test-api-key',
        serverZone: 'US',
        logLevel: LogLevel.Warn,
      }),
    );
    const [setupConfig] = jest.mocked(mockNativeModules.AMPNativeSessionReplay.setup).mock.calls[0] as [
      Record<string, unknown>,
    ];
    expect(Object.keys(setupConfig)).not.toContain('autoStart');

    await start();
    expect(mockNativeModules.AMPNativeSessionReplay.start).toHaveBeenCalled();

    // getSessionId() parses the native custom session id; the native numeric
    // session API is no longer called.
    const sessionId = await getSessionId();
    expect(sessionId).toBe(12345);
    expect(mockNativeModules.AMPNativeSessionReplay.getCustomSessionId).toHaveBeenCalled();
    expect(mockNativeModules.AMPNativeSessionReplay.getSessionId).not.toHaveBeenCalled();

    await stop();
    expect(mockNativeModules.AMPNativeSessionReplay.stop).toHaveBeenCalled();

    await setOptOut(true);
    expect(mockNativeModules.AMPNativeSessionReplay.setOptOut).toHaveBeenCalledWith(true);

    await teardown();
    expect(mockNativeModules.AMPNativeSessionReplay.teardown).toHaveBeenCalled();

    const calls = jest.mocked(mockNativeModules.AMPNativeSessionReplay);
    expect(calls.setup).toHaveBeenCalled();
    expect(calls.start).toHaveBeenCalled();
    expect(calls.getCustomSessionId).toHaveBeenCalled();
    expect(calls.stop).toHaveBeenCalled();
    expect(calls.setOptOut).toHaveBeenCalled();
    expect(calls.teardown).toHaveBeenCalled();
  });

  it('clears JS state during teardown so the SDK can be initialized again', async () => {
    let pending!: Promise<void>;
    let setupMock!: jest.Mock;
    jest.isolateModules(() => {
      const {
        init: freshInit,
        teardown: freshTeardown,
        start: freshStart,
      } = require('../src/index') as typeof import('../src/index');
      const { NativeModules: freshNativeModules } = require('react-native') as typeof import('react-native');
      setupMock = (freshNativeModules as jest.Mocked<typeof NativeModules>).AMPNativeSessionReplay.setup;
      pending = (async () => {
        await freshInit({ apiKey: 'first-api-key' });
        await freshTeardown();
        await freshStart();
        await freshInit({ apiKey: 'second-api-key' });
      })();
    });

    await pending;
    expect(setupMock).toHaveBeenCalledTimes(2);
    expect(setupMock).toHaveBeenLastCalledWith(expect.objectContaining({ apiKey: 'second-api-key' }));
  });

  it('does not call native lifecycle methods before initialization', async () => {
    let pending!: Promise<void>;
    let nativeModule!: jest.Mocked<(typeof NativeModules)['AMPNativeSessionReplay']>;
    jest.isolateModules(() => {
      const { teardown: freshTeardown, setOptOut: freshSetOptOut } =
        require('../src/index') as typeof import('../src/index');
      const { NativeModules: freshNativeModules } = require('react-native') as typeof import('react-native');
      nativeModule = (freshNativeModules as jest.Mocked<typeof NativeModules>).AMPNativeSessionReplay;
      pending = (async () => {
        await freshSetOptOut(true);
        await freshTeardown();
      })();
    });

    await pending;
    expect(nativeModule.setOptOut).not.toHaveBeenCalled();
    expect(nativeModule.teardown).not.toHaveBeenCalled();
  });

  it.each([
    { platform: 'android', expectedWarnings: [['SessionReplay is not initialized']] },
    { platform: 'ios', expectedWarnings: [] },
  ] as const)('skips native targeting before initialization on $platform', async ({ platform, expectedWarnings }) => {
    const { Platform, NativeModules } = require('react-native') as typeof import('./__mocks__/react-native');
    Platform.OS = platform;
    const { onEvent, setUserProperties } = require('../src/index') as typeof import('../src/index');
    const { createSessionReplayLogger } = require('./utils/logger') as typeof import('./utils/logger');
    const { warn } = createSessionReplayLogger();

    await onEvent({ event_type: 'Checkout' });
    expect(warn.mock.calls).toEqual(expectedWarnings);

    warn.mockClear();
    await setUserProperties({ plan: 'paid' });
    expect(warn.mock.calls).toEqual(expectedWarnings);

    expect(NativeModules.AMPNativeSessionReplay.onEvent).not.toHaveBeenCalled();
    expect(NativeModules.AMPNativeSessionReplay.setUserProperties).not.toHaveBeenCalled();
  });

  // These tests cover the resolution chain in `nativeConfig()` for the
  // deprecated top-level `maskLevel` field alongside `privacyConfig.maskLevel`.
  // `init()` keeps `isInitialized` in module scope, so each test uses
  // `jest.isolateModules` to get a fresh `init` paired with the fresh
  // `react-native` mock instance it actually calls into.
  describe('maskLevel resolution', () => {
    const runInIsolatedModule = async (config: SessionReplayConfig): Promise<jest.Mock> => {
      let setupMock!: jest.Mock;
      let pending!: Promise<void>;
      jest.isolateModules(() => {
        const { init: freshInit } = require('../src/index') as typeof import('../src/index');
        const { NativeModules: freshNativeModules } = require('react-native') as typeof import('react-native');
        setupMock = (freshNativeModules as jest.Mocked<typeof NativeModules>).AMPNativeSessionReplay.setup;
        pending = freshInit(config);
      });
      await pending;
      return setupMock;
    };

    it('forwards the deprecated `maskLevel` to the native module when no `privacyConfig` is provided', async () => {
      const setupMock = await runInIsolatedModule({
        apiKey: 'test-api-key',
        maskLevel: 'conservative',
      });

      expect(setupMock).toHaveBeenCalledWith(expect.objectContaining({ maskLevel: 'conservative' }));
    });

    it('prefers `privacyConfig.maskLevel` over the deprecated `maskLevel` when both are provided', async () => {
      const setupMock = await runInIsolatedModule({
        apiKey: 'test-api-key',
        maskLevel: 'conservative',
        privacyConfig: { maskLevel: 'light' },
      });

      expect(setupMock).toHaveBeenCalledWith(expect.objectContaining({ maskLevel: 'light' }));
    });

    it('defaults to `Medium` when neither `privacyConfig.maskLevel` nor the deprecated `maskLevel` is set', async () => {
      const setupMock = await runInIsolatedModule({
        apiKey: 'test-api-key',
      });

      expect(setupMock).toHaveBeenCalledWith(expect.objectContaining({ maskLevel: 'medium' }));
    });

    it('falls back to `medium` when an explicit empty `privacyConfig` omits `maskLevel`', async () => {
      const setupMock = await runInIsolatedModule({
        apiKey: 'test-api-key',
        privacyConfig: {},
      });

      expect(setupMock).toHaveBeenCalledWith(expect.objectContaining({ maskLevel: 'medium' }));
    });

    it('forwards a user-supplied `privacyConfig.maskLevel` to the native module without the default overwriting it', async () => {
      const setupMock = await runInIsolatedModule({
        apiKey: 'test-api-key',
        privacyConfig: { maskLevel: 'conservative' },
      });

      expect(setupMock).toHaveBeenCalledWith(expect.objectContaining({ maskLevel: 'conservative' }));
    });

    it('does not pass the internal `privacyConfig` object through to the native module', async () => {
      const setupMock = await runInIsolatedModule({
        apiKey: 'test-api-key',
        privacyConfig: { maskLevel: 'light' },
      });

      expect(setupMock).toHaveBeenCalledWith(expect.not.objectContaining({ privacyConfig: expect.anything() }));
    });
  });

  // `quality` is resolved in `nativeConfig()` like `maskLevel`: unset means
  // `'high'` so existing apps keep their current capture behavior.
  describe('quality resolution', () => {
    const runInIsolatedModule = async (
      config: SessionReplayConfig,
    ): Promise<{ setupMock: jest.Mock; warnMock: jest.Mock }> => {
      let setupMock!: jest.Mock;
      let warnMock!: jest.Mock;
      let pending!: Promise<void>;
      jest.isolateModules(() => {
        const { init: freshInit } = require('../src/index') as typeof import('../src/index');
        const { NativeModules: freshNativeModules } = require('react-native') as typeof import('react-native');
        const { createSessionReplayLogger } = require('../src/logger') as typeof import('../src/logger');
        setupMock = (freshNativeModules as jest.Mocked<typeof NativeModules>).AMPNativeSessionReplay.setup;
        warnMock = createSessionReplayLogger().warn as jest.Mock;
        warnMock.mockClear();
        pending = freshInit(config);
      });
      await pending;
      return { setupMock, warnMock };
    };

    it('defaults to `high` when `quality` is not set', async () => {
      const { setupMock, warnMock } = await runInIsolatedModule({ apiKey: 'test-api-key' });

      expect(setupMock).toHaveBeenCalledWith(expect.objectContaining({ quality: 'high' }));
      expect(warnMock).not.toHaveBeenCalled();
    });

    it('defaults to `high` when `quality` is explicitly undefined', async () => {
      const { setupMock } = await runInIsolatedModule({ apiKey: 'test-api-key', quality: undefined });

      expect(setupMock).toHaveBeenCalledWith(expect.objectContaining({ quality: 'high' }));
    });

    it.each(['low', 'medium', 'high', 'auto'] as const)('forwards quality %p to the native module', async (quality) => {
      const { setupMock, warnMock } = await runInIsolatedModule({ apiKey: 'test-api-key', quality });

      expect(setupMock).toHaveBeenCalledWith(expect.objectContaining({ quality }));
      expect(warnMock).not.toHaveBeenCalled();
    });

    it.each(['ultra', 'LOW', '', 3])('warns and falls back to `high` for an invalid quality %p', async (quality) => {
      const { setupMock, warnMock } = await runInIsolatedModule({
        apiKey: 'test-api-key',
        // Simulates an untyped JS caller passing a value outside `QualityProfile`.
        quality: quality as unknown as SessionReplayConfig['quality'],
      });

      expect(setupMock).toHaveBeenCalledWith(expect.objectContaining({ quality: 'high' }));
      expect(warnMock).toHaveBeenCalledWith(expect.stringContaining('Unknown session replay quality'));
    });

    it('falls back to `high` without a warning for a null quality', async () => {
      const { setupMock, warnMock } = await runInIsolatedModule({
        apiKey: 'test-api-key',
        quality: null as unknown as SessionReplayConfig['quality'],
      });

      expect(setupMock).toHaveBeenCalledWith(expect.objectContaining({ quality: 'high' }));
      expect(warnMock).not.toHaveBeenCalled();
    });

    it('resolves quality independently of maskLevel', async () => {
      const { setupMock } = await runInIsolatedModule({
        apiKey: 'test-api-key',
        quality: 'low',
        privacyConfig: { maskLevel: 'conservative' },
      });

      expect(setupMock).toHaveBeenCalledWith(expect.objectContaining({ quality: 'low', maskLevel: 'conservative' }));
    });
  });

  describe('custom session ID', () => {
    const CUSTOM_ID = '550e8400-e29b-41d4-a716-446655440000';

    const runInIsolatedModule = async (
      fn: (
        api: typeof import('../src/index'),
        nativeModule: jest.Mocked<(typeof NativeModules)['AMPNativeSessionReplay']>,
      ) => Promise<void>,
    ): Promise<jest.Mocked<(typeof NativeModules)['AMPNativeSessionReplay']>> => {
      let nativeModule!: jest.Mocked<(typeof NativeModules)['AMPNativeSessionReplay']>;
      let pending!: Promise<void>;
      jest.isolateModules(() => {
        const api = require('../src/index') as typeof import('../src/index');
        const { NativeModules: freshNativeModules } = require('react-native') as typeof import('react-native');
        nativeModule = (freshNativeModules as jest.Mocked<typeof NativeModules>).AMPNativeSessionReplay;
        pending = fn(api, nativeModule);
      });
      await pending;
      return nativeModule;
    };

    it('maps the numeric sessionId onto the native customSessionId as a string', async () => {
      const nativeModule = await runInIsolatedModule(async ({ init: freshInit }) => {
        await freshInit({ apiKey: 'test-api-key', sessionId: 99 });
      });

      const [setupConfig] = jest.mocked(nativeModule.setup).mock.calls[0] as [Record<string, unknown>];
      expect(setupConfig).toMatchObject({ customSessionId: '99' });
      expect(setupConfig).not.toHaveProperty('sessionId');
    });

    it('sends the "-1" default customSessionId when no session id is set', async () => {
      const nativeModule = await runInIsolatedModule(async ({ init: freshInit }) => {
        const { createSessionReplayLogger } = require('../src/logger') as typeof import('../src/logger');
        await freshInit({ apiKey: 'test-api-key' });
        expect(createSessionReplayLogger().warn).not.toHaveBeenCalled();
      });

      const [setupConfig] = jest.mocked(nativeModule.setup).mock.calls[0] as [Record<string, unknown>];
      expect(setupConfig).toMatchObject({ customSessionId: '-1' });
      expect(setupConfig).not.toHaveProperty('sessionId');
    });

    it.each([
      [CUSTOM_ID, CUSTOM_ID],
      ['9223372036854775807', '9223372036854775807'],
      ['-1', '-1'],
      ['0', '0'],
      ['NaN', 'NaN'],
      ['-1.5', '-1.5'],
    ])('maps the init sessionId %p onto the native customSessionId %p', async (sessionId, expected) => {
      const nativeModule = await runInIsolatedModule(async ({ init: freshInit }) => {
        await freshInit({ apiKey: 'test-api-key', sessionId });
      });

      expect(nativeModule.setup).toHaveBeenCalledWith(expect.objectContaining({ customSessionId: expected }));
    });

    it.each([Number.MAX_SAFE_INTEGER + 1])(
      'logs and forwards a positive unsafe integer sessionId %p during init',
      async (sessionId) => {
        const nativeModule = await runInIsolatedModule(async ({ init: freshInit }) => {
          const { createSessionReplayLogger } = require('../src/logger') as typeof import('../src/logger');
          const logger = createSessionReplayLogger();
          await expect(freshInit({ apiKey: 'test-api-key', sessionId })).resolves.toBeUndefined();
          expect(logger.warn).toHaveBeenCalledWith(expect.stringContaining('Unsafe numeric sessionId'), sessionId);
        });

        expect(nativeModule.setup).toHaveBeenCalledWith(
          expect.objectContaining({ customSessionId: String(sessionId) }),
        );
      },
    );

    it.each([0, -2, 1.5, -1.5, NaN, Infinity, -Infinity, Number.MIN_SAFE_INTEGER - 1])(
      'logs and disables recording for invalid numeric sessionId %p during init',
      async (sessionId) => {
        const nativeModule = await runInIsolatedModule(async ({ init: freshInit }) => {
          const { createSessionReplayLogger } = require('../src/logger') as typeof import('../src/logger');
          const logger = createSessionReplayLogger();
          await expect(freshInit({ apiKey: 'test-api-key', sessionId })).resolves.toBeUndefined();
          expect(logger.warn).toHaveBeenCalledWith(expect.stringContaining('Invalid numeric sessionId'), sessionId);
        });

        expect(nativeModule.setup).toHaveBeenCalledWith(expect.objectContaining({ customSessionId: '-1' }));
      },
    );

    it.each([
      [1234567890, '1234567890'],
      [CUSTOM_ID, CUSTOM_ID],
      ['9223372036854775807', '9223372036854775807'],
      ['-1', '-1'],
      ['0', '0'],
      ['NaN', 'NaN'],
      ['-1.5', '-1.5'],
    ])('routes setSessionId(%p) onto the native customSessionId %p', async (sessionId, expected) => {
      const nativeModule = await runInIsolatedModule(async ({ init: freshInit, setSessionId: freshSetSessionId }) => {
        await freshInit({ apiKey: 'test-api-key' });
        await freshSetSessionId(sessionId);
      });

      expect(nativeModule.setCustomSessionId).toHaveBeenCalledWith(expected);
      // The RN SDK never drives the native numeric session id.
      expect(nativeModule.setSessionId).not.toHaveBeenCalled();
    });

    it.each([Number.MAX_SAFE_INTEGER + 1])(
      'logs and forwards a positive unsafe integer sessionId %p during an update',
      async (sessionId) => {
        const nativeModule = await runInIsolatedModule(async ({ init: freshInit, setSessionId: freshSetSessionId }) => {
          const { createSessionReplayLogger } = require('../src/logger') as typeof import('../src/logger');
          const logger = createSessionReplayLogger();
          await freshInit({ apiKey: 'test-api-key' });
          await expect(freshSetSessionId(sessionId)).resolves.toBeUndefined();
          expect(logger.warn).toHaveBeenCalledWith(expect.stringContaining('Unsafe numeric sessionId'), sessionId);
        });

        expect(nativeModule.setCustomSessionId).toHaveBeenCalledWith(String(sessionId));
      },
    );

    it.each([0, -2, 1.5, -1.5, NaN, Infinity, -Infinity, Number.MIN_SAFE_INTEGER - 1])(
      'logs and disables recording for invalid numeric sessionId %p during an update',
      async (sessionId) => {
        const nativeModule = await runInIsolatedModule(async ({ init: freshInit, setSessionId: freshSetSessionId }) => {
          const { createSessionReplayLogger } = require('../src/logger') as typeof import('../src/logger');
          const logger = createSessionReplayLogger();
          await freshInit({ apiKey: 'test-api-key', sessionId: 123 });
          await expect(freshSetSessionId(sessionId)).resolves.toBeUndefined();
          expect(logger.warn).toHaveBeenCalledWith(expect.stringContaining('Invalid numeric sessionId'), sessionId);
        });

        expect(nativeModule.setCustomSessionId).toHaveBeenCalledWith('-1');
      },
    );

    it('uses numeric -1 as the quiet no-session sentinel during an update', async () => {
      const nativeModule = await runInIsolatedModule(async ({ init: freshInit, setSessionId: freshSetSessionId }) => {
        const { createSessionReplayLogger } = require('../src/logger') as typeof import('../src/logger');
        const logger = createSessionReplayLogger();
        await freshInit({ apiKey: 'test-api-key', sessionId: 123 });
        await freshSetSessionId(-1);
        expect(logger.warn).not.toHaveBeenCalled();
      });

      expect(nativeModule.setCustomSessionId).toHaveBeenCalledWith('-1');
    });

    it('reads back numeric and string session ids without the native numeric getter', async () => {
      const observed: Array<string | number | null> = [];
      const nativeModule = await runInIsolatedModule(
        async ({ init: freshInit, setSessionId: freshSetSessionId, getSessionId: freshGetSessionId }) => {
          await freshInit({ apiKey: 'test-api-key', sessionId: 777 });
          observed.push(await freshGetSessionId());
          await freshSetSessionId(CUSTOM_ID);
          observed.push(await freshGetSessionId());
          await freshSetSessionId(888);
          observed.push(await freshGetSessionId());
        },
      );

      expect(observed).toEqual([777, CUSTOM_ID, 888]);
      expect(nativeModule.getSessionId).not.toHaveBeenCalled();
    });

    // Only canonical safe integers become numbers, so the result always
    // stringifies back to the native value. Above 2^53 - 1 the id stays a
    // string: a `number` has 53 bits of integer precision, not 64.
    it.each([
      [CUSTOM_ID, CUSTOM_ID],
      ['123', 123],
      ['0', 0],
      ['-1', -1],
      ['', ''],
      ['0x10', '0x10'],
      [' 1 ', ' 1 '],
      ['+1', '+1'],
      ['007', '007'],
      ['-0', '-0'],
      ['9007199254740991', Number.MAX_SAFE_INTEGER],
      ['9007199254740992', '9007199254740992'],
      ['9223372036854775807', '9223372036854775807'],
      ['99999999999999999999', '99999999999999999999'],
    ])('reports getSessionId() for native %p as %p', async (nativeValue, expected) => {
      let observed: string | number | null = null;
      await runInIsolatedModule(async ({ init: freshInit, getSessionId: freshGetSessionId }, nativeModule) => {
        await freshInit({ apiKey: 'test-api-key' });
        nativeModule.getCustomSessionId.mockResolvedValueOnce(nativeValue);
        observed = await freshGetSessionId();
      });

      expect(observed).toBe(expected);
    });

    it('does not call native session methods before initialization', async () => {
      let observed: string | number | null = -1;
      const nativeModule = await runInIsolatedModule(
        async ({ setSessionId: freshSetSessionId, getSessionId: freshGetSessionId }) => {
          await freshSetSessionId(CUSTOM_ID);
          observed = await freshGetSessionId();
        },
      );

      expect(observed).toBeNull();
      expect(nativeModule.setCustomSessionId).not.toHaveBeenCalled();
      expect(nativeModule.getCustomSessionId).not.toHaveBeenCalled();
    });

    it('preserves session ID forwarding across opt-out toggle', async () => {
      const nativeModule = await runInIsolatedModule(
        async ({ init: freshInit, setSessionId: freshSetSessionId, setOptOut: freshSetOptOut }) => {
          await freshInit({ apiKey: 'test-api-key' });
          await freshSetSessionId(CUSTOM_ID);
          await freshSetOptOut(true);
          await freshSetOptOut(false);
        },
      );

      expect(nativeModule.setCustomSessionId).toHaveBeenCalledWith(CUSTOM_ID);
      expect(nativeModule.setOptOut).toHaveBeenCalledTimes(2);
    });

    it('allows re-init after teardown with a new session ID', async () => {
      const nativeModule = await runInIsolatedModule(
        async ({ init: freshInit, setSessionId: freshSetSessionId, teardown: freshTeardown }) => {
          await freshInit({ apiKey: 'test-api-key', sessionId: 111 });
          await freshSetSessionId(CUSTOM_ID);
          await freshTeardown();
          await freshInit({ apiKey: 'test-api-key', sessionId: 'second-session-id' });
        },
      );

      expect(nativeModule.setup).toHaveBeenCalledTimes(2);
      expect(nativeModule.setup).toHaveBeenLastCalledWith(
        expect.objectContaining({ customSessionId: 'second-session-id' }),
      );
      expect(nativeModule.teardown).toHaveBeenCalled();
    });
  });
});
