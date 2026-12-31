// FIXME: remove these eslint rules
/* eslint-disable @typescript-eslint/no-unsafe-member-access */
/* eslint-disable @typescript-eslint/no-unsafe-call */
/* eslint-disable @typescript-eslint/no-unsafe-assignment */
/* eslint-disable @typescript-eslint/no-unsafe-argument */

// Mock @segment/analytics-react-native to prevent native module initialization
jest.mock('@segment/analytics-react-native', () => ({
  PluginType: {
    enrichment: 'enrichment',
    destination: 'destination',
    utility: 'utility',
    before: 'before',
    after: 'after',
  },
  EventType: {
    TrackEvent: 'track',
    ScreenEvent: 'screen',
    IdentifyEvent: 'identify',
    GroupEvent: 'group',
    AliasEvent: 'alias',
  },
  Plugin: class Plugin {
    analytics: unknown;
    configure(analytics: unknown) {
      this.analytics = analytics;
    }
  },
}));

import { PluginType, EventType, SegmentEvent, SegmentClient, UserTraits } from '@segment/analytics-react-native';
import { Platform } from 'react-native';
import { SegmentSessionReplayPlugin, createSegmentSessionReplayPlugin } from '../src/segment-session-replay-plugin';
import {
  getSessionId,
  init,
  onEvent,
  setDeviceId,
  setSessionId,
  setOptOut,
  setUserProperties,
  start,
  stop,
  teardown,
} from '@amplitude/session-replay-react-native';
import { VERSION } from '../src/version';

// Mock the session replay module
jest.mock('@amplitude/session-replay-react-native', () => ({
  getSessionId: jest.fn().mockResolvedValue(-1),
  init: jest.fn().mockResolvedValue(undefined),
  onEvent: jest.fn(),
  setDeviceId: jest.fn(),
  setSessionId: jest.fn(),
  setOptOut: jest.fn(),
  setUserProperties: jest.fn(),
  start: jest.fn(),
  stop: jest.fn(),
  teardown: jest.fn(),
}));

