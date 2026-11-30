import { readFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const version = readFileSync(join(root, 'sdk-version.txt'), 'utf8').trim();
const run = (cmd) => execSync(cmd, { cwd: root, stdio: 'inherit' });

run('npm install --no-audit --no-fund');
if (version === 'local') {
  console.log('\nsdk-version.txt is "local": using the monorepo build (see README). Nothing else to install.');
} else {
  run(`npm install --no-save --no-audit --no-fund @amplitude/analytics-browser@${version}`);
  console.log(`\nInstalled @amplitude/analytics-browser@${version} from npm.`);
}
