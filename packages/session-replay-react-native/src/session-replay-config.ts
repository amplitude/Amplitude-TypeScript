import { LogLevel } from '@amplitude/analytics-types';

/**
 * Masking levels for sensitive content in session replay.
 *
 * Declared as a string-literal union (rather than an `enum`) to match the
 * Session Replay browser SDK and avoid the const-enum inlining pitfalls of
 * string enums under aggressive compilers.
 *
 * - `light`: mask only inputs that are always sensitive (password, etc.).
 * - `medium`: mask all `<TextInput>` fields.
 * - `conservative`: mask all `<TextInput>` fields and all `<Text>` content.
 */
export type MaskLevel = 'light' | 'medium' | 'conservative';

export interface PrivacyConfig {
  maskLevel?: MaskLevel;
}

/**
 * Console level shown in the replay's console panel. `'error'`, `'warn'` and
 * `'log'` are the common levels; any other string (for example `'info'` or
 * `'debug'`) is forwarded as-is.
 */
export type RecordLogLevel = 'error' | 'warn' | 'log' | (string & Record<never, never>);

/**
 * Limits applied by the native SDK to logs passed to `recordLog`.
 */
export interface RecordLogOptions {
  /**
   * Maximum number of logs recorded per session.
   * @default 1000 (native SDK default)
   */
  logCountThreshold?: number;

  /**
   * Maximum message length in characters; longer messages are truncated.
   * @default 2000 (native SDK default)
   */
  maxMessageLength?: number;
}

/**
 * Capture quality profile for session replay. **iOS only**: Android ignores
 * this option.
 *
 * Lower profiles capture fewer frames per second and smaller, more compressed
 * images, which uses less memory and CPU at the cost of replay fidelity.
 *
 * - `high`: 10 fps, full-resolution images (max 1920px). The default.
 * - `medium`: 4 fps, images scaled to 75% (max 1280px).
 * - `low`: 1 fps, images scaled to 50% (max 720px).
 * - `auto`: pick a profile from the device model: `high` on A17-class devices
 *   and newer, `medium` on A15/A16-class devices, `low` on older devices.
 *   Simulators and unrecognized devices resolve to `high`.
 */
export type QualityProfile = 'low' | 'medium' | 'high' | 'auto';

/** Capture quality used when `quality` is not set, or is set to an unknown value. */
export const DEFAULT_QUALITY: QualityProfile = 'high';

/**
 * Configuration for Session Replay React Native SDK
 */
export interface SessionReplayConfig {
  /**
   * Your Amplitude API key
   * @required
   */
  apiKey: string;

  /**
   * Device identifier that matches the device ID sent with Amplitude events
   * Must match the Device ID passed as event properties to Amplitude
   * @default null
   */
  deviceId?: string | null;

  /**
   * Whether to enable remote configuration
   * @default true
   */
  enableRemoteConfig?: boolean;

  /**
   * Log level for the SDK
   * @default LogLevel.Warn
   */
  logLevel?: LogLevel;

  /**
   * Level of masking applied to sensitive content
   * @default 'medium'
   * @deprecated Use `privacyConfig.maskLevel` instead.
   */
  maskLevel?: MaskLevel;

  /**
   * Privacy configuration for session replay.
   * When `maskLevel` is omitted it resolves to `'medium'` at the native boundary.
   * @default {}
   */
  privacyConfig?: PrivacyConfig;

  /**
   * Capture quality profile. **iOS only**; ignored on Android.
   * Use `'auto'` or `'low'` to reduce memory and CPU use on older iPhones.
   * When omitted it resolves to `'high'` at the native boundary.
   * @default 'high'
   * @see QualityProfile
   */
  quality?: QualityProfile;

  /**
   * Whether to opt out of session replay collection
   * @default false
   */
  optOut?: boolean;

  /**
   * Sample rate for session replay (0.0 to 1.0)
   * Determines what percentage of sessions will be recorded
   * @default 0
   */
  sampleRate?: number;

  /**
   * Server zone for data processing
   * @default 'US'
   * @review: Verify EU server zone compliance and data residency requirements
   */
  serverZone?: 'EU' | 'US';

  /**
   * Session identifier that matches the session ID sent with Amplitude events.
   * Must match the Session ID passed as event properties to Amplitude.
   * Accepts a positive integer such as `Date.now()` or an opaque string such as
   * a UUID. Invalid numeric IDs disable recording; pass exact large IDs as strings.
   * @default -1
   */
  sessionId?: string | number;

  /**
   * Limits for logs recorded with `recordLog`. Omitted fields use the native SDK defaults.
   * @default {}
   */
  recordLogOptions?: RecordLogOptions;
}

/**
 * Internal config shape used by the SDK after the public `SessionReplayConfig`
 * is normalized at the input boundary. The deprecated top-level `maskLevel` is
 * folded into `privacyConfig` by `normalizeConfig`, so nothing past that point
 * needs to know the deprecated field ever existed.
 *
 * Not exported from `index.tsx` on purpose — this is an implementation detail
 * of the session replay module.
 */
export type SessionReplayConfigInternal = Omit<SessionReplayConfig, 'maskLevel'>;

export const getDefaultConfig: () => Required<Omit<SessionReplayConfigInternal, 'apiKey'>> = () => {
  return {
    deviceId: null,
    enableRemoteConfig: true,
    logLevel: LogLevel.Warn,
    optOut: false,
    // Intentionally left without a `maskLevel`: the effective default
    // (`'medium'`) is resolved once at the native boundary in `nativeConfig()`.
    // Baking it in here would make the deprecated top-level `maskLevel`
    // unreachable through the `?? 'medium'` fallback (silent privacy downgrade).
    privacyConfig: {},
    quality: DEFAULT_QUALITY,
    sampleRate: 0,
    serverZone: 'US',
    sessionId: -1,
    // Native SDKs own the defaults; only user-supplied limits cross the bridge.
    recordLogOptions: {},
  };
};
export { LogLevel };
