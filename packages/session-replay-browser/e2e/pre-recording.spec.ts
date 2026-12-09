import { test, expect, Page } from '@playwright/test';
import {
  SNAPSHOT_SETTLE_MS,
  TEST_SESSION_ID,
  buildUrl,
  waitForReady,
  captureTrackRequests,
  mockRemoteConfig,
} from './helpers';

/**
 * Pre-recording for Targeted Replay Capture.
 *
 * Remote config: a TRC rule matches only URLs containing /should-capture; the default rate is 0%.
 * With `preRecording` on, the SDK records an unmatched session from its start into a capped
 * in-memory buffer and uploads it only when the session matches.
 */

const SR_PROPERTY_KEY = '[Amplitude] Session Replay ID';
const TEST_PAGE = '/session-replay-browser/sr-capture-test.html';
const EVENT_META = 4;
const EVENT_FULL_SNAPSHOT = 2;

function remoteConfigWithTrcUrlRule(minSessionDurationMs?: number) {
  return {
    configs: {
      sessionReplay: {
        sr_sampling_config: {
          capture_enabled: true,
          sample_rate: 0.0,
          ...(minSessionDurationMs !== undefined && { min_session_duration_ms: minSessionDurationMs }),
        },
        sr_targeting_config: {
          key: 'sr_targeting_config',
          variants: { on: { key: 'on' }, off: { key: 'off' } },
          segments: [
            {
              metadata: { segmentName: 'Should capture' },
              bucket: {
                selector: ['context', 'session_id'],
                salt: 'trc_test_salt',
                allocations: [{ range: [0, 100], distributions: [{ variant: 'on', range: [0, 42949673] }] }],
              },
              conditions: [[{ selector: ['context', 'page', 'url'], op: 'contains', values: ['/should-capture'] }]],
            },
            { variant: 'off' },
          ],
        },
      },
    },
  };
}

type RREvent = { type: number; timestamp: number; data: unknown };

function decode(bodies: string[]): RREvent[] {
  return bodies.flatMap((b) => {
    try {
      const payload = JSON.parse(b) as { events?: string[] };
      return (payload.events ?? []).map((e) => JSON.parse(e) as RREvent);
    } catch {
      return [];
    }
  });
}

async function drive(page: Page) {
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await page.evaluate(() => (window as any).sessionReplay.flush(false) as Promise<void>);
}

async function addMarker(page: Page, text: string, size = 0) {
  await page.evaluate(
    ({ t, n }) => {
      const el = document.createElement('div');
      el.className = 'marker';
      el.textContent = t + 'x'.repeat(n);
      document.body.appendChild(el);
    },
    { t: text, n: size },
  );
}

// Replaces one element's text: a large mutation that doesn't grow the DOM.
async function replaceBlock(page: Page, text: string, size: number) {
  await page.evaluate(
    ({ t, n }) => {
      let el = document.getElementById('block');
      if (!el) {
        el = document.createElement('div');
        el.id = 'block';
        document.body.appendChild(el);
      }
      el.textContent = t + 'x'.repeat(n);
    },
    { t: text, n: size },
  );
}

async function getProperties(page: Page): Promise<Record<string, unknown>> {
  return page.evaluate(() => (window as any).sessionReplay.getSessionReplayProperties() as Record<string, unknown>);
}

async function matchAndCollect(page: Page, getBodies: () => string[]) {
  const triggerAt = await page.evaluate(() => {
    history.pushState({}, '', '/should-capture');
    return Date.now();
  });
  await page.waitForFunction(
    (key) => !!(window as any).sessionReplay.getSessionReplayProperties()[key],
    SR_PROPERTY_KEY,
    { timeout: 10_000 },
  );
  await addMarker(page, 'post-trigger');
  await expect
    .poll(
      async () => {
        await drive(page);
        const events = decode(getBodies());
        return events.some((e) => e.timestamp > triggerAt) && events.some((e) => e.type === EVENT_FULL_SNAPSHOT);
      },
      { timeout: 10_000 },
    )
    .toBe(true);
  return { triggerAt, events: decode(getBodies()) };
}

