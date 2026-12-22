import { DestinationPlugin } from '../types/plugin';
import { DelayedEvent, Event } from '../types/event/event';
import { Delay } from '../types/event/base-event';
import { Result } from '../types/result';
import { Status } from '../types/status';
import {
  Response,
  InvalidResponse,
  PayloadTooLargeResponse,
  RateLimitResponse,
  SuccessResponse,
} from '../types/response';
import {
  INVALID_API_KEY,
  MAX_RETRIES_EXCEEDED_MESSAGE,
  MISSING_API_KEY_MESSAGE,
  STALE_EVENT_OVERWRITTEN_MESSAGE,
  SUCCESS_MESSAGE,
  UNEXPECTED_ERROR_MESSAGE,
} from '../types/messages';
import {
  AMPLITUDE_BATCH_SERVER_URL,
  AMPLITUDE_SERVER_URL,
  EU_AMPLITUDE_BATCH_SERVER_URL,
  EU_AMPLITUDE_SERVER_URL,
  STORAGE_PREFIX,
} from '../types/constants';
import { chunk } from '../utils/chunk';
import { buildResult } from '../utils/result-builder';
import { createServerConfig, RequestMetadata } from '../config';
import { UUID } from '../utils/uuid';
import { IConfig } from '../types/config/core-config';
import { EventCallback } from '../types/event-callback';
import { IDiagnosticsClient } from '../diagnostics/diagnostics-client';
import { isSuccessStatusCode } from '../utils/status-code';
import { getStacktrace } from '../utils/debug';
import { DelayedPayload, Payload } from '../types/payload';

export interface Context {
  event: Event;
  attempts: number;
  statusCodesFromAttempts?: number[];
  callback: EventCallback;
  timeout: number;
  delay?: Delay;
}

type DelayedEventsById = Record<string, Context[]>;

const DEFAULT_AMPLITUDE_SERVER_URLS = new Set([
  AMPLITUDE_SERVER_URL,
  EU_AMPLITUDE_SERVER_URL,
  AMPLITUDE_BATCH_SERVER_URL,
  EU_AMPLITUDE_BATCH_SERVER_URL,
]);

const shouldCompressUploadBodyForRequest = (serverUrl: string, enableRequestBodyCompression = false) => {
  if (DEFAULT_AMPLITUDE_SERVER_URLS.has(serverUrl)) {
    return true;
  }

  return enableRequestBodyCompression;
};

function getErrorMessage(error: unknown) {
  if (error instanceof Error) return error.message;
  return String(error);
}

function isDelayedEvent(event: Event) {
  return event.delay !== undefined && event.delay !== null;
}

export function getResponseBodyString(res: Response) {
  let responseBodyString = '';
  try {
    if ('body' in res) {
      responseBodyString = JSON.stringify(res.body, null, 2);
    }
  } catch {
    // to avoid crash, but don't care about the error, add comment to avoid empty block lint error
  }
  return responseBodyString;
}

export class Destination implements DestinationPlugin {
  name = 'amplitude';
  type = 'destination' as const;

  retryTimeout = 1000;
  throttleTimeout = 30000;
  storageKey = '';
  // this.config is defined in setup() which will always be called first
  // eslint-disable-next-line @typescript-eslint/ban-ts-comment
  // @ts-ignore
  config: IConfig;
  // Indicator of whether events that are scheduled (but not flushed yet).
  // When flush:
  //   1. assign `scheduleId` to `flushId`
  //   2. set `scheduleId` to null
  scheduleId: ReturnType<typeof setTimeout> | null = null;
  // Timeout in milliseconds of current schedule
  scheduledTimeout = 0;
  // Indicator of whether current flush resolves.
  // When flush resolves, set `flushId` to null
  flushId: ReturnType<typeof setTimeout> | null = null;
  queue: Context[] = [];
  // True while unsent events read from storage are being added back to the queue in setup().
  // saveEvents() is skipped meanwhile, so the whole queue is saved once afterwards instead of once per event.
  isRestoringUnsentEvents = false;
  diagnosticsClient: IDiagnosticsClient | undefined;
  inFlightDelayedEvents: Record<string, boolean> = {};

