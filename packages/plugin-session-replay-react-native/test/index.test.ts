import { LogLevel } from '@amplitude/analytics-core';
import { DeviceEventEmitter } from 'react-native';

const nativeSetupMock = jest.fn((..._args: unknown[]) => Promise.resolve());
const nativeRecordLogMock = jest.fn((..._args: unknown[]) => undefined);

jest.mock('../src/native-module', () => ({
  PluginSessionReplayReactNative: {
    setup: nativeSetupMock,
    setSessionId: jest.fn(() => Promise.resolve()),
    getSessionId: jest.fn(() => Promise.resolve(0)),
    getSessionReplayProperties: jest.fn(() => Promise.resolve({})),
    start: jest.fn(() => Promise.resolve()),
    stop: jest.fn(() => Promise.resolve()),
    teardown: jest.fn(() => Promise.resolve()),
    addListener: jest.fn(),
    removeListeners: jest.fn(),
    recordLog: nativeRecordLogMock,
  },
}));

import { getDefaultConfig } from '../src/session-replay-config';
import { SessionReplayPlugin, addUiChangeListener } from '../src/session-replay';

describe('UI change listeners', () => {
  it('delivers repeated native changes and unsubscribes listeners independently', () => {
    const first = jest.fn();
    const second = jest.fn();
    const unsubscribeFirst = addUiChangeListener(first);
    const unsubscribeSecond = addUiChangeListener(second);

    DeviceEventEmitter.emit('amplitudeSessionReplayUiChange');
    DeviceEventEmitter.emit('amplitudeSessionReplayUiChange');
    expect(first).toHaveBeenCalledTimes(2);
    expect(second).toHaveBeenCalledTimes(2);

    unsubscribeFirst();
    unsubscribeFirst();
    DeviceEventEmitter.emit('amplitudeSessionReplayUiChange');
    expect(first).toHaveBeenCalledTimes(2);
    expect(second).toHaveBeenCalledTimes(3);
    unsubscribeSecond();
    DeviceEventEmitter.emit('amplitudeSessionReplayUiChange');
    expect(second).toHaveBeenCalledTimes(3);
  });

  it('allows independent registrations of the same callback and resubscribing after cleanup', () => {
    const listener = jest.fn();
    const unsubscribeFirst = addUiChangeListener(listener);
    const unsubscribeSecond = addUiChangeListener(listener);
    unsubscribeFirst();
    DeviceEventEmitter.emit('amplitudeSessionReplayUiChange');
    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribeSecond();

    const unsubscribeThird = addUiChangeListener(listener);
    unsubscribeFirst();
    DeviceEventEmitter.emit('amplitudeSessionReplayUiChange');
    expect(listener).toHaveBeenCalledTimes(2);
    unsubscribeThird();
  });
});

describe('Session Replay default config', () => {
  it('should have autostart default to true', () => {
    const config = getDefaultConfig();
    expect(config.autoStart).toBe(true);
  });

  it('should not bake a maskLevel into privacyConfig (resolved at the native boundary)', () => {
    const config = getDefaultConfig();
    expect(config.privacyConfig?.maskLevel).toBeUndefined();
  });
});

