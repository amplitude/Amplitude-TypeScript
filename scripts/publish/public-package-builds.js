const fs = require('node:fs');
const path = require('node:path');

module.exports = function publicPackageBuilds() {
  // Derive both the expected pnpm filenames and the destinations from the checkout.
  const archives = new Map();
  for (const manifest of fs.globSync('packages/*/package.json')) {
    const pkg = JSON.parse(fs.readFileSync(manifest, 'utf8'));
    if (pkg.private) continue;
    if (!Array.isArray(pkg.files)) throw new Error(`Missing files list: ${manifest}`);
    const name = pkg.name.replace(/^@/, '').replace('/', '-');
    const filename = `${name}-${pkg.version.split('+')[0]}.tgz`;
    if (archives.has(filename)) throw new Error(`Duplicate package filename: ${filename}`);
    archives.set(filename, {
      name: pkg.name,
      version: pkg.version,
      dir: path.dirname(manifest),
      patterns: pkg.files,
      strip: 1,
    });
  }
  if (!archives.size) throw new Error('No public packages found');
  return archives;
};
