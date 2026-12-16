import { FORBIDDEN_HEADERS, getGlobalScope, SAFE_HEADERS } from '@amplitude/analytics-core';

import { type BodyCaptureRuleConfig, captureSerializedBody, isBodyCaptureEnabled } from './network-body-capture';
import { truncateUtf8 } from './utils/utf8-byte-length';

export type ResponseBodyStatus = 'captured' | 'truncated' | 'skipped_binary' | 'error';

export interface NetworkRequestEvent {
  timestamp: number;
  type: 'fetch';
  method: string;
  url: string;
  status?: number;
  duration?: number;
  requestHeaders?: Record<string, string>;
  responseHeaders?: Record<string, string>;
  requestBody?: string;
  responseBody?: string;
  responseBodyStatus?: ResponseBodyStatus;
  error?: {
    name: string;
    message: string;
  };
}

export type NetworkEventCallback = (event: NetworkRequestEvent) => void;

export interface NetworkBodyConfig {
  request?: BodyCaptureRuleConfig;
  response?: BodyCaptureRuleConfig;
  maxBodySizeBytes?: number;
}

export interface NetworkConfig {
  enabled: boolean;
  body?: NetworkBodyConfig;
}

const DEFAULT_MAX_BODY_SIZE_BYTES = 10240; // 10KB

const BINARY_CONTENT_TYPE = /^(image\/|audio\/|video\/|application\/octet-stream|font\/)/i;

function captureHeaders(headers: Headers): Record<string, string> {
  const captured: Record<string, string> = {};
  headers.forEach((value, name) => {
    const key = name.toLowerCase();
    if (SAFE_HEADERS.includes(key) && !FORBIDDEN_HEADERS.includes(key)) {
      captured[key] = value;
    }
  });
  return captured;
}

function captureUrl(url: string, path: string): string {
  // Validate against a fixed base, but keep relative paths relative and omit fragments.
  const parsed = new URL(url, 'https://example.invalid');
  if (!parsed.search) return path;
  // URLSearchParams tolerates invalid escapes; omit the query in that case.
  decodeURIComponent(parsed.search);
  const masked = new URLSearchParams();
  parsed.searchParams.forEach((_, name) => masked.append(name, '***'));
  return `${path}?${masked.toString()}`;
}

function serializeRequestBody(body: BodyInit | null | undefined): string | undefined {
  if (body === null || body === undefined) return undefined;
  if (typeof body === 'string') return body;
  if (body instanceof URLSearchParams) return body.toString();
  if (body instanceof FormData) {
    const parts: string[] = [];
    body.forEach((value, key) => {
      parts.push(`${key}=${typeof value === 'string' ? value : '[File]'}`);
    });
    return parts.join('&');
  }
  // Blob, ArrayBuffer, ArrayBufferView, ReadableStream — skip
  return undefined;
}

export class NetworkObservers {
  private fetchObserver: (() => void) | null = null;
  private eventCallback?: NetworkEventCallback;
  private networkConfig?: NetworkConfig;

  start(eventCallback: NetworkEventCallback, networkConfig?: NetworkConfig, ignoredUrls: string[] = []) {
    this.eventCallback = eventCallback;
    this.networkConfig = networkConfig;
    this.observeFetch(ignoredUrls);
  }

  stop() {
    this.fetchObserver?.();
    this.fetchObserver = null;
    this.eventCallback = undefined;
    this.networkConfig = undefined;
  }

  protected notifyEvent(event: NetworkRequestEvent) {
    this.eventCallback?.(event);
  }

  private observeFetch(ignoredUrls: string[]) {
    const globalScope = getGlobalScope();
    if (!globalScope) return;

    const originalFetch = globalScope.fetch;
    if (!originalFetch) return;

    globalScope.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
      const startTime = Date.now();
      const request = typeof input === 'object' && 'url' in input ? input : undefined;
      const rawUrl = request ? request.url : String(input);
      if (ignoredUrls.some((prefix) => rawUrl.startsWith(prefix))) return originalFetch(input, init);

      const path = rawUrl.split(/[?#]/, 1)[0];
      const requestEvent: NetworkRequestEvent = {
        timestamp: startTime,
        type: 'fetch',
        method: init?.method || request?.method || 'GET',
        url: path,
      };
      let captureResponseHeaders = false;
      try {
        const url = captureUrl(rawUrl, path);
        const headers = init?.headers || request?.headers;
        if (headers) requestEvent.requestHeaders = captureHeaders(new Headers(headers));
        requestEvent.url = url;
        captureResponseHeaders = true;
      } catch {
        // Leave only the path if the request metadata cannot be parsed.
      }

      const {
        request: requestRule,
        response: responseRule,
        maxBodySizeBytes = DEFAULT_MAX_BODY_SIZE_BYTES,
      } = this.networkConfig?.body ?? {};
      if (isBodyCaptureEnabled(requestRule)) {
        const serialized = serializeRequestBody(init?.body);
        if (serialized !== undefined) {
          const body = captureSerializedBody(serialized, requestRule, maxBodySizeBytes, truncateUtf8);
          if (body) requestEvent.requestBody = body.value;
        }
      }

      return originalFetch(input, init).then(
        (response) => {
          requestEvent.status = response.status;
          requestEvent.duration = Date.now() - startTime;
          try {
            if (captureResponseHeaders) requestEvent.responseHeaders = captureHeaders(response.headers);
            if (isBodyCaptureEnabled(responseRule)) {
              if (BINARY_CONTENT_TYPE.test(response.headers.get('content-type') || '')) {
                requestEvent.responseBodyStatus = 'skipped_binary';
              } else {
                // Read a clone without blocking the response return to the caller.
                response
                  .clone()
                  .text()
                  .then(
                    (text) => {
                      const body = captureSerializedBody(text, responseRule, maxBodySizeBytes, truncateUtf8);
                      if (body) {
                        requestEvent.responseBody = body.value;
                        requestEvent.responseBodyStatus = body.truncated ? 'truncated' : 'captured';
                      }
                      this.notifyEvent(requestEvent);
                    },
                    () => {
                      requestEvent.responseBodyStatus = 'error';
                      this.notifyEvent(requestEvent);
                    },
                  );
                return response;
              }
            }
          } catch {
            delete requestEvent.requestHeaders;
            delete requestEvent.responseHeaders;
            requestEvent.url = path;
          }
          this.notifyEvent(requestEvent);
          return response;
        },
        (error: Error) => {
          requestEvent.duration = Date.now() - startTime;
          requestEvent.error = {
            name: error.name || 'UnknownError',
            // A rejected fetch can echo the original URL in its error message.
            message: rawUrl.includes('?') ? 'Failed to fetch' : error.message || 'An unknown error occurred',
          };
          this.notifyEvent(requestEvent);
          throw error;
        },
      );
    };

    this.fetchObserver = () => {
      globalScope.fetch = originalFetch;
    };
  }
}