  constructor(context?: { diagnosticsClient: IDiagnosticsClient | undefined }) {
    this.diagnosticsClient = context?.diagnosticsClient;
  }

  async setup(config: IConfig): Promise<undefined> {
    this.config = config;

    this.storageKey = `${STORAGE_PREFIX}_${this.config.apiKey.substring(0, 10)}`;
    const unsent = await this.config.storageProvider?.get(this.storageKey);
    if (unsent && unsent.length > 0) {
      this.isRestoringUnsentEvents = true;
      let results: Promise<Result>[];
      try {
        results = unsent.map((event: Event) => this.execute(event));
      } finally {
        this.isRestoringUnsentEvents = false;
      }
      this.saveEvents();
      void Promise.all(results).catch();
    }

    return Promise.resolve(undefined);
  }

  execute(event: Event): Promise<Result> {
    // Repeated delayed events must not replay stale user-property updates.
    // This also strips properties added by enrichment plugins.
    if (event.delay) delete event.user_properties;
    // Assign insert_id for dropping invalid event later
    if (!event.insert_id) {
      event.insert_id = UUID();
    }

    return new Promise((resolve) => {
      const context = {
        event,
        attempts: 0,
        callback: (result: Result) => resolve(result),
        timeout: 0,
      };
      if (isDelayedEvent(event)) {
        this.removeStaleDelayedEvents(event as DelayedEvent);
      }
      this.queue.push(context);
      this.schedule(this.config.flushIntervalMillis);
      this.saveEvents();
    });
  }

  /**
   * If a stale delayed event is sitting in the queue, and it is not in flight,
   * remove it and resolve as "stale" with status code 0.
   *
   * If a matching delayed event is already in flight, clone `delay` onto the
   * incoming event and set skipRemoval so the in-flight send does not drop the
   * replacement. Earlier replacements waiting on the same send are discarded
   * as stale so only the latest copy remains.
   * @param incomingEvent { Event } the new event to check old events against
   * @returns void
   */
  private removeStaleDelayedEvents(incomingEvent: DelayedEvent) {
    try {
      /* istanbul ignore next */
      this.queue = this.queue.filter((context) => {
        const targetEvent = context.event;

        if (!isDelayedEvent(targetEvent)) {
          return true;
        }

        // target event matches the incoming event if it has the same insert_id and delay id
        // as the incoming event (the incoming event takes precedence)
        const isMatchingEvent =
          targetEvent.delay!.id === incomingEvent.delay.id && targetEvent.insert_id === incomingEvent.insert_id;

        // do not filter out non matching events
        if (!isMatchingEvent) {
          return true;
        }

        // are there delayed events for this delay id currently in flight?
        const areDelayedEventsInFlight = this.inFlightDelayedEvents[incomingEvent.delay.id];

        // if they are, then protect the target event from being removed from the queue
        // after the in-flight send completes by setting skipRemoval on the incoming event
        if (areDelayedEventsInFlight) {
          incomingEvent.delay = { ...incomingEvent.delay, skipRemoval: true };
        }

        // if events are not in flight, or if the target event is marked to skipRemoval,
        // then the incoming event supersedes the target event, and target event should be dropped
        if (!areDelayedEventsInFlight || targetEvent.delay?.skipRemoval) {
          context.callback(buildResult(targetEvent, 0, STALE_EVENT_OVERWRITTEN_MESSAGE));
          return false;
        }

        return true;
      });
      /* istanbul ignore next */
    } catch (e) {
      // swallow error
    }
  }

  removeEventsExceedFlushMaxRetries(list: Context[], statusCode?: number) {
    return list.filter((context) => {
      if (statusCode !== undefined) {
        (context.statusCodesFromAttempts ||= []).push(statusCode);
      }
      context.attempts += 1;
      if (context.attempts < this.config.flushMaxRetries) {
        return true;
      }
      void this.fulfillRequest([context], 500, MAX_RETRIES_EXCEEDED_MESSAGE, context.statusCodesFromAttempts);
      return false;
    });
  }

  scheduleEvents(list: Context[]) {
    list.forEach((context) => {
      this.schedule(context.timeout === 0 ? this.config.flushIntervalMillis : context.timeout);
    });
  }

