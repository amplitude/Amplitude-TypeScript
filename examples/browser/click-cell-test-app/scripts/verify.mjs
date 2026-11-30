// Headless check that a pointer click sends the three click cell properties.
// Network is mocked (remote config + event upload), so no real API key is needed:
//   npm run verify                      # defaults
//   npm run verify -- '{"enabled":true,"minCellSizePx":32,"maxCellsPerAxis":3}'   # remote clickCell
// Requires the dev server to be running (npm start) and Chromium (npx playwright install chromium).
import { chromium } from 'playwright';
import { gunzipSync } from 'node:zlib';

const base = process.env.APP_URL || `http://127.0.0.1:${process.env.PORT || 5180}`;
const remoteClickCell = process.argv[2] ? JSON.parse(process.argv[2]) : undefined;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1500, height: 1100 } });
const uploads = [];

await page.route(/sr-client-cfg\.(eu\.)?amplitude\.com/, (route) => {
  const elementInteractions = { pageViewsOnly: false };
  if (remoteClickCell !== undefined) elementInteractions.clickCell = remoteClickCell;
  route.fulfill({
    status: 200,
    contentType: 'application/json',
    headers: { 'access-control-allow-origin': '*' },
    body: JSON.stringify({
      configs: { analyticsSDK: { browserSDK: { autocapture: { elementInteractions } } } },
    }),
  });
});
await page.route(/api2?\.(eu\.)?amplitude\.com/, (route) => {
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
  if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
  const raw = route.request().postDataBuffer() || Buffer.from('{}');
  const text = raw[0] === 0x1f && raw[1] === 0x8b ? gunzipSync(raw).toString() : raw.toString();
  uploads.push(JSON.parse(text));
  route.fulfill({
    status: 200,
    contentType: 'application/json',
    headers: cors,
    body: JSON.stringify({ code: 200, events_ingested: 1, payload_size_bytes: 1, server_upload_time: Date.now() }),
  });
});

await page.goto(`${base}/?apiKey=${process.env.AMPLITUDE_API_KEY || 'verify-fake-key'}`);
await page.waitForFunction(() => window.__amplitudeReady === true);
await page.waitForTimeout(1500);

const results = {};
for (const id of ['t-tiny', 't-button', 't-medium', 't-large']) {
  const before = await page.evaluate(() => window.__events.length);
  await page.locator(`#${id}`).scrollIntoViewIfNeeded();
  const box = await page.locator(`#${id}`).boundingBox();
  await page.mouse.click(box.x + box.width - 2, box.y + box.height - 2);
  await page.waitForTimeout(400);
  results[id] = await page.evaluate(
    (n) => window.__events.slice(n).filter((e) => e.event_type === '[Amplitude] Element Clicked').map((e) => e.event_properties),
    before,
  );
}
await page.focus('#t-button');
const kb = await page.evaluate(() => window.__events.length);
await page.keyboard.press('Enter');
await page.waitForTimeout(400);
const keyboard = await page.evaluate((n) => window.__events.slice(n).map((e) => e.event_properties), kb);

await page.waitForTimeout(2500);
const clickUploads = uploads.flatMap((u) => u.events || []).filter((e) => e.event_type === '[Amplitude] Element Clicked');

for (const [id, events] of Object.entries(results)) {
  const p = events[0] || {};
  console.log(id, {
    cell: p['[Amplitude] Element Click Cell'],
    min: p['[Amplitude] Element Click Cell Min Size'],
    max: p['[Amplitude] Element Click Cell Max Per Axis'],
  });
}
console.log('keyboard click props present:', Object.keys(keyboard[0] || {}).filter((k) => k.includes('Click Cell')));
console.log('Element Clicked events in upload requests:', clickUploads.length);
console.log('first uploaded click event cell props:', clickUploads[0] && {
  cell: clickUploads[0].event_properties['[Amplitude] Element Click Cell'],
  min: clickUploads[0].event_properties['[Amplitude] Element Click Cell Min Size'],
  max: clickUploads[0].event_properties['[Amplitude] Element Click Cell Max Per Axis'],
});
await page.screenshot({ path: process.env.SCREENSHOT || 'verify.png' });
await browser.close();
