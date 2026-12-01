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
 */

// DB name derived from the apiKey in sr-capture-test.html ('d90c5cf09ca2546a1626272906b99a76').
const IDB_NAME = 'd90c5cf09c_amp_session_replay_events';
const LOG_LEVEL_WARN = 2;
const KEPT_LOG = 'keeping it stored to retry on the next page load';

type TrackMock = { getBodies: () => string[]; mode: { hang: boolean } };

async function mockTrackApiHangThenRecord(page: Page): Promise<TrackMock> {
  const bodies: string[] = [];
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
    bodies.push(readRouteBody(route));
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(SR_API_SUCCESS) });
  });
  return { getBodies: () => bodies, mode };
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

function getPersistedFullSnapshotCount(page: Page): Promise<number> {
  return page.evaluate(
    ({ dbName, fsType }): Promise<number> =>
      new Promise((resolve, reject) => {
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
      }),
    { dbName: IDB_NAME, fsType: EVENT_FULL_SNAPSHOT },
  );
}

const SEND_PATHS = [
  { name: 'main-thread fetch', useWebWorker: false },
  { name: 'web worker', useWebWorker: true },
] as const;

test.describe('retries exhausted on transient failures keep the batch for the next page load', () => {
  for (const { name, useWebWorker } of SEND_PATHS) {
    test(`${name}: full snapshot batch that never uploads is re-sent after reload`, async ({ page }) => {
      // Two attempts × SEND_TIMEOUT_MS (10s) plus backoff before the budget is exhausted.
      test.setTimeout(90_000);

      await mockRemoteConfig(page, remoteConfigRecording);
      const mock = await mockTrackApiHangThenRecord(page);
      const consoleLogs: string[] = [];
      page.on('console', (msg) => consoleLogs.push(msg.text()));

      // ── Load 1: every upload hangs until the retry budget is exhausted ──
      const url = buildUrl('/session-replay-browser/sr-capture-test.html', {
        sessionId: TEST_SESSION_ID,
        storeType: 'idb',
        useWebWorker,
        logLevel: LOG_LEVEL_WARN,
      });
      await page.goto(url);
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

      // ── Load 2: network recovers; the stored batch is drained on init ──
      mock.mode.hang = false;
      const reloadAt = Date.now();
      await page.reload();
      await waitForReady(page);

      // A full snapshot captured during load 1 (timestamp before the reload) must arrive.
      await expect
        .poll(
          () =>
            mock
              .getBodies()
              .flatMap(decodeEvents)
              .some((e) => e.type === EVENT_FULL_SNAPSHOT && e.timestamp < reloadAt),
          { timeout: 15_000, intervals: [500] },
        )
        .toBe(true);
    });
  }
});
