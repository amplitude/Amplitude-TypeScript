import { trackDestinationOnMessage } from '../../src/worker/track-destination';

const SESSION_REPLAY_SERVER_URL = 'https://api-sr.amplitude.com/sessions/v2/track';

type OnMessageHandler = (e: MessageEvent) => Promise<void>;

const invokeOnMessage = async (data: Record<string, unknown>) => {
  await (trackDestinationOnMessage as unknown as OnMessageHandler)({ data } as MessageEvent);
};

describe('worker/track-destination', () => {
  let mockFetch: jest.Mock;
  let mockPostMessage: jest.Mock;

  beforeEach(() => {
    mockFetch = jest.fn();
    mockPostMessage = jest.fn();
    global.fetch = mockFetch;
    global.postMessage = mockPostMessage;
  });

  afterEach(() => {
    jest.resetAllMocks();
  });

  const baseContext = {
    apiKey: 'test-api-key',
    deviceId: 'device-123',
    sessionId: 456,
    events: ['{"type":3,"timestamp":1}'],
    eventType: 'replay',
    flushMaxRetries: 2,
    sampleRate: 1,
    currentUrl: 'https://example.com',
    sdkVersion: '1.0.0',
  };

  const basePayload = { version: 1, events: ['{"type":3,"timestamp":1}'] };

  test('ignores messages with unknown type', async () => {
    await invokeOnMessage({ type: 'unknown', id: '1', payload: basePayload, context: baseContext, useRetry: false });
    expect(mockFetch).not.toHaveBeenCalled();
    expect(mockPostMessage).not.toHaveBeenCalled();
  });

  test('sends fetch request and posts complete on success', async () => {
    mockFetch.mockResolvedValueOnce({ status: 200 });
    await invokeOnMessage({ type: 'send', id: '1', payload: basePayload, context: baseContext, useRetry: false });

    expect(mockFetch).toHaveBeenCalledTimes(1);
    const [url, options] = mockFetch.mock.calls[0] as [string, RequestInit];
    expect(url).toContain(SESSION_REPLAY_SERVER_URL);
    expect(url).toContain('device_id=device-123');
    expect(url).toContain('session_id=456');
    expect(url).toContain('type=replay');
    expect((options.headers as Record<string, string>)['Authorization']).toBe('Bearer test-api-key');
    expect(options.method).toBe('POST');
    expect(options.keepalive).toBe(true);

    expect(mockPostMessage).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'log', id: '1', message: expect.stringContaining('tracked successfully') }),
    );
    expect(mockPostMessage).toHaveBeenCalledWith({ type: 'complete', id: '1', skipCode: null });
  });

  test('resends without keepalive when the browser rejects the keepalive request', async () => {
    mockFetch.mockRejectedValueOnce(new TypeError('Failed to fetch')).mockResolvedValueOnce({ status: 200 });
    await invokeOnMessage({ type: 'send', id: 'ka', payload: basePayload, context: baseContext, useRetry: true });

    const calls = mockFetch.mock.calls as [string, RequestInit][];
    expect(calls.map(([, options]) => options.keepalive)).toEqual([true, false]);
    expect(mockPostMessage).toHaveBeenCalledWith({ type: 'complete', id: 'ka', skipCode: null });
    expect(mockPostMessage).not.toHaveBeenCalledWith(expect.objectContaining({ type: 'warn' }));
  });

  test('posts warn and complete on non-retryable failure (4xx)', async () => {
    mockFetch.mockResolvedValueOnce({ status: 400 });
    await invokeOnMessage({ type: 'send', id: '2', payload: basePayload, context: baseContext, useRetry: true });

    expect(mockFetch).toHaveBeenCalledTimes(1);
    expect(mockPostMessage).toHaveBeenCalledWith(expect.objectContaining({ type: 'warn', id: '2' }));
    expect(mockPostMessage).toHaveBeenCalledWith({ type: 'complete', id: '2' });
  });

  test.each([408, 429, 499])('retries on %i and succeeds on second attempt', async (statusCode) => {
    const realSetTimeout = global.setTimeout;
    jest
      .spyOn(global, 'setTimeout')
      .mockImplementation((fn) => realSetTimeout(fn, 0) as unknown as ReturnType<typeof setTimeout>);

    mockFetch.mockResolvedValueOnce({ status: statusCode }).mockResolvedValueOnce({ status: 200 });

    await invokeOnMessage({
      type: 'send',
      id: '3b',
      payload: basePayload,
      context: { ...baseContext, flushMaxRetries: 2 },
      useRetry: true,
    });

    expect(mockFetch).toHaveBeenCalledTimes(2);
    expect(mockPostMessage).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'log', id: '3b', message: expect.stringContaining('tracked successfully') }),
    );
    expect(mockPostMessage).toHaveBeenCalledWith({ type: 'complete', id: '3b', skipCode: null });
  });

  test('posts payload_too_large with isWaf=false for app-layer 413', async () => {
    mockFetch.mockResolvedValueOnce({ status: 413, text: () => Promise.resolve('Payload Too Large') });
    await invokeOnMessage({ type: 'send', id: '7', payload: basePayload, context: baseContext, useRetry: true });

    expect(mockFetch).toHaveBeenCalledTimes(1);
    expect(mockPostMessage).toHaveBeenCalledWith({ type: 'payload_too_large', id: '7', isWaf: false });
    expect(mockPostMessage).not.toHaveBeenCalledWith(expect.objectContaining({ type: 'complete' }));
  });

  test('posts payload_too_large with isWaf=true for WAF 413', async () => {
    mockFetch.mockResolvedValueOnce({
      status: 413,
      text: () => Promise.resolve('{"error":"Payload exceeds the maximum allowed size of 10MB"}'),
    });
    await invokeOnMessage({ type: 'send', id: '8', payload: basePayload, context: baseContext, useRetry: true });

    expect(mockPostMessage).toHaveBeenCalledWith({ type: 'payload_too_large', id: '8', isWaf: true });
  });

  test('posts payload_too_large even when body read fails', async () => {
    mockFetch.mockResolvedValueOnce({ status: 413, text: () => Promise.reject(new Error('stream error')) });
    await invokeOnMessage({ type: 'send', id: '9', payload: basePayload, context: baseContext, useRetry: true });

    expect(mockPostMessage).toHaveBeenCalledWith({ type: 'payload_too_large', id: '9', isWaf: false });
  });

  test('uses false for isWaf when result.isWaf is undefined', async () => {
    // Simulate a response where text() succeeds but body is empty (isWaf will be false via ?? false)
    mockFetch.mockResolvedValueOnce({ status: 413, text: () => Promise.resolve('') });
    await invokeOnMessage({ type: 'send', id: '10', payload: basePayload, context: baseContext, useRetry: true });

    expect(mockPostMessage).toHaveBeenCalledWith({ type: 'payload_too_large', id: '10', isWaf: false });
  });

  test('does not bisect on 413 when useRetry=false', async () => {
    mockFetch.mockResolvedValueOnce({ status: 413, text: () => Promise.resolve('Payload Too Large') });
    await invokeOnMessage({ type: 'send', id: '11', payload: basePayload, context: baseContext, useRetry: false });

    expect(mockPostMessage).not.toHaveBeenCalledWith(expect.objectContaining({ type: 'payload_too_large' }));
    expect(mockPostMessage).toHaveBeenCalledWith({ type: 'complete', id: '11' });
  });

  test('retries on 5xx and succeeds on second attempt', async () => {
    // Use a real timer but patch setTimeout to fire immediately so the test is fast
    const realSetTimeout = global.setTimeout;
    jest
      .spyOn(global, 'setTimeout')
      .mockImplementation((fn) => realSetTimeout(fn, 0) as unknown as ReturnType<typeof setTimeout>);

    mockFetch.mockResolvedValueOnce({ status: 500 }).mockResolvedValueOnce({ status: 200 });

    await invokeOnMessage({
      type: 'send',
      id: '3',
      payload: basePayload,
      context: { ...baseContext, flushMaxRetries: 2 },
      useRetry: true,
    });

    expect(mockFetch).toHaveBeenCalledTimes(2);
    expect(mockPostMessage).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'log', id: '3', message: expect.stringContaining('tracked successfully') }),
    );
    expect(mockPostMessage).toHaveBeenCalledWith({ type: 'complete', id: '3', skipCode: null });
  });

  test('reports retryExhausted (and no warn) when transient retries are exhausted', async () => {
    const realSetTimeout = global.setTimeout;
    jest
      .spyOn(global, 'setTimeout')
      .mockImplementation((fn) => realSetTimeout(fn, 0) as unknown as ReturnType<typeof setTimeout>);

    mockFetch.mockResolvedValue({ status: 500 });

    await invokeOnMessage({
      type: 'send',
      id: '4',
      payload: basePayload,
      context: { ...baseContext, flushMaxRetries: 2 },
      useRetry: true,
    });

    expect(mockFetch).toHaveBeenCalledTimes(2);
    // The main thread logs the kept-for-next-load warning; the worker must not log "rejected".
    expect(mockPostMessage).not.toHaveBeenCalledWith(expect.objectContaining({ type: 'warn', id: '4' }));
    expect(mockPostMessage).toHaveBeenCalledWith({ type: 'complete', id: '4', retryExhausted: true });
  });

  test('reports retryExhausted when every attempt times out', async () => {
    const realSetTimeout = global.setTimeout;
    jest
      .spyOn(global, 'setTimeout')
      .mockImplementation((fn) => realSetTimeout(fn, 0) as unknown as ReturnType<typeof setTimeout>);

    const abortError = new Error('aborted');
    abortError.name = 'AbortError';
    mockFetch.mockRejectedValue(abortError);

    await invokeOnMessage({
      type: 'send',
      id: '4b',
      payload: basePayload,
      context: { ...baseContext, flushMaxRetries: 2 },
      useRetry: true,
    });

    expect(mockFetch).toHaveBeenCalledTimes(2);
    expect(mockPostMessage).toHaveBeenCalledWith({ type: 'complete', id: '4b', retryExhausted: true });
  });

  test('completes without retryExhausted on a non-retryable failure', async () => {
    mockFetch.mockResolvedValue({ status: 400 });

    await invokeOnMessage({
      type: 'send',
      id: '4c',
      payload: basePayload,
      context: { ...baseContext, flushMaxRetries: 2 },
      useRetry: true,
    });

    expect(mockFetch).toHaveBeenCalledTimes(1);
    expect(mockPostMessage).toHaveBeenCalledWith({ type: 'complete', id: '4c' });
  });

  test('does not retry when useRetry is false', async () => {
    mockFetch.mockResolvedValueOnce({ status: 500 });
    await invokeOnMessage({
      type: 'send',
      id: '5',
      payload: basePayload,
      context: { ...baseContext, flushMaxRetries: 5 },
      useRetry: false,
    });

    expect(mockFetch).toHaveBeenCalledTimes(1);
    expect(mockPostMessage).toHaveBeenCalledWith({ type: 'complete', id: '5' });
  });

  // A fetch that hangs until its AbortSignal fires, simulating a stuck "pending" request.
  // The rejection mirrors real browser behavior: an Error whose name is 'AbortError'.
  const abortError = () => {
    const e = new Error('The operation was aborted');
    e.name = 'AbortError';
    return e;
  };
  const hangUntilAborted = () => (_url: string, options: RequestInit) =>
    new Promise((_resolve, reject) => {
      options.signal?.addEventListener('abort', () => reject(abortError()));
    });

  test('aborts a hung request on timeout and retries when useRetry=true', async () => {
    // Fire all timers (the abort timeout and the retry backoff) immediately so the test is fast.
    const realSetTimeout = global.setTimeout;
    jest
      .spyOn(global, 'setTimeout')
      .mockImplementation((fn) => realSetTimeout(fn, 0) as unknown as ReturnType<typeof setTimeout>);

    mockFetch.mockImplementationOnce(hangUntilAborted()).mockResolvedValueOnce({ status: 200 });

    await invokeOnMessage({
      type: 'send',
      id: 'to1',
      payload: basePayload,
      context: { ...baseContext, flushMaxRetries: 2 },
      useRetry: true,
    });

    expect(mockFetch).toHaveBeenCalledTimes(2);
    expect(mockPostMessage).toHaveBeenCalledWith({ type: 'complete', id: 'to1', skipCode: null });
  });

  test('timeout with useRetry=false posts a timed-out warn and completes without retrying', async () => {
    const realSetTimeout = global.setTimeout;
    jest
      .spyOn(global, 'setTimeout')
      .mockImplementation((fn) => realSetTimeout(fn, 0) as unknown as ReturnType<typeof setTimeout>);

    mockFetch.mockImplementationOnce(hangUntilAborted());

    await invokeOnMessage({ type: 'send', id: 'to2', payload: basePayload, context: baseContext, useRetry: false });

    expect(mockFetch).toHaveBeenCalledTimes(1);
    expect(mockPostMessage).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'warn', id: 'to2', message: expect.stringContaining('timed out') }),
    );
    expect(mockPostMessage).toHaveBeenCalledWith({ type: 'complete', id: 'to2' });
  });

  test('arms the abort timer at context.sendTimeoutMs when provided', async () => {
    const setSpy = jest.spyOn(global, 'setTimeout');
    mockFetch.mockResolvedValueOnce({ status: 200 });

    await invokeOnMessage({
      type: 'send',
      id: 'st1',
      payload: basePayload,
      context: { ...baseContext, sendTimeoutMs: 25_000 },
      useRetry: false,
    });

    expect(setSpy).toHaveBeenCalledWith(expect.any(Function), 25_000);
  });

  test('does not arm an abort timer when context.sendTimeoutMs is 0', async () => {
    const setSpy = jest.spyOn(global, 'setTimeout');
    mockFetch.mockResolvedValueOnce({ status: 200 });

    await invokeOnMessage({
      type: 'send',
      id: 'st2',
      payload: basePayload,
      context: { ...baseContext, sendTimeoutMs: 0 },
      useRetry: false,
    });

    // A successful single-attempt send with the abort disabled schedules no timer at all.
    expect(setSpy).not.toHaveBeenCalled();
    expect(mockPostMessage).toHaveBeenCalledWith({ type: 'complete', id: 'st2', skipCode: null });
  });

  test('retries a DOMException abort (not an Error instance) when useRetry=true', async () => {
    const realSetTimeout = global.setTimeout;
    jest
      .spyOn(global, 'setTimeout')
      .mockImplementation((fn) => realSetTimeout(fn, 0) as unknown as ReturnType<typeof setTimeout>);

    // Browsers reject an aborted fetch with a DOMException named 'AbortError', which is NOT an
    // Error instance. It must still be detected as a retryable timeout.
    mockFetch
      .mockImplementationOnce(
        (_url: string, options: RequestInit) =>
          new Promise((_resolve, reject) => {
            options.signal?.addEventListener('abort', () => reject({ name: 'AbortError', message: 'aborted' }));
          }),
      )
      .mockResolvedValueOnce({ status: 200 });

    await invokeOnMessage({
      type: 'send',
      id: 'to3',
      payload: basePayload,
      context: { ...baseContext, flushMaxRetries: 2 },
      useRetry: true,
    });

    expect(mockFetch).toHaveBeenCalledTimes(2);
    expect(mockPostMessage).toHaveBeenCalledWith({ type: 'complete', id: 'to3', skipCode: null });
  });

  test('posts warn and complete on fetch network error', async () => {
    mockFetch.mockRejectedValueOnce(new Error('network failure'));
    await invokeOnMessage({ type: 'send', id: '6', payload: basePayload, context: baseContext, useRetry: false });

    expect(mockPostMessage).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'warn', id: '6', message: expect.stringContaining('network failure') }),
    );
    expect(mockPostMessage).toHaveBeenCalledWith({ type: 'complete', id: '6' });
  });

  test('treats a non-Error rejection as a non-retryable failure (not a timeout)', async () => {
    // A thrown non-Error value (e.g. a bare string) must not be mistaken for an AbortError,
    // so it completes without retrying.
    mockFetch.mockRejectedValueOnce('string failure');
    await invokeOnMessage({ type: 'send', id: '6b', payload: basePayload, context: baseContext, useRetry: false });

    expect(mockPostMessage).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'warn', id: '6b', message: expect.stringContaining('string failure') }),
    );
    expect(mockPostMessage).toHaveBeenCalledWith({ type: 'complete', id: '6b' });
  });

  test('uses EU server URL when serverZone is EU', async () => {
    mockFetch.mockResolvedValueOnce({ status: 200 });
    await invokeOnMessage({
      type: 'send',
      id: '7',
      payload: basePayload,
      context: { ...baseContext, serverZone: 'EU' },
      useRetry: false,
    });

    const [url] = mockFetch.mock.calls[0] as [string];
    expect(url).toContain('api-sr.eu.amplitude.com');
  });

  test('uses custom trackServerUrl when provided', async () => {
    mockFetch.mockResolvedValueOnce({ status: 200 });
    await invokeOnMessage({
      type: 'send',
      id: '8',
      payload: basePayload,
      context: { ...baseContext, trackServerUrl: 'https://custom.example.com/track' },
      useRetry: false,
    });

    const [url] = mockFetch.mock.calls[0] as [string];
    expect(url).toContain('https://custom.example.com/track');
  });

  test('uses staging URL when serverZone is STAGING', async () => {
    mockFetch.mockResolvedValueOnce({ status: 200 });
    await invokeOnMessage({
      type: 'send',
      id: '9',
      payload: basePayload,
      context: { ...baseContext, serverZone: 'STAGING' },
      useRetry: false,
    });

    const [url] = mockFetch.mock.calls[0] as [string];
    expect(url).toContain('api-sr.stag2.amplitude.com');
  });

  test('includes version library header when version is provided', async () => {
    mockFetch.mockResolvedValueOnce({ status: 200 });
    await invokeOnMessage({
      type: 'send',
      id: '10',
      payload: basePayload,
      context: { ...baseContext, version: { type: 'plugin', version: '2.0.0' } },
      useRetry: false,
    });

    const [, options] = mockFetch.mock.calls[0] as [string, RequestInit];
    expect((options.headers as Record<string, string>)['X-Client-Library']).toBe('plugin/2.0.0');
  });

  test('returns null result when fetch returns null', async () => {
    mockFetch.mockResolvedValueOnce(null);
    await invokeOnMessage({ type: 'send', id: '11', payload: basePayload, context: baseContext, useRetry: false });

    expect(mockPostMessage).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'warn', id: '11', message: 'Unexpected error occurred' }),
    );
    expect(mockPostMessage).toHaveBeenCalledWith({ type: 'complete', id: '11' });
  });

  describe('X-Session-Replay-Event-Skipped header', () => {
    test('forwards throttled (429) skip code on the complete message', async () => {
      mockFetch.mockResolvedValueOnce({
        status: 200,
        headers: { get: jest.fn().mockReturnValue('429') },
      });
      await invokeOnMessage({ type: 'send', id: 's1', payload: basePayload, context: baseContext, useRetry: false });

      expect(mockPostMessage).toHaveBeenCalledWith({ type: 'complete', id: 's1', skipCode: '429' });
    });

    test.each(['4004', '4005'])('forwards hard-kill skip code %s on the complete message', async (code) => {
      mockFetch.mockResolvedValueOnce({
        status: 200,
        headers: { get: jest.fn().mockReturnValue(code) },
      });
      await invokeOnMessage({ type: 'send', id: 's2', payload: basePayload, context: baseContext, useRetry: false });

      expect(mockPostMessage).toHaveBeenCalledWith({ type: 'complete', id: 's2', skipCode: code });
    });

    test('emits skipCode=null when 2xx has no skip header (header.get returns null)', async () => {
      mockFetch.mockResolvedValueOnce({
        status: 200,
        headers: { get: jest.fn().mockReturnValue(null) },
      });
      await invokeOnMessage({ type: 'send', id: 's3', payload: basePayload, context: baseContext, useRetry: false });

      expect(mockPostMessage).toHaveBeenCalledWith({ type: 'complete', id: 's3', skipCode: null });
    });

    test('omits skipCode field on non-2xx (failure) complete messages', async () => {
      mockFetch.mockResolvedValueOnce({ status: 400 });
      await invokeOnMessage({ type: 'send', id: 's4', payload: basePayload, context: baseContext, useRetry: false });

      // Failure path emits a plain complete (no skipCode), so the main thread won't apply any directive.
      expect(mockPostMessage).toHaveBeenCalledWith({ type: 'complete', id: 's4' });
    });
  });

  test('falls back to uncompressed when CompressionStream throws', async () => {
    class BrokenCompressionStream {
      constructor() {
        throw new Error('not supported');
      }
    }
    (global as any).CompressionStream = BrokenCompressionStream;

    try {
      mockFetch.mockResolvedValueOnce({ status: 200 });
      await invokeOnMessage({ type: 'send', id: '13', payload: basePayload, context: baseContext, useRetry: false });

      expect(mockFetch).toHaveBeenCalledTimes(1);
      const [, options] = mockFetch.mock.calls[0] as [string, RequestInit];
      expect((options.headers as Record<string, string>)['Content-Encoding']).toBeUndefined();
      expect(typeof options.body).toBe('string');
    } finally {
      delete (global as any).CompressionStream;
    }
  });

  test('gzip-compresses payload when CompressionStream is available', async () => {
    // Mock CompressionStream with mock reader/writer objects (avoids ReadableStream/WritableStream
    // availability issues in the jsdom test environment).
    const mockCompressed = new Uint8Array([0x1f, 0x8b]);
    const mockWriter = { write: jest.fn().mockResolvedValue(undefined), close: jest.fn().mockResolvedValue(undefined) };
    const mockReader = {
      read: jest
        .fn()
        .mockResolvedValueOnce({ done: false, value: mockCompressed })
        .mockResolvedValueOnce({ done: true, value: undefined }),
    };
    class MockCompressionStream {
      writable = { getWriter: () => mockWriter };
      readable = { getReader: () => mockReader };
    }

    // In jest+jsdom, 'CompressionStream' is checked via `'CompressionStream' in self`
    // where `self === global`. Set it on global so the check passes.
    (global as any).CompressionStream = MockCompressionStream;

    try {
      mockFetch.mockResolvedValueOnce({ status: 200 });
      await invokeOnMessage({ type: 'send', id: '12', payload: basePayload, context: baseContext, useRetry: false });

      expect(mockFetch).toHaveBeenCalledTimes(1);
      const [, options] = mockFetch.mock.calls[0] as [string, RequestInit];
      expect((options.headers as Record<string, string>)['Content-Encoding']).toBe('gzip');
      expect(options.body).toEqual(mockCompressed);
    } finally {
      delete (global as any).CompressionStream;
    }
  });

  test('sends uncompressed when enableTransportCompression is false even if CompressionStream is available', async () => {
    // Sentinel: if the opt-out gate is broken, the worker will try to construct
    // CompressionStream and we want the test to flag it explicitly rather than just
    // falling through to a happy path.
    const cs = jest.fn();
    class FailIfConstructed {
      constructor() {
        cs();
        throw new Error('CompressionStream should not be constructed when opted out');
      }
    }
    (global as any).CompressionStream = FailIfConstructed;

    try {
      mockFetch.mockResolvedValueOnce({ status: 200 });
      await invokeOnMessage({
        type: 'send',
        id: 'opt-out-1',
        payload: basePayload,
        context: { ...baseContext, enableTransportCompression: false },
        useRetry: false,
      });

      expect(cs).not.toHaveBeenCalled();
      expect(mockFetch).toHaveBeenCalledTimes(1);
      const [, options] = mockFetch.mock.calls[0] as [string, RequestInit];
      expect((options.headers as Record<string, string>)['Content-Encoding']).toBeUndefined();
      expect(typeof options.body).toBe('string');
    } finally {
      delete (global as any).CompressionStream;
    }
  });

  describe('custom transport delegation (useCustomTransport)', () => {
    // No fake timers in this suite, so a real macrotask reliably flushes the microtasks that
    // run between the worker receiving 'send' and posting its 'fetch-request'.
    const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
    type Msg = { type: string; requestId?: string; url?: string; method?: string; headers?: Record<string, string> };
    const postedOfType = (type: string): Msg[] =>
      mockPostMessage.mock.calls.map((c) => c[0] as Msg).filter((m) => m.type === type);

    test('delegates the network call to the main thread instead of fetching directly', async () => {
      const sendPromise = invokeOnMessage({
        type: 'send',
        id: 'd1',
        payload: basePayload,
        context: baseContext,
        useRetry: false,
        useCustomTransport: true,
      });
      await flush();

      // The worker posted a fetch-request rather than calling its own fetch (trap §12-2).
      expect(mockFetch).not.toHaveBeenCalled();
      const [request] = postedOfType('fetch-request');
      expect(request).toBeDefined();
      expect(request.url).toContain('device_id=device-123');
      expect(request.method).toBe('POST');
      expect((request.headers as Record<string, string>).Authorization).toBe('Bearer test-api-key');

      // The main thread replies; the worker resolves and completes via its normal path.
      await invokeOnMessage({ type: 'fetch-response', requestId: request.requestId, status: 200, skipHeader: null });
      await sendPromise;

      expect(mockPostMessage).toHaveBeenCalledWith({ type: 'complete', id: 'd1', skipCode: null });
    });

    test('does NOT delegate when useCustomTransport is falsy (unchanged worker path)', async () => {
      mockFetch.mockResolvedValueOnce({ status: 200 });
      await invokeOnMessage({ type: 'send', id: 'd2', payload: basePayload, context: baseContext, useRetry: false });

      expect(mockFetch).toHaveBeenCalledTimes(1);
      expect(postedOfType('fetch-request')).toHaveLength(0);
    });

    test('retries delegated attempts through the worker retry loop', async () => {
      const realSetTimeout = global.setTimeout;
      jest
        .spyOn(global, 'setTimeout')
        .mockImplementation((fn) => realSetTimeout(fn, 0) as unknown as ReturnType<typeof setTimeout>);

      const sendPromise = invokeOnMessage({
        type: 'send',
        id: 'd3',
        payload: basePayload,
        context: { ...baseContext, flushMaxRetries: 2 },
        useRetry: true,
        useCustomTransport: true,
      });
      await flush();

      // First attempt: reply with a retryable status.
      let requests = postedOfType('fetch-request');
      expect(requests).toHaveLength(1);
      await invokeOnMessage({ type: 'fetch-response', requestId: requests[0].requestId, status: 500 });
      await flush();

      // Worker should have delegated a second attempt.
      requests = postedOfType('fetch-request');
      expect(requests).toHaveLength(2);
      await invokeOnMessage({
        type: 'fetch-response',
        requestId: requests[1].requestId,
        status: 200,
        skipHeader: null,
      });
      await sendPromise;

      expect(mockPostMessage).toHaveBeenCalledWith({ type: 'complete', id: 'd3', skipCode: null });
    });

    test('a delegated 413 reads the response body and posts payload_too_large', async () => {
      const sendPromise = invokeOnMessage({
        type: 'send',
        id: 'd5',
        payload: basePayload,
        context: { ...baseContext, flushMaxRetries: 2 },
        useRetry: true,
        useCustomTransport: true,
      });
      await flush();

      const [request] = postedOfType('fetch-request');
      // body text is consulted via the reconstructed Response-like text() for WAF detection
      await invokeOnMessage({
        type: 'fetch-response',
        requestId: request.requestId,
        status: 413,
        body: 'WAF: request body too large',
      });
      await sendPromise;

      expect(mockPostMessage).toHaveBeenCalledWith(expect.objectContaining({ type: 'payload_too_large', id: 'd5' }));
    });

    test('a main-thread transport error surfaces without retry', async () => {
      const sendPromise = invokeOnMessage({
        type: 'send',
        id: 'd4',
        payload: basePayload,
        context: baseContext,
        useRetry: true,
        useCustomTransport: true,
      });
      await flush();

      const [request] = postedOfType('fetch-request');
      await invokeOnMessage({
        type: 'fetch-response',
        requestId: request.requestId,
        status: 0,
        error: true,
        body: 'boom',
      });
      await sendPromise;

      // A thrown/rejected transport is surfaced (no retry), matching the built-in path.
      expect(postedOfType('fetch-request')).toHaveLength(1);
      expect(mockPostMessage).toHaveBeenCalledWith(expect.objectContaining({ type: 'complete', id: 'd4' }));
    });

    test('send-timeout abort settles a hung delegated attempt instead of wedging the worker', async () => {
      // Fire the armed send-timeout on the next macrotask.
      const realSetTimeout = global.setTimeout;
      jest
        .spyOn(global, 'setTimeout')
        .mockImplementation((fn) => realSetTimeout(fn, 0) as unknown as ReturnType<typeof setTimeout>);

      // The main thread never replies with a fetch-response. Before the fix, delegateRequest
      // ignored the abort signal, so sendWithRetry awaited the unanswered delegation forever and
      // this invokeOnMessage would never resolve (the test would time out). Now the send-timeout
      // aborts the delegation (retryable AbortError); with retries exhausted the worker settles
      // by posting a failure complete. invokeOnMessage awaits the whole send, so its resolution
      // is itself the proof the worker did not wedge.
      await invokeOnMessage({
        type: 'send',
        id: 'd6',
        payload: basePayload,
        context: { ...baseContext, flushMaxRetries: 1, sendTimeoutMs: 5 },
        useRetry: true,
        useCustomTransport: true,
      });

      expect(postedOfType('fetch-request')).toHaveLength(1);
      expect(mockPostMessage).toHaveBeenCalledWith(expect.objectContaining({ type: 'complete', id: 'd6' }));
    });
  });
});
