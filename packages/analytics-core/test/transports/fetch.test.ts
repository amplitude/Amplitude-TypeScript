/**
 * @jest-environment jsdom
 */

import { FetchTransport } from '../../src/transports/fetch';
import { Status } from '../../src/types/status';
import 'isomorphic-fetch';

describe('fetch', () => {
  describe('send', () => {
    test.each([
      ['{}'], // ideally response body should be json format to an application/json request
      [''], // test the edge case where response body is non-json format
      ['<'],
    ])('should resolve with response', async (body) => {
      const transport = new FetchTransport();
      const url = 'http://localhost:3000';
      const payload = {
        api_key: '',
        events: [],
      };
      const result = {
        statusCode: 200,
        status: Status.Success as const,
        body: {
          eventsIngested: 0,
          payloadSizeBytes: 0,
          serverUploadTime: 0,
        },
      };
      jest.spyOn(window, 'fetch').mockReturnValueOnce(Promise.resolve(new Response(body)));
      jest.spyOn(transport, 'buildResponse').mockReturnValueOnce(result);
      const response = await transport.send(url, payload);
      expect(response).toEqual(result);
    });

    test('should include custom headers in request', async () => {
      const customHeaders = {
        Authorization: 'Bearer token123',
      };
      const transport = new FetchTransport(customHeaders);
      const url = 'http://localhost:3000';
      const payload = {
        api_key: '',
        events: [],
      };

      const fetchSpy = jest.spyOn(window, 'fetch').mockReturnValueOnce(Promise.resolve(new Response('{}')));

      await transport.send(url, payload);

      expect(fetchSpy).toHaveBeenCalledWith(url, {
        headers: {
          'Content-Type': 'application/json',
          Accept: '*/*',
          Authorization: 'Bearer token123',
        },
        body: JSON.stringify(payload),
        method: 'POST',
        signal: expect.any(AbortSignal),
      });
    });

    test('should allow custom headers to override defaults', async () => {
      const customHeaders = {
        'Content-Type': 'text/plain',
        Accept: 'application/json',
      };
      const transport = new FetchTransport(customHeaders);
      const url = 'http://localhost:3000';
      const payload = {
        api_key: '',
        events: [],
      };

      const fetchSpy = jest.spyOn(window, 'fetch').mockReturnValueOnce(Promise.resolve(new Response('{}')));

      await transport.send(url, payload);

      expect(fetchSpy).toHaveBeenCalledWith(url, {
        headers: {
          'Content-Type': 'text/plain',
          Accept: 'application/json',
        },
        body: JSON.stringify(payload),
        method: 'POST',
        signal: expect.any(AbortSignal),
      });
    });

    test('should work without custom headers (backward compatibility)', async () => {
      const transport = new FetchTransport();
      const url = 'http://localhost:3000';
      const payload = {
        api_key: '',
        events: [],
      };

      const fetchSpy = jest.spyOn(window, 'fetch').mockReturnValueOnce(Promise.resolve(new Response('{}')));

      await transport.send(url, payload);

      expect(fetchSpy).toHaveBeenCalledWith(url, {
        headers: {
          'Content-Type': 'application/json',
          Accept: '*/*',
        },
        body: JSON.stringify(payload),
        method: 'POST',
        signal: expect.any(AbortSignal),
      });
    });
  });

  describe('send timeout', () => {
    const url = 'http://localhost:3000';
    const payload = {
      api_key: '',
      events: [],
    };

    // A request that never gets a response: it only settles when its signal is aborted.
    const mockFetchThatNeverResponds = () =>
      jest.spyOn(window, 'fetch').mockImplementation(
        (_url, options) =>
          new Promise((_resolve, reject) => {
            options?.signal?.addEventListener('abort', () => reject(new Error('aborted')));
          }),
      );

    beforeEach(() => {
      jest.useFakeTimers();
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    test('should abort a request that gets no response within 60 seconds by default', async () => {
      mockFetchThatNeverResponds();
      const transport = new FetchTransport();

      const send = transport.send(url, payload);
      let settled = false;
      send.catch(() => undefined).finally(() => (settled = true));
      await jest.advanceTimersByTimeAsync(59_999);
      expect(settled).toBe(false);
      await jest.advanceTimersByTimeAsync(1);

      await expect(send).rejects.toThrow('aborted');
    });

    test('should abort a request after a custom timeout', async () => {
      mockFetchThatNeverResponds();
      const transport = new FetchTransport({}, 5_000);

      const send = transport.send(url, payload);
      send.catch(() => undefined);
      await jest.advanceTimersByTimeAsync(5_000);

      await expect(send).rejects.toThrow('aborted');
    });

    test('should clear the timeout once the response arrives', async () => {
      jest.spyOn(window, 'fetch').mockReturnValueOnce(Promise.resolve(new Response('{}')));
      const transport = new FetchTransport();

      await transport.send(url, payload);

      expect(jest.getTimerCount()).toBe(0);
    });

    test('should not abort when the timeout is disabled', async () => {
      const fetchSpy = jest.spyOn(window, 'fetch').mockReturnValueOnce(Promise.resolve(new Response('{}')));
      const transport = new FetchTransport({}, 0);

      await transport.send(url, payload);

      expect(fetchSpy.mock.calls[0][1]).not.toHaveProperty('signal');
      expect(jest.getTimerCount()).toBe(0);
    });

    test('should send without a timeout where AbortController is not available', async () => {
      const originalAbortController = globalThis.AbortController;
      // @ts-expect-error simulating a runtime without AbortController
      delete globalThis.AbortController;
      try {
        const fetchSpy = jest.spyOn(window, 'fetch').mockReturnValueOnce(Promise.resolve(new Response('{}')));
        const transport = new FetchTransport();

        await transport.send(url, payload);

        expect(fetchSpy.mock.calls[0][1]).not.toHaveProperty('signal');
      } finally {
        globalThis.AbortController = originalAbortController;
      }
    });
  });
});
