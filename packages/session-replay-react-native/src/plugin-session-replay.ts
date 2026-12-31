import {
  type EnrichmentPlugin,
  type Event,
  type IdentifyUserProperties,
  type ReactNativeClient,
  type ReactNativeConfig,
  IdentifyOperation,
} from '@amplitude/analytics-types';
import { Platform } from 'react-native';

import { SessionReplayPluginConfig, getDefaultSessionReplayPluginConfig } from './plugin-session-replay-config';
import {
  copyTargetingProperties,
  getSessionId,
  onEvent,
  privateInit,
  recordLog,
  setOptOut,
  setSessionId,
  setUserProperties,
  start,
  stop,
  teardown,
} from './session-replay';
import { type RecordLogLevel } from './session-replay-config';
import { createSessionReplayLogger } from './logger';

type ReplayIdentity = { userId?: string; deviceId?: string; userProperties?: Record<string, unknown> };

/**
 * Session Replay Plugin for React Native Amplitude SDK.
 * This plugin automatically handles session replay recording and event correlation.
 *
 * The plugin automatically handles:
 * - Device ID and Session ID management
 * - Session ID changes
 * - Event property collection and tracking
 */
export class SessionReplayPlugin implements EnrichmentPlugin<ReactNativeClient, ReactNativeConfig> {
  name = '@amplitude/plugin-session-replay-react-native';
  type = 'enrichment' as const;

  private config: ReactNativeConfig | null = null;
  private isInitialized = false;
  private userProperties?: Record<string, unknown>;
  private needsInitialSession = false;
  private pendingEvent = Promise.resolve();

  private sessionReplayConfig: Required<SessionReplayPluginConfig>;
  private logger = createSessionReplayLogger();

  /**
   * Create a new Session Replay Plugin instance.
   *
   * @param config - Configuration options for the session replay plugin
   *
   * @example
   * ```typescript
   * const sessionReplayPlugin = new SessionReplayPlugin({
   *   sampleRate: 0.1,
   *   enableRemoteConfig: true,
   *   logLevel: LogLevel.Warn,
   *   autoStart: true
   * });
   * ```
   */
  constructor(config: SessionReplayPluginConfig = {}) {
    this.sessionReplayConfig = {
      ...getDefaultSessionReplayPluginConfig(),
      ...config,
    };

    this.logger.setLogLevel(this.sessionReplayConfig.logLevel);
    this.logger.log('Creating SessionReplayPlugin with config: ', this.sessionReplayConfig);
  }

  /**
   * Set up the Session Replay Plugin with the Amplitude configuration.
   * This method is called automatically by the Amplitude SDK during initialization.
   *
   * @param config - The React Native configuration from the Amplitude SDK
   * @param client - The React Native client instance
   * @returns Promise that resolves when setup is complete
   */
  async setup(config: ReactNativeConfig, client: ReactNativeClient): Promise<void> {
    this.config = config;
    const android = Platform.OS === 'android';
    await privateInit(
      {
        apiKey: config.apiKey,
        deviceId: config.deviceId,
        sessionId: android ? -1 : config.sessionId,
        serverZone: config.serverZone as 'EU' | 'US',
        sampleRate: this.sessionReplayConfig.sampleRate,
        enableRemoteConfig: this.sessionReplayConfig.enableRemoteConfig,
        logLevel: this.sessionReplayConfig.logLevel,
        optOut: config.optOut,
        recordLogOptions: this.sessionReplayConfig.recordLogOptions,
      },
      this.logger,
    );
    this.isInitialized = true;
    if (android) {
      const analytics = client as ReactNativeClient & { isReady?: boolean; getIdentity?(): ReplayIdentity };
      const properties = analytics.getIdentity?.()?.userProperties;
      // Before Analytics is ready, this snapshot can include Identify calls still in the event queue.
      this.needsInitialSession = analytics.isReady === false && properties !== undefined;
      this.userProperties = this.needsInitialSession ? undefined : copyTargetingProperties(properties) ?? undefined;
      // A valid session ID can latch a targeting match even before capture starts.
      if (this.userProperties) await setUserProperties(this.userProperties);
      if (!this.needsInitialSession && config.sessionId) await setSessionId(config.sessionId);
    }
    if (this.sessionReplayConfig.autoStart) {
      await start();
    }
  }

