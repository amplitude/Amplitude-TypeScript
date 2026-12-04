import { BaseTransport } from './base';
import { Transport } from '../types/transport';
import { Payload } from '../types/payload';
import { Response } from '../types/response';

// Destination.flush() starts no new upload while one is still pending, so a request that never settles
// (a proxy or firewall holding the connection, a connection dropped mid-request) would block every later
// upload. Some runtimes (e.g. iOS under React Native) wait on such a request forever without a timeout.
const DEFAULT_SEND_TIMEOUT_MS = 60_000;

export class FetchTransport extends BaseTransport implements Transport {
  private customHeaders: Record<string, string>;
  private sendTimeoutMs: number;

  /**
   * @param customHeaders Headers added to every upload request.
   * @param sendTimeoutMs Milliseconds before a pending upload is aborted, so it fails like any network error and
   * Destination retries or drops it instead of blocking later uploads. Defaults to 60 seconds; `<= 0` disables it.
   */
  constructor(customHeaders: Record<string, string> = {}, sendTimeoutMs: number = DEFAULT_SEND_TIMEOUT_MS) {
    super();
    this.customHeaders = customHeaders;
    this.sendTimeoutMs = sendTimeoutMs;
  }

  async send(serverUrl: string, payload: Payload): Promise<Response | null> {
    /* istanbul ignore if */
    if (typeof fetch === 'undefined') {
      throw new Error('FetchTransport is not supported');
    }
    const abortController =
      this.sendTimeoutMs > 0 && typeof AbortController !== 'undefined' ? new AbortController() : undefined;
    const options: RequestInit = {
      headers: {
        'Content-Type': 'application/json',
        Accept: '*/*',
        ...this.customHeaders,
      },
      body: JSON.stringify(payload),
      method: 'POST',
      ...(abortController && { signal: abortController.signal }),
    };
    const timeoutId = abortController && setTimeout(() => abortController.abort(), this.sendTimeoutMs);
    try {
      const response = await fetch(serverUrl, options);
      const responseText = await response.text();
      try {
        // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
        return this.buildResponse(JSON.parse(responseText));
      } catch {
        return this.buildResponse({ code: response.status });
      }
    } finally {
      clearTimeout(timeoutId);
    }
  }
}
