import type { SemanticAnalyticsContext, SemanticCaptureOptions } from '../semantic-types';
import { Config, ILogger, Logger, FetchTransport, LogLevel } from '@amplitude/analytics-core';
import {
  DEFAULT_FLUSH_MAX_INTERVAL_MS,
  DEFAULT_FLUSH_MIN_INTERVAL_MS,
  DEFAULT_PERFORMANCE_CONFIG,
  DEFAULT_SAMPLE_RATE,
  DEFAULT_SERVER_ZONE,
  DEFAULT_URL_CHANGE_POLLING_INTERVAL,
  MAX_INTERVAL,
  MIN_INTERVAL,
  UNMASK_TEXT_CLASS,
} from '../constants';
import { SessionReplayOptions, StoreType } from '../typings/session-replay';
import {
  SessionReplayLocalConfig as ISessionReplayLocalConfig,
  CrossOriginIframesConfig,
  FlushIntervalConfig,
  InteractionConfig,
  CanvasDataURLOptions,
  CanvasRecordConfig,
  PrivacyConfig,
  SessionReplayPerformanceConfig,
  SessionReplayVersion,
  SessionReplaySendEventsHandler,
  SessionReplayFetchConfigHandler,
  AnalyticsSessionExpiry,
} from './types';
import { SafeLoggerProvider } from '../logger';
import { validateUGCFilterRules } from '../helpers';

export const getDefaultConfig = () => ({
  flushMaxRetries: 2,
  logLevel: LogLevel.Warn,
  loggerProvider: new Logger(),
  transportProvider: new FetchTransport(),
});

export class SessionReplayLocalConfig extends Config implements ISessionReplayLocalConfig {
  apiKey: string;
  sampleRate: number;
  privacyConfig?: PrivacyConfig;
  semanticCapture?: SemanticCaptureOptions;
  semanticAnalyticsContext?: SemanticAnalyticsContext;
  interactionConfig?: InteractionConfig;
  debugMode?: boolean;
  configServerUrl?: string;
  trackServerUrl?: string;
  shouldInlineStylesheet?: boolean;
  inlineImages?: boolean;
  canvas?: CanvasRecordConfig;
  version?: SessionReplayVersion;
  storeType: StoreType;
  performanceConfig?: SessionReplayPerformanceConfig;
  useWebWorker?: boolean;
  enableTransportCompression?: boolean;
  sendTimeoutMs?: number;
  applyBackgroundColorToBlockedElements?: boolean;
  enableUrlChangePolling?: boolean;
  urlChangePollingInterval?: number;
  captureDocumentTitle?: boolean;
  captureAdoptedStyleSheets?: boolean;
  crossOriginIframes?: CrossOriginIframesConfig;
  fullSnapshotIntervalMs?: number;
  flushIntervalConfig?: FlushIntervalConfig;
  eagerFullSnapshotSend?: boolean;
  captureFullSnapshotOnFocus?: boolean;
  maxPersistedEventsSizeBytes?: number;
  maxSingleEventSizeBytes?: number;
  handleSendEvents?: SessionReplaySendEventsHandler;
  handleFetchConfig?: SessionReplayFetchConfigHandler;
  analyticsSessionExpiry?: AnalyticsSessionExpiry;