describe('SessionReplayPlugin.setup forwards maskLevel to native', () => {
  const baseConfig = {
    apiKey: 'test-api-key',
    deviceId: 'test-device',
    sessionId: 12345,
    serverZone: 'US' as const,
  };

  beforeEach(() => {
    nativeSetupMock.mockClear();
  });

  const setupArgs = () => nativeSetupMock.mock.calls[0];

  it('forwards Conservative as the 9th positional argument', async () => {
    const plugin = new SessionReplayPlugin({ privacyConfig: { maskLevel: 'conservative' } });
    await plugin.setup(baseConfig as never, {} as never);
    expect(nativeSetupMock).toHaveBeenCalledTimes(1);
    expect(setupArgs()[8]).toBe('conservative');
    expect(setupArgs()[8]).toBe('conservative');
  });

  it('forwards Light as the 9th positional argument', async () => {
    const plugin = new SessionReplayPlugin({ privacyConfig: { maskLevel: 'light' } });
    await plugin.setup(baseConfig as never, {} as never);
    expect(setupArgs()[8]).toBe('light');
    expect(setupArgs()[8]).toBe('light');
  });

  it('forwards Medium as the 9th positional argument', async () => {
    const plugin = new SessionReplayPlugin({ privacyConfig: { maskLevel: 'medium' } });
    await plugin.setup(baseConfig as never, {} as never);
    expect(setupArgs()[8]).toBe('medium');
    expect(setupArgs()[8]).toBe('medium');
  });

  it('defaults to Medium when maskLevel is not provided', async () => {
    const plugin = new SessionReplayPlugin();
    await plugin.setup(baseConfig as never, {} as never);
    expect(setupArgs()[8]).toBe('medium');
  });

  it('defaults to medium when privacyConfig is provided without a maskLevel', async () => {
    const plugin = new SessionReplayPlugin({ privacyConfig: {} });
    await plugin.setup(baseConfig as never, {} as never);
    expect(setupArgs()[8]).toBe('medium');
  });

  it('passes prior positional arguments through unchanged', async () => {
    const plugin = new SessionReplayPlugin({
      sampleRate: 0.5,
      enableRemoteConfig: false,
      logLevel: LogLevel.Debug,
      autoStart: false,
      privacyConfig: { maskLevel: 'conservative' },
    });
    await plugin.setup(baseConfig as never, {} as never);
    const args = setupArgs();
    expect(args[0]).toBe('test-api-key');
    expect(args[1]).toBe('test-device');
    expect(args[2]).toBe(12345);
    expect(args[3]).toBe('US');
    expect(args[4]).toBe(0.5);
    expect(args[5]).toBe(false);
    expect(args[6]).toBe(LogLevel.Debug);
    expect(args[7]).toBe(false);
    expect(args[8]).toBe('conservative');
  });

  it('forwards recordLogOptions as the 10th positional argument', async () => {
    const plugin = new SessionReplayPlugin({ recordLogOptions: { logCountThreshold: 50, maxMessageLength: 300 } });
    await plugin.setup(baseConfig as never, {} as never);
    expect(setupArgs()[9]).toEqual({ logCountThreshold: 50, maxMessageLength: 300 });
  });

  it('forwards empty recordLogOptions so native keeps its defaults', async () => {
    const plugin = new SessionReplayPlugin();
    await plugin.setup(baseConfig as never, {} as never);
    expect(setupArgs()[9]).toEqual({});
  });
});

describe('SessionReplayPlugin.recordLog', () => {
  const baseConfig = { apiKey: 'test-api-key', deviceId: 'test-device', sessionId: 12345, serverZone: 'US' as const };

  const setUpPlugin = async () => {
    const plugin = new SessionReplayPlugin();
    await plugin.setup(baseConfig as never, {} as never);
    return plugin;
  };

  beforeEach(() => {
    nativeRecordLogMock.mockReset();
  });

  it('is a no-op before setup', () => {
    new SessionReplayPlugin().recordLog('error', 'boom');
    expect(nativeRecordLogMock).not.toHaveBeenCalled();
  });

  it('forwards level, message and explicit timestamp', async () => {
    const plugin = await setUpPlugin();
    plugin.recordLog('warn', 'careful', 1700000000123);
    expect(nativeRecordLogMock).toHaveBeenCalledWith('warn', 'careful', 1700000000123);
  });

  it('forwards custom levels unchanged', async () => {
    const plugin = await setUpPlugin();
    plugin.recordLog('info', 'hello', 1);
    expect(nativeRecordLogMock).toHaveBeenCalledWith('info', 'hello', 1);
  });

  it('defaults the timestamp to Date.now() at call time', async () => {
    const plugin = await setUpPlugin();
    const now = jest.spyOn(Date, 'now').mockReturnValue(1234);
    plugin.recordLog('log', 'msg');
    plugin.recordLog('log', 'msg', Number.NaN);
    now.mockRestore();
    expect(nativeRecordLogMock).toHaveBeenNthCalledWith(1, 'log', 'msg', 1234);
    expect(nativeRecordLogMock).toHaveBeenNthCalledWith(2, 'log', 'msg', 1234);
  });

  it('never throws and reports a native failure only once', async () => {
    const plugin = await setUpPlugin();
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    nativeRecordLogMock.mockImplementation(() => {
      throw new TypeError('recordLog is not a function');
    });
    expect(() => plugin.recordLog('error', 'a')).not.toThrow();
    expect(() => plugin.recordLog('error', 'b')).not.toThrow();
    expect(consoleError).toHaveBeenCalledTimes(1);
    consoleError.mockRestore();
  });

  it('never throws when a console.error override throws', async () => {
    const plugin = await setUpPlugin();
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {
      throw new Error('console hook failed');
    });
    nativeRecordLogMock.mockImplementation(() => {
      throw new TypeError('recordLog is not a function');
    });
    expect(() => plugin.recordLog('error', 'a')).not.toThrow();
    consoleError.mockRestore();
  });

  it('is a no-op after teardown', async () => {
    const plugin = await setUpPlugin();
    await plugin.teardown();
    plugin.recordLog('error', 'boom');
    expect(nativeRecordLogMock).not.toHaveBeenCalled();
  });
});

