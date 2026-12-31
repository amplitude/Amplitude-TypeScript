// @refresh reset

import type { Event } from '@amplitude/analytics-types';
import { NativeEventEmitter, Platform, type EmitterSubscription } from 'react-native';
import { NativeSessionReplay, type NativeSessionReplayConfig } from './native-module';
import {
  DEFAULT_QUALITY,
  getDefaultConfig,
  type QualityProfile,
  RecordLogLevel,
  SessionReplayConfig,
  SessionReplayConfigInternal,
} from './session-replay-config';
import { createSessionReplayLogger } from './logger';
import { VERSION } from './version';

type ResolvedSessionReplayConfig = Required<SessionReplayConfigInternal>;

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
  logger.warn(
    `Unknown session replay quality ${JSON.stringify(quality)}; expected one of ${QUALITY_PROFILES.join(
      ', ',
    )}. Falling back to '${DEFAULT_QUALITY}'.`,
  );
  return DEFAULT_QUALITY;
}

/**
 * Translates the public `SessionReplayConfig` into the internal shape by
 * folding the deprecated top-level `maskLevel` into `privacyConfig`. After
 * this step, the rest of the SDK only ever sees `privacyConfig`.
 *
 * `privacyConfig` wins when explicitly set; otherwise translate the
 * deprecated `maskLevel`; otherwise leave the field out so the default
 * supplied by `getDefaultConfig()` survives the shallow merge in `init()`.
 */
function normalizeConfig(config: SessionReplayConfig): SessionReplayConfigInternal {
  const { maskLevel, privacyConfig, ...rest } = config;
  if (privacyConfig !== undefined) {
    return { ...rest, privacyConfig };
  }
  if (maskLevel !== undefined) {
    return { ...rest, privacyConfig: { maskLevel } };
  }
  return rest;
}

let isInitialized = false;
let hasReportedRecordLogFailure = false;
let hasReportedTargetingFailure = false;
let logger = createSessionReplayLogger();

// Only canonical integers (no sign prefix, leading zeros, whitespace or hex)
// become numbers, so `String(getSessionId())` always equals the native value.
const CANONICAL_INTEGER = /^(0|-?[1-9]\d*)$/;

// A JS `number` is an IEEE-754 double with 53 bits of integer precision, not
// 64, so integers beyond `Number.MAX_SAFE_INTEGER` stay strings rather than
// being rounded.
function fromNativeSessionId(sessionId: string): string | number {
  if (!CANONICAL_INTEGER.test(sessionId)) {
    return sessionId;
  }
  const numericSessionId = Number(sessionId);
  return Number.isSafeInteger(numericSessionId) ? numericSessionId : sessionId;
}

function normalizeNumericSessionId(sessionId: number): string {
  if (sessionId === -1) {
    return '-1';
  }
  if (!Number.isFinite(sessionId) || !Number.isInteger(sessionId) || sessionId <= 0) {
    logger.warn('Invalid numeric sessionId; disabling session replay until a valid ID is set.', sessionId);
    return '-1';
  }
  if (!Number.isSafeInteger(sessionId)) {
    logger.warn(
      'Unsafe numeric sessionId may already be rounded; forwarding its current value. Pass the exact ID as a string.',
      sessionId,
    );
  }
  return String(sessionId);
}

function toNativeSessionId(sessionId: string | number): string {
  return typeof sessionId === 'number' ? normalizeNumericSessionId(sessionId) : sessionId;
}

/**
 * Configure the SDK. Call `start()` explicitly to begin collecting replays.
 * This function must be called before any other session replay operations.
 *
 * @param config - Configuration object containing API key, device ID, session ID, and other options
 * @returns Promise that resolves when initialization is complete. Native setup
 * failures are logged and do not reject the promise.
 * Invalid numeric session IDs disable recording and are logged. Positive unsafe
 * integers are logged and forwarded as their JavaScript value, which may already
 * be rounded. Pass exact large IDs as strings.
 *
 * @example
 * ```typescript
 * await init({
 *   apiKey: 'YOUR_API_KEY',
 *   deviceId: 'user-device-id',
 *   sessionId: Date.now(),
 *   sampleRate: 0.1
 * });
 * ```
 */
export async function init(config: SessionReplayConfig): Promise<void> {
  if (isInitialized) {
    logger.warn('SessionReplay is already initialized');
    return;
  }

  // TODO: this is a shallow merge — a user-supplied `privacyConfig` replaces
  // the default object wholesale. That's fine while `PrivacyConfig` only
  // carries `maskLevel`, but if it ever grows more fields a deeper merge will
  // be needed so partial user configs don't drop defaults.
  const resolvedConfig: ResolvedSessionReplayConfig = {
    ...getDefaultConfig(),
    ...normalizeConfig(config),
  };

  logger.setLogLevel(resolvedConfig.logLevel);
  logger.log(`initializing @amplitude/session-replay-react-native version: ${VERSION} with config: `, resolvedConfig);

  try {
    await NativeSessionReplay.setup(nativeConfig(resolvedConfig));
    logger.log('SessionReplay initialized');
    isInitialized = true;
    hasReportedRecordLogFailure = false;
    hasReportedTargetingFailure = false;
  } catch (error) {
    logger.error('Error initializing SessionReplay', error);
  }
}

