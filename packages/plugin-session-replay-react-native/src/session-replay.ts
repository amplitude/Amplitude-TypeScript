/* eslint-disable @typescript-eslint/no-unsafe-call */
/* eslint-disable @typescript-eslint/no-unsafe-member-access */
/* eslint-disable @typescript-eslint/no-unsafe-assignment */
/* eslint-disable @typescript-eslint/ban-ts-comment */
/* eslint-disable @typescript-eslint/no-unsafe-return */
import {
  type AnalyticsIdentity,
  type EnrichmentPlugin,
  type Event,
  type IdentifyUserProperties,
  type ReactNativeClient,
  type ReactNativeConfig,
  IdentifyOperation,
} from '@amplitude/analytics-core';
import { NativeEventEmitter, EmitterSubscription, NativeModule, Platform } from 'react-native';

import { PluginSessionReplayReactNative } from './native-module';
import { VERSION } from './version';
import {
  DEFAULT_QUALITY,
  type QualityProfile,
  RecordLogLevel,
  SessionReplayConfig,
  getDefaultConfig,
} from './session-replay-config';

type ResolvedSessionReplayConfig = Required<SessionReplayConfig>;

const QUALITY_PROFILES: readonly QualityProfile[] = ['low', 'medium', 'high', 'auto'];

/**
 * Validate the capture quality before it crosses the native bridge.
 * `getDefaultConfig()` supplies `DEFAULT_QUALITY`, but an explicit
 * `quality: undefined` in the user's config still overwrites it in the merge,
 * so `undefined` and `null` fall back to the default here. Values outside
 * `QualityProfile` (possible from untyped JS) are logged and fall back too.
 */
function resolveQuality(quality: unknown): QualityProfile {
  if (quality === undefined || quality === null) {
    return DEFAULT_QUALITY;
  }
  if (typeof quality === 'string' && (QUALITY_PROFILES as readonly string[]).includes(quality)) {
    return quality as QualityProfile;
  }
  console.warn(
    `Unknown session replay quality ${JSON.stringify(quality)}; expected one of ${QUALITY_PROFILES.join(
      ', ',
    )}. Falling back to '${DEFAULT_QUALITY}'.`,
  );
  return DEFAULT_QUALITY;
}

