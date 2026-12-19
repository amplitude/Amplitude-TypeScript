const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

// This script turns the built packages into a tarball
// that can be uploaded to NPM

const packages = new Map();
for (const manifest of fs.globSync('packages/*/package.json')) {
  const pkg = JSON.parse(fs.readFileSync(manifest, 'utf8'));
  if (!pkg.private) packages.set(pkg.name, path.dirname(manifest));
}

// Let pnpm resolve each manifest's files patterns, exclusions and implicit files.
// A dry run lists the files without creating individual npm tarballs.
const filters = [...packages.keys()].flatMap((name) => ['--filter', name]);
const output = execFileSync('pnpm', ['--config.ignore-scripts=true', '-r', ...filters, 'pack', '--dry-run', '--json'], {
  encoding: 'utf8',
  maxBuffer: 32 * 1024 * 1024,
});
const files = [];
// pnpm returns a single object when only one package matches.
for (const pkg of [].concat(JSON.parse(output))) {
  const dir = packages.get(pkg.name);
  for (const entry of pkg.files) {
    // Keep the package manifest from the checked-out version commit.
    if (entry.path === 'package.json') continue;
    const file = path.join(dir, entry.path);
    // pnpm can add the workspace license even when it isn't in the package directory.
    if (entry.path === 'LICENSE' && !fs.existsSync(file)) continue;
    files.push(file);
  }
}

// GTM is private and built only for Browser releases and recovery.
const wrapper = 'packages/gtm-snippet/lib/scripts/analytics-browser-gtm-wrapper.min.js.br';
if (fs.existsSync(wrapper)) files.push(wrapper);

execFileSync('tar', ['-cf', 'package-builds.tar', '--null', '-T', '-'], { input: files.join('\0') + '\0' });
console.log(`Archived ${files.length} files in package-builds.tar`);
