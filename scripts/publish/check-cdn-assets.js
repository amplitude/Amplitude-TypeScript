const { createHash } = require('node:crypto');
const fs = require('node:fs');
const https = require('node:https');
const path = require('node:path');
const { buffer } = require('node:stream/consumers');
const { isDeepStrictEqual, parseArgs } = require('node:util');
const { brotliDecompressSync, gunzipSync } = require('node:zlib');
const { prepareCdnAssets } = require('./esm-cdn');
const publicPackageBuilds = require('./public-package-builds');

// Keep these file names and versioned keys in sync with upload-to-s3.js.
function cdnAssets(dir, name, version) {
  const scriptsDir = path.join(dir, 'lib', 'scripts');
  if (name === 'session-replay-browser' || name === 'plugin-session-replay-browser') {
    return prepareCdnAssets({ scriptsDir, name, version });
  }
  if (name === 'segment-session-replay-plugin') {
    const body = fs.readFileSync(path.join(scriptsDir, 'segment-session-replay-wrapper-esm.js.gz'));
    return [{ key: `libs/${name}-${version}-esm.js.gz`, body }];
  }

  const assets = [];
  const suffixes = name === 'analytics-browser' ? ['', '-gtm', '-lite'] : [''];
  for (const suffix of suffixes) {
    const extensions = suffix ? ['js.gz', 'js.map'] : ['js.gz', 'umd.js.gz', 'js.map'];
    for (const extension of extensions) {
      const file = path.join(scriptsDir, `amplitude${suffix}-min.${extension}`);
      if (fs.existsSync(file)) {
        assets.push({ key: `libs/${name}${suffix}-${version}-min.${extension}`, body: fs.readFileSync(file) });
      }
    }
  }
  // Browser's publish hook also uploads the private GTM wrapper under the Browser version.
  if (name === 'analytics-browser') {
    assets.push({
      key: `libs/analytics-browser-gtm-wrapper-${version}.min.js.br`,
      body: fs.readFileSync(path.join(dir, '../gtm-snippet/lib/scripts/analytics-browser-gtm-wrapper.min.js.br')),
    });
  }
  return assets;
}

async function isPublished(name, version) {
  // Packages are bootstrapped before release. Missing metadata is a lookup failure.
  const response = await fetch(`https://registry.npmjs.org/${name.replace('/', '%2F')}`, {
    headers: { accept: 'application/vnd.npm.install-v1+json' },
    signal: AbortSignal.timeout(30000),
  });
  if (!response.ok) throw new Error(`npm lookup failed for ${name}: HTTP ${response.status}`);
  const { versions } = await response.json();
  return Object.hasOwn(versions, version);
}

function getAsset(key) {
  // fetch would transparently decompress the gzip and Brotli objects before hashing.
  return new Promise((resolve, reject) => {
    https.get(`https://cdn.amplitude.com/${key}`, { signal: AbortSignal.timeout(30000) }, resolve).on('error', reject);
  });
}

async function cdnBody(key, get) {
  const response = await get(key);
  if (response.statusCode !== 200) {
    response.resume();
    if (response.statusCode === 404) return null;
    // The public S3 origin returns 403 for absent keys without ListBucket.
    if (response.statusCode === 403 && response.headers.server === 'AmazonS3') return 'forbidden';
    throw new Error(`CDN lookup failed for ${key}: HTTP ${response.statusCode}`);
  }
  return buffer(response);
}

function sha256(body) {
  return createHash('sha256').update(body).digest('hex');
}

