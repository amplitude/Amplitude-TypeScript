export { autocapturePlugin as plugin, autocapturePlugin } from './autocapture-plugin';
export { frustrationPlugin } from './frustration-plugin';
export { performancePlugin } from './performance-plugin';
export { Action, ActionData, Message, enableVisualTagging } from './libs/messenger';
export { DataExtractor } from './data-extractor';

// Capture rules: what autocapture tracks and how it reads remote config. The default allowlists are exported by
// `@amplitude/analytics-core`. These are public API: changing their behavior or signatures is a breaking change.
export { getClosestElement, isUntrackedInputType, isUrlAllowed } from './helpers';
export { getElementSelectorRemoteConfig } from './element-selector-remote-config';
export { shadowModeFromConfig } from './shadow-mode';
export type { ShadowMode } from './shadow-mode';
