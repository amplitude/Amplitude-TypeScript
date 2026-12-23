import { LogLevel } from '@amplitude/analytics-core';

/**
 * Masking levels for sensitive content in session replay.
 *
 * Declared as a string-literal union (rather than an `enum`) to match the
 * Session Replay browser SDK and avoid the const-enum inlining pitfalls of
 * string enums under aggressive compilers. Kept structurally identical to the
 * standalone `@amplitude/session-replay-react-native` SDK's `MaskLevel` so the
 * two packages stay in lockstep without coupling the plugin's runtime to the
 * standalone native module.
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
 * Kept identical to the standalone SDK's `QualityProfile`.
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
 * Configuration for the Session Replay React Native plugin.
 *
 * Unlike the standalone `@amplitude/session-replay-react-native` SDK, the
 * plugin auto-sources `apiKey`, `deviceId`, `sessionId`, and `serverZone`
 * from the analytics client's `ReactNativeConfig` at `setup()` time, so
 * those fields are intentionally absent from the public plugin config.
 * The plugin also never shipped a deprecated top-level `maskLevel`, so no
 * input-boundary normalization (and no `SessionReplayConfigInternal` alias)
 * is needed here.
 */
export interface SessionReplayConfig {
  /**
   * Whether to automatically start recording when the plugin is added
   * @default true
   */
  autoStart?: boolean;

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
   * Sample rate for session replay (0.0 to 1.0)
   * Determines what percentage of sessions will be recorded
   * @default 0
   */
  sampleRate?: number;

  /**
   * Limits for logs recorded with `recordLog`. Omitted fields use the native SDK defaults.
   * @default {}
   */
  recordLogOptions?: RecordLogOptions;
}

export const getDefaultConfig: () => Required<SessionReplayConfig> = () => {
  return {
    autoStart: true,
    enableRemoteConfig: true,
    logLevel: LogLevel.Warn,
    // Intentionally left without a `maskLevel`: the effective default
    // (`'medium'`) is resolved once at the native boundary in `setup()`.
    // Baking it in here would make a partial user `privacyConfig` (e.g. `{}`)
    // unable to fall through to the `?? 'medium'` resolution.
    privacyConfig: {},
    quality: DEFAULT_QUALITY,
    sampleRate: 0,
    // Native SDKs own the defaults; only user-supplied limits cross the bridge.
    recordLogOptions: {},
  };
};
export { LogLevel };
