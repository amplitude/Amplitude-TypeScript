import type { Event } from '@amplitude/analytics-types';
import { Platform } from 'react-native';
import SessionReplaySpec from './specs/NativeAmpSessionReplay';

const LINKING_ERROR =
  `The package '@amplitude/session-replay-react-native' doesn't seem to be linked. Make sure: \n\n` +
  Platform.select({ ios: "- You have run 'pod install'\n", default: '' }) +
  '- You rebuilt the app after installing the package\n' +
  '- You are not using Expo Go\n';

// JS callers use the rich, hand-written types below for full type safety; the
// codegen `Spec` is intentionally loose (`UnsafeObject`) at the native boundary.
// The spec resolves the native module via `TurboModuleRegistry.get` (both
// architectures). When the module isn't linked it resolves to null, so we fall
// back to a proxy that throws a descriptive linking error on first use rather
// than crashing app startup at import time.
export const NativeSessionReplay = (SessionReplaySpec ??
  new Proxy(
    {},
    {
      get() {
        throw new Error(LINKING_ERROR);
      },
    },
  )) as unknown as NativeSessionReplaySpec;

/**
 * Configuration interface for setting up the native iOS and Android session replay modules.
 * This interface defines all the parameters required to initialize the native session replay functionality.
 */
export interface NativeSessionReplayConfig {
  /** Your Amplitude API key for authentication and data routing */
  apiKey: string;
  /** Device identifier that matches the device ID sent with Amplitude events */
  deviceId: string | null;
  /** Whether to enable remote configuration for dynamic settings updates */
  enableRemoteConfig: boolean;
  /** Log level for native module logging (0=None, 1=Error, 2=Warn, 3=Log, 4=Debug) */
  logLevel: 0 | 1 | 2 | 3 | 4;
  /** Level of masking applied to sensitive content in recordings */
  maskLevel: 'light' | 'medium' | 'conservative';
  /**
   * Capture quality profile. Always sent, defaulting to `'high'`.
   * iOS maps it to `QualityProfile`; Android ignores it.
   */
  quality: 'low' | 'medium' | 'high' | 'auto';
  /** Whether the user has opted out of session replay recording */
  optOut: boolean;
  /** Sample rate for session replay (0.0 to 1.0) determining recording frequency */
  sampleRate: number;
  /** Amplitude server zone for data routing ('US' or 'EU') */
  serverZone: 'US' | 'EU';
  /**
   * Alphanumeric session identifier — the only session id the native layer
   * tracks. Always sent: the public `sessionId` in its string form, defaulting
   * to `"-1"` when no session is set.
   */
  customSessionId: string;
  /** Limits for `recordLog`; omitted fields use the native SDK defaults. */
  recordLogOptions: { logCountThreshold?: number; maxMessageLength?: number };
}

/**
 * Interface defining the native session replay module specification.
 * This interface provides the contract for communication between JavaScript and
 * the native iOS/Android session replay modules through React Native's bridge.
 *
 * Lifecycle and recording-state queries return Promises; event subscription hooks are synchronous.
 */
export interface NativeSessionReplaySpec {
  /** Whether native replay is recording and providing UI change signals. */
  isRecording(): Promise<boolean>;
  /** NativeEventEmitter subscription hooks. */
  addListener(eventName: string): void;
  removeListeners(count: number): void;

  /**
   * Flushes any pending session replay data to the server.
   * Forces immediate upload of recorded session data that may be buffered locally.
   */
  flush(): Promise<void>;

  /**
   * Updates the device identifier used for session replay tracking.
   * @param deviceId - The device identifier string, or null to clear the device ID
   * @note OLD ARCH: combine those into one method to avoid bridge overhead
   */
  setDeviceId(deviceId: string | null): Promise<void>;

  /**
   * Updates the alphanumeric session identifier used for session replay tracking.
   * This is the only native session-id setter; the public `setSessionId` maps
   * onto it (as a string) in the JS layer.
   * @param customSessionId - The custom session identifier string
   */
  setCustomSessionId(customSessionId: string): Promise<void>;

  /**
   * Retrieves the current alphanumeric session identifier from the native module.
   * @returns Promise resolving to the active custom session ID
   */
  getCustomSessionId(): Promise<string>;

  /**
   * Updates whether session replay collection is disabled for the current user.
   * @param optOut - Whether to opt out of session replay collection
   */
  setOptOut(optOut: boolean): Promise<void>;

  /**
   * Initializes the native session replay module with the provided configuration.
   * This method must be called before any other session replay operations.
   * @param config - Configuration object containing all necessary parameters for setup
   */
  setup(config: NativeSessionReplayConfig): Promise<void>;

  onEvent(eventType: string, eventProperties: NonNullable<Event['event_properties']> | null): Promise<void>;
  setUserProperties(userProperties: Record<string, unknown>): Promise<void>;

  /**
   * Starts session replay recording.
   * Begins capturing user interactions and screen content for replay.
   */
  start(): Promise<void>;

  /**
   * Stops session replay recording.
   * Ends the current recording session and processes any captured data.
   */
  stop(): Promise<void>;

  /**
   * Shuts down the native session replay instance and releases its resources.
   */
  teardown(): Promise<void>;

  /**
   * Records a console log entry in the replay. Fire-and-forget; native drops it when not recording.
   * @param timestamp - Unix time in milliseconds
   */
  recordLog(level: string, message: string, timestamp: number): void;
}
