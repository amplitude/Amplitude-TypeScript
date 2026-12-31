export {
  init,
  onEvent,
  setUserProperties,
  setSessionId,
  getSessionId,
  flush,
  start,
  stop,
  setDeviceId,
  setOptOut,
  teardown,
  addUiChangeListener,
  isRecording,
  recordLog,
} from './session-replay';
export {
  type SessionReplayConfig,
  type MaskLevel,
  type PrivacyConfig,
  type RecordLogLevel,
  type RecordLogOptions,
  type QualityProfile,
} from './session-replay-config';
export { LogLevel } from './session-replay-config';

export { AmpMaskView, type AmpMaskViewProps } from './amp-mask-view';