describe('SessionReplayPlugin.setup forwards quality to native', () => {
  const baseConfig = {
    apiKey: 'test-api-key',
    deviceId: 'test-device',
    sessionId: 12345,
    serverZone: 'US' as const,
  };
  let warnSpy: jest.SpyInstance;

  beforeEach(() => {
    nativeSetupMock.mockClear();
    warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  });

  afterEach(() => {
    warnSpy.mockRestore();
  });

  const qualityArg = () => nativeSetupMock.mock.calls[0][10];

  it('defaults quality to high in the default config', () => {
    expect(getDefaultConfig().quality).toBe('high');
  });

  it('defaults to high as the 11th positional argument when quality is not set', async () => {
    const plugin = new SessionReplayPlugin();
    await plugin.setup(baseConfig as never, {} as never);
    expect(nativeSetupMock.mock.calls[0]).toHaveLength(11);
    expect(qualityArg()).toBe('high');
    expect(warnSpy).not.toHaveBeenCalled();
  });

  it.each(['low', 'medium', 'high', 'auto'] as const)('forwards quality %p', async (quality) => {
    const plugin = new SessionReplayPlugin({ quality });
    await plugin.setup(baseConfig as never, {} as never);
    expect(qualityArg()).toBe(quality);
    expect(warnSpy).not.toHaveBeenCalled();
  });

  it.each(['ultra', 'LOW', '', 3])('warns and falls back to high for an invalid quality %p', async (quality) => {
    // Simulates an untyped JS caller passing a value outside `QualityProfile`.
    const plugin = new SessionReplayPlugin({ quality: quality as never });
    await plugin.setup(baseConfig as never, {} as never);
    expect(qualityArg()).toBe('high');
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('Unknown session replay quality'));
  });

  it('falls back to high without a warning for a null quality', async () => {
    const plugin = new SessionReplayPlugin({ quality: null as never });
    await plugin.setup(baseConfig as never, {} as never);
    expect(qualityArg()).toBe('high');
    expect(warnSpy).not.toHaveBeenCalled();
  });

  it('keeps maskLevel 9th and recordLogOptions 10th when quality is set', async () => {
    const plugin = new SessionReplayPlugin({
      quality: 'low',
      privacyConfig: { maskLevel: 'light' },
      recordLogOptions: { logCountThreshold: 50 },
    });
    await plugin.setup(baseConfig as never, {} as never);
    expect(nativeSetupMock.mock.calls[0][8]).toBe('light');
    expect(nativeSetupMock.mock.calls[0][9]).toEqual({ logCountThreshold: 50 });
    expect(qualityArg()).toBe('low');
  });
});
