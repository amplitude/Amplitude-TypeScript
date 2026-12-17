import { createHash } from 'node:crypto';
import { expect, test } from '@playwright/test';
import {
  AMPLITUDE_BACKGROUND_CAPTURE_SCRIPT_URL,
  AMPLITUDE_BACKGROUND_CAPTURE_SCRIPT_URL_SRI_HASH,
} from '../src/messenger/constants';

test('the default background capture CDN script matches its pinned SRI hash', async ({ request }) => {
  const url = AMPLITUDE_BACKGROUND_CAPTURE_SCRIPT_URL;
  const response = await request.get(url, { timeout: 10_000 });

  expect(response.ok(), `Downloading ${url} returned HTTP ${response.status()}`).toBe(true);

  // Playwright decodes Content-Encoding, so the digest covers the same bytes the browser checks.
  const digest = createHash('sha384')
    .update(await response.body())
    .digest('base64');
  expect(`sha384-${digest}`, `SRI hash for ${url}`).toBe(AMPLITUDE_BACKGROUND_CAPTURE_SCRIPT_URL_SRI_HASH);
});
