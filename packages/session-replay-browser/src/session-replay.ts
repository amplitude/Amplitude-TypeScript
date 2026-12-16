import { ReplaySemanticAdapter } from './semantic';
import { getSemanticIdentity } from './semantic-identity';
import {
  createPrivacyRecorderOptions,
  getBlockSelectors,
  getMaskTextSelectors,
} from '@amplitude/session-replay-dom-privacy';
import {
  getAnalyticsConnector,
  getGlobalScope,
  ILogger,
  Logger,
  LogLevel,
  returnWrapper,
  SpecialEventType,
  generateHashCode,
  getOrCreateWindowMessenger,
  enableBackgroundCapture,
  AMPLITUDE_ORIGINS_MAP,
} from '@amplitude/analytics-core';

// Import only specific types to avoid pulling in the entire rrweb-types package
import { eventWithTime, EventType as RRWebEventType, scrollCallback } from '@amplitude/rrweb-types';
import { createSessionReplayJoinedConfigGenerator } from './config/joined-config';
import {
  LoggingConfig,
  SessionReplayJoinedConfig,
  SessionReplayJoinedConfigGenerator,
  SessionReplayLocalConfig,
  SessionReplayMetadata,
  SessionReplayRemoteConfig,
} from './config/types';
import {
  CustomRRwebEvent,
  DEFAULT_SESSION_REPLAY_PROPERTY,
  INTERACTION_MAX_INTERVAL,
  INTERACTION_MIN_INTERVAL,
  SESSION_REPLAY_DEBUG_PROPERTY,
  SESSION_REPLAY_EU_URL,
  SESSION_REPLAY_SERVER_URL,
  SESSION_REPLAY_STAGING_URL,
} from './constants';
import { getServerUrl, getDebugConfig, getPageUrl, getStorageSize, getCurrentUrl } from './helpers';
import { EventCompressor } from './events/event-compressor';
import { createEventsManager, EventsManagerWithBeacon, SendDecision } from './events/events-manager';
import { MultiEventManager } from './events/multi-manager';
import { clickBatcher, ClickHandler, clickNonBatcher } from './hooks/click';
import { ScrollWatcher } from './hooks/scroll';
import { SessionIdentifiers } from './identifiers';
import { SafeLoggerProvider } from './logger';
import {
  getOrInitReplayStartTime,
  getReplayStartTime,
  pruneStaleReplayStartTimes,
  removeReplayStartTime,
  setReplayStartTime,
} from './replay-start-time-store';
import { evaluateTargetingAndStore } from './targeting/targeting-manager';
import {
  AmplitudeSessionReplay,
  SessionReplayEventsManager as AmplitudeSessionReplayEventsManager,
  DebugInfo,
  EventsManagerWithType,
  EventType,
  SessionIdentifiers as ISessionIdentifiers,
  SessionReplayOptions,
  SessionReplayTargetingInput,
} from './typings/session-replay';
import { isSessionInSample } from './sampling';
import { VERSION } from './version';

// Import only the type for NetworkRequestEvent to keep type safety
import type { NetworkObservers, NetworkRequestEvent } from './observers';
import { createUrlTrackingPlugin, subscribeToUrlChanges } from './plugins/url-tracking-plugin';
import type { RecordFunction } from './utils/rrweb';
import { isInIframe, CrossOriginIframeCoordinator, listenForParentSignals } from './cross-origin-iframes';
import { WindowFocusTracker } from './window-focus';

type PageLeaveFn = (e: PageTransitionEvent | Event) => void;

// A late batch can only belong to a recent session; older verdicts are never consulted.
const MAX_PAST_SESSION_GATE_VERDICTS = 10;

export class SessionReplay implements AmplitudeSessionReplay {
  name = '@amplitude/session-replay-browser';
  config: SessionReplayJoinedConfig | undefined;
  joinedConfigGenerator: SessionReplayJoinedConfigGenerator | undefined;
  identifiers: ISessionIdentifiers | undefined;
  eventsManager?: AmplitudeSessionReplayEventsManager<'replay' | 'interaction', string>;
  loggerProvider: ILogger;
  recordCancelCallback: ReturnType<RecordFunction> | null = null;
  eventCount = 0;
  eventCompressor: EventCompressor | undefined;
  sessionTargetingMatch = false;
  private lastTargetingParams?: SessionReplayTargetingInput;
  private lastShouldRecordDecision?: boolean;

  // Public on purpose. `pageLeaveFns` is iterated by `pageLeaveListener`,
  // `rrwebEventManager` is dereferenced in `asyncSetSessionId` to drop the beacon buffer
  // at a session boundary, and `sessionStartTime` drives `isBelowMinSessionDuration()`.
  // Tests also stub/inspect these — privatizing them would break both production callers
  // and the gate's test coverage.
  pageLeaveFns: PageLeaveFn[] = [];
  sessionStartTime: number | undefined;
  rrwebEventManager: EventsManagerWithBeacon<'replay'> | undefined;
  /**
   * Count of sendEvents() calls suppressed by the min-session-duration gate for the
   * current session. Drives the REPLAY_GATE_DECISION rrweb event on first send-after-pass.
   */
  private suppressedSendCount = 0;
  /** True once REPLAY_GATE_DECISION has been emitted for the current session. */
  private hasEmittedGateDecision = false;
  /**
   * Final min-session-duration verdicts (passed or not) for sessions that are no longer
   * current, recorded at the session change. Late batches for those sessions, e.g. from a
   * compression-worker callback, are judged by their own session's verdict rather than the
   * current session's gate. Keyed by String(sessionId); capped to the most recent few.
   */
  private pastSessionGateVerdicts = new Map<string, boolean>();
  private scrollHook?: scrollCallback;
  private clickHandler?: ClickHandler;
  private networkObservers?: NetworkObservers;
  private metadata: SessionReplayMetadata | undefined;

  // Cache the dynamically imported record function
  private recordFunction: RecordFunction | null = null;
  private semanticAdapter?: ReplaySemanticAdapter;
  private recordEventsInFlight = false;
  /**
   * The restored session id that `initialize()` found expired. Every path into
   * `_recordEvents()` (focus, visibility, targeting, `start()`) skips recording while
   * it is still the current session and still expired. A new session id from
   * `setSessionId()` ends the wait, independent of when Analytics updates lastEventTime.
   */
  private expiredSessionIdOnLoad?: string | number;
  /**
   * When false, capture is paused by a customer `stop()` (or `shutdown()`) call.
   * Focus/targeting/session-change paths still invoke `recordEvents()`, but
   * `getShouldRecord()` will refuse to start rrweb until `start()` or a new `init()`.
   */
  private recordingEnabled = true;
  /**
   * Bumped by `stop()` / `shutdown()` so an in-flight `_recordEvents()` that already
   * passed `getShouldRecord()` cannot start rrweb after capture was paused.
   */
  private recordingGeneration = 0;
  /**
   * Set by customer `start()` so coordinated child iframes self-start instead of
   * waiting for a parent signal that may never be resent. Kept until recording
   * actually starts so a gated `start()` (targeting, sampling, remote capture)
   * still self-starts when those gates later pass.
   */
  private startChildRecordingOnSetup = false;
  private pendingEmitEvents: Array<{ event: eventWithTime; sessionId: string | number }> = [];
  /**
   * Tab hide/blur uploads are deferred by one macrotask. `visibilitychange` (hidden)
   * fires before `pagehide`, and the default memory store clears the beacon buffer
   * as soon as `sendEvents` resolves. If that happens first, the page-leave beacon
   * is empty and the fetch it raced is cancelled on unload.
   */
  private hiddenFlushTimer: ReturnType<typeof setTimeout> | undefined;
  private windowFocus = new WindowFocusTracker();

  /** Current page URL, kept in sync with SPA navigations for URL-based masking */
  private currentPageUrl = '';

  private recordEventsPendingShouldLogMetadata: boolean | null = null;

  /** Cleanup for URL change listener used to re-evaluate targeting on SPA route changes */
  private urlChangeCleanup: (() => void) | null = null;
  private crossOriginIframeCoordinator: CrossOriginIframeCoordinator | null = null;
  private crossOriginParentSignalCleanup: (() => void) | null = null;
  private warnedIframeConfig = false;
  /** Monotonic counter to ignore stale URL-change targeting results */
  private latestUrlChangeTargetingEvaluationId = 0;

  constructor() {
    this.loggerProvider = new SafeLoggerProvider(new Logger());
  }

  init(apiKey: string, options: SessionReplayOptions) {
    return returnWrapper(this._init(apiKey, options));
  }

