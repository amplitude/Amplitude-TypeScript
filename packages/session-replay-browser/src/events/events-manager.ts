import {
  SessionReplayEventsManager as AmplitudeSessionReplayEventsManager,
  EventsStore,
  EventType,
  StoreType,
} from '../typings/session-replay';

import { SessionReplayJoinedConfig } from '../config/types';
import { MAX_SINGLE_EVENT_SIZE } from '../constants';
import { utf8ByteLength, utf8ByteLengthIfOver } from '../utils/utf8-byte-length';
import { getStorageSize } from '../helpers';
import { PayloadBatcher, SessionReplayTrackDestination } from '../track-destination';
import { SessionReplayEventsIDBStore } from './events-idb-store';
import { InMemoryEventsStore } from './events-memory-store';

export type EventsManagerWithBeacon<Type extends EventType> = AmplitudeSessionReplayEventsManager<Type, string> & {
  /**
   * Returns current pending events (since last flush) for synchronous access on page exit.
   * Used to populate a sendBeacon payload when the page is unloading. Pass a sessionId to
   * get only that session's events; the buffer can briefly hold a previous session's late
   * events (e.g. compression-worker callbacks) after a session change.
   */
  getBeaconEvents(sessionId?: number | string): string[];
  /**
   * Drops all pending beacon events. Used when the session is decided to be below
   * the min duration threshold so its events don't leak into a later session's beacon.
   */
  dropPendingBeaconEvents(): void;
  trackDestination: SessionReplayTrackDestination;
};

/**
 * Min-session-duration gate verdict for a batch, decided per session:
 * - `send`: no gate, or the batch's session has passed it.
 * - `hold`: the batch's session is the current one and hasn't passed yet.
 * - `drop`: the batch's session ended without passing, so it never will.
 * - `buffer` (pre-recording): the session has not matched targeting yet. Events go to a
 *   capped in-memory buffer instead of the store, and are uploaded only if it matches.
 */
export type SendDecision = 'send' | 'hold' | 'drop' | 'buffer';

// Pre-recording: cap on the local buffer, in UTF-8 bytes of serialized events.
export const DEFAULT_PRE_RECORD_MAX_BYTES = 10_000_000;
// Ask for a new full snapshot (a cut point) after this share of the cap has accumulated since
// the last one, so an over-cap buffer can drop its oldest segment and still start with a baseline.
const PRE_RECORD_CHECKOUT_FRACTION = 0.25;
// Full snapshots are expensive on large DOMs; size-triggered ones are at least this far apart.
export const PRE_RECORD_MIN_CHECKOUT_INTERVAL_MS = 30_000;
// Each uploaded pre-record chunk stays well below the 10 MB ingest split threshold.
const PRE_RECORD_CHUNK_BYTES = 1_000_000;
// compressEvent() always serializes `type` first, so a Meta event (type 4, emitted right before
// every FullSnapshot) can be found without JSON.parse.
const META_EVENT_PREFIX = '{"type":4,';

