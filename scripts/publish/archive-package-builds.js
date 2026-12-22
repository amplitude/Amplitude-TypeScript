const { execFileSync } = require('node:child_process');
const fs = require('node:fs');

const filters = [];
for (const manifest of fs.globSync('packages/*/package.json')) {
  const pkg = JSON.parse(fs.readFileSync(manifest, 'utf8'));
  if (!pkg.private) filters.push('--filter', pkg.name);
}
if (!filters.length) throw new Error('No public packages found');

fs.mkdirSync('package-builds');
execFileSync(
  'pnpm',
  ['--config.ignore-scripts=true', '-r', ...filters, 'pack', '--pack-destination', 'package-builds'],
  {
    stdio: 'inherit',
  },
);

// The private GTM wrapper is uploaded to S3 separately from the npm packages.
const wrapper = 'lib/scripts/analytics-browser-gtm-wrapper.min.js.br';
if (fs.existsSync(`packages/gtm-snippet/${wrapper}`)) {
  execFileSync('tar', ['-czf', 'package-builds/gtm-snippet.tgz', '-C', 'packages/gtm-snippet', wrapper], {
    env: { ...process.env, COPYFILE_DISABLE: '1' },
  });
}
