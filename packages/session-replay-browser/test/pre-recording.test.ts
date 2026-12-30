/* eslint-disable @typescript-eslint/unbound-method */
/* eslint-disable @typescript-eslint/no-unsafe-member-access */
/* eslint-disable @typescript-eslint/no-unsafe-assignment */
import { ILogger } from '@amplitude/analytics-core';
import { SessionReplayLocalConfig } from '../src/config/local-config';
import { createEventsManager, SendDecision } from '../src/events/events-manager';

jest.mock('../src/track-destination');

// Same shape compressEvent() produces: type and timestamp first.
const meta = (ts: number) =>
  JSON.stringify({ type: 4, timestamp: ts, data: { href: 'https://x', width: 1, height: 1 } });
const full = (ts: number) => JSON.stringify({ type: 2, timestamp: ts, data: { node: {} } });
const inc = (ts: number) => JSON.stringify({ type: 3, timestamp: ts, data: { source: 0 } });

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

  const setup = async () => {
    let decision: SendDecision = 'buffer';
    const config = new SessionReplayLocalConfig('static_key', {
      loggerProvider: logger,
      sampleRate: 1,
    });
    const manager = await createEventsManager<'replay'>({
      config,
      type: 'replay',
      storeType: 'memory',
      getSendDecision: () => decision,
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

  test('keeps the session from its first event', async () => {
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
});