  constructor(apiKey: string, options: SessionReplayOptions) {
    const defaultConfig = getDefaultConfig();
    super({
      transportProvider: defaultConfig.transportProvider,
      loggerProvider: new SafeLoggerProvider(options.loggerProvider || defaultConfig.loggerProvider),
      ...options,
      apiKey,
    });
    this.flushMaxRetries =
      options.flushMaxRetries !== undefined && options.flushMaxRetries <= defaultConfig.flushMaxRetries
        ? options.flushMaxRetries
        : defaultConfig.flushMaxRetries;

    this.apiKey = apiKey;
    this.sampleRate = options.sampleRate || DEFAULT_SAMPLE_RATE;
    this.semanticCapture = options.semanticCapture;
    this.semanticAnalyticsContext = options.semanticAnalyticsContext;
    this.serverZone = options.serverZone || DEFAULT_SERVER_ZONE;
    this.configServerUrl = options.configServerUrl;
    this.trackServerUrl = options.trackServerUrl;
    this.shouldInlineStylesheet = options.shouldInlineStylesheet;
    this.inlineImages = options.inlineImages;
    this.canvas = sanitizeCanvasConfig(options.canvas, this.loggerProvider);
    this.version = options.version;
    this.performanceConfig = options.performanceConfig || DEFAULT_PERFORMANCE_CONFIG;
    this.storeType = options.storeType ?? 'memory';
    this.applyBackgroundColorToBlockedElements = options.applyBackgroundColorToBlockedElements ?? false;
    this.enableUrlChangePolling = options.enableUrlChangePolling ?? false;
    this.urlChangePollingInterval = options.urlChangePollingInterval ?? DEFAULT_URL_CHANGE_POLLING_INTERVAL;
    this.captureDocumentTitle = options.captureDocumentTitle ?? false;
    if (options.fullSnapshotIntervalMs !== undefined) {
      this.fullSnapshotIntervalMs = options.fullSnapshotIntervalMs;
    }
    if (options.eagerFullSnapshotSend !== undefined) {
      this.eagerFullSnapshotSend = options.eagerFullSnapshotSend;
    }
    // Defaults to false: the on-focus full
    // snapshot is off unless the consumer explicitly opts in. A focus that arrives from
    // another visible window still takes one checkout, including a return from a window
    // switch that started while an iframe in this page was focused. Same-page iframe
    // focus does not.
    this.captureFullSnapshotOnFocus = options.captureFullSnapshotOnFocus ?? false;
    if (options.maxPersistedEventsSizeBytes !== undefined) {
      this.maxPersistedEventsSizeBytes = sanitizeByteSize(
        options.maxPersistedEventsSizeBytes,
        MIN_EVENT_BYTE_SIZE,
        MAX_PERSISTED_EVENTS_SIZE_CEILING,
        'maxPersistedEventsSizeBytes',
        this.loggerProvider,
      );
    }
    if (options.maxSingleEventSizeBytes !== undefined) {
      this.maxSingleEventSizeBytes = sanitizeByteSize(
        options.maxSingleEventSizeBytes,
        MIN_EVENT_BYTE_SIZE,
        MAX_SINGLE_EVENT_SIZE_CEILING,
        'maxSingleEventSizeBytes',
        this.loggerProvider,
      );
    }

    // Auto-include .amp-unmask as a default unmaskSelector entry so it works
    // symmetrically with amp-mask/amp-block without requiring explicit config (SR-2945).
    this.privacyConfig = {
      ...(options.privacyConfig ?? {}),
      unmaskSelector: Array.from(new Set([`.${UNMASK_TEXT_CLASS}`, ...(options.privacyConfig?.unmaskSelector ?? [])])),
    };
    if (options.interactionConfig) {
      this.interactionConfig = options.interactionConfig;

      // validate ugcFilterRules, throw error if invalid - throw error at the beginning of the config
      if (this.interactionConfig.ugcFilterRules) {
        validateUGCFilterRules(this.interactionConfig.ugcFilterRules);
      }
    }
    if (options.debugMode) {
      this.debugMode = options.debugMode;
    }
    // Support both new useWebWorker and legacy experimental.useWebWorker for backwards
    // compatibility. Defaults to true per the validated amp-on-amp perf config (SR-4646):
    // compression runs off the main thread unless the consumer explicitly sets either flag
    // to false. The top-level option wins over the legacy experimental one when both are set.
    const legacyOptions = options as { experimental?: { useWebWorker?: boolean } };
    this.useWebWorker = options.useWebWorker ?? legacyOptions.experimental?.useWebWorker ?? true;
    this.enableTransportCompression = options.enableTransportCompression ?? true;
    // Pass through undefined so the track destination applies its SEND_TIMEOUT_MS default;
    // an explicit 0 is preserved (disables the timeout).
    this.sendTimeoutMs = options.sendTimeoutMs;
    this.captureAdoptedStyleSheets = options.captureAdoptedStyleSheets ?? true;
    if (options.crossOriginIframes) {
      this.crossOriginIframes = options.crossOriginIframes;
    }
    if (options.flushIntervalConfig) {
      this.flushIntervalConfig = sanitizeFlushIntervalConfig(options.flushIntervalConfig, this.loggerProvider);
    } else {
      // Default to the validated amp-on-amp perf config (SR-4646). The values are known-valid
      // (min <= max, both above the floor), so no sanitization is required.
      this.flushIntervalConfig = {
        minIntervalMs: DEFAULT_FLUSH_MIN_INTERVAL_MS,
        maxIntervalMs: DEFAULT_FLUSH_MAX_INTERVAL_MS,
      };
    }
    const httpClient = options.httpClient;
    this.handleSendEvents =
      options.handleSendEvents ??
      (httpClient ? ({ url, ...requestOptions }) => httpClient.send(url, requestOptions) : undefined);
    this.handleFetchConfig =
      options.handleFetchConfig ??
      (httpClient ? ({ url, ...requestOptions }) => httpClient.send(url, requestOptions) : undefined);
    this.analyticsSessionExpiry = options.analyticsSessionExpiry;
  }
}