  private teardownEventListeners = (teardown: boolean) => {
    const globalScope = getGlobalScope();
    if (globalScope) {
      globalScope.removeEventListener('blur', this.blurListener);
      globalScope.removeEventListener('focus', this.focusListener);
      !teardown && globalScope.addEventListener('blur', this.blurListener);
      !teardown && globalScope.addEventListener('focus', this.focusListener);
      // prefer pagehide to unload events, this is the standard going forward. it is not
      // 100% reliable, but is bfcache-compatible.
      if (globalScope.self && 'onpagehide' in globalScope.self) {
        globalScope.removeEventListener('pagehide', this.pageLeaveListener);
        !teardown && globalScope.addEventListener('pagehide', this.pageLeaveListener);
      } else {
        // this has performance implications, but is the only way we can reliably send events
        // in browser that don't support pagehide.
        globalScope.removeEventListener('beforeunload', this.pageLeaveListener);
        !teardown && globalScope.addEventListener('beforeunload', this.pageLeaveListener);
      }
      // Tab switches fire visibilitychange on the document. Focus does not: a background
      // tab can stay blurred without ever hiding, and hidden tabs often never regain focus
      // until this event. Guarded because unit-test scopes sometimes stub document.
      const documentRef = globalScope.document;
      if (documentRef?.addEventListener && documentRef.removeEventListener) {
        documentRef.removeEventListener('visibilitychange', this.visibilityListener);
        !teardown && documentRef.addEventListener('visibilitychange', this.visibilityListener);
      }
    }
  };

  /**
   * Subscribes to SPA URL changes via the URL tracking plugin. Always keeps
   * `currentPageUrl` in sync (needed for URL-based masking). When a targeting
   * config is present it also re-evaluates targeting on every navigation.
   */
  private setupUrlChangeListener(): void {
    // If init() runs multiple times, remove the previous URL-change subscription first
    // so we don't leak callbacks and trigger duplicate targeting evaluations.
    this.urlChangeCleanup?.();

    const globalScope = getGlobalScope() as Window | undefined;
    if (!globalScope?.location) {
      return;
    }

    const hasTargeting = !!this.config?.targetingConfig;

    const onUrlChange = (href: string): void => {
      this.currentPageUrl = href;

      if (hasTargeting) {
        const evaluationId = ++this.latestUrlChangeTargetingEvaluationId;
        void this.evaluateTargetingAndCapture(
          {
            userProperties: {},
            event: undefined,
            page: { url: href },
          },
          false,
          false,
          true,
        );
        this.loggerProvider.debug(`Queued URL-change targeting re-evaluation #${evaluationId} for ${href}.`);
      }
    };
    type UrlUnsubscribe = (scope: Window | undefined, cb: (href: string) => void) => () => void;
    const unsubscribe = (subscribeToUrlChanges as UrlUnsubscribe)(globalScope, onUrlChange);

    this.urlChangeCleanup = (): void => {
      unsubscribe();
      this.urlChangeCleanup = null;
    };
  }

  /**
   * Single source of truth for the min_session_duration_ms gate. Returns true when the
   * current session has not yet reached the configured threshold, including when it has
   * not started recording yet (no start time). Returns false when there's no threshold or
   * the threshold has been met — i.e. it answers "should this batch be suppressed?".
   *
   * Centralizing the check means future changes (clock-skew tolerance, switching to
   * performance.now(), etc.) are one-line edits.
   */
  private isBelowMinSessionDuration(): boolean {
    const config = this.config;
    if (!config || config.minSessionDurationMs === undefined) {
      return false;
    }
    // Still waiting on the expired session from page load: hold anything left over under it
    // (e.g. a snapshot taken before initialize() stopped the recorder). It is dropped when
    // Analytics starts a new session, or measured again once an event resumes recording.
    if (this.expiredSessionIdOnLoad !== undefined && this.identifiers?.sessionId === this.expiredSessionIdOnLoad) {
      return true;
    }
    // No start time means this session hasn't started recording yet, so it has no replay
    // duration to speak of.
    if (this.sessionStartTime === undefined) {
      return true;
    }
    const startTime = this.restartMinDurationClockIfSessionExpired(config, this.sessionStartTime);
    return Date.now() - startTime < config.minSessionDurationMs;
  }

  /**
   * Time at which the current Analytics session expired, or undefined if it hasn't expired
   * or expiry can't be checked (standalone SDK, or no Analytics event yet in this session).
   */
  private getAnalyticsSessionExpiredAt(config: SessionReplayJoinedConfig): number | undefined {
    const expiry = config.analyticsSessionExpiry;
    if (!expiry) return undefined;
    const lastEventTime = expiry.getLastEventTime();
    if (lastEventTime === undefined) return undefined;
    const expiredAt = lastEventTime + expiry.sessionTimeout;
    return Date.now() > expiredAt ? expiredAt : undefined;
  }

  /**
   * The Analytics SDK only starts a new session when its next event fires, so after a long
   * break SR can keep recording under the expired session for a while. That session's clock
   * started long ago and would pass the gate at once, uploading a near-empty replay. Restart
   * the clock once per expiry, so what's recorded after it has to reach the threshold again.
   * Recording continues: if no Analytics event comes, the session passes again and the
   * content is kept. Returns the start time to measure from.
   */
  private isWaitingForNewSession(config: SessionReplayJoinedConfig, sessionId: string | number): boolean {
    if (this.expiredSessionIdOnLoad === undefined) return false;
    if (sessionId !== this.expiredSessionIdOnLoad) {
      this.expiredSessionIdOnLoad = undefined;
      return false;
    }
    if (this.getAnalyticsSessionExpiredAt(config) !== undefined) return true;
    // Analytics extended the expired session (extendSession). Its stored start time is
    // from before the expiry, so start the min duration clock now.
    this.expiredSessionIdOnLoad = undefined;
    const now = Date.now();
    this.sessionStartTime = now;
    setReplayStartTime(config.apiKey, sessionId, now, this.loggerProvider);
    return false;
  }

  private restartMinDurationClockIfSessionExpired(config: SessionReplayJoinedConfig, startTime: number): number {
    const expiredAt = this.getAnalyticsSessionExpiredAt(config);
    if (expiredAt === undefined || startTime > expiredAt) return startTime;
    const now = Date.now();
    this.sessionStartTime = now;
    const sessionId = this.identifiers?.sessionId;
    if (sessionId !== undefined) {
      setReplayStartTime(config.apiKey, sessionId, now, this.loggerProvider);
    }
    this.loggerProvider.log(`Session ${String(sessionId)} expired, restarting the minimum duration clock.`);
    return now;
  }

  /**
   * Starts the min_session_duration_ms clock the first time a session starts recording.
   * Later calls (stop/start, re-evaluation, page reloads that recovered a stored start
   * time) keep the original start. Storage failures fall back to a transient Date.now().
   */
  private markRecordingStarted(sessionId: string | number, apiKey: string) {
    if (this.sessionStartTime !== undefined) return;
    const now = Date.now();
    this.sessionStartTime = getOrInitReplayStartTime(apiKey, sessionId, now, this.loggerProvider) ?? now;
  }

  /**
   * Per-session gate verdict for the events manager. The current session is held until it
   * passes; a previous session is dropped if it ended below the threshold. Sessions with
   * no recorded verdict are sent, as before the gate existed.
   */
  private getSendDecision(sessionId: string | number): SendDecision {
    if (this.config?.minSessionDurationMs === undefined) return 'send';
    if (this.identifiers?.sessionId !== undefined && String(sessionId) === String(this.identifiers.sessionId)) {
      return this.isBelowMinSessionDuration() ? 'hold' : 'send';
    }
    return this.pastSessionGateVerdicts.get(String(sessionId)) === false ? 'drop' : 'send';
  }

  private getCurrentPageForTargeting(): SessionReplayTargetingInput['page'] {
    const currentUrl = getGlobalScope()?.location?.href;
    return currentUrl != null ? { url: currentUrl } : undefined;
  }

