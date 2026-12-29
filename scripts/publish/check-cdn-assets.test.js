const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { Readable } = require('node:stream');
const { test } = require('node:test');
const { brotliCompressSync, gzipSync } = require('node:zlib');
const { checkAssets, isPublished } = require('./check-cdn-assets');

function fixture(t, name) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'cdn-check-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const dir = path.join(root, name);
  const scripts = path.join(dir, 'lib/scripts');
  fs.mkdirSync(scripts, { recursive: true });
  const manifest = require(`../../packages/${name}/package.json`);
  fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify(manifest));
  fs.writeFileSync(path.join(scripts, 'amplitude-min.js.gz'), gzipSync('bundle'));
  return { dir, name: manifest.name, version: manifest.version };
}

function response(statusCode, body = '', server = 'AmazonS3') {
  return Object.assign(Readable.from([body]), { statusCode, headers: { server } });
}

test('only looks up CDN keys for the unpublished version on a recovery run', async (t) => {
  const browser = fixture(t, 'analytics-browser');
  const pending = fixture(t, 'targeting');
  pending.version = '1.2.3-prerelease.1';
  t.mock.method(global, 'fetch', async (url) => {
    const versions = url.endsWith('analytics-browser') ? { [browser.version]: {} } : { '1.2.3': {} };
    return Response.json({ versions });
  });
  const keys = [];
  await checkAssets([browser, pending], {
    get: (key) => {
      keys.push(key);
      return response(404);
    },
  });
  assert.deepEqual(keys, ['libs/targeting-1.2.3-prerelease.1-min.js.gz']);
});

test('blocks both matching and different bytes, including the private GTM wrapper', async (t) => {
  const browser = fixture(t, 'analytics-browser');
  const gtm = path.join(browser.dir, '../gtm-snippet/lib/scripts');
  fs.mkdirSync(gtm, { recursive: true });
  fs.writeFileSync(path.join(gtm, 'analytics-browser-gtm-wrapper.min.js.br'), 'local');
  const logs = [];
  t.mock.method(console, 'error', (line) => logs.push(line));
  await assert.rejects(
    checkAssets([browser], {
      published: () => false,
      get: (key) => response(200, key.endsWith('.gz') ? gzipSync('bundle') : 'other'),
    }),
    /investigate 2 CDN/,
  );
  assert.ok(logs[0].includes(`analytics-browser-${browser.version}-min.js.gz`));
  assert.match(logs[1], /SHA-256 matches/);
  assert.ok(logs[2].includes(`analytics-browser-gtm-wrapper-${browser.version}.min.js.br`));
  assert.match(logs[3], /SHA-256 MISMATCH: built=[a-f0-9]{64} CDN=[a-f0-9]{64}/);
});

test('accepts S3 missing-key responses only when a known CDN asset is readable', async (t) => {
  const packages = [fixture(t, 'targeting')];
  const check = (get) => checkAssets(packages, { published: () => false, get });
  await check((key) => response(key.startsWith('libs/targeting-') ? 403 : 200));
  await assert.rejects(
    check(() => response(403)),
    /Cannot verify CDN access/,
  );
  await assert.rejects(
    check(() => response(403, '', 'CloudFront')),
    /HTTP 403/,
  );
  await assert.rejects(
    check(() => response(503)),
    /HTTP 503/,
  );
});

test('fails on registry errors instead of assuming the version is unpublished', async (t) => {
  t.mock.method(global, 'fetch', async () => new Response(null, { status: 503 }));
  await assert.rejects(isPublished('@amplitude/targeting', '1.0.0'), /npm lookup failed/);
});

test('--all skips npm and reports matches, missing keys and mismatches', async (t) => {
  const pkg = fixture(t, 'targeting');
  const logs = [];
  t.mock.method(console, 'log', (line) => logs.push(line));
  const check = (get) => checkAssets([pkg], { all: true, published: () => assert.fail('unexpected npm lookup'), get });
  await check(() => response(200, gzipSync('bundle')));
  await check(() => response(404));
  await assert.rejects(
    check(() => response(200, gzipSync('other'))),
    /CDN content differences: 1\n  libs\/targeting-.*decompressed content differs/,
  );
  await assert.rejects(
    check(() => response(200, 'invalid gzip')),
    /could not decode assets/,
  );
  const output = logs.join('\n');
  assert.match(output, /Identical JavaScript: 1/);
  assert.match(output, /min.js.gz missing from CDN/);
  assert.doesNotMatch(output, /unpublished|missing from npm/);
});

test('explains byte differences while still blocking all pending assets', async (t) => {
  const pkg = fixture(t, 'targeting');
  const dir = path.join(pkg.dir, 'lib/scripts');
  fs.writeFileSync(path.join(dir, 'amplitude-min.js.map'), '{"mappings":"AAAA","sources":["index.js"]}');
  fs.writeFileSync(path.join(dir, 'amplitude-min.umd.js.gz'), gzipSync('bundle'));
  const logs = [];
  t.mock.method(console, 'error', (line) => logs.push(line));
  const compressed = gzipSync('bundle');
  compressed[9] ^= 1; // Change only the gzip OS byte.
  const get = (key) => {
    if (key.endsWith('.map')) return response(200, '{"mappings":"AAAC","sources":["index.js"]}');
    if (key.endsWith('.umd.js.gz')) return response(200, gzipSync('different'));
    return response(200, compressed);
  };
  await assert.rejects(checkAssets([pkg], { published: () => false, get }), /investigate 3 CDN/);
  const output = logs.join('\n');
  assert.match(output, /identical decompressed content/);
  assert.match(output, /decompressed content differs, SHA-256 built=[a-f0-9]{64} CDN=[a-f0-9]{64}/);
  assert.match(output, /only source map mappings differ/);
});

test('--all accepts different compression and warns only for mappings-only changes', async (t) => {
  const pkg = fixture(t, 'targeting');
  const map = path.join(pkg.dir, 'lib/scripts/amplitude-min.js.map');
  fs.writeFileSync(map, '{"mappings":"AAAA","sources":["index.js"]}');
  const compressed = gzipSync('bundle');
  compressed[9] ^= 1;
  const warnings = [];
  t.mock.method(console, 'warn', (line) => warnings.push(line));
  const check = (json) =>
    checkAssets([pkg], {
      all: true,
      get: (key) => response(200, key.endsWith('.map') ? json : compressed),
    });
  await check('{"sources":["index.js"], "mappings":"AAAA"}');
  assert.equal(warnings.length, 0);
  await check('{"mappings":"AAAC","sources":["index.js"]}');
  assert.match(warnings[0], /only in mappings: 1/);
  await assert.rejects(check('{"mappings":"AAAC","sources":["other.js"]}'), /source maps differ/);
  await assert.rejects(check('invalid JSON'), /could not decode assets/);
});

test('--all checks the decompressed Brotli wrapper', async (t) => {
  const browser = fixture(t, 'analytics-browser');
  const gtm = path.join(browser.dir, '../gtm-snippet/lib/scripts');
  fs.mkdirSync(gtm, { recursive: true });
  fs.writeFileSync(path.join(gtm, 'analytics-browser-gtm-wrapper.min.js.br'), brotliCompressSync('wrapper'));
  const check = (content) =>
    checkAssets([browser], {
      all: true,
      get: (key) => response(200, key.endsWith('.br') ? brotliCompressSync(content) : gzipSync('bundle')),
    });
  await check('wrapper');
  await assert.rejects(check('old wrapper'), /gtm-wrapper-.*decompressed content differs/);
});
