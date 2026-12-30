import {
  FORBIDDEN_HEADERS,
  NetworkEventCallback,
  NetworkRequestEvent,
  SAFE_HEADERS,
  networkObserver,
} from '../src/index';
import { Logger } from '../src/logger';
import { NetworkObserver } from '../src/observers/network';
import {
  FetchRequestBody,
  PRUNE_STRATEGY,
  pruneHeaders,
  RequestInitSafe,
  RequestWrapperFetch,
  RequestWrapperXhr,
  ResponseWrapperFetch,
  ResponseWrapperXhr,
} from '../src/network-request-event';
import * as AnalyticsCore from '../src/index';
import { TextEncoder } from 'util';
import * as streams from 'stream/web';
import * as Global from '../src/global-scope';
type PartialGlobal = Pick<typeof globalThis, 'fetch' | 'structuredClone'>;

/* eslint-disable @typescript-eslint/no-unsafe-assignment */
/* eslint-disable @typescript-eslint/no-unsafe-argument */
/* eslint-disable @typescript-eslint/no-unsafe-call */
/* eslint-disable @typescript-eslint/no-unsafe-member-access */
/* eslint-disable @typescript-eslint/no-empty-function */
/* eslint-disable @typescript-eslint/no-floating-promises */
/* eslint-disable jest/valid-expect */
/* eslint-disable @typescript-eslint/no-unsafe-return */

// Test subclass to access protected methods
class TestNetworkObserver extends NetworkObserver {
  public testNotifyEvent(event: NetworkRequestEvent) {
    this.triggerEventCallbacks(event);
  }
}

