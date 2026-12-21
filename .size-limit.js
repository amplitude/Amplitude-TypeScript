// @size-limit/esbuild bundles every check that does not opt out. These entries
// are already-built files, so measure them directly with @size-limit/file.
const fileOnly = {
  disablePlugins: ['@size-limit/esbuild'],
};

const limits = [
  {
    // analytics-browser bundle
    // 77kb → 78kb: Facebook in-app browser focus handling adds ~60 bytes gzipped.
    path: './packages/analytics-browser/lib/scripts/amplitude-min.js.gz',
    limit: '78kb',
    brotli: false,
    ...fileOnly,
  },
  {
    // session-replay standalone bundle
    path: './packages/session-replay-browser/lib/scripts/session-replay-browser-min.js.gz',
    limit: '150kb',
    brotli: false,
    ...fileOnly,
  },
  {
    // unified SDK bundle
    // 238kb → 239kb: Session Replay skips recording under an expired Analytics
    // session (SRC-501), about +0.4kb gzipped.
    // 239kb → 240kb: autocapture adds the click cell properties to
    // [Amplitude] Element Clicked, about +0.5kb gzipped.
    // 240kb → 241kb: the same Facebook fix adds ~70 bytes to a 240.1kb baseline.
    path: './packages/unified/lib/scripts/amplitude-min.umd.js.gz',
    limit: '241kb',
    brotli: false,
    ...fileOnly,
  },
  {
    // @amplitude/element-selector — ESM library output (size-limit gzips on the fly).
    // Published as a standalone npm package for SDK, dashboard, and Chrome
    // extension consumers. This entry guards against raw-library bloat; the
    // integration cost into the SDK is also measured by the analytics-browser
    // bundle entry above.
    //
    // Bumped from 5kb → 7kb to absorb the legacy cssPath walker and the
    // generateSelector top-level helper that moved into this package
    // (consolidation from plugin-autocapture-browser + session-replay-ui).
    // Current actual: ~2.7kb gzipped. The cap still catches a 2-3x runaway
    // without being so loose that it ignores real bloat.
    name: '@amplitude/element-selector (gzipped esm)',
    path: './packages/element-selector/lib/esm/index.js',
    limit: '7kb',
    brotli: false,
    ...fileOnly,
  },
  {
    // analytics-browser lite CDN bundle
    name: '@amplitude/analytics-browser/lite (gzipped CDN bundle)',
    path: './packages/analytics-browser/lib/scripts/amplitude-lite-min.js.gz',
    // NOTE TO CONTRIBUTORS:
    // This bundle is meant to be a lightweight version of analytics-browser
    // that doesn't include autocapture ootb. If the bundle size went up,
    // please make sure you know why it went up before increasing the limit
    // and make sure there aren't any unexpected dependencies or features.
    limit: '23kb',
    brotli: false,
    ...fileOnly,
  },
]

module.exports = limits;
