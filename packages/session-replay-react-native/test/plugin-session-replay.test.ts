// FIXME: remove these eslint rules
/* eslint-disable @typescript-eslint/no-unsafe-member-access */
/* eslint-disable @typescript-eslint/no-unsafe-call */
/* eslint-disable @typescript-eslint/no-unsafe-return */
/* eslint-disable @typescript-eslint/no-unsafe-assignment */
/* eslint-disable @typescript-eslint/no-var-requires */

// Use the mock from __mocks__ directory
jest.mock('react-native');

// Explicitly mock the logger module using the imported mock
jest.mock('../src/logger', () => require('./utils/logger'));

import type { SessionReplayPluginConfig } from '../src/plugin-session-replay-config';
import { LogLevel } from '@amplitude/analytics-types';
import type { ReactNativeConfig } from '@amplitude/analytics-types';
import mockReactNativeClient from './utils/reactNativeClient';

// Minimal config with all required properties from ReactNativeConfig
const minimalConfig: ReactNativeConfig = {
  apiKey: 'test-api-key',
  serverZone: 'US',
  deviceId: 'test-device-id',
  sessionId: 12345,
  userId: 'test-user-id',
  optOut: false,
  cookieExpiration: 0,
  cookieSameSite: 'Lax',
  cookieSecure: false,
  cookieStorage: undefined as any,
  cookieUpgrade: false,
  disableCookies: false,
  domain: 'test.com',
  sessionTimeout: 1800000,
  trackingOptions: {},
  flushIntervalMillis: 10000,
  flushMaxRetries: 5,
  flushQueueSize: 10,
  logLevel: LogLevel.Warn,
  loggerProvider: undefined as any,
  transportProvider: undefined as any,
  useBatch: false,
  attribution: undefined,
  serverUrl: undefined,
  appVersion: undefined,
  lastEventTime: undefined,
  lastEventId: undefined,
  partnerId: undefined,
  trackingSessionEvents: undefined,
  migrateLegacyData: undefined,
};

