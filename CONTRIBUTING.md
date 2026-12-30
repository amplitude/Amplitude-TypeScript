# Contributing to the Amplitude-TypeScript

🎉 Thanks for your interest in contributing! 🎉

## Getting Started

### Create a new issue

If find issues while using this library or just reading through it, look to see if an issue has been created. If no issues are related, feel free to open a new one using the template.

### Solve an issue

If you find any existing issues that you are interested in fixing, you are welcome to open a PR and we will gladly review your changes.

### Making Changes

#### Setup locally

Getting setup is quick and easy. Follow the steps below to get your your dev environment up.

1. Fork GitHub repo
2. Install dependencies
3. Build packages

```
$ git clone <HTTPS_OR_GIT_URL>
$ pnpm install
$ pnpm build
```

This repo contains mutliple major versions of all packages. For contributions to version `1.x`, create a branch off `v1.x`. For contributions to the `2.x` (latest) version, create a branch off `main`. Refer to the table below for more infomation about the release status of each package.

|Package|Version|Status|Dev Branch|
|-|-|-|-|
|Browser SDK|
|`@amplitude/analytics-browser`|V2|Beta|`main`|
|`@amplitude/analytics-browser`|V1|Current|`v1.x`|
|`@amplitude/marketing-analytics-browser`|V1|Current|`v1.x`|
|Node SDK|
|`@amplitude/analytics-node`|V2|Unreleased|`main`|
|`@amplitude/analytics-node`|V1|Current|`v1.x`|
|ReactNative SDK|
|`@amplitude/analytics-react-native`|V2|Unreleased|`main`|
|`@amplitude/analytics-react-native`|V1|Current|`v1.x`|

#### Test your changes

Building quality software is one of our top priorities. We recommend getting your changes tested using manual and automated practices.

```
$ pnpm build
$ pnpm test
```

