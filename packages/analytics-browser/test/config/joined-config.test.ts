import { getEngagedTimeTrackingConfig, isEngagedTimeTrackingEnabled } from '../../src/default-tracking';
import { updateBrowserConfigWithRemoteConfig } from '../../src/config/joined-config';
import { createConfigurationMock } from '../helpers/mock';
import {
  AutocaptureOptions,
  NetworkTrackingOptions,
  SAFE_HEADERS,
  type BrowserConfig,
  type ElementInteractionsOptions,
} from '@amplitude/analytics-core';

function expectIsAutocaptureObjectWithElementInteractions(config: BrowserConfig): asserts config is BrowserConfig & {
  autocapture: BrowserConfig['autocapture'] & { elementInteractions: ElementInteractionsOptions };
} {
  expect(config).toHaveProperty('autocapture');
  expect(config.autocapture).toHaveProperty('elementInteractions');
}

describe('joined-config', () => {
  let localConfig: BrowserConfig;

  beforeEach(() => {
    localConfig = { ...createConfigurationMock(), defaultTracking: false, autocapture: false };
  });

  describe('updateBrowserConfigWithRemoteConfig', () => {
    describe.each(['elementInteractions', 'frustrationInteractions'] as const)('%s options', (key) => {
      const local = {
        maskTextRegex: [/local/],
        pageUrlExcludelist: ['local'],
        dataAttributePrefix: 'data-site-',
        shouldTrackEventResolver: () => false,
      };
      test.each([true, { enabled: true }, { enabled: true, otherSetting: true }])(
        'retains local settings for %j',
        (remote) => {
          localConfig.autocapture = { [key]: local };
          updateBrowserConfigWithRemoteConfig({ autocapture: { [key]: remote } }, localConfig);
          expect(localConfig.autocapture).toMatchObject({ [key]: local });
        },
      );
      test('combines rules in local-first order across cache and network updates', () => {
        const initial = { [key]: local, networkTracking: false };
        localConfig.autocapture = initial;
        updateBrowserConfigWithRemoteConfig(
          { autocapture: { [key]: false, networkTracking: true } },
          localConfig,
          initial,
        );
        expect(localConfig.autocapture).toMatchObject({ [key]: false, networkTracking: false });
        const remote = {
          maskTextRegex: [/remote/],
          pageUrlExcludelist: ['remote'],
          dataAttributePrefix: 'data-remote-',
          shouldTrackEventResolver: null,
        };
        for (let n = 0; n < 2; n++) {
          updateBrowserConfigWithRemoteConfig(
            { autocapture: { [key]: remote, networkTracking: { enabled: true } } },
            localConfig,
            initial,
          );
          expect(localConfig.autocapture).toMatchObject({
            [key]: { ...local, maskTextRegex: [/local/, /remote/], pageUrlExcludelist: ['local', 'remote'] },
            networkTracking: false,
          });
        }
        expect(local.maskTextRegex).toHaveLength(1);
        expect(remote.pageUrlExcludelist).toEqual(['remote']);
      });
      test('keeps local controls when the whole remote feature is toggled', () => {
        const initial = { [key]: local };
        localConfig.autocapture = initial;
        updateBrowserConfigWithRemoteConfig({ autocapture: false }, localConfig, initial);
        expect(localConfig.autocapture).toBe(false);
        updateBrowserConfigWithRemoteConfig({ autocapture: true }, localConfig, initial);
        expect(localConfig.autocapture).toMatchObject({ [key]: local, networkTracking: true, pageUrlEnrichment: true });
        const merged = localConfig.autocapture;
        expect(merged[key]).not.toBe(local);
      });
    });

    test('uses remote frustration settings when no local filters are configured', () => {
      localConfig.autocapture = true;
      updateBrowserConfigWithRemoteConfig(
        { autocapture: { frustrationInteractions: { rageClicks: true } } },
        localConfig,
      );
      expect(localConfig.autocapture).toMatchObject({ frustrationInteractions: { rageClicks: true } });
    });

    test('keeps explicit network opt-out with boolean and object updates', () => {
      localConfig.autocapture = { networkTracking: false, engagedTimeTracking: true };
      updateBrowserConfigWithRemoteConfig({ autocapture: true }, localConfig);
      expect(localConfig.autocapture).toMatchObject({ networkTracking: false });
      expect(localConfig.autocapture).not.toHaveProperty('engagedTimeTracking');
    });

    test('keeps remote filters when local options contain other settings', () => {
      localConfig.autocapture = { elementInteractions: { cssSelectorAllowlist: ['button'] } };
      updateBrowserConfigWithRemoteConfig(
        { autocapture: { elementInteractions: { pageUrlExcludelist: ['remote'] } } },
        localConfig,
      );
      expect(localConfig.autocapture).toMatchObject({
        elementInteractions: { cssSelectorAllowlist: ['button'], pageUrlExcludelist: ['remote'] },
      });
    });

    describe('engaged-time settings', () => {
      const timings = {
        activityWindowMillis: 10_000,
        heartbeatIntervalMillis: 20_000,
        inactivityTimeoutMillis: 120_000,
      };
      test.each([
        { remote: { enabled: true }, expected: undefined },
        { remote: { enabled: true, ...timings }, expected: timings },
        { remote: { enabled: false, ...timings }, expected: undefined },
        { remote: true, expected: undefined },
        { remote: false, expected: undefined },
        { remote: {}, expected: {} },
        { remote: timings, expected: timings },
      ])('translates independent remote engagement: $remote', ({ remote, expected }) => {
        localConfig.autocapture = { pageViews: false, engagedTimeTracking: timings };
        updateBrowserConfigWithRemoteConfig(
          { autocapture: { engagedTimeTracking: typeof remote === 'object' ? { ...remote } : remote } },
          localConfig,
        );
        expect(getEngagedTimeTrackingConfig(localConfig)).toEqual(expected);
      });
      test('preserves local engagement when only pageViews changes remotely', () => {
        localConfig.autocapture = { engagedTimeTracking: timings };
        updateBrowserConfigWithRemoteConfig({ autocapture: { pageViews: { enabled: true } } }, localConfig);
        expect(getEngagedTimeTrackingConfig(localConfig)).toEqual(timings);
      });
      test('replaces the engagement options object using the existing shallow merge', () => {
        localConfig.autocapture = { engagedTimeTracking: timings };
        updateBrowserConfigWithRemoteConfig({ autocapture: { engagedTimeTracking: { enabled: true } } }, localConfig);
        expect(getEngagedTimeTrackingConfig(localConfig)).toBeUndefined();
        expect(isEngagedTimeTrackingEnabled(localConfig.autocapture)).toBe(true);
      });
      test('enables independent engagement while pageViews is disabled', () => {
        updateBrowserConfigWithRemoteConfig(
          { autocapture: { pageViews: false, engagedTimeTracking: { enabled: true } } },
          localConfig,
        );
        expect(getEngagedTimeTrackingConfig(localConfig)).toBeUndefined();
        expect(isEngagedTimeTrackingEnabled(localConfig.autocapture)).toBe(true);
        expect(localConfig.autocapture).toMatchObject({ pageViews: false });
      });
    });

    test('should not modify local config if remote config is null', () => {
      const originalConfig = { ...localConfig };
      updateBrowserConfigWithRemoteConfig(null, localConfig);
      expect(localConfig).toEqual(originalConfig);
    });

    test('should disable elementInteractions if remote config sets it to false', () => {
      localConfig = createConfigurationMock(
        createConfigurationMock({
          autocapture: true,
        }),
      );

      const remoteConfig = {
        autocapture: {
          elementInteractions: false,
        },
      };

      const expectedAutocapture = {
        sessions: true,
        fileDownloads: true,
        formInteractions: true,
        pageViews: true,
        attribution: true,
        elementInteractions: false,
        frustrationInteractions: true,
        webVitals: true,
      };

      updateBrowserConfigWithRemoteConfig(remoteConfig, localConfig);
      expect(localConfig.autocapture).toStrictEqual(expectedAutocapture);
      expect(localConfig.defaultTracking).toStrictEqual(expectedAutocapture);
    });

    test('should disable defaultTracking if remote config sets it to false', () => {
      localConfig = createConfigurationMock(
        createConfigurationMock({
          autocapture: true,
          defaultTracking: true,
        }),
      );

      const remoteConfig = {
        autocapture: {
          fileDownloads: false,
          formInteractions: false,
          pageViews: false,
          attribution: false,
          sessions: false,
        },
      };

      const expectedAutocapture = {
        fileDownloads: false,
        formInteractions: false,
        pageViews: false,
        screenViews: false,
        attribution: false,
        sessions: false,
        elementInteractions: true,
        frustrationInteractions: true,
        webVitals: true,
      };

      updateBrowserConfigWithRemoteConfig(remoteConfig, localConfig);
      expect(localConfig.defaultTracking).toStrictEqual(expectedAutocapture);
      expect(localConfig.autocapture).toStrictEqual(expectedAutocapture);
    });

    test.each([
      {
        sessions: false,
        fileDownloads: false,
        formInteractions: false,
        attribution: false,
        pageViews: false,
        frustrationInteractions: false,
        webVitals: false,
      },
      false,
    ])('should only enable elementInteractions if remote config only sets it to true', (localAutocapture) => {
      localConfig = createConfigurationMock(
        createConfigurationMock({
          autocapture: localAutocapture,
        }),
      );

      const remoteConfig = {
        autocapture: {
          elementInteractions: true,
        },
      };

      const expectedJoinedConfig = {
        sessions: false,
        fileDownloads: false,
        formInteractions: false,
        attribution: false,
        pageViews: false,
        elementInteractions: true,
        frustrationInteractions: false,
        webVitals: false,
      };

      updateBrowserConfigWithRemoteConfig(remoteConfig, localConfig);
      expect(localConfig.autocapture).toStrictEqual(expectedJoinedConfig);
      expect(localConfig.defaultTracking).toStrictEqual(expectedJoinedConfig);
    });

    test('should use remote autocapture if local autocapture is undefined', () => {
      localConfig = createConfigurationMock(createConfigurationMock({}));

      const remoteConfig = {
        autocapture: {
          elementInteractions: false,
        },
      };

      updateBrowserConfigWithRemoteConfig(remoteConfig, localConfig);
      expect(localConfig.autocapture).toStrictEqual(remoteConfig.autocapture);
      expect(localConfig.defaultTracking).toStrictEqual(remoteConfig.autocapture);
    });

    test.each([true, false])(
      'should overwrite local autocapture if remote autocapture is boolean',
      (remoteAutocapture) => {
        localConfig = createConfigurationMock(createConfigurationMock({}));

        const remoteConfig = {
          autocapture: remoteAutocapture,
        };

        updateBrowserConfigWithRemoteConfig(remoteConfig, localConfig);
        expect(localConfig.autocapture).toStrictEqual(remoteAutocapture);
        expect(localConfig.defaultTracking).toStrictEqual(remoteAutocapture);
      },
    );

    test('should handle errors gracefully', () => {
      const logError = jest.spyOn(localConfig.loggerProvider, 'error');

      // Create a problematic remote config that will cause an error when accessed.
      // This test is necessary because RemoteConfig uses `any` type for value, allowing external
      // sources to provide malformed data with getters, functions, or other constructs
      // that could throw errors.
      const remoteConfig = {
        autocapture: {
          get elementInteractions() {
            throw new Error('Test error');
          },
        },
      };

      updateBrowserConfigWithRemoteConfig(remoteConfig, localConfig);
      expect(logError).toHaveBeenCalledWith(
        'Failed to apply remote configuration because of error: ',
        expect.any(Error),
      );
    });

    test('should merge local and remote config', () => {
      const remoteConfig = {
        autocapture: true,
      };

      updateBrowserConfigWithRemoteConfig(remoteConfig, localConfig);
      expect(localConfig.autocapture).toBe(true);
      expect(localConfig.defaultTracking).toBe(true);
    });

    test('should convert pageUrlAllowlistRegex strings to RegExp objects and combine with pageUrlAllowlist', () => {
      localConfig = createConfigurationMock(createConfigurationMock({}));

      const remoteConfig = {
        autocapture: {
          elementInteractions: {
            pageUrlAllowlist: ['exact-match.com', 'another-exact-match.com'],
            pageUrlAllowlistRegex: ['^https://.*\\.example\\.com$', '.*\\.amplitude\\.com$'],
          },
        },
      };

      updateBrowserConfigWithRemoteConfig(remoteConfig, localConfig);

      // Verify the combined pageUrlAllowlist contains both exact matches and RegExp objects
      expectIsAutocaptureObjectWithElementInteractions(localConfig);
      const elementInteractions = localConfig.autocapture?.elementInteractions;

      const pageUrlAllowlist = elementInteractions.pageUrlAllowlist;
      expect(Array.isArray(pageUrlAllowlist)).toBe(true);
      expect(pageUrlAllowlist?.length).toBe(4);

      // First two items should be strings
      expect(pageUrlAllowlist?.[0]).toBe('exact-match.com');
      expect(pageUrlAllowlist?.[1]).toBe('another-exact-match.com');

      // Last two items should be RegExp objects
      expect(pageUrlAllowlist?.[2]).toBeInstanceOf(RegExp);
      expect(pageUrlAllowlist?.[3]).toBeInstanceOf(RegExp);
      expect(pageUrlAllowlist?.[2].toString()).toBe(new RegExp('^https://.*\\.example\\.com$').toString());
      expect(pageUrlAllowlist?.[3].toString()).toBe(new RegExp('.*\\.amplitude\\.com$').toString());

      // pageUrlAllowlistRegex should have been removed
      expect(elementInteractions).not.toHaveProperty('pageUrlAllowlistRegex');
    });

    test('should handle empty pageUrlAllowlist when pageUrlAllowlistRegex is provided', () => {
      localConfig = createConfigurationMock(createConfigurationMock({}));

      const remoteConfig = {
        autocapture: {
          elementInteractions: {
            pageUrlAllowlistRegex: ['^https://.*\\.example\\.com$', '.*\\.amplitude\\.com$'],
          },
        },
      };

      updateBrowserConfigWithRemoteConfig(remoteConfig, localConfig);

      // Verify the pageUrlAllowlist contains only RegExp objects
      expectIsAutocaptureObjectWithElementInteractions(localConfig);
      const elementInteractions = localConfig.autocapture?.elementInteractions;

      const pageUrlAllowlist = elementInteractions.pageUrlAllowlist;
      expect(Array.isArray(pageUrlAllowlist)).toBe(true);
      expect(pageUrlAllowlist?.length).toBe(2);

      // Both items should be RegExp objects
      expect(pageUrlAllowlist?.[0]).toBeInstanceOf(RegExp);
      expect(pageUrlAllowlist?.[1]).toBeInstanceOf(RegExp);
      expect(pageUrlAllowlist?.[0].toString()).toBe(new RegExp('^https://.*\\.example\\.com$').toString());
      expect(pageUrlAllowlist?.[1].toString()).toBe(new RegExp('.*\\.amplitude\\.com$').toString());

      // pageUrlAllowlistRegex should have been removed
      expect(elementInteractions).not.toHaveProperty('pageUrlAllowlistRegex');
    });

    test('should skip and warn on invalid regex patterns', () => {
      localConfig = createConfigurationMock(createConfigurationMock({}));

      const remoteConfig = {
        autocapture: {
          elementInteractions: {
            pageUrlAllowlistRegex: ['^https://.*\\.example\\.com$', '***', '.*\\.amplitude\\.com$'],
          },
        },
      };

      const logWarn = jest.spyOn(localConfig.loggerProvider, 'warn');

      updateBrowserConfigWithRemoteConfig(remoteConfig, localConfig);

      // Verify the pageUrlAllowlist contains only RegExp objects
      expectIsAutocaptureObjectWithElementInteractions(localConfig);
      const elementInteractions = localConfig.autocapture?.elementInteractions;

      const pageUrlAllowlist = elementInteractions.pageUrlAllowlist;
      expect(Array.isArray(pageUrlAllowlist)).toBe(true);
      expect(pageUrlAllowlist?.length).toBe(2);

      // Both items should be RegExp objects
      expect(pageUrlAllowlist?.[0]).toBeInstanceOf(RegExp);
      expect(pageUrlAllowlist?.[1]).toBeInstanceOf(RegExp);
      expect(pageUrlAllowlist?.[0].toString()).toBe(new RegExp('^https://.*\\.example\\.com$').toString());
      expect(pageUrlAllowlist?.[1].toString()).toBe(new RegExp('.*\\.amplitude\\.com$').toString());

      // pageUrlAllowlistRegex should have been removed
      expect(elementInteractions).not.toHaveProperty('pageUrlAllowlistRegex');

      expect(logWarn).toHaveBeenCalledWith('Invalid regex pattern: ***', expect.any(Error));
    });

    test('should not fail or override pageUrlAllowlist when pageUrlAllowlistRegex is undefined', () => {
      localConfig = createConfigurationMock({});

      // Define the remote configuration with an existing exact match allowlist and pageUrlAllowlistRegex as undefined
      const remoteConfig = {
        autocapture: {
          elementInteractions: {
            pageUrlAllowlist: ['existing-domain.com', 'another-domain.net'],
          },
        },
      };

      updateBrowserConfigWithRemoteConfig(remoteConfig, localConfig);

      // Assert: Verify that the original pageUrlAllowlist remains unchanged
      // Ensure the autocapture and elementInteractions objects exist in the joined config
      expectIsAutocaptureObjectWithElementInteractions(localConfig);
      const elementInteractions = localConfig.autocapture?.elementInteractions;
      expect(elementInteractions).toBeDefined();

      const pageUrlAllowlist = elementInteractions.pageUrlAllowlist;
      expect(Array.isArray(pageUrlAllowlist)).toBe(true);
      // Expect the list to have the original exact match strings
      expect(pageUrlAllowlist?.length).toBe(2);

      // Verify that the elements in the allowlist are the original strings
      expect(pageUrlAllowlist?.[0]).toBe('existing-domain.com');
      expect(pageUrlAllowlist?.[1]).toBe('another-domain.net');

      // Assert: Verify that the pageUrlAllowlistRegex property has been removed (even if it was undefined)
      expect(elementInteractions).not.toHaveProperty('pageUrlAllowlistRegex');
    });

    describe('clickCell', () => {
      const applyRemoteClickCell = (clickCell: unknown) => {
        localConfig = createConfigurationMock({});
        updateBrowserConfigWithRemoteConfig({ autocapture: { elementInteractions: { clickCell } } }, localConfig);
        expectIsAutocaptureObjectWithElementInteractions(localConfig);
        return localConfig.autocapture.elementInteractions.clickCell;
      };

      test('should deliver a remote `enabled: false` as false', () => {
        expect(applyRemoteClickCell({ enabled: false })).toBe(false);
        expect(applyRemoteClickCell({ enabled: false, minCellSizePx: 32, maxCellsPerAxis: 5 })).toBe(false);
      });

      test('should deliver a remote enabled-only object as true', () => {
        expect(applyRemoteClickCell({ enabled: true })).toBe(true);
      });

      test('should deliver the grid parameters of an enabled remote object', () => {
        expect(applyRemoteClickCell({ enabled: true, minCellSizePx: 32, maxCellsPerAxis: 5 })).toEqual({
          minCellSizePx: 32,
          maxCellsPerAxis: 5,
        });
        expect(applyRemoteClickCell({ minCellSizePx: 32 })).toEqual({ minCellSizePx: 32 });
      });
    });

    describe('networkTracking', () => {
      describe('headers', () => {
        test('should translate responseHeaders and requestHeaders to local responseHeaders and requestHeaders', () => {
          localConfig = createConfigurationMock(createConfigurationMock({}));

          const remoteConfig = {
            autocapture: {
              networkTracking: {
                captureRules: [
                  {
                    responseHeaders: {
                      captureSafeHeaders: true,
                      allowlist: ['content-type', 'x-fake-response-header'],
                    },
                    requestHeaders: {
                      captureSafeHeaders: true,
                      allowlist: ['content-type', 'x-fake-request-header'],
                    },
                  },
                ],
              },
            },
          };

          updateBrowserConfigWithRemoteConfig(remoteConfig, localConfig);

          const autocapture = localConfig.autocapture as AutocaptureOptions;
          const networkTracking = autocapture.networkTracking as NetworkTrackingOptions;
          expect(networkTracking?.captureRules?.[0].responseHeaders).toEqual([
            ...SAFE_HEADERS,
            'content-type',
            'x-fake-response-header',
          ]);
          expect(networkTracking?.captureRules?.[0].requestHeaders).toEqual([
            ...SAFE_HEADERS,
            'content-type',
            'x-fake-request-header',
          ]);
        });

        test('should translate captureSafeHeaders to local captureSafeHeaders', () => {
          localConfig = createConfigurationMock(createConfigurationMock({}));

          const remoteConfig = {
            autocapture: {
              networkTracking: {
                captureRules: [
                  { responseHeaders: { captureSafeHeaders: true }, requestHeaders: { captureSafeHeaders: true } },
                ],
              },
            },
          };

          updateBrowserConfigWithRemoteConfig(remoteConfig, localConfig);

          const autocapture = localConfig.autocapture as AutocaptureOptions;
          const networkTracking = autocapture.networkTracking as NetworkTrackingOptions;
          expect(networkTracking?.captureRules?.[0].responseHeaders).toEqual([...SAFE_HEADERS]);
          expect(networkTracking?.captureRules?.[0].requestHeaders).toEqual([...SAFE_HEADERS]);
        });

        test('should translate allowlist to local allowlist', () => {
          localConfig = createConfigurationMock(createConfigurationMock({}));

          const remoteConfig = {
            autocapture: {
              networkTracking: {
                captureRules: [
                  {
                    responseHeaders: { allowlist: ['content-type', 'x-fake-response-header'] },
                    requestHeaders: { allowlist: ['content-type', 'x-fake-request-header'] },
                  },
                ],
              },
            },
          };

          updateBrowserConfigWithRemoteConfig(remoteConfig, localConfig);

          const autocapture = localConfig.autocapture as AutocaptureOptions;
          const networkTracking = autocapture.networkTracking as NetworkTrackingOptions;
          expect(networkTracking?.captureRules?.[0].responseHeaders).toEqual([
            'content-type',
            'x-fake-response-header',
          ]);
          expect(networkTracking?.captureRules?.[0].requestHeaders).toEqual(['content-type', 'x-fake-request-header']);
        });

        test('if undefined, should not translate', () => {
          localConfig = createConfigurationMock(createConfigurationMock({}));

          const remoteConfig = {
            autocapture: {
              networkTracking: { captureRules: [{ responseHeaders: undefined, requestHeaders: undefined }] },
            },
          };

          updateBrowserConfigWithRemoteConfig(remoteConfig, localConfig);

          const autocapture = localConfig.autocapture as AutocaptureOptions;
          const networkTracking = autocapture.networkTracking as NetworkTrackingOptions;
          expect(networkTracking?.captureRules?.[0].responseHeaders).toBeUndefined();
          expect(networkTracking?.captureRules?.[0].requestHeaders).toBeUndefined();
        });

        test('should not fail if headers are malformed', () => {
          localConfig = createConfigurationMock(createConfigurationMock({}));

          const remoteConfig = {
            autocapture: { networkTracking: { captureRules: [{ responseHeaders: { allowlist: { wrong: 'type' } } }] } },
          };

          updateBrowserConfigWithRemoteConfig(remoteConfig, localConfig);

          const autocapture = localConfig.autocapture as AutocaptureOptions;
          const networkTracking = autocapture.networkTracking as NetworkTrackingOptions;
          expect(networkTracking?.captureRules?.[0].responseHeaders).toBeUndefined();
          expect(networkTracking?.captureRules?.[0].requestHeaders).toBeUndefined();
        });
      });

      test('should merge urls and urlsRegex', () => {
        localConfig = createConfigurationMock(createConfigurationMock({}));

        const remoteConfig = {
          autocapture: {
            networkTracking: {
              captureRules: [
                {
                  urls: ['https://example.com/path', /path\/to/],
                  urlsRegex: ['^https://.*\\.example\\.com$', '.*\\.amplitude\\.com$'],
                },
              ],
            },
          },
        };

        updateBrowserConfigWithRemoteConfig(remoteConfig, localConfig);

        const autocapture = localConfig.autocapture as AutocaptureOptions;
        const networkTracking = autocapture.networkTracking as NetworkTrackingOptions;
        expect(networkTracking?.captureRules?.[0].urls).toEqual([
          'https://example.com/path',
          /path\/to/,
          /^https:\/\/.*\.example\.com$/,
          /.*\.amplitude\.com$/,
        ]);
      });

      test('should merge urls if urlsRegex is undefined', () => {
        localConfig = createConfigurationMock(createConfigurationMock({}));

        const remoteConfig = {
          autocapture: {
            networkTracking: {
              captureRules: [{ urls: ['https://example.com/path', /path\/to/] }],
            },
          },
        };

        updateBrowserConfigWithRemoteConfig(remoteConfig, localConfig);

        const autocapture = localConfig.autocapture as AutocaptureOptions;
        const networkTracking = autocapture.networkTracking as NetworkTrackingOptions;
        expect(networkTracking?.captureRules?.[0].urls).toEqual(['https://example.com/path', /path\/to/]);
      });

      test('should merge urls if urls is undefined and urlsRegex is provided', () => {
        localConfig = createConfigurationMock(createConfigurationMock({}));

        const remoteConfig = {
          autocapture: {
            networkTracking: {
              captureRules: [{ urlsRegex: ['^https://.*\\.example\\.com$', '.*\\.amplitude\\.com$'] }],
            },
          },
        };

        updateBrowserConfigWithRemoteConfig(remoteConfig, localConfig);

        const autocapture = localConfig.autocapture as AutocaptureOptions;
        const networkTracking = autocapture.networkTracking as NetworkTrackingOptions;
        expect(networkTracking?.captureRules?.[0].urls).toEqual([
          /^https:\/\/.*\.example\.com$/,
          /.*\.amplitude\.com$/,
        ]);
      });

      test('should not have urls if captureRules is undefined', () => {
        localConfig = createConfigurationMock(createConfigurationMock({}));

        const remoteConfig = {
          autocapture: {
            networkTracking: {},
          },
        };

        updateBrowserConfigWithRemoteConfig(remoteConfig, localConfig);

        const autocapture = localConfig.autocapture as AutocaptureOptions;
        const networkTracking = autocapture.networkTracking as NetworkTrackingOptions;
        expect(networkTracking?.captureRules).toBeUndefined();
      });
    });

    describe('customEnrichment', () => {
      test('should merge customEnrichment from remote config when enabled', () => {
        const remoteConfig = {
          customEnrichment: { enabled: true, body: 'return event;' },
        };

        updateBrowserConfigWithRemoteConfig(remoteConfig, localConfig);
        expect(localConfig.customEnrichment).toStrictEqual({ body: 'return event;' });
      });

      test('should set customEnrichment to false when remote config disables it', () => {
        localConfig.customEnrichment = { enabled: true, body: 'return event;' };

        const remoteConfig = {
          customEnrichment: { enabled: false, body: 'return event;' },
        };

        updateBrowserConfigWithRemoteConfig(remoteConfig, localConfig);
        expect(localConfig.customEnrichment).toBe(false);
      });

      test('should not modify customEnrichment if remote config does not include it', () => {
        localConfig.customEnrichment = { enabled: true, body: 'return event;' };

        const remoteConfig = {
          autocapture: true,
        };

        updateBrowserConfigWithRemoteConfig(remoteConfig, localConfig);
        expect(localConfig.customEnrichment).toStrictEqual({ enabled: true, body: 'return event;' });
      });

      test('should set customEnrichment to true when remote config has enabled-only', () => {
        const remoteConfig = {
          customEnrichment: { enabled: true },
        };

        updateBrowserConfigWithRemoteConfig(remoteConfig, localConfig);
        expect(localConfig.customEnrichment).toBe(true);
      });

      test('should not override customEnrichment when locally set to false', () => {
        localConfig.customEnrichment = false;

        const remoteConfig = {
          customEnrichment: { enabled: true, body: 'return event;' },
        };

        updateBrowserConfigWithRemoteConfig(remoteConfig, localConfig);
        expect(localConfig.customEnrichment).toBe(false);
      });

      test('should not modify customEnrichment when remote config delivers null', () => {
        localConfig.customEnrichment = { enabled: true, body: 'return event;' };

        const remoteConfig = {
          customEnrichment: null,
        };

        updateBrowserConfigWithRemoteConfig(remoteConfig as any, localConfig);
        expect(localConfig.customEnrichment).toStrictEqual({ enabled: true, body: 'return event;' });
      });
    });
  });
});