// The legacy React Native bridge deep-freezes arguments in development.
export function copyTargetingProperties(properties: unknown): Record<string, unknown> | null {
  try {
    const copy: unknown = properties ? JSON.parse(JSON.stringify(properties)) : null;
    return copy !== null && typeof copy === 'object' && !Array.isArray(copy) ? (copy as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

async function forwardTargetingData(forward: () => Promise<void>): Promise<void> {
  if (Platform.OS !== 'android') return;
  if (!isInitialized) {
    logger.warn('SessionReplay is not initialized');
    return;
  }
  try {
    await forward();
  } catch (error) {
    if (hasReportedTargetingFailure) return;
    hasReportedTargetingFailure = true;
    try {
      logger.error('Could not forward data to Session Replay targeting.', error);
    } catch {
      // A throwing logger must not interrupt event processing.
    }
  }
}

/** Evaluates each current-session event for Android Targeted Replay Capture. */
export async function onEvent(event: Pick<Event, 'event_type' | 'event_properties'>): Promise<void> {
  await forwardTargetingData(async () => {
    const eventType = event.event_type;
    if (typeof eventType !== 'string') return;
    await NativeSessionReplay.onEvent(eventType, copyTargetingProperties(event.event_properties));
  });
}

/** Replaces Android targeting user properties. Seed them after `init()`, before setting the initial session ID. */
export async function setUserProperties(userProperties: Record<string, unknown>): Promise<void> {
  await forwardTargetingData(async () => {
    const properties = copyTargetingProperties(userProperties);
    if (properties) await NativeSessionReplay.setUserProperties(properties);
  });
}

/**
 * Call whenever the session ID changes.
 * The Session ID you pass to the SDK must match the Session ID sent as event properties to Amplitude.
 *
 * Accepts a positive integer such as `Date.now()` or an opaque string such as a
 * UUID. Invalid numeric IDs are logged and mapped to `-1`, disabling recording.
 * Positive integers beyond `Number.MAX_SAFE_INTEGER` are logged and forwarded
 * as their JavaScript value, which may already be rounded; pass exact IDs as strings.
 *
 * @param sessionId - The new session identifier
 * @returns Promise that resolves when the session ID is updated
 *
 * @example
 * ```typescript
 * await setSessionId(Date.now());
 * // or an alphanumeric session ID
 * await setSessionId('550e8400-e29b-41d4-a716-446655440000');
 * ```
 */
export async function setSessionId(sessionId: string | number): Promise<void> {
  if (!isInitialized) {
    logger.warn('SessionReplay is not initialized');
    return;
  }
  await NativeSessionReplay.setCustomSessionId(toNativeSessionId(sessionId));
}

/**
 * Update the device ID used for session replay tracking.
 * The Device ID you pass to the SDK must match the Device ID sent as event properties to Amplitude.
 *
 * @param deviceId - The device identifier string, or null to clear the device ID
 * @returns Promise that resolves when the device ID is updated
 *
 * @example
 * ```typescript
 * await setDeviceId('user-device-id');
 * // or clear device ID
 * await setDeviceId(null);
 * ```
 */
export async function setDeviceId(deviceId: string | null): Promise<void> {
  if (!isInitialized) {
    logger.warn('SessionReplay is not initialized');
    return;
  }
  await NativeSessionReplay.setDeviceId(deviceId);
}

/**
 * Get the current session identifier from the session replay SDK.
 * Resolves to a number when the active session ID is a safe integer, and to a
 * string otherwise — for example a UUID. `-1` means no session is set.
 *
 * 64-bit integers beyond `Number.MAX_SAFE_INTEGER` (2^53 - 1) resolve to their
 * string form: a JavaScript `number` is a double with 53 bits of integer
 * precision and cannot hold them exactly. A numeric string you set, such as
 * `'123'`, resolves to the number `123`.
 *
 * @returns Promise that resolves to the current session ID, or null if not initialized
 *
 * @example
 * ```typescript
 * const sessionId = await getSessionId();
 * if (sessionId !== null) {
 *   console.log('Current session ID:', sessionId);
 * }
 * ```
 */
export async function getSessionId(): Promise<string | number | null> {
  if (!isInitialized) {
    logger.warn('SessionReplay is not initialized');
    return null;
  }
  return fromNativeSessionId(await NativeSessionReplay.getCustomSessionId());
}

/**
 * Flush any pending session replay data to the server.
 * Forces immediate upload of recorded session data that may be buffered locally.
 *
 * @returns Promise that resolves when the flush operation is complete
 *
 * @example
 * ```typescript
 * // Flush data before app termination
 * await flush();
 * ```
 */
export async function flush(): Promise<void> {
  if (!isInitialized) {
    logger.warn('SessionReplay is not initialized');
    return;
  }
  await NativeSessionReplay.flush();
}

/**
 * Start session replay recording.
 * Begins capturing user interactions and screen content for replay.
 *
 * @returns Promise that resolves when recording starts
 *
 * @example
 * ```typescript
 * // Recording starts only after this explicit call.
 * await start();
 * ```
 */
export async function start(): Promise<void> {
  if (!isInitialized) {
    logger.warn('SessionReplay is not initialized');
    return;
  }
  await NativeSessionReplay.start();
}

/**
 * Stop session replay recording.
 * Ends the current recording session and processes any captured data.
 *
 * @returns Promise that resolves when recording stops
 *
 * @example
 * ```typescript
 * // Stop recording when user logs out or app goes to background
 * await stop();
 * ```
 */
export async function stop(): Promise<void> {
  if (!isInitialized) {
    logger.warn('SessionReplay is not initialized');
    return;
  }
  await NativeSessionReplay.stop();
}

/**
 * Update whether session replay collection is disabled for the current user.
 *
 * @param optOut - Whether to opt out of session replay collection
 * @returns Promise that resolves when the opt-out state is updated
 */
export async function setOptOut(optOut: boolean): Promise<void> {
  if (!isInitialized) {
    logger.warn('SessionReplay is not initialized');
    return;
  }
  await NativeSessionReplay.setOptOut(optOut);
}

/**
 * Shut down the native SDK and clear all JavaScript lifecycle state.
 * Call `init()` again before using any other session replay operation.
 *
 * @returns Promise that resolves when teardown is complete
 */
export async function teardown(): Promise<void> {
  if (!isInitialized) {
    logger.warn('SessionReplay is not initialized');
    return;
  }
  await NativeSessionReplay.teardown();
  isInitialized = false;
  logger = createSessionReplayLogger();
}

function nativeConfig(config: ResolvedSessionReplayConfig): NativeSessionReplayConfig {
  // Resolve the effective mask level here — the single source of truth for the
  // default. `normalizeConfig()` already folded the deprecated top-level
  // `maskLevel` into `privacyConfig`, but `privacyConfig.maskLevel` can still be
  // `undefined` (no user value and no baked-in default), so fall back to
  // `'medium'`. Strip `privacyConfig` from the spread because the native bridge
  // only takes a flat `maskLevel` string.
  // `quality` is validated here too; see `resolveQuality()`.
  const { privacyConfig, sessionId, quality, ...rest } = config;
  const resolvedMaskLevel: NativeSessionReplayConfig['maskLevel'] = privacyConfig.maskLevel ?? 'medium';
  return {
    ...rest,
    logLevel: rest.logLevel as NativeSessionReplayConfig['logLevel'],
    // TODO(SDKRN-15): Migrate native bridge to accept the full privacyConfig object instead of a flat maskLevel string.
    maskLevel: resolvedMaskLevel,
    quality: resolveQuality(quality),
    customSessionId: toNativeSessionId(sessionId),
  };
}

export async function privateInit(
  config: SessionReplayConfig,
  newLogger: ReturnType<typeof createSessionReplayLogger>,
): Promise<void> {
  logger = newLogger;
  return init(config);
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
    uiChangeSubscription = new NativeEventEmitter(NativeSessionReplay).addListener(
      'amplitudeSessionReplayReactNativeUiChange',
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
  return NativeSessionReplay.isRecording();
}

/**
 * Record a log entry so it appears in the replay's console panel.
 *
 * Fire-and-forget and safe to call from logging hot paths: it never throws and
 * never writes to `console`. Logs are dropped when the SDK is not initialized
 * or native replay is not recording. Log text is **not** masked, regardless of
 * `privacyConfig`; do not pass sensitive data.
 *
 * @param level - Console level, such as `'error'`, `'warn'` or `'log'`
 * @param message - Log text; include any stack trace here
 * @param timestamp - Unix time in milliseconds; defaults to `Date.now()` at call time
 *
 * @example
 * ```typescript
 * recordLog('error', `Checkout failed: ${error.message}\n${error.stack}`);
 * ```
 */
export function recordLog(level: RecordLogLevel, message: string, timestamp?: number): void {
  if (!isInitialized) {
    return;
  }
  const time = typeof timestamp === 'number' && Number.isFinite(timestamp) ? timestamp : Date.now();
  try {
    NativeSessionReplay.recordLog(String(level), String(message), time);
  } catch (error) {
    // Report once: the logger writes to console, which a console-capturing
    // caller may route back into recordLog.
    if (hasReportedRecordLogFailure) return;
    hasReportedRecordLogFailure = true;
    try {
      logger.error('recordLog failed; further failures are not reported.', error);
    } catch {
      // A throwing console override must not break the never-throws contract.
    }
  }
}