// The legacy React Native bridge deep-freezes arguments in development.
function copyTargetingProperties(properties: unknown): Record<string, unknown> | null {
  try {
    const copy: unknown = properties ? JSON.parse(JSON.stringify(properties)) : null;
    return copy !== null && typeof copy === 'object' && !Array.isArray(copy) ? (copy as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export class SessionReplayPlugin implements EnrichmentPlugin<ReactNativeClient, ReactNativeConfig> {
  name = '@amplitude/plugin-session-replay-react-native';
  type = 'enrichment' as const;
  // this.config is defined in setup() which will always be called first

  // @ts-ignore
  config: ReactNativeConfig;
  isInitialized = false;
  private hasReportedRecordLogFailure = false;
  private hasReportedTargetingFailure = false;
  private userProperties?: Record<string, unknown>;
  private needsInitialSession = false;
  private pendingEvent = Promise.resolve();

  sessionReplayConfig: ResolvedSessionReplayConfig;

  constructor(config: SessionReplayConfig = {}) {
    this.sessionReplayConfig = {
      ...getDefaultConfig(),
      ...config,
    };
    console.log('Initializing SessionReplayPlugin with config: ', this.sessionReplayConfig);
  }

  async setup(config: ReactNativeConfig, client: ReactNativeClient): Promise<void> {
    this.config = config;
    console.log(`Installing @amplitude/plugin-session-replay-react-native, version ${VERSION}.`);
    // `apiKey`, `deviceId`, `sessionId`, and `serverZone` are sourced from the
    // analytics client's `ReactNativeConfig` because the plugin runs inside an
    // initialized Amplitude SDK and inherits identity from it.
    // Resolve the effective mask level here — the single source of truth for
    // the default. `privacyConfig.maskLevel` can be `undefined` when a partial
    // `privacyConfig` (e.g. `{}`) is supplied, so fall back to `'medium'` rather
    // than forwarding `undefined` across the native bridge.
    const resolvedMaskLevel = this.sessionReplayConfig.privacyConfig.maskLevel ?? 'medium';
    // `quality` is validated before it crosses the bridge too. iOS only.
    const resolvedQuality = resolveQuality(this.sessionReplayConfig.quality);
    const android = Platform.OS === 'android';
    await PluginSessionReplayReactNative.setup(
      config.apiKey,
      config.deviceId,
      android ? -1 : config.sessionId,
      config.serverZone,
      this.sessionReplayConfig.sampleRate,
      this.sessionReplayConfig.enableRemoteConfig,
      this.sessionReplayConfig.logLevel,
      !android && this.sessionReplayConfig.autoStart,
      // TODO(SDKRN-15): Migrate native bridge to accept the full privacyConfig object instead of a flat maskLevel string.
      resolvedMaskLevel,
      this.sessionReplayConfig.recordLogOptions,
      resolvedQuality,
    );
    this.isInitialized = true;
    this.hasReportedRecordLogFailure = false;
    this.hasReportedTargetingFailure = false;
    if (android) {
      const analytics = client as ReactNativeClient & { isReady?: boolean; getIdentity?(): AnalyticsIdentity };
      const properties = analytics.getIdentity?.()?.userProperties;
      // Before Analytics is ready, this snapshot can include Identify calls still in the event queue.
      this.needsInitialSession = analytics.isReady === false && properties !== undefined;
      this.userProperties = this.needsInitialSession ? undefined : copyTargetingProperties(properties) ?? undefined;
      // A valid session ID can latch a targeting match even before capture starts.
      if (this.userProperties) await this.forwardUserProperties();
      if (!this.needsInitialSession && config.sessionId) {
        await PluginSessionReplayReactNative.setSessionId(config.sessionId);
      }
      if (this.sessionReplayConfig.autoStart) await this.start();
    }
  }

  private async forwardUserProperties(event?: Event): Promise<void> {
    await this.forwardTargetingData(async () => {
      let properties = this.userProperties;
      if (event) {
        if (!event.user_properties) return;
        const { $set, $unset, ...changes } = event.user_properties as IdentifyUserProperties & Record<string, unknown>;
        const updated = '$clearAll' in changes ? {} : { ...this.userProperties };
        for (const key of Object.keys($unset ?? {})) delete updated[key];
        for (const operation of Object.values(IdentifyOperation)) delete changes[operation];
        properties = copyTargetingProperties({ ...updated, ...$set, ...changes }) ?? undefined;
      }
      if (!properties) return;
      this.userProperties = properties;
      await PluginSessionReplayReactNative.setUserProperties(properties);
    });
  }

  private async forwardTargetingData(forward: () => Promise<void>): Promise<void> {
    if (Platform.OS !== 'android') return;
    try {
      await forward();
    } catch (error) {
      if (this.hasReportedTargetingFailure) return;
      this.hasReportedTargetingFailure = true;
      try {
        console.error('Could not forward data to Session Replay targeting.', error);
      } catch {
        // A throwing console override must not interrupt event processing.
      }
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
    const sessionId = this.config.sessionId;
    const isCurrentSession = sessionId && sessionId === event.session_id;
    const android = Platform.OS === 'android';
    const updatesUserProperties = android && Boolean(event.user_properties);
    const shouldSyncSession = sessionId && (!android || isCurrentSession || this.needsInitialSession);
    const replaySessionId = shouldSyncSession ? await PluginSessionReplayReactNative.getSessionId() : sessionId;
    const newSessionId = sessionId && replaySessionId !== sessionId ? sessionId : undefined;
    // Applying properties or activating a session can latch a match. Seed while neither session is active.
    if (newSessionId && (newSessionId === -1 || (updatesUserProperties && replaySessionId !== -1))) {
      await PluginSessionReplayReactNative.setSessionId(-1);
    }
    try {
      // The identity hook runs before queued events. Apply user properties in event order instead.
      if (updatesUserProperties) await this.forwardUserProperties(event);
    } finally {
      if (newSessionId && newSessionId !== -1) await PluginSessionReplayReactNative.setSessionId(newSessionId);
      if (shouldSyncSession && sessionId !== -1) this.needsInitialSession = false;
    }
    if (isCurrentSession && sessionId !== -1 && event.event_type !== '$identify') {
      await this.forwardTargetingData(async () => {
        const eventType = event.event_type;
        if (typeof eventType !== 'string') return;
        await PluginSessionReplayReactNative.onEvent(eventType, copyTargetingProperties(event.event_properties));
      });
    }
    // Treating config.sessionId as source of truth, if the event's session id doesn't match, the
    // event is not of the current session (offline/late events). In that case, don't tag the events
    if (isCurrentSession) {
      const sessionRecordingProperties = await PluginSessionReplayReactNative.getSessionReplayProperties();
      event.event_properties = {
        ...event.event_properties,
        ...sessionRecordingProperties,
      };
    }
    return Promise.resolve(event);
  }

  async start(): Promise<void> {
    if (this.isInitialized) {
      await PluginSessionReplayReactNative.start();
    }
  }

  async stop(): Promise<void> {
    if (this.isInitialized) {
      await PluginSessionReplayReactNative.stop();
    }
  }

  async teardown(): Promise<void> {
    if (this.isInitialized) {
      await PluginSessionReplayReactNative.teardown();
    }
    // the following are initialized in setup() which will always be called first
    // here we reset them to null to prevent memory leaks

    // @ts-ignore
    this.config = null;
    this.userProperties = undefined;
    this.needsInitialSession = false;
    this.isInitialized = false;
  }

  /**
   * Record a log entry so it appears in the replay's console panel.
   *
   * Fire-and-forget and safe to call from logging hot paths: it never throws and
   * never writes to `console`. Logs are dropped before `setup()` completes and
   * while native replay is not recording. Log text is **not** masked, regardless
   * of `privacyConfig`; do not pass sensitive data.
   *
   * @param level - Console level, such as `'error'`, `'warn'` or `'log'`
   * @param message - Log text; include any stack trace here
   * @param timestamp - Unix time in milliseconds; defaults to `Date.now()` at call time
   */
  recordLog(level: RecordLogLevel, message: string, timestamp?: number): void {
    if (!this.isInitialized) {
      return;
    }
    const time = typeof timestamp === 'number' && Number.isFinite(timestamp) ? timestamp : Date.now();
    try {
      PluginSessionReplayReactNative.recordLog(String(level), String(message), time);
    } catch (error) {
      // Report once: console output may be routed back into recordLog by the caller.
      if (this.hasReportedRecordLogFailure) return;
      this.hasReportedRecordLogFailure = true;
      try {
        console.error('Amplitude Session Replay: recordLog failed; further failures are not reported.', error);
      } catch {
        // A throwing console override must not break the never-throws contract.
      }
    }
  }

  async getSessionReplayProperties() {
    if (!this.isInitialized) {
      return {};
    }
    return PluginSessionReplayReactNative.getSessionReplayProperties();
  }
}

const globalUiChangeListeners = new Set<(timestamp: number) => void>();
let uiChangeSubscription: EmitterSubscription | undefined;
let uiChangeSubscriptionGeneration = 0;

/** Subscribe to UI changes with their Unix timestamp in milliseconds. Returns an unsubscribe function. */
export function addUiChangeListener(listener: (timestamp: number) => void): () => void {
  // Each registration gets its own entry, even when the callback is reused.
  const registeredListener = (timestamp: number) => listener(timestamp);
  globalUiChangeListeners.add(registeredListener);
  if (!uiChangeSubscription) {
    const generation = ++uiChangeSubscriptionGeneration;
    uiChangeSubscription = new NativeEventEmitter(PluginSessionReplayReactNative as NativeModule).addListener(
      'amplitudeSessionReplayUiChange',
      (event?: { timestamp?: number }) => {
        if (generation !== uiChangeSubscriptionGeneration) return;
        // Older native binaries sent no payload. Preserve their delivery-time fallback.
        const timestamp =
          typeof event?.timestamp === 'number' && Number.isFinite(event.timestamp) ? event.timestamp : Date.now();
        globalUiChangeListeners.forEach((callback) => callback(timestamp));
      },
    );
  }

  return () => {
    globalUiChangeListeners.delete(registeredListener);
    if (globalUiChangeListeners.size === 0) {
      // Retire callbacks already queued for the previous native subscription.
      uiChangeSubscriptionGeneration++;
      uiChangeSubscription?.remove();
      uiChangeSubscription = undefined;
    }
  };
}

/** Resolves whether a native replay instance is recording and providing UI change signals. */
export async function isRecording(): Promise<boolean> {
  return (await PluginSessionReplayReactNative.isRecording()) as boolean;
}
