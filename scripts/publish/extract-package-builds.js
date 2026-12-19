const fs = require('node:fs');
const { posix: path } = require('node:path');
const { pipeline } = require('node:stream/promises');
const { parseArgs } = require('node:util');
const tar = require('tar');

// This script unpacks the tarball into the local checkout
// so that we can publish the packages to NPM. 
// It also validates the tarball to ensure it contains the expected files.
// and fails if it finds: duplicates, links, or unsafe paths.

const { values, positionals } = parseArgs({
  options: { extract: { type: 'string' }, restore: { type: 'boolean' } },
  allowPositionals: true,
});
const [file = 'package-builds.tar'] = positionals;

// Resolve publish paths from the local checkout, never from the archive.
const packages = new Map();
for (const manifest of fs.globSync('packages/*/package.json')) {
  const pkg = JSON.parse(fs.readFileSync(manifest, 'utf8'));
  if (!pkg.private) packages.set(path.basename(path.dirname(manifest)), pkg.files);
}

function allowed(name) {
  if (name === 'packages/gtm-snippet/lib/scripts/analytics-browser-gtm-wrapper.min.js.br') return true;
  const [root, dir, ...parts] = name.split('/');
  const patterns = packages.get(dir);
  if (root !== 'packages' || !patterns || !parts.length || /[\\:\x00-\x1f]/.test(name)) return false;
  if (parts.some((part) => !part || part.startsWith('.') || part.toLowerCase() === 'package.json')) return false;

  const relative = parts.join('/');
  if (relative === 'README.md' || relative === 'LICENSE') return true;
  const matches = (pattern) => path.matchesGlob(relative, pattern) || path.matchesGlob(relative, pattern + '/**');
  if (patterns.some((pattern) => pattern.startsWith('!') && matches(pattern.slice(1)))) return false;
  return patterns.some((pattern) => !pattern.startsWith('!') && matches(pattern));
}

const seen = new Set();
function filter(name, entry) {
  if (entry.type !== 'File' || !allowed(name)) throw new Error(`Unexpected ${entry.type}: ${name}`);
  if (seen.has(name)) throw new Error(`Duplicate entry: ${name}`);
  seen.add(name);
  return true;
}

async function main() {
  const options = { strict: true, filter };
  const listing = tar.list(options);
  listing.on('ignoredEntry', (entry) => {
    throw new Error(`Unsupported archive entry: ${entry.path}`);
  });
  await pipeline(fs.createReadStream(file), listing);
  if (!seen.size) throw new Error('Empty package archive');
  console.log(`Validated ${seen.size} files in ${file}`);

  if (!values.extract && !values.restore) return;
  const cwd = values.extract || '.';
  if (values.extract) fs.mkdirSync(cwd, { mode: 0o700 });
  seen.clear();
  // Restore missing build outputs without overwriting files from the version commit.
  await tar.extract({ ...options, file, cwd, keep: true });
  console.log(`Extracted to ${cwd}`);
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
