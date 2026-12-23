const { execFileSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const tar = require('tar');
const publicPackageBuilds = require('./public-package-builds');

async function inventory(file) {
  const files = new Map();
  await tar.list({
    file,
    strict: true,
    async onEntry(entry) {
      if (entry.type === 'Directory') return;
      const name = entry.path.replace(/^package\//, '');
      if (entry.type !== 'File' || files.has(name)) throw new Error(`Unexpected tar entry: ${name}`);
      const hash = createHash('sha256');
      files.set(name, hash);
      for await (const chunk of entry.body) hash.update(chunk);
    },
  });
  return new Map(Array.from(files, ([name, hash]) => [name, hash.digest('hex')]));
}

async function compare({ name, version }, file, dir) {
  const after = await inventory(file);
  const output = execFileSync(
    'npm',
    ['pack', `${name}@latest`, '--ignore-scripts', '--prefer-online', '--pack-destination', dir, '--json'],
    {
      encoding: 'utf8',
      maxBuffer: 16 * 1024 * 1024,
    },
  );
  const [published] = JSON.parse(output);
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
    return true;
  }
  console.log(`::warning::${label} differs in ${changes.length} files`);
  console.log(`::group::${label} (+ added, - removed, M modified)`);
  console.log(changes.join('\n'));
  console.log('::endgroup::');
  return false;
}

async function main() {
  const { publishedPackages } = JSON.parse(fs.readFileSync('pnpm-publish-summary.json', 'utf8'));
  const builds = publicPackageBuilds();
  const selected = new Map(publishedPackages.map((pkg) => [pkg.name, pkg]));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'npm-comparison-'));
  try {
    let matched = 0;
    for (const [filename, pkg] of builds) {
      const file = path.join('package-builds', filename);
      // Only newly selected versions have a dry-run integrity to verify.
      const result = selected.get(pkg.name);
      if (result) {
        const digest = createHash('sha512').update(fs.readFileSync(file)).digest('base64');
        if (result.version !== pkg.version || result.integrity !== `sha512-${digest}`) {
          throw new Error(`Archived ${pkg.name} differs from the dry run`);
        }
        selected.delete(pkg.name);
      }
      if (await compare(pkg, file, dir)) matched++;
    }
    if (selected.size) throw new Error(`Missing builds for ${[...selected.keys()].join(', ')}`);
    console.log(
      `Compared ${builds.size} packages with npm latest: ${matched} matched, ${builds.size - matched} differed.`,
    );
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