describe('SessionReplayPlugin Integration', () => {
  let SessionReplayPlugin: typeof import('../src/plugin-session-replay').SessionReplayPlugin;
  let NativeModules: typeof import('react-native').NativeModules;

  beforeEach(() => {
    jest.resetModules();
    // Re-import after resetting modules to clear module-level state and reapply mocks
    SessionReplayPlugin = require('../src/plugin-session-replay').SessionReplayPlugin;
    NativeModules = require('react-native').NativeModules;
    jest.clearAllMocks();
  });

  it('should instantiate and setup with default config', async () => {
    const plugin = new SessionReplayPlugin();
    expect(plugin).toBeInstanceOf(SessionReplayPlugin);
    expect(plugin.name).toBe('@amplitude/plugin-session-replay-react-native');
    expect(plugin.type).toBe('enrichment');

    // Setup with default config
    await plugin.setup(minimalConfig, mockReactNativeClient);
    expect(NativeModules.AMPNativeSessionReplay.setup).toHaveBeenCalledWith(
      expect.objectContaining({ apiKey: 'test-api-key', serverZone: 'US' }),
    );
    const [defaultSetupConfig] = NativeModules.AMPNativeSessionReplay.setup.mock.calls[0] as [Record<string, unknown>];
    expect(Object.keys(defaultSetupConfig)).not.toContain('autoStart');
    expect(NativeModules.AMPNativeSessionReplay.start).toHaveBeenCalledTimes(1);
  });

  it('should instantiate and setup with custom config', async () => {
    const config: SessionReplayPluginConfig = {
      sampleRate: 0.5,
      enableRemoteConfig: false,
      logLevel: LogLevel.Debug,
      autoStart: false,
    };
    const plugin = new SessionReplayPlugin(config);
    await plugin.setup({ ...minimalConfig, serverZone: 'EU' }, mockReactNativeClient);
    expect(NativeModules.AMPNativeSessionReplay.setup).toHaveBeenCalledWith(
      expect.objectContaining({ apiKey: 'test-api-key', serverZone: 'EU' }),
    );
    const [customSetupConfig] = NativeModules.AMPNativeSessionReplay.setup.mock.calls[0] as [Record<string, unknown>];
    expect(Object.keys(customSetupConfig)).not.toContain('autoStart');
    expect(NativeModules.AMPNativeSessionReplay.start).not.toHaveBeenCalled();
  });

  it('forwards Amplitude config.optOut into native setup', async () => {
    const plugin = new SessionReplayPlugin({ autoStart: false });
    await plugin.setup({ ...minimalConfig, optOut: true }, mockReactNativeClient);
    expect(NativeModules.AMPNativeSessionReplay.setup).toHaveBeenCalledWith(expect.objectContaining({ optOut: true }));
  });

  it('applies Amplitude client opt-out through onOptOutChanged', async () => {
    const plugin = new SessionReplayPlugin({ autoStart: false });
    await plugin.setup(minimalConfig, mockReactNativeClient);
    await plugin.onOptOutChanged(true);
    expect(NativeModules.AMPNativeSessionReplay.setOptOut).toHaveBeenCalledWith(true);
  });

  it('should call start, stop, setOptOut, and teardown', async () => {
    const plugin = new SessionReplayPlugin();
    await plugin.setup(minimalConfig, mockReactNativeClient);
    await plugin.start();
    expect(NativeModules.AMPNativeSessionReplay.start).toHaveBeenCalled();
    await plugin.stop();
    expect(NativeModules.AMPNativeSessionReplay.stop).toHaveBeenCalled();
    await plugin.setOptOut(true);
    expect(NativeModules.AMPNativeSessionReplay.setOptOut).toHaveBeenCalledWith(true);
    await plugin.teardown();
    expect(NativeModules.AMPNativeSessionReplay.teardown).toHaveBeenCalled();
  });

  it('should not stamp session replay properties on events', async () => {
    const plugin = new SessionReplayPlugin();
    await plugin.setup(minimalConfig, mockReactNativeClient);
    const event = { event_type: 'test_event', session_id: minimalConfig.sessionId, event_properties: {} };
    const enriched = await plugin.execute(event);
    expect(enriched).toEqual(event);
  });

  it('should not enrich event if not initialized', async () => {
    const plugin = new SessionReplayPlugin();
    const event = { event_type: 'test_event', event_properties: {} };
    const enriched = await plugin.execute(event);
    expect(enriched).toEqual(event);
    expect(NativeModules.AMPNativeSessionReplay.setup).not.toHaveBeenCalled();
  });

  describe('Targeted Replay Capture', () => {
    const client = { ...mockReactNativeClient, getIdentity: () => ({ userProperties: { plan: 'free', seats: 1 } }) };
    const event = { event_type: 'Checkout', session_id: minimalConfig.sessionId, event_properties: { items: 5 } };
    let native: typeof import('./__mocks__/react-native').NativeModules.AMPNativeSessionReplay;
    let logger: ReturnType<typeof import('../src/logger').createSessionReplayLogger>;

    beforeEach(() => {
      const reactNative: typeof import('./__mocks__/react-native') = require('react-native');
      reactNative.Platform.OS = 'android';
      native = reactNative.NativeModules.AMPNativeSessionReplay;
      logger = require('../src/logger').createSessionReplayLogger();
    });

    it('syncs the session before forwarding its events and skips events from another session', async () => {
      const plugin = new SessionReplayPlugin();
      await plugin.setup(minimalConfig, client);
      native.getCustomSessionId.mockResolvedValueOnce('111');

      await expect(plugin.execute(event)).resolves.toBe(event);
      await plugin.execute({ ...event, session_id: 111 });

      expect(native.setCustomSessionId).toHaveBeenCalledWith(String(minimalConfig.sessionId));
      expect(native.setCustomSessionId.mock.invocationCallOrder[0]).toBeLessThan(
        native.onEvent.mock.invocationCallOrder[0],
      );
      expect(native.onEvent).toHaveBeenCalledTimes(1);
      expect(native.onEvent).toHaveBeenCalledWith('Checkout', { items: 5 });
    });

    it('seeds user properties at setup and applies Identify operations to the complete set', async () => {
      const userProperties = { plan: 'free', preferences: { theme: 'light' } };
      const clientWithIdentity = { ...client, getIdentity: () => ({ userProperties }) };
      const plugin = new SessionReplayPlugin();
      await plugin.setup(minimalConfig, clientWithIdentity);
      userProperties.plan = 'paid';
      userProperties.preferences.theme = 'dark';
      await plugin.execute({
        event_type: '$identify',
        session_id: minimalConfig.sessionId,
        user_properties: {
          $set: { plan: 'paid' },
          $unset: { preferences: '-' },
          $setOnce: { ignored: true },
          seats: 1,
        },
      });
      await plugin.execute({
        event_type: '$identify',
        session_id: minimalConfig.sessionId,
        user_properties: { $clearAll: '-' },
      });

      expect(native.setUserProperties).toHaveBeenCalledTimes(3);
      expect(native.setUserProperties).toHaveBeenNthCalledWith(1, { plan: 'free', preferences: { theme: 'light' } });
      expect(native.setUserProperties).toHaveBeenNthCalledWith(2, { plan: 'paid', seats: 1 });
      expect(native.setUserProperties).toHaveBeenNthCalledWith(3, {});
      expect(userProperties.preferences.theme).toBe('dark');
      expect(native.onEvent).not.toHaveBeenCalled();
    });

    it('keeps targeting properties unchanged when callers mutate nested values after forwarding', async () => {
      const preferences = { theme: 'light' };
      const subscription = { plan: 'free' };
      const clientWithIdentity = { ...client, getIdentity: () => ({ userProperties: { preferences } }) };
      const plugin = new SessionReplayPlugin();
      await plugin.setup(minimalConfig, clientWithIdentity);
      preferences.theme = 'dark';
      const identify = (properties: Record<string, unknown>) =>
        plugin.execute({
          event_type: '$identify',
          session_id: minimalConfig.sessionId,
          user_properties: { $set: properties },
        });

      await identify({ subscription });
      subscription.plan = 'paid';
      await identify({ seats: 1 });

      expect(native.setUserProperties).toHaveBeenLastCalledWith({
        preferences: { theme: 'light' },
        subscription: { plan: 'free' },
        seats: 1,
      });
    });

    it('serializes concurrent tracks and Identify after switching sessions', async () => {
      const plugin = new SessionReplayPlugin();
      const config = { ...minimalConfig };
      await plugin.setup(config, client);
      native.setUserProperties.mockClear();
      native.setCustomSessionId.mockClear();
      const newSessionId = 555;
      config.sessionId = newSessionId;

      const before = plugin.execute({ event_type: 'Before', session_id: newSessionId });
      const identify = plugin.execute({
        event_type: '$identify',
        session_id: newSessionId,
        user_properties: { $set: { plan: 'paid' } },
      });
      const after = plugin.execute({ event_type: 'After', session_id: newSessionId });
      await Promise.all([before, identify, after]);

      expect(native.setCustomSessionId).toHaveBeenCalledTimes(1);
      expect(native.setCustomSessionId).toHaveBeenCalledWith(String(newSessionId));
      expect(native.onEvent.mock.calls).toEqual([
        ['Before', null],
        ['After', null],
      ]);
      const [beforeOrder, afterOrder] = native.onEvent.mock.invocationCallOrder;
      const [identifyOrder] = native.setUserProperties.mock.invocationCallOrder;
      expect(native.setCustomSessionId.mock.invocationCallOrder[0]).toBeLessThan(beforeOrder);
      expect(beforeOrder).toBeLessThan(identifyOrder);
      expect(identifyOrder).toBeLessThan(afterOrder);
      expect(native.setUserProperties).toHaveBeenCalledWith({ plan: 'paid', seats: 1 });
    });

    it.each([
      { label: 'an Identify', eventType: '$identify', rejects: false },
      { label: 'a track with user properties', eventType: 'Checkout', rejects: false },
      { label: 'a rejected user property update', eventType: '$identify', rejects: true },
    ])('activates a new session after $label', async ({ eventType, rejects }) => {
      const plugin = new SessionReplayPlugin();
      const config = { ...minimalConfig };
      await plugin.setup(config, client);
      native.setUserProperties.mockClear();
      native.setCustomSessionId.mockClear();
      if (rejects) native.setUserProperties.mockRejectedValueOnce(new Error('forwarding failed'));
      config.sessionId = 555;

      await plugin.execute({
        event_type: eventType,
        session_id: config.sessionId,
        user_properties: { $set: { plan: 'paid' } },
      });

      expect(native.setCustomSessionId.mock.calls).toEqual([['-1'], ['555']]);
      const [clearOrder, activateOrder] = native.setCustomSessionId.mock.invocationCallOrder;
      const [propertiesOrder] = native.setUserProperties.mock.invocationCallOrder;
      expect(clearOrder).toBeLessThan(propertiesOrder);
      expect(propertiesOrder).toBeLessThan(activateOrder);
      expect(native.setUserProperties).toHaveBeenCalledWith({ plan: 'paid', seats: 1 });
      expect(native.onEvent.mock.calls).toEqual(eventType === 'Checkout' ? [[eventType, null]] : []);
      expect(native.onEvent.mock.invocationCallOrder.every((order) => activateOrder < order)).toBe(true);
    });

    it('applies a pre-init Identify before the first session activation', async () => {
      const plugin = new SessionReplayPlugin();
      const queuedClient = { ...mockReactNativeClient, isReady: false, getIdentity: () => ({ userProperties: {} }) };
      await plugin.setup(minimalConfig, queuedClient);

      expect(native.setUserProperties).not.toHaveBeenCalled();
      expect(native.setCustomSessionId).not.toHaveBeenCalled();

      await plugin.execute({
        event_type: '$identify',
        session_id: minimalConfig.sessionId,
        user_properties: { $set: { plan: 'paid' } },
      });

      expect(native.setUserProperties.mock.calls).toEqual([[{ plan: 'paid' }]]);
      expect(native.setCustomSessionId.mock.calls).toEqual([[String(minimalConfig.sessionId)]]);
      expect(native.setUserProperties.mock.invocationCallOrder[0]).toBeLessThan(
        native.setCustomSessionId.mock.invocationCallOrder[0],
      );
    });

    it('activates the deferred session when the first event is outside it without targeting the event', async () => {
      const plugin = new SessionReplayPlugin();
      const config = { ...minimalConfig };
      const queuedClient = { ...mockReactNativeClient, isReady: false, getIdentity: () => ({ userProperties: {} }) };
      await plugin.setup(config, queuedClient);
      const outOfSessionEvent = { ...event, session_id: -1 };

      await expect(plugin.execute(outOfSessionEvent)).resolves.toBe(outOfSessionEvent);
      config.sessionId = 555;
      await plugin.execute(outOfSessionEvent);

      expect(native.setCustomSessionId.mock.calls).toEqual([[String(minimalConfig.sessionId)]]);
      expect(native.onEvent).not.toHaveBeenCalled();
    });

    it('applies a queued Identify before a later session starts evaluating', async () => {
      const plugin = new SessionReplayPlugin();
      const config = { ...minimalConfig };
      const paidClient = { ...client, getIdentity: () => ({ userProperties: { plan: 'paid' } }) };
      await plugin.setup(config, paidClient);
      native.setUserProperties.mockClear();
      native.setCustomSessionId.mockClear();
      const newSessionId = 555;
      config.sessionId = newSessionId;

      await plugin.execute(event);
      await plugin.execute({
        event_type: '$identify',
        session_id: minimalConfig.sessionId,
        user_properties: { $set: { plan: 'free' } },
      });
      expect(native.setCustomSessionId).not.toHaveBeenCalled();
      expect(native.onEvent).not.toHaveBeenCalled();
      await plugin.execute({ ...event, session_id: newSessionId });

      expect(native.setUserProperties).toHaveBeenCalledWith({ plan: 'free' });
      expect(native.setUserProperties.mock.invocationCallOrder[0]).toBeLessThan(
        native.setCustomSessionId.mock.invocationCallOrder[0],
      );
      expect(native.setCustomSessionId).toHaveBeenCalledWith(String(newSessionId));
    });

    it('seeds properties identified during setup before activating the latest session and starting', async () => {
      let userProperties = { plan: 'free' };
      const config = { ...minimalConfig };
      const newSessionId = 555;
      native.setup.mockImplementationOnce(() => {
        userProperties = { plan: 'paid' };
        config.sessionId = newSessionId;
        return Promise.resolve();
      });
      let propertiesApplied = false;
      native.setUserProperties.mockImplementationOnce(async () => {
        await Promise.resolve();
        propertiesApplied = true;
      });
      native.setCustomSessionId.mockImplementationOnce(() => {
        expect(propertiesApplied).toBe(true);
        return Promise.resolve();
      });
      const clientWithIdentity = { ...client, getIdentity: () => ({ userProperties }) };
      const plugin = new SessionReplayPlugin();

      await plugin.setup(config, clientWithIdentity);

      expect(native.setup).toHaveBeenCalledWith(expect.objectContaining({ customSessionId: '-1' }));
      expect(native.setUserProperties.mock.calls).toEqual([[{ plan: 'paid' }]]);
      expect(native.setCustomSessionId).toHaveBeenCalledWith(String(newSessionId));
      expect(native.setCustomSessionId.mock.invocationCallOrder[0]).toBeLessThan(
        native.start.mock.invocationCallOrder[0],
      );
    });

    it('forwards JSON event properties while keeping the original properties mutable', async () => {
      const plugin = new SessionReplayPlugin();
      await plugin.setup(minimalConfig, client);
      const eventProperties = {
        items: [5],
        checkoutTime: new Date('2026-01-01T00:00:00Z'),
        optional: undefined,
        callback: () => undefined,
        total: NaN,
      };
      const checkout = { ...event, event_properties: eventProperties };

      await expect(plugin.execute(checkout)).resolves.toBe(checkout);
      eventProperties.total = 10;
      eventProperties.items.push(6);

      expect(native.onEvent.mock.calls).toStrictEqual([
        ['Checkout', { items: [5], checkoutTime: '2026-01-01T00:00:00.000Z', total: null }],
      ]);
      expect(checkout.event_properties).toBe(eventProperties);
    });

    it('forwards events and complete user properties through the public API without freezing the inputs', async () => {
      const replay: typeof import('../src/index') = require('../src/index');
      await replay.init({ apiKey: minimalConfig.apiKey, sessionId: minimalConfig.sessionId });
      const eventProperties = { cart: { items: 5 } };
      const userProperties = { plans: ['free'] };

      await replay.onEvent({ event_type: 'Checkout' });
      await replay.onEvent({ event_type: 'Checkout', event_properties: eventProperties });
      await replay.setUserProperties(userProperties);
      eventProperties.cart.items = 6;
      userProperties.plans.push('paid');

      expect(native.onEvent).toHaveBeenCalledWith('Checkout', null);
      expect(native.onEvent).toHaveBeenCalledWith('Checkout', { cart: { items: 5 } });
      expect(native.setUserProperties).toHaveBeenCalledWith({ plans: ['free'] });
    });

    it.each([
      ['array', [5]],
      ['string', 'paid'],
      ['number', 5],
      ['null', null],
      ['undefined', undefined],
    ])('targets by name and skips user properties when toJSON returns %s', async (_type, value) => {
      const replay: typeof import('../src/index') = require('../src/index');
      await replay.init({ apiKey: minimalConfig.apiKey, sessionId: minimalConfig.sessionId });
      const properties = { items: 5, toJSON: () => value };

      await replay.onEvent({ event_type: 'Checkout', event_properties: properties });
      await replay.setUserProperties(properties);

      expect(native.onEvent.mock.calls).toEqual([['Checkout', null]]);
      expect(native.setUserProperties).not.toHaveBeenCalled();
    });

    it('keeps an event whose name is not a string', async () => {
      const plugin = new SessionReplayPlugin();
      await plugin.setup(minimalConfig, client);
      const checkout = { ...event, event_type: 42 as unknown as string };

      await expect(plugin.execute(checkout)).resolves.toBe(checkout);
      expect(native.onEvent).not.toHaveBeenCalled();
    });

    it('keeps an event with cyclic properties and targets it by name', async () => {
      const plugin = new SessionReplayPlugin();
      await plugin.setup(minimalConfig, client);
      const cycle: { self?: unknown } = {};
      cycle.self = cycle;
      const checkout = { ...event, event_properties: { cycle } };

      await expect(plugin.execute(checkout)).resolves.toBe(checkout);
      expect(checkout.event_properties.cycle).toBe(cycle);
      expect(native.onEvent.mock.calls).toEqual([['Checkout', null]]);
    });

    it('keeps the event unchanged when the bridge rejects and logs only once', async () => {
      const plugin = new SessionReplayPlugin();
      await plugin.setup(minimalConfig, client);
      const error = new Error('forwarding failed');
      native.onEvent.mockRejectedValue(error);

      await expect(plugin.execute(event)).resolves.toBe(event);
      await expect(plugin.execute(event)).resolves.toBe(event);
      expect(event.event_properties).toEqual({ items: 5 });
      expect(logger.error).toHaveBeenCalledTimes(1);
      expect(logger.error).toHaveBeenCalledWith(expect.stringContaining('Session Replay targeting'), error);
    });

    it('starts and preserves events on Android binaries without targeting methods', async () => {
      Object.assign(native, { onEvent: undefined, setUserProperties: undefined });
      const plugin = new SessionReplayPlugin();

      await expect(plugin.setup(minimalConfig, client)).resolves.toBeUndefined();
      expect(native.start).toHaveBeenCalledTimes(1);
      await expect(plugin.execute(event)).resolves.toBe(event);
      await expect(
        plugin.execute({ ...event, event_type: '$identify', user_properties: { $set: { seats: 2 } } }),
      ).resolves.toMatchObject({ event_type: '$identify' });
      expect(logger.error).toHaveBeenCalledTimes(1);
    });

    it('skips targeting calls on iOS', async () => {
      const reactNative: typeof import('./__mocks__/react-native') = require('react-native');
      reactNative.Platform.OS = 'ios';
      const plugin = new SessionReplayPlugin();
      await plugin.setup(minimalConfig, client);
      await plugin.execute({ ...event, event_type: '$identify', user_properties: { $set: { seats: 2 } } });
      await plugin.execute(event);

      expect(native.onEvent).not.toHaveBeenCalled();
      expect(native.setUserProperties).not.toHaveBeenCalled();
      expect(logger.error).not.toHaveBeenCalled();
    });
  });

  it('forwards recordLogOptions to native setup', async () => {
    const recordLogOptions = { logCountThreshold: 10, maxMessageLength: 20 };
    const plugin = new SessionReplayPlugin({ autoStart: false, recordLogOptions });
    await plugin.setup(minimalConfig, mockReactNativeClient);
    expect(NativeModules.AMPNativeSessionReplay.setup).toHaveBeenCalledWith(
      expect.objectContaining({ recordLogOptions }),
    );
  });

  it('defaults recordLogOptions to {} in native setup', async () => {
    const plugin = new SessionReplayPlugin({ autoStart: false });
    await plugin.setup(minimalConfig, mockReactNativeClient);
    expect(NativeModules.AMPNativeSessionReplay.setup).toHaveBeenCalledWith(
      expect.objectContaining({ recordLogOptions: {} }),
    );
  });

  it('drops recordLog before setup', () => {
    const plugin = new SessionReplayPlugin();
    plugin.recordLog('error', 'boom', 1000);
    expect(NativeModules.AMPNativeSessionReplay.recordLog).not.toHaveBeenCalled();
  });

  it('forwards recordLog to native after setup', async () => {
    const plugin = new SessionReplayPlugin({ autoStart: false });
    await plugin.setup(minimalConfig, mockReactNativeClient);
    plugin.recordLog('warn', 'careful', 1000);
    expect(NativeModules.AMPNativeSessionReplay.recordLog).toHaveBeenCalledWith('warn', 'careful', 1000);
  });

  it('drops recordLog after teardown', async () => {
    const plugin = new SessionReplayPlugin({ autoStart: false });
    await plugin.setup(minimalConfig, mockReactNativeClient);
    await plugin.teardown();
    plugin.recordLog('error', 'boom', 1000);
    expect(NativeModules.AMPNativeSessionReplay.recordLog).not.toHaveBeenCalled();
  });
});
