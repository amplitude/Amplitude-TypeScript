import {
  AMPLITUDE_BATCH_SERVER_URL,
  AMPLITUDE_SERVER_URL,
  BrowserConfig,
  EU_AMPLITUDE_BATCH_SERVER_URL,
  EU_AMPLITUDE_SERVER_URL,
  Event,
  Logger,
  ServerZoneType,
} from '@amplitude/analytics-core';
import { networkCapturePlugin } from '../src/network-capture-plugin';
import { AMPLITUDE_NETWORK_REQUEST_EVENT } from '../src/constants';
import { createMockBrowserClient } from './mock-browser-client';

const CUSTOM_SERVER_URL = 'https://custom.amplitude.example.com/2/httpapi';

const createMockConfig = (overrides: Partial<BrowserConfig> = {}): BrowserConfig =>
  ({
    apiKey: 'test-api-key',
    loggerProvider: new Logger(),
    ...overrides,
  } as BrowserConfig);

describe('networkCapturePlugin', () => {
  describe('execute', () => {
    const permutations: Array<{
      serverUrl: string | undefined;
      useBatch: boolean;
      serverZone: ServerZoneType;
      expectedServerUrl: string;
    }> = [
      {
        serverUrl: undefined,
        useBatch: false,
        serverZone: 'US',
        expectedServerUrl: AMPLITUDE_SERVER_URL,
      },
      {
        serverUrl: undefined,
        useBatch: true,
        serverZone: 'US',
        expectedServerUrl: AMPLITUDE_BATCH_SERVER_URL,
      },
      {
        serverUrl: undefined,
        useBatch: false,
        serverZone: 'EU',
        expectedServerUrl: EU_AMPLITUDE_SERVER_URL,
      },
      {
        serverUrl: undefined,
        useBatch: true,
        serverZone: 'EU',
        expectedServerUrl: EU_AMPLITUDE_BATCH_SERVER_URL,
      },
      {
        serverUrl: CUSTOM_SERVER_URL,
        useBatch: false,
        serverZone: 'US',
        expectedServerUrl: CUSTOM_SERVER_URL,
      },
      {
        serverUrl: CUSTOM_SERVER_URL,
        useBatch: true,
        serverZone: 'US',
        expectedServerUrl: CUSTOM_SERVER_URL,
      },
      {
        serverUrl: CUSTOM_SERVER_URL,
        useBatch: false,
        serverZone: 'EU',
        expectedServerUrl: CUSTOM_SERVER_URL,
      },
      {
        serverUrl: CUSTOM_SERVER_URL,
        useBatch: true,
        serverZone: 'EU',
        expectedServerUrl: CUSTOM_SERVER_URL,
      },
    ];

    describe.each(permutations)(
      'when serverUrl=$serverUrl, useBatch=$useBatch, serverZone=$serverZone',
      ({ serverUrl, useBatch, serverZone, expectedServerUrl }) => {
        let plugin: ReturnType<typeof networkCapturePlugin>;

        beforeEach(async () => {
          plugin = networkCapturePlugin();
          const mockClient = createMockBrowserClient();
          const mockConfig = createMockConfig({ serverUrl, useBatch, serverZone });
          await plugin.setup?.(mockConfig, mockClient);
        });

        afterEach(async () => {
          await plugin.teardown?.();
        });

        test('drops network request event matching the configured server URL', async () => {
          const event: Event = {
            event_type: AMPLITUDE_NETWORK_REQUEST_EVENT,
            event_properties: {
              '[Amplitude] URL': expectedServerUrl,
            },
          };

          const result = await plugin.execute?.(event);
          expect(result).toBeNull();
        });

        test.each([
          AMPLITUDE_SERVER_URL,
          AMPLITUDE_BATCH_SERVER_URL,
          EU_AMPLITUDE_SERVER_URL,
          EU_AMPLITUDE_BATCH_SERVER_URL,
        ])('drops network request event matching Amplitude server URL %s', async (amplitudeUrl) => {
          const event: Event = {
            event_type: AMPLITUDE_NETWORK_REQUEST_EVENT,
            event_properties: {
              '[Amplitude] URL': amplitudeUrl,
            },
          };

          const result = await plugin.execute?.(event);
          expect(result).toBeNull();
        });

        test('keeps network request event not matching the configured server URL', async () => {
          const event: Event = {
            event_type: AMPLITUDE_NETWORK_REQUEST_EVENT,
            event_properties: {
              '[Amplitude] URL': 'https://api.example.com/v1/resource',
            },
          };

          const result = await plugin.execute?.(event);
          expect(result).toEqual(event);
        });

        test('keeps non-network-request events even if URL matches', async () => {
          const event: Event = {
            event_type: 'custom_event',
            event_properties: {
              '[Amplitude] URL': expectedServerUrl,
            },
          };

          const result = await plugin.execute?.(event);
          expect(result).toEqual(event);
        });

        test('keeps network request event when event_properties is undefined', async () => {
          const event: Event = {
            event_type: AMPLITUDE_NETWORK_REQUEST_EVENT,
          };

          const result = await plugin.execute?.(event);
          expect(result).toEqual(event);
        });
      },
    );
  });
});