  // Schedule a flush in timeout when
  // 1. No schedule
  // 2. Timeout greater than existing timeout.
  // This makes sure that when throttled, no flush when throttle timeout expires.
  schedule(timeout: number) {
    if (this.config.offline) {
      return;
    }

    if (this.scheduleId === null || (this.scheduleId && timeout > this.scheduledTimeout)) {
      if (this.scheduleId) {
        clearTimeout(this.scheduleId);
      }
      this.scheduledTimeout = timeout;
      this.scheduleId = setTimeout(() => {
        this.queue = this.queue.map((context) => {
          context.timeout = 0;
          return context;
        });
        void this.flush(true);
      }, timeout);
      return;
    }
  }

  // Mark current schedule is flushed.
  resetSchedule() {
    this.scheduleId = null;
    this.scheduledTimeout = 0;
  }

  // Flush all events regardless of their timeout
  async flush(useRetry = false) {
    // Skip flush if offline
    if (this.config.offline) {
      this.resetSchedule();
      this.config.loggerProvider.debug('Skipping flush while offline.');
      return;
    }

    if (this.flushId) {
      this.resetSchedule();
      this.config.loggerProvider.debug('Skipping flush because previous flush has not resolved.');
      return;
    }

    this.flushId = this.scheduleId;
    this.resetSchedule();

    const list: Context[] = [];
    const delayed: DelayedEventsById = {};
    const later: Context[] = [];
    this.queue.forEach((context) => {
      if (context.timeout !== 0) {
        later.push(context);
      } else if (context.event.delay?.id) {
        const delay = context.event.delay;
        delayed[delay.id] = delayed[delay.id] || [];
        delayed[delay.id].push(context);
      } else {
        list.push(context);
      }
    });

    const batches = chunk(list, this.config.flushQueueSize);

    // Promise.all() doesn't guarantee resolve order.
    // Sequentially resolve to make sure backend receives events in order
    const regularEventBatch = batches.reduce(async (promise, batch) => {
      await promise;
      return await this.send(batch, useRetry);
    }, Promise.resolve());
    const eventPromises = [regularEventBatch];

    if (Object.keys(delayed).length > 0) {
      eventPromises.push(this.sendDelayedEvents(delayed, useRetry));
    }

    await Promise.all(eventPromises);

    // Mark current flush is done
    this.flushId = null;

    this.scheduleEvents(this.queue);
  }

  sendDelayedEvents(delayed: DelayedEventsById, useRetry: boolean) {
    const eventPromises = [];
    try {
      for (const [delayId, contexts] of Object.entries(delayed)) {
        this.inFlightDelayedEvents[delayId] = true;
        const delayedEventsSend = this.send(contexts, useRetry, true);
        eventPromises.push(delayedEventsSend);
        delayedEventsSend.finally(() => {
          delete this.inFlightDelayedEvents[delayId];
        });
      }
    } catch (e) {
      // swallow error
    }
    return eventPromises.reduce(async (promise, batch) => {
      await promise;
      return await batch;
    }, Promise.resolve());
  }

  translatePayloadToDelayedPayload(payload: Payload & Partial<DelayedPayload>, list: Context[]): void {
    const delayedEvents: Event[] = [];
    const instantEvents: Event[] = [];
    const delayedContexts: Context[] = [];
    const instantContexts: Context[] = [];

    list.forEach((context, index) => {
      if (context.event.delay!.timeout) {
        delayedEvents.push(payload.events[index]);
        delayedContexts.push(context);
      } else {
        instantEvents.push(payload.events[index]);
        instantContexts.push(context);
      }
    });

    list.splice(0, list.length, ...delayedContexts, ...instantContexts);

    /* istanbul ignore next */
    payload.timeout = delayedContexts[0]?.event.delay!.timeout ?? 0;
    payload.id = list[0].event.delay!.id;
    payload.events = delayedEvents;
    payload.instant_events = instantEvents;
  }

