import { Payload } from './payload';
import { Response as AnalyticsResponse } from './response';

export interface Transport {
  send(serverUrl: string, payload: Payload, enableRequestBodyCompression?: boolean): Promise<AnalyticsResponse | null>;
}

export type TransportType = 'xhr' | 'beacon' | 'fetch';

export interface TransportOptions {
  type?: TransportType;
  headers?: Record<string, string>;
  // Whether the fetch transport sets `keepalive` so uploads survive page navigation.
  // Enabled unless explicitly set to false. Has no effect on the xhr/beacon transports.
  enableKeepalive?: boolean;
  // Referrer policy to use for fetch transport requests.
  // Has no effect on xhr/beacon transports.
  referrerPolicy?: ReferrerPolicy;
}

export type TransportTypeOrOptions = TransportType | TransportOptions;

//
/* eslint-disable-next-line no-restricted-globals */
export type HttpRequest = RequestInit;

/**
 * Sends one HTTP request attempt. The SDK owns response parsing and retries.
 * Implementations may modify or reroute requests and must preserve abort signals and
 * keepalive behavior where supported. Reject on network errors; return HTTP error responses.
 */
export interface HttpClient {
  /**
   * Interface for implementing a custom HTTP send event.
   *
   * Must match the same API as the Web API `fetch(resource: url, options: RequestInit): Promise<Response>`
   *
   * @param resource string The URL to send the request to.
   * @param options RequestInit Object containing any custom settings that are applied to the request. Follows the [RequestInit](https://developer.mozilla.org/en-US/docs/Web/API/RequestInit) interface used in window.fetch
   * @returns Promise<Response>  https://developer.mozilla.org/en-US/docs/Web/API/Response
   */
  send(resource: string, options: HttpRequest): Promise<Response>;
}