function compareContent(key, built, remote) {
  try {
    if (key.endsWith('.map')) {
      const { mappings: localMappings, ...localMap } = JSON.parse(built);
      const { mappings: remoteMappings, ...remoteMap } = JSON.parse(remote);
      if (!isDeepStrictEqual(localMap, remoteMap)) return { status: 'different', detail: 'source maps differ' };
      if (localMappings !== remoteMappings) return { status: 'warning', detail: 'only source map mappings differ' };
      return { status: 'match', detail: 'identical source map JSON' };
    }
    const decode = key.endsWith('.br') ? brotliDecompressSync : gunzipSync;
    const options = { maxOutputLength: 64 * 1024 * 1024 };
    const local = sha256(decode(built, options));
    const cdn = sha256(decode(remote, options));
    return local === cdn
      ? { status: 'match', detail: `identical decompressed content, SHA-256=${local}` }
      : { status: 'different', detail: `decompressed content differs, SHA-256 built=${local} CDN=${cdn}` };
  } catch {
    return { status: 'different', detail: 'could not decode assets for comparison' };
  }
}

async function checkAssets(packages, { all = false, published = isPublished, get = getAsset } = {}) {
  let checked = 0;
  let matchingScripts = 0;
  let matchingMaps = 0;
  let mappingWarnings = 0;
  const differences = [];
  let conflicts = 0;
  let verifiedAccess = false;
  for (const { dir, name, version } of packages) {
    const { scripts } = require(path.resolve(dir, 'package.json'));
    if (!scripts?.['publish:s3'] && !scripts?.publish?.includes('upload-to-s3.js')) continue;
    if (!all && (await published(name, version))) continue;

    const packageName = name.replace(/^@amplitude\//, '');
    const files = cdnAssets(dir, packageName, version);
    if (!all) console.log(`Checking ${files.length} CDN assets for unpublished ${name}@${version}`);
    for (const { key, body } of files) {
      checked++;
      const remoteBody = await cdnBody(key, get);
      if (remoteBody === null || remoteBody === 'forbidden') {
        // Don't mistake a CDN-wide permissions problem for a clean release.
        if (remoteBody === 'forbidden' && !verifiedAccess) {
          const control = await cdnBody('libs/analytics-browser-2.0.0-min.js.gz', get);
          if (!control || control === 'forbidden')
            throw new Error(`Cannot verify CDN access after HTTP 403 for ${key}`);
          verifiedAccess = true;
        }
        if (all) console.log(`${key} missing from CDN`);
        continue;
      }
      if (all) {
        const { status, detail } = compareContent(key, body, remoteBody);
        if (status === 'different') differences.push(`${key}: ${detail}`);
        else if (status === 'warning') mappingWarnings++;
        else if (key.endsWith('.map')) matchingMaps++;
        else matchingScripts++;
        continue;
      }

      // Any existing key blocks publication, even when only compression differs.
      conflicts++;
      console.error(`::error::${key} already exists on the CDN but ${name}@${version} is missing from npm.`);
      const local = sha256(body);
      const remote = sha256(remoteBody);
      console.error(
        local === remote
          ? `SHA-256 matches: ${local}`
          : `SHA-256 MISMATCH: built=${local} CDN=${remote} (${compareContent(key, body, remoteBody).detail})`,
      );
    }
  }
  if (all) {
    console.log(`Checked ${checked} CDN assets without filtering by npm version.`);
    console.log(`✓ Identical JavaScript: ${matchingScripts}`);
    if (matchingMaps) console.log(`✓ Identical source maps: ${matchingMaps}`);
    if (mappingWarnings) console.warn(`⚠ Source maps differing only in mappings: ${mappingWarnings}`);
    if (differences.length)
      throw new Error(`✗ CDN content differences: ${differences.length}\n  ${differences.join('\n  ')}`);
    return;
  }
  if (conflicts) throw new Error(`Blocked publication: investigate ${conflicts} CDN asset(s) without an npm version.`);
  console.log(`Checked ${checked} pending CDN assets. No conflicts found.`);
}

module.exports = { checkAssets, isPublished };
if (require.main === module) {
  const { values } = parseArgs({ options: { all: { type: 'boolean' } } });
  checkAssets(publicPackageBuilds().values(), values).catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