  protected async _init(apiKey: string, options: SessionReplayOptions) {
    if (this.config?.crossOriginIframes?.enabled) {
      this.recordingGeneration++;
      this.stopRecordingEvents();
      // Focus or start() during the async config fetch must not reinstall the old policy.
      this.config = undefined;
    }
    this.warnedIframeConfig = false;
    // Re-init should always tear down any previous URL-change subscription, even when the
    // next config has no targeting config and we don't subscribe again.
    this.urlChangeCleanup?.();
    this.useSemanticAdapter((adapter) => adapter.stop());
    this.semanticAdapter = undefined;
    // A new init always allows capture again. `stop()` only pauses the current instance.
    this.recordingEnabled = true;
    this.startChildRecordingOnSetup = false;

    this.loggerProvider = new SafeLoggerProvider(options.loggerProvider || new Logger());
    Object.prototype.hasOwnProperty.call(options, 'logLevel') &&
      this.loggerProvider.enable(options.logLevel as LogLevel);
    this.currentPageUrl = getCurrentUrl();
    this.identifiers = new SessionIdentifiers({ sessionId: options.sessionId, deviceId: options.deviceId });
    // The min_session_duration_ms gate measures replay duration: the clock starts when the
    // session first starts recording (markRecordingStarted), not at init, so with targeted
    // replay capture it starts when the session matches. The start time is persisted per
    // sessionId so it survives page reloads; here we only pick up an existing one.
    const now = Date.now();
    pruneStaleReplayStartTimes(apiKey, now, this.loggerProvider);
    this.sessionStartTime =
      options.sessionId !== undefined
        ? getReplayStartTime(apiKey, options.sessionId, now, this.loggerProvider)
        : undefined;
    this.joinedConfigGenerator = await createSessionReplayJoinedConfigGenerator(apiKey, options);
    const { joinedConfig, localConfig, remoteConfig } = await this.joinedConfigGenerator.generateJoinedConfig();
    this.config = joinedConfig;

    this.setMetadata(
      options.sessionId,
      joinedConfig,
      localConfig,
      remoteConfig,
      options.version?.version,
      VERSION,
      options.version?.type,
    );

    this.pageLeaveFns = [];

    if (options.sessionId && this.config.interactionConfig?.enabled) {
      const scrollWatcher = ScrollWatcher.default(
        {
          sessionId: options.sessionId,
          type: 'interaction',
        },
        this.config,
      );
      this.pageLeaveFns = [scrollWatcher.send(this.getDeviceId.bind(this)).bind(scrollWatcher)];
      this.scrollHook = scrollWatcher.hook.bind(scrollWatcher);
      this.clickHandler = new ClickHandler(this.loggerProvider, scrollWatcher);
    }

    const managers: EventsManagerWithType<EventType, string>[] = [];
    let { storeType } = this.config;
    if (storeType === 'idb' && !getGlobalScope()?.indexedDB) {
      storeType = 'memory';
      this.loggerProvider.warn('Could not use preferred indexedDB storage, reverting to in memory option.');
    }
    this.loggerProvider.log(`Using ${storeType} for event storage.`);
    let compressionWorkerScript: string | undefined;
    let trackDestinationWorkerScript: string | undefined;
    const globalScope = getGlobalScope();
    if (this.config.useWebWorker && globalScope && globalScope.Worker) {
      const { compressionScript, trackDestinationScript } = await import('./worker');
      compressionWorkerScript = compressionScript;
      trackDestinationWorkerScript = trackDestinationScript;
    }

    let rrwebEventManager: EventsManagerWithBeacon<'replay'> | undefined;
    try {
      rrwebEventManager = await createEventsManager<'replay'>({
        config: this.config,
        type: 'replay',
        minInterval: this.config.flushIntervalConfig?.minIntervalMs,
        maxInterval: this.config.flushIntervalConfig?.maxIntervalMs,
        maxPersistedEventsSize: this.config.maxPersistedEventsSizeBytes,
        storeType,
        trackDestinationWorkerScript,
        getSendDecision: (sessionId) => this.getSendDecision(sessionId),
      });
      this.rrwebEventManager = rrwebEventManager;
      managers.push({ name: 'replay', manager: rrwebEventManager });
    } catch (error) {
      const typedError = error as Error;
      this.loggerProvider.warn(`Error occurred while creating replay events manager: ${typedError.toString()}`);
    }

    if (this.config.interactionConfig?.enabled) {
      const payloadBatcher = this.config.interactionConfig.batch ? clickBatcher : clickNonBatcher;
      try {
        const interactionEventManager = await createEventsManager<'interaction'>({
          config: this.config,
          type: 'interaction',
          minInterval: this.config.interactionConfig.trackEveryNms ?? INTERACTION_MIN_INTERVAL,
          maxInterval: INTERACTION_MAX_INTERVAL,
          maxPersistedEventsSize: this.config.maxPersistedEventsSizeBytes,
          payloadBatcher,
          storeType,
          trackDestinationWorkerScript,
        });
        managers.push({ name: 'interaction', manager: interactionEventManager });
      } catch (error) {
        const typedError = error as Error;
        this.loggerProvider.warn(`Error occurred while creating interaction events manager: ${typedError.toString()}`);
      }
    }

    this.eventsManager = new MultiEventManager<'replay' | 'interaction', string>(...managers);
    // To prevent too many threads.
    if (this.eventCompressor) {
      this.eventCompressor.terminate();
    }

    // Eager full-snapshot send is tunable. When `eagerFullSnapshotSend` is true, every full
    // snapshot triggers an immediate flush so replays are playable as early as possible (the
    // SR-3115 contract). Leaving it unset (default) keeps the snapshot compressed and buffered
    // immediately (ordering + beacon coverage on page exit preserved) but defers the network
    // send to the normal interval/size cadence — this avoids the focus/checkout-driven request
    // storm that eager per-snapshot sends create when many SDK instances run on the same page.
    // The default flipped to disabled per the validated amp-on-amp perf config (SR-4646).
    const onFullSnapshotProcessed = this.config.eagerFullSnapshotSend === true ? () => this.sendEvents() : undefined;
    this.eventCompressor = new EventCompressor(
      this.eventsManager,
      this.config,
      this.getDeviceId(),
      compressionWorkerScript,
      onFullSnapshotProcessed,
    );

    // Flush any events that arrived while eventCompressor was not yet ready
    // (e.g. a concurrent setSessionId() call that raced _init()'s async setup).
    if (this.pendingEmitEvents.length > 0) {
      const pending = this.pendingEmitEvents.splice(0);
      for (const { event, sessionId } of pending) {
        this.eventCompressor.enqueueEvent(event, sessionId);
      }
    }

    // Register beacon fallback for page exit. sendBeacon survives page unload
    // and delivers any incremental events that haven't been flushed via fetch yet.
    //
    // Known cross-session race: if asyncSetSessionId fired and its async
    // storeCurrentSequence hasn't resolved before unload, the beacon buffer can still
    // hold previous-session events. The beacon only carries the current session's events,
    // so those old-session events are not sent on this page exit.
    this.pageLeaveFns = [
      ...this.pageLeaveFns,
      () => {
        if (!this.config || !this.identifiers?.sessionId || !rrwebEventManager) return;
        // Only the current session's events: a previous session's late events must not be
        // sent under this session's id or judged by this session's gate.
        const events = rrwebEventManager.getBeaconEvents(this.identifiers.sessionId);
        if (!events.length) return;
        const deviceId = this.getDeviceId();
        if (!deviceId) return;
        if (this.isBelowMinSessionDuration()) return;
        rrwebEventManager.trackDestination.sendBeacon({
          events,
          sessionId: this.identifiers.sessionId,
          deviceId,
          apiKey: this.config.apiKey,
          serverZone: this.config.serverZone,
        });
      },
    ];

    await this.initializeNetworkObservers();

    // Enable background capture when this page is opened by the Amplitude app
    // (window.opener exists). Uses the shared messenger singleton so that if
    // autocapture is also loaded, both share a single messenger and script load.
    if (getGlobalScope()?.opener) {
      const messenger = getOrCreateWindowMessenger();
      enableBackgroundCapture(messenger);
      messenger.setup({
        logger: this.loggerProvider,
        ...(this.config.serverZone && { endpoint: AMPLITUDE_ORIGINS_MAP[this.config.serverZone] }),
      });
    }

    this.loggerProvider.log('Installing @amplitude/session-replay-browser.');

    this.teardownEventListeners(false);

    await this.evaluateTargetingAndCapture(
      { userProperties: options.userProperties, page: this.getCurrentPageForTargeting() },
      true,
    );

    const needsUrlTracking = this.config.targetingConfig || (this.config.privacyConfig?.urlMaskLevels?.length ?? 0) > 0;
    if (needsUrlTracking) {
      this.setupUrlChangeListener();
    }
  }

  setSessionId(sessionId: string | number, deviceId?: string) {
    return returnWrapper(this.asyncSetSessionId(sessionId, deviceId));
  }

