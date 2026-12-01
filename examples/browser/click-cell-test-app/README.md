# Click cell test app

A minimal Browser SDK page for checking the `[Amplitude] Element Click Cell`, `... Cell Min Size` and `... Cell Max Per Axis` properties on `[Amplitude] Element Clicked` events (HM-39). It initializes the SDK with `autocapture.elementInteractions` on and `fetchRemoteConfig: true`, shows green click targets of many sizes, and lists every outgoing event in a side panel (payload, plus a table of the three properties; the page also logs each event to the console and shows the remote config response and upload status codes). A keyboard click (Enter) shows the properties as `absent`; that is expected.

It is standalone (not part of the pnpm workspace) and uses `npm`.

## Configuration

Nothing secret is committed. Provide these as environment variables, in a git-ignored `.env` in this folder (see `.env.example`), or as cloud agent secrets:

| Variable | Meaning |
|---|---|
| `AMPLITUDE_API_KEY` | API key of the Amplitude project to send to (required) |
| `AMPLITUDE_SERVER_ZONE` | `US` (default) or `EU` |
| `PORT` | dev server port, default `5180` |
| `AMPLITUDE_SDK_LOCAL_PATH` | local mode only: `packages/analytics-browser` of a built checkout; default is this repository's |

Query parameters on the page override the first two (`?apiKey=...&serverZone=EU`), and `?clickCell=<json>` sets a local `autocapture.elementInteractions.clickCell` (for example `?clickCell={"enabled":true,"minCellSizePx":32}`). Without `clickCell`, the option is left unset, so defaults or remote config decide.

## Choosing the SDK: `sdk-version.txt`

The whole choice is the single line in `sdk-version.txt` (currently the HM-39 pre-release):

- a published version, for example `2.51.0-cursorhm-39-click-cell-9eb2.0` (the HM-39 pre-release, npm tag `cursorhm-39-click-cell-9eb2`), installs `@amplitude/analytics-browser@<version>` from npm;
- `local` uses the monorepo build instead. That checkout must be on `cursor/hm-39-click-cell-9eb2` (or contain the change) and built with `pnpm install && pnpm build` at the repository root. To use another checkout, set `AMPLITUDE_SDK_LOCAL_PATH`.

After changing the line, re-run `npm run setup`. The page's first table row shows which SDK is in use (`npm @amplitude/analytics-browser@<version>` or `local build ...`); check it before testing.

## Run locally

```bash
cd examples/browser/click-cell-test-app
export AMPLITUDE_API_KEY=...        # or put it in .env
export AMPLITUDE_SERVER_ZONE=US     # or EU
npm run setup
npm start                           # http://localhost:5180
```

## Run in a cloud agent VM

Same commands. The dev server listens on all interfaces and accepts any host, so a forwarded port or the VM's browser works. Supply the key as a secret environment variable (`AMPLITUDE_API_KEY`, `AMPLITUDE_SERVER_ZONE`) and never commit a `.env`. In local mode the repository must be built first (`pnpm install && pnpm build` at the root); with a published version nothing else is needed.

## Headless check (no API key needed)

`npm run verify` drives headless Chromium against the running dev server with remote config and the upload endpoint mocked, clicks the 24x24, 100x40, 300x200 and 700x400 targets near their bottom-right corner plus an Enter key click, and prints the properties seen on the events and in the upload requests. First time: `npx playwright install chromium`.

```bash
npm run verify                                                          # defaults
npm run verify -- '{"enabled":true,"minCellSizePx":32,"maxCellsPerAxis":3}'   # remote clickCell
npm run verify -- '{"enabled":false}'                                   # remote disabled: no properties
```

Expected with defaults: `1x1:0,0` for 24x24 and 100x40 clicked at the corner, `4x3:3,2` for 300x200, `10x6:9,5` for 700x400, each with min size 64 and max per axis 10, and no properties on the keyboard click.
