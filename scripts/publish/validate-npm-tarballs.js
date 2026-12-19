const { execFileSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const tar = require('tar');

// This script compares the NPM Tarballs we produced here, to what's in NPM latest
// Used by dry-run to ensure the published tarballs matched latest so that we know
// the workflow works as expected.

async function inventory(file) {
  const files = new Map();
  await tar.list({
    file,
    strict: true,
    onReadEntry(entry) {
      if (entry.type === 'Directory') return;
      const name = entry.path.replace(/^package\//, '');
      if (entry.type !== 'File' || files.has(name)) throw new Error(`Unexpected tar entry: ${name}`);
      const hash = createHash('sha256');
      files.set(name, hash);
      entry.on('data', (chunk) => hash.update(chunk));
    },
  });
  return new Map(Array.from(files, ([name, hash]) => [name, hash.digest('hex')]));
}

function pack(command, args, destination) {
  const output = execFileSync(command, [...args, '--pack-destination', destination, '--json'], {
    encoding: 'utf8',
    maxBuffer: 16 * 1024 * 1024,
  });
  return [].concat(JSON.parse(output))[0];
}

async function compare({ name, version, integrity }, dir) {
  // pnpm removes the dry-run tarball. Verify the repack against its recorded integrity.
  const local = pack('pnpm', ['--config.ignore-scripts=true', '--filter', name, 'pack'], dir);
  const digest = createHash('sha512').update(fs.readFileSync(local.filename)).digest('base64');
  if (integrity !== `sha512-${digest}`) throw new Error(`Repacked ${name} differs from the dry run`);
  const after = await inventory(local.filename);

  const published = pack('npm', ['pack', `${name}@latest`, '--ignore-scripts', '--prefer-online'], dir);
  const before = await inventory(path.join(dir, published.filename));
  const changes = [];
  for (const file of [...new Set([...before.keys(), ...after.keys()])].sort()) {
    if (before.get(file) === after.get(file)) continue;
    const status = !before.has(file) ? '+' : !after.has(file) ? '-' : 'M';
    changes.push(`${status} ${JSON.stringify(file)}`);
  }

  const label = `${name} (npm ${published.version} → dry run ${version})`;
  if (!changes.length) {
    console.log(`PASS: ${label} matches npm`);
    return;
  }
  console.log(`::warning::${label} differs in ${changes.length} files`);
  console.log(`::group::${label} (+ added, - removed, M modified)`);
  console.log(changes.join('\n'));
  console.log('::endgroup::');
}

async function main() {
  const { publishedPackages } = JSON.parse(fs.readFileSync('pnpm-publish-summary.json', 'utf8'));
  if (!publishedPackages.length) {
    console.log('No packages selected by the dry run.');
    return;
  }
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'npm-comparison-'));
  try {
    for (const pkg of publishedPackages) await compare(pkg, dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