  async asyncSetSessionId(
    sessionId: string | number,
    deviceId?: string,
    options?: { userProperties?: { [key: string]: any } },
  ) {
    const previousSessionId = this.identifiers?.sessionId;
    const currentDeviceId = this.getDeviceId();
    // Standalone SDK callers may poll setSessionId with a stable bucket id (e.g. hour-aligned
    // timestamps) and only need a no-op when the bucket hasn't rolled. Without this guard,
    // the rest of asyncSetSessionId still runs: sendEvents, targeting reset, config refetch,
    // and recordEvents (stop + restart rrweb). Proceed when deviceId changes or
    // non-empty userProperties are passed so targeting can re-evaluate on Identify.
    if (
      previousSessionId !== undefined &&
      previousSessionId === sessionId &&
      (deviceId === undefined || deviceId === currentDeviceId) &&
      (options?.userProperties === undefined || Object.keys(options.userProperties).length === 0)
    ) {
      return;
    }

    // Invalidate any in-flight URL-change re-evaluations from the previous session.
    this.latestUrlChangeTargetingEvaluationId++;
    this.sessionTargetingMatch = false;
    this.lastShouldRecordDecision = undefined; // Reset targeting decision for new session
    if (previousSessionId) {
      this.sendEvents(previousSessionId);
    }

    const isSessionChange = previousSessionId !== sessionId;
    if (isSessionChange && this.config?.semanticCapture?.enabled && this.semanticAdapter) {
      // Keep rrweb recording through the async config/targeting pass, as it does
      // without semantic capture. Only detach the old session's semantic runtime.
      this.useSemanticAdapter((adapter) => adapter.stop());
    }

    // Drop any beacon-buffered events from the previous session BEFORE installing the
    // new identifiers / start time. Otherwise the page-leave beacon path could attribute
    // old-session events to the new session id, and the gate (using the new start time)
    // would compute the wrong elapsed duration. Skip on a redundant same-sessionId call —
    // the buffer belongs to the *continuing* session and should ship via beacon as normal.
    if (isSessionChange) {
      this.rrwebEventManager?.dropPendingBeaconEvents();
    }

    // Record the previous session's final verdict while it is still current, so late
    // batches for it are dropped (or sent) on its own merit rather than the new session's.
    if (isSessionChange && previousSessionId !== undefined) {
      this.pastSessionGateVerdicts.set(String(previousSessionId), !this.isBelowMinSessionDuration());
      if (this.pastSessionGateVerdicts.size > MAX_PAST_SESSION_GATE_VERDICTS) {
        this.pastSessionGateVerdicts.delete(this.pastSessionGateVerdicts.keys().next().value as string);
      }
    }

    const deviceIdForReplayId = deviceId || this.getDeviceId();
    this.identifiers = new SessionIdentifiers({
      sessionId: sessionId,
      deviceId: deviceIdForReplayId,
    });

    // Gate state and persisted start time only get reset on an actual session boundary.
    // A redundant setSessionId(currentId) call would otherwise overwrite both the in-memory
    // and stored start time with a fresh Date.now() — restarting the gate clock for what is
    // supposed to be a continuing session.
    if (isSessionChange) {
      // The new session's clock starts when it starts recording (markRecordingStarted).
      this.sessionStartTime = undefined;
      this.suppressedSendCount = 0;
      this.hasEmittedGateDecision = false;
      if (this.config?.apiKey) {
        if (previousSessionId !== undefined) {
          removeReplayStartTime(this.config.apiKey, previousSessionId, this.loggerProvider);
        }
      }
    }

    // If there is no previous session id, SDK is being initialized for the first time,
    // and config was just fetched in initialization, so no need to fetch it a second time
    if (this.joinedConfigGenerator && previousSessionId) {
      const { joinedConfig } = await this.joinedConfigGenerator.generateJoinedConfig();
      this.config = joinedConfig;
    }

    if (this.config?.targetingConfig) {
      await this.evaluateTargetingAndCapture(
        { userProperties: options?.userProperties, page: this.getCurrentPageForTargeting() },
        false,
        true,
      );
    } else {
      await this.recordEvents();
    }
  }

  getSessionReplayProperties() {
    const config = this.config;
    const identifiers = this.identifiers;
    if (!config || !identifiers) {
      this.loggerProvider.warn('Session replay init has not been called, cannot get session replay properties.');
      return {};
    }

    const shouldRecord = this.getShouldRecord();
    let eventProperties: { [key: string]: string | null } = {};

    if (shouldRecord) {
      eventProperties = {
        [DEFAULT_SESSION_REPLAY_PROPERTY]: identifiers.sessionReplayId ? identifiers.sessionReplayId : null,
      };
      if (config.debugMode) {
        eventProperties[SESSION_REPLAY_DEBUG_PROPERTY] = JSON.stringify({
          appHash: generateHashCode(config.apiKey).toString(),
        });
      }
    }

    void this.addCustomRRWebEvent(
      CustomRRwebEvent.GET_SR_PROPS,
      {
        shouldRecord,
        eventProperties: eventProperties,
      },
      this.eventCount === 10,
    );
    if (this.eventCount === 10) {
      this.eventCount = 0;
    }
    this.eventCount++;

    return eventProperties;
  }

  blurListener = () => {
    // Blur covers window switches that do not hide the document (a second window
    // beside this one). Drain the idle queue first: sendEvents only ships what is
    // already in the store, and the mutations for the screen the user just left
    // are often still waiting on requestIdleCallback.
    this.scheduleHiddenSend();
    this.windowFocus.noteBlur();
  };

  /**
   * Tab show/hide. `focus` is the wrong signal for this: it also fires for iframes
   * and editors, which is why `captureFullSnapshotOnFocus` defaults off. A document
   * visibility change happens once per real tab switch.
   *
   * Hidden: flush queued mutations so playback is not left on the last snapshot that
   * happened to be in the store.
   * Visible: take one checkout snapshot of this document and send it. Incremental
   * events from another tab use that tab's node ids and are dropped, so without a
   * fresh checkout the player stays on whichever snapshot it last applied.
   */
  visibilityListener = () => {
    const visibilityState = getGlobalScope()?.document?.visibilityState;
    if (visibilityState === 'hidden') {
      this.windowFocus.onDocumentHidden();
      this.scheduleHiddenSend();
      return;
    }
    if (visibilityState === 'visible') {
      // The deferred hide upload has not run. This send includes those events
      // plus the checkout snapshot. Drop the external-focus flag so the focus
      // event that follows a tab return does not take a second checkout.
      this.windowFocus.onDocumentVisible();
      this.cancelHiddenSend();
      this.captureVisibleTab();
    }
  };

  focusListener = () => {
    if (!this.recordingEnabled) {
      return;
    }
    const focusFromOutside = this.windowFocus.consumeArrivedFromOutside();
    // Another window of the same session stayed visible, so visibilitychange never
    // fired. One checkout replaces the replayed document; otherwise that window's
    // incremental adds share node ids and append onto this one.
    if (focusFromOutside) {
      this.captureVisibleTab();
      return;
    }
    if (this.recordCancelCallback && this.recordFunction) {
      // Recording is already active. The on-focus full snapshot is tunable: when
      // `captureFullSnapshotOnFocus` is false we skip it entirely so high focus-churn pages
      // don't generate a full snapshot (and, with eager send, a network request) per focus.
      // Returning to a backgrounded tab is handled by visibilityListener instead.
      if (this.config?.captureFullSnapshotOnFocus === false) {
        return;
      }
      try {
        this.recordFunction.takeFullSnapshot(true);
      } catch (error) {
        this.loggerProvider.warn('Failed to take full snapshot on focus:', error);
      }
    } else if (!this.recordEventsInFlight) {
      void this.recordEvents(false);
    }
  };

  /** Move idle-queued rrweb events into the store, then ship the current sequence. */
  private flushPendingReplayEvents() {
    this.eventCompressor?.flushQueue();
    this.sendEvents();
  }

  /**
   * Flush now, upload on the next macrotask. The flush is synchronous so a
   * following `pagehide` still sees the events in the beacon buffer. The upload
   * waits so a memory-store `sendEvents` cannot clear that buffer before the
   * beacon copies it. A tab switch never reaches `pagehide`, so the timer uploads.
   */
  private scheduleHiddenSend() {
    this.eventCompressor?.flushQueue();
    if (this.hiddenFlushTimer !== undefined) {
      return;
    }
    const schedule = this.hostSetTimeout();
    this.hiddenFlushTimer = schedule(() => {
      this.hiddenFlushTimer = undefined;
      this.sendEvents();
    }, 0);
  }

  private cancelHiddenSend() {
    if (this.hiddenFlushTimer === undefined) {
      return;
    }
    this.hostClearTimeout()(this.hiddenFlushTimer);
    this.hiddenFlushTimer = undefined;
  }

  private hostSetTimeout(): typeof setTimeout {
    const globalScope = getGlobalScope();
    if (typeof globalScope?.setTimeout === 'function') {
      return globalScope.setTimeout.bind(globalScope);
    }
    return setTimeout;
  }

  private hostClearTimeout(): typeof clearTimeout {
    const globalScope = getGlobalScope();
    if (typeof globalScope?.clearTimeout === 'function') {
      return globalScope.clearTimeout.bind(globalScope);
    }
    return clearTimeout;
  }

