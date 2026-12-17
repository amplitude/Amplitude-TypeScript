import { BaseTransport, Payload, Response } from '@amplitude/analytics-core';
import { Platform } from 'react-native';

function usesReactNativeXhr(): boolean {
  const xhr = typeof XMLHttpRequest === 'function' ? XMLHttpRequest : undefined;
  const prototype = xhr?.prototype as (XMLHttpRequest & { setTrackingName?: unknown }) | undefined;

  // whatwg-fetch uses the current global XMLHttpRequest. React Native defines this extension on its own prototype.
  return (
    typeof prototype?.setTrackingName === 'function' &&
    Object.prototype.hasOwnProperty.call(prototype, 'setTrackingName')
  );
}

function supportsNativeGzip(): boolean {
  const usesFetchPolyfill = (fetch as typeof fetch & { polyfill?: boolean }).polyfill === true;
  return usesFetchPolyfill && ['android', 'ios'].includes(Platform.OS) && usesReactNativeXhr();
}

export class ReactNativeFetchTransport extends BaseTransport {
  override async send(serverUrl: string, payload: Payload, shouldCompressUploadBody = false): Promise<Response | null> {
    if (typeof fetch === 'undefined') {
      throw new Error('FetchTransport is not supported');
    }

    // React Native's native networking layer gzips string bodies when it sees this header.
    const body = JSON.stringify(payload);
    const useGzip = shouldCompressUploadBody && typeof body === 'string' && supportsNativeGzip();
    const headers = { 'Content-Type': 'application/json', Accept: '*/*' };
    let response = await fetch(serverUrl, {
      method: 'POST',
      headers: useGzip ? { ...headers, 'Content-Encoding': 'gzip' } : headers,
      body,
    });

    // A custom endpoint may reject gzip without including the HTTP status in its JSON.
    if (useGzip && response.status === 415) {
      response = await fetch(serverUrl, { method: 'POST', headers, body });
    }

    const responseText = await response.text();
    try {
      // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
      return this.buildResponse(JSON.parse(responseText));
    } catch {
      return this.buildResponse({ code: response.status });
    }
  }
}
