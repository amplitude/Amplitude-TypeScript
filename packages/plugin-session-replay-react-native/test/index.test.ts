import {
  AmplitudeCore,
  Identify,
  Logger,
  LogLevel,
  type Plugin,
  type ReactNativeConfig,
} from '@amplitude/analytics-core';
import { DeviceEventEmitter, Platform } from 'react-native';

const nativeSetupMock = jest.fn((..._args: unknown[]) => Promise.resolve());
const nativeRecordLogMock = jest.fn((..._args: unknown[]) => undefined);
const nativeOnEventMock = jest.fn<Promise<void>, [string, Record<string, unknown> | null]>();
const nativeSetUserPropertiesMock = jest.fn<Promise<void>, [Record<string, unknown>]>();
const nativeSetSessionIdMock = jest.fn(() => Promise.resolve());
const nativeGetSessionIdMock = jest.fn(() => Promise.resolve(0));
const nativeGetReplayPropertiesMock = jest.fn<Promise<Record<string, unknown>>, []>();

jest.mock('../src/native-module', () => ({
  PluginSessionReplayReactNative: {
    setup: nativeSetupMock,
    setSessionId: nativeSetSessionIdMock,
    getSessionId: nativeGetSessionIdMock,
    getSessionReplayProperties: nativeGetReplayPropertiesMock,
    onEvent: nativeOnEventMock,
    setUserProperties: nativeSetUserPropertiesMock,
    start: jest.fn(() => Promise.resolve()),
    stop: jest.fn(() => Promise.resolve()),
    teardown: jest.fn(() => Promise.resolve()),
    addListener: jest.fn(),
    removeListeners: jest.fn(),
    recordLog: nativeRecordLogMock,
  },
}));

import { PluginSessionReplayReactNative } from '../src/native-module';
import { getDefaultConfig } from '../src/session-replay-config';
import { SessionReplayPlugin, addUiChangeListener } from '../src/session-replay';

function deepFreeze(value: unknown): void {
  if (typeof value !== 'object' || value === null || Object.isFrozen(value)) return;
  Object.freeze(value);
  Object.values(value).forEach(deepFreeze);
}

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