test.describe('pre-recording', () => {
  test.setTimeout(45_000);

  test.beforeEach(async ({ page }) => {
    await mockRemoteConfig(page, remoteConfigWithTrcUrlRule());
  });

  test('unmatched session: uploads nothing and does not tag events', async ({ page }) => {
    const { getBodies } = await captureTrackRequests(page);
    await page.goto(buildUrl(TEST_PAGE, { sessionId: TEST_SESSION_ID, preRecording: true }));
    await waitForReady(page);
    await addMarker(page, 'unmatched-activity');
    await page.waitForTimeout(2000);
    await drive(page);
    await page.waitForTimeout(SNAPSHOT_SETTLE_MS);

    expect((await getProperties(page))[SR_PROPERTY_KEY]).toBeFalsy();
    expect(getBodies().length).toBe(0);

    // The session ends without a match: still nothing.
    await page.evaluate(() => (window as any).sessionReplay.setSessionId(Date.now()).promise as Promise<void>);
    await drive(page);
    await page.waitForTimeout(SNAPSHOT_SETTLE_MS);
    expect(getBodies().length).toBe(0);
  });

  test('on match: uploads the session from its start', async ({ page }) => {
    const { getBodies } = await captureTrackRequests(page);
    await page.goto(buildUrl(TEST_PAGE, { sessionId: TEST_SESSION_ID, preRecording: true }));
    await waitForReady(page);
    const pageStart = await page.evaluate(() => Date.now());

    for (let i = 0; i < 5; i++) {
      await addMarker(page, `pre-${i}`);
      await page.waitForTimeout(1000);
    }
    expect(getBodies().length).toBe(0);

    const { triggerAt, events } = await matchAndCollect(page, getBodies);
    const earliest = Math.min(...events.map((e) => e.timestamp));
    // eslint-disable-next-line no-console
    console.log(`[pre-recording] replay starts ${triggerAt - earliest}ms before the trigger`);

    expect(events[0].type).toBe(EVENT_META);
    // The replay starts at (or just before) the moment the page was ready, not at the trigger.
    expect(earliest).toBeLessThanOrEqual(pageStart + 500);
    expect(triggerAt - earliest).toBeGreaterThan(5000);
    // The pre-trigger markers are in the uploaded stream.
    const raw = getBodies().join('');
    for (let i = 0; i < 5; i++) expect(raw).toContain(`pre-${i}`);
  });

  test('over the cap: drops the start, keeps a playable replay of the rest', async ({ page }) => {
    const CAP = 200_000;
    const { getBodies } = await captureTrackRequests(page);
    await page.goto(
      buildUrl(TEST_PAGE, { sessionId: TEST_SESSION_ID, preRecording: true, preRecordingMaxBufferBytes: CAP }),
    );
    await waitForReady(page);
    const pageStart = await page.evaluate(() => Date.now());

    // ~250 KB of mutations on a ~50 KB DOM: the buffer overflows once, is dropped, and restarts
    // from a new full snapshot that fits.
    for (let i = 0; i < 5; i++) {
      await replaceBlock(page, `big-${i}`, 50_000);
      await page.waitForTimeout(300);
    }
    await addMarker(page, 'last-before-trigger');
    await page.waitForTimeout(SNAPSHOT_SETTLE_MS);

    const { triggerAt, events } = await matchAndCollect(page, getBodies);
    const earliest = Math.min(...events.map((e) => e.timestamp));

    expect(events[0].type).toBe(EVENT_META);
    expect(events[1].type).toBe(EVENT_FULL_SNAPSHOT);
    expect(earliest).toBeGreaterThan(pageStart);
    expect(earliest).toBeLessThan(triggerAt);
    expect(getBodies().join('')).toContain('last-before-trigger');
    expect(getBodies().join('')).not.toContain('big-0');
  });

  test('a snapshot larger than the cap: gives up and records from the match', async ({ page }) => {
    const CAP = 200_000;
    const { getBodies } = await captureTrackRequests(page);
    await page.goto(
      buildUrl(TEST_PAGE, { sessionId: TEST_SESSION_ID, preRecording: true, preRecordingMaxBufferBytes: CAP }),
    );
    await waitForReady(page);

    // The DOM itself grows past the cap, so no snapshot fits.
    for (let i = 0; i < 6; i++) {
      await addMarker(page, `big-${i}`, 50_000);
      await page.waitForTimeout(300);
    }
    expect(getBodies().length).toBe(0);

    const { triggerAt, events } = await matchAndCollect(page, getBodies);
    const earliest = Math.min(...events.map((e) => e.timestamp));
    expect(events[0].type).toBe(EVENT_META);
    expect(earliest).toBeGreaterThanOrEqual(triggerAt);
  });

  test.describe('with min_session_duration_ms', () => {
    test.beforeEach(async ({ page }) => {
      await page.unrouteAll();
      await mockRemoteConfig(page, remoteConfigWithTrcUrlRule(3000));
    });

    test('measures the threshold from session start: a match after it uploads right away', async ({ page }) => {
      const { getBodies } = await captureTrackRequests(page);
      await page.goto(buildUrl(TEST_PAGE, { sessionId: TEST_SESSION_ID, preRecording: true }));
      await waitForReady(page);
      await page.waitForTimeout(4000); // past the 3s threshold before matching

      const started = Date.now();
      const { triggerAt, events } = await matchAndCollect(page, getBodies);
      // Measured from the match, it would hold for 3s; from session start, it is already past.
      expect(Date.now() - started).toBeLessThan(2500);
      expect(events[0].type).toBe(EVENT_META);
      expect(triggerAt - Math.min(...events.map((e) => e.timestamp))).toBeGreaterThan(3500);
    });

    test('a match before the threshold waits for it', async ({ page }) => {
      const { getBodies } = await captureTrackRequests(page);
      await page.goto(buildUrl(TEST_PAGE, { sessionId: TEST_SESSION_ID, preRecording: true }));
      await waitForReady(page);
      await page.evaluate(() => history.pushState({}, '', '/should-capture'));
      await page.waitForTimeout(1000);
      await drive(page);
      await page.waitForTimeout(SNAPSHOT_SETTLE_MS);
      expect(getBodies().length).toBe(0);

      await page.waitForTimeout(2500);
      await expect
        .poll(
          async () => {
            await drive(page);
            return getBodies().length;
          },
          { timeout: 10_000 },
        )
        .toBeGreaterThan(0);
      expect(decode(getBodies())[0].type).toBe(EVENT_META);
    });
  });
});