  /**
   * Checkout the DOM the user can actually see, then send it. Queued mutations are
   * flushed first so they stay ordered ahead of the new snapshot.
   */
  private captureVisibleTab() {
    if (!this.recordingEnabled) {
      return;
    }
    this.eventCompressor?.flushQueue();
    if (this.recordCancelCallback && this.recordFunction) {
      try {
        // `true` is an rrweb checkout: the player drops the previous mirror and
        // paints this snapshot instead of applying it onto an older document.
        this.recordFunction.takeFullSnapshot(true);
      } catch (error) {
        this.loggerProvider.warn('Failed to take full snapshot when the tab became visible:', error);
      }
      this.sendEvents();
      return;
    }
    if (!this.recordEventsInFlight) {
      void this.recordEvents(false);
    }
  }

  /**
   * This is an instance member so that if init is called multiple times
   * it doesn't add another listener to the page leave event. This is to
   * prevent duplicate listener actions from firing.
   */
  private pageLeaveListener = (e: PageTransitionEvent | Event) => {
    if (this.config?.crossOriginIframes?.enabled && isInIframe()) {
      this.recordingGeneration++;
      this.recordEventsPendingShouldLogMetadata = null;
      this.startChildRecordingOnSetup = false;
      this.stopRecordingEvents();
    }
    // Drop the deferred hide upload. It must not resolve before the beacon below
    // copies the buffer. Unload order is visibilitychange(hidden), then pagehide.
    this.cancelHiddenSend();
    // Synchronously drain any events still queued in the requestIdleCallback
    // pipeline so they are available to send before the page unloads.
    this.flushPendingReplayEvents();
    this.pageLeaveFns.forEach((fn) => {
      fn(e);
    });
  };

  evaluateTargetingAndCapture = async (
    targetingParams: SessionReplayTargetingInput,
    isInit = false,
    forceRestart = false,
    forceTargetingReevaluation = false,
  ) => {
    if (!this.identifiers || !this.identifiers.sessionId || !this.config) {
      if (this.identifiers && !this.identifiers.sessionId) {
        this.loggerProvider.log('Session ID has not been set yet, cannot evaluate targeting for Session Replay.');
      } else {
        this.loggerProvider.warn('Session replay init has not been called, cannot evaluate targeting.');
      }
      return;
    }

    // Handle cases where there's no targeting config
    if (!this.config.targetingConfig) {
      if (isInit) {
        this.loggerProvider.log('Targeting config has not been set yet, cannot evaluate targeting.');
      } else {
        this.loggerProvider.log('No targeting config set, skipping initialization/recording for event.');
        // Waiting on an expired session from page load: an event under the same id means
        // Analytics extended it. recordEvents() resumes (with a fresh clock) or keeps waiting.
        if (this.expiredSessionIdOnLoad !== undefined) {
          await this.recordEvents();
        }
        return;
      }
    }

    // Store targeting parameters for use in getShouldRecord
    this.lastTargetingParams = targetingParams;

    // Re-evaluate only until we get the first match in this session.
    // Once matched, keep recording for the rest of the session.
    const targetingConfig = this.config.targetingConfig;
    const shouldReEvaluate = targetingConfig && !this.sessionTargetingMatch;
    if (shouldReEvaluate) {
      // Capture URL-change evaluation id so out-of-order async completions can be discarded.
      const urlChangeEvaluationId = forceTargetingReevaluation ? this.latestUrlChangeTargetingEvaluationId : undefined;
      let eventForTargeting = targetingParams.event;
      if (
        eventForTargeting &&
        Object.values(SpecialEventType).includes(eventForTargeting.event_type as SpecialEventType)
      ) {
        eventForTargeting = undefined;
      }

      const pageUrl = targetingParams.page?.url ?? getGlobalScope()?.location?.href ?? '';
      const pageForTargeting = targetingParams.page ?? (pageUrl !== '' ? { url: pageUrl } : undefined);

      const targetingMatch = await evaluateTargetingAndStore({
        sessionId: this.identifiers.sessionId,
        targetingConfig,
        loggerProvider: this.loggerProvider,
        apiKey: this.config.apiKey,
        targetingParams: {
          userProperties: targetingParams.userProperties,
          event: eventForTargeting,
          page: pageForTargeting,
        },
        urlChange: forceTargetingReevaluation,
      });

      if (
        forceTargetingReevaluation &&
        urlChangeEvaluationId !== undefined &&
        urlChangeEvaluationId !== this.latestUrlChangeTargetingEvaluationId
      ) {
        this.loggerProvider.debug(
          `Ignoring stale URL-change targeting result #${urlChangeEvaluationId}; latest is #${this.latestUrlChangeTargetingEvaluationId}.`,
        );
        return;
      }
      // Keep targeting match monotonic within a session: once true, always true.
      // This avoids races where an older in-flight evaluation resolves false after
      // a newer evaluation already resolved true.
      this.sessionTargetingMatch = this.sessionTargetingMatch || targetingMatch;

      this.loggerProvider.debug(
        JSON.stringify(
          {
            name: 'targeted replay capture config',
            sessionTargetingMatch: this.sessionTargetingMatch,
            event: eventForTargeting,
            targetingParams: targetingParams,
          },
          null,
          2,
        ),
      );
    }

    if (isInit) {
      void this.initialize(true);
    } else if (forceRestart || !this.recordCancelCallback) {
      this.loggerProvider.log('Recording events for session due to forceRestart or no ongoing recording.');
      await this.recordEvents();
    }
  };

  sendEvents(sessionId?: string | number) {
    const sessionIdToSend = sessionId || this.identifiers?.sessionId;
    const deviceId = this.getDeviceId();
    if (this.eventsManager && sessionIdToSend && deviceId) {
      if (this.isBelowMinSessionDuration()) {
        // Safe to dereference: isBelowMinSessionDuration() only returns true when
        // this.config.minSessionDurationMs is defined.
        const minMs = (this.config as SessionReplayJoinedConfig).minSessionDurationMs as number;
        const duration =
          this.sessionStartTime === undefined
            ? 'recording has not started'
            : `duration ${Date.now() - this.sessionStartTime}ms`;
        this.loggerProvider.log(`Session ${sessionIdToSend} not sent: ${duration}, below minimum ${minMs}ms.`);
        // We deliberately do NOT clear the beacon buffer here. Blur/visibility-change
        // can call sendEvents() mid-session; if the session later crosses the threshold
        // those buffered events are legitimately sendable via beacon on page exit.
        // Cross-session leak is prevented in asyncSetSessionId, which drops the buffer
        // at the session transition. The page-leave path also gates independently.
        this.suppressedSendCount++;
        return;
      }
      // On the first send-after-pass for the session, emit a custom rrweb event so the
      // payload itself carries the gate verdict. Lets backend ingestion diff intended
      // vs actual replay counts to spot start-time-tracking regressions.
      //
      // Gate on recording being active too: addCustomRRWebEvent is a no-op when
      // recordCancelCallback/recordFunction aren't set yet (e.g. a blur-listener-fired
      // sendEvents reaches us before _recordEvents() activates on a reloaded long-lived
      // session). Tripping hasEmittedGateDecision unconditionally would lose the signal
      // for that session's first real send.
      if (
        !this.hasEmittedGateDecision &&
        this.config?.minSessionDurationMs !== undefined &&
        this.recordCancelCallback &&
        this.recordFunction
      ) {
        this.hasEmittedGateDecision = true;
        // Defined here: with a threshold set, the gate only passes once recording has started.
        const elapsedMs = Date.now() - (this.sessionStartTime as number);
        void this.addCustomRRWebEvent(
          CustomRRwebEvent.REPLAY_GATE_DECISION,
          {
            sessionId: sessionIdToSend,
            suppressedSendCount: this.suppressedSendCount,
            elapsedMs,
            minSessionDurationMs: this.config.minSessionDurationMs,
          },
          false,
        );
      }
      this.eventsManager.sendCurrentSequenceEvents({ sessionId: sessionIdToSend, deviceId });
    }
  }

  async initialize(shouldSendStoredEvents = false) {
    if (!this.identifiers?.sessionId) {
      this.loggerProvider.log(`Session is not being recorded due to lack of session id.`);
      return Promise.resolve();
    }

    const deviceId = this.getDeviceId();
    if (!deviceId) {
      this.loggerProvider.log(`Session is not being recorded due to lack of device id.`);
      return Promise.resolve();
    }
    this.eventsManager && shouldSendStoredEvents && void this.eventsManager.sendStoredEvents({ deviceId });

    // On page load the Analytics SDK restores the previous session id even when it has
    // expired, and only starts a new one when its first event fires. Don't record under the
    // expired id; recording starts when setSessionId() brings the new session.
    // Only when a min duration is set: that is the case where the stale id leads to a
    // 0s replay. Without it, keep the old behavior so no content before the first event is lost.
    if (
      this.config &&
      (this.config.minSessionDurationMs ?? 0) > 0 &&
      this.getAnalyticsSessionExpiredAt(this.config) !== undefined
    ) {
      this.expiredSessionIdOnLoad = this.identifiers.sessionId;
      // Focus/visibility can call recordEvents() before this point. Cancel a start that
      // is still in flight, and stop a recorder that already started.
      this.recordingGeneration++;
      if (this.recordCancelCallback) this.stopRecordingEvents();
      this.loggerProvider.log(
        `Session ${this.identifiers.sessionId} has expired, waiting for a new session before recording.`,
      );
      return Promise.resolve();
    }

    return this.recordEvents();
  }