// 100ms floor avoids degenerate configs (0/negative) that would split on every event.
// Customers wanting fewer requests should be raising the value, not lowering it; the floor
// is just a defensive guard against typos and unsigned-int rollovers.
const MIN_FLUSH_INTERVAL_FLOOR_MS = 100;

// Shared 1 KB floor for the byte-size overrides — small enough to exercise splitting/drops
// while debugging, large enough to avoid a 0/negative config that splits on every event.
const MIN_EVENT_BYTE_SIZE = 1_000;
// Batch cap ceiling: stay under the SR ingest service's 10 MB decompressed split threshold
// (above which the server splits the batch itself) with headroom for the request wrapper.
const MAX_PERSISTED_EVENTS_SIZE_CEILING = 8_000_000;
// Single-event ceiling: the server rejects a single event above ~10 MB, so never allow an
// override to exceed that.
const MAX_SINGLE_EVENT_SIZE_CEILING = 10_000_000;

// Defensive bounds for the byte-size overrides. Non-finite inputs are ignored (fall back to
// the SDK default); out-of-range values are clamped and logged so a typo can't silently
// disable splitting or push past the server's limits.
function sanitizeByteSize(
  raw: number,
  min: number,
  max: number,
  name: string,
  loggerProvider: ILogger,
): number | undefined {
  if (!Number.isFinite(raw)) {
    loggerProvider.warn(`${name} value is not a finite number (got ${String(raw)}); ignoring.`);
    return undefined;
  }
  if (raw < min) {
    loggerProvider.warn(`${name} ${raw} is below floor ${min}; clamping.`);
    return min;
  }
  if (raw > max) {
    loggerProvider.warn(`${name} ${raw} exceeds ceiling ${max}; clamping.`);
    return max;
  }
  return raw;
}

const MIN_CANVAS_SAMPLING_FPS = 1;
const MAX_CANVAS_SAMPLING_FPS = 60;

// rrweb only records canvas when `recordCanvas` is true. Sampling and image encoding are
// forwarded alongside that flag; they have no effect while recording is off, so warn instead
// of silently dropping them from the stored config.
function sanitizeCanvasConfig(
  raw: CanvasRecordConfig | undefined,
  loggerProvider: ILogger,
): CanvasRecordConfig | undefined {
  if (raw === undefined) {
    return undefined;
  }
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) {
    loggerProvider.warn(`canvas config is not an object (got ${String(raw)}); ignoring.`);
    return undefined;
  }

  const sanitized: CanvasRecordConfig = {};
  if (raw.enabled !== undefined) {
    sanitized.enabled = Boolean(raw.enabled);
  }

  if (raw.sampling !== undefined) {
    if (raw.sampling === 'all') {
      sanitized.sampling = 'all';
    } else if (typeof raw.sampling === 'number' && Number.isFinite(raw.sampling)) {
      if (raw.sampling < MIN_CANVAS_SAMPLING_FPS || raw.sampling > MAX_CANVAS_SAMPLING_FPS) {
        const clamped = Math.min(MAX_CANVAS_SAMPLING_FPS, Math.max(MIN_CANVAS_SAMPLING_FPS, raw.sampling));
        loggerProvider.warn(`canvas.sampling ${raw.sampling} is outside 1–60; clamping to ${clamped}.`);
        sanitized.sampling = clamped;
      } else {
        sanitized.sampling = raw.sampling;
      }
    } else {
      loggerProvider.warn(
        `canvas.sampling must be 'all' or a number from 1 to 60 (got ${String(raw.sampling)}); ignoring.`,
      );
    }
  }

  if (raw.dataURLOptions !== undefined) {
    const dataURLOptions = sanitizeCanvasDataURLOptions(raw.dataURLOptions, loggerProvider);
    if (dataURLOptions) {
      sanitized.dataURLOptions = dataURLOptions;
    }
  }

  if ((sanitized.sampling !== undefined || sanitized.dataURLOptions) && sanitized.enabled !== true) {
    loggerProvider.warn(
      'canvas.sampling and canvas.dataURLOptions apply only when canvas.enabled is true; canvas recording stays off.',
    );
  }

  return sanitized;
}

