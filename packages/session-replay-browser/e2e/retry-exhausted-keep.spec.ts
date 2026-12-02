import { test, expect, Page, Route } from '@playwright/test';
import {
  TEST_SESSION_ID,
  SNAPSHOT_SETTLE_MS,
  SR_API_SUCCESS,
  EVENT_FULL_SNAPSHOT,
  remoteConfigRecording,
  mockRemoteConfig,
  buildUrl,
  waitForReady,
  readRouteBody,
} from './helpers';

/**
 * When every attempt to upload a batch fails with a transient error (here: the request never
 * completes, so the SDK aborts it after SEND_TIMEOUT_MS and retries until the retry budget runs
 * out), the batch was never delivered. Its persisted record must stay in IndexedDB so the next
 * page load re-sends it. Previously the record was deleted as if delivered; when that batch held
 * the initial full snapshot, the rest of the replay uploaded fine but played back blank.
 *
 * The re-sent batch must also keep the device id it was first sent with: the replay id is
 * session id + device id, so re-sending under a device id that changed in between (reset(),
 * cleared cookies) would attach the batch to a different replay.
 */

// The SDK names its replay events database '<apiKey prefix>_amp_session_replay_events'. The test
// finds it by this suffix (indexedDB.databases()) so it does not depend on the page's api key.
const IDB_NAME_SUFFIX = '_amp_session_replay_events';
const LOG_LEVEL_WARN = 2;
const KEPT_LOG = 'keeping it stored to retry on the next page load';

type TrackRequest = { deviceId: string | null; body: string };
type TrackMock = { getRequests: () => TrackRequest[]; mode: { hang: boolean } };

async function mockTrackApiHangThenRecord(page: Page): Promise<TrackMock> {
  const requests: TrackRequest[] = [];
  const mode = { hang: true };
  await page.route('https://api-sr.amplitude.com/**', async (route: Route) => {
    if (route.request().method() === 'OPTIONS') {
      await route.fulfill({ status: 204, body: '' });
      return;
    }
    if (mode.hang) {
      // Never respond: the SDK's send timeout aborts the request, which is a transient failure.
      await new Promise<void>(() => {
        /* never resolves */
      });
      return;
    }
    requests.push({
      deviceId: new URL(route.request().url()).searchParams.get('device_id'),
      body: readRouteBody(route),
    });
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(SR_API_SUCCESS) });
  });
  return { getRequests: () => requests, mode };
}

function decodeEvents(body: string): Array<{ type: number; timestamp: number }> {
  try {
    const payload = JSON.parse(body) as { events?: unknown[] };
    return (payload.events ?? []).flatMap((e) => {
      try {
        return [JSON.parse(e as string) as { type: number; timestamp: number }];
      } catch {
        return [];
      }
    });
  } catch {
    return [];
  }
}

const DEVICE_ID_BEFORE_RELOAD = 'device-before-reload';
const DEVICE_ID_AFTER_RELOAD = 'device-after-reload';

function getPersistedFullSnapshotCount(page: Page): Promise<number> {
  return page.evaluate(
    async ({ dbNameSuffix, fsType }): Promise<number> => {
      const dbName = (await indexedDB.databases()).find((d) => d.name?.endsWith(dbNameSuffix))?.name;
      if (!dbName) return 0;
      return new Promise((resolve, reject) => {
        const req = indexedDB.open(dbName);
        req.onerror = () => reject(req.error);
        req.onsuccess = () => {
          const db = req.result;
          const tx = db.transaction('sequencesToSend', 'readonly');
          let count = 0;
          const cursorReq = tx.objectStore('sequencesToSend').openCursor();
          cursorReq.onsuccess = () => {
            const cursor = cursorReq.result;
            if (!cursor) return;
            const { events = [] } = cursor.value as { events?: string[] };
            count += events.filter((e) => (JSON.parse(e) as { type: number }).type === fsType).length;
            cursor.continue();
          };
          tx.oncomplete = () => resolve(count);
          tx.onerror = () => reject(tx.error);
        };
      });
    },
    { dbNameSuffix: IDB_NAME_SUFFIX, fsType: EVENT_FULL_SNAPSHOT },
  );
}

const SEND_PATHS = [
  { name: 'main-thread fetch', useWebWorker: false },
  { name: 'web worker', useWebWorker: true },
] as const;