  async send(list: Context[], useRetry = true, delay?: boolean) {
    if (!this.config.apiKey) {
      return this.fulfillRequest(list, 400, MISSING_API_KEY_MESSAGE);
    }

    const payload: Payload = {
      api_key: this.config.apiKey,
      events: list.map((context) => {
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        const { extra, delay, ...eventWithoutExtra } = context.event;
        return eventWithoutExtra;
      }),
      options: {
        min_id_length: this.config.minIdLength,
      },
      client_upload_time: new Date().toISOString(),
      request_metadata: delay ? undefined : this.config.requestMetadata,
    };
    if (!delay) {
      this.config.requestMetadata = new RequestMetadata();
    }

    try {
      let { serverUrl } = createServerConfig(this.config.serverUrl, this.config.serverZone, this.config.useBatch);
      let shouldCompressUploadBody = shouldCompressUploadBodyForRequest(
        serverUrl,
        this.config.enableRequestBodyCompression,
      );
      if (delay) {
        serverUrl = this.config.delayedEventsServerUrl || `${serverUrl}/delayed`;
        this.translatePayloadToDelayedPayload(payload, list);
        shouldCompressUploadBody = false; // delayed events doesn't support compression
      }
      const res = await this.config.transportProvider.send(serverUrl, payload, shouldCompressUploadBody);
      if (res === null) {
        this.fulfillRequest(list, 0, UNEXPECTED_ERROR_MESSAGE);
        return;
      }
      if (!useRetry) {
        if ('body' in res) {
          this.fulfillRequest(list, res.statusCode, `${res.status}: ${getResponseBodyString(res)}`);
        } else {
          this.fulfillRequest(list, res.statusCode, res.status);
        }
        return;
      }
      this.handleResponse(res, list);
    } catch (e) {
      const errorMessage = getErrorMessage(e);
      this.config.loggerProvider.error(errorMessage);

      this.diagnosticsClient?.recordEvent('analytics.events.unsuccessful.from.catch.error', {
        events: list.map((context) => context.event.event_type),
        message: errorMessage,
        stack_trace: getStacktrace(),
      });

      this.handleResponse({ status: Status.Failed, statusCode: 0 }, list);
    }
  }

  handleResponse(res: Response, list: Context[]) {
    if (!isSuccessStatusCode(res.statusCode)) {
      this.diagnosticsClient?.recordEvent('analytics.events.unsuccessful', {
        events: list.map((context) => context.event.event_type),
        code: res.statusCode,
        status: res.status,
        body: getResponseBodyString(res),
        stack_trace: getStacktrace(),
      });
    }

    const { status } = res;

    switch (status) {
      case Status.Success: {
        this.handleSuccessResponse(res, list);
        break;
      }
      case Status.Invalid: {
        this.handleInvalidResponse(res, list);
        break;
      }
      case Status.PayloadTooLarge: {
        this.handlePayloadTooLargeResponse(res, list);
        break;
      }
      case Status.RateLimit: {
        this.handleRateLimitResponse(res, list);
        break;
      }
      default: {
        // log intermediate event status before retry
        this.config.loggerProvider.warn(`code: ${res.statusCode}, error: ${status}, events: ${list.length}`);
        this.handleOtherResponse(list, res.statusCode);
        break;
      }
    }
  }

  handleSuccessResponse(res: SuccessResponse, list: Context[]) {
    this.fulfillRequest(list, res.statusCode, SUCCESS_MESSAGE);
  }

  handleInvalidResponse(res: InvalidResponse, list: Context[]) {
    if (res.body.missingField || res.body.error.startsWith(INVALID_API_KEY)) {
      this.fulfillRequest(list, res.statusCode, res.body.error);
      return;
    }

    const dropIndex = [
      ...Object.values(res.body.eventsWithInvalidFields),
      ...Object.values(res.body.eventsWithMissingFields),
      ...Object.values(res.body.eventsWithInvalidIdLengths),
      ...res.body.silencedEvents,
    ].flat();
    const dropIndexSet = new Set(dropIndex);

    const retry = list.filter((context, index) => {
      if (dropIndexSet.has(index)) {
        this.fulfillRequest([context], res.statusCode, res.body.error);
        return;
      }
      return true;
    });

    if (retry.length > 0) {
      // log intermediate event status before retry
      this.config.loggerProvider.warn(getResponseBodyString(res));
    }

    const tryable = this.removeEventsExceedFlushMaxRetries(retry, res.statusCode);
    this.scheduleEvents(tryable);
  }