When writing commit message, follow [PR Commit Title Conventions](#PR-Commit-Title-Conventions) for the format. A git hook will also run to verify that the format is followed.

#### Unused Dependencies

Dependencies that are declared in a `package.json` but never used by that package are reported by [knip](https://knip.dev):

```
$ pnpm lint:deps
```

This runs on every PR as the "Check Unused Dependencies" job. If it fails, either drop the dependency from the `package.json` it names, or — if the dependency really is used in a way a static check cannot see — add it to `knip.config.js` with a comment explaining why.

That escape hatch exists because a few dependencies in this repo are genuinely used without being imported: `tslib` is injected by `"importHelpers": true`, the rollup plugins are imported by the shared config in `scripts/build/` but must resolve from each package's own `node_modules`, and a handful are named as string literals in build configs. Prefer removing a dependency over ignoring it.

#### Deprecated Packages

The following packages are deprecated and **should not be added as dependencies** in new code:

- `@amplitude/analytics-types`
- `@amplitude/analytics-client-common`
- `@amplitude/analytics-remote-config`

**Replacements:**
- For `@amplitude/analytics-types` and `@amplitude/analytics-client-common`: Use `@amplitude/analytics-core` instead
- For `@amplitude/analytics-remote-config`: Use the new remote config client in `@amplitude/analytics-core` instead

These packages remain in the codebase for backward compatibility with existing code, but new dependencies on them are blocked by CI checks. If your PR fails the "Check Deprecated Packages" CI job, update your `package.json` to use the appropriate replacement from `@amplitude/analytics-core`.

#### Open a PR

Once you are finished with your changes and feel good about the proposed changes, create a pull request. A team member will assist in getting them reviewed. We are excited to work with you on this.

For contributions to version `1.x`, open a pull request against `v1.x`. For contributions to the `2.x` (latest) version, open a pull request against `main`.

#### Merge

For branches using the merge queue, configure these three required checks.

- **Nx CI result** requires the entire Node build, test and lint matrix plus the deprecated package, unused dependency and size checks. These run again on the combined queue commit. The queue measures bundle sizes against `.size-limit.js` without posting a PR comment.
- **Check PR for semantic title** validates the individual PR title, including edits. It skips merge groups.
- **`semgrep-cloud-platform/scan`** comes from Semgrep Managed Scans on PRs. On merge groups only, a GitHub Actions placeholder reports the same check name without running a second scan.

Select **GitHub Actions** as the source for the first two checks. For `semgrep-cloud-platform/scan`, select **Any source** as described in [Semgrep’s merge queue guidance](https://docs.semgrep.dev/kb/semgrep-appsec-platform/no-runs-in-github-merge-queues#keep-semgrep-required-without-blocking-merge-queues). GitHub then accepts that check name from any publisher. Keep the placeholder restricted to `merge_group` so only Semgrep reports the check on PRs.

After approval, merge the PR to the appropriate release branch. Merging alone does not publish a package; a maintainer must run the appropriate publishing workflow below.

#### Publishing NPM package for the first time

Because the workflow uses Trusted Publishing, a new package can't be published from the publish workflow on the first try. 

To publish a package for the first time (administrators only):
1. run `pnpm install` from the root
2. run `pnpm deploy:publish:bootstrap` and enter the full npm package name (e.g. `@amplitude/my-new-package`) when prompted. The script publishes an empty package (package.json only); this requires you to be logged into an NPM admin account with 2FA enabled.
3. navigate to the NPM homepage of the new package
4. open "Settings" and configure it to use Trusted Publishing
5. copy the same configuration used in [analytics browser](https://www.npmjs.com/package/@amplitude/analytics-browser/access). **case sensitive**
6. now that it's in NPM and Trusted Publishing is enabled, this package can now be published from workflows

#### Publishing SDK packages

For a normal stable SDK release, open **GitHub Actions → Publish v2.x → Run workflow**, select `main` (or the intended `hotfix/*` branch), explicitly select `releaseType: release`, leave the optional `branch` input empty, and leave `skipLernaVersion` unchecked. The default release type is `dry-run`, so check this input before dispatching. The workflow requires repository write/admin permission and the configured release environments and credentials.

This workflow validates, versions, and publishes SDK packages. The first-time bootstrap procedure above is only for a package name that does not yet exist on npm. Do not use it for a new version of an existing package.

##### S3 release uploads

All package S3 publish commands call `scripts/publish/upload-to-s3.js` from the
package directory. Its package-specific configuration selects artifact files and
versioned keys; Replay and GTM artifacts are required, while absent generic
bundles/maps are skipped. GTM uses the sibling Browser package version and honors
`DRY_RUN`. When adding artifacts, update both `upload-to-s3.js` and
`check-cdn-assets.js` to use the same files and keys.

Before stable and prerelease publishing, the dispatcher checks the public CDN for assets belonging to
versions still missing from npm, including on recovery runs. Any existing asset
blocks publication even when its SHA-256 matches. Investigate the earlier upload
and compare the logged hashes before retrying. The CDN returns S3 403 responses
for missing keys, so the check verifies a known public bundle is readable before
accepting those responses as misses.

Dry runs check all built assets and report failures as GitHub Actions warnings
without blocking the preview. To run that comparison locally after building, run `node scripts/publish/check-cdn-assets.js --all`.
This skips npm lookups and checks the current checkout's assets against the CDN.
It compares SHA-256 hashes of decompressed JavaScript and compares source maps as
JSON. Missing keys are logged and changes confined to `mappings` produce a warning.
Other content differences, decoding failures and lookup errors exit nonzero.
Release checks still compare the original bytes and block any existing key.

The uploader uses the scoped `gha-amplitude-typescript-role`. Versioned
artifacts use conditional PUT (`If-None-Match: *`): a 412 response means the key
already exists and is skipped for recovery runs, without verifying its contents.
Other upload failures fail the publisher and release. Uploads do not need
`HeadObject`/`GetObject` or ACL permissions; public reads depend on bucket policy.

Replay ESM uploads are prepared by `scripts/publish/esm-cdn.js`: the complete
module graph uses package- and version-prefixed chunk names, and relative imports
point to the uploaded `.js.gz` keys. The IIFE bundle is uploaded unchanged.

The uploader retains the legacy mutable-key allowlist for
`console-plugin-min.js.gz`, `rrweb-record-min.js.gz`, and `targeting-min.js.gz`,
aligned with the release IAM policy. New Replay uploads use versioned keys only.

Before the next production publish, coordinate with Platform to confirm the IAM
role and bucket policy are deployed and validate the approved v2 `main` release
path. The role currently trusts only `Publish v2.x` on `main` in `npm-release`;
`v1.x` and `hotfix/*` need separate agreement on workflow trust, allowed artifact
paths, and branch/environment protections before using it. Merging uploader
changes does not establish that these infrastructure prerequisites are ready.

#### Recovering a partial `publish-v2` workflow run

Use this only when a previous `Publish v2.x` workflow run already created the release version and partially published packages to npm, but the workflow failed before all packages finished publishing.

To recover from that state:

1. Open the `Publish v2.x` workflow in GitHub Actions.
2. Click `Run workflow`.
3. Select the same `releaseType` that the failed run used.
4. Select the same branch that the failed run used, if applicable.
5. Enable the `skipLernaVersion` checkbox.
6. Run the workflow again.

When `skipLernaVersion` is enabled, the workflow skips the `lerna version` step for `release` and `prerelease` runs and skips the E2E test step. This lets the workflow continue to the publish step without trying to create a second release version.

Do not use `skipLernaVersion` for a normal release. It is only intended for recovery after a partial `publish-v2` run.

## Practices

### PR Commit Title Conventions

PR titles should follow [conventional commit standards](https://www.conventionalcommits.org/en/v1.0.0/). This helps automate the release process.

#### Commit Types

- **Special Case**: Any commit with `BREAKING CHANGES` in the body: Creates major release
- `feat(<optional scope>)`: New features (minimum minor release)
- `fix(<optional scope>)`: Bug fixes (minimum patch release)
- `perf(<optional scope>)`: Performance improvement
- `docs(<optional scope>)`: Documentation updates
- `test(<optional scope>)`: Test updates
- `refactor(<optional scope>)`: Code change that neither fixes a bug nor adds a feature
- `style(<optional scope>)`: Code style changes (e.g. formatting, commas, semi-colons)
- `build(<optional scope>)`: Changes that affect the build system or external dependencies (e.g. pnpm, Npm)
- `ci(<optional scope>)`: Changes to our CI configuration files and scripts
- `chore(<optional scope>)`: Other changes that don't modify src or test files
- `revert(<optional scope>)`: Revert commit