test.describe('retries exhausted on transient failures keep the batch for the next page load', () => {
  for (const { name, useWebWorker } of SEND_PATHS) {
    test(`${name}: full snapshot batch that never uploads is re-sent after reload with its device id`, async ({
      page,
    }) => {
      // Two attempts × SEND_TIMEOUT_MS (10s) plus backoff before the budget is exhausted.
      test.setTimeout(90_000);

      await mockRemoteConfig(page, remoteConfigRecording);
      const mock = await mockTrackApiHangThenRecord(page);
      const consoleLogs: string[] = [];
      page.on('console', (msg) => consoleLogs.push(msg.text()));

      // ── Load 1: every upload hangs until the retry budget is exhausted ──
      const urlWithDeviceId = (deviceId: string) =>
        buildUrl('/session-replay-browser/sr-capture-test.html', {
          sessionId: TEST_SESSION_ID,
          deviceId,
          storeType: 'idb',
          useWebWorker,
          logLevel: LOG_LEVEL_WARN,
        });
      await page.goto(urlWithDeviceId(DEVICE_ID_BEFORE_RELOAD));
      await waitForReady(page);
      await page.waitForTimeout(SNAPSHOT_SETTLE_MS);
      // blur → the batch holding the initial full snapshot goes through the retry-enabled send path.
      await page.evaluate(() => window.dispatchEvent(new Event('blur')));

      // Wait until the retry budget is spent (logged as "exceeded retry count" either way).
      await expect
        .poll(() => consoleLogs.some((l) => l.includes('exceeded retry count')), {
          timeout: 60_000,
          intervals: [500],
        })
        .toBe(true);
      // Give the store cleanup (which used to run here) time to settle before checking IDB.
      await page.waitForTimeout(SNAPSHOT_SETTLE_MS);

      // The undelivered full snapshot is still persisted, and the SDK said so.
      expect(await getPersistedFullSnapshotCount(page)).toBeGreaterThan(0);
      expect(consoleLogs.some((l) => l.includes(KEPT_LOG))).toBe(true);

      // ── Load 2: network recovers and the device id has changed; the stored batch is drained on init ──
      mock.mode.hang = false;
      const reloadAt = Date.now();
      await page.goto(urlWithDeviceId(DEVICE_ID_AFTER_RELOAD));
      await waitForReady(page);

      const fullSnapshotRequests = (loadedBeforeReload: boolean) =>
        mock
          .getRequests()
          .filter(({ body }) =>
            decodeEvents(body).some(
              (e) => e.type === EVENT_FULL_SNAPSHOT && e.timestamp < reloadAt === loadedBeforeReload,
            ),
          );

      // A full snapshot captured during load 1 (timestamp before the reload) must arrive...
      await expect
        .poll(() => fullSnapshotRequests(true).length, { timeout: 15_000, intervals: [500] })
        .toBeGreaterThan(0);
      // ...under the device id it was captured with, not the one in use after the reload.
      expect(fullSnapshotRequests(true).map((r) => r.deviceId)).toEqual(
        fullSnapshotRequests(true).map(() => DEVICE_ID_BEFORE_RELOAD),
      );

      // Load 2's own recording uses the new device id.
      await page.evaluate(() => window.dispatchEvent(new Event('blur')));
      await expect
        .poll(() => fullSnapshotRequests(false).map((r) => r.deviceId), { timeout: 15_000, intervals: [500] })
        .toContain(DEVICE_ID_AFTER_RELOAD);
    });
  }
});

type PersistedRecord = { retryExhaustedCount: number; fullSnapshotTimestamps: number[] };

function getPersistedRecords(page: Page): Promise<PersistedRecord[]> {
  return page.evaluate(
    async ({ dbNameSuffix, fsType }): Promise<PersistedRecord[]> => {
      const dbName = (await indexedDB.databases()).find((d) => d.name?.endsWith(dbNameSuffix))?.name;
      if (!dbName) return [];
      return new Promise((resolve, reject) => {
        const req = indexedDB.open(dbName);
        req.onerror = () => reject(req.error);
        req.onsuccess = () => {
          const tx = req.result.transaction('sequencesToSend', 'readonly');
          const records: PersistedRecord[] = [];
          const cursorReq = tx.objectStore('sequencesToSend').openCursor();
          cursorReq.onsuccess = () => {
            const cursor = cursorReq.result;
            if (!cursor) return;
            const { events = [], retryExhaustedCount = 0 } = cursor.value as {
              events?: string[];
              retryExhaustedCount?: number;
            };
            records.push({
              retryExhaustedCount,
              fullSnapshotTimestamps: events
                .map((e) => JSON.parse(e) as { type: number; timestamp: number })
                .filter((e) => e.type === fsType)
                .map((e) => e.timestamp),
            });
            cursor.continue();
          };
          tx.oncomplete = () => resolve(records);
          tx.onerror = () => reject(tx.error);
        };
      });
    },
    { dbNameSuffix: IDB_NAME_SUFFIX, fsType: EVENT_FULL_SNAPSHOT },
  );
}

test.describe('a kept batch that keeps failing is eventually dropped', () => {
  test('the first page load’s full snapshot batch is dropped after its retries run out on three page loads', async ({
    page,
  }) => {
    // Three page loads, each waiting out two send timeouts.
    test.setTimeout(240_000);

    await mockRemoteConfig(page, remoteConfigRecording);
    await mockTrackApiHangThenRecord(page);
    const url = buildUrl('/session-replay-browser/sr-capture-test.html', {
      sessionId: TEST_SESSION_ID,
      storeType: 'idb',
      logLevel: LOG_LEVEL_WARN,
    });

    // Records holding a full snapshot captured on load 1 (before load 2 started).
    let load2StartedAt = Infinity;
    const load1Records = async () =>
      (await getPersistedRecords(page)).filter((r) => r.fullSnapshotTimestamps.some((t) => t < load2StartedAt));

    // Load 1: the batch is sent and its retries run out once.
    await page.goto(url);
    await waitForReady(page);
    await page.waitForTimeout(SNAPSHOT_SETTLE_MS);
    await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    await expect
      .poll(async () => (await load1Records()).map((r) => r.retryExhaustedCount), { timeout: 60_000, intervals: [500] })
      .toEqual([1]);

    // Load 2: the drain on init re-sends it; its retries run out a second time.
    load2StartedAt = Date.now();
    await page.reload();
    await waitForReady(page);
    await expect
      .poll(async () => (await load1Records()).map((r) => r.retryExhaustedCount), { timeout: 60_000, intervals: [500] })
      .toEqual([2]);

    // Load 3: the third time drops it; it is no longer stored.
    await page.reload();
    await waitForReady(page);
    await expect.poll(async () => (await load1Records()).length, { timeout: 60_000, intervals: [500] }).toBe(0);
  });
});
