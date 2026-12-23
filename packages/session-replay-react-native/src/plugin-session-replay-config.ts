import { LogLevel } from '@amplitude/analytics-types';

import { type RecordLogOptions } from './session-replay-config';

/**
 * Configuration for Session Replay React Native Plugin
 */
export interface SessionReplayPluginConfig {
  /**
   * Sample rate for session replay (0.0 to 1.0)
   * Determines what percentage of sessions will be recorded
   * @default 0
   */
  sampleRate?: number;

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
   * Whether to automatically start recording when the plugin is added
   * @default true
   */
  autoStart?: boolean;

  /**
   * Limits for logs recorded with `recordLog`. Omitted fields use the native SDK defaults.
   * @default {}
   */
  recordLogOptions?: RecordLogOptions;
}

export const getDefaultSessionReplayPluginConfig: () => Required<SessionReplayPluginConfig> = () => {
  return {
    sampleRate: 0,
    enableRemoteConfig: true,
    logLevel: LogLevel.Warn,
    autoStart: true,
    recordLogOptions: {},
  };
};
