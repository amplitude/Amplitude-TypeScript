import {
  Plugin,
  PluginType,
  type SegmentEvent,
  type IdentifyEventType,
  EventType,
  SegmentClient,
} from '@segment/analytics-react-native';
import { Platform } from 'react-native';

import {
  type SessionReplayConfig,
  getSessionId as getReplaySessionId,
  init,
  onEvent,
  setDeviceId,
  setOptOut,
  setSessionId,
  setUserProperties,
  start,
  stop,
  teardown,
} from '@amplitude/session-replay-react-native';
import { VERSION } from './version';

/**
 * Configuration for the Segment Session Replay plugin.
 *
 * Extends the standalone `SessionReplayConfig` with plugin-owned options. The
 * standalone SDK requires an explicit `start()`, so `autoStart` lives here to
 * keep "add the plugin and record" working without the caller wiring it up.
 */
export interface SegmentSessionReplayPluginConfig extends SessionReplayConfig {
  /**
   * Whether to automatically start recording when the plugin is configured
   * @default true
   */
  autoStart?: boolean;
}

function getSessionId(event: SegmentEvent): number {
  const amplitudeSessionId =
    (event.integrations?.['Actions Amplitude'] as { session_id: number })?.['session_id'] ?? null;
  if (amplitudeSessionId !== null) {
    return amplitudeSessionId;
  }

  if (event.type === EventType.TrackEvent || event.type === EventType.ScreenEvent) {
    const sessionIdRaw = event.properties?.['session_id'];
    const sessionId = Number(sessionIdRaw);
    return Number.isNaN(sessionId) ? -1 : sessionId;
  }
  return -1;
}

function getDeviceId(event: SegmentEvent): string | null {
  return event.context?.device?.id ?? event.anonymousId ?? null;
}

export class SegmentSessionReplayPlugin extends Plugin {
  name = 'amplitude-segment-session-replay-plugin-react-native';
  version: string = VERSION;
  type: PluginType = PluginType.enrichment;

  private sessionReplayConfig: SegmentSessionReplayPluginConfig;

  // @review: This is to ensure the plugin is initialized before the first event is processed.
  // because `configure` is not asynchronous
  private initPromise: Promise<void> | null = null;
  private replayQueue = Promise.resolve();

  constructor(config: SegmentSessionReplayPluginConfig) {
    super();
    this.sessionReplayConfig = config;
  }

  async configure(analytics: SegmentClient): Promise<void> {
    super.configure(analytics);
    const { autoStart = true, ...sessionReplayConfig } = this.sessionReplayConfig;
    const { anonymousId, traits } = analytics.userInfo.get();
    const initialConfig = {
      deviceId: anonymousId,
      ...sessionReplayConfig,
    };
    const sessionId = Platform.OS === 'android' ? initialConfig.sessionId : undefined;
    // Android evaluates targeting as soon as a valid session ID is set.
    if (sessionId !== undefined) initialConfig.sessionId = -1;
    this.initPromise = init(initialConfig).then(async () => {
      if (traits && Object.keys(traits).length > 0) {
        await setUserProperties(traits);
      }
      if (sessionId !== undefined) await setSessionId(sessionId);
    });
    await this.initPromise;

    if (autoStart) {
      await start();
    }
  }

  async execute(event: SegmentEvent): Promise<SegmentEvent> {
    void this.enqueueReplayOperation(async () => {
      const sessionId = getSessionId(event);
      if (Platform.OS === 'android' && event.type === EventType.IdentifyEvent) {
        await this.applyAndroidIdentify(event, sessionId);
        return;
      }
      await setSessionId(sessionId);
      await setDeviceId(getDeviceId(event));

      if (event.type === EventType.TrackEvent) {
        await onEvent({ event_type: event.event, event_properties: event.properties });
      } else if (event.type === EventType.ScreenEvent) {
        // The name Segment's Amplitude (Actions) destination gives screen calls by default.
        await onEvent({ event_type: `Viewed ${event.name}`, event_properties: event.properties });
      }
    });

    // Keep the Segment event moving if replay fails.
    await this.replayQueue;
    return event;
  }

  reset(): Promise<void> {
    return this.enqueueReplayOperation(() => setUserProperties({}));
  }

  shutdown(): Promise<void> {
    return this.enqueueReplayOperation(async () => {
      await teardown();
      this.initPromise = null;
    });
  }

  async start(): Promise<void> {
    await this.initPromise;
    await start();
  }

  async stop(): Promise<void> {
    await this.initPromise;
    await stop();
  }

  async setOptOut(optOut: boolean): Promise<void> {
    await this.initPromise;
    await setOptOut(optOut);
  }

  private async applyAndroidIdentify(event: IdentifyEventType, sessionId: number): Promise<void> {
    const activeSessionId = sessionId === -1 ? -1 : await getReplaySessionId();
    const shouldActivateSession = activeSessionId === null || String(activeSessionId) !== String(sessionId);
    const previousSessionId = shouldActivateSession && activeSessionId !== -1 ? activeSessionId : null;

    // A valid session evaluates targeting immediately. Apply the incoming identity while no session is active.
    if (previousSessionId !== null) await setSessionId(-1);
    try {
      await setDeviceId(getDeviceId(event));
      // Segment attaches the merged traits to the identify event before enrichment.
      if (event.traits) await setUserProperties(event.traits);
    } catch (error) {
      if (previousSessionId !== null) await setSessionId(previousSessionId);
      throw error;
    }
    if (shouldActivateSession) await setSessionId(sessionId);
  }

  private enqueueReplayOperation(operation: () => Promise<void>): Promise<void> {
    const result = this.replayQueue.then(async () => {
      await this.initPromise;
      await operation();
    });
    this.replayQueue = result.catch(() => undefined);
    return result;
  }
}

export function createSegmentSessionReplayPlugin(config: SegmentSessionReplayPluginConfig): Plugin {
  return new SegmentSessionReplayPlugin(config);
}