  shouldOptOut() {
    let identityStoreOptOut: boolean | undefined;
    if (this.config?.instanceName) {
      const identityStore = getAnalyticsConnector(this.config.instanceName).identityStore;
      identityStoreOptOut = identityStore.getIdentity().optOut;
    }

    return identityStoreOptOut !== undefined ? identityStoreOptOut : this.config?.optOut;
  }

  getShouldRecord() {
    if (!this.identifiers || !this.config || !this.identifiers.sessionId) {
      this.loggerProvider.warn(`Session is not being recorded due to lack of config, please call sessionReplay.init.`);
      return false;
    }

    if (!this.recordingEnabled) {
      this.loggerProvider.log(
        `Session ${this.identifiers.sessionId} not being captured because recording was stopped.`,
      );
      return false;
    }

    if (!this.config.captureEnabled) {
      this.loggerProvider.log(
        `Session ${this.identifiers.sessionId} not being captured due to capture being disabled for project or because the remote config could not be fetched.`,
      );
      return false;
    }

    if (this.shouldOptOut()) {
      this.loggerProvider.log(`Opting session ${this.identifiers.sessionId} out of recording due to optOut config.`);
      return false;
    }

    let shouldRecord = false;
    let message = '';
    let matched = false;

    // If targetingConfig exists, we'll use the sessionTargetingMatch to determine whether to record
    // Otherwise, we'll evaluate the session against the overall sample rate
    if (this.config.targetingConfig) {
      if (!this.sessionTargetingMatch) {
        message = `Not capturing replays for session ${this.identifiers.sessionId} due to not matching targeting conditions.`;
        this.loggerProvider.log(message);
        shouldRecord = false;
        matched = false;
      } else {
        message = `Capturing replays for session ${this.identifiers.sessionId} due to matching targeting conditions.`;
        this.loggerProvider.log(message);
        shouldRecord = true;
        matched = true;
      }
    } else {
      const isInSample = isSessionInSample(this.identifiers.sessionId, this.config.sampleRate);
      if (!isInSample) {
        message = `Opting session ${this.identifiers.sessionId} out of recording due to sample rate.`;
        this.loggerProvider.log(message);
        shouldRecord = false;
        matched = false;
      } else {
        shouldRecord = true;
        matched = true;
      }
    }

    // Only send custom rrweb event for targeting decision when the decision changes
    if (this.lastShouldRecordDecision !== shouldRecord && this.config.targetingConfig) {
      void this.addCustomRRWebEvent(CustomRRwebEvent.TARGETING_DECISION, {
        message,
        sessionId: this.identifiers.sessionId,
        matched,
        targetingParams: this.lastTargetingParams,
      });
      this.lastShouldRecordDecision = shouldRecord;
    }

    return shouldRecord;
  }

  getBlockSelectors(): string | string[] | undefined {
    return getBlockSelectors(this.config?.privacyConfig);
  }

  getMaskTextSelectors(): string | undefined {
    return getMaskTextSelectors(this.config?.privacyConfig, this.currentPageUrl);
  }

  async getRecordingPlugins(loggingConfig: LoggingConfig | undefined) {
    const plugins = [];

    // Add URL tracking plugin
    try {
      const urlTrackingPlugin = createUrlTrackingPlugin({
        ugcFilterRules: this.config?.interactionConfig?.ugcFilterRules || [],
        enablePolling: this.config?.enableUrlChangePolling || false,
        pollingInterval: this.config?.urlChangePollingInterval,
        captureDocumentTitle: this.config?.captureDocumentTitle,
        // Scope URL tracking to this window so same-origin iframes rrweb records
        // (e.g. an embedded chat widget) don't overwrite the page URL in the replay.
        trackingWindow: getGlobalScope() as Window | undefined,
      });

      plugins.push(urlTrackingPlugin);
    } catch (error) {
      this.loggerProvider.warn('Failed to create URL tracking plugin:', error);
    }

    // Default plugin settings -
    // {
    //   level: ['info', 'log', 'warn', 'error'],
    //   lengthThreshold: 10000,
    //   stringifyOptions: {
    //     stringLengthLimit: undefined,
    //     numOfKeysLimit: 50,
    //     depthOfLimit: 4,
    //   },
    //   logger: window.console,
    //   }
    if (loggingConfig?.console?.enabled) {
      try {
        // Dynamic import keeps console plugin separate and only loads when needed
        const { getRecordConsolePlugin } = await import('@amplitude/rrweb-plugin-console-record');
        plugins.push(getRecordConsolePlugin({ level: loggingConfig.console.levels }));
      } catch (error) {
        this.loggerProvider.warn('Failed to load console plugin:', error);
      }
    }

    return plugins.length > 0 ? plugins : undefined;
  }

  private async getRecordFunction(): Promise<RecordFunction | null> {
    if (this.recordFunction) {
      return this.recordFunction;
    }

    try {
      const { record } = await import('@amplitude/rrweb-record');
      this.recordFunction = record;
      return record;
    } catch (error) {
      this.loggerProvider.warn('Failed to load rrweb-record module:', error);
      return null;
    }
  }

  async recordEvents(shouldLogMetadata = true) {
    if (this.recordEventsInFlight) {
      this.recordEventsPendingShouldLogMetadata = shouldLogMetadata;
      return;
    }
    this.recordEventsInFlight = true;
    try {
      await this._recordEvents(shouldLogMetadata);
      while (this.recordEventsPendingShouldLogMetadata !== null) {
        const pendingArgs = this.recordEventsPendingShouldLogMetadata;
        this.recordEventsPendingShouldLogMetadata = null;
        await this._recordEvents(pendingArgs);
      }
    } finally {
      this.recordEventsInFlight = false;
      this.recordEventsPendingShouldLogMetadata = null;
    }
  }

  private shouldAbandonRecordStart(generation: number): boolean {
    return !this.recordingEnabled || generation !== this.recordingGeneration;
  }