function sanitizeCanvasDataURLOptions(
  raw: CanvasDataURLOptions,
  loggerProvider: ILogger,
): CanvasDataURLOptions | undefined {
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) {
    loggerProvider.warn('canvas.dataURLOptions is not an object; ignoring.');
    return undefined;
  }

  const dataURLOptions: CanvasDataURLOptions = {};
  if (raw.type !== undefined) {
    if (typeof raw.type === 'string' && raw.type.length > 0) {
      dataURLOptions.type = raw.type;
    } else {
      loggerProvider.warn('canvas.dataURLOptions.type is not a non-empty string; ignoring.');
    }
  }
  if (raw.quality !== undefined) {
    if (typeof raw.quality === 'number' && Number.isFinite(raw.quality)) {
      if (raw.quality < 0 || raw.quality > 1) {
        const clamped = Math.min(1, Math.max(0, raw.quality));
        loggerProvider.warn(`canvas.dataURLOptions.quality ${raw.quality} is outside 0–1; clamping to ${clamped}.`);
        dataURLOptions.quality = clamped;
      } else {
        dataURLOptions.quality = raw.quality;
      }
    } else {
      loggerProvider.warn('canvas.dataURLOptions.quality is not a finite number; ignoring.');
    }
  }

  return dataURLOptions.type !== undefined || dataURLOptions.quality !== undefined ? dataURLOptions : undefined;
}

function sanitizeFlushIntervalConfig(raw: FlushIntervalConfig, loggerProvider: ILogger): FlushIntervalConfig {
  const sanitized: FlushIntervalConfig = {};
  if (raw.minIntervalMs !== undefined) {
    if (!Number.isFinite(raw.minIntervalMs) || raw.minIntervalMs < MIN_FLUSH_INTERVAL_FLOOR_MS) {
      loggerProvider.warn(
        `flushIntervalConfig.minIntervalMs ${raw.minIntervalMs} is below floor ${MIN_FLUSH_INTERVAL_FLOOR_MS}ms; clamping.`,
      );
      sanitized.minIntervalMs = MIN_FLUSH_INTERVAL_FLOOR_MS;
    } else {
      sanitized.minIntervalMs = raw.minIntervalMs;
    }
  }
  if (raw.maxIntervalMs !== undefined) {
    // Unlike min, `Infinity` is a meaningful value here: it means "no upper bound on interval
    // growth" (Math.min(Infinity, x) === x in BaseEventsStore.shouldSplitEventsList). Reject
    // only NaN and sub-floor values; pass Infinity through.
    if (Number.isNaN(raw.maxIntervalMs) || raw.maxIntervalMs < MIN_FLUSH_INTERVAL_FLOOR_MS) {
      loggerProvider.warn(
        `flushIntervalConfig.maxIntervalMs ${raw.maxIntervalMs} is below floor ${MIN_FLUSH_INTERVAL_FLOOR_MS}ms; clamping.`,
      );
      sanitized.maxIntervalMs = MIN_FLUSH_INTERVAL_FLOOR_MS;
    } else {
      sanitized.maxIntervalMs = raw.maxIntervalMs;
    }
  }
  // Cross-validate against the SDK's effective defaults so that a partial config (only one of
  // {minIntervalMs, maxIntervalMs}) doesn't get silently clamped by the unspecified default.
  // Concrete failure mode without this: customer sets only `minIntervalMs: 30_000`, the store's
  // `maxInterval` falls back to `MAX_INTERVAL = 10_000`, and `shouldSplitEventsList` then
  // caps the effective interval at 10s — silently negating the customer's tune-up.
  // The user-supplied value always wins; we fill in the other side to match.
  if (sanitized.minIntervalMs !== undefined || sanitized.maxIntervalMs !== undefined) {
    const effectiveMin = sanitized.minIntervalMs ?? MIN_INTERVAL;
    const effectiveMax = sanitized.maxIntervalMs ?? MAX_INTERVAL;
    if (effectiveMax < effectiveMin) {
      if (sanitized.maxIntervalMs === undefined) {
        loggerProvider.warn(
          `flushIntervalConfig.minIntervalMs (${effectiveMin}) exceeds the default maxIntervalMs (${MAX_INTERVAL}); raising max to match min.`,
        );
        sanitized.maxIntervalMs = effectiveMin;
      } else if (sanitized.minIntervalMs === undefined) {
        loggerProvider.warn(
          `flushIntervalConfig.maxIntervalMs (${effectiveMax}) is below the default minIntervalMs (${MIN_INTERVAL}); lowering min to match max.`,
        );
        sanitized.minIntervalMs = effectiveMax;
      } else {
        loggerProvider.warn(
          `flushIntervalConfig.maxIntervalMs (${sanitized.maxIntervalMs}) is less than minIntervalMs (${sanitized.minIntervalMs}); raising max to match min.`,
        );
        sanitized.maxIntervalMs = sanitized.minIntervalMs;
      }
    }
  }
  return sanitized;
}
