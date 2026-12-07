import { FetchTransport } from '@amplitude/analytics-core';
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

export class ReactNativeFetchTransport extends FetchTransport {
  protected async post(serverUrl: string, options: RequestInit, shouldCompressUploadBody?: boolean) {
    const nativeFetch = fetch as typeof fetch & { polyfill?: boolean };

    if (
      !shouldCompressUploadBody ||
      nativeFetch.polyfill !== true ||
      (Platform.OS !== 'ios' && Platform.OS !== 'android') ||
      !usesReactNativeXhr() ||
      typeof options.body !== 'string'
    ) {
      return super.post(serverUrl, options);
    }

    // React Native's fetch polyfill delegates to native networking, which gzips string bodies with this header.
    // Keep the original JSON available in case the server explicitly rejects the content encoding.
    const response = await super.post(serverUrl, {
      ...options,
      headers: { ...options.headers, 'Content-Encoding': 'gzip' },
    });
    return response.status === 415 ? super.post(serverUrl, options) : response;
  }
}