  private async _recordEvents(shouldLogMetadata = true) {
    const config = this.config;
    const shouldRecord = this.getShouldRecord();
    const sessionId = this.identifiers?.sessionId;
    if (!shouldRecord || !sessionId || !config) {
      // Stop any recorder left running from a previous session. Its emit
      // callback holds the previous session id, so it would otherwise keep
      // uploading events under that id.
      if (this.recordCancelCallback || this.crossOriginParentSignalCleanup) this.stopRecordingEvents();
      return;
    }
    if (this.isWaitingForNewSession(config, sessionId)) {
      this.loggerProvider.log(`Session ${sessionId} has expired, waiting for a new session before recording.`);
      return;
    }
    this.markRecordingStarted(sessionId, config.apiKey);
    this.stopRecordingEvents();
    const generation = this.recordingGeneration;

    const recordFunction = await this.getRecordFunction();

    // May be undefined if cannot import rrweb-record
    if (!recordFunction || this.shouldAbandonRecordStart(generation)) {
      return;
    }

    const frames = config.crossOriginIframes?.enabled ? config.crossOriginIframes : undefined;
    const childMode = !!frames && isInIframe();
    const coordinateChildren = frames?.coordinateChildren !== false;
    const { allowedParentOrigins, allowedChildOrigins } = frames ?? {};
    const unsupported =
      (allowedChildOrigins !== undefined || allowedParentOrigins !== undefined) &&
      recordFunction.supportsIframeOrigins !== true;
    const crossOriginIframesEnabled = !!frames && !unsupported;
    if (frames && !this.warnedIframeConfig) {
      if (unsupported) {
        this.loggerProvider.warn(
          'Cross-origin iframe recording disabled: upgrade the recorder to support iframe origins.',
        );
      } else {
        if (allowedChildOrigins === undefined) {
          this.loggerProvider.warn(
            'crossOriginIframes.allowedChildOrigins is unset; any embedded frame can relay events.',
          );
        }
        if (childMode && allowedParentOrigins === undefined) {
          this.loggerProvider.warn(
            'crossOriginIframes.allowedParentOrigins is unset; any parent can receive this frame’s recording.',
          );
        }
      }
      this.warnedIframeConfig = true;
    }
    // Older recorders ignore unknown options. Keep ordinary top-level recording,
    // but never fall back to an unrestricted relay or a standalone child upload.
    if (childMode && unsupported) return;

    await this.initializeNetworkObservers();
    if (this.shouldAbandonRecordStart(generation)) {
      return;
    }

    const networkLoggingConfig = config.loggingConfig?.network;
    const trackUrl = getServerUrl(config.serverZone, config.trackServerUrl);
    const ignoredUrls = [SESSION_REPLAY_SERVER_URL, SESSION_REPLAY_EU_URL, SESSION_REPLAY_STAGING_URL, trackUrl];
    const startNetworkObservers = () =>
      this.networkObservers?.start((event: NetworkRequestEvent) => {
        if (ignoredUrls.some((url) => event.url.startsWith(url))) return;
        void this.addCustomRRWebEvent(CustomRRwebEvent.FETCH_REQUEST, event);
      }, networkLoggingConfig);
    const { interactionConfig, loggingConfig } = config;

    const hooks = interactionConfig?.enabled
      ? {
          mouseInteraction:
            this.eventsManager &&
            this.clickHandler?.createHook({
              eventsManager: this.eventsManager,
              sessionId,
              deviceIdFn: this.getDeviceId.bind(this),
              mirror: recordFunction.mirror,
              ugcFilterRules: interactionConfig.ugcFilterRules ?? [],
              performanceOptions: config.performanceConfig?.interaction,
            }),
          scroll: this.scrollHook,
        }
      : {};

    const ugcFilterRules =
      interactionConfig?.enabled && interactionConfig.ugcFilterRules ? interactionConfig.ugcFilterRules : [];

    this.loggerProvider.log(`Session Replay capture beginning for ${sessionId}.`);

    const onStartError = (error: unknown) => {
      this.useSemanticAdapter((adapter) => adapter.stop());
      this.loggerProvider.warn('Failed to initialize session replay:', error);
    };
    try {
      const coordinatedChild = childMode && coordinateChildren;
      const plugins = coordinatedChild ? undefined : await this.getRecordingPlugins(loggingConfig);
      if (this.shouldAbandonRecordStart(generation)) return;

      // A manual start can race the async init. Let the queued pass consume
      // that request so it doesn't tear down a just-started child or handshake.
      if (childMode && this.recordEventsPendingShouldLogMetadata !== null) return;
      const startOnSetup = this.startChildRecordingOnSetup;
      this.startChildRecordingOnSetup = false;

      const startRecording = (parentTargetOrigin?: string) => {
        if (coordinatedChild) {
          this.networkObservers?.stop();
          startNetworkObservers();
          this._recordEventsInChildMode(
            recordFunction,
            sessionId,
            config,
            hooks,
            parentTargetOrigin,
            allowedChildOrigins,
          );
          return;
        }
        startNetworkObservers();
        this.prepareSemanticCapture(config, sessionId);
        this.recordCancelCallback = recordFunction({
          ...this.buildRRWebRecordOptions(
            config,
            hooks,
            (event: eventWithTime) => {
              if (this.shouldOptOut() || !this.recordingEnabled) {
                this.loggerProvider.log(
                  this.shouldOptOut()
                    ? `Opting session ${sessionId} out of recording due to optOut config.`
                    : `Session Replay capture stopping for ${sessionId}.`,
                );
                this.stopRecordingEvents();
                this.sendEvents();
                return;
              }

              if (event.type === RRWebEventType.Meta) {
                event.data.href = getPageUrl(event.data.href, ugcFilterRules);
              }

              if (this.eventCompressor) {
                // Schedule processing during idle time if the browser supports requestIdleCallback
                this.eventCompressor.enqueueEvent(event, sessionId);
              } else {
                // eventCompressor is not yet ready (concurrent call racing _init()).
                // Buffer the event so it can be flushed once the compressor is initialized.
                this.pendingEmitEvents.push({ event, sessionId });
              }
              this.useSemanticAdapter((adapter) => adapter.event(event));
            },
            'Error while capturing replay: ',
          ),
          plugins,
          recordCrossOriginIframes: crossOriginIframesEnabled,
          allowedChildOrigins: crossOriginIframesEnabled ? allowedChildOrigins : undefined,
          parentTargetOrigin,
        });

        if (this.recordCancelCallback) this.useSemanticAdapter((adapter) => adapter.recordingReady());

        if (crossOriginIframesEnabled) {
          this.crossOriginIframeCoordinator = new CrossOriginIframeCoordinator();
          this.crossOriginIframeCoordinator.start(coordinateChildren, allowedChildOrigins);
        }

        void this.addCustomRRWebEvent(CustomRRwebEvent.DEBUG_INFO);
        if (shouldLogMetadata) {
          void this.addCustomRRWebEvent(CustomRRwebEvent.METADATA, this.metadata);
        }
      };
      if (childMode && (coordinateChildren || allowedParentOrigins !== undefined)) {
        this.crossOriginParentSignalCleanup = listenForParentSignals({
          allowedParentOrigins,
          coordinateChildren,
          startOnSetup: !coordinateChildren || (startOnSetup && allowedParentOrigins !== undefined),
          onStart: (parentTargetOrigin) => {
            if (
              this.shouldAbandonRecordStart(generation) ||
              this.config !== config ||
              this.identifiers?.sessionId !== sessionId ||
              !this.getShouldRecord()
            ) {
              return;
            }
            try {
              startRecording(parentTargetOrigin);
            } catch (error) {
              onStartError(error);
            }
          },
          onStop: () => {
            // Keep the parent listener for subsequent stop/start cycles.
            try {
              this.crossOriginIframeCoordinator?.stop();
              this.crossOriginIframeCoordinator = null;
              this.networkObservers?.stop();
              this.recordCancelCallback && this.recordCancelCallback();
              this.recordCancelCallback = null;
            } catch (error) {
              this.loggerProvider.warn(
                `Error occurred while stopping child iframe replay capture: ${(error as Error).toString()}`,
              );
            }
          },
        });
        if (startOnSetup && allowedParentOrigins === undefined) startRecording();
      } else {
        startRecording();
      }
    } catch (error) {
      onStartError(error);
    }
  }

  private useSemanticAdapter(operation: (adapter: ReplaySemanticAdapter) => void): void {
    const adapter = this.semanticAdapter;
    if (!adapter) return;
    try {
      operation(adapter);
    } catch (error) {
      // A supplied controller must not interrupt rrweb recording or its teardown.
      this.semanticAdapter = undefined;
      this.loggerProvider.debug('Semantic capture failed:', error);
      try {
        adapter.stop();
      } catch (stopError) {
        this.loggerProvider.debug('Semantic capture stop failed:', stopError);
      }
    }
  }

  private prepareSemanticCapture(config: SessionReplayJoinedConfig, sessionId: string | number): void {
    const scope = getGlobalScope() as Window | undefined;
    if (!scope?.document) return;
    const semanticCapture = config.semanticCapture;
    const createCapture = semanticCapture?.createCapture;
    if (!semanticCapture?.enabled || typeof createCapture !== 'function') {
      this.useSemanticAdapter((adapter) => adapter.stop());
      this.useSemanticAdapter((adapter) => adapter.prepare({ enabled: false }, sessionId));
      return;
    }
    if (this.semanticAdapter?.createCapture !== createCapture) {
      this.useSemanticAdapter((adapter) => adapter.stop());
      this.semanticAdapter = undefined;
      try {
        this.semanticAdapter = new ReplaySemanticAdapter(createCapture, {
          document: scope.document,
          window: scope,
          sdk: `@amplitude/session-replay-browser@${VERSION}`,
          getPrivacy: () => this.config?.privacyConfig ?? {},
          getIdentity: () => getSemanticIdentity(scope),
          getAnalyticsContext: () => this.config?.semanticAnalyticsContext ?? { present: false, autocapture: [] },
          inlineStylesheet: config.shouldInlineStylesheet,
          emit: (event) => {
            if (this.recordCancelCallback && this.recordFunction) {
              try {
                this.recordFunction.addCustomEvent(`amp-semantic/${event.name}`, event.payload);
              } catch (error) {
                this.loggerProvider.debug('Error while adding semantic replay capture event:', error);
              }
            }
          },
          onError: (error) => this.loggerProvider.debug('Semantic capture error:', error),
        });
      } catch (error) {
        this.loggerProvider.debug('Semantic capture initialization failed:', error);
        return;
      }
    }
    this.useSemanticAdapter((adapter) => adapter.prepare(semanticCapture, sessionId));
  }

