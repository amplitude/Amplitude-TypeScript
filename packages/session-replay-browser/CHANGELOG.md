# Change Log

All notable changes to this project will be documented in this file.
See [Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [1.56.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.56.0...@amplitude/session-replay-browser@1.56.1) (2026-12-23)

**Note:** Version bump only for package @amplitude/session-replay-browser





# [1.56.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.55.6...@amplitude/session-replay-browser@1.56.0) (2026-12-21)


### Bug Fixes

* **session-replay:** apply privacy settings consistently during capture and recovery ([#2270](https://github.com/amplitude/Amplitude-TypeScript/issues/2270)) ([2940540](https://github.com/amplitude/Amplitude-TypeScript/commit/2940540981a0c1b97a5d636f3f9d0777b987b02b))


### Features

* **session-replay-browser:** add origin options for cross-origin iframe recording ([#2271](https://github.com/amplitude/Amplitude-TypeScript/issues/2271)) ([7aa1a20](https://github.com/amplitude/Amplitude-TypeScript/commit/7aa1a207b4b0a059408e32443511419af944c452))





## [1.55.6](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.55.5...@amplitude/session-replay-browser@1.55.6) (2026-12-14)

**Note:** Version bump only for package @amplitude/session-replay-browser





## [1.55.5](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.55.2...@amplitude/session-replay-browser@1.55.5) (2026-12-12)


### Bug Fixes

* **session-replay-browser:** respect the shared keepalive budget so uploads aren't dropped ([#2226](https://github.com/amplitude/Amplitude-TypeScript/issues/2226)) ([6a1805c](https://github.com/amplitude/Amplitude-TypeScript/commit/6a1805c49be0ce0b354d76fd3081526e78542c3e))





## [1.55.4](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.55.2...@amplitude/session-replay-browser@1.55.4) (2026-12-10)

**Note:** Version bump only for package @amplitude/session-replay-browser





## [1.55.3](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.55.2...@amplitude/session-replay-browser@1.55.3) (2026-12-09)

**Note:** Version bump only for package @amplitude/session-replay-browser





## [1.55.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.55.1...@amplitude/session-replay-browser@1.55.2) (2026-12-04)


### Bug Fixes

* **session-replay-browser:** don't record or upload under an expired Analytics session ([#2217](https://github.com/amplitude/Amplitude-TypeScript/issues/2217)) ([7c42672](https://github.com/amplitude/Amplitude-TypeScript/commit/7c42672b1f016dd8be9792418dc27479576dcd62))
* **session-replay-browser:** keep batches whose retries ran out on transient failures ([#2216](https://github.com/amplitude/Amplitude-TypeScript/issues/2216)) ([470a590](https://github.com/amplitude/Amplitude-TypeScript/commit/470a5904ad90ae871e5f80ff46ac6a3e536ee7b2))





## [1.55.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.55.0...@amplitude/session-replay-browser@1.55.1) (2026-12-02)


### Bug Fixes

* **session-replay-browser:** ignore stale cached remote config and cache late fetch results ([#2209](https://github.com/amplitude/Amplitude-TypeScript/issues/2209)) ([43d57d1](https://github.com/amplitude/Amplitude-TypeScript/commit/43d57d13e08cee9a88a7ba494d0f581d40c4e730))





# [1.55.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.54.2...@amplitude/session-replay-browser@1.55.0) (2026-12-01)


### Bug Fixes

* **session-replay-browser:** stop the running recorder when the new session is not recorded ([#2205](https://github.com/amplitude/Amplitude-TypeScript/issues/2205)) ([013ffcb](https://github.com/amplitude/Amplitude-TypeScript/commit/013ffcb0f6903de79dffc397f9303afd7f320770))


### Features

* **browser:** support shared custom HTTP clients ([#2207](https://github.com/amplitude/Amplitude-TypeScript/issues/2207)) ([3b775b3](https://github.com/amplitude/Amplitude-TypeScript/commit/3b775b3bc246ca32db8cd3dfa30d46fb16863110))
* normalize HTTPClient.send to fetch parameters ([#2213](https://github.com/amplitude/Amplitude-TypeScript/issues/2213)) ([2f8d863](https://github.com/amplitude/Amplitude-TypeScript/commit/2f8d863b34402af3bf669681fa82783186d00adf))





## [1.54.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.54.1...@amplitude/session-replay-browser@1.54.2) (2026-11-25)

**Note:** Version bump only for package @amplitude/session-replay-browser





## [1.54.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.54.0...@amplitude/session-replay-browser@1.54.1) (2026-11-25)

**Note:** Version bump only for package @amplitude/session-replay-browser





# [1.54.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.53.2...@amplitude/session-replay-browser@1.54.0) (2026-11-25)


### Bug Fixes

* **session-replay-browser:** publish a loadable ESM CDN bundle ([#2185](https://github.com/amplitude/Amplitude-TypeScript/issues/2185)) ([e0ba1fb](https://github.com/amplitude/Amplitude-TypeScript/commit/e0ba1fb9b3b0d87f7fa3e38422a5ab637c056bfe))


### Features

* **session-replay:** support local maskTextFn and maskInputFn in privacyConfig ([#2200](https://github.com/amplitude/Amplitude-TypeScript/issues/2200)) ([aea8485](https://github.com/amplitude/Amplitude-TypeScript/commit/aea8485c537b4a5820202ab574c6743b63a808a2))





## [1.53.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.53.1...@amplitude/session-replay-browser@1.53.2) (2026-11-24)


### Bug Fixes

* **publish:** support scoped S3 release role (SDKW-85) ([#2196](https://github.com/amplitude/Amplitude-TypeScript/issues/2196)) ([804158a](https://github.com/amplitude/Amplitude-TypeScript/commit/804158a20a66ba2eb9b02f7a09078e84f6d64375))
* **session-replay-browser:** ignore same-origin iframe windows in URL tracking ([#2202](https://github.com/amplitude/Amplitude-TypeScript/issues/2202)) ([84a5cca](https://github.com/amplitude/Amplitude-TypeScript/commit/84a5cca766ba73c721dfd324c68795205bae74c5))
* **session-replay-browser:** start min session duration clock when recording starts ([#2197](https://github.com/amplitude/Amplitude-TypeScript/issues/2197)) ([17287b1](https://github.com/amplitude/Amplitude-TypeScript/commit/17287b1ecd74ddd9281872f3fd674031c3bf1ac2))





## [1.53.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.53.0...@amplitude/session-replay-browser@1.53.1) (2026-11-23)


### Bug Fixes

* **session-replay-browser:** keep batches split off below min session duration ([#2194](https://github.com/amplitude/Amplitude-TypeScript/issues/2194)) ([e086d65](https://github.com/amplitude/Amplitude-TypeScript/commit/e086d657c6061d90bd37b9a4b65578a86aaf6725))





# [1.53.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.52.0...@amplitude/session-replay-browser@1.53.0) (2026-11-19)


### Features

* **amp-semantic:** mirror replay URL observations ([#2151](https://github.com/amplitude/Amplitude-TypeScript/issues/2151)) ([2074e24](https://github.com/amplitude/Amplitude-TypeScript/commit/2074e247724a76868c96c2ff3692102c5d4d3251))





# [1.52.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.51.8...@amplitude/session-replay-browser@1.52.0) (2026-11-16)


### Bug Fixes

* **session-replay-browser:** guard cross-origin addEventListener read in window focus tracking ([#2182](https://github.com/amplitude/Amplitude-TypeScript/issues/2182)) ([1bf447b](https://github.com/amplitude/Amplitude-TypeScript/commit/1bf447ba9252e045c7b17f2215a11e75d5914ff8))


### Features

* **amp-semantic:** add visibility recorder ([#2128](https://github.com/amplitude/Amplitude-TypeScript/issues/2128)) ([5b445aa](https://github.com/amplitude/Amplitude-TypeScript/commit/5b445aa4e143e30f47cc90ff85e15ebed09ac44b))
* **session-replay:** integrate semantic context capture ([#2127](https://github.com/amplitude/Amplitude-TypeScript/issues/2127)) ([50f601b](https://github.com/amplitude/Amplitude-TypeScript/commit/50f601bcecf910d4102f8f235dc447697a81d386))





## [1.51.8](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.51.7...@amplitude/session-replay-browser@1.51.8) (2026-11-06)


### Bug Fixes

* **session-replay-browser:** make debug config structured-cloneable for cross-origin iframes ([#2107](https://github.com/amplitude/Amplitude-TypeScript/issues/2107)) ([3182125](https://github.com/amplitude/Amplitude-TypeScript/commit/318212523d4de8d94f04ab2a8d7d9a4054bf7a1e))
* **session-replay-browser:** refresh the replay baseline on tab switch ([#2099](https://github.com/amplitude/Amplitude-TypeScript/issues/2099)) ([c325c01](https://github.com/amplitude/Amplitude-TypeScript/commit/c325c01fdd86800994f324f8b2ce1ea07f7b977a))
* **session-replay-browser:** refresh the replay baseline on tab switch ([#2123](https://github.com/amplitude/Amplitude-TypeScript/issues/2123)) ([0aaecc3](https://github.com/amplitude/Amplitude-TypeScript/commit/0aaecc314fd28e1713c6a317ee773302850a0630))





## [1.51.7](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.51.5...@amplitude/session-replay-browser@1.51.7) (2026-10-30)


### Bug Fixes

* **session-replay:** upgrade rrweb to 2.1.5 ([#2084](https://github.com/amplitude/Amplitude-TypeScript/issues/2084)) ([491914d](https://github.com/amplitude/Amplitude-TypeScript/commit/491914d6922be10b8a3f7117b8271314265a6c8e))





## [1.51.6](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.51.5...@amplitude/session-replay-browser@1.51.6) (2026-10-22)


### Bug Fixes

* **session-replay:** upgrade `@amplitude/rrweb-*` to 2.1.5 ([SRC-125](https://linear.app/amplitude/issue/SRC-125/upgrade-session-replay-sdks-to-consume-amplituderrweb-215))





## [1.51.5](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.51.4...@amplitude/session-replay-browser@1.51.5) (2026-10-20)

**Note:** Version bump only for package @amplitude/session-replay-browser





## [1.51.4](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.51.3...@amplitude/session-replay-browser@1.51.4) (2026-10-15)

**Note:** Version bump only for package @amplitude/session-replay-browser





## [1.51.3](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.51.2...@amplitude/session-replay-browser@1.51.3) (2026-10-09)

**Note:** Version bump only for package @amplitude/session-replay-browser





## [1.51.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.51.1...@amplitude/session-replay-browser@1.51.2) (2026-10-08)

**Note:** Version bump only for package @amplitude/session-replay-browser





## [1.51.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.51.0...@amplitude/session-replay-browser@1.51.1) (2026-10-07)


### Performance Improvements

* **session-replay-browser:** cache buffered event byte size ([#2028](https://github.com/amplitude/Amplitude-TypeScript/issues/2028)) ([3b84ad5](https://github.com/amplitude/Amplitude-TypeScript/commit/3b84ad5221a75242a86e450619b27620028bcf42))





# [1.51.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.50.4...@amplitude/session-replay-browser@1.51.0) (2026-09-29)


### Features

* **session-replay:** share DOM privacy policy across recorders ([#1997](https://github.com/amplitude/Amplitude-TypeScript/issues/1997)) ([c13c821](https://github.com/amplitude/Amplitude-TypeScript/commit/c13c821114e3586b795ecde40eb6ad02702a084f))





## [1.50.4](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.50.3...@amplitude/session-replay-browser@1.50.4) (2026-09-25)

**Note:** Version bump only for package @amplitude/session-replay-browser





## [1.50.3](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.50.2...@amplitude/session-replay-browser@1.50.3) (2026-09-23)

**Note:** Version bump only for package @amplitude/session-replay-browser





## [1.50.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.50.1...@amplitude/session-replay-browser@1.50.2) (2026-09-21)

**Note:** Version bump only for package @amplitude/session-replay-browser





## [1.50.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.50.0...@amplitude/session-replay-browser@1.50.1) (2026-09-16)

**Note:** Version bump only for package @amplitude/session-replay-browser





# [1.50.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.49.0...@amplitude/session-replay-browser@1.50.0) (2026-08-31)


### Features

* inline images config ([#1963](https://github.com/amplitude/Amplitude-TypeScript/issues/1963)) ([aaa53ae](https://github.com/amplitude/Amplitude-TypeScript/commit/aaa53ae6ff89b5cb3b4c6a1cd255aa784076b7fc))





# [1.49.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.48.3...@amplitude/session-replay-browser@1.49.0) (2026-08-27)


### Features

* **session-replay-browser:** expose start and stop recording APIs ([#1949](https://github.com/amplitude/Amplitude-TypeScript/issues/1949)) ([3ac99c3](https://github.com/amplitude/Amplitude-TypeScript/commit/3ac99c36282d2e6403a053019a6d8b593ef87617))





## [1.48.3](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.48.2...@amplitude/session-replay-browser@1.48.3) (2026-08-24)

**Note:** Version bump only for package @amplitude/session-replay-browser





## [1.48.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.48.1...@amplitude/session-replay-browser@1.48.2) (2026-08-12)


### Bug Fixes

* **deps:** remediate Semgrep supply chain findings ([#1921](https://github.com/amplitude/Amplitude-TypeScript/issues/1921)) ([e131df0](https://github.com/amplitude/Amplitude-TypeScript/commit/e131df0b414933418e4c7159f1bfbdacc633a7d9))





## [1.48.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.48.0...@amplitude/session-replay-browser@1.48.1) (2026-07-28)

**Note:** Version bump only for package @amplitude/session-replay-browser





# [1.48.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.47.5...@amplitude/session-replay-browser@1.48.0) (2026-07-22)


### Features

* **session-replay-browser:** apply body masking rules in SR network logging ([#1896](https://github.com/amplitude/Amplitude-TypeScript/issues/1896)) ([66dfd6c](https://github.com/amplitude/Amplitude-TypeScript/commit/66dfd6c6de4ca97f646cb1964b262ac172f1437d))





## [1.47.5](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.47.4...@amplitude/session-replay-browser@1.47.5) (2026-07-20)

**Note:** Version bump only for package @amplitude/session-replay-browser





## [1.47.4](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.47.3...@amplitude/session-replay-browser@1.47.4) (2026-07-17)

**Note:** Version bump only for package @amplitude/session-replay-browser





## [1.47.3](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.47.2...@amplitude/session-replay-browser@1.47.3) (2026-07-14)

**Note:** Version bump only for package @amplitude/session-replay-browser





## [1.47.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.47.1...@amplitude/session-replay-browser@1.47.2) (2026-07-13)

**Note:** Version bump only for package @amplitude/session-replay-browser





## [1.47.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.47.0...@amplitude/session-replay-browser@1.47.1) (2026-07-09)

**Note:** Version bump only for package @amplitude/session-replay-browser





# [1.47.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.46.2...@amplitude/session-replay-browser@1.47.0) (2026-06-30)


### Features

* **session-replay-browser:** custom transport hooks for authenticated proxies (SR-4497) ([#1862](https://github.com/amplitude/Amplitude-TypeScript/issues/1862)) ([5c4d1d7](https://github.com/amplitude/Amplitude-TypeScript/commit/5c4d1d7ec4adc145d0cba76af2f8adc070cdf9ce))





## [1.46.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.46.1...@amplitude/session-replay-browser@1.46.2) (2026-06-25)

**Note:** Version bump only for package @amplitude/session-replay-browser





## [1.46.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.46.0...@amplitude/session-replay-browser@1.46.1) (2026-06-22)


### Bug Fixes

* **session-replay:** no-op setSessionId when session id unchanged ([#1830](https://github.com/amplitude/Amplitude-TypeScript/issues/1830)) ([da465a4](https://github.com/amplitude/Amplitude-TypeScript/commit/da465a48bdda0a399d3976362c73d38a7851c444))





# [1.46.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.45.0...@amplitude/session-replay-browser@1.46.0) (2026-06-13)


### Features

* SR-4646 default SR perf/reliability knobs to validated amp-on-amp values [session-replay-browser] ([#1829](https://github.com/amplitude/Amplitude-TypeScript/issues/1829)) ([78b61fe](https://github.com/amplitude/Amplitude-TypeScript/commit/78b61fe208efefdaeb5cf82ffe8543c8346b08eb))





# [1.45.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.44.2...@amplitude/session-replay-browser@1.45.0) (2026-06-12)


### Bug Fixes

* **session-replay-browser:** add request timeout/AbortController to send path ([#1808](https://github.com/amplitude/Amplitude-TypeScript/issues/1808)) ([1f9311e](https://github.com/amplitude/Amplitude-TypeScript/commit/1f9311e09d79a9172e35fb00911b384e5a7ed158))
* **session-replay-browser:** coalesce style attribute mutations when mergeMutations is enabled ([#1798](https://github.com/amplitude/Amplitude-TypeScript/issues/1798)) ([36e16e2](https://github.com/amplitude/Amplitude-TypeScript/commit/36e16e2acfd4822b476ea130ce86587c423dc611))
* **session-replay-browser:** restore 2 MB MAX_EVENT_LIST_SIZE default ([#1814](https://github.com/amplitude/Amplitude-TypeScript/issues/1814)) ([d7a949d](https://github.com/amplitude/Amplitude-TypeScript/commit/d7a949d3bc6dd99600b9566e863a3ec9630510c4))


### Features

* **session-replay-browser:** add eagerFullSnapshotSend, captureFullSnapshotOnFocus, and max event size config options ([#1806](https://github.com/amplitude/Amplitude-TypeScript/issues/1806)) ([639f911](https://github.com/amplitude/Amplitude-TypeScript/commit/639f911ed840c0ff370b5e0af278bb79e02e3ac5))
* **session-replay-browser:** coalesce persisted-sequence page-load backlog drain ([#1807](https://github.com/amplitude/Amplitude-TypeScript/issues/1807)) ([531ff51](https://github.com/amplitude/Amplitude-TypeScript/commit/531ff5117d9aff119ca8e2fac5adb005ce5a9448))





## [1.44.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.44.1...@amplitude/session-replay-browser@1.44.2) (2026-06-11)

**Note:** Version bump only for package @amplitude/session-replay-browser





## [1.44.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.44.0...@amplitude/session-replay-browser@1.44.1) (2026-06-05)


### Bug Fixes

* **session-replay:** add compression enabled config ([#1786](https://github.com/amplitude/Amplitude-TypeScript/issues/1786)) ([96ca226](https://github.com/amplitude/Amplitude-TypeScript/commit/96ca2265cb44db3e92ba32ac918ce8a5b7c7afc7))





# [1.44.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.43.0...@amplitude/session-replay-browser@1.44.0) (2026-05-21)


### Bug Fixes

* **session-replay-browser:** drop empty batches at the store layer (SR-4284) ([#1742](https://github.com/amplitude/Amplitude-TypeScript/issues/1742)) ([302a08f](https://github.com/amplitude/Amplitude-TypeScript/commit/302a08f143a707543e510df90c475475e4181f1d))
* **session-replay-browser:** merge queued sends after throttle pause (SR-4286) ([#1743](https://github.com/amplitude/Amplitude-TypeScript/issues/1743)) ([0cdd90a](https://github.com/amplitude/Amplitude-TypeScript/commit/0cdd90ae0810f592b7e50bcef04f6eb5c5e297b1))


### Features

* **session-replay-browser:** add flushIntervalConfig to tune rrweb event-split cadence ([#1744](https://github.com/amplitude/Amplitude-TypeScript/issues/1744)) ([c242dc3](https://github.com/amplitude/Amplitude-TypeScript/commit/c242dc3b965423cf2c2e4c23b5dfe11117b86c3d))





# [1.43.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.42.3...@amplitude/session-replay-browser@1.43.0) (2026-05-14)


### Bug Fixes

* **session-replay-browser:** light mask level leaves text visible under urlMaskLevels (SR-3176 follow-up) ([#1752](https://github.com/amplitude/Amplitude-TypeScript/issues/1752)) ([5d449c9](https://github.com/amplitude/Amplitude-TypeScript/commit/5d449c9f6f58e33da31b9df6a9fdea28deefb81c))


### Features

* **session-replay:** enforce min_session_duration_ms from remote config ([#1725](https://github.com/amplitude/Amplitude-TypeScript/issues/1725)) ([317bbfd](https://github.com/amplitude/Amplitude-TypeScript/commit/317bbfdf2fff3bf1321ea3f6dac34dfd328cc09d))





## [1.42.3](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.42.2...@amplitude/session-replay-browser@1.42.3) (2026-05-11)


### Bug Fixes

* **session-replay-browser:** wait for remote config to avoid stale cache race (SR-4234) ([#1739](https://github.com/amplitude/Amplitude-TypeScript/issues/1739)) ([cf8f806](https://github.com/amplitude/Amplitude-TypeScript/commit/cf8f8067bdee16951ade4501e0d89b98881df75f))





## [1.42.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.42.1...@amplitude/session-replay-browser@1.42.2) (2026-05-08)


### Bug Fixes

* **session-replay-browser:** honor X-Session-Replay-Event-Skipped server back-pressure (SR-4280) ([#1741](https://github.com/amplitude/Amplitude-TypeScript/issues/1741)) ([1ef7bc8](https://github.com/amplitude/Amplitude-TypeScript/commit/1ef7bc889d69f24c4b5690164b72d88b12a88303))





## [1.42.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.42.0...@amplitude/session-replay-browser@1.42.1) (2026-05-07)


### Bug Fixes

* **session-replay-browser:** add fullSnapshotIntervalMs and flush queue on page unload (SR-3324) ([#1681](https://github.com/amplitude/Amplitude-TypeScript/issues/1681)) ([463ba0f](https://github.com/amplitude/Amplitude-TypeScript/commit/463ba0f72064bbc7265151a112874014f78318ab))
* **session-replay-browser:** prevent 413 PAYLOAD_TOO_LARGE errors from losing event data ([#1703](https://github.com/amplitude/Amplitude-TypeScript/issues/1703)) ([52354c1](https://github.com/amplitude/Amplitude-TypeScript/commit/52354c1d5497637f34eb35110cb76600b4e6d147))
* **session-replay-browser:** reduce snapshot size and handle 413s ([#1685](https://github.com/amplitude/Amplitude-TypeScript/issues/1685)) ([36db705](https://github.com/amplitude/Amplitude-TypeScript/commit/36db705d3b4b648aeab09c9e4dc89cf6b8dbf64b))
* **session-replay-browser:** wire amp-unmask as default unmaskSelector (SR-2945) ([#1650](https://github.com/amplitude/Amplitude-TypeScript/issues/1650)) ([7a43014](https://github.com/amplitude/Amplitude-TypeScript/commit/7a430146c019044a9dcabe89d8b6865817efc53e))





# [1.42.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.41.0...@amplitude/session-replay-browser@1.42.0) (2026-05-06)


### Bug Fixes

* **session-replay-browser:** buffer emit events when eventCompressor not yet ready ([#1706](https://github.com/amplitude/Amplitude-TypeScript/issues/1706)) ([fa4d38b](https://github.com/amplitude/Amplitude-TypeScript/commit/fa4d38b1f05c5ae7051cd74869a99495b38a094b))


### Features

* **session-replay-browser:** default storeType to memory (SR-3878 experiment) ([#1704](https://github.com/amplitude/Amplitude-TypeScript/issues/1704)) ([a893023](https://github.com/amplitude/Amplitude-TypeScript/commit/a8930230a7822fb2ae1fb5150d98f9c150a617bb))





# [1.41.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.40.0...@amplitude/session-replay-browser@1.41.0) (2026-05-05)


### Bug Fixes

* **session-replay:** multi-tab IDB correctness, hang protection, memory fallback ([#1705](https://github.com/amplitude/Amplitude-TypeScript/issues/1705)) ([4133398](https://github.com/amplitude/Amplitude-TypeScript/commit/413339817b7c377f3a68c15243a09a99eaf46f0d))


### Features

* **session-replay-browser:** cross-origin iframe recording (SR-4094) ([#1715](https://github.com/amplitude/Amplitude-TypeScript/issues/1715)) ([26cb847](https://github.com/amplitude/Amplitude-TypeScript/commit/26cb847199014ceab5d921184af7b58f95ac7d0d))
* **session-replay:** add fetch keepalive to reduce 499 errors on page navigation ([#1729](https://github.com/amplitude/Amplitude-TypeScript/issues/1729)) ([fa5f84a](https://github.com/amplitude/Amplitude-TypeScript/commit/fa5f84af9a499e7bc12fbd5a1b8ab06ac89c2271))





# [1.40.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.39.0...@amplitude/session-replay-browser@1.40.0) (2026-05-05)


### Features

* **session-replay:** upgrade rrweb to 2.0.0-alpha.40 ([#1714](https://github.com/amplitude/Amplitude-TypeScript/issues/1714)) ([8474dd5](https://github.com/amplitude/Amplitude-TypeScript/commit/8474dd52448ddb9190f1b8b8ac96f11a371807be))





# [1.39.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.38.0...@amplitude/session-replay-browser@1.39.0) (2026-04-28)


### Features

* **session-replay-browser:** merge consecutive mutation incremental snapshots ([#1698](https://github.com/amplitude/Amplitude-TypeScript/issues/1698)) ([634ac97](https://github.com/amplitude/Amplitude-TypeScript/commit/634ac979d3b700295b43aa65fb9e70ada45ddd7d))





# [1.38.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.37.0...@amplitude/session-replay-browser@1.38.0) (2026-04-22)


### Features

* **session-replay-browser:** expose captureAdoptedStyleSheets option ([#1695](https://github.com/amplitude/Amplitude-TypeScript/issues/1695)) ([9cec47c](https://github.com/amplitude/Amplitude-TypeScript/commit/9cec47c14b6e8f9057309922e36fb4c0714f06e1))





# [1.37.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.36.2...@amplitude/session-replay-browser@1.37.0) (2026-04-21)


### Bug Fixes

* **session-replay-browser:** add in-flight guard to recordEvents() to prevent concurrent rrweb races ([#1686](https://github.com/amplitude/Amplitude-TypeScript/issues/1686)) ([7d96a75](https://github.com/amplitude/Amplitude-TypeScript/commit/7d96a752f175976cb7ecc87cff3e79c718ac46dd))
* **session-replay-browser:** restore medium mask level to mask all text (SR-3176) ([#1690](https://github.com/amplitude/Amplitude-TypeScript/issues/1690)) ([3b8a774](https://github.com/amplitude/Amplitude-TypeScript/commit/3b8a774b910cd4921153a5a6a31dc67308a6598f))
* **session-replay-browser:** retry on 408, 429, and 499 status codes (SR-3581) ([#1691](https://github.com/amplitude/Amplitude-TypeScript/issues/1691)) ([62db518](https://github.com/amplitude/Amplitude-TypeScript/commit/62db518d3515916a1fc8f4c608a858ed408791f7))
* **session-replay-browser:** use takeFullSnapshot on focus instead of full rrweb restart (SR-3531) ([#1689](https://github.com/amplitude/Amplitude-TypeScript/issues/1689)) ([48f38da](https://github.com/amplitude/Amplitude-TypeScript/commit/48f38dad155c810c85acf684bbc70e97fbe2ce82))


### Features

* **session-replay-browser:** fall back to in-memory store when IDB repeatedly fails ([#1684](https://github.com/amplitude/Amplitude-TypeScript/issues/1684)) ([a901f48](https://github.com/amplitude/Amplitude-TypeScript/commit/a901f48579ff8c7b7d0078b7b67f161d83eab314))
* **session-replay-browser:** URL-aware masking via urlMaskLevels (SR-3176) ([#1679](https://github.com/amplitude/Amplitude-TypeScript/issues/1679)) ([aebc6fa](https://github.com/amplitude/Amplitude-TypeScript/commit/aebc6fa77164011022a909c5db835de7150d9a91))





## [1.36.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.36.1...@amplitude/session-replay-browser@1.36.2) (2026-04-16)


### Bug Fixes

* **session-replay-browser:** handle IDB tx.done AbortError as debug not warn ([#1683](https://github.com/amplitude/Amplitude-TypeScript/issues/1683)) ([cd4aaed](https://github.com/amplitude/Amplitude-TypeScript/commit/cd4aaed237ad38d91b4d7491292069207aaeabeb))





## [1.36.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.36.0...@amplitude/session-replay-browser@1.36.1) (2026-04-14)

**Note:** Version bump only for package @amplitude/session-replay-browser





# [1.36.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.35.1...@amplitude/session-replay-browser@1.36.0) (2026-04-09)


### Features

* **session-replay-browser:** improve replay data delivery (SR-3115) ([#1637](https://github.com/amplitude/Amplitude-TypeScript/issues/1637)) ([21bd1c8](https://github.com/amplitude/Amplitude-TypeScript/commit/21bd1c870eea801878aea0fc4e952fe2b8908675))





## [1.35.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.35.0...@amplitude/session-replay-browser@1.35.1) (2026-04-01)

**Note:** Version bump only for package @amplitude/session-replay-browser





# [1.35.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.34.3...@amplitude/session-replay-browser@1.35.0) (2026-03-26)


### Bug Fixes

* **session-replay-browser:** read window.scrollY on page leave to capture final scroll position ([#1626](https://github.com/amplitude/Amplitude-TypeScript/issues/1626)) ([fa924a2](https://github.com/amplitude/Amplitude-TypeScript/commit/fa924a23479ce150c8239a4c94ddff7009a2e8b9))


### Features

* **session-replay-browser:** migrate sampling from Java hashCode to xxHash32 ([#1629](https://github.com/amplitude/Amplitude-TypeScript/issues/1629)) ([eb15e44](https://github.com/amplitude/Amplitude-TypeScript/commit/eb15e4466594206c27a2ff38686921016588a12b))





## [1.34.3](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.34.2...@amplitude/session-replay-browser@1.34.3) (2026-03-24)


### Bug Fixes

* **session-replay-browser:** inline targeting types to fix TS2344 for consumers ([#1627](https://github.com/amplitude/Amplitude-TypeScript/issues/1627)) ([f219575](https://github.com/amplitude/Amplitude-TypeScript/commit/f219575152ef029589345e17b6c27bc8c7f05a24))





## [1.34.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.34.1...@amplitude/session-replay-browser@1.34.2) (2026-03-23)

**Note:** Version bump only for package @amplitude/session-replay-browser





## [1.34.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.34.0...@amplitude/session-replay-browser@1.34.1) (2026-03-20)

**Note:** Version bump only for package @amplitude/session-replay-browser





# [1.34.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.33.1...@amplitude/session-replay-browser@1.34.0) (2026-03-19)


### Features

* **session-replay-browser:** implement attribute masking functionality ([#1602](https://github.com/amplitude/Amplitude-TypeScript/issues/1602)) ([ad8b8ac](https://github.com/amplitude/Amplitude-TypeScript/commit/ad8b8ac383a698ab6727b3bff8147323eef3d36e))





## [1.33.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.33.0...@amplitude/session-replay-browser@1.33.1) (2026-03-17)

**Note:** Version bump only for package @amplitude/session-replay-browser





# [1.33.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.32.2...@amplitude/session-replay-browser@1.33.0) (2026-03-16)


### Features

* **session-replay-browser:** add opt-in request and response body capture to network events ([#1582](https://github.com/amplitude/Amplitude-TypeScript/issues/1582)) ([3a67cf9](https://github.com/amplitude/Amplitude-TypeScript/commit/3a67cf91b0b07293f46405b33790bd5596d8d56d))





## [1.32.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.32.1...@amplitude/session-replay-browser@1.32.2) (2026-03-13)


### Bug Fixes

* **session-replay:** add user-property targeting for session recording ([#1593](https://github.com/amplitude/Amplitude-TypeScript/issues/1593)) ([123b4a5](https://github.com/amplitude/Amplitude-TypeScript/commit/123b4a521e6f35353c09b60f1e3ab619e06e5f3b))





## [1.32.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.32.0...@amplitude/session-replay-browser@1.32.1) (2026-03-12)


### Bug Fixes

* **session-replay:** prevent blob worker errors from surfacing as uncaught ([#1561](https://github.com/amplitude/Amplitude-TypeScript/issues/1561)) ([e55ca38](https://github.com/amplitude/Amplitude-TypeScript/commit/e55ca382e29ece3e7b5df6304d34258b460e91fe))





# [1.32.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.31.7...@amplitude/session-replay-browser@1.32.0) (2026-03-11)


### Features

* **session-replay:** enhance targeting evaluation with page URL ([#1571](https://github.com/amplitude/Amplitude-TypeScript/issues/1571)) ([509bec0](https://github.com/amplitude/Amplitude-TypeScript/commit/509bec01ccdb795c0f9dbf83a99e585c6d16ee63))





## [1.31.7](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.31.6...@amplitude/session-replay-browser@1.31.7) (2026-03-09)

**Note:** Version bump only for package @amplitude/session-replay-browser





## [1.31.6](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.31.5...@amplitude/session-replay-browser@1.31.6) (2026-03-06)


### Bug Fixes

* **session-replay:** guarantee in-order batch delivery including retries ([#1576](https://github.com/amplitude/Amplitude-TypeScript/issues/1576)) ([0afcac6](https://github.com/amplitude/Amplitude-TypeScript/commit/0afcac6cd42b999b74ba797717f7cf0d447029ef))





## [1.31.6-beta.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.31.5...@amplitude/session-replay-browser@1.31.6-beta.0) (2026-03-06)


### Bug Fixes

* **session-replay:** guarantee in-order batch delivery including retries ([#1576](https://github.com/amplitude/Amplitude-TypeScript/issues/1576)) ([0afcac6](https://github.com/amplitude/Amplitude-TypeScript/commit/0afcac6cd42b999b74ba797717f7cf0d447029ef))





## [1.31.6-in-order.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.31.5...@amplitude/session-replay-browser@1.31.6-in-order.0) (2026-03-06)


### Bug Fixes

* **session-replay:** remove dead timeout-queue code and restore 100% coverage ([aa0703c](https://github.com/amplitude/Amplitude-TypeScript/commit/aa0703c8b5da571cb32485f870ee3532d9069a02))
* **session-replay:** send batches and retries in order ([94bf37b](https://github.com/amplitude/Amplitude-TypeScript/commit/94bf37b1aa3404147089db9bc81c489a77f7544a))





## [1.31.5](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.31.4...@amplitude/session-replay-browser@1.31.5) (2026-03-05)

**Note:** Version bump only for package @amplitude/session-replay-browser





## [1.31.4](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.31.3...@amplitude/session-replay-browser@1.31.4) (2026-03-03)

**Note:** Version bump only for package @amplitude/session-replay-browser





## [1.31.3](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.31.2...@amplitude/session-replay-browser@1.31.3) (2026-03-03)

**Note:** Version bump only for package @amplitude/session-replay-browser





## [1.31.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.31.1...@amplitude/session-replay-browser@1.31.2) (2026-02-26)

**Note:** Version bump only for package @amplitude/session-replay-browser





## [1.31.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.31.0...@amplitude/session-replay-browser@1.31.1) (2026-02-24)


### Bug Fixes

* **session-replay:** avoid creating keyval-store DB when checking for legacy data ([#1551](https://github.com/amplitude/Amplitude-TypeScript/issues/1551)) ([73450e2](https://github.com/amplitude/Amplitude-TypeScript/commit/73450e29f21bd06e8932f387571af3bd6bb1b022))
* **session-replay:** remove keyval-store migration to avoid collisions with app code ([#1553](https://github.com/amplitude/Amplitude-TypeScript/issues/1553)) ([165164a](https://github.com/amplitude/Amplitude-TypeScript/commit/165164a13045e4b5a5a226a91174054b36309bcc))





# [1.31.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.30.11...@amplitude/session-replay-browser@1.31.0) (2026-02-19)


### Features

* screenshot capture messenger ([#1535](https://github.com/amplitude/Amplitude-TypeScript/issues/1535)) ([93ef551](https://github.com/amplitude/Amplitude-TypeScript/commit/93ef551ff0ab7dc48014aa5fa25841437d641993))





## [1.30.11](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.30.10...@amplitude/session-replay-browser@1.30.11) (2026-02-17)


### Bug Fixes

* **session-replay-browser:** prevent worker script load failure from blob URLs ([#1522](https://github.com/amplitude/Amplitude-TypeScript/issues/1522)) ([decccae](https://github.com/amplitude/Amplitude-TypeScript/commit/decccaea363c3f88c1bee7b3629435a07268d699))





## [1.30.10](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.30.9...@amplitude/session-replay-browser@1.30.10) (2026-02-10)

**Note:** Version bump only for package @amplitude/session-replay-browser





## [1.30.9](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.30.8...@amplitude/session-replay-browser@1.30.9) (2026-01-26)

**Note:** Version bump only for package @amplitude/session-replay-browser





## [1.30.8](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.30.7...@amplitude/session-replay-browser@1.30.8) (2026-01-21)

**Note:** Version bump only for package @amplitude/session-replay-browser





## [1.30.7](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.30.6...@amplitude/session-replay-browser@1.30.7) (2026-01-15)

**Note:** Version bump only for package @amplitude/session-replay-browser





## [1.30.6](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.30.5...@amplitude/session-replay-browser@1.30.6) (2026-01-14)

**Note:** Version bump only for package @amplitude/session-replay-browser





## [1.30.5](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.30.4...@amplitude/session-replay-browser@1.30.5) (2026-01-14)

**Note:** Version bump only for package @amplitude/session-replay-browser





## [1.30.4](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.30.3...@amplitude/session-replay-browser@1.30.4) (2025-12-24)

**Note:** Version bump only for package @amplitude/session-replay-browser





## [1.30.3](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.30.2...@amplitude/session-replay-browser@1.30.3) (2025-12-22)


### Bug Fixes

* **session-replay:** gracefully handle idb abort ([#1430](https://github.com/amplitude/Amplitude-TypeScript/issues/1430)) ([fe71fc9](https://github.com/amplitude/Amplitude-TypeScript/commit/fe71fc95258d2a85c7129b9628aac346f123aed9))





## [1.30.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.30.1...@amplitude/session-replay-browser@1.30.2) (2025-12-16)


### Bug Fixes

* **session-replay-browser:** upgrades to @amplitude/rrweb-*[@2](https://github.com/2).0.0-alpha.34 to pull in vite changes ([#1437](https://github.com/amplitude/Amplitude-TypeScript/issues/1437)) ([83a1403](https://github.com/amplitude/Amplitude-TypeScript/commit/83a140311ff23d72105604f6a6bc3de0dd43402c))





## [1.30.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.30.0...@amplitude/session-replay-browser@1.30.1) (2025-12-09)

**Note:** Version bump only for package @amplitude/session-replay-browser





# [1.30.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.29.8...@amplitude/session-replay-browser@1.30.0) (2025-12-05)


### Features

* **session-replay-browser:** add performance config for selector generation ([#1422](https://github.com/amplitude/Amplitude-TypeScript/issues/1422)) ([9723f77](https://github.com/amplitude/Amplitude-TypeScript/commit/9723f7739dd70c869d73119ad2c145575cbe9fc9))
* **session-replay-browser:** move web worker out of experimental ([#1416](https://github.com/amplitude/Amplitude-TypeScript/issues/1416)) ([50e3063](https://github.com/amplitude/Amplitude-TypeScript/commit/50e30636fb00f98989a2085b8b79d1792e1705d4))





## [1.29.8](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.29.7...@amplitude/session-replay-browser@1.29.8) (2025-11-21)


### Bug Fixes

* handle null remote config cases for session capture ([#1396](https://github.com/amplitude/Amplitude-TypeScript/issues/1396)) ([18e98d0](https://github.com/amplitude/Amplitude-TypeScript/commit/18e98d0b9a561cf30c241197e9627c49b75cd00f))





## [1.29.7](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.29.6...@amplitude/session-replay-browser@1.29.7) (2025-11-20)

**Note:** Version bump only for package @amplitude/session-replay-browser





## [1.29.6](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.29.5...@amplitude/session-replay-browser@1.29.6) (2025-11-17)

**Note:** Version bump only for package @amplitude/session-replay-browser





## [1.29.5](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.29.4...@amplitude/session-replay-browser@1.29.5) (2025-11-17)


### Bug Fixes

* remove the reset history ([#1388](https://github.com/amplitude/Amplitude-TypeScript/issues/1388)) ([841c9ce](https://github.com/amplitude/Amplitude-TypeScript/commit/841c9ce1f93fb19dcd2e620e7e4f776db5982a09))





## [1.29.4](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.29.3...@amplitude/session-replay-browser@1.29.4) (2025-11-05)


### Bug Fixes

* **session-replay-browser:** fix heatmap click x/y ([#1385](https://github.com/amplitude/Amplitude-TypeScript/issues/1385)) ([0e3d097](https://github.com/amplitude/Amplitude-TypeScript/commit/0e3d097397cea0493d39a0a4b005cfe069b4e14c))





## [1.29.3](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.29.2...@amplitude/session-replay-browser@1.29.3) (2025-10-29)

**Note:** Version bump only for package @amplitude/session-replay-browser





## [1.29.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.29.1...@amplitude/session-replay-browser@1.29.2) (2025-10-23)

**Note:** Version bump only for package @amplitude/session-replay-browser





## [1.29.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.29.0...@amplitude/session-replay-browser@1.29.1) (2025-10-23)


### Bug Fixes

* **session-replay-browser:** should respect configServerUrl ([#1362](https://github.com/amplitude/Amplitude-TypeScript/issues/1362)) ([a452d6e](https://github.com/amplitude/Amplitude-TypeScript/commit/a452d6e2f58bf5b1fe1ee01353a2680403a71d8b))





# [1.29.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.28.21...@amplitude/session-replay-browser@1.29.0) (2025-10-21)


### Features

* **session-replay-browser:** migrate to new remote config client ([#1351](https://github.com/amplitude/Amplitude-TypeScript/issues/1351)) ([d9e0c2c](https://github.com/amplitude/Amplitude-TypeScript/commit/d9e0c2c5df47147bd89c6bfd5e5d2fe3254c8b27))


### Performance Improvements

* **session-replay:** reduce recording initialization when trc enabled ([#1353](https://github.com/amplitude/Amplitude-TypeScript/issues/1353)) ([9cedb92](https://github.com/amplitude/Amplitude-TypeScript/commit/9cedb9297be3a0f59f17402c011ada8d940cbe0e))





## [1.28.21](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.28.20...@amplitude/session-replay-browser@1.28.21) (2025-10-17)

**Note:** Version bump only for package @amplitude/session-replay-browser





## [1.28.20](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.28.19...@amplitude/session-replay-browser@1.28.20) (2025-10-15)

**Note:** Version bump only for package @amplitude/session-replay-browser





## [1.28.19](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.28.18...@amplitude/session-replay-browser@1.28.19) (2025-10-14)

**Note:** Version bump only for package @amplitude/session-replay-browser





## [1.28.18](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.28.17...@amplitude/session-replay-browser@1.28.18) (2025-10-14)

**Note:** Version bump only for package @amplitude/session-replay-browser





## [1.28.17](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.28.16...@amplitude/session-replay-browser@1.28.17) (2025-10-07)

**Note:** Version bump only for package @amplitude/session-replay-browser





## [1.28.16](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.28.15...@amplitude/session-replay-browser@1.28.16) (2025-10-03)


### Bug Fixes

* add diagnostics to client and track autocapture getHierachy block time ([#1312](https://github.com/amplitude/Amplitude-TypeScript/issues/1312)) ([a919e22](https://github.com/amplitude/Amplitude-TypeScript/commit/a919e223428083a87954cffa50bc765baa5360b0))





## [1.28.15](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.28.14...@amplitude/session-replay-browser@1.28.15) (2025-10-01)

**Note:** Version bump only for package @amplitude/session-replay-browser





## [1.28.14](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.28.13...@amplitude/session-replay-browser@1.28.14) (2025-09-25)


### Bug Fixes

* **session-replay-browser:** Fix webworker packaging for ESM ([#1300](https://github.com/amplitude/Amplitude-TypeScript/issues/1300)) ([9cf8cd9](https://github.com/amplitude/Amplitude-TypeScript/commit/9cf8cd90f1c96c0c03670fb1fc96f8d2d1dde605))





## [1.28.13](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.28.12...@amplitude/session-replay-browser@1.28.13) (2025-09-25)

**Note:** Version bump only for package @amplitude/session-replay-browser





## [1.28.12](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.28.11...@amplitude/session-replay-browser@1.28.12) (2025-09-23)


### Bug Fixes

* **session-replay:** fix builds for iife ([#1302](https://github.com/amplitude/Amplitude-TypeScript/issues/1302)) ([b5f5af7](https://github.com/amplitude/Amplitude-TypeScript/commit/b5f5af780e4db91f8ffb7885f670a6d2f5036f76))





## [1.28.11](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.28.10...@amplitude/session-replay-browser@1.28.11) (2025-09-18)


### Performance Improvements

* **session-replay:** reduce record initializations for targeting  ([#1295](https://github.com/amplitude/Amplitude-TypeScript/issues/1295)) ([aebe52e](https://github.com/amplitude/Amplitude-TypeScript/commit/aebe52ed0eb6b036cff4dcbecc1eea296237f767))





## [1.28.10](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.28.9...@amplitude/session-replay-browser@1.28.10) (2025-09-12)

**Note:** Version bump only for package @amplitude/session-replay-browser





## [1.28.9](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.28.8...@amplitude/session-replay-browser@1.28.9) (2025-09-05)

**Note:** Version bump only for package @amplitude/session-replay-browser





## [1.28.8](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.28.7...@amplitude/session-replay-browser@1.28.8) (2025-08-28)

**Note:** Version bump only for package @amplitude/session-replay-browser





## [1.28.7](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.28.6...@amplitude/session-replay-browser@1.28.7) (2025-08-26)

**Note:** Version bump only for package @amplitude/session-replay-browser





## [1.28.6](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.28.5...@amplitude/session-replay-browser@1.28.6) (2025-08-25)

**Note:** Version bump only for package @amplitude/session-replay-browser





## [1.28.5](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.28.4...@amplitude/session-replay-browser@1.28.5) (2025-08-22)

**Note:** Version bump only for package @amplitude/session-replay-browser





## [1.28.4](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.28.3...@amplitude/session-replay-browser@1.28.4) (2025-08-21)

**Note:** Version bump only for package @amplitude/session-replay-browser





## [1.28.3](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.28.2...@amplitude/session-replay-browser@1.28.3) (2025-08-13)

**Note:** Version bump only for package @amplitude/session-replay-browser





## [1.28.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.28.1...@amplitude/session-replay-browser@1.28.2) (2025-08-08)

**Note:** Version bump only for package @amplitude/session-replay-browser





## [1.28.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.28.0...@amplitude/session-replay-browser@1.28.1) (2025-08-05)

**Note:** Version bump only for package @amplitude/session-replay-browser





# [1.28.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.27.0...@amplitude/session-replay-browser@1.28.0) (2025-07-29)


### Features

* targeting replay capture ([#1203](https://github.com/amplitude/Amplitude-TypeScript/issues/1203)) ([a1fc5b7](https://github.com/amplitude/Amplitude-TypeScript/commit/a1fc5b71cd71b33e6c6cd578cee4d0a17576e576))





# [1.27.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.26.2...@amplitude/session-replay-browser@1.27.0) (2025-07-17)


### Features

* detect URL changes ([#1192](https://github.com/amplitude/Amplitude-TypeScript/issues/1192)) ([4957c16](https://github.com/amplitude/Amplitude-TypeScript/commit/4957c16df1f1b102cb2420d72b8f60847f49424a))





## [1.26.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.26.1...@amplitude/session-replay-browser@1.26.2) (2025-07-15)

**Note:** Version bump only for package @amplitude/session-replay-browser





## [1.26.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.26.0...@amplitude/session-replay-browser@1.26.1) (2025-07-11)


### Bug Fixes

* **session replay:** better Angular zone detection ([#1205](https://github.com/amplitude/Amplitude-TypeScript/issues/1205)) ([7d88d29](https://github.com/amplitude/Amplitude-TypeScript/commit/7d88d29671810d294f809a87d642eec825959759))





# [1.26.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.25.3...@amplitude/session-replay-browser@1.26.0) (2025-07-08)


### Features

* **session-replay-browser:** allows users to omit scripts and comments from being captured ([#1179](https://github.com/amplitude/Amplitude-TypeScript/issues/1179)) ([4a705bc](https://github.com/amplitude/Amplitude-TypeScript/commit/4a705bc21eaae7e3319042701d6e2b0dbef971aa))


### Performance Improvements

* **session replay:** use text encoder instead of blob for size calc ([#1176](https://github.com/amplitude/Amplitude-TypeScript/issues/1176)) ([9a37bc3](https://github.com/amplitude/Amplitude-TypeScript/commit/9a37bc3a5844f6f56fef238faec4cf506e58b198))
* **session-replay:** enable compression performance by default ([#1181](https://github.com/amplitude/Amplitude-TypeScript/issues/1181)) ([c91e192](https://github.com/amplitude/Amplitude-TypeScript/commit/c91e1927a81e4c87b1d25a3494749ce5820a231c))





## [1.25.3](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.25.2...@amplitude/session-replay-browser@1.25.3) (2025-06-30)


### Bug Fixes

* **session-replay-browser:** reduces network calls to remote config from many to 1 ([#1175](https://github.com/amplitude/Amplitude-TypeScript/issues/1175)) ([17452c2](https://github.com/amplitude/Amplitude-TypeScript/commit/17452c28e76a4dc7415d634599e30bbb0075dd43))





## [1.25.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.25.1...@amplitude/session-replay-browser@1.25.2) (2025-06-26)

**Note:** Version bump only for package @amplitude/session-replay-browser





## [1.25.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.25.0...@amplitude/session-replay-browser@1.25.1) (2025-06-25)

**Note:** Version bump only for package @amplitude/session-replay-browser





# [1.25.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.24.1...@amplitude/session-replay-browser@1.25.0) (2025-06-17)


### Features

* **session replay:** dynamically import rrweb ([#1156](https://github.com/amplitude/Amplitude-TypeScript/issues/1156)) ([510cc67](https://github.com/amplitude/Amplitude-TypeScript/commit/510cc67bf04f740940504e3351c39c05d54c5c32))





## [1.24.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.24.0...@amplitude/session-replay-browser@1.24.1) (2025-06-17)


### Bug Fixes

* **session-replay-browser:** indexeddb open error handling ([#1155](https://github.com/amplitude/Amplitude-TypeScript/issues/1155)) ([cbbda90](https://github.com/amplitude/Amplitude-TypeScript/commit/cbbda90b94426ad9413c935e7298cd4dd1adcc38))





# [1.24.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.23.0...@amplitude/session-replay-browser@1.24.0) (2025-06-13)


### Features

* **session-replay:** support background colors on blocked elements ([#1153](https://github.com/amplitude/Amplitude-TypeScript/issues/1153)) ([36fcd40](https://github.com/amplitude/Amplitude-TypeScript/commit/36fcd409b996c3c898bedd04ed77c9057ebbf994))





# [1.23.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.22.11...@amplitude/session-replay-browser@1.23.0) (2025-06-12)


### Features

* **session-replay-browser:** ugc removal poc ([#1062](https://github.com/amplitude/Amplitude-TypeScript/issues/1062)) ([c63fafd](https://github.com/amplitude/Amplitude-TypeScript/commit/c63fafdaea2507a273cd23d8ef56dbe43c5aa1c3))





## [1.22.11](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.22.10...@amplitude/session-replay-browser@1.22.11) (2025-06-11)


### Bug Fixes

* **session replay:** add gzip to cdn ([#1150](https://github.com/amplitude/Amplitude-TypeScript/issues/1150)) ([f61e38f](https://github.com/amplitude/Amplitude-TypeScript/commit/f61e38fc37d9a825a0c3f31147631eb1a16546a4))





## [1.22.10](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.22.9...@amplitude/session-replay-browser@1.22.10) (2025-06-03)

**Note:** Version bump only for package @amplitude/session-replay-browser





## [1.22.9](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.22.8...@amplitude/session-replay-browser@1.22.9) (2025-06-02)

**Note:** Version bump only for package @amplitude/session-replay-browser





## [1.22.8](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.22.7...@amplitude/session-replay-browser@1.22.8) (2025-05-30)


### Bug Fixes

* **session-replay:** map the type to the correct sdk plugin ([#1099](https://github.com/amplitude/Amplitude-TypeScript/issues/1099)) ([d1c79c5](https://github.com/amplitude/Amplitude-TypeScript/commit/d1c79c5633c956cbf6599a4b9af83d3ee460df1d))





## [1.22.7](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.22.6...@amplitude/session-replay-browser@1.22.7) (2025-05-27)

**Note:** Version bump only for package @amplitude/session-replay-browser





## [1.22.6](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.22.5...@amplitude/session-replay-browser@1.22.6) (2025-05-13)


### Bug Fixes

* **analytics-core:** make network observer event callbacks handle exceptions ([#1071](https://github.com/amplitude/Amplitude-TypeScript/issues/1071)) ([baf46e2](https://github.com/amplitude/Amplitude-TypeScript/commit/baf46e22585f58924b801e301db78c7aecda1b4a))


### Reverts

* PR 1058 ([#1077](https://github.com/amplitude/Amplitude-TypeScript/issues/1077)) ([e72835e](https://github.com/amplitude/Amplitude-TypeScript/commit/e72835e07ec0318d564439a7ddd47f37b156c6c3))





## [1.22.5](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.22.4...@amplitude/session-replay-browser@1.22.5) (2025-05-07)

**Note:** Version bump only for package @amplitude/session-replay-browser





## [1.22.4](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.22.3...@amplitude/session-replay-browser@1.22.4) (2025-05-07)


### Bug Fixes

* **session replay:** dynamically import plugin-console-record ([#983](https://github.com/amplitude/Amplitude-TypeScript/issues/983)) ([990def9](https://github.com/amplitude/Amplitude-TypeScript/commit/990def985a06b462ad16b33b811d46bde6f66b01))





## [1.22.3](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.22.2...@amplitude/session-replay-browser@1.22.3) (2025-05-05)

**Note:** Version bump only for package @amplitude/session-replay-browser





## [1.22.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.22.1...@amplitude/session-replay-browser@1.22.2) (2025-05-02)

**Note:** Version bump only for package @amplitude/session-replay-browser





## [1.22.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.22.0...@amplitude/session-replay-browser@1.22.1) (2025-05-02)

**Note:** Version bump only for package @amplitude/session-replay-browser





# [1.22.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.21.1...@amplitude/session-replay-browser@1.22.0) (2025-04-22)


### Features

* **plugin-session-replay-browser:** add an sr instance property ([#1034](https://github.com/amplitude/Amplitude-TypeScript/issues/1034)) ([7159658](https://github.com/amplitude/Amplitude-TypeScript/commit/7159658916008faec6cefacab615cb535dd2562b))





## [1.21.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.21.0...@amplitude/session-replay-browser@1.21.1) (2025-04-17)

**Note:** Version bump only for package @amplitude/session-replay-browser





# [1.21.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.20.2...@amplitude/session-replay-browser@1.21.0) (2025-04-15)


### Features

* **session-replay-browser:** migrate to core v2.x ([#1022](https://github.com/amplitude/Amplitude-TypeScript/issues/1022)) ([7a665d5](https://github.com/amplitude/Amplitude-TypeScript/commit/7a665d55fff89092ed5f2bb94caa1eb2c7efe5b1))





## [1.20.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.20.1...@amplitude/session-replay-browser@1.20.2) (2025-04-10)

**Note:** Version bump only for package @amplitude/session-replay-browser





## [1.20.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.20.0...@amplitude/session-replay-browser@1.20.1) (2025-03-25)

**Note:** Version bump only for package @amplitude/session-replay-browser





# [1.20.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.19.4...@amplitude/session-replay-browser@1.20.0) (2025-03-21)


### Features

* **session replay:** initial network observers ([#987](https://github.com/amplitude/Amplitude-TypeScript/issues/987)) ([5c648de](https://github.com/amplitude/Amplitude-TypeScript/commit/5c648debbfafbd1ad0721d4b3008a84c1a6eeffe))





## [1.19.4](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.19.3...@amplitude/session-replay-browser@1.19.4) (2025-03-06)


### Bug Fixes

* **session replay:** truncate the X-Client-Url to avoid ELB 400 error ([#984](https://github.com/amplitude/Amplitude-TypeScript/issues/984)) ([9cbbb09](https://github.com/amplitude/Amplitude-TypeScript/commit/9cbbb094190a3296e1abff0e2167ee9a8dbc0805))





## [1.19.3](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.19.2...@amplitude/session-replay-browser@1.19.3) (2025-03-04)


### Bug Fixes

* **session replay:** reduce chance of recursive loop with console tracking ([a118511](https://github.com/amplitude/Amplitude-TypeScript/commit/a1185118446b6305154c59319f5d947c78315e94))





## 1.19.2 (2025-02-28)


### Reverts

* Revert "chore(release): publish" ([d392f62](https://github.com/amplitude/Amplitude-TypeScript/commit/d392f6290b8bb4dd955d6e6f20b00191679489c4))





# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [1.19.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.19.1-beta.0...@amplitude/session-replay-browser@1.19.1) (2025-02-14)

**Note:** Version bump only for package @amplitude/session-replay-browser

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [1.19.1-beta.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.19.0...@amplitude/session-replay-browser@1.19.1-beta.0) (2025-02-14)

**Note:** Version bump only for package @amplitude/session-replay-browser

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

# [1.19.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.18.1...@amplitude/session-replay-browser@1.19.0) (2024-12-17)

### Features

- **session-replay-browser:** WebWorker support for compression
  ([#932](https://github.com/amplitude/Amplitude-TypeScript/issues/932))
  ([4ebe04a](https://github.com/amplitude/Amplitude-TypeScript/commit/4ebe04adda714ae02851835c49e6bc224df7f4af))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [1.18.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.18.0...@amplitude/session-replay-browser@1.18.1) (2024-12-16)

### Bug Fixes

- **session-replay-browser:** prevent finder errors from affecting session replay
  ([#934](https://github.com/amplitude/Amplitude-TypeScript/issues/934))
  ([cd5bdfd](https://github.com/amplitude/Amplitude-TypeScript/commit/cd5bdfd534b2b0c824fbb8b9035eaf976c14fdec))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

# [1.18.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.17.0...@amplitude/session-replay-browser@1.18.0) (2024-12-13)

### Features

- **session-replay-browser:** support custom urls for remote config and track endpoints.
  ([#931](https://github.com/amplitude/Amplitude-TypeScript/issues/931))
  ([af6aa43](https://github.com/amplitude/Amplitude-TypeScript/commit/af6aa43b12fa577b5fa8434065b43e4e94668f0e))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

# [1.17.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.16.0...@amplitude/session-replay-browser@1.17.0) (2024-12-06)

### Features

- **session-replay:** supporting string session id
  ([deecad4](https://github.com/amplitude/Amplitude-TypeScript/commit/deecad4f6a9e5522b5d567f5ff48513c7e2ae880))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

# [1.16.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.15.1...@amplitude/session-replay-browser@1.16.0) (2024-12-06)

### Bug Fixes

- **session-replay-browser:** use correct server urls
  ([b37da79](https://github.com/amplitude/Amplitude-TypeScript/commit/b37da79bfd2a68849194e5bd1bd6e6ed49ae55e5))

### Features

- **analytics-remote-config:** add string type to sessionId for custom session id
  ([45e131c](https://github.com/amplitude/Amplitude-TypeScript/commit/45e131c8aec630c9db8b9de0059c88cafd519583))
- **session-replay-browser:** supporting string session id
  ([633aa04](https://github.com/amplitude/Amplitude-TypeScript/commit/633aa048c7794660eef6b538dfe3b1cecd93b020))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [1.15.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.15.1-beta.0...@amplitude/session-replay-browser@1.15.1) (2024-10-30)

**Note:** Version bump only for package @amplitude/session-replay-browser

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [1.15.1-beta.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.15.0...@amplitude/session-replay-browser@1.15.1-beta.0) (2024-10-29)

**Note:** Version bump only for package @amplitude/session-replay-browser

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

# [1.15.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.14.3...@amplitude/session-replay-browser@1.15.0) (2024-10-10)

### Features

- **session-replay-browser:** in memory events storage
  ([#895](https://github.com/amplitude/Amplitude-TypeScript/issues/895))
  ([85f4fd1](https://github.com/amplitude/Amplitude-TypeScript/commit/85f4fd1adcbc9cdde8d1ea97ead9655acca15461))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [1.14.3](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.14.2...@amplitude/session-replay-browser@1.14.3) (2024-10-08)

### Bug Fixes

- **session replay:** add error handling for store
  ([e7741f9](https://github.com/amplitude/Amplitude-TypeScript/commit/e7741f962322624a4472bc249cedfba6baeea7b4))
- **session replay:** tests for try/catch on initialize
  ([8cc09b7](https://github.com/amplitude/Amplitude-TypeScript/commit/8cc09b79fd259572bdd59b4395420daf8a2d0e87))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [1.14.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.14.1...@amplitude/session-replay-browser@1.14.2) (2024-10-04)

### Bug Fixes

- **session-replay-browser:** make joined config generator immutable
  ([#890](https://github.com/amplitude/Amplitude-TypeScript/issues/890))
  ([2489b20](https://github.com/amplitude/Amplitude-TypeScript/commit/2489b20f8453b104427b3cb88127dc643f872c65))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [1.14.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.14.0...@amplitude/session-replay-browser@1.14.1) (2024-10-02)

### Bug Fixes

- **session-replay-browser:** paranoia fixes for edge cases
  ([#889](https://github.com/amplitude/Amplitude-TypeScript/issues/889))
  ([299e22b](https://github.com/amplitude/Amplitude-TypeScript/commit/299e22b382760b411af40180c6d6c64f4286f0fe))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

# [1.14.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.13.9...@amplitude/session-replay-browser@1.14.0) (2024-09-24)

### Bug Fixes

- **session replay:** add version option into local config generation
  ([7993104](https://github.com/amplitude/Amplitude-TypeScript/commit/7993104aa194ffe2282b6640a12a2e6a80089665))
- **session replay:** only check requestIdleCallback on initialization of recording
  ([d337e2f](https://github.com/amplitude/Amplitude-TypeScript/commit/d337e2f61563d0d5db3739f05102901e096090d5))
- **session replay:** update and consolidate tests
  ([000c2cc](https://github.com/amplitude/Amplitude-TypeScript/commit/000c2cc2678d8ce15a63adeeb2367a2ca335ab29))

### Features

- **session replay:** adding timeout into config
  ([fd67792](https://github.com/amplitude/Amplitude-TypeScript/commit/fd677929ef772b46e103d002230e87fa2d3b587d))
- **session replay:** performance config for requestIdleCallback
  ([df7983e](https://github.com/amplitude/Amplitude-TypeScript/commit/df7983ea1d1a255cdb770a0e8cab23f875b5a2ea))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [1.13.9](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.13.8...@amplitude/session-replay-browser@1.13.9) (2024-09-18)

### Bug Fixes

- **session-replay-browser:** add tests to cover the fix
  ([41984c2](https://github.com/amplitude/Amplitude-TypeScript/commit/41984c2ee8384d93ba9d32d3a4fabd3cf75220bf))
- **session-replay-browser:** handle exceptions when creating an events manager
  ([0d1043f](https://github.com/amplitude/Amplitude-TypeScript/commit/0d1043fe5db454e45fd7d3b28fcf9bfb247fa445))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [1.13.8](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.13.7...@amplitude/session-replay-browser@1.13.8) (2024-09-10)

### Bug Fixes

- **session-replay-browser:** add api key for scroll call
  ([#867](https://github.com/amplitude/Amplitude-TypeScript/issues/867))
  ([9042d2f](https://github.com/amplitude/Amplitude-TypeScript/commit/9042d2fed5db266a03d88e6563c29a33a42d85a3))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [1.13.7](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.13.6...@amplitude/session-replay-browser@1.13.7) (2024-08-27)

### Bug Fixes

- **session-replay-browser:** always get device id from the current session identifiers
  ([a21a99c](https://github.com/amplitude/Amplitude-TypeScript/commit/a21a99c736683194d07bedfde64dde7a8d0a634b))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [1.13.6](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.13.5...@amplitude/session-replay-browser@1.13.6) (2024-08-23)

**Note:** Version bump only for package @amplitude/session-replay-browser

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [1.13.5](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.13.4...@amplitude/session-replay-browser@1.13.5) (2024-08-19)

### Bug Fixes

- **session-replay-browser:** send proper interaction response
  ([#854](https://github.com/amplitude/Amplitude-TypeScript/issues/854))
  ([ffea30a](https://github.com/amplitude/Amplitude-TypeScript/commit/ffea30a0665922d795ab92c666d745e8202ae314))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [1.13.4](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.13.3...@amplitude/session-replay-browser@1.13.4) (2024-08-14)

### Bug Fixes

- **session-replay-browser:** support disabling batching for interaction events
  ([#853](https://github.com/amplitude/Amplitude-TypeScript/issues/853))
  ([a9a926b](https://github.com/amplitude/Amplitude-TypeScript/commit/a9a926b35f33c11d471fd6102292ae7f101b8f3a))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [1.13.3](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.13.2...@amplitude/session-replay-browser@1.13.3) (2024-08-13)

**Note:** Version bump only for package @amplitude/session-replay-browser

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [1.13.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.13.1...@amplitude/session-replay-browser@1.13.2) (2024-08-13)

### Bug Fixes

- **session replay:** change log level of init warning
  ([542e10a](https://github.com/amplitude/Amplitude-TypeScript/commit/542e10a054f2dda4d41b12c81fc66a96b500f59f))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [1.13.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.13.0...@amplitude/session-replay-browser@1.13.1) (2024-08-12)

### Bug Fixes

- add metrics field to remote config fetcher ([#847](https://github.com/amplitude/Amplitude-TypeScript/issues/847))
  ([2098ca1](https://github.com/amplitude/Amplitude-TypeScript/commit/2098ca1c67b315f322ee3bf6e9720a765e1825d6))
- **session replay:** increment event count
  ([6cce459](https://github.com/amplitude/Amplitude-TypeScript/commit/6cce459beefd5b6425dfa89bfed55cdaa30dcf94))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

# [1.13.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.12.3...@amplitude/session-replay-browser@1.13.0) (2024-08-06)

### Bug Fixes

- **session replay:** add version and sdk type
  ([803c8f9](https://github.com/amplitude/Amplitude-TypeScript/commit/803c8f9e99a418939c1793d0106d9c7404c0e22d))
- **session replay:** allow config for session replay sdk type
  ([08036c9](https://github.com/amplitude/Amplitude-TypeScript/commit/08036c9e841ceb784473782566254db3bef5c76f))
- **session replay:** ensure api key is obfuscated in local logs
  ([e79948c](https://github.com/amplitude/Amplitude-TypeScript/commit/e79948c0301afee45186ecdafa42fcc25bdee065))
- **session replay:** move removeInvalidSelectorsFromPrivacyConfig to joined config class
  ([5eb5f4f](https://github.com/amplitude/Amplitude-TypeScript/commit/5eb5f4f9a7445399b799cae705bb0cd36aefbacd))
- **session replay:** pr feedback
  ([48c2ffb](https://github.com/amplitude/Amplitude-TypeScript/commit/48c2ffb50bf01393a4512cb4a59200577d6df019))
- **session replay:** send library header for version and type of sdk
  ([b2fedfc](https://github.com/amplitude/Amplitude-TypeScript/commit/b2fedfce3284cc436e9c87d829dc127b88d047b5))

### Features

- **session replay:** add more logging to record and event lifecycle
  ([20ddaa6](https://github.com/amplitude/Amplitude-TypeScript/commit/20ddaa6a0426c1fa9755b9cde4b1f6110d39d130))
- **session replay:** adding storage size to rrweb custom event
  ([c53ab46](https://github.com/amplitude/Amplitude-TypeScript/commit/c53ab46892b109aae7c96cf7cd14e13c47e14b53))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [1.12.3](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.12.2...@amplitude/session-replay-browser@1.12.3) (2024-08-02)

### Bug Fixes

- **session-replay-browser:** update rrweb version to 2.0.0-alpha.19 to fix duplicate text
  ([#836](https://github.com/amplitude/Amplitude-TypeScript/issues/836))
  ([4ca6078](https://github.com/amplitude/Amplitude-TypeScript/commit/4ca607848ec8b114f9a8c21e840430f52d81d438))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [1.12.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.12.1...@amplitude/session-replay-browser@1.12.2) (2024-08-01)

**Note:** Version bump only for package @amplitude/session-replay-browser

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [1.12.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.12.0...@amplitude/session-replay-browser@1.12.1) (2024-07-30)

### Bug Fixes

- **session-replay-browser:** we need to rerun build for the plugin or the version changes won't update
  ([#826](https://github.com/amplitude/Amplitude-TypeScript/issues/826))
  ([61deb3b](https://github.com/amplitude/Amplitude-TypeScript/commit/61deb3bd5e2e72353066bc4c16ab4139984a3f7d))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

# [1.12.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.11.5...@amplitude/session-replay-browser@1.12.0) (2024-07-29)

### Features

- **session-replay-browser:** support debug info in session replay SDK
  ([#825](https://github.com/amplitude/Amplitude-TypeScript/issues/825))
  ([0da5bfa](https://github.com/amplitude/Amplitude-TypeScript/commit/0da5bfaadd6db0efff9d4562b610ecbf841ac24e))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [1.11.5](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.11.4...@amplitude/session-replay-browser@1.11.5) (2024-07-25)

### Bug Fixes

- **session replay:** restart recording on focus
  ([deec404](https://github.com/amplitude/Amplitude-TypeScript/commit/deec4043f22086ab7f71c9585549d18fc36cb9a9))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [1.11.4](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.11.3...@amplitude/session-replay-browser@1.11.4) (2024-07-25)

### Bug Fixes

- **session replay:** remove focus/blur handling
  ([b759a96](https://github.com/amplitude/Amplitude-TypeScript/commit/b759a96c9dda9bef5780978b36f98196e331a69f))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [1.11.3](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.11.2...@amplitude/session-replay-browser@1.11.3) (2024-07-24)

### Bug Fixes

- **session replay:** ignore focus should allow recording to continue as well
  ([0dd3480](https://github.com/amplitude/Amplitude-TypeScript/commit/0dd34805d12c00c93a5e3d26e054f50bdbe1f96d))
- **session replay:** set sample rate if it is 0 as well
  ([37cb163](https://github.com/amplitude/Amplitude-TypeScript/commit/37cb163c98fb7c692eb8e00556f21c2402044f61))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [1.11.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.11.1...@amplitude/session-replay-browser@1.11.2) (2024-07-23)

**Note:** Version bump only for package @amplitude/session-replay-browser

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [1.11.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.11.0...@amplitude/session-replay-browser@1.11.1) (2024-07-23)

### Bug Fixes

- **session-replay-browser:** remote config failure handling
  ([#816](https://github.com/amplitude/Amplitude-TypeScript/issues/816))
  ([1adc3a4](https://github.com/amplitude/Amplitude-TypeScript/commit/1adc3a471c61b034b1c58cd96357040af41bf5a4))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

# [1.11.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.10.0...@amplitude/session-replay-browser@1.11.0) (2024-07-05)

### Features

- **session-replay-browser:** scroll events support
  ([#798](https://github.com/amplitude/Amplitude-TypeScript/issues/798))
  ([60741ec](https://github.com/amplitude/Amplitude-TypeScript/commit/60741ec17fd38263658897450ac297f55c329c35))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

# [1.10.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.9.4...@amplitude/session-replay-browser@1.10.0) (2024-07-01)

### Features

- **session-replay-browser:** support higher granularity sample rate
  ([#797](https://github.com/amplitude/Amplitude-TypeScript/issues/797))
  ([9dead38](https://github.com/amplitude/Amplitude-TypeScript/commit/9dead38a017a74f20608fa1a7c23ed3a4857f29f))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [1.9.4](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.9.3...@amplitude/session-replay-browser@1.9.4) (2024-06-25)

### Bug Fixes

- **session replay:** export options type and change log to warn
  ([156d6b1](https://github.com/amplitude/Amplitude-TypeScript/commit/156d6b14975e03e68effb967fcb6899f1b7448a9))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [1.9.3](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.9.2...@amplitude/session-replay-browser@1.9.3) (2024-06-24)

### Bug Fixes

- **session replay:** ensure enable is called with logLevel=0
  ([cf37c04](https://github.com/amplitude/Amplitude-TypeScript/commit/cf37c042520dbd64e20f77ef6c345ad20ac0a7b5))
- **session replay:** fix logger for standalone
  ([cc9cbef](https://github.com/amplitude/Amplitude-TypeScript/commit/cc9cbefa19a9305a85743015e2fc21fdfe457716))
- **session-replay-browser:** remove @medv/finder as a dependency
  ([#791](https://github.com/amplitude/Amplitude-TypeScript/issues/791))
  ([7617929](https://github.com/amplitude/Amplitude-TypeScript/commit/761792925fa0abb7b879fc3deb0c23d2ff23fca0))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [1.9.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.9.1...@amplitude/session-replay-browser@1.9.2) (2024-06-24)

### Bug Fixes

- **session-replay-browser:** add scroll to click event
  ([#789](https://github.com/amplitude/Amplitude-TypeScript/issues/789))
  ([74a720a](https://github.com/amplitude/Amplitude-TypeScript/commit/74a720a9c4787374c0fdcc85e85cd389269d5b4f))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [1.9.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.9.0...@amplitude/session-replay-browser@1.9.1) (2024-06-17)

### Bug Fixes

- **session-replay-browser:** move rimraf from postinstall to build
  ([#777](https://github.com/amplitude/Amplitude-TypeScript/issues/777))
  ([9df2a6c](https://github.com/amplitude/Amplitude-TypeScript/commit/9df2a6c97b860b6b964b9178b5dbea9a8c514cd1))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

# [1.9.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.8.0...@amplitude/session-replay-browser@1.9.0) (2024-06-17)

### Features

- **session-replay-browser:** adds capability to track click events in session replay
  ([#776](https://github.com/amplitude/Amplitude-TypeScript/issues/776))
  ([6eee2b9](https://github.com/amplitude/Amplitude-TypeScript/commit/6eee2b9b9970ebaf18525f71b82de96ea9687862))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

# [1.8.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.7.0...@amplitude/session-replay-browser@1.8.0) (2024-06-12)

### Features

- **session replay:** add ability to set inline stylesheets to false
  ([f78b0c9](https://github.com/amplitude/Amplitude-TypeScript/commit/f78b0c9a5bdd6803119292e54acf6b1b1c3c7524))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

# [1.7.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.6.1...@amplitude/session-replay-browser@1.7.0) (2024-06-11)

### Features

- **analytics-remote-config:** add fetchTime ([#768](https://github.com/amplitude/Amplitude-TypeScript/issues/768))
  ([a334676](https://github.com/amplitude/Amplitude-TypeScript/commit/a334676da68d58dc04d23723bc0252c53919beeb))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [1.6.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.6.0...@amplitude/session-replay-browser@1.6.1) (2024-06-07)

### Bug Fixes

- **session replay:** add tests and address comments
  ([e8cd8cf](https://github.com/amplitude/Amplitude-TypeScript/commit/e8cd8cfd598a3d43193505398b0639c8c11e0135))
- **session replay:** rethrow external errors and fix block selectors
  ([031afdb](https://github.com/amplitude/Amplitude-TypeScript/commit/031afdbbd46fd011fd32d7d2216e7df1a3a6c6ac))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

# [1.6.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.5.2...@amplitude/session-replay-browser@1.6.0) (2024-06-07)

### Features

- **session-replay-browser:** additional privacy configs
  ([#756](https://github.com/amplitude/Amplitude-TypeScript/issues/756))
  ([4812beb](https://github.com/amplitude/Amplitude-TypeScript/commit/4812bebeb5c31c1a37eef77687ed50051f170959))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [1.5.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.5.2-beta.0...@amplitude/session-replay-browser@1.5.2) (2024-06-06)

**Note:** Version bump only for package @amplitude/session-replay-browser

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [1.5.2-beta.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.5.1...@amplitude/session-replay-browser@1.5.2-beta.0) (2024-06-06)

### Bug Fixes

- **session replay:** add error handling for indexeddb
  ([bffa884](https://github.com/amplitude/Amplitude-TypeScript/commit/bffa8848a6bcb2ed20c9dd4a64559546f918991b))
- **session replay:** try catch for keyval errors
  ([92b071c](https://github.com/amplitude/Amplitude-TypeScript/commit/92b071cf0b3b85df78aeef8a0276070474471c41))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [1.5.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.5.0...@amplitude/session-replay-browser@1.5.1) (2024-05-28)

**Note:** Version bump only for package @amplitude/session-replay-browser

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

# [1.5.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.4.0...@amplitude/session-replay-browser@1.5.0) (2024-05-16)

### Features

- **session-replay-browser:** fetch privacy configs remotely and join with local
  ([c224041](https://github.com/amplitude/Amplitude-TypeScript/commit/c22404195e894c85d1d463b3b6d14e52beeeef50))
- **session-replay-browser:** typing fixes and PR changes
  ([882d4dc](https://github.com/amplitude/Amplitude-TypeScript/commit/882d4dc3702dd833cfb6c9a4d0941d2955c44389))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

# [1.4.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.3.2...@amplitude/session-replay-browser@1.4.0) (2024-05-16)

### Bug Fixes

- **session replay:** add batching logic for promises
  ([602f0c9](https://github.com/amplitude/Amplitude-TypeScript/commit/602f0c99729cf038a1b97a78cff8c4d4dc3ee74a))

### Features

- **session replay:** implement custom store using idb package
  ([b92d511](https://github.com/amplitude/Amplitude-TypeScript/commit/b92d511af7c58e1e3d51c7e950c1965f224b7d37))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [1.3.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.3.1...@amplitude/session-replay-browser@1.3.2) (2024-05-15)

**Note:** Version bump only for package @amplitude/session-replay-browser

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [1.3.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.3.0...@amplitude/session-replay-browser@1.3.1) (2024-05-10)

### Bug Fixes

- **session replay:** add a timeout to remote config fetch
  ([66ca51e](https://github.com/amplitude/Amplitude-TypeScript/commit/66ca51e22e2a9fc54bed18efb68398a29c158794))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

# [1.3.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.2.8...@amplitude/session-replay-browser@1.3.0) (2024-05-06)

### Bug Fixes

- **session replay:** add eu remote config url
  ([6fc92ce](https://github.com/amplitude/Amplitude-TypeScript/commit/6fc92ceb8404635ab27a94e44bc26b8b82226b13))
- **session replay:** set captureEnabled to true if api fails
  ([51b4c87](https://github.com/amplitude/Amplitude-TypeScript/commit/51b4c879b633daf4c21b558965179a28faefdaca))
- **session replay:** support undefined session id in initialization
  ([8befdc1](https://github.com/amplitude/Amplitude-TypeScript/commit/8befdc1e982356c217bc5c2f9b50c11e6415072a))
- **session replay:** use correct url and other fixes from bug bash
  ([438d692](https://github.com/amplitude/Amplitude-TypeScript/commit/438d692b96d04ba945aaf4b1d44d58d7f040cb35))

### Features

- **session replay:** add ability to wait for setSessionId process to complete
  ([a60b0c9](https://github.com/amplitude/Amplitude-TypeScript/commit/a60b0c9f3fe668c87d82d75a4f566262107e748c))
- **session replay:** create joined config class and generate config upon init and setSessionId
  ([90b341b](https://github.com/amplitude/Amplitude-TypeScript/commit/90b341bf545877401d34eaf0b46b77167ced3c1f))
- **session replay:** introduce remote config fetch class
  ([5c0e038](https://github.com/amplitude/Amplitude-TypeScript/commit/5c0e038a8a1a53408ae582e2acbe12d7d27b773b))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [1.2.8](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.2.7...@amplitude/session-replay-browser@1.2.8) (2024-04-23)

### Bug Fixes

- **session replay:** throw error for styled-components
  ([0a53e33](https://github.com/amplitude/Amplitude-TypeScript/commit/0a53e33cf7fb50f5c8bde7bc6627625660ae9a4d))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [1.2.7](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.2.6...@amplitude/session-replay-browser@1.2.7) (2024-04-22)

### Bug Fixes

- **session replay:** staging URL remove extra slash
  ([15550fb](https://github.com/amplitude/Amplitude-TypeScript/commit/15550fb732ed3d65cd645c3acb3b11260b401cb8))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [1.2.6](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.2.5...@amplitude/session-replay-browser@1.2.6) (2024-04-18)

### Bug Fixes

- **session replay:** prevent multiple of the same sequences from being added to send queue
  ([2c73dfd](https://github.com/amplitude/Amplitude-TypeScript/commit/2c73dfdf5c2d6d6a8dc9ae958a767394d4e5e341))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [1.2.5](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.2.4...@amplitude/session-replay-browser@1.2.5) (2024-04-15)

### Bug Fixes

- **session replay:** remove event listeners on init)
  ([67064c0](https://github.com/amplitude/Amplitude-TypeScript/commit/67064c0e0e160d1d8d89016b9e804d311168d217))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [1.2.4](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.2.3...@amplitude/session-replay-browser@1.2.4) (2024-04-12)

### Bug Fixes

- **session replay:** always stop recording before starting anew
  ([e4f6033](https://github.com/amplitude/Amplitude-TypeScript/commit/e4f6033a473a74b671b60469ecf612f4351547f9))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [1.2.3](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.2.2...@amplitude/session-replay-browser@1.2.3) (2024-04-09)

**Note:** Version bump only for package @amplitude/session-replay-browser

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [1.2.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.2.1...@amplitude/session-replay-browser@1.2.2) (2024-04-08)

### Bug Fixes

- **session replay:** fix this binding for cleanup store
  ([d368b6a](https://github.com/amplitude/Amplitude-TypeScript/commit/d368b6a306ffb085485fd9a2e0a3139272168e15))
- **session replay:** remove unused comments
  ([d535c45](https://github.com/amplitude/Amplitude-TypeScript/commit/d535c4509e6d19de3fc7575ca6d97725e6adfb47))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [1.2.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.2.0...@amplitude/session-replay-browser@1.2.1) (2024-04-02)

### Bug Fixes

- **session replay:** expose deviceid on setSessionId type
  ([4b7dd56](https://github.com/amplitude/Amplitude-TypeScript/commit/4b7dd56572aefc14ba597fba6420a05c23c950c9))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

# [1.2.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.1.0...@amplitude/session-replay-browser@1.2.0) (2024-03-26)

### Features

- **session replay:** add argument to setSessionId to allow for updating deviceId
  ([5e5099e](https://github.com/amplitude/Amplitude-TypeScript/commit/5e5099eac768c1243f858a6be185db2ada8c8358))
- **session replay:** update README
  ([4c99e3d](https://github.com/amplitude/Amplitude-TypeScript/commit/4c99e3d0a00e2409101cf654a67e8a5420ccc447))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

# [1.1.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.1.0-beta.0...@amplitude/session-replay-browser@1.1.0) (2024-03-14)

**Note:** Version bump only for package @amplitude/session-replay-browser

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

# [1.1.0-beta.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.0.2...@amplitude/session-replay-browser@1.1.0-beta.0) (2024-03-13)

### Features

- **session replay:** fix event tagging
  ([1373265](https://github.com/amplitude/Amplitude-TypeScript/commit/1373265b6e6ada9b354646aa5118d3eefa791511))
- **session replay:** improve initialization
  ([dbdd2fd](https://github.com/amplitude/Amplitude-TypeScript/commit/dbdd2fd82fa9e5d222d6ac83b8ec2cbeb5acc071))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [1.0.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@1.0.1...@amplitude/session-replay-browser@1.0.2) (2024-02-10)

**Note:** Version bump only for package @amplitude/session-replay-browser

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [1.0.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@0.8.0-beta.0...@amplitude/session-replay-browser@1.0.1) (2024-02-07)

**Note:** Version bump only for package @amplitude/session-replay-browser

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

# [0.8.0-beta.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@0.7.2...@amplitude/session-replay-browser@0.8.0-beta.0) (2024-02-05)

### Bug Fixes

- **session replay:** strict undefined and type check for sample
  ([d9b96ba](https://github.com/amplitude/Amplitude-TypeScript/commit/d9b96bac0a4550aa02a8e038bdd0d14a963b1ebc))

### Features

- session seplay debug mode
  ([98654dd](https://github.com/amplitude/Amplitude-TypeScript/commit/98654dd7358b393c542fada1b46d570d8fe213f7))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [0.7.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@0.7.1...@amplitude/session-replay-browser@0.7.2) (2024-01-05)

### Bug Fixes

- **session replay:** additional undefined check for events
  ([7525152](https://github.com/amplitude/Amplitude-TypeScript/commit/7525152254edccc590cee26a4752e8fe4bff594c))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [0.7.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@0.7.0...@amplitude/session-replay-browser@0.7.1) (2023-12-19)

**Note:** Version bump only for package @amplitude/session-replay-browser

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

# [0.7.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@0.6.0...@amplitude/session-replay-browser@0.7.0) (2023-12-06)

### Features

- convert session replay plugin to be a destination plugin with flush support
  ([#633](https://github.com/amplitude/Amplitude-TypeScript/issues/633))
  ([bfa643f](https://github.com/amplitude/Amplitude-TypeScript/commit/bfa643fa92d3cc6b84e924d7a22f502cee289035))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

# [0.6.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@0.5.0...@amplitude/session-replay-browser@0.6.0) (2023-12-05)

### Features

- expose rrweb blockselector
  ([09b33b7](https://github.com/amplitude/Amplitude-TypeScript/commit/09b33b71ab885e8c954fe28c1e1e54360784755b))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

# [0.5.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@0.5.0-beta.0...@amplitude/session-replay-browser@0.5.0) (2023-11-16)

**Note:** Version bump only for package @amplitude/session-replay-browser

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

# [0.5.0-beta.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@0.4.0...@amplitude/session-replay-browser@0.5.0-beta.0) (2023-11-10)

### Features

- **session replay:** remove recording terms
  ([83d156a](https://github.com/amplitude/Amplitude-TypeScript/commit/83d156a4d2bf077fa023faad0ef514a4dd074b6f))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

# [0.4.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@0.3.1...@amplitude/session-replay-browser@0.4.0) (2023-11-02)

### Bug Fixes

- **session replay:** testing changes for sessionReplayId
  ([60f6b04](https://github.com/amplitude/Amplitude-TypeScript/commit/60f6b04bbe5069f97279c67098ef6a8df259b678))

### Features

- add session replay ID generic identifier to init/turnover
  ([03a67c9](https://github.com/amplitude/Amplitude-TypeScript/commit/03a67c97e6c5589662be0a1a7e4cd7a725774d85))
- **session replay:** error check for session replay id generation
  ([b602627](https://github.com/amplitude/Amplitude-TypeScript/commit/b60262785f7adc02eb89e3f7e6df2e31641fe54f))
- **session replay:** parse sessionReplayId for sessionId and deviceId
  ([990ddaf](https://github.com/amplitude/Amplitude-TypeScript/commit/990ddaf102465e52d84e496d280c8aada5f94944))
- **session replay:** remove session replay id interface and expose sr properties to plugin
  ([a7ea04a](https://github.com/amplitude/Amplitude-TypeScript/commit/a7ea04a9c03a0b69a1cab4462d8e1cae2656c79f))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [0.3.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@0.3.0...@amplitude/session-replay-browser@0.3.1) (2023-10-26)

### Bug Fixes

- **session replay:** use internal fork of rrweb
  ([8f96d1c](https://github.com/amplitude/Amplitude-TypeScript/commit/8f96d1ceb7d31dabd2fc8c34aba3d01cfa886f79))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

# [0.3.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@0.2.5...@amplitude/session-replay-browser@0.3.0) (2023-10-17)

### Features

- **session replay:** add metadata to headers
  ([222920a](https://github.com/amplitude/Amplitude-TypeScript/commit/222920a52c34cce5f4b111f9f2768836b248dcdb))
- **session replay:** add metadata to headers
  ([6d15bfb](https://github.com/amplitude/Amplitude-TypeScript/commit/6d15bfb5daccd52d1dc4f7ae1ead8d5f4b2bf6a2))
- **session replay:** add metadata to headers
  ([d4a1b33](https://github.com/amplitude/Amplitude-TypeScript/commit/d4a1b33930bb8d20dd28a10ff9075854348b5272))
- **session replay:** change non-actionable errors to warnings
  ([e4debe2](https://github.com/amplitude/Amplitude-TypeScript/commit/e4debe25165311199f69b95a765fb6de3852f219))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [0.2.5](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@0.2.4...@amplitude/session-replay-browser@0.2.5) (2023-09-27)

### Bug Fixes

- **session replay:** opt out should take effect immediately
  ([7b3b571](https://github.com/amplitude/Amplitude-TypeScript/commit/7b3b571e38a9bf968581cabbff50c6c1fff7251f))
- **session replay:** test identity store false case and opt out in middle of recording
  ([938b5d5](https://github.com/amplitude/Amplitude-TypeScript/commit/938b5d524780385bff04d5a51588407712d6db66))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [0.2.4](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@0.2.3...@amplitude/session-replay-browser@0.2.4) (2023-09-21)

**Note:** Version bump only for package @amplitude/session-replay-browser

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [0.2.3](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@0.2.2...@amplitude/session-replay-browser@0.2.3) (2023-09-18)

### Bug Fixes

- **session replay:** Update endpoint for session replay and only retry for 5xx responses
  ([60df827](https://github.com/amplitude/Amplitude-TypeScript/commit/60df827d56f773d919eba09e1d70132ff3ed6670))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [0.2.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@0.2.1...@amplitude/session-replay-browser@0.2.2) (2023-09-12)

### Bug Fixes

- **session replay:** remove beta tag from package.json to update public facing version
  ([fa72e9b](https://github.com/amplitude/Amplitude-TypeScript/commit/fa72e9bacc6132ef37122f0a63419150f2f690e2))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [0.2.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@0.2.0...@amplitude/session-replay-browser@0.2.1) (2023-09-12)

### Bug Fixes

- **session replay:** expose getSessionReplayProperties externally
  ([597201a](https://github.com/amplitude/Amplitude-TypeScript/commit/597201a04b5c7c51b3f047caaf39986af6fb6534))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

# [0.2.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@0.1.1...@amplitude/session-replay-browser@0.2.0) (2023-09-11)

### Features

- **session replay:** add getSessionReplayProperties method
  ([ab6c064](https://github.com/amplitude/Amplitude-TypeScript/commit/ab6c0643e6a2b869cc10a719c2edec25b2de2e25))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [0.1.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/session-replay-browser@0.1.0...@amplitude/session-replay-browser@0.1.1) (2023-09-08)

**Note:** Version bump only for package @amplitude/session-replay-browser

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

# 0.1.0 (2023-08-25)

### Bug Fixes

- **session replay:** pr feedback
  ([4fb16f8](https://github.com/amplitude/Amplitude-TypeScript/commit/4fb16f8b15082af6db1d01ebc05c0c1f7b2800d2))
- **session replay:** update documentation
  ([78ad90a](https://github.com/amplitude/Amplitude-TypeScript/commit/78ad90a58053d4971bf54231bcf96b42ff90b6b1))
- **session replay:** update log message
  ([777e3d8](https://github.com/amplitude/Amplitude-TypeScript/commit/777e3d85f3bd6c15dce9a6ba536a4fa211000372))
- **session replay:** use AmplitudeReturn type for async init
  ([5b332e4](https://github.com/amplitude/Amplitude-TypeScript/commit/5b332e44eeec0c016390501ebf87c42b679baa52))

### Features

- **session replay:** introduce standalone version of session replay package
  ([8c53ef1](https://github.com/amplitude/Amplitude-TypeScript/commit/8c53ef1f792e597bbe497dfe6c668e53702586bf))