export const createEventsManager = async <Type extends EventType>({
  config,
  minInterval,
  maxInterval,
  maxPersistedEventsSize,
  type,
  payloadBatcher,
  storeType,
  trackDestinationWorkerScript,
  getSendDecision,
  preRecordMaxBufferBytes,
  onPreRecordCheckout,
  onPreRecordAbandon,
}: {
  config: SessionReplayJoinedConfig;
  type: Type;
  minInterval?: number;
  maxInterval?: number;
  maxPersistedEventsSize?: number;
  payloadBatcher?: PayloadBatcher;
  storeType: StoreType;
  trackDestinationWorkerScript?: string;
  getSendDecision?: (sessionId: number) => SendDecision;
  /** Cap on the pre-record buffer in bytes. Defaults to DEFAULT_PRE_RECORD_MAX_BYTES. */
  preRecordMaxBufferBytes?: number;
  /** Pre-recording needs a new full snapshot to cut at. */
  onPreRecordCheckout?: () => void;
  /** Pre-recording can't fit even one full snapshot under the cap; stop pre-recording this session. */
  onPreRecordAbandon?: () => void;
}): Promise<EventsManagerWithBeacon<Type>> => {
  // Configurable per-single-event drop cap (defaults to MAX_SINGLE_EVENT_SIZE); enforced both
  // here as a pre-send backstop and at capture time in EventCompressor.
  const maxSingleEventSize = config.maxSingleEventSizeBytes ?? MAX_SINGLE_EVENT_SIZE;
  const trackDestination = new SessionReplayTrackDestination({
    ...config,
    loggerProvider: config.loggerProvider,
    payloadBatcher,
    workerScript: trackDestinationWorkerScript,
  });

  const getMemoryStore = (): EventsStore<number> => {
    return new InMemoryEventsStore({
      loggerProvider: config.loggerProvider,
      maxInterval,
      minInterval,
      maxPersistedEventsSize,
    });
  };

  let lastKnownDeviceId: string | undefined;
  let usingIdbStore = false;
  let store!: EventsStore<number>;

  const switchToMemoryStore = async () => {
    if (!usingIdbStore) return;
    usingIdbStore = false;
    config.loggerProvider.warn('IDB store is experiencing repeated failures; falling back to in-memory event store.');
    const idbStore = store;
    const sequences = lastKnownDeviceId ? await idbStore.getSequencesToSend() : undefined;
    store = getMemoryStore();
    if (sequences && lastKnownDeviceId) {
      const deviceId = lastKnownDeviceId;
      sequences.forEach((seq) => {
        sendEventsList({
          sequenceId: seq.sequenceId,
          events: seq.events,
          sessionId: seq.sessionId,
          deviceId: seq.deviceId ?? deviceId,
          // These records live in the IDB store, not the memory store `store` now points at.
          sequenceStore: idbStore,
        });
      });
    }
  };

  const getIdbStoreOrFallback = async (): Promise<EventsStore<number>> => {
    const idb = await SessionReplayEventsIDBStore.new(type, {
      loggerProvider: config.loggerProvider,
      minInterval,
      maxInterval,
      maxPersistedEventsSize,
      apiKey: config.apiKey,
      onPersistentFailure: () => {
        void switchToMemoryStore();
      },
    });
    if (!idb) {
      config.loggerProvider.log('Failed to initialize idb store, falling back to memory store.');
      return getMemoryStore();
    }
    usingIdbStore = true;
    return idb;
  };

  store = storeType === 'idb' ? await getIdbStoreOrFallback() : getMemoryStore();

  // Beacon buffer: pending (unsent) event strings for synchronous access on page exit.
  // Each entry carries an absolute index, so concurrent async flushes don't lose events added
  // between the flush call and its resolution, and its sessionId, so marking one session's
  // events as sent never removes another session's. After a session change, a late event for
  // the previous session (e.g. a compression-worker callback) lands behind the current
  // session's held Meta/FullSnapshot; trimming by index alone would drop those.
  let beaconBuffer: { sessionId: number; idx: number; data: string }[] = [];
  let nextBeaconIdx = 0;

  // Removes `sessionId`'s entries with an absolute index below `upToAbsoluteIdx`.
  const advanceBeaconWindow = (sessionId: number, upToAbsoluteIdx: number) => {
    beaconBuffer = beaconBuffer.filter(
      (entry) => String(entry.sessionId) !== String(sessionId) || entry.idx >= upToAbsoluteIdx,
    );
  };

  // Batches split off while the min-session-duration gate is closed. The store splits on a
  // timer (first split ~500ms in), so the first held batch carries the initial FullSnapshot;
  // dropping it leaves the uploaded replay with no baseline to render. They are kept here, in
  // memory only, rather than in the store, so sendStoredEvents can't replay them on a later
  // page load for a session that never passed the gate. Released in order once the same
  // session passes; discarded once its session gets a `drop` verdict.
  //
  // The verdict is per session (getSendDecision), so a late batch for an older session, e.g.
  // a compression-worker callback that lands after a session change, is judged by that
  // session's own verdict and never touches the current session's held batches. Only the
  // current session gets `hold`; MAX_HELD_SESSIONS is a backstop on memory, oldest evicted.
  //
  // Held events also stay in the beacon buffer (they are its oldest entries, so the beacon's
  // prefix trim keeps them first). If the session passes the gate and the page closes before
  // anything releases them, e.g. an idle background tab, the page-leave beacon still carries
  // them. `beaconEndIdx` is the absolute beacon index just past the batch.
  const MAX_HELD_SESSIONS = 2;
  const heldBySession = new Map<number, { events: string[]; beaconEndIdx: number }[]>();

  const holdSequence = (sessionId: number, events: string[], beaconEndIdx: number) => {
    const held = heldBySession.get(sessionId);
    if (held) {
      held.push({ events, beaconEndIdx });
      return;
    }
    heldBySession.set(sessionId, [{ events, beaconEndIdx }]);
    if (heldBySession.size > MAX_HELD_SESSIONS) {
      // Map iterates in insertion order, so the first key is the oldest held session.
      heldBySession.delete(heldBySession.keys().next().value as number);
    }
  };

  // Pre-recording buffer: the current session's events from the start of recording until it
  // matches targeting. Memory only, never in the store (so sendStoredEvents can't upload it on a
  // later page load) and never in the beacon buffer (so an unmatched session never leaves the page).
  //
  // `checkpoints` are indexes of Meta events. Each starts a self-contained segment (Meta +
  // FullSnapshot + incrementals), so the buffer is only ever cut at a checkpoint and always
  // starts with a baseline the player can render. Cut points come from full snapshots requested
  // once enough data has accumulated (`onPreRecordCheckout`). Over the cap, the oldest segments
  // are dropped. If the newest segment alone is over the cap, the buffer is dropped and a new
  // snapshot is requested; if that snapshot alone is over the cap, pre-recording gives up for
  // the session (`onPreRecordAbandon`) and capture falls back to starting at the match.
  const preRecordMaxBytes = preRecordMaxBufferBytes ?? DEFAULT_PRE_RECORD_MAX_BYTES;
  const preRecordCheckoutBytes = preRecordMaxBytes * PRE_RECORD_CHECKOUT_FRACTION;
  type PreRecordBuffer = {
    events: string[];
    bytes: number;
    checkpoints: { idx: number; bytesBefore: number; at: number }[];
    checkoutRequested: boolean;
  };
  const preRecordBySession = new Map<number, PreRecordBuffer>();
  // When the buffer last had to be dropped whole, per session. A second forced drop within
  // PRE_RECORD_MIN_CHECKOUT_INTERVAL_MS means the page produces data faster than the cap allows.
  const lastForcedDrop = new Map<number, number>();

  // Deferred: addEvent runs inside the compressor's processing loop, and taking a snapshot
  // synchronously there re-enters it, so events queued before the snapshot would land after it.
  let checkoutScheduled = false;
  const scheduleCheckout = () => {
    if (checkoutScheduled) return;
    checkoutScheduled = true;
    setTimeout(() => {
      checkoutScheduled = false;
      onPreRecordCheckout?.();
    }, 0);
  };

  const requestPreRecordCheckout = (buf: PreRecordBuffer) => {
    if (buf.checkoutRequested) return;
    buf.checkoutRequested = true;
    scheduleCheckout();
  };

  // Drops everything before checkpoint `pos`.
  const trimPreRecordTo = (buf: PreRecordBuffer, pos: number) => {
    const { idx: cut, bytesBefore } = buf.checkpoints[pos];
    buf.events = buf.events.slice(cut);
    buf.bytes -= bytesBefore;
    buf.checkpoints = buf.checkpoints
      .slice(pos)
      .map((c) => ({ idx: c.idx - cut, bytesBefore: c.bytesBefore - bytesBefore, at: c.at }));
  };

  const bufferPreRecordEvent = (sessionId: number, data: string) => {
    // Only the current session can be buffering; anything else is a stale unmatched session.
    for (const key of preRecordBySession.keys()) {
      if (String(key) !== String(sessionId)) preRecordBySession.delete(key);
    }
    for (const key of lastForcedDrop.keys()) {
      if (String(key) !== String(sessionId)) lastForcedDrop.delete(key);
    }
    let buf = preRecordBySession.get(sessionId);
    if (!buf) {
      buf = { events: [], bytes: 0, checkpoints: [], checkoutRequested: false };
      preRecordBySession.set(sessionId, buf);
    }
    if (data.startsWith(META_EVENT_PREFIX)) {
      buf.checkpoints.push({ idx: buf.events.length, bytesBefore: buf.bytes, at: Date.now() });
      buf.checkoutRequested = false;
    } else if (buf.checkpoints.length === 0) {
      // No baseline yet (e.g. the tail of a dropped segment). Not renderable on its own; skip.
      return;
    }
    buf.events.push(data);
    buf.bytes += utf8ByteLength(data);

    if (buf.bytes > preRecordMaxBytes) {
      // Keep the oldest segment boundary that fits under the cap.
      const total = buf.bytes;
      const pos = buf.checkpoints.findIndex((c) => total - c.bytesBefore <= preRecordMaxBytes);
      if (pos > 0) {
        trimPreRecordTo(buf, pos);
      } else if (pos === -1) {
        // The newest segment alone is over the cap. If it is little more than its snapshot, a
        // new snapshot won't fit either; if the last forced drop was recent, the page outpaces
        // the cap. Either way, give up for this session.
        const last = buf.checkpoints[buf.checkpoints.length - 1];
        const snapshotOnly = buf.events.length - last.idx <= 2;
        const previousDrop = lastForcedDrop.get(sessionId);
        const now = Date.now();
        const droppedRecently = previousDrop !== undefined && now - previousDrop < PRE_RECORD_MIN_CHECKOUT_INTERVAL_MS;
        preRecordBySession.delete(sessionId);
        lastForcedDrop.set(sessionId, now);
        if (snapshotOnly || droppedRecently) {
          config.loggerProvider.log(
            snapshotOnly
              ? 'Pre-recording stopped: a full snapshot is larger than the pre-record buffer cap.'
              : 'Pre-recording stopped: the page fills the pre-record buffer faster than it can be trimmed.',
          );
          onPreRecordAbandon?.();
        } else {
          config.loggerProvider.log('Pre-recording buffer over cap; dropping it and taking a new full snapshot.');
          scheduleCheckout();
        }
        return;
      }
    }

    const last = buf.checkpoints[buf.checkpoints.length - 1];
    if (
      buf.bytes - last.bytesBefore >= preRecordCheckoutBytes &&
      Date.now() - last.at >= PRE_RECORD_MIN_CHECKOUT_INTERVAL_MS
    ) {
      requestPreRecordCheckout(buf);
    }
  };

  const flushPreRecord = (sessionId: number, deviceId: string) => {
    const buf = preRecordBySession.get(sessionId);
    preRecordBySession.delete(sessionId);
    if (!buf || buf.events.length === 0) return;
    config.loggerProvider.log(
      `Uploading ${buf.events.length} pre-recorded event(s) (${Math.round(
        buf.bytes / 1024,
      )} KB) for session ${sessionId}.`,
    );
    let chunk: string[] = [];
    let chunkBytes = 0;
    for (const e of buf.events) {
      const size = utf8ByteLength(e);
      if (chunk.length > 0 && chunkBytes + size > PRE_RECORD_CHUNK_BYTES) {
        sendEventsList({ events: chunk, sessionId, deviceId });
        chunk = [];
        chunkBytes = 0;
      }
      chunk.push(e);
      chunkBytes += size;
    }
    if (chunk.length > 0) sendEventsList({ events: chunk, sessionId, deviceId });
  };

  /**
   * Immediately sends events to the track destination.
   */
  const sendEventsList = ({
    events: rawEvents,
    sessionId,
    deviceId,
    sequenceId,
    // The store this batch's record lives in. Bound now: a mid-page fallback to the memory store
    // reassigns `store`, and its sequence ids overlap with the IDB store's.
    sequenceStore = store,
  }: {
    events: string[];
    sessionId: string | number;
    deviceId: string;
    sequenceId?: number;
    sequenceStore?: EventsStore<number>;
  }) => {
    // Backstop for events that entered IDB before the per-event size guard in
    // addCompressedEventToManager (e.g. stored by a previous SDK version or via
    // storeCurrentSequence/sendStoredEvents which bypass the capture-time check).
    // Compare UTF-8 byte size, not JS char count, to match the server-side limit.
    let events = rawEvents;
    const oversizedSizes: number[] = [];
    for (let i = 0; i < rawEvents.length; i++) {
      const bytes = utf8ByteLengthIfOver(rawEvents[i], maxSingleEventSize);
      if (bytes === undefined) {
        if (events !== rawEvents) events.push(rawEvents[i]);
        continue;
      }
      if (oversizedSizes.length === 0) {
        events = rawEvents.slice(0, i);
      }
      oversizedSizes.push(bytes);
    }
    if (oversizedSizes.length > 0) {
      config.loggerProvider.warn(
        `Dropping ${
          oversizedSizes.length
        } oversized event(s) from session replay sequence before send. Sizes: ${oversizedSizes
          .map((bytes) => `${Math.round(bytes / 1024)} KB`)
          .join(
            ', ',
          )}. If this recurs, please open a GitHub issue at https://github.com/amplitude/Amplitude-TypeScript/issues or contact Amplitude support.`,
      );
    }
    if (events.length === 0) {
      sequenceStore.cleanUpSessionEventsStore(sessionId, sequenceId).catch((e) => {
        config.loggerProvider.warn('Failed to clean up session replay events store:', e);
      });
      return;
    }

    if (config.debugMode) {
      getStorageSize()
        .then(({ totalStorageSize, percentOfQuota, usageDetails }) => {
          config.loggerProvider.debug(
            `Total storage size: ${totalStorageSize} KB, percentage of quota: ${percentOfQuota}%, usage details: ${usageDetails}`,
          );
        })
        .catch(() => {
          // swallow error
        });
    }

    trackDestination.sendEventsList({
      events: events,
      sessionId: sessionId,
      flushMaxRetries: config.flushMaxRetries,
      apiKey: config.apiKey,
      deviceId: deviceId,
      sampleRate: config.sampleRate,
      serverZone: config.serverZone,
      version: config.version,
      type,
      onComplete: async () => {
        await sequenceStore.cleanUpSessionEventsStore(sessionId, sequenceId);
        return;
      },
      onRetryExhausted: async () => {
        await sequenceStore.markRetryExhausted(sessionId, sequenceId);
      },
    });
  };

  const releaseHeldSequences = (sessionId: number, deviceId: string) => {
    // Pre-recorded events are the oldest of the session, so they go out first.
    flushPreRecord(sessionId, deviceId);
    const held = heldBySession.get(sessionId);
    if (!held) return;
    heldBySession.delete(sessionId);
    held.forEach((seq) => {
      // No sequenceId: the store entry was already cleaned up when the batch was held.
      sendEventsList({ events: seq.events, sessionId, deviceId });
      advanceBeaconWindow(sessionId, seq.beaconEndIdx);
    });
  };

  const sendCurrentSequenceEvents = ({ sessionId, deviceId }: { sessionId: number; deviceId: string }) => {
    lastKnownDeviceId = deviceId;
    // Decide synchronously, before the async store read: asyncSetSessionId switches the
    // current session right after calling sendEvents() for the previous one.
    const decision = getSendDecision?.(sessionId) ?? 'send';
    if (decision !== 'send') {
      if (decision === 'drop') {
        heldBySession.delete(sessionId);
        preRecordBySession.delete(sessionId);
      }
      return;
    }
    // Snapshot the absolute end-index before the async store read so that any events
    // pushed after this point are NOT considered sent and remain in the beacon buffer.
    const snapshotAbsIdx = nextBeaconIdx;
    store
      .storeCurrentSequence(sessionId, deviceId)
      .then((currentSequence) => {
        // Inside the .then so batches held by earlier, still-pending addEvent calls are
        // already in heldBySession, and they are queued ahead of the current sequence.
        releaseHeldSequences(sessionId, deviceId);
        if (currentSequence) {
          advanceBeaconWindow(sessionId, snapshotAbsIdx);
          sendEventsList({
            sequenceId: currentSequence.sequenceId,
            events: currentSequence.events,
            sessionId: currentSequence.sessionId,
            deviceId,
          });
        }
      })
      .catch((e) => {
        config.loggerProvider.warn('Failed to get current sequence of session replay events for session:', e);
      });
  };

  const sendStoredEvents = async ({ deviceId }: { deviceId: string }) => {
    lastKnownDeviceId = deviceId;
    const sequencesToSend = await store.getSequencesToSend();
    if (!sequencesToSend?.length) {
      return;
    }
    config.loggerProvider.log(`Draining ${sequencesToSend.length} stored sequence(s) from previous session.`);
    // These persisted sequences are about to be enqueued back-to-back. Without
    // coalescing they flush as N separate POSTs — a request flood on page load. Mark the
    // imminent flush to merge same-identity batches (the enqueues below are synchronous, so
    // the whole backlog lands in the queue before the deferred flush consumes the flag). Skip
    // the single-sequence case where there's nothing to merge.
    if (sequencesToSend.length > 1) {
      trackDestination.markCoalesceNextFlush();
    }
    sequencesToSend.forEach((sequence) => {
      sendEventsList({
        sequenceId: sequence.sequenceId,
        events: sequence.events,
        sessionId: sequence.sessionId,
        // The device id the batch was first sent with keeps its original replay id. Records
        // from older SDK versions (and batches promoted from another tab) have none.
        deviceId: sequence.deviceId ?? deviceId,
      });
    });
  };

  const addEvent = ({
    event,
    sessionId,
    deviceId,
  }: {
    event: { type: Type; data: string };
    sessionId: number;
    deviceId: string;
  }) => {
    lastKnownDeviceId = deviceId;
    // Decide synchronously before the async store write, for the same reason as
    // sendCurrentSequenceEvents.
    const decision = getSendDecision?.(sessionId) ?? 'send';
    if (decision === 'buffer') {
      // Not in the store (so sendStoredEvents can't upload it on a later page load) and not in
      // the beacon buffer (so an unmatched session never leaves the page).
      bufferPreRecordEvent(sessionId, event.data);
      return;
    }
    // Record the absolute index of this event in the beacon buffer before the async
    // store operation. If a batch split occurs, we advance the window up to (but not
    // including) this event so that it starts the next pending window.
    const absIdx = nextBeaconIdx++;
    beaconBuffer.push({ sessionId, idx: absIdx, data: event.data });
    store
      .addEventToCurrentSequence(sessionId, event.data, deviceId)
      .then((sequenceToSend) => {
        if (decision === 'send') {
          // First event recorded after the session passed the gate: send what was held
          // while it was closed, ahead of any batch split off by this event.
          releaseHeldSequences(sessionId, deviceId);
        } else if (decision === 'drop') {
          heldBySession.delete(sessionId);
          preRecordBySession.delete(sessionId);
          // A session that never passed the gate: nothing of it should reach a beacon.
          advanceBeaconWindow(sessionId, Infinity);
        }
        if (sequenceToSend) {
          if (decision !== 'send') {
            // The split atomically moved events to sequencesToSend; without cleanup
            // they would be unconditionally replayed on next page load via
            // sendStoredEvents, bypassing the min session duration gate. On `hold`, keep
            // the events in memory so they can still be sent once this session passes.
            // They stay in the beacon buffer: the page-leave beacon is gated on the same
            // threshold, and asyncSetSessionId drops the buffer on a session change.
            store.cleanUpSessionEventsStore(sequenceToSend.sessionId, sequenceToSend.sequenceId).catch((e) => {
              config.loggerProvider.warn('Failed to clean up gated session replay sequence:', e);
            });
            if (decision === 'hold') holdSequence(sessionId, sequenceToSend.events, absIdx);
            return;
          }
          // Events before absIdx belong to the split batch being sent; advance window.
          advanceBeaconWindow(sessionId, absIdx);
          sendEventsList({
            sequenceId: sequenceToSend.sequenceId,
            events: sequenceToSend.events,
            sessionId: sequenceToSend.sessionId,
            deviceId,
          });
        }
      })
      .catch((e) => {
        config.loggerProvider.warn('Failed to add event to session replay capture:', e);
      });
  };

  async function flush(useRetry = false) {
    return trackDestination.flush(useRetry);
  }

  const getBeaconEvents = (sessionId?: number | string): string[] =>
    beaconBuffer
      .filter((entry) => sessionId === undefined || String(entry.sessionId) === String(sessionId))
      .map((entry) => entry.data);

  const dropPendingBeaconEvents = () => {
    beaconBuffer = [];
  };

  return {
    sendCurrentSequenceEvents,
    addEvent,
    sendStoredEvents,
    flush,
    getBeaconEvents,
    dropPendingBeaconEvents,
    trackDestination,
  };
};