  private buildRRWebRecordOptions(
    config: SessionReplayJoinedConfig,
    hooks: { mouseInteraction?: any; scroll?: scrollCallback },
    emit: (event: eventWithTime) => void,
    errorLogPrefix: string,
  ): Parameters<RecordFunction>[0] {
    const { privacyConfig } = config;
    return {
      emit,
      inlineStylesheet: config.shouldInlineStylesheet,
      inlineImages: config.inlineImages,
      hooks,
      ...createPrivacyRecorderOptions(privacyConfig, () => this.currentPageUrl),
      applyBackgroundColorToBlockedElements: config.applyBackgroundColorToBlockedElements,
      ...(config.fullSnapshotIntervalMs !== undefined && { checkoutEveryNms: config.fullSnapshotIntervalMs }),
      recordCanvas: false,
      captureAdoptedStyleSheets: config.captureAdoptedStyleSheets,
      // Strip nodes that are never rendered by the rrweb replay player.
      // None of these affect visual fidelity; omitting them reduces snapshot size.
      slimDOMOptions: {
        script: true,
        comment: true,
        headFavicon: true,
        headWhitespace: true,
        headMetaDescKeywords: true,
        headMetaSocial: true,
        headMetaRobots: true,
        headMetaHttpEquiv: true,
        headMetaAuthorship: true,
        headMetaVerification: true,
      },
      errorHandler: (error: unknown) => {
        const typedError = error as Error & { _external_?: boolean };
        // styled-components relies on this error being thrown and bubbled up, rrweb is otherwise suppressing it
        if (typedError.message.includes('insertRule') && typedError.message.includes('CSSStyleSheet')) {
          throw typedError;
        }
        // rrweb monkey-patches window functions like CSSStyleSheet.insertRule; errors from external callers
        // (e.g. styled-components) must be re-thrown so they aren't silently swallowed.
        if (typedError._external_) {
          throw typedError;
        }
        this.loggerProvider.warn(errorLogPrefix, typedError.toString());
        // Return true so that we don't clutter user's consoles with internal rrweb errors
        return true;
      },
    };
  }

  private _recordEventsInChildMode(
    recordFunction: RecordFunction,
    sessionId: string | number,
    config: SessionReplayJoinedConfig,
    hooks: { mouseInteraction?: any; scroll?: scrollCallback },
    parentTargetOrigin?: string,
    allowedChildOrigins?: readonly string[],
  ) {
    // In child mode, rrweb detects window.parent !== window and routes events via
    // postMessage to the parent instead of calling emit. The emit callback is unused.
    // Note: recording plugins (URL tracking, console capture) are intentionally omitted
    // here — the child's events are merged into the parent stream, so URL changes inside
    // the iframe should not be recorded as parent page-view events.
    try {
      // Stop only the previous rrweb recording. Do NOT call stopRecordingEvents() here:
      // that would clear crossOriginParentSignalCleanup — the very listener that invoked
      // this method — making the child permanently deaf to subsequent stop/start cycles.
      this.recordCancelCallback && this.recordCancelCallback();
      this.recordCancelCallback = null;
      this.crossOriginIframeCoordinator?.stop();
      this.recordCancelCallback = recordFunction({
        ...this.buildRRWebRecordOptions(
          config,
          hooks,
          () => {
            // no-op: child events are forwarded to parent via postMessage by rrweb
          },
          'Error while capturing replay (child iframe): ',
        ),
        recordCrossOriginIframes: true, // child mode is only entered when crossOriginIframes.enabled is true
        parentTargetOrigin,
        allowedChildOrigins,
      });
      this.crossOriginIframeCoordinator = new CrossOriginIframeCoordinator();
      // Existing nested frames did not auto-start their children. Opt into
      // coordination for the next level by naming those children explicitly.
      this.crossOriginIframeCoordinator.start(allowedChildOrigins !== undefined, allowedChildOrigins);
      this.loggerProvider.log(`Session Replay child iframe capture beginning for session ${sessionId}.`);
    } catch (error) {
      this.loggerProvider.warn('Failed to initialize session replay in child iframe mode:', error);
    }
  }

  addCustomRRWebEvent = async (
    eventName: CustomRRwebEvent,
    eventData: { [key: string]: any } = {},
    addStorageInfo = true,
  ) => {
    try {
      let debugInfo: DebugInfo | undefined = undefined;
      const config = this.config;
      // Only add debug info for non-metadata events
      if (config && eventName !== CustomRRwebEvent.METADATA) {
        debugInfo = {
          config: getDebugConfig(config),
          version: VERSION,
        };
        if (addStorageInfo) {
          const storageSizeData = await getStorageSize();
          debugInfo = {
            ...storageSizeData,
            ...debugInfo,
          };
        }
      }
      // Check first to ensure we are recording
      if (this.recordCancelCallback && this.recordFunction) {
        this.recordFunction.addCustomEvent(eventName, {
          ...eventData,
          ...debugInfo,
        });
      } else {
        this.loggerProvider.debug(
          `Not able to add custom replay capture event ${eventName} due to no ongoing recording.`,
        );
      }
    } catch (e) {
      this.loggerProvider.debug('Error while adding custom replay capture event: ', e);
    }
  };

  stopRecordingEvents = () => {
    try {
      this.crossOriginParentSignalCleanup?.();
      this.crossOriginParentSignalCleanup = null;
      this.crossOriginIframeCoordinator?.stop();
      this.crossOriginIframeCoordinator = null;
      this.useSemanticAdapter((adapter) => adapter.stop());
      this.loggerProvider.log('Session Replay capture stopping.');
      this.recordCancelCallback && this.recordCancelCallback();
      this.recordCancelCallback = null;
      this.networkObservers?.stop();
    } catch (error) {
      const typedError = error as Error;
      this.loggerProvider.warn(`Error occurred while stopping replay capture: ${typedError.toString()}`);
    }
  };

  getDeviceId() {
    return this.identifiers?.deviceId;
  }

  getSessionId() {
    return this.identifiers?.sessionId;
  }

  start() {
    return returnWrapper(this._start());
  }

  private async _start() {
    this.recordingEnabled = true;
    this.startChildRecordingOnSetup = true;
    await this.recordEvents();
  }

  stop() {
    this.recordingEnabled = false;
    this.startChildRecordingOnSetup = false;
    this.recordingGeneration++;
    this.cancelHiddenSend();
    this.windowFocus.stop();
    this.stopRecordingEvents();
    this.sendEvents();
  }

  async flush(useRetry = false) {
    // Intentionally not gated on min_session_duration_ms. flush() forwards payloads
    // already queued in trackDestination, and every code path that queues into it —
    // sendCurrentSequenceEvents, addEvent's batch-split path, sendStoredEvents reading
    // sequencesToSend from IDB — has already passed the gate at the time of queuing.
    // A duplicate gate here would be unreachable.
    return this.eventsManager?.flush(useRetry);
  }

  shutdown() {
    this.recordingEnabled = false;
    this.startChildRecordingOnSetup = false;
    this.recordingGeneration++;
    this.cancelHiddenSend();
    this.windowFocus.stop();
    this.urlChangeCleanup?.();
    this.crossOriginParentSignalCleanup?.();
    this.crossOriginParentSignalCleanup = null;
    this.teardownEventListeners(true);
    this.stopRecordingEvents();
    this.sendEvents();
  }

  private mapSDKType(sdkType: string | undefined) {
    if (sdkType === 'plugin') {
      return '@amplitude/plugin-session-replay-browser';
    }

    if (sdkType === 'segment') {
      return '@amplitude/segment-session-replay-plugin';
    }

    return null;
  }

  private setMetadata(
    sessionId: string | number | undefined,
    joinedConfig: SessionReplayJoinedConfig,
    localConfig: SessionReplayLocalConfig,
    remoteConfig: SessionReplayRemoteConfig | undefined,
    replaySDKVersion: string | undefined,
    standaloneSDKVersion: string | undefined,
    sdkType: string | undefined,
  ) {
    const hashValue = sessionId?.toString() ? generateHashCode(sessionId.toString()) : undefined;

    this.metadata = {
      joinedConfig,
      localConfig,
      remoteConfig,
      sessionId,
      hashValue,
      sampleRate: joinedConfig.sampleRate,
      replaySDKType: this.mapSDKType(sdkType),
      replaySDKVersion,
      standaloneSDKType: '@amplitude/session-replay-browser',
      standaloneSDKVersion,
    };
  }

  private async initializeNetworkObservers(): Promise<void> {
    if (this.config?.loggingConfig?.network?.enabled && !this.networkObservers) {
      try {
        const { NetworkObservers: NetworkObserversClass } = await import('./observers');
        this.networkObservers = new NetworkObserversClass();
      } catch (error) {
        this.loggerProvider.warn('Failed to import or instantiate NetworkObservers:', error);
      }
    }
  }
}