describe('NetworkObserver', () => {
  let networkObserver: TestNetworkObserver;
  let originalFetchMock: jest.Mock;
  let events: NetworkRequestEvent[] = [];
  let globalScope: PartialGlobal;

  let originalFetch: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

  beforeAll(() => {
    originalFetch = globalThis.fetch;
  });

  afterAll(() => {
    globalThis.fetch = originalFetch;
  });

  beforeEach(() => {
    jest.useFakeTimers();
    events = [];
    originalFetchMock = jest.fn();
    globalScope = {
      fetch: originalFetchMock,
      TextEncoder,
      ReadableStream: streams.ReadableStream,
      structuredClone: (obj: any) => JSON.parse(JSON.stringify(obj)),
    } as PartialGlobal;

    jest.spyOn(Global, 'getGlobalScope').mockReturnValue(globalScope as typeof globalThis);

    networkObserver = new TestNetworkObserver();
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  const callback = (event: NetworkRequestEvent) => {
    events.push(event);
  };

  describe('successful requests', () => {
    it('should track successful fetch requests with headers', async () => {
      // Create a simple mock response
      const headers = new Headers();
      headers.set('content-type', 'application/json');
      headers.set('content-length', '20');
      headers.set('server', 'test-server');
      const mockResponse = {
        status: 200,
        headers,
      };
      originalFetchMock.mockResolvedValue(mockResponse);

      networkObserver.subscribe(new NetworkEventCallback(callback));

      const requestHeaders = {
        'Content-Type': 'application/json',
        Authorization: 'Bearer token123',
      };

      await globalScope.fetch('https://api.example.com/data', {
        method: 'POST',
        headers: requestHeaders,
      });

      expect(events).toHaveLength(1);
      expect(events[0]).toMatchObject({
        type: 'fetch',
        method: 'POST',
        url: 'https://api.example.com/data',
        status: 200,
      });
      expect(events[0].duration).toBeGreaterThanOrEqual(0);
      expect(events[0].requestWrapper?.headers([...SAFE_HEADERS])).toEqual({
        'Content-Type': 'application/json',
      });
      const expectedResponseHeaders = {
        'content-type': 'application/json',
        'content-length': '20',
        server: 'test-server',
      };
      expect(events[0].responseWrapper?.headers([...SAFE_HEADERS])).toEqual(expectedResponseHeaders);
    });

    it('should track successful fetch requests with headers (uses Headers object)', async () => {
      // Create a simple mock response
      const headers = new Headers();
      headers.set('content-type', 'application/json');
      headers.set('content-length', '20');
      headers.set('server', 'test-server');
      const mockResponse = {
        status: 200,
        headers,
      };
      originalFetchMock.mockResolvedValue(mockResponse);

      networkObserver.subscribe(new NetworkEventCallback(callback));

      const requestHeaders = new Headers();
      requestHeaders.set('Content-Type', 'application/json');
      requestHeaders.set('Authorization', 'Bearer token123');
      requestHeaders.set('safe-header', 'safe-value');
      requestHeaders.set('omitted-header', 'omitted-value');

      await globalScope.fetch('https://api.example.com/data', {
        method: 'POST',
        headers: requestHeaders,
      });

      expect(events).toHaveLength(1);
      expect(events[0]).toMatchObject({
        type: 'fetch',
        method: 'POST',
        url: 'https://api.example.com/data',
        status: 200,
      });
      expect(events[0].duration).toBeGreaterThanOrEqual(0);
      expect(events[0].requestWrapper?.headers(['safe-header', ...SAFE_HEADERS])).toEqual({
        'content-type': 'application/json',
        'safe-header': 'safe-value',
      });
      expect(events[0].responseWrapper?.headers([...SAFE_HEADERS])).toEqual({
        'content-type': 'application/json',
        'content-length': '20',
        server: 'test-server',
      });
    });

    it('should track successful fetch requests without headers', async () => {
      const mockResponse = {
        status: 200,
        headers: {
          forEach: jest.fn(), // Mock function that does nothing
        },
      };
      originalFetchMock.mockResolvedValue(mockResponse);

      networkObserver.subscribe(new NetworkEventCallback(callback));

      await globalScope.fetch('https://api.example.com/data');

      expect(events).toHaveLength(1);
      expect(events[0]).toMatchObject({
        type: 'fetch',
        method: 'GET',
        url: 'https://api.example.com/data',
        status: 200,
      });
      expect(events[0].duration).toBeGreaterThanOrEqual(0);
      expect(events[0].requestWrapper?.headers()).toEqual(undefined);
      expect(events[0].responseWrapper?.headers()).toEqual(undefined);
    });

    it('should still fetch even if eventCallback throws error', async () => {
      const headers = new Headers();
      headers.set('content-type', 'application/json');
      headers.set('content-length', '20');
      const mockResponse = {
        status: 200,
        headers,
      };
      originalFetchMock.mockResolvedValue(mockResponse);
      const errorCallback = (event: NetworkRequestEvent) => {
        expect(event.status).toBe(200);
        throw new Error('Error in event callback');
      };
      networkObserver.subscribe(new NetworkEventCallback(errorCallback));
      const res = await globalScope.fetch('https://api.example.com/data');
      expect(res.status).toBe(200);
    });

    it('should track successful fetch requests formed with request object', async () => {
      const mockResponse = {
        status: 200,
        headers: {
          forEach: jest.fn(), // Mock function that does nothing
        },
      };
      originalFetchMock.mockResolvedValue(mockResponse);

      networkObserver.subscribe(new NetworkEventCallback(callback));

      const req = {
        url: 'https://api.example.com/data',
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: '{"message": "Hello from mock!"}',
      } as any;
      await globalScope.fetch(req);

      expect(events).toHaveLength(1);
      expect(events[0]).toMatchObject({
        type: 'fetch',
        method: 'POST',
        url: 'https://api.example.com/data',
        status: 200,
      });
    });
  });

  describe('failed requests', () => {
    it('should track network errors', async () => {
      const networkError = new TypeError('Failed to fetch');
      originalFetchMock.mockRejectedValue(networkError);

      networkObserver.subscribe(new NetworkEventCallback(callback));

      await expect(globalScope.fetch('https://api.example.com/data')).rejects.toThrow('Failed to fetch');

      expect(events).toHaveLength(1);
      const networkRequestEvent = events[0];
      expect(networkRequestEvent.toSerializable()).toEqual({
        type: 'fetch',
        method: 'GET',
        url: 'https://api.example.com/data',
        error: {
          name: 'TypeError',
          message: 'Failed to fetch',
        },
        duration: networkRequestEvent.duration,
        status: networkRequestEvent.status,
        startTime: expect.any(Number),
        endTime: expect.any(Number),
        timestamp: expect.any(Number),
        requestHeaders: networkRequestEvent.requestWrapper?.headers([...SAFE_HEADERS]),
        requestBodySize: networkRequestEvent.requestWrapper?.bodySize,
        responseHeaders: networkRequestEvent.responseWrapper?.headers([...SAFE_HEADERS]),
        responseBodySize: networkRequestEvent.responseWrapper?.bodySize,
      });
    });

    it('should track aborted requests', async () => {
      const abortError = new DOMException('Aborted', 'AbortError');
      originalFetchMock.mockRejectedValue(abortError);
      networkObserver.subscribe(new NetworkEventCallback(callback));
      const controller = new AbortController();
      const signal = controller.signal;
      controller.abort();
      await expect(globalScope.fetch('https://api.example.com/data', { signal })).rejects.toThrow('Aborted');
      expect(events).toHaveLength(1);
      expect(events[0]).toMatchObject({
        type: 'fetch',
        method: 'GET',
        url: 'https://api.example.com/data',
        error: {
          name: 'AbortError',
          message: 'Aborted',
        },
      });
      expect(events[0].status).toBe(0);
      expect(events[0].duration).toBeGreaterThanOrEqual(0);
    });

    it('should handle non-Error throws', async () => {
      originalFetchMock.mockRejectedValue('string error');
      const cb = new NetworkEventCallback(callback);
      networkObserver.subscribe(cb);

      await expect(globalScope.fetch('https://api.example.com/data')).rejects.toBe('string error');

      expect(events).toHaveLength(1);
      expect(events[0].error).toEqual({
        name: 'UnknownError',
        message: 'An unknown error occurred',
      });
    });
  });

  describe('fetch calls with junk data', () => {
    it('should pass junk data to originalfetch', async () => {
      const mockResponse = {
        status: 500,
        headers: {
          forEach: jest.fn(), // Mock function that does nothing
        },
      };
      originalFetchMock.mockResolvedValue(mockResponse);
      networkObserver.subscribe(new NetworkEventCallback(callback));
      expect(globalScope.fetch).not.toBe(originalFetchMock);

      const fetchJunkArgs = [
        [12345 as any, undefined],
        [null, null],
        [[1, 2, 3], { a: 1 }],
        [true, [1, 2, 3]],
        [undefined, undefined],
        ['two', 'args'],
        [undefined, { method: 'POST' }],
      ];

      // checks that the original fetch is called with the same junk data
      for (const args of fetchJunkArgs) {
        /* eslint-disable @typescript-eslint/no-unsafe-argument */
        const res = await globalScope.fetch(...(args as [any, any]));
        expect(originalFetchMock).toHaveBeenCalledWith(...args);
        expect(res).toEqual(mockResponse);
        /* eslint-enable @typescript-eslint/no-unsafe-argument */
      }
    });
  });

  describe('observer lifecycle', () => {
    it('should throw an exception if fetch is not supported', async () => {
      // Mock the global scope to not have fetch
      const scopeWithoutFetch = {} as typeof globalThis;
      jest.spyOn(Global, 'getGlobalScope').mockReturnValue(scopeWithoutFetch);
      const localLogger = {
        error: jest.fn(),
        disable: jest.fn(),
        enable: jest.fn(),
        warn: jest.fn(),
        debug: jest.fn(),
        log: jest.fn(),
      };
      new NetworkObserver(localLogger);
    });

    it('should handle missing global scope', () => {
      jest.spyOn(AnalyticsCore, 'getGlobalScope').mockReturnValue(undefined);
      const cb = new NetworkEventCallback(callback);
      networkObserver.subscribe(cb);

      expect(() => networkObserver.unsubscribe(cb)).not.toThrow();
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
      originalFetchMock.mockResolvedValue(mockResponse);
      const cb = new NetworkEventCallback(mockCallback);
      networkObserver.subscribe(cb);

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
        startTime: Date.now(),
        status: 200,
        toSerializable: () => ({ ...mockEvent }),
      };

      // Test with callback
      const mockCallback = jest.fn();
      const cb = new NetworkEventCallback(mockCallback);
      networkObserver.subscribe(cb);
      networkObserver.testNotifyEvent(mockEvent);
      expect(mockCallback).toHaveBeenCalledWith(mockEvent);

      // Test without callback
      networkObserver.unsubscribe(cb);
      networkObserver.testNotifyEvent(mockEvent);
      expect(mockCallback).toHaveBeenCalledTimes(1); // Still only called once
    });
  });

  describe('RequestWrapperFetch', () => {
    describe('body should return the text', () => {
      it('string', () => {
        const body = 'Hello World!';
        const requestWrapper = new RequestWrapperFetch({
          body,
        } as RequestInitSafe);
        expect(requestWrapper.body).toBe(body);
      });
    });
    describe('bodySize should return the body length when the body is of type', () => {
      it('string', () => {
        const body = 'Hello World!';
        const requestWrapper = new RequestWrapperFetch({
          body,
        } as RequestInitSafe);
        expect(requestWrapper.bodySize).toBe(body.length);
        expect(requestWrapper.bodySize).toBe(body.length); // do it again to make sure it's cached
      });
      it('Blob', () => {
        const blob = new Blob(['Hello World!']);
        const requestWrapper = new RequestWrapperFetch({
          body: blob,
        } as RequestInitSafe);
        expect(requestWrapper.bodySize).toBe(blob.size);
      });
      it('ArrayBuffer', () => {
        const buffer = new ArrayBuffer(8);
        for (let i = 0; i < buffer.byteLength; i++) {
          (buffer as any)[i] = i;
        }
        const requestWrapper = new RequestWrapperFetch({
          body: buffer,
          text: () => Promise.resolve(null),
        } as RequestInitSafe);
        expect(requestWrapper.bodySize).toBe(buffer.byteLength);
        expect(buffer.byteLength).toBe(8);

        // check that the array buffer is not modified
        for (let i = 0; i < buffer.byteLength; i++) {
          expect((buffer as any)[i]).toBe(i);
        }
      });
      it('ArrayBufferView', () => {
        const buffer = new ArrayBuffer(8);
        const arr = new Uint8Array(buffer);
        for (let i = 0; i < arr.length; i++) {
          arr[i] = i;
        }
        const requestWrapper = new RequestWrapperFetch({
          body: arr,
          text: () => Promise.resolve(null),
        } as RequestInitSafe);
        expect(requestWrapper.bodySize).toBe(arr.byteLength);

        // check that the array buffer is not modified
        expect(arr.byteLength).toBe(8);
        for (let i = 0; i < arr.length; i++) {
          expect(arr[i]).toBe(i);
        }
      });
      it('FormData', () => {
        // construct FormData with 2 entries
        const formData = new FormData();
        const val = 'value';
        formData.append('key', val);
        const blob = new Blob(['Hello World!']);
        formData.append('file', blob);
        const expectedSize = val.length + blob.size + 'key'.length + 'file'.length;
        const requestWrapper = new RequestWrapperFetch({
          body: formData as unknown as FetchRequestBody,
        } as RequestInitSafe);

        // spy on all methods that are not safe to call on FormData
        const unsafeFormDataMethods = ['append', 'delete', 'set'];
        const spies = [];
        for (const method of unsafeFormDataMethods) {
          // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
          const spy = jest.spyOn(FormData.prototype, method as any);
          spies.push({ spy, method });
        }

        // assert bodySize is correct and that no unsafe methods were called
        expect(requestWrapper.bodySize).toBe(expectedSize);
        expect(spies.length).toBe(unsafeFormDataMethods.length);
        for (const { spy } of spies) {
          expect(spy.mock.calls.length).toBe(0);
        }
      });
      it('URLSearchParams', () => {
        const params = new URLSearchParams();
        const val = 'value';
        params.append('key', val);
        const val2 = 'value2';
        params.append('key2', val2);
        const expectedSize = 'key='.length + val.length + '&key2='.length + val2.length;

        const unsafeURLSearchParamsMethods = ['append', 'delete', 'set'];
        const spies = [];
        for (const method of unsafeURLSearchParamsMethods) {
          // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
          const spy = jest.spyOn(URLSearchParams.prototype, method as any);
          spies.push({ spy, method });
        }

        const requestWrapper = new RequestWrapperFetch({
          body: params,
          text: () => Promise.resolve(null),
        } as RequestInitSafe);
        expect(requestWrapper.bodySize).toBe(expectedSize);
        expect(spies.length).toBe(unsafeURLSearchParamsMethods.length);
        for (const { spy } of spies) {
          expect(spy.mock.calls.length).toBe(0);
        }
      });
    });

    describe('bodySize should return undefined when', () => {
      it('FormData has an unexpected type', () => {
        // hack FormData to include an entry with an unexpected type
        // (this test )
        // eslint-disable-next-line @typescript-eslint/no-empty-function
        const HackedFormData = function () {};
        HackedFormData.prototype = Object.create(FormData.prototype);
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
        HackedFormData.prototype.entries = function () {
          return [
            ['key', 'value'],
            ['unknown', new ArrayBuffer(8)],
          ];
        };
        // eslint-disable-next-line @typescript-eslint/no-unsafe-call
        const formData = new (HackedFormData as any)();
        const requestWrapper = new RequestWrapperFetch({
          body: formData as unknown as FetchRequestBody,
        } as RequestInitSafe);
        expect(requestWrapper.bodySize).toBeUndefined();
      });
      it('FormData has >100 entries', () => {
        const formData = new FormData();
        for (let i = 0; i < 101; i++) {
          formData.append(`key${i}`, `value${i}`);
        }
        const requestWrapper = new RequestWrapperFetch({
          body: formData as unknown as FetchRequestBody,
        } as RequestInitSafe);
        expect(requestWrapper.bodySize).toBeUndefined();
      });
      it('body is undefined', () => {
        const body = undefined;
        const requestWrapper = new RequestWrapperFetch({
          body,
        } as RequestInitSafe);
        expect(requestWrapper.bodySize).toBeUndefined();
      });
      it('globalScope is not available', () => {
        jest.spyOn(AnalyticsCore, 'getGlobalScope').mockReturnValue(undefined);
        const body = 'Hello World!';
        const requestWrapper = new RequestWrapperFetch({
          body,
        } as RequestInitSafe);
        expect(requestWrapper.bodySize).toBeUndefined();
      });
    });

    describe('headers() should return', () => {
      it('{} when allowlist is empty', () => {
        const requestWrapper = new RequestWrapperFetch({
          headers: {
            'Content-Type': 'application/fake',
            'Content-Length': '100',
          },
        } as RequestInitSafe);
        expect(requestWrapper.headers([])).toEqual({});
      });
      it('an object when headers is an array', () => {
        const requestWrapper = new RequestWrapperFetch({
          headers: [
            ['Content-Type', 'application/fake'],
            ['Content-Length', '1234'],
          ],
        } as RequestInitSafe);
        expect(requestWrapper.headers([...SAFE_HEADERS])).toEqual({
          'Content-Type': 'application/fake',
          'Content-Length': '1234',
        });
      });
      it('{} when headers is undefined', () => {
        const requestWrapper = new RequestWrapperFetch({
          headers: undefined,
        } as RequestInitSafe);
        expect(requestWrapper.headers()).toEqual({});
      });
    });

    test('RequestWrapper interface changed. Make sure you know what you are doing.', () => {
      const props = Object.getOwnPropertyNames(RequestWrapperFetch.prototype);
      const expectedProps = ['headers', 'bodySize'];
      expectedProps.forEach((prop) => {
        expect(props).toContain(prop);
      });
    });
  });

  describe('ResponseWrapperFetch', () => {
    let mockResponse: any;
    const mockBody = { message: 'Hello from mock!', secret: 'secret' };
    beforeEach(() => {
      mockResponse = {
        body: null,
        bodyUsed: false,
        headers: new Headers({ 'Content-Type': 'application/json' }),
        ok: true,
        redirected: false,
        status: 200,
        statusText: 'OK',
        type: 'basic',
        url: 'https://api.example.com/data',
        clone: () => mockResponse as unknown as Response,
        arrayBuffer: async () => new ArrayBuffer(0),
        blob: async () => new Blob(),
        formData: async () => new FormData(),
        json: async () => mockBody,
        text: async () => JSON.stringify(mockBody),
      };
    });

    describe('.json()', () => {
      test('should return null if allowlist and exclude are undefined', async () => {
        const responseWrapper = new ResponseWrapperFetch(mockResponse as unknown as Response);
        const json = await responseWrapper.json();
        expect(json).toEqual(null);
      });

      test('json should return null if no rules are set', async () => {
        const responseWrapper = new ResponseWrapperFetch(mockResponse as unknown as Response);
        const json = await responseWrapper.json([], []);
        expect(json).toEqual(null);
      });

      test('json should include allowed fields in response', async () => {
        const responseWrapper = new ResponseWrapperFetch(mockResponse as unknown as Response);
        const json = await responseWrapper.json(['message'], []);
        expect(json).toEqual({ message: 'Hello from mock!' });
      });

      test('json should exclude excluded fields in response', async () => {
        const responseWrapper = new ResponseWrapperFetch(mockResponse as unknown as Response);
        const json = await responseWrapper.json(['**'], ['secret']);
        expect(json).toEqual({ message: 'Hello from mock!' });
      });

      test('should gracefully handle non-json responses', async () => {
        const mockResponseBadJson = {
          ...mockResponse,
          text: async () => 'not valid json',
          clone: () => mockResponseBadJson as unknown as Response,
        };
        const responseWrapper = new ResponseWrapperFetch(mockResponseBadJson as unknown as Response);
        const json = await responseWrapper.json(['**'], []);
        expect(json).toEqual(null);
      });

      test('should gracefully handle no body in response', async () => {
        const mockResponseNoText = {
          ...mockResponse,
          text: async () => undefined,
          clone: () => mockResponseNoText as unknown as Response,
        };
        const responseWrapper = new ResponseWrapperFetch(mockResponseNoText as unknown as Response);
        const json = await responseWrapper.json(['**'], []);
        expect(json).toEqual(null);
      });
    });

    describe('.headers()', () => {
      test('should return {} if allowlist is empty', () => {
        const responseWrapper = new ResponseWrapperFetch(mockResponse as unknown as Response);
        expect(responseWrapper.headers()).toEqual({});
      });
    });

    test('text should return null if text returns nothing', async () => {
      const mockResponseNonJson = {
        ...mockResponse,
        text: async () => null,
        clone: () => mockResponseNonJson as unknown as Response,
      };
      const responseWrapper = new ResponseWrapperFetch(mockResponseNonJson as unknown as Response);
      const json = await responseWrapper.text();
      expect(json).toBeNull();
    });

    test('text should return null if text throws an error', async () => {
      const mockResponseNonJson = {
        ...mockResponse,
        text: async () => {
          throw new Error('some error');
        },
        clone: () => mockResponseNonJson as unknown as Response,
      };
      const responseWrapper = new ResponseWrapperFetch(mockResponseNonJson as unknown as Response);
      const json = await responseWrapper.text();
      expect(json).toBeNull();
    });

    test('text should return a value', async () => {
      const mockedClone: any = jest.fn(() => mockResponseNonJson as unknown as Response);
      const mockResponseNonJson = {
        ...mockResponse,
        text: async () => 'some text',
        clone: mockedClone,
      };
      const responseWrapper = new ResponseWrapperFetch(mockResponseNonJson as unknown as Response);
      const text = await responseWrapper.text();
      expect(text).toBe('some text');
      const text2 = await responseWrapper.text();
      expect(text2).toBe('some text');

      // calling text 2x should not clone the response again
      expect(mockedClone).toHaveBeenCalledTimes(1);
    });

    test('bodySize should return undefined if content-length is not set', () => {
      const responseWrapper = new ResponseWrapperFetch(mockResponse as unknown as Response);
      const bodySize = responseWrapper.bodySize;
      expect(bodySize).toBeUndefined();
    });

    test('bodySize should return the content-length if set', () => {
      const responseWithContentLength = {
        ...mockResponse,
        headers: new Headers({ 'Content-Type': 'application/json', 'Content-Length': '1234' }),
      };
      const responseWrapper = new ResponseWrapperFetch(responseWithContentLength as unknown as Response);
      expect(responseWrapper.bodySize).toBe(1234);
      expect(responseWrapper.bodySize).toBe(1234); // 2x to check that it's cached
    });

    test('ResponseWrapper interface changed. Make sure you know what you are doing.', () => {
      const props = Object.getOwnPropertyNames(ResponseWrapperFetch.prototype);
      const expectedProps = ['headers', 'bodySize'];
      expectedProps.forEach((prop) => {
        expect(props).toContain(prop);
      });
    });
  });
});

describe('serializeNetworkRequestEvent', () => {
  it('should serialize a NetworkRequestEvent', () => {
    const event = {
      type: 'fetch',
      method: 'GET',
      url: 'https://api.example.com/data',
      status: 200,
      duration: 100,
      startTime: 100,
      endTime: 200,
      timestamp: 100,
      requestWrapper: {
        bodySize: 100,
        headers: () => ({
          'Content-Type': 'application/json',
        }),
      },
      responseWrapper: {
        bodySize: 100,
        headers: () => ({
          'Content-Type': 'application/json',
        }),
      },
    } as unknown as NetworkRequestEvent;
    /* eslint-disable @typescript-eslint/unbound-method */
    event.toSerializable = NetworkRequestEvent.prototype.toSerializable;
    const serialized = event.toSerializable();
    expect(serialized).toEqual({
      type: 'fetch',
      method: 'GET',
      url: 'https://api.example.com/data',
      status: 200,
      duration: 100,
      startTime: 100,
      endTime: 200,
      timestamp: 100,
      requestBodySize: 100,
      requestHeaders: {
        'Content-Type': 'application/json',
      },
      responseBodySize: 100,
      responseHeaders: {
        'Content-Type': 'application/json',
      },
    });
  });
});

describe('RequestWrapperXhr', () => {
  test('body should return string if request.body is a string', async () => {
    const requestWrapper = new RequestWrapperXhr('Hello World!', {});
    expect(requestWrapper.body).toBe('Hello World!');
  });

  test('body should return null if request.body is not a string', async () => {
    const requestWrapper = new RequestWrapperXhr(new Blob(['Hello World!']), {});
    expect(requestWrapper.body).toBeNull();
  });

  describe('.headers()', () => {
    test('should return undefined if allowlist empty', () => {
      const requestWrapper = new RequestWrapperXhr('Hello World!', {});
      expect(requestWrapper.headers()).toEqual({});
    });
  });

  describe('.json()', () => {
    test('should return null if allowlist and exclude are empty', async () => {
      const requestWrapper = new RequestWrapperXhr(
        JSON.stringify({ message: 'Hello from mock!', secret: 'secret' }),
        {},
      );
      const json = await requestWrapper.json();
      expect(json).toEqual(null);
    });

    test('should parse body as JSON', async () => {
      const requestWrapper = new RequestWrapperXhr(
        JSON.stringify({ message: 'Hello from mock!', secret: 'secret' }),
        {},
      );
      const json = await requestWrapper.json(['message', 'secret'], ['secret']);
      expect(json).toEqual({ message: 'Hello from mock!' });
    });
  });
});

describe('observeXhr', () => {
  interface MockXHROptions {
    readyState?: number;
    status?: number;
    responseText?: string;
  }

  class MockXHR {
    readyState = 4;
    status = 200;
    responseText: string = JSON.stringify({ success: true });
    responseType: XMLHttpRequestResponseType = '';
    response: any = { success: true };
    onreadystatechange: (() => void) | null = null;
    openCalled = false;
    sendCalled = false;
    setRequestHeaderCalled = false;

    constructor(options?: MockXHROptions) {
      if (options) {
        if (options.readyState !== undefined) this.readyState = options.readyState;
        if (options.status !== undefined) this.status = options.status;
        if (options.responseText !== undefined) this.responseText = options.responseText;
      }
    }

    getAllResponseHeaders(): string {
      return 'Content-Type: application/json\r\nContent-Length: 1234';
    }

    getResponseHeader(header: string): string | null {
      if (header === 'content-type') {
        return 'application/json';
      }
      if (header === 'content-length') {
        return '1234';
      }
      return null;
    }

    addEventListener(event: string, callback: () => void): void {
      if (event === 'loadend') {
        this.onreadystatechange = callback;
      }
    }

    open(): void {
      this.openCalled = true;
    }

    send(): void {
      this.sendCalled = true;
      if (typeof this.onreadystatechange === 'function') {
        this.onreadystatechange();
      }
    }

    setRequestHeader(header: string, value: string): void {
      this.setRequestHeaderCalled = true;
      (this as any)[header] = value;
    }
  }

  let networkObserver: any, originalGlobal;
  let originalMockXhrOpen: typeof MockXHR.prototype.open;
  let originalMockXhrSend: typeof MockXHR.prototype.send;
  let originalMockXhrSetRequestHeader: typeof MockXHR.prototype.setRequestHeader;

  beforeAll(() => {
    // override globalScope to include mock XHR
    originalGlobal = AnalyticsCore.getGlobalScope();
    networkObserver = new NetworkObserver();
    (networkObserver as unknown as any).globalScope = {
      ...originalGlobal,
      XMLHttpRequest: MockXHR,
      TextEncoder,
    } as any;
    // Save original MockXHR methods so we can restore between tests (patch persists across tests otherwise)
    originalMockXhrOpen = MockXHR.prototype.open;
    originalMockXhrSend = MockXHR.prototype.send;
    originalMockXhrSetRequestHeader = MockXHR.prototype.setRequestHeader;
  });

  afterAll(() => {});

  describe('xhr.open and xhr.send error handling', () => {
    function setup({ open, send, logger }: { open?: jest.Mock; send?: jest.Mock; logger?: Logger }) {
      class XHR extends MockXHR {}
      XHR.prototype.open = open ?? originalMockXhrOpen;
      XHR.prototype.send = send ?? originalMockXhrSend;
      XHR.prototype.setRequestHeader = originalMockXhrSetRequestHeader;
      jest.spyOn(Global, 'getGlobalScope').mockReturnValue({
        fetch: jest.fn(),
        XMLHttpRequest: XHR,
      } as unknown as typeof globalThis);
      new NetworkObserver(logger).subscribe(new NetworkEventCallback(jest.fn()));
      return new XHR() as unknown as XMLHttpRequest;
    }

    afterEach(() => {
      jest.restoreAllMocks();
    });

    it('forwards all open arguments exactly once when storing the event fails', () => {
      const open = jest.fn();
      const xhr = setup({ open });
      const setEvent = jest.fn(() => {
        throw new Error('cannot store event');
      });
      Object.defineProperty(xhr, '$$AmplitudeAnalyticsEvent', { set: setEvent });

      xhr.open('POST', '/data', false, 'user', 'password');

      expect(setEvent).toHaveBeenCalledTimes(1);
      expect(open).toHaveBeenCalledTimes(1);
      expect(open).toHaveBeenCalledWith('POST', '/data', false, 'user', 'password');
      expect(open.mock.instances[0]).toBe(xhr);
    });

    it('propagates the original open error even when storing the event fails', () => {
      const error = new Error('open failed');
      const open = jest.fn(() => {
        throw error;
      });
      const xhr = setup({ open });
      Object.defineProperty(xhr, '$$AmplitudeAnalyticsEvent', { writable: false });

      expect(() => xhr.open('GET', '/data')).toThrow(error);
      expect(open).toHaveBeenCalledTimes(1);
    });

    it('forwards the body exactly once when listener registration fails', () => {
      const send = jest.fn();
      const logger = new Logger();
      const debug = jest.spyOn(logger, 'debug').mockImplementation(() => {
        throw new Error('logging failed');
      });
      const xhr = setup({ send, logger });
      xhr.open('POST', '/data');
      jest.spyOn(xhr, 'addEventListener').mockImplementation(() => {
        throw new Error('listener registration failed');
      });

      xhr.send('body');

      expect(send).toHaveBeenCalledTimes(1);
      expect(debug).toHaveBeenCalled();
      expect(send).toHaveBeenCalledWith('body');
      expect(send.mock.instances[0]).toBe(xhr);
    });

    it('propagates the original send error even when reading the event fails', () => {
      const error = new Error('send failed');
      const send = jest.fn(() => {
        throw error;
      });
      const xhr = setup({ send });
      xhr.open('POST', '/data');
      Object.defineProperty(xhr, '$$AmplitudeAnalyticsEvent', {
        get() {
          throw new Error('event unavailable');
        },
      });

      expect(() => xhr.send()).toThrow(error);
      expect(send).toHaveBeenCalledTimes(1);
    });
  });

  describe('calls mock XHR', () => {
    // eslint-disable-next-line jest/no-done-callback
    it('should call mockXHR and retrieve event and still call original open/send', (done) => {
      const originalOpenSpy = jest.spyOn(MockXHR.prototype, 'open');
      const originalSendSpy = jest.spyOn(MockXHR.prototype, 'send');
      const originalSetRequestHeaderSpy = jest.spyOn(MockXHR.prototype, 'setRequestHeader');
      const callback = (event: NetworkRequestEvent) => {
        try {
          expect(originalOpenSpy).toHaveBeenCalledWith('GET', 'https://api.example.com/data');
          expect(originalSendSpy).toHaveBeenCalledWith('hello world!');
          expect(originalSetRequestHeaderSpy).toHaveBeenCalledWith('Authorization', 'secretpassword!');
          expect(originalSetRequestHeaderSpy).toHaveBeenCalledWith('X-Custom-Header', 'customvalue');
          expect(event.status).toBe(200);
          expect(event.type).toBe('xhr');
          expect(event.method).toBe('GET');
          expect(event.url).toBe('https://api.example.com/data');
          expect(event.responseWrapper?.headers([...SAFE_HEADERS])).toEqual({
            'Content-Type': 'application/json',
            'Content-Length': '1234',
          });
          expect(event.responseWrapper?.bodySize).toBe(1234);
          const responseWrapperXhr = event.responseWrapper as ResponseWrapperXhr;
          expect(responseWrapperXhr.getJson?.()).toEqual({ success: true });
          expect(event.requestWrapper?.headers([])).toEqual({});
          expect(event.requestWrapper?.bodySize).toBe('hello world!'.length);
          expect(event.duration).toBeGreaterThanOrEqual(0);
          expect(event.startTime).toBeGreaterThanOrEqual(0);
          expect(event.endTime).toBeGreaterThanOrEqual(event.startTime);
          expect(event.timestamp).toBeGreaterThanOrEqual(event.startTime);
          expect(xhr.openCalled).toBe(true);
          expect(xhr.sendCalled).toBe(true);
          done();
        } catch (error) {
          done(error);
        }
      };
      networkObserver.subscribe(new NetworkEventCallback(callback), undefined, true);
      const XMLHttpRequest = (networkObserver as unknown as any).globalScope.XMLHttpRequest;
      const xhr = new XMLHttpRequest();
      xhr.open('GET', 'https://api.example.com/data');
      xhr.setRequestHeader('Authorization', 'secretpassword!');
      xhr.setRequestHeader('X-Custom-Header', 'customvalue');
      xhr.send('hello world!');
    });

    // eslint-disable-next-line jest/no-done-callback
    describe('xhr.open monkey-patching order matters', () => {
      // Use a fresh observer so the first test's subscribe() actually patches MockXHR (shared observer already has isObserving=true)
      let networkObserver2: NetworkObserver;
      beforeAll(() => {
        MockXHR.prototype.open = originalMockXhrOpen;
        MockXHR.prototype.send = originalMockXhrSend;
        MockXHR.prototype.setRequestHeader = originalMockXhrSetRequestHeader;
        networkObserver2 = new NetworkObserver();
        (networkObserver2 as unknown as any).globalScope = (networkObserver as unknown as any).globalScope;
      });
      beforeEach(() => {
        jest.useFakeTimers();
      });
      afterEach(() => {
        jest.useRealTimers();
      });
      it('should not track event when xhr.open is called before patch ($$AmplitudeAnalyticsEvent not set)', () => {
        const XMLHttpRequest = (networkObserver2 as unknown as any).globalScope.XMLHttpRequest;
        const xhr = new XMLHttpRequest();
        xhr.open('GET', 'https://api.example.com/data');
        let callbackInvoked = false;
        const callback = () => {
          callbackInvoked = true;
        };
        const callbackToUnsubscribe = new NetworkEventCallback(callback);
        networkObserver2.subscribe(callbackToUnsubscribe);
        networkObserver2.subscribe(new NetworkEventCallback(callback));
        expect(xhr.sendCalled).toBe(false);
        expect(xhr.setRequestHeaderCalled).toBe(false);
        xhr.setRequestHeader('X-Custom-Header', 'customvalue');
        xhr.send('body');
        jest.runAllTimers();
        expect(callbackInvoked).toBe(false);
        expect(xhr.sendCalled).toBe(true);
        expect(xhr.setRequestHeaderCalled).toBe(true);
        expect(xhr.$$AmplitudeAnalyticsEvent).toBeUndefined();
        networkObserver2.unsubscribe(callbackToUnsubscribe);
      });

      it('should invoke callback when xhr.open is called after patch ($$AmplitudeAnalyticsEvent set)', () => {
        const XMLHttpRequest = (networkObserver2 as unknown as any).globalScope.XMLHttpRequest;
        const xhr = new XMLHttpRequest();
        let callbackInvoked = false;
        const callback = () => {
          callbackInvoked = true;
        };
        networkObserver2.subscribe(new NetworkEventCallback(callback));
        xhr.open('GET', 'https://api.example.com/data');
        expect(xhr.sendCalled).toBe(false);
        expect(xhr.setRequestHeaderCalled).toBe(false);
        xhr.setRequestHeader('X-Custom-Header', 'customvalue');
        xhr.send('body');
        jest.advanceTimersByTime(100);
        expect(xhr.$$AmplitudeAnalyticsEvent).toBeDefined();
        expect(callbackInvoked).toBe(true);
      });
    });
  });

  describe('createXhrJsonParser()', () => {
    test('should return null if responseType is not supported', () => {
      const xhr = {
        responseType: 'ArrayBuffer',
        get responseText() {
          throw new Error('some error');
        },
        get response() {
          throw new Error('some error');
        },
      };
      const networkObserver = new NetworkObserver();
      const getJson = NetworkObserver.createXhrJsonParser(xhr as unknown as XMLHttpRequest, networkObserver);
      expect(getJson()).toBeNull();
    });

    test('should return parsed JSON if responseType is text', () => {
      const xhr = {
        responseType: 'text',
        responseText: '{"message": "Hello from mock!"}',
        get response() {
          throw new Error('some error');
        },
      };
      const networkObserver = new NetworkObserver();
      const getJson = NetworkObserver.createXhrJsonParser(xhr as unknown as XMLHttpRequest, networkObserver);
      expect(getJson()).toEqual({ message: 'Hello from mock!' });
    });

    test('should return JS object if responseType is json', () => {
      const xhr = {
        responseType: 'json',
        response: { message: 'Hello from mock!' },
        get responseText() {
          throw new Error('some error');
        },
      };
      const networkObserver = new NetworkObserver();
      (networkObserver as unknown as any).globalScope = {
        structuredClone: (obj: any) => JSON.parse(JSON.stringify(obj)),
      };
      const getJson = NetworkObserver.createXhrJsonParser(xhr as unknown as XMLHttpRequest, networkObserver);
      const jsOutput = getJson();
      expect(jsOutput).toEqual({ message: 'Hello from mock!' });
      expect(jsOutput).not.toBe(xhr.response);
    });

    test('should return null if browser is very old and does not support structuredClone', () => {
      const xhr = {
        responseType: 'json',
        response: { message: 'Hello from mock!' },
        get responseText() {
          throw new Error('some error');
        },
      };
      const networkObserver = new NetworkObserver();
      (networkObserver as unknown as any).globalScope = null;
      const getJson = NetworkObserver.createXhrJsonParser(xhr as unknown as XMLHttpRequest, networkObserver);
      expect(getJson()).toEqual(null);
    });

    test('should return null if response is string andnot valid JSON', () => {
      const xhr = {
        responseType: 'text',
        responseText: 'not valid json',
        get response() {
          throw new Error('some error');
        },
      };
      const networkObserver = new NetworkObserver();
      const getJson = NetworkObserver.createXhrJsonParser(xhr as unknown as XMLHttpRequest, networkObserver);
      expect(getJson()).toEqual(null);
    });
  });
});

describe('ResponseWrapperXhr', () => {
  describe('.headers()', () => {
    test('should return {} if allowlist is empty', () => {
      const responseWrapper = new ResponseWrapperXhr(200, '', 0, () => 'some body');
      expect(responseWrapper.headers()).toEqual({});
    });

    test('should return {} if headerString is empty', () => {
      const responseWrapper = new ResponseWrapperXhr(200, '', 0, () => 'some body');
      expect(responseWrapper.headers()).toEqual({});
    });
  });

  test('should return {} if headersString is empty', async () => {
    const responseWrapper = new ResponseWrapperXhr(200, 'hello=world', 0, () => 'some text');
    expect(responseWrapper.headers()).toEqual({});
  });

  describe('.json()', () => {
    test('should return null if allowlist and exclude are empty', async () => {
      const responseWrapper = new ResponseWrapperXhr(200, '', 0, () => 'some body');
      const json = await responseWrapper.json();
      expect(json).toEqual(null);
    });

    test('should return null if allowlist is empty', async () => {
      const responseWrapper = new ResponseWrapperXhr(200, '', 0, () => 'some body');
      const json = await responseWrapper.json([], ['secret']);
      expect(json).toEqual(null);
    });

    test('should parse JSON response', async () => {
      const response = {
        message: 'Hello from mock!',
        secret: 'secret',
      };
      const responseWrapper = new ResponseWrapperXhr(200, '', 0, () => response);
      const json = await responseWrapper.json(['message'], ['secret']);
      expect(json).toEqual({ message: 'Hello from mock!' });
    });

    test('should return null if text is empty', async () => {
      const responseWrapper = new ResponseWrapperXhr(200, '', 0, () => '');
      const json = await responseWrapper.json(['**'], []);
      expect(json).toEqual(null);
    });

    test('should return null if text is not valid json', async () => {
      const getJson = () => {
        try {
          return JSON.parse('not valid json');
        } catch (e) {
          return null;
        }
      };
      const responseWrapper = new ResponseWrapperXhr(200, '', 0, getJson);
      const json = await responseWrapper.json(['**'], []);
      expect(json).toEqual(null);
    });
  });
});

describe('RequestWrapperFetch', () => {
  test(
    `ReadableStream should always return bodySize=undefined and never be consumed. ` +
      `If this test fails, it means that the ReadableStream is being consumed ` +
      `and needs to be fixed. No exceptions.`,
    () => {
      const readableStream = new streams.ReadableStream({
        start(controller) {
          controller.enqueue(new TextEncoder().encode('Hello World!'));
          controller.close();
        },
      });

      // spy on all of ReadableStream methods
      const spies = [];
      const methods = Object.getOwnPropertyNames(streams.ReadableStream.prototype);
      for (const method of methods) {
        if (typeof (readableStream as any)[method] === 'function') {
          const spy = jest.spyOn(readableStream as any, method);
          spies.push(spy);
        }
      }

      const responseWrapper = new RequestWrapperFetch({
        body: readableStream,
        headers: new Headers({ 'Content-Type': 'application/json', 'Content-Length': '1234' }),
        status: 200,
      } as unknown as RequestInitSafe);
      const bodySize = responseWrapper.bodySize;
      expect(bodySize).toBeUndefined();

      // check that no methods were called on ReadableStream
      expect(spies.length).toBeGreaterThan(0);
      for (const spy of spies) {
        expect(spy).not.toHaveBeenCalled();
      }
    },
  );

  test('should return string if request.body is a string', () => {
    const requestWrapper = new RequestWrapperFetch({
      body: 'Hello World!',
      headers: new Headers({ 'Content-Type': 'application/json', 'Content-Length': '1234' }),
      status: 200,
    } as unknown as RequestInitSafe);
    expect(requestWrapper.body).toBe('Hello World!');
  });

  it('should return null if request.body is not a string', () => {
    const requestWrapper = new RequestWrapperFetch({
      body: null,
      headers: new Headers({ 'Content-Type': 'application/json', 'Content-Length': '1234' }),
      status: 200,
    } as unknown as RequestInitSafe);
    expect(requestWrapper.body).toBe(null);
  });

  test('bodySize should be undefined for null/undefined body (e.g. GET)', () => {
    for (const body of [null, undefined]) {
      const requestWrapper = new RequestWrapperFetch({
        body,
        headers: new Headers({ 'Content-Type': 'application/json' }),
        method: 'GET',
      } as unknown as RequestInitSafe);
      expect(requestWrapper.bodySize).toBeUndefined();
    }
  });

  test('bodySize should not throw when ReadableStream global is missing (React Native / Hermes)', () => {
    const original = (globalThis as { ReadableStream?: unknown }).ReadableStream;
    try {
      // Simulate Hermes: `instanceof ReadableStream` throws if the binding is missing.
      delete (globalThis as { ReadableStream?: unknown }).ReadableStream;

      // null body (GET) and an unrecognized body both used to fall through to
      // `instanceof ReadableStream` and crash when that global is absent.
      for (const body of [null, { not: 'a known body type' }]) {
        const requestWrapper = new RequestWrapperFetch({
          body,
          headers: { 'Content-Type': 'application/json' },
          method: 'GET',
        } as unknown as RequestInitSafe);
        expect(() => requestWrapper.bodySize).not.toThrow();
        expect(requestWrapper.bodySize).toBeUndefined();
      }
    } finally {
      if (original !== undefined) {
        (globalThis as { ReadableStream?: unknown }).ReadableStream = original;
      }
    }
  });

  describe('.json()', () => {
    test('should return null if allowlist and exclude are empty', async () => {
      const requestWrapper = new RequestWrapperFetch({
        body: JSON.stringify({ message: 'Hello from mock!', secret: 'secret' }),
        headers: new Headers({ 'Content-Type': 'application/json', 'Content-Length': '1234' }),
        status: 200,
      } as unknown as RequestInitSafe);
      const json = await requestWrapper.json();
      expect(json).toEqual(null);
    });

    test('should return null if allowlist is empty', async () => {
      const requestWrapper = new RequestWrapperFetch({
        body: JSON.stringify({ message: 'Hello from mock!', secret: 'secret' }),
        headers: new Headers({ 'Content-Type': 'application/json', 'Content-Length': '1234' }),
        status: 200,
      } as unknown as RequestInitSafe);
      const json = await requestWrapper.json([], ['secret']);
      expect(json).toEqual(null);
    });

    test('should parse body as JSON', async () => {
      const requestWrapper = new RequestWrapperFetch({
        body: JSON.stringify({ message: 'Hello from mock!', secret: 'secret' }),
        headers: new Headers({ 'Content-Type': 'application/json', 'Content-Length': '1234' }),
        status: 200,
      } as unknown as RequestInitSafe);
      const json = await requestWrapper.json(['message'], ['secret']);
      expect(json).toEqual({ message: 'Hello from mock!' });
    });
  });
});

describe('networkObserver', () => {
  test('singleton should be an instance of NetworkObserver', () => {
    expect(networkObserver).toBeInstanceOf(NetworkObserver);
  });
});

describe('NetworkRequestEvent', () => {
  test('status should be 0 if not set', () => {
    const event = new NetworkRequestEvent('xhr', 'GET', 0, 0, 'https://api.example.com/data');
    expect(event.status).toBe(0);
  });
});

describe('pruneHeaders', () => {
  test('should be empty object if allowlist is undefined', () => {
    const headers = {
      'Content-Type': 'application/json',
      'Content-Length': '1234',
      authorization: 'secretpassword!',
    };
    const prunedHeaders = pruneHeaders(headers, { allow: undefined });
    expect(prunedHeaders).toEqual({});
  });
  test('should exclude headers that are forbidden', () => {
    const headers = {
      'Content-Type': 'application/json',
      'Content-Length': '1234',
      authorization: 'secretpassword!',
    };
    const prunedHeaders = pruneHeaders(headers, { allow: [...SAFE_HEADERS] });
    expect(prunedHeaders).toEqual({
      'Content-Type': 'application/json',
      'Content-Length': '1234',
    });
  });

  test('should include headers that are safe', () => {
    const headers = {
      'Content-Type': 'application/json',
      'Content-Length': '1234',
      'X-Custom-Header': 'customvalue',
      authorization: 'secretpassword!',
    };
    const prunedHeaders = pruneHeaders(headers, { allow: [...SAFE_HEADERS] });
    expect(prunedHeaders).toEqual({
      'Content-Type': 'application/json',
      'Content-Length': '1234',
    });
  });

  test('should exclude unsafe headers even if in allowlist', () => {
    const headers = {
      'Content-Type': 'application/json',
      'Content-Length': '1234',
      'X-Custom-Header': 'customvalue',
      authorization: 'secretpassword!',
    };
    const prunedHeaders = pruneHeaders(headers, { allow: ['authorization'] });
    expect(prunedHeaders).toEqual({});
  });

  test('should delete forbidden headers if strategy is remove', () => {
    const headers = {
      'Content-Type': 'application/json',
      'Content-Length': '1234',
      'X-Custom-Header': 'customvalue',
      authorization: 'secretpassword!',
    };
    const prunedHeaders = pruneHeaders(headers, {
      allow: [...SAFE_HEADERS],
      strategy: PRUNE_STRATEGY.REMOVE,
    });
    expect(prunedHeaders).toEqual({
      'Content-Length': '1234',
      'Content-Type': 'application/json',
    });
  });

  test('should show headers as redacted if strategy is redact', () => {
    const headers = {
      'Content-Type': 'application/json',
      'Content-Length': '1234',
      authorization: 'secretpassword!',
      cookie: 'secretcookie!',
      'set-cookie': 'secretsetcookie!',
      'X-Custom-Header': 'customvalue',
      'Unallowed-Header': 'unallowed-value',
    };
    const prunedHeaders = pruneHeaders(headers, {
      allow: [...SAFE_HEADERS, 'X-Custom-Header'],
      strategy: PRUNE_STRATEGY.REDACT,
    });
    expect(prunedHeaders).toEqual({
      'Content-Type': 'application/json',
      'Content-Length': '1234',
      authorization: '[REDACTED]',
      cookie: '[REDACTED]',
      'set-cookie': '[REDACTED]',
      'X-Custom-Header': 'customvalue',
      'Unallowed-Header': '[REDACTED]',
    });

    for (const forbiddenHeader of FORBIDDEN_HEADERS) {
      expect(prunedHeaders[forbiddenHeader.toLowerCase()]).toBe('[REDACTED]');
    }
  });
});

describe('basic auth', () => {
  test('should not capture basic auth', () => {
    const networkObserver = new NetworkObserver();
    const events: NetworkRequestEvent[] = [];
    jest.spyOn(networkObserver as unknown as any, 'triggerEventCallbacks').mockImplementation((event) => {
      events.push(event as NetworkRequestEvent);
    });
    networkObserver.handleNetworkRequestEvent(
      'fetch',
      'https://username:password@api.example.com/data',
      undefined,
      undefined,
      undefined,
      0,
      0,
    );
    expect(events).toHaveLength(1);
    console.log(events[0].url);
    expect(events[0].url).toBe('https://api.example.com/data');
  });
});