describe('SegmentSessionReplayPlugin', () => {
  let plugin: SegmentSessionReplayPlugin;
  let mockAnalytics: jest.Mocked<SegmentClient>;
  let mockConfig: any;
  let userInfo: { anonymousId: string; traits?: UserTraits };

  beforeEach(() => {
    jest.clearAllMocks();

    mockConfig = {
      apiKey: 'test-api-key',
    };
    userInfo = { anonymousId: 'test-anonymous-id' };

    mockAnalytics = {
      track: jest.fn(),
      identify: jest.fn(),
      screen: jest.fn(),
      group: jest.fn(),
      alias: jest.fn(),
      reset: jest.fn(),
      flush: jest.fn(),
      userInfo: {
        get: jest.fn(() => userInfo),
      },
    } as any;

    plugin = new SegmentSessionReplayPlugin(mockConfig);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('constructor', () => {
    it('should initialize with correct properties', () => {
      expect(plugin.name).toBe('amplitude-segment-session-replay-plugin-react-native');
      expect(plugin.version).toBe(VERSION);
      expect(plugin.type).toBe(PluginType.enrichment);
    });
  });

  describe('configure', () => {
    it('should call super.configure and init with config', async () => {
      await plugin.configure(mockAnalytics);

      expect(init).toHaveBeenCalledWith({ ...mockConfig, deviceId: 'test-anonymous-id' });
    });

    it('should start recording after init by default', async () => {
      await plugin.configure(mockAnalytics);

      expect(start).toHaveBeenCalled();
    });

    it('should forward current traits after init and before start', async () => {
      userInfo.traits = { plan: 'paid', seats: 5 };

      await plugin.configure(mockAnalytics);

      const [traitsOrder] = jest.mocked(setUserProperties).mock.invocationCallOrder;
      expect(setUserProperties).toHaveBeenCalledWith({ plan: 'paid', seats: 5 });
      expect(jest.mocked(init).mock.invocationCallOrder[0]).toBeLessThan(traitsOrder);
      expect(traitsOrder).toBeLessThan(jest.mocked(start).mock.invocationCallOrder[0]);
    });

    it('seeds Android traits before activating a configured session', async () => {
      jest.replaceProperty(Platform, 'OS', 'android');
      userInfo.traits = { plan: 'paid' };
      let traitsApplied = false;
      jest.mocked(setUserProperties).mockImplementationOnce(async () => {
        await Promise.resolve();
        traitsApplied = true;
      });
      jest.mocked(setSessionId).mockImplementationOnce(() => {
        expect(traitsApplied).toBe(true);
        return Promise.resolve();
      });

      await new SegmentSessionReplayPlugin({ ...mockConfig, sessionId: 123 }).configure(mockAnalytics);

      expect(init).toHaveBeenCalledWith(expect.objectContaining({ sessionId: -1 }));
      expect(setSessionId).toHaveBeenCalledWith(123);
      expect(jest.mocked(setSessionId).mock.invocationCallOrder[0]).toBeLessThan(
        jest.mocked(start).mock.invocationCallOrder[0],
      );
    });

    it('seeds only the traits known at configure time before processing events queued during init', async () => {
      jest.replaceProperty(Platform, 'OS', 'android');
      userInfo.traits = { plan: 'free' };
      let finishInit: () => void = () => undefined;
      jest.mocked(init).mockImplementationOnce(
        () =>
          new Promise<void>((resolve) => {
            finishInit = resolve;
          }),
      );

      const configure = plugin.configure(mockAnalytics);
      const track = plugin.execute({ type: EventType.TrackEvent, event: 'Checkout', properties: { session_id: 123 } });
      userInfo.traits = { plan: 'paid' };
      const identify = plugin.execute({ type: EventType.IdentifyEvent, traits: userInfo.traits });
      finishInit();
      await Promise.all([configure, track, identify]);

      expect(jest.mocked(setUserProperties).mock.calls).toEqual([[{ plan: 'free' }], [{ plan: 'paid' }]]);
      const [initialTraitsOrder, identifyTraitsOrder] = jest.mocked(setUserProperties).mock.invocationCallOrder;
      const [trackOrder] = jest.mocked(onEvent).mock.invocationCallOrder;
      expect(initialTraitsOrder).toBeLessThan(trackOrder);
      expect(trackOrder).toBeLessThan(identifyTraitsOrder);
    });

    it('passes the configured session to init on iOS', async () => {
      jest.replaceProperty(Platform, 'OS', 'ios');

      await new SegmentSessionReplayPlugin({ ...mockConfig, sessionId: 123 }).configure(mockAnalytics);

      expect(init).toHaveBeenCalledWith(expect.objectContaining({ sessionId: 123 }));
      expect(setSessionId).not.toHaveBeenCalled();
    });

    it.each([undefined, {}])('should skip initial traits when userInfo has %p', async (traits) => {
      userInfo.traits = traits;

      await plugin.configure(mockAnalytics);

      expect(setUserProperties).not.toHaveBeenCalled();
    });

    it('should not start recording when autoStart is false', async () => {
      const manualStartPlugin = new SegmentSessionReplayPlugin({ ...mockConfig, autoStart: false });

      await manualStartPlugin.configure(mockAnalytics);

      expect(init).toHaveBeenCalled();
      expect(start).not.toHaveBeenCalled();
    });

    it('should not forward autoStart to the session replay SDK', async () => {
      const manualStartPlugin = new SegmentSessionReplayPlugin({ ...mockConfig, autoStart: false });

      await manualStartPlugin.configure(mockAnalytics);

      const [initConfig] = (init as jest.Mock).mock.calls[0] as [Record<string, unknown>];
      expect(Object.keys(initConfig)).not.toContain('autoStart');
    });
  });

  describe('execute', () => {
    it('should sync the session and device IDs before forwarding a track event', async () => {
      const mockEvent: SegmentEvent = {
        type: EventType.TrackEvent,
        event: 'test_event',
        properties: { session_id: '123' },
        context: {
          device: { id: 'device-123' },
        },
      };

      const result = await plugin.execute(mockEvent);

      expect(setSessionId).toHaveBeenCalledWith(123);
      expect(setDeviceId).toHaveBeenCalledWith('device-123');
      expect(onEvent).toHaveBeenCalledWith({ event_type: 'test_event', event_properties: { session_id: '123' } });
      const [sessionOrder] = jest.mocked(setSessionId).mock.invocationCallOrder;
      const [deviceOrder] = jest.mocked(setDeviceId).mock.invocationCallOrder;
      expect(sessionOrder).toBeLessThan(deviceOrder);
      expect(deviceOrder).toBeLessThan(jest.mocked(onEvent).mock.invocationCallOrder[0]);
      expect(result).toBe(mockEvent);
    });

    it('should forward a track event without properties', async () => {
      const mockEvent: SegmentEvent = { type: EventType.TrackEvent, event: 'test_event' };

      await expect(plugin.execute(mockEvent)).resolves.toBe(mockEvent);

      expect(onEvent).toHaveBeenCalledWith({ event_type: 'test_event', event_properties: undefined });
    });

    it('should sync the session and device IDs and forward screen events under their default Amplitude name', async () => {
      const mockEvent = {
        type: EventType.ScreenEvent,
        name: 'test_screen',
        properties: { session_id: '456' },
        context: {
          device: { id: 'device-456' },
        },
      } as SegmentEvent;

      const result = await plugin.execute(mockEvent);

      expect(setSessionId).toHaveBeenCalledWith(456);
      expect(setDeviceId).toHaveBeenCalledWith('device-456');
      expect(onEvent).toHaveBeenCalledWith({
        event_type: 'Viewed test_screen',
        event_properties: { session_id: '456' },
      });
      expect((result as any).properties).toEqual({
        session_id: '456',
      });
    });

    it('should use anonymousId when device.id is not available', async () => {
      const mockEvent: SegmentEvent = {
        type: EventType.TrackEvent,
        event: 'test_event',
        properties: {},
        context: {},
        anonymousId: 'anon-123',
      } as any;

      await plugin.execute(mockEvent);

      expect(setDeviceId).toHaveBeenCalledWith('anon-123');
    });

    it('should use -1 for session ID when not available', async () => {
      const mockEvent: SegmentEvent = {
        type: EventType.TrackEvent,
        event: 'test_event',
        properties: {},
        context: {
          device: { id: 'device-123' },
        },
      } as any;

      await plugin.execute(mockEvent);

      expect(setSessionId).toHaveBeenCalledWith(-1);
    });

    it('should extract session ID from Amplitude integration', async () => {
      const mockEvent: SegmentEvent = {
        type: EventType.TrackEvent,
        event: 'test_event',
        properties: {},
        context: {
          device: { id: 'device-123' },
        },
        integrations: {
          'Actions Amplitude': {
            session_id: 789,
          },
        },
      } as any;

      await plugin.execute(mockEvent);

      expect(setSessionId).toHaveBeenCalledWith(789);
    });

    it('targets concurrent track and screen events with their own session and device IDs', async () => {
      const track: SegmentEvent = {
        type: EventType.TrackEvent,
        event: 'Checkout',
        anonymousId: 'device-1',
        properties: { session_id: '123' },
      };
      const screen: SegmentEvent = {
        type: EventType.ScreenEvent,
        name: 'Cart',
        anonymousId: 'device-2',
        properties: { session_id: '456' },
      };
      let sessionId: string | number = -1;
      let deviceId: string | null = null;
      const targetedEvents: { event_type: string; sessionId: string | number; deviceId: string | null }[] = [];
      const updateSession = (id: string | number) => {
        sessionId = id;
        return Promise.resolve();
      };
      const updateDevice = (id: string | null) => {
        deviceId = id;
        return Promise.resolve();
      };
      const targetEvent: typeof onEvent = ({ event_type }) => {
        targetedEvents.push({ event_type, sessionId, deviceId });
        return Promise.resolve();
      };
      jest.mocked(setSessionId).mockImplementationOnce(updateSession).mockImplementationOnce(updateSession);
      jest.mocked(setDeviceId).mockImplementationOnce(updateDevice).mockImplementationOnce(updateDevice);
      jest.mocked(onEvent).mockImplementationOnce(targetEvent).mockImplementationOnce(targetEvent);

      await expect(Promise.all([plugin.execute(track), plugin.execute(screen)])).resolves.toEqual([track, screen]);

      expect(targetedEvents).toEqual([
        { event_type: 'Checkout', sessionId: 123, deviceId: 'device-1' },
        { event_type: 'Viewed Cart', sessionId: 456, deviceId: 'device-2' },
      ]);
    });

    it('returns the original event and continues the queue if updating a session fails', async () => {
      const track: SegmentEvent = { type: EventType.TrackEvent, event: 'Checkout' };
      const nextTrack: SegmentEvent = { type: EventType.TrackEvent, event: 'Search' };
      jest.mocked(setSessionId).mockRejectedValueOnce(new Error('Native session update failed'));

      const [first, second] = await Promise.all([plugin.execute(track), plugin.execute(nextTrack)]);

      expect(first).toBe(track);
      expect(second).toBe(nextTrack);
      expect(jest.mocked(onEvent).mock.calls).toEqual([[{ event_type: 'Search', event_properties: undefined }]]);
    });

    it('forwards merged traits from the identify event', async () => {
      jest.replaceProperty(Platform, 'OS', 'android');
      userInfo.traits = { plan: 'free', seats: 5 };
      await plugin.configure(mockAnalytics);
      const event: SegmentEvent = {
        type: EventType.IdentifyEvent,
        userId: 'user-123',
        traits: { plan: 'paid', seats: 5 },
      };
      userInfo.traits = { plan: 'enterprise', seats: 50 };

      await expect(plugin.execute(event)).resolves.toBe(event);

      expect(jest.mocked(setUserProperties).mock.calls).toEqual([
        [{ plan: 'free', seats: 5 }],
        [{ plan: 'paid', seats: 5 }],
      ]);
      expect(onEvent).not.toHaveBeenCalled();
    });

    it.each([undefined, 123])(
      'applies Android traits without resetting the active session when Identify supplies session %p',
      async (identifySessionId) => {
        jest.replaceProperty(Platform, 'OS', 'android');
        if (identifySessionId !== undefined) jest.mocked(getSessionId).mockResolvedValueOnce(123);
        await plugin.execute({ type: EventType.TrackEvent, event: 'Checkout', properties: { session_id: 123 } });
        const identify: SegmentEvent = {
          type: EventType.IdentifyEvent,
          traits: { plan: 'paid' },
          integrations:
            identifySessionId === undefined ? undefined : { 'Actions Amplitude': { session_id: identifySessionId } },
        };

        await expect(plugin.execute(identify)).resolves.toBe(identify);

        expect(jest.mocked(setSessionId).mock.calls).toEqual([[123]]);
        expect(setUserProperties).toHaveBeenCalledWith({ plan: 'paid' });
        expect(jest.mocked(setUserProperties).mock.invocationCallOrder[0]).toBeGreaterThan(
          jest.mocked(setSessionId).mock.invocationCallOrder[0],
        );
        expect(getSessionId).toHaveBeenCalledTimes(identifySessionId === undefined ? 0 : 1);
      },
    );

    it.each([123, -1, null])('sets the new Android identity before replacing session %p', async (activeSessionId) => {
      jest.replaceProperty(Platform, 'OS', 'android');
      jest.mocked(getSessionId).mockResolvedValueOnce(activeSessionId);

      await plugin.execute({
        type: EventType.IdentifyEvent,
        anonymousId: 'new-device',
        traits: { plan: 'paid' },
        integrations: { 'Actions Amplitude': { session_id: 456 } },
      });

      expect(jest.mocked(setSessionId).mock.calls).toEqual(activeSessionId === 123 ? [[-1], [456]] : [[456]]);
      const sessionOrders = jest.mocked(setSessionId).mock.invocationCallOrder;
      const activationOrder = sessionOrders[sessionOrders.length - 1];
      const [deviceOrder] = jest.mocked(setDeviceId).mock.invocationCallOrder;
      const [traitsOrder] = jest.mocked(setUserProperties).mock.invocationCallOrder;
      expect(setDeviceId).toHaveBeenCalledWith('new-device');
      expect(setUserProperties).toHaveBeenCalledWith({ plan: 'paid' });
      expect(deviceOrder).toBeLessThan(traitsOrder);
      expect(traitsOrder).toBeLessThan(activationOrder);
      expect(sessionOrders.slice(0, -1).every((order) => order < deviceOrder)).toBe(true);
    });

    it('preserves the iOS session update for an Identify event with no session ID', async () => {
      jest.replaceProperty(Platform, 'OS', 'ios');

      await plugin.execute({ type: EventType.IdentifyEvent, traits: { plan: 'paid' } });

      expect(setSessionId).toHaveBeenCalledWith(-1);
      expect(getSessionId).not.toHaveBeenCalled();
    });

    it('preserves prior traits when an Identify event has no traits', async () => {
      jest.replaceProperty(Platform, 'OS', 'android');
      userInfo.traits = { plan: 'paid' };
      await plugin.configure(mockAnalytics);

      await plugin.execute({ type: EventType.IdentifyEvent, userId: 'user-123' });

      expect(jest.mocked(setUserProperties).mock.calls).toEqual([[{ plan: 'paid' }]]);
    });

    it('restores the previous Android session if updating the device fails during Identify', async () => {
      jest.replaceProperty(Platform, 'OS', 'android');
      jest.mocked(getSessionId).mockResolvedValueOnce(123);
      jest.mocked(setDeviceId).mockRejectedValueOnce(new Error('Native device update failed'));
      const event: SegmentEvent = {
        type: EventType.IdentifyEvent,
        traits: { plan: 'paid' },
        integrations: { 'Actions Amplitude': { session_id: 456 } },
      };

      await expect(plugin.execute(event)).resolves.toBe(event);

      expect(jest.mocked(setSessionId).mock.calls).toEqual([[-1], [123]]);
      expect(setUserProperties).not.toHaveBeenCalled();
    });

    it.each<SegmentEvent>([
      { type: EventType.GroupEvent, groupId: 'group-123' },
      { type: EventType.AliasEvent, userId: 'user-123', previousId: 'test-anonymous-id' },
    ])('should preserve $type events without forwarding them to targeting', async (event) => {
      await expect(plugin.execute(event)).resolves.toBe(event);

      expect(onEvent).not.toHaveBeenCalled();
      expect(setUserProperties).not.toHaveBeenCalled();
    });

    it('should handle null device ID gracefully', async () => {
      const mockEvent: SegmentEvent = {
        type: EventType.TrackEvent,
        event: 'test_event',
        properties: {},
        context: {},
      } as any;

      await plugin.execute(mockEvent);

      expect(setDeviceId).toHaveBeenCalledWith(null);
    });

    it('should handle invalid session_id string gracefully', async () => {
      const mockEvent: SegmentEvent = {
        type: EventType.TrackEvent,
        event: 'test_event',
        properties: { session_id: 'invalid-number' },
        context: {
          device: { id: 'device-123' },
        },
      } as any;

      await plugin.execute(mockEvent);

      expect(setSessionId).toHaveBeenCalledWith(-1);
    });

    it('should preserve existing properties without adding session replay properties', async () => {
      const mockEvent = {
        type: EventType.TrackEvent,
        event: 'test_event',
        properties: {
          existing_prop: 'value',
          session_id: '123',
        },
        context: {
          device: { id: 'device-123' },
        },
      } as SegmentEvent;

      const result = await plugin.execute(mockEvent);

      expect(result).toBe(mockEvent);
      expect((result as any).properties).toEqual({
        existing_prop: 'value',
        session_id: '123',
      });
    });
  });

  describe('reset', () => {
    it('should clear previously forwarded traits', async () => {
      userInfo.traits = { plan: 'paid' };
      await plugin.configure(mockAnalytics);
      userInfo.traits = undefined;

      await plugin.reset();

      expect(jest.mocked(setUserProperties).mock.calls).toEqual([[{ plan: 'paid' }], [{}]]);
    });

    it('reports a replay reset failure and allows the next operation', async () => {
      const error = new Error('Native traits update failed');
      jest.mocked(setUserProperties).mockRejectedValueOnce(error);

      await expect(plugin.reset()).rejects.toBe(error);
      await plugin.shutdown();

      expect(teardown).toHaveBeenCalled();
    });
  });

  describe('shutdown', () => {
    it('should tear down session replay', async () => {
      await plugin.shutdown();
      expect(teardown).toHaveBeenCalled();
    });

    it('waits for pending identify and reset work before shutting down', async () => {
      jest.replaceProperty(Platform, 'OS', 'android');
      const completedOperations: string[] = [];
      const updateTraits: typeof setUserProperties = async (traits) => {
        await Promise.resolve();
        completedOperations.push(traits.plan ? 'identify' : 'reset');
      };
      jest.mocked(setUserProperties).mockImplementationOnce(updateTraits).mockImplementationOnce(updateTraits);
      jest.mocked(teardown).mockImplementationOnce(() => {
        completedOperations.push('shutdown');
        return Promise.resolve();
      });

      await Promise.all([
        plugin.execute({ type: EventType.IdentifyEvent, traits: { plan: 'paid' } }),
        plugin.reset(),
        plugin.shutdown(),
      ]);

      expect(completedOperations).toEqual(['identify', 'reset', 'shutdown']);
    });
  });

  describe('start', () => {
    it('should call start', async () => {
      await plugin.start();
      expect(start).toHaveBeenCalled();
    });
  });

  describe('stop', () => {
    it('should call stop', async () => {
      await plugin.stop();
      expect(stop).toHaveBeenCalled();
    });
  });

  describe('setOptOut', () => {
    it('should update the session replay opt-out state', async () => {
      await plugin.setOptOut(true);
      expect(setOptOut).toHaveBeenCalledWith(true);
    });
  });
});

describe('createSegmentSessionReplayPlugin', () => {
  it('should create a new SegmentSessionReplayPlugin instance', () => {
    const config = { apiKey: 'test-key' };
    const plugin = createSegmentSessionReplayPlugin(config);

    expect(plugin).toBeInstanceOf(SegmentSessionReplayPlugin);
    expect((plugin as any).sessionReplayConfig).toBe(config);
  });
});
