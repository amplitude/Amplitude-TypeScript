import { test, expect, Page, Route } from '@playwright/test';
import { gunzipSync } from 'zlib';
import {
  TEST_SESSION_ID,
  SNAPSHOT_SETTLE_MS,
  remoteConfigRecording,
  mockRemoteConfig,
  buildUrl,
  waitForReady,
  flushRecording,
} from './helpers';

/**
 * The browser caps the SUM of in-flight keepalive request bodies at 64 KB per page. A page that
 * re-renders a large table several times a second produces a burst of medium uploads (each
 * well under 64 KB once gzipped, so each one used to be sent with keepalive). With a slow
 * server, several are in flight at once, the browser rejects the later ones with
 * "TypeError: Failed to fetch", and the SDK used to drop those batches. In the replay the
 * dropped mutations show up as stacked/duplicated content and stuck loading states.
 */

const RENDERS = 8;
const ROWS = 260;
const SERVER_DELAY_MS = 1500;
const FLUSH_INTERVAL_MS = 200;

type Ev = { type: number; data: { source?: number; adds?: unknown[] } };

const countLargeMutations = (rawBody: string): number =>
  (JSON.parse(rawBody) as { events: string[] }).events
    .map((e) => JSON.parse(e) as Ev)
    .filter((e) => e.type === 3 && e.data.source === 0 && (e.data.adds?.length ?? 0) > 1000).length;

async function mockSlowTrackApi(page: Page) {
  let largeMutations = 0;
  let keepaliveBodyBytes = 0;
  await page.route('https://api-sr.amplitude.com/**', async (route: Route) => {
    const buf = route.request().postDataBuffer();
    const raw = buf
      ? (route.request().headers()['content-encoding'] === 'gzip' ? gunzipSync(buf) : buf).toString()
      : '';
    largeMutations += countLargeMutations(raw);
    keepaliveBodyBytes = Math.max(keepaliveBodyBytes, buf?.length ?? 0);
    await new Promise((resolve) => setTimeout(resolve, SERVER_DELAY_MS));
    await route.fulfill({ status: 200, contentType: 'application/json', body: '{"code":200}' });
  });
  return { getLargeMutations: () => largeMutations, getMaxBodyBytes: () => keepaliveBodyBytes };
}

async function renderTable(page: Page, marker: string) {
  await page.evaluate(
    ({ marker, rows }) => {
      document.getElementById('tbl')?.remove();
      const table = document.createElement('table');
      table.id = 'tbl';
      for (let r = 0; r < rows; r++) {
        const tr = document.createElement('tr');
        tr.className = 'selectable-row align-middle text-secondary';
        for (let c = 0; c < 10; c++) {
          const td = document.createElement('td');
          td.className = `c${c}`;
          td.textContent = `${marker}${(Math.random() * 1e9).toFixed(0)}`;
          tr.appendChild(td);
        }
        table.appendChild(tr);
      }
      document.body.appendChild(table);
    },
    { marker, rows: ROWS },
  );
}

for (const storeType of ['memory', 'idb'] as const) {
  test(`delivers every large mutation when uploads overlap on a slow server (${storeType} store)`, async ({ page }) => {
    test.setTimeout(60_000);
    await mockRemoteConfig(page, remoteConfigRecording);
    const failedToFetch: string[] = [];
    page.on('console', (msg) => {
      if (msg.text().includes('Failed to fetch')) failedToFetch.push(msg.text());
    });
    const api = await mockSlowTrackApi(page);

    await page.goto(
      // A short flush interval sends roughly one render per request, so each upload is small
      // enough (gzipped) to be sent with keepalive.
      buildUrl('/session-replay-browser/sr-capture-test.html', {
        sessionId: TEST_SESSION_ID,
        storeType,
        logLevel: 2,
        flushMinIntervalMs: FLUSH_INTERVAL_MS,
        flushMaxIntervalMs: FLUSH_INTERVAL_MS,
      }),
    );
    await waitForReady(page);
    await page.waitForTimeout(SNAPSHOT_SETTLE_MS);

    // Back-to-back large re-renders, like a filter change on a data table.
    for (let i = 0; i < RENDERS; i++) {
      await renderTable(page, String(i));
      await page.waitForTimeout(200);
      await page.locator('#test-input').type('x');
    }

    await flushRecording(page);

    // Each render must be uploaded; uploads are serialised behind a 1.5s server, so allow time.
    await expect.poll(() => api.getLargeMutations(), { timeout: 40_000 }).toBe(RENDERS);
    // Sanity check: the uploads are keepalive-sized, i.e. this exercises the shared budget.
    expect(api.getMaxBodyBytes()).toBeLessThan(64 * 1024);
    expect(failedToFetch).toEqual([]);
  });
}