describe('SessionReplayPlugin Targeted Replay Capture', () => {
  const config = { apiKey: 'test-api-key', deviceId: 'test-device', sessionId: 12345, serverZone: 'US' as const };
  const client = { getIdentity: () => ({ userProperties: { plan: 'free', seats: 1 } }) };
  const checkoutEvent = () => ({
    event_type: 'Checkout',
    session_id: config.sessionId,
    event_properties: { items: 5 },
  });

  beforeEach(() => {
    jest.replaceProperty(Platform, 'OS', 'android');
    nativeOnEventMock.mockReset().mockImplementation((_eventType, eventProperties) => {
      deepFreeze(eventProperties);
      return Promise.resolve();
    });
    nativeSetUserPropertiesMock.mockReset().mockImplementation((userProperties) => {
      deepFreeze(userProperties);
      return Promise.resolve();
    });
    nativeSetSessionIdMock.mockClear();
    nativeGetReplayPropertiesMock.mockReset().mockResolvedValue({});
  });

  afterEach(() => {
    jest.restoreAllMocks();
    Object.assign(PluginSessionReplayReactNative, {
      onEvent: nativeOnEventMock,
      setUserProperties: nativeSetUserPropertiesMock,
    });
  });

  it('syncs the session and waits for targeting before tagging the matching event', async () => {
    const plugin = new SessionReplayPlugin();
    await plugin.setup(config as never, client as never);
    nativeOnEventMock.mockImplementationOnce(async () => {
      await Promise.resolve();
      nativeGetReplayPropertiesMock.mockResolvedValueOnce({ '[Amplitude] Session Replay ID': 'test-device/12345' });
    });

    await expect(plugin.execute(checkoutEvent())).resolves.toMatchObject({
      event_properties: { items: 5, '[Amplitude] Session Replay ID': 'test-device/12345' },
    });
    expect(nativeSetSessionIdMock).toHaveBeenCalledWith(12345);
    expect(nativeSetSessionIdMock.mock.invocationCallOrder[0]).toBeLessThan(
      nativeOnEventMock.mock.invocationCallOrder[0],
    );
    expect(nativeOnEventMock).toHaveBeenCalledWith('Checkout', { items: 5 });
  });

  it('skips targeting and tagging for events from another session', async () => {
    const plugin = new SessionReplayPlugin();
    await plugin.setup(config as never, client as never);
    const event = { ...checkoutEvent(), session_id: 111 };

    await expect(plugin.execute(event)).resolves.toBe(event);
    expect(nativeOnEventMock).not.toHaveBeenCalled();
    expect(nativeGetReplayPropertiesMock).not.toHaveBeenCalled();
  });

  it('seeds user properties at setup and applies Identify operations to the complete set', async () => {
    const userProperties = { plan: 'free', preferences: { theme: 'light' } };
    const plugin = new SessionReplayPlugin();
    await plugin.setup(config as never, { getIdentity: () => ({ userProperties }) } as never);
    userProperties.plan = 'paid';
    userProperties.preferences.theme = 'dark';
    await plugin.execute({
      event_type: '$identify',
      session_id: config.sessionId,
      user_properties: { $set: { plan: 'paid' }, $unset: { preferences: '-' }, $setOnce: { ignored: true }, seats: 1 },
    });
    await plugin.execute({
      event_type: '$identify',
      session_id: config.sessionId,
      user_properties: { $clearAll: '-' },
    });

    expect(nativeSetUserPropertiesMock).toHaveBeenCalledTimes(3);
    expect(nativeSetUserPropertiesMock).toHaveBeenNthCalledWith(1, { plan: 'free', preferences: { theme: 'light' } });
    expect(nativeSetUserPropertiesMock).toHaveBeenNthCalledWith(2, { plan: 'paid', seats: 1 });
    expect(nativeSetUserPropertiesMock).toHaveBeenNthCalledWith(3, {});
    expect(userProperties.preferences.theme).toBe('dark');
    expect(nativeOnEventMock).not.toHaveBeenCalled();
  });

  it('keeps targeting properties unchanged when callers mutate nested values after forwarding', async () => {
    const preferences = { theme: 'light' };
    const subscription = { plan: 'free' };
    const plugin = new SessionReplayPlugin();
    await plugin.setup(config as never, { getIdentity: () => ({ userProperties: { preferences } }) } as never);
    preferences.theme = 'dark';
    const identify = (properties: Record<string, unknown>) =>
      plugin.execute({ event_type: '$identify', session_id: config.sessionId, user_properties: { $set: properties } });

    await identify({ subscription });
    subscription.plan = 'paid';
    await identify({ seats: 1 });

    expect(nativeSetUserPropertiesMock).toHaveBeenLastCalledWith({
      preferences: { theme: 'light' },
      subscription: { plan: 'free' },
      seats: 1,
    });
  });

  it('processes queued tracks and Identify in order during analytics flush', async () => {
    const analytics = new AmplitudeCore();
    const loggerProvider = new Logger();
    loggerProvider.enable(LogLevel.None);
    const analyticsConfig = { ...config, loggerProvider } as unknown as ReactNativeConfig;
    analytics.config = analyticsConfig;
    analytics.timeline.loggerProvider = loggerProvider;
    analytics.isReady = true;
    await analytics.add(new SessionReplayPlugin() as Plugin).promise;

    const before = analytics.track('Before', undefined, { session_id: config.sessionId });
    const identify = analytics.identify(new Identify().set('plan', 'paid'), { session_id: config.sessionId });
    const after = analytics.track('After', undefined, { session_id: config.sessionId });
    await analytics.flush().promise;
    await Promise.all([before.promise, identify.promise, after.promise]);

    expect(nativeOnEventMock.mock.calls).toEqual([
      ['Before', null],
      ['After', null],
    ]);
    const [beforeOrder, afterOrder] = nativeOnEventMock.mock.invocationCallOrder;
    const [identifyOrder] = nativeSetUserPropertiesMock.mock.invocationCallOrder;
    expect(beforeOrder).toBeLessThan(identifyOrder);
    expect(identifyOrder).toBeLessThan(afterOrder);
    expect(nativeSetUserPropertiesMock).toHaveBeenCalledWith({ plan: 'paid' });
  });

  it('does not seed properties from an Identify queued after a track before Analytics is ready', async () => {
    const analytics = new AmplitudeCore();
    Object.assign(analytics, { getIdentity: () => ({ userProperties: analytics.userProperties }) });
    const loggerProvider = new Logger();
    loggerProvider.enable(LogLevel.None);
    const analyticsConfig = { ...config, loggerProvider } as unknown as ReactNativeConfig;
    analytics.config = analyticsConfig;
    analytics.timeline.loggerProvider = loggerProvider;
    nativeGetSessionIdMock.mockResolvedValueOnce(-1).mockResolvedValueOnce(config.sessionId);

    const before = analytics.track('Checkout', undefined, { session_id: config.sessionId });
    const identify = analytics.identify(new Identify().set('plan', 'paid'), { session_id: config.sessionId });
    await analytics.timeline.register(new SessionReplayPlugin() as Plugin, analyticsConfig);

    expect(nativeSetUserPropertiesMock).not.toHaveBeenCalled();
    expect(nativeSetSessionIdMock).not.toHaveBeenCalled();

    analytics.isReady = true;
    await analytics.runQueuedFunctions('dispatchQ');
    await Promise.all([before.promise, identify.promise]);

    expect(nativeSetSessionIdMock.mock.calls).toEqual([[config.sessionId]]);
    expect(nativeSetUserPropertiesMock.mock.calls).toEqual([[{ plan: 'paid' }]]);
    expect(nativeOnEventMock).toHaveBeenCalledWith('Checkout', null);
    expect(nativeOnEventMock.mock.invocationCallOrder[0]).toBeLessThan(
      nativeSetUserPropertiesMock.mock.invocationCallOrder[0],
    );
  });

  it('activates the deferred session when the first event is outside it without targeting or tagging the event', async () => {
    const plugin = new SessionReplayPlugin();
    const analyticsConfig = { ...config };
    await plugin.setup(
      analyticsConfig as never,
      { isReady: false, getIdentity: () => ({ userProperties: {} }) } as never,
    );
    nativeGetSessionIdMock.mockResolvedValueOnce(-1);
    const event = { ...checkoutEvent(), session_id: -1 };

    await expect(plugin.execute(event)).resolves.toBe(event);
    analyticsConfig.sessionId += 1;
    await plugin.execute(event);

    expect(nativeSetSessionIdMock.mock.calls).toEqual([[config.sessionId]]);
    expect(nativeOnEventMock).not.toHaveBeenCalled();
    expect(nativeGetReplayPropertiesMock).not.toHaveBeenCalled();
  });

  it.each([
    { label: 'an Identify', eventType: '$identify', rejects: false },
    { label: 'a track with user properties', eventType: 'Checkout', rejects: false },
    { label: 'a rejected user property update', eventType: '$identify', rejects: true },
  ])('activates a new session after $label', async ({ eventType, rejects }) => {
    const plugin = new SessionReplayPlugin();
    const analyticsConfig = { ...config };
    await plugin.setup(analyticsConfig as never, client as never);
    nativeSetUserPropertiesMock.mockClear();
    nativeSetSessionIdMock.mockClear();
    nativeGetSessionIdMock.mockResolvedValueOnce(config.sessionId);
    if (rejects) {
      jest.spyOn(console, 'error').mockImplementation(() => undefined);
      nativeSetUserPropertiesMock.mockRejectedValueOnce(new Error('forwarding failed'));
    }
    analyticsConfig.sessionId += 1;

    await plugin.execute({
      event_type: eventType,
      session_id: analyticsConfig.sessionId,
      user_properties: { $set: { plan: 'paid' } },
    });

    expect(nativeSetSessionIdMock.mock.calls).toEqual([[-1], [analyticsConfig.sessionId]]);
    const [clearOrder, activateOrder] = nativeSetSessionIdMock.mock.invocationCallOrder;
    const [propertiesOrder] = nativeSetUserPropertiesMock.mock.invocationCallOrder;
    expect(clearOrder).toBeLessThan(propertiesOrder);
    expect(propertiesOrder).toBeLessThan(activateOrder);
    expect(nativeSetUserPropertiesMock).toHaveBeenCalledWith({ plan: 'paid', seats: 1 });
    expect(nativeOnEventMock.mock.calls).toEqual(eventType === 'Checkout' ? [[eventType, null]] : []);
    expect(nativeOnEventMock.mock.invocationCallOrder.every((order) => activateOrder < order)).toBe(true);
    expect(nativeGetReplayPropertiesMock).toHaveBeenCalledTimes(1);
  });

  it('applies a queued Identify before a later session starts evaluating', async () => {
    const plugin = new SessionReplayPlugin();
    const analyticsConfig = { ...config };
    await plugin.setup(
      analyticsConfig as never,
      { getIdentity: () => ({ userProperties: { plan: 'paid' } }) } as never,
    );
    nativeSetUserPropertiesMock.mockClear();
    nativeSetSessionIdMock.mockClear();
    analyticsConfig.sessionId += 1;

    await plugin.execute(checkoutEvent());
    await plugin.execute({
      event_type: '$identify',
      session_id: config.sessionId,
      user_properties: { $set: { plan: 'free' } },
    });
    expect(nativeSetSessionIdMock).not.toHaveBeenCalled();
    expect(nativeOnEventMock).not.toHaveBeenCalled();
    await plugin.execute({ ...checkoutEvent(), session_id: analyticsConfig.sessionId });

    expect(nativeSetUserPropertiesMock).toHaveBeenCalledWith({ plan: 'free' });
    expect(nativeSetUserPropertiesMock.mock.invocationCallOrder[0]).toBeLessThan(
      nativeSetSessionIdMock.mock.invocationCallOrder[0],
    );
    expect(nativeSetSessionIdMock).toHaveBeenCalledWith(analyticsConfig.sessionId);
  });

  it('seeds properties identified during setup before activating the latest session and starting', async () => {
    let userProperties = { plan: 'free' };
    const analyticsConfig = { ...config };
    nativeSetupMock.mockImplementationOnce(() => {
      userProperties = { plan: 'paid' };
      analyticsConfig.sessionId += 1;
      return Promise.resolve();
    });
    let propertiesApplied = false;
    nativeSetUserPropertiesMock.mockImplementationOnce(async () => {
      await Promise.resolve();
      propertiesApplied = true;
    });
    nativeSetSessionIdMock.mockImplementationOnce(() => {
      expect(propertiesApplied).toBe(true);
      return Promise.resolve();
    });
    const start = jest.spyOn(PluginSessionReplayReactNative, 'start').mockClear();
    const plugin = new SessionReplayPlugin();

    await plugin.setup(analyticsConfig as never, { getIdentity: () => ({ userProperties }) } as never);

    const setupArgs = nativeSetupMock.mock.lastCall;
    expect(setupArgs?.[2]).toBe(-1);
    expect(setupArgs?.[7]).toBe(false);
    expect(nativeSetUserPropertiesMock.mock.calls).toEqual([[{ plan: 'paid' }]]);
    expect(nativeSetSessionIdMock).toHaveBeenCalledWith(analyticsConfig.sessionId);
    expect(nativeSetSessionIdMock.mock.invocationCallOrder[0]).toBeLessThan(start.mock.invocationCallOrder[0]);
  });

  it('forwards JSON event properties while keeping the original properties mutable', async () => {
    const plugin = new SessionReplayPlugin();
    await plugin.setup(config as never, client as never);
    const eventProperties = {
      items: [5],
      checkoutTime: new Date('2026-01-01T00:00:00Z'),
      optional: undefined,
      callback: () => undefined,
      total: NaN,
    };
    const event = { ...checkoutEvent(), event_properties: eventProperties };

    await expect(plugin.execute(event)).resolves.toBe(event);
    eventProperties.total = 10;
    eventProperties.items.push(6);

    expect(nativeOnEventMock.mock.calls).toStrictEqual([
      ['Checkout', { items: [5], checkoutTime: '2026-01-01T00:00:00.000Z', total: null }],
    ]);
    expect(event.event_properties.items).toEqual([5, 6]);
  });

  it.each([
    ['array', [5]],
    ['string', 'paid'],
    ['number', 5],
    ['null', null],
    ['undefined', undefined],
  ])('targets by name and skips user properties when toJSON returns %s', async (_type, value) => {
    const plugin = new SessionReplayPlugin();
    const properties = { items: 5, toJSON: () => value };
    const event = { ...checkoutEvent(), event_properties: properties };

    await plugin.setup(config as never, { getIdentity: () => ({ userProperties: properties }) } as never);
    await expect(plugin.execute(event)).resolves.toBe(event);

    expect(event.event_properties).toEqual(properties);
    expect(nativeOnEventMock.mock.calls).toEqual([['Checkout', null]]);
    expect(nativeSetUserPropertiesMock).not.toHaveBeenCalled();
  });

  it('still tags an event whose name is not a string', async () => {
    const plugin = new SessionReplayPlugin();
    await plugin.setup(config as never, client as never);
    nativeGetReplayPropertiesMock.mockResolvedValue({ '[Amplitude] Session Replay ID': 'test-device/12345' });
    const event = { ...checkoutEvent(), event_type: 42 as unknown as string };

    await expect(plugin.execute(event)).resolves.toBe(event);
    expect(event.event_properties).toHaveProperty(['[Amplitude] Session Replay ID'], 'test-device/12345');
    expect(nativeOnEventMock).not.toHaveBeenCalled();
  });

  it('keeps and tags an event with cyclic properties and targets it by name', async () => {
    const plugin = new SessionReplayPlugin();
    await plugin.setup(config as never, client as never);
    nativeGetReplayPropertiesMock.mockResolvedValue({ '[Amplitude] Session Replay ID': 'test-device/12345' });
    const cycle: { self?: unknown } = {};
    cycle.self = cycle;
    const event = { ...checkoutEvent(), event_properties: { items: 5, cycle } };

    await expect(plugin.execute(event)).resolves.toBe(event);
    expect(event.event_properties.cycle).toBe(cycle);
    expect(event.event_properties).toHaveProperty(['[Amplitude] Session Replay ID'], 'test-device/12345');
    expect(nativeOnEventMock.mock.calls).toEqual([['Checkout', null]]);
  });

  it('keeps the event and logs only once when the bridge rejects', async () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const plugin = new SessionReplayPlugin();
    await plugin.setup(config as never, client as never);
    const error = new Error('forwarding failed');
    nativeOnEventMock.mockRejectedValue(error);
    const event = checkoutEvent();

    await expect(plugin.execute(event)).resolves.toBe(event);
    await expect(plugin.execute(event)).resolves.toBe(event);
    expect(event.event_properties).toEqual({ items: 5 });
    expect(consoleError).toHaveBeenCalledTimes(1);
    expect(consoleError).toHaveBeenCalledWith(expect.stringContaining('Session Replay targeting'), error);
  });

  it('keeps tagging events on Android binaries without targeting methods', async () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    Object.assign(PluginSessionReplayReactNative, { onEvent: undefined, setUserProperties: undefined });
    nativeGetReplayPropertiesMock.mockResolvedValue({ '[Amplitude] Session Replay ID': 'test-device/12345' });
    const plugin = new SessionReplayPlugin();

    await expect(plugin.setup(config as never, client as never)).resolves.toBeUndefined();
    await expect(plugin.execute(checkoutEvent())).resolves.toMatchObject({
      event_properties: { items: 5, '[Amplitude] Session Replay ID': 'test-device/12345' },
    });
    await expect(
      plugin.execute({ ...checkoutEvent(), event_type: '$identify', user_properties: { $set: { seats: 2 } } }),
    ).resolves.toMatchObject({ event_type: '$identify' });
    expect(consoleError).toHaveBeenCalledTimes(1);
  });

  it('skips targeting calls on iOS', async () => {
    jest.replaceProperty(Platform, 'OS', 'ios');
    const plugin = new SessionReplayPlugin();
    await plugin.setup(config as never, client as never);
    await plugin.execute({ ...checkoutEvent(), event_type: '$identify', user_properties: { $set: { seats: 2 } } });
    await plugin.execute(checkoutEvent());

    expect(nativeOnEventMock).not.toHaveBeenCalled();
    expect(nativeSetUserPropertiesMock).not.toHaveBeenCalled();
    expect(nativeGetReplayPropertiesMock).toHaveBeenCalledTimes(2);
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
