import { defineConfig, loadEnv } from 'vite';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));

export default defineConfig(({ mode }) => {
  const env = { ...loadEnv(mode, root, ''), ...process.env };
  const sdkVersion = readFileSync(join(root, 'sdk-version.txt'), 'utf8').trim();
  const isLocal = sdkVersion === 'local';

  const localPath = resolve(
    root,
    env.AMPLITUDE_SDK_LOCAL_PATH || '../../../packages/analytics-browser',
  );
  const localEntry = join(localPath, 'lib/esm/index.js');
  if (isLocal && !existsSync(localEntry)) {
    throw new Error(
      `sdk-version.txt is "local" but ${localEntry} does not exist. Run "pnpm build" in that checkout, ` +
        'or set AMPLITUDE_SDK_LOCAL_PATH, or put a published version in sdk-version.txt.',
    );
  }

  const installedPkg = isLocal
    ? join(localPath, 'package.json')
    : join(root, 'node_modules/@amplitude/analytics-browser/package.json');
  const installedVersion = existsSync(installedPkg)
    ? JSON.parse(readFileSync(installedPkg, 'utf8')).version
    : 'not installed (run "npm run setup")';

  return {
    root,
    resolve: isLocal ? { alias: { '@amplitude/analytics-browser': localEntry } } : {},
    define: {
      __AMPLITUDE_API_KEY__: JSON.stringify(env.AMPLITUDE_API_KEY || ''),
      __AMPLITUDE_SERVER_ZONE__: JSON.stringify((env.AMPLITUDE_SERVER_ZONE || 'US').toUpperCase()),
      __SDK_SOURCE__: JSON.stringify(
        isLocal ? `local build ${localPath} (${installedVersion})` : `npm @amplitude/analytics-browser@${installedVersion}`,
      ),
    },
    server: {
      host: true,
      port: Number(env.PORT) || 5180,
      strictPort: true,
      allowedHosts: true,
      fs: { allow: [root, localPath, resolve(localPath, '../..')] },
    },
  };
});