  handlePayloadTooLargeResponse(res: PayloadTooLargeResponse, list: Context[]) {
    if (list.length === 1) {
      this.fulfillRequest(list, res.statusCode, res.body.error);
      return;
    }

    // log intermediate event status before retry
    this.config.loggerProvider.warn(getResponseBodyString(res));

    this.config.flushQueueSize /= 2;

    const tryable = this.removeEventsExceedFlushMaxRetries(list, res.statusCode);
    this.scheduleEvents(tryable);
  }

  handleRateLimitResponse(res: RateLimitResponse, list: Context[]) {
    const dropUserIds = Object.keys(res.body.exceededDailyQuotaUsers);
    const dropDeviceIds = Object.keys(res.body.exceededDailyQuotaDevices);
    const throttledIndex = res.body.throttledEvents;
    const dropUserIdsSet = new Set(dropUserIds);
    const dropDeviceIdsSet = new Set(dropDeviceIds);
    const throttledIndexSet = new Set(throttledIndex);

    const retry = list.filter((context, index) => {
      if (
        (context.event.user_id && dropUserIdsSet.has(context.event.user_id)) ||
        (context.event.device_id && dropDeviceIdsSet.has(context.event.device_id))
      ) {
        this.fulfillRequest([context], res.statusCode, res.body.error);
        return;
      }
      if (throttledIndexSet.has(index)) {
        context.timeout = this.throttleTimeout;
      }
      return true;
    });

    if (retry.length > 0) {
      // log intermediate event status before retry
      this.config.loggerProvider.warn(getResponseBodyString(res));
    }

    const tryable = this.removeEventsExceedFlushMaxRetries(retry, res.statusCode);
    this.scheduleEvents(tryable);
  }

  handleOtherResponse(list: Context[], statusCode?: number) {
    const later = list.map((context) => {
      context.timeout = context.attempts * this.retryTimeout;
      return context;
    });

    const tryable = this.removeEventsExceedFlushMaxRetries(later, statusCode);
    this.scheduleEvents(tryable);
  }

  fulfillRequest(list: Context[], code: number, message: string, statusCodesFromAttempts?: number[]) {
    // Record diagnostics for dropped events (non-success status codes)
    if (!isSuccessStatusCode(code)) {
      this.diagnosticsClient?.increment('analytics.events.dropped', list.length);
      this.diagnosticsClient?.recordEvent('analytics.events.dropped', {
        events: list.map((context) => context.event.event_type),
        code: code,
        message: message,
        stack_trace: getStacktrace(),
      });
    } else {
      this.diagnosticsClient?.increment('analytics.events.sent', list.length);
    }
    this.removeEvents(list);
    list.forEach((context) => {
      const result = buildResult(context.event, code, message);
      if (statusCodesFromAttempts) {
        result.statusCodesFromAttempts = statusCodesFromAttempts;
      }
      context.callback(result);
    });
  }

  /**
   * This is called on
   * 1) new events are added to queue; or
   * 2) response comes back for a request
   *
   * Update the event storage based on the queue
   */
  saveEvents() {
    if (!this.config.storageProvider || this.isRestoringUnsentEvents) {
      return;
    }

    const updatedEvents = this.queue.map((context) => context.event);
    void this.config.storageProvider.set(this.storageKey, updatedEvents);
  }

  /**
   * This is called on response comes back for a request
   */
  removeEvents(eventsToRemove: Context[]) {
    const insertIdsBeingRemoved = new Set(eventsToRemove.map((context) => context.event.insert_id));

    // Remove only the exact fulfilled Context instances so duplicate insert_id events remain queued.
    const toRemove = new Set(eventsToRemove);
    this.queue = this.queue.filter(
      (queuedContext) => !toRemove.has(queuedContext) || queuedContext.event.delay?.skipRemoval,
    );

    this.queue.forEach((context) => {
      if (context.event.delay?.skipRemoval && insertIdsBeingRemoved.has(context.event.insert_id)) {
        delete context.event.delay.skipRemoval;
      }
    });

    this.saveEvents();
  }
}
