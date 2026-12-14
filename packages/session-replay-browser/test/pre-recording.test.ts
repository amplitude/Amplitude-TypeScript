/* eslint-disable @typescript-eslint/unbound-method */
/* eslint-disable @typescript-eslint/no-unsafe-member-access */
/* eslint-disable @typescript-eslint/no-unsafe-assignment */
import { ILogger } from '@amplitude/analytics-core';
import { SessionReplayLocalConfig } from '../src/config/local-config';
import { createEventsManager, PRE_RECORD_MIN_CHECKOUT_INTERVAL_MS, SendDecision } from '../src/events/events-manager';

jest.mock('../src/track-destination');

// Same shape compressEvent() produces: type and timestamp first.
const meta = (ts: number) =>
  JSON.stringify({ type: 4, timestamp: ts, data: { href: 'https://x', width: 1, height: 1 } });
const full = (ts: number, pad = '') => JSON.stringify({ type: 2, timestamp: ts, data: { node: {}, pad } });
const inc = (ts: number, pad = '') => JSON.stringify({ type: 3, timestamp: ts, data: { source: 0, pad } });

const flushPromises = async () => {
  for (let i = 0; i < 5; i++) await Promise.resolve();
};

describe('pre-recording buffer', () => {
  const logger: jest.Mocked<ILogger> = {
    error: jest.fn(),
    log: jest.fn(),
    disable: jest.fn(),
    enable: jest.fn(),
    warn: jest.fn(),
    debug: jest.fn(),
  };
  const SESSION = 123;
  const DEVICE = 'd1';

  const setup = async (maxBufferBytes?: number) => {
    let decision: SendDecision = 'buffer';
    const onPreRecordCheckout = jest.fn();
    const onPreRecordAbandon = jest.fn();
    const config = new SessionReplayLocalConfig('static_key', {
      loggerProvider: logger,
      sampleRate: 1,
    });
    const manager = await createEventsManager<'replay'>({
      config,
      type: 'replay',
      storeType: 'memory',
      getSendDecision: () => decision,
      preRecordMaxBufferBytes: maxBufferBytes,
      onPreRecordCheckout,
      onPreRecordAbandon,
    });
    const sent = manager.trackDestination.sendEventsList as jest.Mock;
    const add = (data: string) =>
      manager.addEvent({ event: { type: 'replay', data }, sessionId: SESSION, deviceId: DEVICE });
    const sentEvents = (): string[] => sent.mock.calls.flatMap((c) => c[0].events as string[]);
    const release = async () => {
      decision = 'send';
      manager.sendCurrentSequenceEvents({ sessionId: SESSION, deviceId: DEVICE });
      await flushPromises();
    };
    return {
      manager,
      add,
      sent,
      sentEvents,
      release,
      onPreRecordCheckout,
      onPreRecordAbandon,
      setDecision: (d: SendDecision) => {
        decision = d;
      },
    };
  };

  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(0);
  });
  afterEach(() => {
    jest.clearAllMocks();
    jest.useRealTimers();
  });

  test('keeps each session in its own buffer and discards a stale one', async () => {
    const { manager, setDecision, sentEvents } = await setup();
    const addTo = (sessionId: number, data: string) =>
      manager.addEvent({ event: { type: 'replay', data }, sessionId, deviceId: DEVICE });
    addTo(1, meta(0));
    addTo(SESSION, meta(1));
    addTo(SESSION, full(1));
    setDecision('send');
    manager.sendCurrentSequenceEvents({ sessionId: 1, deviceId: DEVICE });
    manager.sendCurrentSequenceEvents({ sessionId: SESSION, deviceId: DEVICE });
    await flushPromises();
    expect(sentEvents()).toEqual([meta(1), full(1)]);
  });

  test('buffers without uploading or exposing events to the page-leave beacon', async () => {
    const { add, sent, manager } = await setup();
    add(meta(0));
    add(full(0));
    add(inc(1000));
    manager.sendCurrentSequenceEvents({ sessionId: SESSION, deviceId: DEVICE });
    await flushPromises();
    expect(sent).not.toHaveBeenCalled();
    expect(manager.getBeaconEvents(SESSION)).toEqual([]);
  });

  test('keeps the session from its first event when under the cap', async () => {
    const { add, sentEvents, release } = await setup();
    const events = [meta(0), full(0), inc(60_000), inc(600_000)];
    events.forEach(add);
    await release();
    expect(sentEvents()).toEqual(events);
  });

  test('uploads a large buffer in chunks of about 1 MB', async () => {
    const { add, sent, sentEvents, release } = await setup();
    const big = (ts: number) => JSON.stringify({ type: 3, timestamp: ts, data: { pad: 'x'.repeat(600_000) } });
    const events = [meta(0), full(0), big(1), big(2)];
    events.forEach(add);
    await release();
    expect(sent).toHaveBeenCalledTimes(2);
    expect(sentEvents()).toEqual(events);
  });

  test('uploads the buffer ahead of events recorded after the match', async () => {
    const { add, setDecision, sent } = await setup();
    add(meta(0));
    add(full(0));
    add(inc(1000));

    setDecision('send');
    add(meta(2000)); // rrweb restart on match
    await flushPromises();

    expect(sent.mock.calls[0][0].events).toEqual([meta(0), full(0), inc(1000)]);
  });

  test('keeps the buffer through a min-duration hold and releases it first', async () => {
    const { add, setDecision, sentEvents, release } = await setup();
    add(meta(0));
    add(full(0));
    setDecision('hold');
    add(meta(5000));
    add(full(5000));
    await flushPromises();
    expect(sentEvents()).toEqual([]);

    await release();
    expect(sentEvents().slice(0, 2)).toEqual([meta(0), full(0)]);
    expect(sentEvents()).toContain(meta(5000));
  });

  test('discards the buffer when the session ends without matching', async () => {
    const { add, setDecision, sent, manager, release } = await setup();
    add(meta(0));
    add(full(0));
    setDecision('drop');
    manager.sendCurrentSequenceEvents({ sessionId: SESSION, deviceId: DEVICE });
    await release();
    expect(sent).not.toHaveBeenCalled();
  });

  test('requests a full snapshot once a quarter of the cap has built up, at most every 30s', async () => {
    const { add, onPreRecordCheckout } = await setup(4000);
    add(meta(0));
    add(full(0));
    add(inc(1, 'x'.repeat(1100))); // > 1000 chars since the snapshot, but too soon
    expect(onPreRecordCheckout).not.toHaveBeenCalled();

    jest.setSystemTime(PRE_RECORD_MIN_CHECKOUT_INTERVAL_MS);
    add(inc(2));
    add(inc(3));
    // Deferred out of the compressor's processing loop, and not repeated while pending.
    expect(onPreRecordCheckout).not.toHaveBeenCalled();
    jest.runOnlyPendingTimers();
    expect(onPreRecordCheckout).toHaveBeenCalledTimes(1);

    add(meta(4)); // the requested snapshot arrives and becomes a cut point
    add(full(4));
    expect(onPreRecordCheckout).toHaveBeenCalledTimes(1);
  });

  test('over the cap: drops the oldest segments and keeps the rest', async () => {
    const { add, sentEvents, release, onPreRecordAbandon } = await setup(1000);
    add(meta(0));
    add(full(0));
    add(inc(1, 'a'.repeat(500)));
    add(meta(2));
    add(full(2));
    add(inc(3, 'b'.repeat(400))); // total > 1000: the first segment goes
    expect(onPreRecordAbandon).not.toHaveBeenCalled();

    await release();
    expect(sentEvents()).toEqual([meta(2), full(2), inc(3, 'b'.repeat(400))]);
  });

  test('measures the cap in UTF-8 bytes, not string length', async () => {
    const { add, sentEvents, release } = await setup(1000);
    add(meta(0));
    add(full(0));
    add(inc(1, '\u00e9'.repeat(300))); // 300 chars, 600 bytes
    add(meta(2));
    add(full(2));
    add(inc(3, '\u00e9'.repeat(200))); // 200 chars, 400 bytes: over 1000 bytes in total
    await release();
    expect(sentEvents()).toEqual([meta(2), full(2), inc(3, '\u00e9'.repeat(200))]);
  });

  test('newest segment alone over the cap: drops the buffer and asks for a new snapshot', async () => {
    const { add, onPreRecordCheckout, onPreRecordAbandon, sentEvents, release } = await setup(500);
    add(meta(0));
    add(full(0));
    add(inc(1, 'x'.repeat(600)));
    jest.runOnlyPendingTimers();
    expect(onPreRecordCheckout).toHaveBeenCalledTimes(1);
    expect(onPreRecordAbandon).not.toHaveBeenCalled();

    add(inc(2)); // tail without a baseline is skipped
    add(meta(3));
    add(full(3));
    await release();
    expect(sentEvents()).toEqual([meta(3), full(3)]);
  });

  test('a full snapshot alone over the cap: gives up pre-recording', async () => {
    const { add, onPreRecordCheckout, onPreRecordAbandon, sent, release } = await setup(500);
    add(meta(0));
    add(full(0, 'x'.repeat(600)));
    expect(onPreRecordAbandon).toHaveBeenCalledTimes(1);
    expect(onPreRecordCheckout).not.toHaveBeenCalled();
    await release();
    expect(sent).not.toHaveBeenCalled();
  });

  test('a second forced drop within 30s: gives up pre-recording', async () => {
    const { add, onPreRecordCheckout, onPreRecordAbandon } = await setup(500);
    add(meta(0));
    add(full(0));
    add(inc(1, 'x'.repeat(600))); // first forced drop
    jest.runOnlyPendingTimers();
    expect(onPreRecordCheckout).toHaveBeenCalledTimes(1);

    jest.setSystemTime(PRE_RECORD_MIN_CHECKOUT_INTERVAL_MS - 1);
    add(meta(2));
    add(full(2));
    add(inc(3, 'x'.repeat(600))); // second, too soon
    jest.runOnlyPendingTimers();
    expect(onPreRecordAbandon).toHaveBeenCalledTimes(1);
    expect(onPreRecordCheckout).toHaveBeenCalledTimes(1);
  });

  test('forced drops 30s apart: keeps pre-recording', async () => {
    const { add, onPreRecordCheckout, onPreRecordAbandon } = await setup(500);
    add(meta(0));
    add(full(0));
    add(inc(1, 'x'.repeat(600)));
    jest.runOnlyPendingTimers();

    jest.setSystemTime(PRE_RECORD_MIN_CHECKOUT_INTERVAL_MS);
    add(meta(2));
    add(full(2));
    add(inc(3, 'x'.repeat(600)));
    jest.runOnlyPendingTimers();
    expect(onPreRecordAbandon).not.toHaveBeenCalled();
    expect(onPreRecordCheckout).toHaveBeenCalledTimes(2);
  });

  test('coalesces snapshot requests while one is pending', async () => {
    const { add, onPreRecordCheckout } = await setup(4000);
    add(meta(0));
    add(full(0));
    jest.setSystemTime(PRE_RECORD_MIN_CHECKOUT_INTERVAL_MS);
    add(inc(1, 'x'.repeat(1100))); // requests a snapshot
    add(meta(2)); // a snapshot from elsewhere arrives before the requested one runs
    add(full(2));
    jest.setSystemTime(2 * PRE_RECORD_MIN_CHECKOUT_INTERVAL_MS);
    add(inc(3, 'x'.repeat(1100))); // requests again while the first is still pending
    jest.runOnlyPendingTimers();
    expect(onPreRecordCheckout).toHaveBeenCalledTimes(1);
  });

  test('tracks forced drops per session', async () => {
    const { manager, onPreRecordAbandon, onPreRecordCheckout } = await setup(500);
    const addTo = (sessionId: number, data: string) =>
      manager.addEvent({ event: { type: 'replay', data }, sessionId, deviceId: DEVICE });
    addTo(1, meta(0));
    addTo(1, full(0));
    addTo(1, inc(1, 'x'.repeat(600))); // forced drop in session 1
    jest.runOnlyPendingTimers();
    addTo(SESSION, meta(2));
    addTo(SESSION, full(2));
    addTo(SESSION, inc(3, 'x'.repeat(600))); // first forced drop in the new session
    jest.runOnlyPendingTimers();
    expect(onPreRecordAbandon).not.toHaveBeenCalled();
    expect(onPreRecordCheckout).toHaveBeenCalledTimes(2);
  });

  test('works without checkout and abandon callbacks', async () => {
    const config = new SessionReplayLocalConfig('static_key', { loggerProvider: logger, sampleRate: 1 });
    const manager = await createEventsManager<'replay'>({
      config,
      type: 'replay',
      storeType: 'memory',
      getSendDecision: () => 'buffer',
      preRecordMaxBufferBytes: 500,
    });
    const add = (data: string) =>
      manager.addEvent({ event: { type: 'replay', data }, sessionId: SESSION, deviceId: DEVICE });
    add(meta(0));
    add(full(0));
    add(inc(1, 'x'.repeat(600))); // asks for a snapshot
    jest.runOnlyPendingTimers();
    add(meta(2));
    add(full(2, 'x'.repeat(600))); // gives up
    expect(logger.log).toHaveBeenCalledWith(
      'Pre-recording stopped: a full snapshot is larger than the pre-record buffer cap.',
    );
  });
});
