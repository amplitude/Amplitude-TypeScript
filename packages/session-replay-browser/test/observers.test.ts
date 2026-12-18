/** @jest-environment node */

import { NetworkObservers, NetworkRequestEvent, NetworkConfig } from '../src/observers';
import * as AnalyticsCore from '@amplitude/analytics-core';
type PartialGlobal = Pick<typeof globalThis, 'fetch'>;

// Test subclass to access protected methods
class TestNetworkObservers extends NetworkObservers {
  public testNotifyEvent(event: NetworkRequestEvent) {
    this.notifyEvent(event);
  }
}

describe('NetworkObservers', () => {
  let networkObservers: TestNetworkObservers;
  let mockFetch: jest.Mock;
  let events: NetworkRequestEvent[] = [];
  let globalScope: PartialGlobal;

  beforeEach(() => {
    jest.useFakeTimers();
    events = [];
    mockFetch = jest.fn();
    globalScope = { fetch: mockFetch };

    jest.spyOn(AnalyticsCore, 'getGlobalScope').mockReturnValue(globalScope as typeof globalThis);

    networkObservers = new TestNetworkObservers();
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  const callback = (event: NetworkRequestEvent) => {
    events.push(event);
  };

  describe('successful requests', () => {
    const headerFields = {
      'Content-Type': 'application/json',
      AuThorization: 'omitted',
      COOKIE: 'omitted',
      'Set-Cookie': 'omitted',
      'X-Other': 'omitted',
    };
    it.each<[string, HeadersInit]>([
      ['record', headerFields],
      ['pairs', Object.entries(headerFields)],
      ['Headers', new Headers(headerFields)],
    ])('records only safe headers from %s and masks repeated query values', async (_, headers) => {
      const response = new Response(null, { headers: headerFields });
      mockFetch.mockResolvedValue(response);
      networkObservers.start(callback);
      const url = '../items?name=one&name=two&empty=&flag&encoded%20key=a%26b#fragment';
      const init = { method: 'POST', headers };
      expect(await globalScope.fetch(url, init)).toBe(response);
      expect(mockFetch).toHaveBeenCalledWith(url, init);
      expect(new Headers(headers).get('authorization')).toBe('omitted');
      expect(response.headers.get('x-other')).toBe('omitted');
      expect(events).toHaveLength(1);
      expect(events[0].url).toBe('../items?name=***&name=***&empty=***&flag=***&encoded+key=***');
      expect(events[0].requestHeaders).toEqual({ 'content-type': 'application/json' });
      expect(events[0].responseHeaders).toEqual({ 'content-type': 'application/json' });
      expect(JSON.stringify(events)).not.toContain('omitted');
    });

    it('handles URL and Request inputs without consuming the request or changing header overrides', async () => {
      const url = new URL('https://example.test/items?id=one');
      const request = new Request(url, { method: 'POST', body: 'body', headers: headerFields });
      mockFetch.mockResolvedValue(new Response());
      networkObservers.start(callback);
      await globalScope.fetch(url);
      await globalScope.fetch(request);
      await globalScope.fetch(request, { headers: { 'Cache-Control': 'no-cache' } });
      expect(events.map((event) => event.url)).toEqual(Array(3).fill('https://example.test/items?id=***'));
      expect(events[1].method).toBe('POST');
      expect(events[1].requestHeaders).toEqual({ 'content-type': 'application/json' });
      expect(events[2].requestHeaders).toEqual({ 'cache-control': 'no-cache' });
      expect(request.bodyUsed).toBe(false);
      expect(url.search).toBe('?id=one');
    });

    it.each([
      ['https://sample@example.test/items?item=one', 'https://example.test/items?item=***'],
      ['//:sample@example.test:8443/items', 'https://example.test:8443/items'],
      ['../users/@team', '../users/@team'],
    ])('records a path without userinfo for %s', async (url, expected) => {
      mockFetch.mockResolvedValue(new Response());
      networkObservers.start(callback);
      await globalScope.fetch(url);
      expect(mockFetch).toHaveBeenCalledWith(url, undefined);
      expect(events[0].url).toBe(expected);
    });

    it('skips configured track prefixes before masking a URL', async () => {
      const url = 'https://example.test/track?custom=one';
      const response = new Response();
      mockFetch.mockResolvedValue(response);
      networkObservers.start(callback, undefined, [url]);
      expect(await globalScope.fetch(new Request(url))).toBe(response);
      expect(mockFetch).toHaveBeenCalledTimes(1);
      expect(events).toEqual([]);
    });

    it.each([
      ['https://[invalid?name=value', 'https://[invalid', headerFields],
      ['https://sample@[invalid?name=value', '', headerFields],
      ['https://sample@example.test/items?name=%zz', 'https://example.test/items', headerFields],
      ['/items?name=%zz', '/items', headerFields],
      ['/items?name=value', '/items', { 'invalid header': 'test' }],
    ] as const)('omits query and headers on metadata failure for %s', async (url, path, headers) => {
      const response = new Response(null, { headers: headerFields });
      mockFetch.mockResolvedValue(response);
      networkObservers.start(callback);
      expect(await globalScope.fetch(url, { headers })).toBe(response);
      expect(mockFetch).toHaveBeenCalledWith(url, { headers });
      expect(events[0].url).toBe(path);
      expect(events[0]).not.toHaveProperty('requestHeaders');
      expect(events[0]).not.toHaveProperty('responseHeaders');
    });

    it('returns the original response even if response metadata is unavailable', async () => {
      const response = new Response();
      jest.spyOn(response.headers, 'forEach').mockImplementation(() => {
        throw new Error('unavailable');
      });
      mockFetch.mockResolvedValue(response);
      networkObservers.start(callback);
      expect(await globalScope.fetch('/items?id=one', { headers: headerFields })).toBe(response);
      expect(events[0].url).toBe('/items');
      expect(events[0]).not.toHaveProperty('requestHeaders');
      expect(events[0]).not.toHaveProperty('responseHeaders');
    });

    it('should track successful fetch requests without headers', async () => {
      const mockResponse = {
        status: 200,
        headers: {
          forEach: jest.fn(), // Mock function that does nothing
        },
      };
      mockFetch.mockResolvedValue(mockResponse);

      networkObservers.start(callback);

      await globalScope.fetch('https://api.example.com/data');

      expect(events).toHaveLength(1);
      expect(events[0]).toMatchObject({
        type: 'fetch',
        method: 'GET',
        url: 'https://api.example.com/data',
        status: 200,
        responseHeaders: {},
      });
      expect(events[0].duration).toBeGreaterThanOrEqual(0);
    });
  });

  describe('failed requests', () => {
    it.each([
      ['/items?id=sample', '/items?id=***'],
      ['/items#sample', '/items'],
      ['https://sample@example.test/items', 'https://example.test/items'],
      ['https://sample@[invalid', ''],
    ])('returns the original rejection without recording the raw URL for %s', async (url, expected) => {
      const error = new TypeError(`Failed to fetch ${url}`);
      mockFetch.mockRejectedValue(error);
      networkObservers.start(callback);
      await expect(globalScope.fetch(url, { headers: { Cookie: 'omitted' } })).rejects.toBe(error);
      expect(events[0].url).toBe(expected);
      expect(events[0].error).toEqual({ name: 'TypeError', message: 'Failed to fetch' });
      expect(JSON.stringify(events)).not.toMatch(/sample|omitted/);
    });

    it('should track network errors', async () => {
      const networkError = new TypeError('Failed to fetch');
      mockFetch.mockRejectedValue(networkError);

      networkObservers.start(callback);

      await expect(globalScope.fetch('https://api.example.com/data')).rejects.toThrow('Failed to fetch');

      expect(events).toHaveLength(1);
      expect(events[0]).toMatchObject({
        type: 'fetch',
        method: 'GET',
        url: 'https://api.example.com/data',
        error: {
          name: 'TypeError',
          message: 'Failed to fetch',
        },
      });
      expect(events[0].duration).toBeGreaterThanOrEqual(0);
    });

    it.each(['string error', null])('should handle non-Error throws: %p', async (reason) => {
      mockFetch.mockRejectedValue(reason);

      networkObservers.start(callback);

      await expect(globalScope.fetch('https://api.example.com/data')).rejects.toBe(reason);

      expect(events).toHaveLength(1);
      expect(events[0].error).toEqual({
        name: 'UnknownError',
        message: 'Failed to fetch',
      });
    });
  });

  describe('request body capture', () => {
    const networkConfig: NetworkConfig = { enabled: true, body: { request: true } };

    it('should capture string request body', async () => {
      const mockResponse = {
        status: 200,
        headers: { forEach: jest.fn() },
      };
      mockFetch.mockResolvedValue(mockResponse);
      networkObservers.start(callback, networkConfig);

      await globalScope.fetch('https://api.example.com/data', {
        method: 'POST',
        body: '{"key":"value"}',
      });

      expect(events[0].requestBody).toBe('{"key":"value"}');
    });

    it('should apply excludelist masking to JSON request bodies', async () => {
      const mockResponse = {
        status: 200,
        headers: { forEach: jest.fn() },
      };
      mockFetch.mockResolvedValue(mockResponse);
      networkObservers.start(callback, {
        enabled: true,
        body: {
          request: {
            excludelist: ['/password'],
          },
        },
      });

      await globalScope.fetch('https://api.example.com/data', {
        method: 'POST',
        body: '{"username":"alice","password":"secret"}',
      });

      expect(events[0].requestBody).toBe('{"username":"alice"}');
    });

    it('should capture URLSearchParams request body', async () => {
      const mockResponse = {
        status: 200,
        headers: { forEach: jest.fn() },
      };
      mockFetch.mockResolvedValue(mockResponse);
      networkObservers.start(callback, networkConfig);

      await globalScope.fetch('https://api.example.com/data', {
        method: 'POST',
        body: new URLSearchParams({ foo: 'bar', baz: 'qux' }),
      });

      expect(events[0].requestBody).toBe('foo=bar&baz=qux');
    });

    it('should capture FormData request body', async () => {
      const mockResponse = {
        status: 200,
        headers: { forEach: jest.fn() },
      };
      mockFetch.mockResolvedValue(mockResponse);
      networkObservers.start(callback, networkConfig);

      const formData = new FormData();
      formData.append('username', 'alice');
      formData.append('password', 'secret');

      await globalScope.fetch('https://api.example.com/data', {
        method: 'POST',
        body: formData,
      });

      expect(events[0].requestBody).toBe('username=alice&password=secret');
    });

    it('should skip binary request body types', async () => {
      const mockResponse = {
        status: 200,
        headers: { forEach: jest.fn() },
      };
      mockFetch.mockResolvedValue(mockResponse);
      networkObservers.start(callback, networkConfig);

      await globalScope.fetch('https://api.example.com/data', {
        method: 'POST',
        body: new ArrayBuffer(8),
      });

      expect(events[0].requestBody).toBeUndefined();
    });

    it('should truncate request body exceeding maxBodySizeBytes', async () => {
      const mockResponse = {
        status: 200,
        headers: { forEach: jest.fn() },
      };
      mockFetch.mockResolvedValue(mockResponse);
      networkObservers.start(callback, { enabled: true, body: { request: true, maxBodySizeBytes: 5 } });

      await globalScope.fetch('https://api.example.com/data', {
        method: 'POST',
        body: 'hello world',
      });

      expect(events[0].requestBody).toBe('hello');
    });

    it('should truncate request body at a character boundary for multi-byte content', async () => {
      const mockResponse = {
        status: 200,
        headers: { forEach: jest.fn() },
      };
      mockFetch.mockResolvedValue(mockResponse);
      // 🎉 is 4 UTF-8 bytes; with maxBodySizeBytes: 4, only the emoji should be kept
      networkObservers.start(callback, { enabled: true, body: { request: true, maxBodySizeBytes: 4 } });

      await globalScope.fetch('https://api.example.com/data', {
        method: 'POST',
        body: '🎉hello',
      });

      expect(events[0].requestBody).toBe('🎉');
    });

    it('should not produce a broken surrogate pair when truncation boundary falls mid-emoji', async () => {
      const mockResponse = {
        status: 200,
        headers: { forEach: jest.fn() },
      };
      mockFetch.mockResolvedValue(mockResponse);
      // 'a' (1 byte) + '🎉' (4 bytes) = 5 bytes; limit of 4 means binary search would land
      // after the high surrogate of 🎉 (giving 1+3=4 bytes) without the surrogate fix.
      networkObservers.start(callback, { enabled: true, body: { request: true, maxBodySizeBytes: 4 } });

      await globalScope.fetch('https://api.example.com/data', {
        method: 'POST',
        body: 'a🎉',
      });

      expect(events[0].requestBody).toBe('a');
    });

    it('should not capture request body when body.request is false', async () => {
      const mockResponse = {
        status: 200,
        headers: { forEach: jest.fn() },
      };
      mockFetch.mockResolvedValue(mockResponse);
      networkObservers.start(callback, { enabled: true, body: { request: false } });

      await globalScope.fetch('https://api.example.com/data', {
        method: 'POST',
        body: '{"key":"value"}',
      });

      expect(events[0].requestBody).toBeUndefined();
    });

    it('should not capture request body when body config is absent', async () => {
      const mockResponse = {
        status: 200,
        headers: { forEach: jest.fn() },
      };
      mockFetch.mockResolvedValue(mockResponse);
      networkObservers.start(callback);

      await globalScope.fetch('https://api.example.com/data', {
        method: 'POST',
        body: '{"key":"value"}',
      });

      expect(events[0].requestBody).toBeUndefined();
    });

    it('should handle undefined init when request body capture is enabled', async () => {
      const mockResponse = {
        status: 200,
        headers: { forEach: jest.fn() },
      };
      mockFetch.mockResolvedValue(mockResponse);
      networkObservers.start(callback, networkConfig);

      await globalScope.fetch('https://api.example.com/data');

      expect(events[0].requestBody).toBeUndefined();
    });

    it('should handle null body when request body capture is enabled', async () => {
      const mockResponse = {
        status: 200,
        headers: { forEach: jest.fn() },
      };
      mockFetch.mockResolvedValue(mockResponse);
      networkObservers.start(callback, networkConfig);

      await globalScope.fetch('https://api.example.com/data', { method: 'POST', body: null });

      expect(events[0].requestBody).toBeUndefined();
    });

    it('should represent File entries in FormData as [File]', async () => {
      const mockResponse = {
        status: 200,
        headers: { forEach: jest.fn() },
      };
      mockFetch.mockResolvedValue(mockResponse);
      networkObservers.start(callback, networkConfig);

      const formData = new FormData();
      formData.append('name', 'alice');
      formData.append('avatar', new File(['content'], 'avatar.png'));

      await globalScope.fetch('https://api.example.com/data', { method: 'POST', body: formData });

      expect(events[0].requestBody).toBe('name=alice&avatar=[File]');
    });
  });

  describe('response body capture', () => {
    it.each([{ allowlist: ['/id'] }, { excludelist: ['/other'] }, { blocklist: ['/other'] }])(
      'omits unsupported bodies and status when filtering with %j',
      async (rule) => {
        networkObservers.start(callback, { enabled: true, body: { request: rule, response: rule } });
        const form = new FormData();
        form.set('field', 'value');
        const bodies = [new URLSearchParams('field=value'), form, 'plain text', '"scalar"', 'null'];
        for (const body of bodies) {
          const response = { status: 200, headers: new Headers(), clone: () => ({ text: async () => '<html/>' }) };
          mockFetch.mockResolvedValue(response);
          expect(await globalScope.fetch('/items', { method: 'POST', body })).toBe(response);
        }
        expect(events).toHaveLength(bodies.length);
        for (const event of events) {
          expect(event).not.toHaveProperty('requestBody');
          expect(event).not.toHaveProperty('responseBody');
          expect(event).not.toHaveProperty('responseBodyStatus');
        }
      },
    );

    it.each([
      [8, '{"id":1}', 'captured'],
      [5, '{"id"', 'truncated'],
    ] as const)('applies the %d-byte limit after pruning', async (maxBodySizeBytes, expected, status) => {
      const body = '{"other":"omitted","id":1}';
      mockFetch.mockResolvedValue({ status: 200, headers: new Headers(), clone: () => ({ text: async () => body }) });
      networkObservers.start(callback, {
        enabled: true,
        body: { request: { allowlist: ['/id'] }, response: { excludelist: ['/other'] }, maxBodySizeBytes },
      });
      await globalScope.fetch('/items', { method: 'POST', body });
      expect(events[0]).toMatchObject({ requestBody: expected, responseBody: expected, responseBodyStatus: status });
    });

    it('should capture response body with status "captured"', async () => {
      const mockClone = { text: jest.fn().mockResolvedValue('{"result":"ok"}') };
      const mockResponse = {
        status: 200,
        headers: new Headers({ 'Content-Type': 'application/json' }),
        clone: jest.fn().mockReturnValue(mockClone),
      };
      mockFetch.mockResolvedValue(mockResponse);
      networkObservers.start(callback, { enabled: true, body: { response: true } });

      await globalScope.fetch('https://api.example.com/data');

      // Wait for the detached body-read promise to resolve
      await Promise.resolve();

      expect(events[0].responseBody).toBe('{"result":"ok"}');
      expect(events[0].responseBodyStatus).toBe('captured');
    });

    it('should truncate response body exceeding maxBodySizeBytes', async () => {
      const mockClone = { text: jest.fn().mockResolvedValue('hello world') };
      const mockResponse = {
        status: 200,
        headers: new Headers({ 'Content-Type': 'text/plain' }),
        clone: jest.fn().mockReturnValue(mockClone),
      };
      mockFetch.mockResolvedValue(mockResponse);
      networkObservers.start(callback, { enabled: true, body: { response: true, maxBodySizeBytes: 5 } });

      await globalScope.fetch('https://api.example.com/data');
      await Promise.resolve();

      expect(events[0].responseBody).toBe('hello');
      expect(events[0].responseBodyStatus).toBe('truncated');
    });

    it('should not produce a broken surrogate pair when truncation boundary falls mid-emoji', async () => {
      // 'a' (1 byte) + '🎉' (4 bytes) = 5 bytes; limit of 4 means binary search would land
      // after the high surrogate of 🎉 (giving 1+3=4 bytes) without the surrogate fix.
      const mockClone = { text: jest.fn().mockResolvedValue('a🎉') };
      const mockResponse = {
        status: 200,
        headers: new Headers({ 'Content-Type': 'text/plain' }),
        clone: jest.fn().mockReturnValue(mockClone),
      };
      mockFetch.mockResolvedValue(mockResponse);
      networkObservers.start(callback, { enabled: true, body: { response: true, maxBodySizeBytes: 4 } });

      await globalScope.fetch('https://api.example.com/data');
      await Promise.resolve();

      expect(events[0].responseBody).toBe('a');
      expect(events[0].responseBodyStatus).toBe('truncated');
    });

    it('should truncate response body at a character boundary for multi-byte content', async () => {
      // 🎉 is 4 UTF-8 bytes; with maxBodySizeBytes: 4, only the emoji should be kept
      const mockClone = { text: jest.fn().mockResolvedValue('🎉hello') };
      const mockResponse = {
        status: 200,
        headers: new Headers({ 'Content-Type': 'text/plain' }),
        clone: jest.fn().mockReturnValue(mockClone),
      };
      mockFetch.mockResolvedValue(mockResponse);
      networkObservers.start(callback, { enabled: true, body: { response: true, maxBodySizeBytes: 4 } });

      await globalScope.fetch('https://api.example.com/data');
      await Promise.resolve();

      expect(events[0].responseBody).toBe('🎉');
      expect(events[0].responseBodyStatus).toBe('truncated');
    });

    it('should set responseBodyStatus to "skipped_binary" for binary content types', async () => {
      const mockResponse = {
        status: 200,
        headers: new Headers({ 'Content-Type': 'image/png' }),
        clone: jest.fn(),
      };
      mockFetch.mockResolvedValue(mockResponse);
      networkObservers.start(callback, { enabled: true, body: { response: true } });

      await globalScope.fetch('https://api.example.com/image.png');

      expect(events[0].responseBodyStatus).toBe('skipped_binary');
      expect(events[0].responseBody).toBeUndefined();
      expect(mockResponse.clone).not.toHaveBeenCalled();
    });

    it('should set responseBodyStatus to "error" when body read fails', async () => {
      const mockClone = { text: jest.fn().mockRejectedValue(new Error('read error')) };
      const mockResponse = {
        status: 200,
        headers: new Headers({ 'Content-Type': 'application/json' }),
        clone: jest.fn().mockReturnValue(mockClone),
      };
      mockFetch.mockResolvedValue(mockResponse);
      networkObservers.start(callback, { enabled: true, body: { response: true } });

      await globalScope.fetch('https://api.example.com/data');
      await Promise.resolve();

      expect(events[0].responseBodyStatus).toBe('error');
      expect(events[0].responseBody).toBeUndefined();
    });

    it('should not capture response body when body.response is false', async () => {
      const mockResponse = {
        status: 200,
        headers: { forEach: jest.fn() },
        clone: jest.fn(),
      };
      mockFetch.mockResolvedValue(mockResponse);
      networkObservers.start(callback, { enabled: true, body: { response: false } });

      await globalScope.fetch('https://api.example.com/data');

      expect(events[0].responseBodyStatus).toBeUndefined();
      expect(events[0].responseBody).toBeUndefined();
      expect(mockResponse.clone).not.toHaveBeenCalled();
    });

    it('should capture response body when no content-type header present', async () => {
      const mockClone = { text: jest.fn().mockResolvedValue('plain text') };
      const mockResponse = {
        status: 200,
        headers: new Headers(),
        clone: jest.fn().mockReturnValue(mockClone),
      };
      mockFetch.mockResolvedValue(mockResponse);
      networkObservers.start(callback, { enabled: true, body: { response: true } });

      await globalScope.fetch('https://api.example.com/data');
      await Promise.resolve();

      expect(events[0].responseBody).toBe('plain text');
      expect(events[0].responseBodyStatus).toBe('captured');
    });

    it('should not capture response body when body config is absent', async () => {
      const mockResponse = {
        status: 200,
        headers: { forEach: jest.fn() },
        clone: jest.fn(),
      };
      mockFetch.mockResolvedValue(mockResponse);
      networkObservers.start(callback);

      await globalScope.fetch('https://api.example.com/data');

      expect(events[0].responseBodyStatus).toBeUndefined();
      expect(events[0].responseBody).toBeUndefined();
      expect(mockResponse.clone).not.toHaveBeenCalled();
    });

    it('should capture both request and response body when both enabled', async () => {
      const mockClone = { text: jest.fn().mockResolvedValue('response text') };
      const mockResponse = {
        status: 200,
        headers: new Headers({ 'Content-Type': 'text/plain' }),
        clone: jest.fn().mockReturnValue(mockClone),
      };
      mockFetch.mockResolvedValue(mockResponse);
      networkObservers.start(callback, { enabled: true, body: { request: true, response: true } });

      await globalScope.fetch('https://api.example.com/data', {
        method: 'POST',
        body: 'request text',
      });
      await Promise.resolve();

      expect(events[0].requestBody).toBe('request text');
      expect(events[0].responseBody).toBe('response text');
      expect(events[0].responseBodyStatus).toBe('captured');
    });
  });

  describe('observer lifecycle', () => {
    it('should stop tracking when stopped', async () => {
      networkObservers.start(callback);
      networkObservers.stop();

      expect(globalScope.fetch).toBe(mockFetch);

      await mockFetch('https://api.example.com/data');
      expect(events).toHaveLength(0);
    });

    it('should handle missing global scope', () => {
      jest.spyOn(AnalyticsCore, 'getGlobalScope').mockReturnValue(undefined);

      networkObservers.start(callback);

      expect(() => networkObservers.stop()).not.toThrow();
    });

    it('should handle missing fetch', () => {
      const scopeWithoutFetch = {} as typeof globalThis;
      jest.spyOn(AnalyticsCore, 'getGlobalScope').mockReturnValue(scopeWithoutFetch);

      networkObservers.start(callback);

      expect(() => networkObservers.stop()).not.toThrow();
    });

    it('should call eventCallback with request event data', async () => {
      const mockCallback = jest.fn();
      const mockResponse = {
        status: 200,
        headers: {
          forEach: (callback: (value: string, key: string) => void) => {
            callback('application/json', 'content-type');
          },
        },
      };
      mockFetch.mockResolvedValue(mockResponse);

      networkObservers.start(mockCallback);

      await globalScope.fetch('https://api.example.com/data', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });

      expect(mockCallback).toHaveBeenCalledTimes(1);
    });

    it('should handle notifyEvent with optional chaining', async () => {
      const mockEvent = {
        timestamp: Date.now(),
        type: 'fetch' as const,
        method: 'GET',
        url: 'https://api.example.com/data',
      };

      // Test with callback
      const mockCallback = jest.fn();
      networkObservers.start(mockCallback);
      networkObservers.testNotifyEvent(mockEvent);
      expect(mockCallback).toHaveBeenCalledWith(mockEvent);

      // Test without callback
      networkObservers.stop();
      networkObservers.testNotifyEvent(mockEvent);
      expect(mockCallback).toHaveBeenCalledTimes(1); // Still only called once
    });
  });
});
