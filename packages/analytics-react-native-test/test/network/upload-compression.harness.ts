import { describe, it, expect } from 'react-native-harness';
import { ReactNativeFetchTransport } from '@amplitude/analytics-react-native/src/transports/fetch';
import { mockApiUrl } from '../helpers/mock-api';

describe('analytics upload compression', () => {
  it('sends gzip bytes that decode to the original small multibyte payload', async () => {
    const url = mockApiUrl('/analytics/gzip');
    const payload = {
      api_key: 'gzipHarnessApiKey',
      events: [{ event_type: 'gzip harness', event_properties: { value: 'é購🛒'.repeat(100) } }],
    };

    const result = await new ReactNativeFetchTransport().send(url, payload, true);

    // The receiver returns 200 only after reading a gzip header and successfully inflating the body.
    expect(result?.statusCode).toBe(200);
    const response = await fetch(url);
    expect(response.status).toBe(200);
    const { body, compressedBytes, uncompressedBytes } = (await response.json()) as {
      body: string;
      compressedBytes: number;
      uncompressedBytes: number;
    };
    expect(body).toBe(JSON.stringify(payload));
    expect(compressedBytes).toBeLessThan(uncompressedBytes);
  });
});