  execute(event: Event): Promise<Event | null> {
    if (Platform.OS !== 'android') return this.enrich(event);
    // Analytics flush can execute enrichment for several events concurrently.
    const next = this.pendingEvent.then(() => this.enrich(event)).catch(() => event);
    this.pendingEvent = next.then(() => undefined);
    return next;
  }

  private async enrich(event: Event): Promise<Event | null> {
    if (!this.isInitialized) {
      return Promise.resolve(event);
    }

    // On event, synchronize the session id to the what's on the browserConfig (source of truth)
    // Choosing not to read from event object here, concerned about offline/delayed events messing up the state stored
    // in SR.
    const sessionId = this.config?.sessionId;
    const isCurrentSession = sessionId && sessionId === event.session_id;
    const android = Platform.OS === 'android';
    const updatesUserProperties = android && Boolean(event.user_properties);
    const shouldSyncSession = sessionId && (!android || isCurrentSession || this.needsInitialSession);
    const replaySessionId = shouldSyncSession ? await getSessionId() : sessionId;
    const newSessionId = sessionId && replaySessionId !== sessionId ? sessionId : undefined;
    // Applying properties or activating a session can latch a match. Seed while neither session is active.
    if (
      newSessionId &&
      (newSessionId === -1 || (updatesUserProperties && replaySessionId !== -1 && replaySessionId !== null))
    ) {
      await setSessionId(-1);
    }
    try {
      // The identity hook runs before queued events. Apply user properties in event order instead.
      if (updatesUserProperties) await this.forwardUserProperties(event);
    } finally {
      if (newSessionId && newSessionId !== -1) await setSessionId(newSessionId);
      if (shouldSyncSession && sessionId !== -1) this.needsInitialSession = false;
    }
    if (isCurrentSession && sessionId !== -1 && event.event_type !== '$identify') {
      await onEvent(event);
    }
    return Promise.resolve(event);
  }

  private async forwardUserProperties(event: Event): Promise<void> {
    if (!event.user_properties) return;
    const { $set, $unset, ...changes } = event.user_properties as IdentifyUserProperties & Record<string, unknown>;
    const properties = '$clearAll' in changes ? {} : { ...this.userProperties };
    for (const key of Object.keys($unset ?? {})) delete properties[key];
    for (const operation of Object.values(IdentifyOperation)) delete changes[operation];
    const snapshot = copyTargetingProperties({ ...properties, ...$set, ...changes });
    if (snapshot) {
      this.userProperties = snapshot;
      await setUserProperties(snapshot);
    }
  }

  /**
   * Start session replay recording.
   * Begins capturing user interactions and screen content for replay.
   *
   * @returns Promise that resolves when recording starts
   */
  async start(): Promise<void> {
    if (this.isInitialized) {
      await start();
    }
  }

  /**
   * Stop session replay recording.
   * Ends the current recording session and processes any captured data.
   *
   * @returns Promise that resolves when recording stops
   */
  async stop(): Promise<void> {
    if (this.isInitialized) {
      await stop();
    }
  }

  /**
   * Update whether session replay collection is disabled for the current user.
   *
   * @param optOut - Whether to opt out of session replay collection
   * @returns Promise that resolves when the opt-out state is updated
   */
  async setOptOut(optOut: boolean): Promise<void> {
    if (this.isInitialized) {
      await setOptOut(optOut);
    }
  }

  /**
   * Record a log entry so it appears in the replay's console panel.
   *
   * Fire-and-forget and never throws. Logs are dropped before `setup()` completes
   * and while native replay is not recording. Log text is **not** masked; do not
   * pass sensitive data.
   *
   * @param level - Console level, such as `'error'`, `'warn'` or `'log'`
   * @param message - Log text; include any stack trace here
   * @param timestamp - Unix time in milliseconds; defaults to `Date.now()` at call time
   */
  recordLog(level: RecordLogLevel, message: string, timestamp?: number): void {
    if (this.isInitialized) {
      recordLog(level, message, timestamp);
    }
  }

  /**
   * Amplitude SDK hook. `client.setOptOut()` fans this out through the plugin timeline.
   */
  async onOptOutChanged(optOut: boolean): Promise<void> {
    await this.setOptOut(optOut);
  }

  async teardown(): Promise<void> {
    if (this.isInitialized) {
      await teardown();
    }

    this.config = null;
    this.userProperties = undefined;
    this.needsInitialSession = false;
    this.isInitialized = false;
  }
}
