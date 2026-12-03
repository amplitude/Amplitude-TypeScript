import { AmplitudeReturn, ServerZone } from '@amplitude/analytics-core';
import type { Event } from '@amplitude/analytics-types';
import { SessionReplayJoinedConfig, SessionReplayLocalConfig, SessionReplayVersion } from '../config/types';

export interface SessionReplayTargetingInput {
  event?: Event;
  userProperties?: { [key: string]: any };
  page?: { url?: string };
}

export type StorageData = {
  totalStorageSize: number;
  percentOfQuota: number;
  usageDetails: string;
};

export interface DebugInfo extends Partial<StorageData> {
  config: SessionReplayJoinedConfig;
  version: string;
}

export type Events = string[];

export type StoreType = 'memory' | 'idb';

export type EventType = 'replay' | 'interaction';

export type ConsoleLogLevel = 'info' | 'log' | 'warn' | 'error';

export interface SessionReplayDestinationSessionMetadata {
  type: EventType;
  sessionId: string | number;
  deviceId: string | undefined;
  version?: SessionReplayVersion;
}

export type SessionReplayDestination = {
  events: Events;
  flushMaxRetries?: number;
  apiKey?: string;
  sampleRate: number;
  serverZone?: keyof typeof ServerZone;
  onComplete: () => Promise<void>;
  /**
   * Called instead of `onComplete` when every attempt failed with a transient error and the
   * batch is kept for the next page load. Lets the store count such failures and eventually
   * drop the batch. Not called for batches without a stored record.
   */
  onRetryExhausted?: () => Promise<void>;
} & SessionReplayDestinationSessionMetadata;

export interface SessionReplayDestinationContext extends SessionReplayDestination {
  attempts: number;
  timeout: number;
}

export interface SendingSequencesReturn<KeyType> {
  sequenceId: KeyType;
  sessionId: string | number;
  events: Events;
  /**
   * Device id the batch was first sent with. Persisted so a batch re-sent on a later page
   * load keeps its original replay id even if the device id has changed since. Absent on
   * records written by older SDK versions and on batches promoted from another tab.
   */
  deviceId?: string;
}

/**
 * This interface is not guaranteed to be stable, yet.
 */
export interface EventsStore<KeyType> {
  getSequencesToSend(): Promise<SendingSequencesReturn<KeyType>[] | undefined>;
  /**
   * Moves current sequence of events to long term storage and resets short term storage.
   * `deviceId` is persisted with the moved batch (see SendingSequencesReturn.deviceId).
   */
  storeCurrentSequence(
    sessionId: string | number,
    deviceId?: string,
  ): Promise<SendingSequencesReturn<KeyType> | undefined>;
  /**
   * Adds events to the current IDB sequence. Returns events that should be
   * sent to the track destination right away if should split events is true.
   */
  addEventToCurrentSequence(
    sessionId: string | number,
    event: string,
    deviceId?: string,
  ): Promise<SendingSequencesReturn<KeyType> | undefined>;
  /**
   * Returns the sequence id associated with the events batch.
   * @returns the new sequence id or undefined if it cannot be determined or on any error.
   */
  storeSendingEvents(sessionId: string | number, events: Events): Promise<KeyType | undefined>;
  /**
   * Permanently removes the events batch for the session/sequence pair.
   */
  cleanUpSessionEventsStore(sessionId: string | number, sequenceId?: KeyType): Promise<void>;
  /**
   * Records that the batch exhausted its retries on transient failures. The batch stays
   * stored for the next page load until this has happened MAX_RETRY_EXHAUSTED_COUNT times,
   * then it is removed. A store that does not outlive the page removes it right away.
   */
  markRetryExhausted(sessionId: string | number, sequenceId?: KeyType): Promise<void>;
}
export interface SessionIdentifiers {
  /**
   * Sets an identifier for the device running your application.
   */
  deviceId?: string;
  /**
   * Sets an identifier for the users current session. The value must be in milliseconds since epoch (Unix Timestamp).
   */
  sessionId?: string | number;
  sessionReplayId?: string;
}

export type SessionReplayOptions = Omit<Partial<SessionReplayLocalConfig & SessionIdentifiers>, 'apiKey'>;

export interface AmplitudeSessionReplay {
  init: (apiKey: string, options: SessionReplayOptions) => AmplitudeReturn<void>;
  setSessionId: (sessionId: string | number, deviceId?: string) => AmplitudeReturn<void>;
  getSessionId: () => string | number | undefined;
  getSessionReplayProperties: () => { [key: string]: boolean | string | null };
  evaluateTargetingAndCapture: (
    targetingParams: SessionReplayTargetingInput,
    isInit?: boolean,
    forceRestart?: boolean,
    forceTargetingReevaluation?: boolean,
  ) => Promise<void>;
  flush: (useRetry: boolean) => Promise<void>;
  /**
   * Start or resume session replay recording.
   * Recording still respects sample rate, targeting, opt-out, and remote capture flags.
   */
  start: () => AmplitudeReturn<void>;
  /**
   * Stop session replay recording without tearing down the SDK.
   * Call {@link AmplitudeSessionReplay.start} to resume. Prefer {@link AmplitudeSessionReplay.shutdown}
   * when you want to fully discontinue collection and remove event listeners.
   */
  stop: () => void;
  shutdown: () => void;
}

export interface SessionReplayTrackDestination {
  /**
   * Enqueues events to be sent.
   */
  sendEventsList: (destinationData: SessionReplayDestination) => void;
  /**
   * Immediately sends queued events.
   */
  flush: (useRetry: boolean) => Promise<void>;
}

export type EventsManagerWithType<EventType, EventDataType> = {
  name: EventType;
  manager: SessionReplayEventsManager<EventType, EventDataType>;
};

export interface SessionReplayEventsManager<Type, Event> {
  /**
   * For each sequence stored in the long term indexed DB send immediately to the track destination.
   */
  sendStoredEvents({ deviceId }: { deviceId: string }): Promise<void>;
  /**
   * Adds an event to the short term storage. If should split based on size or last sent, then send immediately.
   */
  addEvent({
    sessionId,
    event,
    deviceId,
  }: {
    sessionId: string | number;
    event: { type: Type; data: Event };
    deviceId: string;
  }): void;
  /**
   * Move events in short term storage to long term storage and send immediately to the track destination.
   */
  sendCurrentSequenceEvents({ sessionId, deviceId }: { sessionId: string | number; deviceId: string }): void;
  /**
   * Flush the track destination queue immediately. This should invoke sends for all the events in the queue.
   */
  flush(useRetry?: boolean): Promise<void>;
}
