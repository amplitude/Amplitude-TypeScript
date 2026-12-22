const fs = require('node:fs');
const { posix: path } = require('node:path');
const { once } = require('node:events');
const { parseArgs } = require('node:util');
const tar = require('tar');

const { values, positionals } = parseArgs({
  options: { extract: { type: 'string' }, restore: { type: 'boolean' } },
  allowPositionals: true,
});
const [directory = 'package-builds'] = positionals;

// Derive both the expected pnpm filenames and the destinations from the checkout.
const archives = new Map();
for (const manifest of fs.globSync('packages/*/package.json')) {
  const pkg = JSON.parse(fs.readFileSync(manifest, 'utf8'));
  if (pkg.private) continue;
  if (!Array.isArray(pkg.files)) throw new Error(`Missing files list: ${manifest}`);
  const name = pkg.name.replace(/^@/, '').replace('/', '-');
  const filename = `${name}-${pkg.version.split('+')[0]}.tgz`;
  if (archives.has(filename)) throw new Error(`Duplicate package filename: ${filename}`);
  archives.set(filename, { dir: path.dirname(manifest), patterns: pkg.files, strip: 1 });
}
if (!archives.size) throw new Error('No public packages found');
if (fs.existsSync(path.join(directory, 'gtm-snippet.tgz'))) {
  archives.set('gtm-snippet.tgz', { dir: 'packages/gtm-snippet', strip: 0 });
}

function allowed(name, patterns) {
  if (!patterns) return name === 'lib/scripts/analytics-browser-gtm-wrapper.min.js.br';
  if (!name.startsWith('package/') || /[\\:\x00-\x1f]/.test(name)) return false;
  const relative = name.slice('package/'.length);
  const parts = relative.split('/');
  if (parts.some((part) => !part || part.startsWith('.') || part.toLowerCase() === 'package.json')) return false;
  if (relative === 'README.md' || relative === 'LICENSE') return true;
  const matches = (pattern) => path.matchesGlob(relative, pattern) || path.matchesGlob(relative, pattern + '/**');
  if (patterns.some((pattern) => pattern.startsWith('!') && matches(pattern.slice(1)))) return false;
  return patterns.some((pattern) => !pattern.startsWith('!') && matches(pattern));
}

async function main() {
  for (const name of fs.readdirSync(directory)) {
    if (!archives.has(name) && name !== 'version.bundle') throw new Error(`Unexpected artifact: ${name}`);
  }

  // Validate every archive before restoring any files into the publishing checkout.
  const restores = [];
  for (const [filename, { dir, patterns, strip }] of archives) {
    const file = path.join(directory, filename);
    if (!fs.lstatSync(file).isFile()) throw new Error(`Expected a regular file: ${file}`);
    const seen = new Set();
    const filter = (name, entry) => {
      const manifest = strip === 1 && name === 'package/package.json';
      if (entry.type !== 'File' || (!manifest && !allowed(name, patterns))) {
        throw new Error(`Unexpected ${entry.type}: ${name}`);
      }
      if (seen.has(name)) throw new Error(`Duplicate entry: ${name}`);
      seen.add(name);
      // Keep the checkout's manifest, since pnpm rewrites workspace dependencies.
      return !manifest;
    };
    const listing = tar.list({ strict: true, onReadEntry: (entry) => filter(entry.path, entry) });
    listing.on('ignoredEntry', (entry) => {
      throw new Error(`Unsupported archive entry: ${entry.path}`);
    });
    const done = once(listing, 'end');
    for await (const chunk of fs.createReadStream(file)) listing.write(chunk);
    listing.end();
    await done;
    if (!seen.size || (strip && !seen.has('package/package.json'))) throw new Error(`Incomplete archive: ${file}`);
    seen.clear();
    restores.push({ file, cwd: path.join(values.extract || '.', dir), strip, filter, strict: true, keep: true });
  }
  console.log(`Validated ${archives.size} archives`);

  if (!values.extract && !values.restore) return;
  if (values.extract) fs.mkdirSync(values.extract, { mode: 0o700 });
  for (const options of restores) {
    if (values.extract) fs.mkdirSync(options.cwd, { recursive: true });
    await tar.extract(options);
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
