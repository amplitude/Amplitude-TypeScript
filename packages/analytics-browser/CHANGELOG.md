# Change Log

All notable changes to this project will be documented in this file.
See [Conventional Commits](https://conventionalcommits.org) for commit guidelines.

# [2.51.0-video-analytics-13.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.50.1...@amplitude/analytics-browser@2.51.0-video-analytics-13.0) (2026-11-30)


### Bug Fixes

* add error handling to video element ([#1981](https://github.com/amplitude/Amplitude-TypeScript/issues/1981)) ([f880e75](https://github.com/amplitude/Amplitude-TypeScript/commit/f880e7555eac43545ff12f71138e847c2cc3cde1))
* **analytics-browser:** rename Video events to align with new standards ([#1971](https://github.com/amplitude/Amplitude-TypeScript/issues/1971)) ([5728a20](https://github.com/amplitude/Amplitude-TypeScript/commit/5728a2024068b3aaab486475a50cf996e046dc8a))
* **analytics-browser:** retry unacknowledged video heartbeat events ([#2172](https://github.com/amplitude/Amplitude-TypeScript/issues/2172)) ([697237f](https://github.com/amplitude/Amplitude-TypeScript/commit/697237fb58d301eeb4fb58c2914c42823f727ab4))
* **analytics-core:** track video playback on playing (SDK-723) ([#2177](https://github.com/amplitude/Amplitude-TypeScript/issues/2177)) ([faed380](https://github.com/amplitude/Amplitude-TypeScript/commit/faed380274ba2be492f79efe296175fbf411fda5))
* **browser:** finalize untracked media stops before teardown ([#2162](https://github.com/amplitude/Amplitude-TypeScript/issues/2162)) ([ac5b95d](https://github.com/amplitude/Amplitude-TypeScript/commit/ac5b95d7b9c114c66c1dae770ecce6af36c894cb))
* fix infinite calculation ([#1978](https://github.com/amplitude/Amplitude-TypeScript/issues/1978)) ([ff5bcd9](https://github.com/amplitude/Amplitude-TypeScript/commit/ff5bcd9728481bb31fec6f6c24f9135fc5542529))
* move delayedEventsServerUrl to end of function params ([#1982](https://github.com/amplitude/Amplitude-TypeScript/issues/1982)) ([731e572](https://github.com/amplitude/Amplitude-TypeScript/commit/731e5721a5233d56ba7d4454a52bb36891d97ec7))
* re-order delayedEventsServerUrl parsing ([#1976](https://github.com/amplitude/Amplitude-TypeScript/issues/1976)) ([ef8f403](https://github.com/amplitude/Amplitude-TypeScript/commit/ef8f403d3a686e1f58b84aa09ed1eb12632c94b0))
* remove extra event_properties ([#1984](https://github.com/amplitude/Amplitude-TypeScript/issues/1984)) ([6f6458d](https://github.com/amplitude/Amplitude-TypeScript/commit/6f6458d35183e8563730494828e24d58c7edb3b8))
* show content_changed as cause of stop on src change ([#2061](https://github.com/amplitude/Amplitude-TypeScript/issues/2061)) ([b51386c](https://github.com/amplitude/Amplitude-TypeScript/commit/b51386c86e1bde324fd2d714be20e8ab7255097a))
* start_time ([#1980](https://github.com/amplitude/Amplitude-TypeScript/issues/1980)) ([dfba53f](https://github.com/amplitude/Amplitude-TypeScript/commit/dfba53f33a79fc5a55761999ae1b701a4acd0d84))
* **video-analytics:** capture play_time_total and play_time ([#2054](https://github.com/amplitude/Amplitude-TypeScript/issues/2054)) ([23c08a7](https://github.com/amplitude/Amplitude-TypeScript/commit/23c08a7930ab7b83ad5ba15412c8814c28dcda37))
* **video-analytics:** capture video ended when video changes ([#2053](https://github.com/amplitude/Amplitude-TypeScript/issues/2053)) ([23c6e15](https://github.com/amplitude/Amplitude-TypeScript/commit/23c6e1581d6e5aa49ba549bbfb4e7db581e86d74))
* **video-analytics:** refine taxonomy to align with definition better ([#2012](https://github.com/amplitude/Amplitude-TypeScript/issues/2012)) ([b4bbc54](https://github.com/amplitude/Amplitude-TypeScript/commit/b4bbc54202007f7b3ca6b0361a34c7616d8ecdf3))
* **video-analytics:** tweak taxonomy to match mobile ([#2006](https://github.com/amplitude/Amplitude-TypeScript/issues/2006)) ([75a61cc](https://github.com/amplitude/Amplitude-TypeScript/commit/75a61ccb24748d0605ce7e0a7df7d8211ed95683))
* **video-analytics:** update taxonomy + remove start_time ([#2058](https://github.com/amplitude/Amplitude-TypeScript/issues/2058)) ([648e0e3](https://github.com/amplitude/Amplitude-TypeScript/commit/648e0e30b45a599944e5510d527382d8db45ddec))
* **video:** make video flush on pageHide ([#2025](https://github.com/amplitude/Amplitude-TypeScript/issues/2025)) ([b6cdc48](https://github.com/amplitude/Amplitude-TypeScript/commit/b6cdc483e0c2552bf5cc9453a2f584a3c7480703))


### Features

* **analytics-browser:** add heartbeat service to video tracker ([#1839](https://github.com/amplitude/Amplitude-TypeScript/issues/1839)) ([cecda1b](https://github.com/amplitude/Amplitude-TypeScript/commit/cecda1ba78e17ddb615e7a88d2b2e0fbc18ac03b))
* **browser-analytics:** add engaged-time tracking ([#2062](https://github.com/amplitude/Amplitude-TypeScript/issues/2062)) ([25e7804](https://github.com/amplitude/Amplitude-TypeScript/commit/25e7804721d65be5c564c7341fab1d3199f37fe3))
* **browser:** define engaged-time remote config contract (SDK-692) ([#2170](https://github.com/amplitude/Amplitude-TypeScript/issues/2170)) ([30781d0](https://github.com/amplitude/Amplitude-TypeScript/commit/30781d045d18b2686e2afb6996ee50f6afdc4915))
* **browser:** integrate independent engaged-time tracking (SDK-692) ([#2173](https://github.com/amplitude/Amplitude-TypeScript/issues/2173)) ([7a8fc25](https://github.com/amplitude/Amplitude-TypeScript/commit/7a8fc256ba8f4e4e6a934df42d2e291d2fef20cd))
* **browser:** support engaged-time remote config (SDK-391) ([#2109](https://github.com/amplitude/Amplitude-TypeScript/issues/2109)) ([e166c4e](https://github.com/amplitude/Amplitude-TypeScript/commit/e166c4e4647e964c85e0d909ceab1ea5bb38e1a8))
* **browser:** support shared custom HTTP clients ([#2207](https://github.com/amplitude/Amplitude-TypeScript/issues/2207)) ([3b775b3](https://github.com/amplitude/Amplitude-TypeScript/commit/3b775b3bc246ca32db8cd3dfa30d46fb16863110))





## [2.50.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.50.0...@amplitude/analytics-browser@2.50.1) (2026-11-25)

**Note:** Version bump only for package @amplitude/analytics-browser





# [2.50.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.49.4...@amplitude/analytics-browser@2.50.0) (2026-11-23)


### Features

* **analytics-browser:** remove custom enrichment plugin ([#2190](https://github.com/amplitude/Amplitude-TypeScript/issues/2190)) ([d656d16](https://github.com/amplitude/Amplitude-TypeScript/commit/d656d16bea9aba05a7266f76b12fc6c15ca052d7))





## [2.49.4](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.49.3...@amplitude/analytics-browser@2.49.4) (2026-11-19)

**Note:** Version bump only for package @amplitude/analytics-browser





## [2.49.3](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.49.2...@amplitude/analytics-browser@2.49.3) (2026-11-16)

**Note:** Version bump only for package @amplitude/analytics-browser





## [2.49.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.49.1...@amplitude/analytics-browser@2.49.2) (2026-11-06)

**Note:** Version bump only for package @amplitude/analytics-browser





## [2.49.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.49.0...@amplitude/analytics-browser@2.49.1) (2026-11-02)

**Note:** Version bump only for package @amplitude/analytics-browser





# [2.49.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.48.1...@amplitude/analytics-browser@2.49.0) (2026-10-30)


### Features

* **analytics-browser:** add lite entrypoint to reduce bundle size for precision tracking ([#2110](https://github.com/amplitude/Amplitude-TypeScript/issues/2110)) ([f82ccac](https://github.com/amplitude/Amplitude-TypeScript/commit/f82ccac226c6a0dfd94963b1a0b39b6ae34e948c))
* **core:** add shared network request event factory ([#2093](https://github.com/amplitude/Amplitude-TypeScript/issues/2093)) ([42a171b](https://github.com/amplitude/Amplitude-TypeScript/commit/42a171b7f3dd22f8f14c86155d93c727e5871541))





## [2.48.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.48.0...@amplitude/analytics-browser@2.48.1) (2026-10-20)

**Note:** Version bump only for package @amplitude/analytics-browser





# [2.48.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.47.5...@amplitude/analytics-browser@2.48.0) (2026-10-15)


### Bug Fixes

* **unified:** bump connector and experiment deps for exposure groups ([#2060](https://github.com/amplitude/Amplitude-TypeScript/issues/2060)) ([8a5d342](https://github.com/amplitude/Amplitude-TypeScript/commit/8a5d3420da90edca33507f8aed848a8943594420))


### Features

* **analytics-browser:** forward connector event groups to track ([#2039](https://github.com/amplitude/Amplitude-TypeScript/issues/2039)) ([440788e](https://github.com/amplitude/Amplitude-TypeScript/commit/440788e6d9fb0a2555fda467fe8f108c6c1408f2))





## [2.47.5](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.47.4...@amplitude/analytics-browser@2.47.5) (2026-10-09)

**Note:** Version bump only for package @amplitude/analytics-browser





## [2.47.4](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.47.3...@amplitude/analytics-browser@2.47.4) (2026-10-08)


### Bug Fixes

* **plugin-custom-enrichment-browser:** stage dual-use releases ([#2043](https://github.com/amplitude/Amplitude-TypeScript/issues/2043)) ([3bb47d4](https://github.com/amplitude/Amplitude-TypeScript/commit/3bb47d48dd169c864f3be12a6661bc24f799c1c9))





## [2.47.3](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.47.2...@amplitude/analytics-browser@2.47.3) (2026-10-07)

**Note:** Version bump only for package @amplitude/analytics-browser





## [2.47.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.47.1...@amplitude/analytics-browser@2.47.2) (2026-09-29)

**Note:** Version bump only for package @amplitude/analytics-browser





## [2.47.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.47.0...@amplitude/analytics-browser@2.47.1) (2026-09-25)

**Note:** Version bump only for package @amplitude/analytics-browser





# [2.47.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.46.0...@amplitude/analytics-browser@2.47.0) (2026-09-23)


### Features

* hackathon client configurator ([#1930](https://github.com/amplitude/Amplitude-TypeScript/issues/1930)) ([d9de021](https://github.com/amplitude/Amplitude-TypeScript/commit/d9de021c068f9b282125f748829a17777f7f661b))
* **plugin-web-vitals-browser:** [@experimental](https://github.com/experimental) add reportSoftNav option for soft navigation reporting ([#1965](https://github.com/amplitude/Amplitude-TypeScript/issues/1965)) ([0e341de](https://github.com/amplitude/Amplitude-TypeScript/commit/0e341dec23e1d5a643c87c80507bbdb9c753c6ab))





# [2.46.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.45.10...@amplitude/analytics-browser@2.46.0) (2026-09-21)


### Features

* **analytics-react-native:** support Remote Config autocapture ([#1988](https://github.com/amplitude/Amplitude-TypeScript/issues/1988)) ([eef3342](https://github.com/amplitude/Amplitude-TypeScript/commit/eef33427cdf3294c285f94ae6dbe1bd45738a60d))





## [2.45.10](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.45.9...@amplitude/analytics-browser@2.45.10) (2026-09-16)


### Bug Fixes

* pin custom enrichment plugin ([#1995](https://github.com/amplitude/Amplitude-TypeScript/issues/1995)) ([4cfc431](https://github.com/amplitude/Amplitude-TypeScript/commit/4cfc431e2f397dce2f8f9413956e578389e6b65b))





## [2.45.9](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.45.8...@amplitude/analytics-browser@2.45.9) (2026-09-16)


### Bug Fixes

* **browser:** normalize empty instance names ([#1956](https://github.com/amplitude/Amplitude-TypeScript/issues/1956)) ([942c8bc](https://github.com/amplitude/Amplitude-TypeScript/commit/942c8bc3a1ac341988c02a5ea42db1813bb61519))





## [2.45.8](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.45.7...@amplitude/analytics-browser@2.45.8) (2026-08-27)

**Note:** Version bump only for package @amplitude/analytics-browser





## [2.45.7](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.45.6...@amplitude/analytics-browser@2.45.7) (2026-08-24)


### Bug Fixes

* **analytics-browser:** tolerate nullish querySelectorAll in mutation observers ([#1919](https://github.com/amplitude/Amplitude-TypeScript/issues/1919)) ([1b7b929](https://github.com/amplitude/Amplitude-TypeScript/commit/1b7b929d786e51c5f08a2282c404c280b4b37d2f))





## [2.45.6](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.45.5...@amplitude/analytics-browser@2.45.6) (2026-08-12)


### Bug Fixes

* **deps:** remediate Semgrep supply chain findings ([#1921](https://github.com/amplitude/Amplitude-TypeScript/issues/1921)) ([e131df0](https://github.com/amplitude/Amplitude-TypeScript/commit/e131df0b414933418e4c7159f1bfbdacc633a7d9))





## [2.45.5](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.45.4...@amplitude/analytics-browser@2.45.5) (2026-07-28)

**Note:** Version bump only for package @amplitude/analytics-browser





## [2.45.4](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.45.3...@amplitude/analytics-browser@2.45.4) (2026-07-22)

**Note:** Version bump only for package @amplitude/analytics-browser





## [2.45.3](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.45.2...@amplitude/analytics-browser@2.45.3) (2026-07-20)

**Note:** Version bump only for package @amplitude/analytics-browser





## [2.45.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.45.1...@amplitude/analytics-browser@2.45.2) (2026-07-17)

**Note:** Version bump only for package @amplitude/analytics-browser





## [2.45.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.45.0...@amplitude/analytics-browser@2.45.1) (2026-07-15)

**Note:** Version bump only for package @amplitude/analytics-browser





# [2.45.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.44.6...@amplitude/analytics-browser@2.45.0) (2026-07-14)


### Features

* **analytics-browser:** enable event property attribution by default (SDKW-27) ([#1860](https://github.com/amplitude/Amplitude-TypeScript/issues/1860)) ([dfe6124](https://github.com/amplitude/Amplitude-TypeScript/commit/dfe6124169546843bb16fc44112670dc3a6e516c))





## [2.44.6](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.44.5...@amplitude/analytics-browser@2.44.6) (2026-07-13)

**Note:** Version bump only for package @amplitude/analytics-browser





## [2.44.5](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.44.4...@amplitude/analytics-browser@2.44.5) (2026-07-09)

**Note:** Version bump only for package @amplitude/analytics-browser





## [2.44.4](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.44.3...@amplitude/analytics-browser@2.44.4) (2026-06-30)

**Note:** Version bump only for package @amplitude/analytics-browser





## [2.44.3](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.44.2...@amplitude/analytics-browser@2.44.3) (2026-06-25)

**Note:** Version bump only for package @amplitude/analytics-browser





## [2.44.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.44.1...@amplitude/analytics-browser@2.44.2) (2026-06-24)

**Note:** Version bump only for package @amplitude/analytics-browser





## [2.44.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.44.0...@amplitude/analytics-browser@2.44.1) (2026-06-11)


### Bug Fixes

* **analytics-browser:** use safe JSON stringify in remote config log messages ([#1826](https://github.com/amplitude/Amplitude-TypeScript/issues/1826)) ([477cda8](https://github.com/amplitude/Amplitude-TypeScript/commit/477cda8d05565b22d1dd5ec1febcc2cb955f8e19))





# [2.44.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.43.0...@amplitude/analytics-browser@2.44.0) (2026-06-11)


### Bug Fixes

* **analytics-browser:** only flush on actual offline->online transition ([#1812](https://github.com/amplitude/Amplitude-TypeScript/issues/1812)) ([675885e](https://github.com/amplitude/Amplitude-TypeScript/commit/675885e6339f3be7c4cab26c5cb4a7f577a93c73))
* **analytics-browser:** return trackVideo errors instead of throwing ([#1804](https://github.com/amplitude/Amplitude-TypeScript/issues/1804)) ([af76af9](https://github.com/amplitude/Amplitude-TypeScript/commit/af76af9c803fc4cf72e832a20bdd69dd4db82903))


### Features

* **analytics-browser, analytics-core:** support referrerPolicy in FetchTransport ([#1805](https://github.com/amplitude/Amplitude-TypeScript/issues/1805)) ([871e432](https://github.com/amplitude/Amplitude-TypeScript/commit/871e4326debc1c90028fa305056d9bbe234e0e1e))





# [2.43.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.42.5...@amplitude/analytics-browser@2.43.0) (2026-06-05)


### Features

* **analytics-browser:** enable fetch keepalive by default to survive page navigation ([#1781](https://github.com/amplitude/Amplitude-TypeScript/issues/1781)) ([8b51b6e](https://github.com/amplitude/Amplitude-TypeScript/commit/8b51b6e75726454c32cdeea2c01a9b3ccb5a96d7))





## [2.42.5](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.42.4...@amplitude/analytics-browser@2.42.5) (2026-05-28)


### Bug Fixes

* **analytics-browser:** dummy commit to force analytics-browser upgrade ([#1780](https://github.com/amplitude/Amplitude-TypeScript/issues/1780)) ([00d4ed6](https://github.com/amplitude/Amplitude-TypeScript/commit/00d4ed64563ba2ce80d1f597de0dd2c2ed319995))





## [2.42.4](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.42.3...@amplitude/analytics-browser@2.42.4) (2026-05-21)

**Note:** Version bump only for package @amplitude/analytics-browser





## [2.42.3](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.42.2...@amplitude/analytics-browser@2.42.3) (2026-05-13)

**Note:** Version bump only for package @amplitude/analytics-browser





## [2.42.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.42.1...@amplitude/analytics-browser@2.42.2) (2026-05-11)


### Bug Fixes

* **analytics-browser:** remove plugin-session-replay-browser template ([#1746](https://github.com/amplitude/Amplitude-TypeScript/issues/1746)) ([809abdc](https://github.com/amplitude/Amplitude-TypeScript/commit/809abdca353926f9518547bcb967b6bd14b23e57))





## [2.42.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.42.0...@amplitude/analytics-browser@2.42.1) (2026-05-05)


### Bug Fixes

* **analytics-browser:** make autocapture opt-in within Chrome Extension ([#1710](https://github.com/amplitude/Amplitude-TypeScript/issues/1710)) ([de5ff6e](https://github.com/amplitude/Amplitude-TypeScript/commit/de5ff6e4fc9bfcf5d880fb291c796614ef86cc59))





# [2.42.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.41.1...@amplitude/analytics-browser@2.42.0) (2026-04-28)


### Features

* remove experimental request body compression backdoor ([#1699](https://github.com/amplitude/Amplitude-TypeScript/issues/1699)) ([98ecb9d](https://github.com/amplitude/Amplitude-TypeScript/commit/98ecb9dc1f3658cf6d0dfae1e9784335c9d33b5e))





## [2.41.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.41.0...@amplitude/analytics-browser@2.41.1) (2026-04-22)

**Note:** Version bump only for package @amplitude/analytics-browser





# [2.41.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.40.0...@amplitude/analytics-browser@2.41.0) (2026-04-21)


### Features

* add long task tracking ([#1622](https://github.com/amplitude/Amplitude-TypeScript/issues/1622)) ([d995e1f](https://github.com/amplitude/Amplitude-TypeScript/commit/d995e1f2c098441808d65f6c171e171587e37ac2))





# [2.40.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.39.0...@amplitude/analytics-browser@2.40.0) (2026-04-14)


### Features

* **analytics-browser:** event property attribution ([#1628](https://github.com/amplitude/Amplitude-TypeScript/issues/1628)) ([6d37e79](https://github.com/amplitude/Amplitude-TypeScript/commit/6d37e797976e0e77dc11046b9259eb4b80259996))





# [2.39.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.38.1...@amplitude/analytics-browser@2.39.0) (2026-04-09)


### Bug Fixes

* **plugin-custom-enrichment:** allow disable custom enrichment plugin over remote config settings ([#1638](https://github.com/amplitude/Amplitude-TypeScript/issues/1638)) ([385c4de](https://github.com/amplitude/Amplitude-TypeScript/commit/385c4ded2b2622fde1ac0930495805e11353d55f))


### Features

* **analytics-browser:** [experimental] add video tracking function ([#1652](https://github.com/amplitude/Amplitude-TypeScript/issues/1652)) ([3af90e2](https://github.com/amplitude/Amplitude-TypeScript/commit/3af90e2f662d9ed82c56a506c8d2ef6d5da85bd8))





## [2.38.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.38.0...@amplitude/analytics-browser@2.38.1) (2026-04-01)

**Note:** Version bump only for package @amplitude/analytics-browser





# [2.38.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.37.2...@amplitude/analytics-browser@2.38.0) (2026-03-26)


### Features

* **autocapture:** add viewportContentUpdated support to remote config ([#1621](https://github.com/amplitude/Amplitude-TypeScript/issues/1621)) ([f40b150](https://github.com/amplitude/Amplitude-TypeScript/commit/f40b150ddb44da9c69bc97da69f9ba003d1eb7d6))





## [2.37.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.37.1...@amplitude/analytics-browser@2.37.2) (2026-03-24)

**Note:** Version bump only for package @amplitude/analytics-browser





## [2.37.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.37.0...@amplitude/analytics-browser@2.37.1) (2026-03-23)

**Note:** Version bump only for package @amplitude/analytics-browser





# [2.37.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.36.8...@amplitude/analytics-browser@2.37.0) (2026-03-20)


### Features

* **plugin-custom-enrichment:** add plugin based on remote config settings ([#1586](https://github.com/amplitude/Amplitude-TypeScript/issues/1586)) ([617ebfe](https://github.com/amplitude/Amplitude-TypeScript/commit/617ebfe7aaee04b0aef3db09b48ed11bad9a6ca3))





## [2.36.8](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.36.7...@amplitude/analytics-browser@2.36.8) (2026-03-19)

**Note:** Version bump only for package @amplitude/analytics-browser





## [2.36.7](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.36.6...@amplitude/analytics-browser@2.36.7) (2026-03-17)

**Note:** Version bump only for package @amplitude/analytics-browser





## [2.36.6](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.36.5...@amplitude/analytics-browser@2.36.6) (2026-03-16)

**Note:** Version bump only for package @amplitude/analytics-browser





## [2.36.5](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.36.4...@amplitude/analytics-browser@2.36.5) (2026-03-13)

**Note:** Version bump only for package @amplitude/analytics-browser





## [2.36.4](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.36.3...@amplitude/analytics-browser@2.36.4) (2026-03-12)


### Bug Fixes

* **analytics-browser:** skip localhost + single word domain on TLD check ([#1584](https://github.com/amplitude/Amplitude-TypeScript/issues/1584)) ([a07861e](https://github.com/amplitude/Amplitude-TypeScript/commit/a07861e24bebeab641b4fb4cd474532a16e4e0e5))
* **analytics-core:** remote config should not retry client side error except 429 ([#1590](https://github.com/amplitude/Amplitude-TypeScript/issues/1590)) ([b1445cb](https://github.com/amplitude/Amplitude-TypeScript/commit/b1445cb43272281ceb60da5055283fb42c494068))





## [2.36.3](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.36.2...@amplitude/analytics-browser@2.36.3) (2026-03-09)


### Bug Fixes

* **analytics-browser:** Safari cookie writing race condition + extra exception catching ([#1578](https://github.com/amplitude/Amplitude-TypeScript/issues/1578)) ([bbcc6d7](https://github.com/amplitude/Amplitude-TypeScript/commit/bbcc6d77342a78388fce3fdf8b01d208e6403acf))
* **analytics-browser:** skip known 2lds in TLD check ([#1575](https://github.com/amplitude/Amplitude-TypeScript/issues/1575)) ([1aaab18](https://github.com/amplitude/Amplitude-TypeScript/commit/1aaab1855d6739d4ac7c952e71427bff34844a74))





## [2.36.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.36.1...@amplitude/analytics-browser@2.36.2) (2026-03-05)


### Bug Fixes

* make getTopLevelDomain and isEnabled synchronous to avoid re-entrancy ([#1564](https://github.com/amplitude/Amplitude-TypeScript/issues/1564)) ([ab9b09f](https://github.com/amplitude/Amplitude-TypeScript/commit/ab9b09f9ec9b9583f92c7cdffb7194cc30e0ea9f))





## [2.36.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.36.0...@amplitude/analytics-browser@2.36.1) (2026-03-03)

**Note:** Version bump only for package @amplitude/analytics-browser





# [2.36.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.35.4...@amplitude/analytics-browser@2.36.0) (2026-03-03)


### Bug Fixes

* make default excluded referrers work better ([#1559](https://github.com/amplitude/Amplitude-TypeScript/issues/1559)) ([4bcca98](https://github.com/amplitude/Amplitude-TypeScript/commit/4bcca98e414833d7b7b3e4938ce46f55e6dad472))


### Features

* **analytics-browser:** add config attribution.excludeInternalReferrers ([#1548](https://github.com/amplitude/Amplitude-TypeScript/issues/1548)) ([df16648](https://github.com/amplitude/Amplitude-TypeScript/commit/df1664856bea96afde1dbac8dc523b4d69925c2a))
* **analytics-browser:** support gzip request body compression ([#1542](https://github.com/amplitude/Amplitude-TypeScript/issues/1542)) ([0d2a7d2](https://github.com/amplitude/Amplitude-TypeScript/commit/0d2a7d2d873c86d8854dad16109af461ad392166))
* manual opt in gzip ([#1568](https://github.com/amplitude/Amplitude-TypeScript/issues/1568)) ([303c130](https://github.com/amplitude/Amplitude-TypeScript/commit/303c130429c51b0913f3903db4ace5263e1c78e7))





## [2.35.4](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.35.3...@amplitude/analytics-browser@2.35.4) (2026-02-26)

**Note:** Version bump only for package @amplitude/analytics-browser





## [2.35.3](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.35.2...@amplitude/analytics-browser@2.35.3) (2026-02-24)

**Note:** Version bump only for package @amplitude/analytics-browser





## [2.35.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.35.1...@amplitude/analytics-browser@2.35.2) (2026-02-20)

**Note:** Version bump only for package @amplitude/analytics-browser





## [2.35.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.35.0...@amplitude/analytics-browser@2.35.1) (2026-02-19)


### Bug Fixes

* **analytics-browser:** prevent circular reference in logBrowserOptions ([#1537](https://github.com/amplitude/Amplitude-TypeScript/issues/1537)) ([23b4fdb](https://github.com/amplitude/Amplitude-TypeScript/commit/23b4fdb106a242e4f64b81842f4227bcf771432b))





# [2.35.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.34.1...@amplitude/analytics-browser@2.35.0) (2026-02-17)


### Features

* **analytics-browser:** add setIdentity() ([#1517](https://github.com/amplitude/Amplitude-TypeScript/issues/1517)) ([314b3c1](https://github.com/amplitude/Amplitude-TypeScript/commit/314b3c1b7ee5b0ef135848a66156eb2874daec5f))





## [2.34.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.34.0...@amplitude/analytics-browser@2.34.1) (2026-02-10)


### Bug Fixes

* **analytics-browser:** defer session_start and attribution when optOut is "true" ([#1509](https://github.com/amplitude/Amplitude-TypeScript/issues/1509)) ([3a3818d](https://github.com/amplitude/Amplitude-TypeScript/commit/3a3818d19bd84e4aa8405e10f8538886dd647f38))
* **analytics-browser:** prevent Form from being bound to 2x ([#1527](https://github.com/amplitude/Amplitude-TypeScript/issues/1527)) ([9ec707f](https://github.com/amplitude/Amplitude-TypeScript/commit/9ec707fc785bdd552bb6db89c9213c6293f71a3e))
* **analytics-core:** add ValidPropertyType type ([#1525](https://github.com/amplitude/Amplitude-TypeScript/issues/1525)) ([f63c657](https://github.com/amplitude/Amplitude-TypeScript/commit/f63c6570f95acab087ad47d9ce9442fe42765a2c))





# [2.34.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.33.5...@amplitude/analytics-browser@2.34.0) (2026-01-26)


### Features

* **analytics-browser:** add shouldTrackSubmit for custom form validation ([#1500](https://github.com/amplitude/Amplitude-TypeScript/issues/1500)) ([1d76745](https://github.com/amplitude/Amplitude-TypeScript/commit/1d76745dc202e27d188bfe47ae76d69806bbb566))





## [2.33.5](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.33.4...@amplitude/analytics-browser@2.33.5) (2026-01-21)

**Note:** Version bump only for package @amplitude/analytics-browser





## [2.33.4](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.33.3...@amplitude/analytics-browser@2.33.4) (2026-01-15)

**Note:** Version bump only for package @amplitude/analytics-browser





## [2.33.3](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.33.2...@amplitude/analytics-browser@2.33.3) (2026-01-14)


### Bug Fixes

* **analytics-browser:** re-entrant error in cookies.isEnabled ([#1493](https://github.com/amplitude/Amplitude-TypeScript/issues/1493)) ([ed4f62c](https://github.com/amplitude/Amplitude-TypeScript/commit/ed4f62cb57a389deb1b67f3fdb310e30caf7e3e2))





## [2.33.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.33.1...@amplitude/analytics-browser@2.33.2) (2026-01-14)


### Bug Fixes

* **analytics-browser:** two cookie problem resolution ([#1490](https://github.com/amplitude/Amplitude-TypeScript/issues/1490)) ([506638a](https://github.com/amplitude/Amplitude-TypeScript/commit/506638a2a412dc3843b0da9450325f70ff465422))
* **deps:** bump node-forge from 1.3.1 to 1.3.3 in /packages/analytics-browser/playground/react-spa ([#1438](https://github.com/amplitude/Amplitude-TypeScript/issues/1438)) ([ffacc88](https://github.com/amplitude/Amplitude-TypeScript/commit/ffacc8888217249e6c8084ef7327872e1fa375ca))





## [2.33.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.33.0...@amplitude/analytics-browser@2.33.1) (2025-12-30)

**Note:** Version bump only for package @amplitude/analytics-browser





# [2.33.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.32.2...@amplitude/analytics-browser@2.33.0) (2025-12-24)


### Features

* **analytics-browser:** add support to set headers for transport pro… ([#1444](https://github.com/amplitude/Amplitude-TypeScript/issues/1444)) ([c277239](https://github.com/amplitude/Amplitude-TypeScript/commit/c277239d317106496f7a08fc2933e72e391be9de))





## [2.32.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.32.1...@amplitude/analytics-browser@2.32.2) (2025-12-16)


### Bug Fixes

* **analytics-browser:** remoteConfig.fetchRemoteConfig was broken ([#1434](https://github.com/amplitude/Amplitude-TypeScript/issues/1434)) ([43540d0](https://github.com/amplitude/Amplitude-TypeScript/commit/43540d0cc26baf491feebda3973343153626dcb9))





## [2.32.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.32.0...@amplitude/analytics-browser@2.32.1) (2025-12-12)


### Bug Fixes

* **analytics-browser:** diagnostics track user agent ([#1428](https://github.com/amplitude/Amplitude-TypeScript/issues/1428)) ([11c14ed](https://github.com/amplitude/Amplitude-TypeScript/commit/11c14ede71725140fcdd86d3ab1dc277cc586729))





# [2.32.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.31.4...@amplitude/analytics-browser@2.32.0) (2025-12-09)


### Features

* diagnostics uncaught sdk errors installed by script  ([#1419](https://github.com/amplitude/Amplitude-TypeScript/issues/1419)) ([dc0b3cc](https://github.com/amplitude/Amplitude-TypeScript/commit/dc0b3cc9df5915d1bfb773b64099c70fc9408fda))





## [2.31.4](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.31.3...@amplitude/analytics-browser@2.31.4) (2025-12-08)


### Bug Fixes

* identify call race condition ([#1424](https://github.com/amplitude/Amplitude-TypeScript/issues/1424)) ([1aaaff5](https://github.com/amplitude/Amplitude-TypeScript/commit/1aaaff581a21ed4cedb50430550a66310e20ce8b))





## [2.31.3](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.31.2...@amplitude/analytics-browser@2.31.3) (2025-11-21)

**Note:** Version bump only for package @amplitude/analytics-browser





## [2.31.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.31.1...@amplitude/analytics-browser@2.31.2) (2025-11-20)

**Note:** Version bump only for package @amplitude/analytics-browser





## [2.31.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.31.0...@amplitude/analytics-browser@2.31.1) (2025-11-17)


### Bug Fixes

* **analytics-core:** record unsuccessful response ([#1405](https://github.com/amplitude/Amplitude-TypeScript/issues/1405)) ([7e842fe](https://github.com/amplitude/Amplitude-TypeScript/commit/7e842feb0aa36ec4274b97a205b19613f3b5c642))





# [2.31.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.30.1...@amplitude/analytics-browser@2.31.0) (2025-11-17)


### Features

* **analytics-browser:** add reset listener API ([#1393](https://github.com/amplitude/Amplitude-TypeScript/issues/1393)) ([7bd85e5](https://github.com/amplitude/Amplitude-TypeScript/commit/7bd85e51b01cefdb43b8474d930e8c219b739323))
* **analytics-browser:** diagnostics remote config ([#1397](https://github.com/amplitude/Amplitude-TypeScript/issues/1397)) ([50dc4dd](https://github.com/amplitude/Amplitude-TypeScript/commit/50dc4dd3dee17facdb483c3411fd6d00a1f2c127))





## [2.30.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.30.0...@amplitude/analytics-browser@2.30.1) (2025-11-05)

**Note:** Version bump only for package @amplitude/analytics-browser





# [2.30.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.29.0...@amplitude/analytics-browser@2.30.0) (2025-10-29)


### Features

* more diagnostics metrics ([#1371](https://github.com/amplitude/Amplitude-TypeScript/issues/1371)) ([40e255c](https://github.com/amplitude/Amplitude-TypeScript/commit/40e255c89c98f4ffffd883296d3d8a9947326aaa))





# [2.29.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.28.0...@amplitude/analytics-browser@2.29.0) (2025-10-23)


### Features

* **autocapture:** set page url enrichment plugin to default on and add/fix tests ([#1287](https://github.com/amplitude/Amplitude-TypeScript/issues/1287)) ([d96d7dd](https://github.com/amplitude/Amplitude-TypeScript/commit/d96d7dd7db156eae51a342b4956db2530ca64d29))





# [2.28.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.27.1...@amplitude/analytics-browser@2.28.0) (2025-10-23)


### Features

* **analytics-browser:** add remote config server url to proxy remote config requests ([#1348](https://github.com/amplitude/Amplitude-TypeScript/issues/1348)) ([461b598](https://github.com/amplitude/Amplitude-TypeScript/commit/461b59876a75af0d97fd639c35ce08f6b0f4c24b))





## [2.27.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.27.0...@amplitude/analytics-browser@2.27.1) (2025-10-21)

**Note:** Version bump only for package @amplitude/analytics-browser





# [2.27.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.26.2...@amplitude/analytics-browser@2.27.0) (2025-10-17)


### Features

* make web-vitals autocapture GA ([#1347](https://github.com/amplitude/Amplitude-TypeScript/issues/1347)) ([178862f](https://github.com/amplitude/Amplitude-TypeScript/commit/178862f87e6ea8a882c1d612f48692ab1ab65e14))





## [2.26.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.26.1...@amplitude/analytics-browser@2.26.2) (2025-10-15)

**Note:** Version bump only for package @amplitude/analytics-browser





## [2.26.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.26.0...@amplitude/analytics-browser@2.26.1) (2025-10-14)

**Note:** Version bump only for package @amplitude/analytics-browser





# [2.26.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.25.4...@amplitude/analytics-browser@2.26.0) (2025-10-14)


### Bug Fixes

* **analytics-browser:** remove analytics-remote-config dependency ([#1336](https://github.com/amplitude/Amplitude-TypeScript/issues/1336)) ([36ccea0](https://github.com/amplitude/Amplitude-TypeScript/commit/36ccea0156c500304983d2e7d53b40432ecb19e4))


### Features

* **plugin-network-capture-browser:** enable networkTracking by default when autocapture=true ([#1333](https://github.com/amplitude/Amplitude-TypeScript/issues/1333)) ([27e365b](https://github.com/amplitude/Amplitude-TypeScript/commit/27e365b76fe757a7161b85e5dc5795549c4ab1eb))





## [2.25.4](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.25.3...@amplitude/analytics-browser@2.25.4) (2025-10-07)

**Note:** Version bump only for package @amplitude/analytics-browser





## [2.25.3](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.25.2...@amplitude/analytics-browser@2.25.3) (2025-10-06)


### Bug Fixes

* Allow timestamp override for experiment events ([#1317](https://github.com/amplitude/Amplitude-TypeScript/issues/1317)) ([055b998](https://github.com/amplitude/Amplitude-TypeScript/commit/055b99898bcff8f59755f92937b628e3852a5c35))
* resolve pluralization issue frustrationInteractions ([#1320](https://github.com/amplitude/Amplitude-TypeScript/issues/1320)) ([3bd89d0](https://github.com/amplitude/Amplitude-TypeScript/commit/3bd89d073bb949b525fa6f65f66ad6511df4da34))





## [2.25.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.25.1...@amplitude/analytics-browser@2.25.2) (2025-10-03)


### Bug Fixes

* add diagnostics to client and track autocapture getHierachy block time ([#1312](https://github.com/amplitude/Amplitude-TypeScript/issues/1312)) ([a919e22](https://github.com/amplitude/Amplitude-TypeScript/commit/a919e223428083a87954cffa50bc765baa5360b0))
* **analytics-browser:** suppress unnecessary url warnings ([#1315](https://github.com/amplitude/Amplitude-TypeScript/issues/1315)) ([c65c726](https://github.com/amplitude/Amplitude-TypeScript/commit/c65c72604113cac24e877eb0ec9e160fd7d84a1a))
* support timestamp override for Experiment events ([dc9640d](https://github.com/amplitude/Amplitude-TypeScript/commit/dc9640d1d8915a544fcf7dcad12704cb317d35cd))
* undo debug statement issue from last PR ([#1319](https://github.com/amplitude/Amplitude-TypeScript/issues/1319)) ([6a98015](https://github.com/amplitude/Amplitude-TypeScript/commit/6a9801501c3f75ea9d580e20d15890e391b37cb6))


### Reverts

* **analytics-browser:** revert "fix: support timestamp override for Experiment events" ([#1316](https://github.com/amplitude/Amplitude-TypeScript/issues/1316)) ([bf4584b](https://github.com/amplitude/Amplitude-TypeScript/commit/bf4584b4426a7f6a1b4ec779a26fda50cfcd8389))





## [2.25.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.25.0...@amplitude/analytics-browser@2.25.1) (2025-10-01)

**Note:** Version bump only for package @amplitude/analytics-browser





# [2.25.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.24.2...@amplitude/analytics-browser@2.25.0) (2025-09-25)


### Features

* **analytics-browser:** add "identify" to config ([#1303](https://github.com/amplitude/Amplitude-TypeScript/issues/1303)) ([693720c](https://github.com/amplitude/Amplitude-TypeScript/commit/693720c348eaac0ffef8b88454deae06ceca0bb4))





## [2.24.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.24.1...@amplitude/analytics-browser@2.24.2) (2025-09-23)

**Note:** Version bump only for package @amplitude/analytics-browser





## [2.24.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.24.0...@amplitude/analytics-browser@2.24.1) (2025-09-18)


### Bug Fixes

* networkTracking support remote config headers ([#1288](https://github.com/amplitude/Amplitude-TypeScript/issues/1288)) ([1d0b476](https://github.com/amplitude/Amplitude-TypeScript/commit/1d0b476b5e5afc56e542961a63857696b9f47a04))





# [2.24.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.23.7...@amplitude/analytics-browser@2.24.0) (2025-09-12)


### Features

* **analytics-browser:** add urlsRegex to remote capture rule for network tracking ([#1284](https://github.com/amplitude/Amplitude-TypeScript/issues/1284)) ([04392c9](https://github.com/amplitude/Amplitude-TypeScript/commit/04392c96844f5328e8d04d7c3840ad273ce38a43))
* **analytics-browser:** make frustrationInteractions GA ([#1286](https://github.com/amplitude/Amplitude-TypeScript/issues/1286)) ([40d62be](https://github.com/amplitude/Amplitude-TypeScript/commit/40d62be5e1713a3756464f83bd15d25fe1294956))





## [2.23.7](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.23.6...@amplitude/analytics-browser@2.23.7) (2025-09-09)

**Note:** Version bump only for package @amplitude/analytics-browser





## [2.23.6](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.23.5...@amplitude/analytics-browser@2.23.6) (2025-09-05)


### Bug Fixes

* Use original marketing cookies set by web experiment pre-redirect ([#1280](https://github.com/amplitude/Amplitude-TypeScript/issues/1280)) ([cb32969](https://github.com/amplitude/Amplitude-TypeScript/commit/cb329695d9654790f79aa23eaa8ba67b73e67974))





## [2.23.5](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.23.4...@amplitude/analytics-browser@2.23.5) (2025-08-28)

**Note:** Version bump only for package @amplitude/analytics-browser





## [2.23.4](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.23.3...@amplitude/analytics-browser@2.23.4) (2025-08-26)

**Note:** Version bump only for package @amplitude/analytics-browser





## [2.23.3](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.23.2...@amplitude/analytics-browser@2.23.3) (2025-08-25)


### Bug Fixes

* add missing BrowserClient attributes ([#1272](https://github.com/amplitude/Amplitude-TypeScript/issues/1272)) ([678be79](https://github.com/amplitude/Amplitude-TypeScript/commit/678be79a3b4864300471d433a63c000c4b098c77))





## [2.23.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.23.1...@amplitude/analytics-browser@2.23.2) (2025-08-25)

**Note:** Version bump only for package @amplitude/analytics-browser





## [2.23.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.23.0...@amplitude/analytics-browser@2.23.1) (2025-08-22)


### Bug Fixes

* **analytics-core:** fix typo in Reddit click-id ([#1267](https://github.com/amplitude/Amplitude-TypeScript/issues/1267)) ([43e581d](https://github.com/amplitude/Amplitude-TypeScript/commit/43e581d6465546a38373f758f179eee103172755))





# [2.23.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.22.2...@amplitude/analytics-browser@2.23.0) (2025-08-21)


### Features

* **analytics-browser:** add urls matching attribute to network capture rules (experimental) ([#1252](https://github.com/amplitude/Amplitude-TypeScript/issues/1252)) ([c28a98c](https://github.com/amplitude/Amplitude-TypeScript/commit/c28a98c13536d3eb2472edcce6ec225539db00aa))





## [2.22.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.22.1...@amplitude/analytics-browser@2.22.2) (2025-08-13)

**Note:** Version bump only for package @amplitude/analytics-browser





## [2.22.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.22.0...@amplitude/analytics-browser@2.22.1) (2025-08-08)


### Bug Fixes

* add function to translate remoteConfig to localConfig ([#1232](https://github.com/amplitude/Amplitude-TypeScript/issues/1232)) ([ae53401](https://github.com/amplitude/Amplitude-TypeScript/commit/ae5340141d8c55544ae3ac0fefa80e54f478ba04))





# [2.22.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.21.1...@amplitude/analytics-browser@2.22.0) (2025-08-05)


### Bug Fixes

* **analtyics-browser): Revert "feat(analytics-browser:** add page-url-previous-page plugin" ([#1237](https://github.com/amplitude/Amplitude-TypeScript/issues/1237)) ([dfd7340](https://github.com/amplitude/Amplitude-TypeScript/commit/dfd7340f6519e647a814b3c66913b0c96b0567cf))
* **analytics-browser:** use the new remote config client ([#1191](https://github.com/amplitude/Amplitude-TypeScript/issues/1191)) ([9af61ea](https://github.com/amplitude/Amplitude-TypeScript/commit/9af61ea1f29fa97644910f37440562e5a6d5eeba))


### Features

* **analytics-browser:** add page-url-previous-page plugin ([#1110](https://github.com/amplitude/Amplitude-TypeScript/issues/1110)) ([dc053ed](https://github.com/amplitude/Amplitude-TypeScript/commit/dc053ed9f0b6378fce6a49f6a6e4196f3622bd25))
* **plugin-page-url-enrichment-browser:** AMP-130401 create Page URL Enrichment plugin for additional Page URL related properties ([#1238](https://github.com/amplitude/Amplitude-TypeScript/issues/1238)) ([4673be8](https://github.com/amplitude/Amplitude-TypeScript/commit/4673be86ab5535fdca66d1743ef4ee071d5fdef7))





## [2.21.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.21.0...@amplitude/analytics-browser@2.21.1) (2025-07-30)


### Bug Fixes

* **analytics-browser:** support evaluation window for cross domain t… ([#1227](https://github.com/amplitude/Amplitude-TypeScript/issues/1227)) ([498224e](https://github.com/amplitude/Amplitude-TypeScript/commit/498224eb91296390193f9541debc14a75b677925))





# [2.21.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.20.1...@amplitude/analytics-browser@2.21.0) (2025-07-29)


### Bug Fixes

* **analytics-react-native:** migrate to analytics-core v2 ([#1216](https://github.com/amplitude/Amplitude-TypeScript/issues/1216)) ([76e85a1](https://github.com/amplitude/Amplitude-TypeScript/commit/76e85a1daa704a1c4c44d0176a56c8dd8d4ad3f1))


### Features

* **analytics-core:** expose unified AmplitudeContext and AnalyticsClient ([#1222](https://github.com/amplitude/Amplitude-TypeScript/issues/1222)) ([7e32712](https://github.com/amplitude/Amplitude-TypeScript/commit/7e327128b4032592897dc6bb50dedda053ad8eda))





## [2.20.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.20.0...@amplitude/analytics-browser@2.20.1) (2025-07-18)


### Bug Fixes

* **analytics-browser:** disable frustrationInteractions and webVitals when autocapture=true ([#1214](https://github.com/amplitude/Amplitude-TypeScript/issues/1214)) ([b16efb9](https://github.com/amplitude/Amplitude-TypeScript/commit/b16efb98d4e8a1b94114f8e0dbf0501c4984123a))





# [2.20.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.19.0...@amplitude/analytics-browser@2.20.0) (2025-07-17)


### Features

* **analytics-browser:** support autocapture.webVitals ([#1195](https://github.com/amplitude/Amplitude-TypeScript/issues/1195)) ([a186f52](https://github.com/amplitude/Amplitude-TypeScript/commit/a186f523a28d8a322842566b892f50bcf2643142))





# [2.19.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.18.2...@amplitude/analytics-browser@2.19.0) (2025-07-15)


### Features

* **analytics-browser:** add experimental frustrationInteractions ([#1209](https://github.com/amplitude/Amplitude-TypeScript/issues/1209)) ([e321744](https://github.com/amplitude/Amplitude-TypeScript/commit/e3217444c58be15e779ff1fd54a55027c93f5db0))





## [2.18.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.18.1...@amplitude/analytics-browser@2.18.2) (2025-07-11)

**Note:** Version bump only for package @amplitude/analytics-browser





## [2.18.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.18.0...@amplitude/analytics-browser@2.18.1) (2025-07-08)

**Note:** Version bump only for package @amplitude/analytics-browser





# [2.18.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.17.12...@amplitude/analytics-browser@2.18.0) (2025-06-30)


### Features

* add getOptOut() and getIdentity() ([#1174](https://github.com/amplitude/Amplitude-TypeScript/issues/1174)) ([72017c8](https://github.com/amplitude/Amplitude-TypeScript/commit/72017c8a1a54d929542e883e61d61168f214a780))





## [2.17.12](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.17.11...@amplitude/analytics-browser@2.17.12) (2025-06-26)

**Note:** Version bump only for package @amplitude/analytics-browser





## [2.17.11](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.17.10...@amplitude/analytics-browser@2.17.11) (2025-06-25)

**Note:** Version bump only for package @amplitude/analytics-browser





## [2.17.10](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.17.9...@amplitude/analytics-browser@2.17.10) (2025-06-16)


### Bug Fixes

* guard globalScope missing "addEventListener" ([#1154](https://github.com/amplitude/Amplitude-TypeScript/issues/1154)) ([7cf775f](https://github.com/amplitude/Amplitude-TypeScript/commit/7cf775f320375b86fa15710444e101f3905b4836))





## [2.17.9](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.17.8...@amplitude/analytics-browser@2.17.9) (2025-06-11)

**Note:** Version bump only for package @amplitude/analytics-browser





## [2.17.8](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.17.7...@amplitude/analytics-browser@2.17.8) (2025-06-03)

**Note:** Version bump only for package @amplitude/analytics-browser





## [2.17.7](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.17.7-main.0...@amplitude/analytics-browser@2.17.7) (2025-05-27)


### Bug Fixes

* **analytics-browser:** support autocapture.networkTracking as object ([#1095](https://github.com/amplitude/Amplitude-TypeScript/issues/1095)) ([121abc7](https://github.com/amplitude/Amplitude-TypeScript/commit/121abc7e69a354cc704de7cbe493b8c79fa6eacd))


### Reverts

* "chore(release): publish" ([#1094](https://github.com/amplitude/Amplitude-TypeScript/issues/1094)) ([f6db1ee](https://github.com/amplitude/Amplitude-TypeScript/commit/f6db1eed32ed77c7ce626624dc55972971f3b27d))





## [2.17.6](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.17.5...@amplitude/analytics-browser@2.17.6) (2025-05-14)

**Note:** Version bump only for package @amplitude/analytics-browser





## [2.17.5](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.17.4...@amplitude/analytics-browser@2.17.5) (2025-05-13)

**Note:** Version bump only for package @amplitude/analytics-browser





## [2.17.4](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.17.3...@amplitude/analytics-browser@2.17.4) (2025-05-07)

**Note:** Version bump only for package @amplitude/analytics-browser





## [2.17.3](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.17.2...@amplitude/analytics-browser@2.17.3) (2025-05-05)


### Bug Fixes

* **analytics-browser:** use performance.now in network capture ([#1060](https://github.com/amplitude/Amplitude-TypeScript/issues/1060)) ([70917e2](https://github.com/amplitude/Amplitude-TypeScript/commit/70917e26369d27adf62e6b9a44a39599a312b3ef))





## [2.17.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.17.1...@amplitude/analytics-browser@2.17.2) (2025-05-02)

**Note:** Version bump only for package @amplitude/analytics-browser





## [2.17.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.17.0...@amplitude/analytics-browser@2.17.1) (2025-05-02)

**Note:** Version bump only for package @amplitude/analytics-browser





# [2.17.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.16.1...@amplitude/analytics-browser@2.17.0) (2025-05-02)


### Features

* **analytics-browser:** autocapture network errors ([#1050](https://github.com/amplitude/Amplitude-TypeScript/issues/1050)) ([104350f](https://github.com/amplitude/Amplitude-TypeScript/commit/104350ffe8b1bd1a7090482ac3bf24d85672bd43))





## [2.16.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.16.0...@amplitude/analytics-browser@2.16.1) (2025-04-30)


### Bug Fixes

* **analytics-browser:** fix TS2742 by re-exporting types ([#1049](https://github.com/amplitude/Amplitude-TypeScript/issues/1049)) ([c2bffac](https://github.com/amplitude/Amplitude-TypeScript/commit/c2bffac7fc06e19b6c227c89635836c635d0385b))
* **analytics-browser:** reapply fix for default config values not being used for fetchRemoteConfig ([#1048](https://github.com/amplitude/Amplitude-TypeScript/issues/1048)) ([95bf251](https://github.com/amplitude/Amplitude-TypeScript/commit/95bf2519d8dd6c24a6d79b369cffc0fdf41f2f2d))





# [2.16.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.15.0...@amplitude/analytics-browser@2.16.0) (2025-04-22)


### Bug Fixes

* **analytics-browser:** default values for config were not being used for fetchRemoteConfig ([#1037](https://github.com/amplitude/Amplitude-TypeScript/issues/1037)) ([9310364](https://github.com/amplitude/Amplitude-TypeScript/commit/9310364a3b022fdc891b44d84c5161c92bd4fc6d))


### Features

* **analytics-browser:** allow initialization of remote config property pageUrlAllowlistRegex ([#1021](https://github.com/amplitude/Amplitude-TypeScript/issues/1021)) ([7bdb80b](https://github.com/amplitude/Amplitude-TypeScript/commit/7bdb80b5397288cfda0f657a337cde0aa901db2b))





# [2.15.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.14.0...@amplitude/analytics-browser@2.15.0) (2025-04-17)


### Bug Fixes

* **analytics-core:** add support for experiment plugin ([#1033](https://github.com/amplitude/Amplitude-TypeScript/issues/1033)) ([69a20c7](https://github.com/amplitude/Amplitude-TypeScript/commit/69a20c7a895eb4bb4668583ea3371d0ca2df18d2))


### Features

* **analytics-core:** new plugin interfaces onXXXchanged() ([#1025](https://github.com/amplitude/Amplitude-TypeScript/issues/1025)) ([e6fd23b](https://github.com/amplitude/Amplitude-TypeScript/commit/e6fd23b17809d0c7d94e7627636b200166d41a0f))





# [2.14.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.13.3...@amplitude/analytics-browser@2.14.0) (2025-04-15)


### Features

* **analytics-browser:** plugin host ([#1013](https://github.com/amplitude/Amplitude-TypeScript/issues/1013)) ([a4af4c7](https://github.com/amplitude/Amplitude-TypeScript/commit/a4af4c7490384e749132f84d0385db5583c2b742))





## [2.13.3](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.13.2...@amplitude/analytics-browser@2.13.3) (2025-04-10)

**Note:** Version bump only for package @amplitude/analytics-browser





## [2.13.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.13.1...@amplitude/analytics-browser@2.13.2) (2025-04-07)


### Bug Fixes

* remove log statements ([#1019](https://github.com/amplitude/Amplitude-TypeScript/issues/1019)) ([c6dd24e](https://github.com/amplitude/Amplitude-TypeScript/commit/c6dd24e18751cc3f02b94fcfc7677c2cc9025293))





## [2.13.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.13.0...@amplitude/analytics-browser@2.13.1) (2025-04-07)


### Bug Fixes

* **analytics-browser:** add try/catch when accessing localStorage ([#1017](https://github.com/amplitude/Amplitude-TypeScript/issues/1017)) ([7c8a9dd](https://github.com/amplitude/Amplitude-TypeScript/commit/7c8a9ddd329a8a780328396966544080313574cb))





# [2.13.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.12.2...@amplitude/analytics-browser@2.13.0) (2025-04-02)


### Bug Fixes

* **analytics-browser:** export more types ([#1011](https://github.com/amplitude/Amplitude-TypeScript/issues/1011)) ([561afc2](https://github.com/amplitude/Amplitude-TypeScript/commit/561afc2538da25867db02646829b2eb81693abcd))


### Features

* **analytics-browser:** set default for fetchRemoteConfig option to true ([#1008](https://github.com/amplitude/Amplitude-TypeScript/issues/1008)) ([5138cd1](https://github.com/amplitude/Amplitude-TypeScript/commit/5138cd16be1ff3bb57c38ec0eae5098a1b7933fc))





## [2.12.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.12.1...@amplitude/analytics-browser@2.12.2) (2025-03-24)


### Bug Fixes

* **analytics-browser:** re-export enums from analytics-types ([#1005](https://github.com/amplitude/Amplitude-TypeScript/issues/1005)) ([01a497e](https://github.com/amplitude/Amplitude-TypeScript/commit/01a497ea79513c9995db5852e38f8661f28edb77))
* **analytics-browser:** should track file download and form interaction when plugins are installed after page loads ([#1003](https://github.com/amplitude/Amplitude-TypeScript/issues/1003)) ([6066677](https://github.com/amplitude/Amplitude-TypeScript/commit/6066677f65aefbe67d4b3efbfb96ba5a95264230))





## [2.12.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.12.0...@amplitude/analytics-browser@2.12.1) (2025-03-21)


### Bug Fixes

* **analytics-browser:** replace analytics-types with analytics-core ([#993](https://github.com/amplitude/Amplitude-TypeScript/issues/993)) ([f180f05](https://github.com/amplitude/Amplitude-TypeScript/commit/f180f05854393bf18d94f1753d284778ba3b5377))





# [2.12.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.11.13...@amplitude/analytics-browser@2.12.0) (2025-03-14)


### Features

* **analytics-core:** merge analytics-client-common  ([#977](https://github.com/amplitude/Amplitude-TypeScript/issues/977)) ([1746ae5](https://github.com/amplitude/Amplitude-TypeScript/commit/1746ae5efb1ecd0e7586bc22ff8a704a6928c26a))
* **analytics-core:** merge analytics-types ([#989](https://github.com/amplitude/Amplitude-TypeScript/issues/989)) ([9f7ed68](https://github.com/amplitude/Amplitude-TypeScript/commit/9f7ed68e8ec468f5c597ce427c70ffd855dde629))





## [2.11.13](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.11.12...@amplitude/analytics-browser@2.11.13) (2025-02-28)


### Bug Fixes

* **analytics-core:** should not flush until previous request resolves ([#964](https://github.com/amplitude/Amplitude-TypeScript/issues/964)) ([771ce55](https://github.com/amplitude/Amplitude-TypeScript/commit/771ce556cb131b71ddb28461268a6feb5f3a1b1d))


### Reverts

* Revert "chore(release): publish" ([d392f62](https://github.com/amplitude/Amplitude-TypeScript/commit/d392f6290b8bb4dd955d6e6f20b00191679489c4))





## [2.11.12](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.11.11...@amplitude/analytics-browser@2.11.12) (2025-02-14)


### Bug Fixes

* **analytics-browser:** form tracking accesses element attributes through getAttribute ([#959](https://github.com/amplitude/Amplitude-TypeScript/issues/959)) ([28305b1](https://github.com/amplitude/Amplitude-TypeScript/commit/28305b16a6361494ed4de5a4805dba520273e1c1))





## [2.11.11](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.11.10...@amplitude/analytics-browser@2.11.11) (2024-12-31)

**Note:** Version bump only for package @amplitude/analytics-browser





## [2.11.10](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.11.9...@amplitude/analytics-browser@2.11.10) (2024-12-17)

**Note:** Version bump only for package @amplitude/analytics-browser





## [2.11.9](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.11.8...@amplitude/analytics-browser@2.11.9) (2024-11-05)

**Note:** Version bump only for package @amplitude/analytics-browser





## [2.11.8](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.11.7...@amplitude/analytics-browser@2.11.8) (2024-10-21)


### Bug Fixes

* **analytics-browser:** should track file download when with url params ([#898](https://github.com/amplitude/Amplitude-TypeScript/issues/898)) ([03c9604](https://github.com/amplitude/Amplitude-TypeScript/commit/03c960456445eb1e76ae983e01ac2676c579f65a))





## [2.11.7](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.11.6...@amplitude/analytics-browser@2.11.7) (2024-09-26)


### Bug Fixes

* disable network checker if navigator is unavailable ([1e0456e](https://github.com/amplitude/Amplitude-TypeScript/commit/1e0456eb4eb780d8ad100487cc06a7a768c75bfe))





## [2.11.6](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.11.5...@amplitude/analytics-browser@2.11.6) (2024-09-18)


### Bug Fixes

* **analytics-browser:** bump autocapture plugin version ([#880](https://github.com/amplitude/Amplitude-TypeScript/issues/880)) ([30eb04a](https://github.com/amplitude/Amplitude-TypeScript/commit/30eb04aa670d4637496c10ede373314893a374c1))





## [2.11.5](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.11.4...@amplitude/analytics-browser@2.11.5) (2024-09-17)

**Note:** Version bump only for package @amplitude/analytics-browser





## [2.11.4](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.11.3...@amplitude/analytics-browser@2.11.4) (2024-09-16)

**Note:** Version bump only for package @amplitude/analytics-browser





## [2.11.3](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.11.2...@amplitude/analytics-browser@2.11.3) (2024-09-10)

**Note:** Version bump only for package @amplitude/analytics-browser





## [2.11.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.11.1...@amplitude/analytics-browser@2.11.2) (2024-09-05)


### Bug Fixes

* **browser:** bump plugin-autocapture-browser package ([#864](https://github.com/amplitude/Amplitude-TypeScript/issues/864)) ([6e14acf](https://github.com/amplitude/Amplitude-TypeScript/commit/6e14acf4e15f09ada5f4a6641997619efd93bc77))





## [2.11.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.11.0...@amplitude/analytics-browser@2.11.1) (2024-08-23)


### Bug Fixes

* **browser:** remove fetchIDB from remote config ([91c89d1](https://github.com/amplitude/Amplitude-TypeScript/commit/91c89d16fbdaa8bc6091c7fd193d63314a0da101))





# [2.11.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.10.0...@amplitude/analytics-browser@2.11.0) (2024-08-13)


### Features

* support remote config for each autocapture field ([#848](https://github.com/amplitude/Amplitude-TypeScript/issues/848)) ([939d49f](https://github.com/amplitude/Amplitude-TypeScript/commit/939d49f488bda8bbe4fa57cd2a2ab23f75540fc5))





# [2.10.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.9.3...@amplitude/analytics-browser@2.10.0) (2024-08-02)


### Features

* remote config ([#832](https://github.com/amplitude/Amplitude-TypeScript/issues/832)) ([c415f79](https://github.com/amplitude/Amplitude-TypeScript/commit/c415f792a98253ac60885eb1dc7e53b78ca47dcb)), closes [#769](https://github.com/amplitude/Amplitude-TypeScript/issues/769) [#772](https://github.com/amplitude/Amplitude-TypeScript/issues/772) [#780](https://github.com/amplitude/Amplitude-TypeScript/issues/780) [#782](https://github.com/amplitude/Amplitude-TypeScript/issues/782) [#811](https://github.com/amplitude/Amplitude-TypeScript/issues/811) [#828](https://github.com/amplitude/Amplitude-TypeScript/issues/828)





## [2.9.3](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.9.2...@amplitude/analytics-browser@2.9.3) (2024-06-26)


### Bug Fixes

* **analytics-browser:** fall back to MemoryStorage when localStorage is disabled ([#793](https://github.com/amplitude/Amplitude-TypeScript/issues/793)) ([bb7664e](https://github.com/amplitude/Amplitude-TypeScript/commit/bb7664ea082eba9fe9f584302bb9a0402365aa2a))





# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [2.9.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.9.1...@amplitude/analytics-browser@2.9.2) (2024-06-24)

**Note:** Version bump only for package @amplitude/analytics-browser

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [2.9.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.9.0...@amplitude/analytics-browser@2.9.1) (2024-06-24)

**Note:** Version bump only for package @amplitude/analytics-browser

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

# [2.9.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.8.1...@amplitude/analytics-browser@2.9.0) (2024-06-17)

### Bug Fixes

- adding ability to enable debug logs using cookies
  ([bc36f08](https://github.com/amplitude/Amplitude-TypeScript/commit/bc36f0893b27d96a676120dadd50dd756921de46))
- don't use global window directly
  ([7a88927](https://github.com/amplitude/Amplitude-TypeScript/commit/7a88927efe30b15b91d33b2fd05ce76d985c7a9a))
- response with non-json format ([#758](https://github.com/amplitude/Amplitude-TypeScript/issues/758))
  ([3d234ca](https://github.com/amplitude/Amplitude-TypeScript/commit/3d234ca5a71bacf9ab7f82a115cb2010e94a3a33))

### Features

- **analytics-browser:** consume remote config ([#769](https://github.com/amplitude/Amplitude-TypeScript/issues/769))
  ([9c4e03c](https://github.com/amplitude/Amplitude-TypeScript/commit/9c4e03c3b3989213ac04410c8b9bf5e78ed393cf))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [2.8.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.8.0...@amplitude/analytics-browser@2.8.1) (2024-05-24)

### Bug Fixes

- success response with no body ([#755](https://github.com/amplitude/Amplitude-TypeScript/issues/755))
  ([5d1eb72](https://github.com/amplitude/Amplitude-TypeScript/commit/5d1eb72bf9114acd884e709660eeedb0511ef4af))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

# [2.8.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.7.4...@amplitude/analytics-browser@2.8.0) (2024-05-21)

### Features

- support sessionId from url for cross domain tracking
  ([#753](https://github.com/amplitude/Amplitude-TypeScript/issues/753))
  ([691d725](https://github.com/amplitude/Amplitude-TypeScript/commit/691d725131b5dfba497084fcf101a4e6e22bbd59))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [2.7.4](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.7.3...@amplitude/analytics-browser@2.7.4) (2024-05-17)

### Bug Fixes

- fix the session event fire too often issue ([#751](https://github.com/amplitude/Amplitude-TypeScript/issues/751))
  ([69bc69b](https://github.com/amplitude/Amplitude-TypeScript/commit/69bc69bd8e05b36ca76079dc9a01552315aaef5a))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [2.7.3](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.7.2...@amplitude/analytics-browser@2.7.3) (2024-05-15)

**Note:** Version bump only for package @amplitude/analytics-browser

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [2.7.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.7.1...@amplitude/analytics-browser@2.7.2) (2024-05-07)

### Bug Fixes

- location is polyfilled to an empty object ([#738](https://github.com/amplitude/Amplitude-TypeScript/issues/738))
  ([130add9](https://github.com/amplitude/Amplitude-TypeScript/commit/130add99485c0d33e6a8ce32168212a2453025e4))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [2.7.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.7.0...@amplitude/analytics-browser@2.7.1) (2024-05-03)

### Reverts

- Revert "fix: have session and device IDs ready before plugin setup (#691)"
  ([7411a6d](https://github.com/amplitude/Amplitude-TypeScript/commit/7411a6ddf22119aa7c1b0928035a1b31624e47f3)), closes
  [#691](https://github.com/amplitude/Amplitude-TypeScript/issues/691)

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

# [2.7.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.6.3-beta.0...@amplitude/analytics-browser@2.7.0) (2024-04-29)

### Bug Fixes

- [AMP-95816] fix pageCounter bug ([#720](https://github.com/amplitude/Amplitude-TypeScript/issues/720))
  ([8899853](https://github.com/amplitude/Amplitude-TypeScript/commit/88998534b3bd3c88e66fb88bafd41768e41d377c))

### Features

- update bookmarklet to use autocapture plugin ([#728](https://github.com/amplitude/Amplitude-TypeScript/issues/728))
  ([6bbb69d](https://github.com/amplitude/Amplitude-TypeScript/commit/6bbb69d971dfabab533c60930551bb5e3578bed0))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [2.6.3-beta.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.6.2...@amplitude/analytics-browser@2.6.3-beta.0) (2024-04-19)

### Bug Fixes

- fetch the campaign in SPA at session start ([#723](https://github.com/amplitude/Amplitude-TypeScript/issues/723))
  ([6961717](https://github.com/amplitude/Amplitude-TypeScript/commit/696171780d6e3e02d3531f230bdceb3c36d8af38))
- fix web attribution identify and session start order
  ([#696](https://github.com/amplitude/Amplitude-TypeScript/issues/696))
  ([2f077da](https://github.com/amplitude/Amplitude-TypeScript/commit/2f077da7b528ed6f23f7459b7c961c099dbcb1bb))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [2.6.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.6.2-beta.0...@amplitude/analytics-browser@2.6.2) (2024-04-09)

**Note:** Version bump only for package @amplitude/analytics-browser

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [2.6.2-beta.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.6.1...@amplitude/analytics-browser@2.6.2-beta.0) (2024-03-28)

**Note:** Version bump only for package @amplitude/analytics-browser

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [2.6.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.6.0...@amplitude/analytics-browser@2.6.1) (2024-03-27)

### Bug Fixes

- adding more tests
  ([68ca5ab](https://github.com/amplitude/Amplitude-TypeScript/commit/68ca5ab74ddeda559a7a476f6780cbbb84a16c07))
- fix failing tests
  ([77e3a60](https://github.com/amplitude/Amplitude-TypeScript/commit/77e3a603ce69c5f9fe63742b07e9f734f0e62fa5))
- have session and device IDs ready before plugin setup
  ([#691](https://github.com/amplitude/Amplitude-TypeScript/issues/691))
  ([83e3eca](https://github.com/amplitude/Amplitude-TypeScript/commit/83e3eca5a529838a19f6c2afb59e1d8a5f2ac650))
- register download and form listeners after window is loaded
  ([ccd3766](https://github.com/amplitude/Amplitude-TypeScript/commit/ccd3766d2b2433147a8051e7fdce17b477bd2a2d))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

# [2.6.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.5.3...@amplitude/analytics-browser@2.6.0) (2024-03-23)

### Features

- update bookmarklet snippet ([#679](https://github.com/amplitude/Amplitude-TypeScript/issues/679))
  ([790311c](https://github.com/amplitude/Amplitude-TypeScript/commit/790311c1286237c9e081789789b2693a5d67160e))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [2.5.3](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.5.2...@amplitude/analytics-browser@2.5.3) (2024-03-12)

**Note:** Version bump only for package @amplitude/analytics-browser

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [2.5.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.5.1...@amplitude/analytics-browser@2.5.2) (2024-02-27)

**Note:** Version bump only for package @amplitude/analytics-browser

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [2.5.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.5.0...@amplitude/analytics-browser@2.5.1) (2024-02-23)

### Bug Fixes

- fix typo for pageCounter ([#668](https://github.com/amplitude/Amplitude-TypeScript/issues/668))
  ([ffc1f25](https://github.com/amplitude/Amplitude-TypeScript/commit/ffc1f25137db536885eff13d3920edd02cc4aa46))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

# [2.5.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.4.1...@amplitude/analytics-browser@2.5.0) (2024-02-23)

### Features

- landing page improvement ([#667](https://github.com/amplitude/Amplitude-TypeScript/issues/667))
  ([5f365f0](https://github.com/amplitude/Amplitude-TypeScript/commit/5f365f0b933ee890aee1d9ac083576f09b0defc3))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [2.4.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.4.0...@amplitude/analytics-browser@2.4.1) (2024-02-13)

### Bug Fixes

- should not install page view tracking plugin based on config
  ([#662](https://github.com/amplitude/Amplitude-TypeScript/issues/662))
  ([178a7f0](https://github.com/amplitude/Amplitude-TypeScript/commit/178a7f0c7943a1b0fed4855c13cea3ee2376f04d))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

# [2.4.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.3.8...@amplitude/analytics-browser@2.4.0) (2024-01-24)

### Features

- add offline mode ([#644](https://github.com/amplitude/Amplitude-TypeScript/issues/644))
  ([f2cd717](https://github.com/amplitude/Amplitude-TypeScript/commit/f2cd717316eef66b101153cb8eedf37fadc6de0c))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [2.3.8](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.3.7...@amplitude/analytics-browser@2.3.8) (2023-12-20)

### Reverts

- update attribution plugin to apply utm params to the `session_start` event
  ([#638](https://github.com/amplitude/Amplitude-TypeScript/issues/638))
  ([c820279](https://github.com/amplitude/Amplitude-TypeScript/commit/c820279cbef2123d890beb7861d7edbbc3926f6e))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [2.3.7](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.3.6...@amplitude/analytics-browser@2.3.7) (2023-12-12)

### Bug Fixes

- ignore non-string form.id ([#629](https://github.com/amplitude/Amplitude-TypeScript/issues/629))
  ([690af77](https://github.com/amplitude/Amplitude-TypeScript/commit/690af774d9bc36c6c4a76311a9bbe189c1a698d1))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [2.3.6](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.3.6-beta.0...@amplitude/analytics-browser@2.3.6) (2023-12-01)

**Note:** Version bump only for package @amplitude/analytics-browser

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [2.3.6-beta.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.3.5...@amplitude/analytics-browser@2.3.6-beta.0) (2023-11-22)

### Bug Fixes

- update attribution plugin to apply utm params to the `session_start` event
  ([#619](https://github.com/amplitude/Amplitude-TypeScript/issues/619))
  ([bf45ca6](https://github.com/amplitude/Amplitude-TypeScript/commit/bf45ca6c17ac8d656cb6c5bb4f4fa19ff344ac85))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [2.3.5](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.3.4...@amplitude/analytics-browser@2.3.5) (2023-11-16)

**Note:** Version bump only for package @amplitude/analytics-browser

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [2.3.4](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.3.3...@amplitude/analytics-browser@2.3.4) (2023-11-16)

### Bug Fixes

- npm latest tag ([#623](https://github.com/amplitude/Amplitude-TypeScript/issues/623))
  ([7b2b6d1](https://github.com/amplitude/Amplitude-TypeScript/commit/7b2b6d111592a277039101913072c19a724fa199))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [2.3.3](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.3.2...@amplitude/analytics-browser@2.3.3) (2023-10-18)

**Note:** Version bump only for package @amplitude/analytics-browser

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [2.3.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.3.1...@amplitude/analytics-browser@2.3.2) (2023-09-26)

### Bug Fixes

- update README for lerna to pickup package changes
  ([#593](https://github.com/amplitude/Amplitude-TypeScript/issues/593))
  ([a170820](https://github.com/amplitude/Amplitude-TypeScript/commit/a1708203483d2abf9c2feb78545ecc3c1afebfe5))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [2.3.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.3.0...@amplitude/analytics-browser@2.3.1) (2023-09-18)

**Note:** Version bump only for package @amplitude/analytics-browser

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

# [2.3.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.2.3...@amplitude/analytics-browser@2.3.0) (2023-09-15)

### Features

- add bookmarklet ([#529](https://github.com/amplitude/Amplitude-TypeScript/issues/529))
  ([4a93304](https://github.com/amplitude/Amplitude-TypeScript/commit/4a933046a9caa707b4a7767265f5e3dba9bb32f3))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [2.2.3](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.2.2...@amplitude/analytics-browser@2.2.3) (2023-08-31)

### Bug Fixes

- ignore non-string form.name values for form interaction tracking
  ([#572](https://github.com/amplitude/Amplitude-TypeScript/issues/572))
  ([80816c9](https://github.com/amplitude/Amplitude-TypeScript/commit/80816c92b64d3e839688c7654c08c1503501e2ed))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [2.2.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.2.1...@amplitude/analytics-browser@2.2.2) (2023-08-29)

### Bug Fixes

- allow DET warning to be suppressed ([#569](https://github.com/amplitude/Amplitude-TypeScript/issues/569))
  ([b9d232c](https://github.com/amplitude/Amplitude-TypeScript/commit/b9d232c4c5c37d0e53b9097ed4415c0e917c518e))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [2.2.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.2.0...@amplitude/analytics-browser@2.2.1) (2023-08-24)

### Bug Fixes

- **browser:** allow cookie options to be customized
  [#548](https://github.com/amplitude/Amplitude-TypeScript/issues/548)
  ([#552](https://github.com/amplitude/Amplitude-TypeScript/issues/552))
  ([5c483f4](https://github.com/amplitude/Amplitude-TypeScript/commit/5c483f4aeefe19b4d6e09c03a39b54113205fa96))
- fix web attribution behavior for no referrer in the same session
  ([#554](https://github.com/amplitude/Amplitude-TypeScript/issues/554))
  ([ed54eb2](https://github.com/amplitude/Amplitude-TypeScript/commit/ed54eb28810a3edb3326f82bdd7aed901ec9452f))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

# [2.2.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.1.3...@amplitude/analytics-browser@2.2.0) (2023-08-15)

### Features

- limit LocalStorage ([#528](https://github.com/amplitude/Amplitude-TypeScript/issues/528))
  ([232a607](https://github.com/amplitude/Amplitude-TypeScript/commit/232a607108baba4427723352212c650e09ee01a6))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [2.1.3](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.1.2...@amplitude/analytics-browser@2.1.3) (2023-07-27)

### Bug Fixes

- get trackingOptions from config ([#505](https://github.com/amplitude/Amplitude-TypeScript/issues/505))
  ([602d8ed](https://github.com/amplitude/Amplitude-TypeScript/commit/602d8edbe8c6f76d9f2b3480bf9081e5ea9fb9a5))
- should use trackingOptions ([#508](https://github.com/amplitude/Amplitude-TypeScript/issues/508))
  ([596e3b6](https://github.com/amplitude/Amplitude-TypeScript/commit/596e3b6328af4673d45c895b14f6472a3e4e42ed))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [2.1.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.1.1...@amplitude/analytics-browser@2.1.2) (2023-07-03)

**Note:** Version bump only for package @amplitude/analytics-browser

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [2.1.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.1.0...@amplitude/analytics-browser@2.1.1) (2023-06-30)

### Bug Fixes

- allow plugins to teardown to remove listeners ([#460](https://github.com/amplitude/Amplitude-TypeScript/issues/460))
  ([c337363](https://github.com/amplitude/Amplitude-TypeScript/commit/c337363c25b0a1285e8df455511516fc0a9bec7e))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

# [2.1.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.0.1...@amplitude/analytics-browser@2.1.0) (2023-06-22)

### Features

- **storage:** add support for sessionStorage as identityStorage
  ([#435](https://github.com/amplitude/Amplitude-TypeScript/issues/435))
  ([8596f6a](https://github.com/amplitude/Amplitude-TypeScript/commit/8596f6a340a32b08a3f55a337723c39c6c57cbf1)), closes
  [#434](https://github.com/amplitude/Amplitude-TypeScript/issues/434)

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [2.0.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.0.0...@amplitude/analytics-browser@2.0.1) (2023-06-21)

### Bug Fixes

- adds logs when default tracking is enabled ([#436](https://github.com/amplitude/Amplitude-TypeScript/issues/436))
  ([ff32f91](https://github.com/amplitude/Amplitude-TypeScript/commit/ff32f9112bab9380c24abdf897e04aa3e540f341))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

# [2.0.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.0.0-beta.10...@amplitude/analytics-browser@2.0.0) (2023-06-14)

**Note:** Version bump only for package @amplitude/analytics-browser

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

# [2.0.0-beta.10](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.0.0-beta.9...@amplitude/analytics-browser@2.0.0-beta.10) (2023-06-14)

**Note:** Version bump only for package @amplitude/analytics-browser

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

# [2.0.0-beta.9](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.0.0-beta.8...@amplitude/analytics-browser@2.0.0-beta.9) (2023-06-14)

### Bug Fixes

- extend session on new events ([#432](https://github.com/amplitude/Amplitude-TypeScript/issues/432))
  ([8bb049d](https://github.com/amplitude/Amplitude-TypeScript/commit/8bb049df4c6b99ff44303cf2aaeb7357ae90b362))

### Features

- added extendSession() method to Browser Client ([#425](https://github.com/amplitude/Amplitude-TypeScript/issues/425))
  ([#433](https://github.com/amplitude/Amplitude-TypeScript/issues/433))
  ([0f5fccc](https://github.com/amplitude/Amplitude-TypeScript/commit/0f5fccc83d3f7f0a80adc4a0807fbd7e71c72e4a))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

# [2.0.0-beta.8](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.0.0-beta.7...@amplitude/analytics-browser@2.0.0-beta.8) (2023-06-13)

### Features

- add option for instance name ([#428](https://github.com/amplitude/Amplitude-TypeScript/issues/428))
  ([1a8ff7d](https://github.com/amplitude/Amplitude-TypeScript/commit/1a8ff7d665d2a936db7cb42f4cde5350379b7cae))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

# [2.0.0-beta.7](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.0.0-beta.6...@amplitude/analytics-browser@2.0.0-beta.7) (2023-06-13)

### Bug Fixes

- don't automatically start new session on setUserId
  ([#427](https://github.com/amplitude/Amplitude-TypeScript/issues/427))
  ([d40b5c3](https://github.com/amplitude/Amplitude-TypeScript/commit/d40b5c305e1d67d988e70608ba01789b8f0abb2b))
- sest sion end events being assigned to a different session id
  ([#426](https://github.com/amplitude/Amplitude-TypeScript/issues/426))
  ([7d52037](https://github.com/amplitude/Amplitude-TypeScript/commit/7d52037280159ddb176e5e1ef64577bd97edfc36))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

# [2.0.0-beta.6](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.0.0-beta.5...@amplitude/analytics-browser@2.0.0-beta.6) (2023-06-09)

### Bug Fixes

- set cookie expiration from options ([#423](https://github.com/amplitude/Amplitude-TypeScript/issues/423))
  ([69e8e70](https://github.com/amplitude/Amplitude-TypeScript/commit/69e8e700b929b02eb1792f1a4f6b8e6eb306cd7f))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

# [2.0.0-beta.5](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.0.0-beta.4...@amplitude/analytics-browser@2.0.0-beta.5) (2023-06-08)

### Features

- simplify init interface ([#416](https://github.com/amplitude/Amplitude-TypeScript/issues/416))
  ([93752da](https://github.com/amplitude/Amplitude-TypeScript/commit/93752da1e6ed521263c6d5295a37fc5dc7f3de86))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

# [2.0.0-beta.4](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.0.0-beta.3...@amplitude/analytics-browser@2.0.0-beta.4) (2023-06-07)

**Note:** Version bump only for package @amplitude/analytics-browser

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

# [2.0.0-beta.3](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.0.0-beta.2...@amplitude/analytics-browser@2.0.0-beta.3) (2023-06-07)

**Note:** Version bump only for package @amplitude/analytics-browser

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

# [2.0.0-beta.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@2.0.0-beta.1...@amplitude/analytics-browser@2.0.0-beta.2) (2023-06-06)

### Bug Fixes

- simplify plugins and eliminate enums ([#407](https://github.com/amplitude/Amplitude-TypeScript/issues/407))
  ([890ec66](https://github.com/amplitude/Amplitude-TypeScript/commit/890ec6695a8b25cd6988e9f7ae584d4ba2835f67))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

# [2.0.0-beta.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@1.10.5...@amplitude/analytics-browser@2.0.0-beta.1) (2023-06-06)

### Features

- allow cross subdomain excluded referrer ([#391](https://github.com/amplitude/Amplitude-TypeScript/issues/391))
  ([f34f64b](https://github.com/amplitude/Amplitude-TypeScript/commit/f34f64b68bbd328da354afae61ca416d7055a734))
- make default event tracking enabled by default ([#386](https://github.com/amplitude/Amplitude-TypeScript/issues/386))
  ([242f42d](https://github.com/amplitude/Amplitude-TypeScript/commit/242f42dd2e46eaec95c827795e04f74fba39c35f))
- simplify browser SDK options and plugin options interface
  ([#384](https://github.com/amplitude/Amplitude-TypeScript/issues/384))
  ([b464cfb](https://github.com/amplitude/Amplitude-TypeScript/commit/b464cfb8e09d722bf06ed3c11955f77465a23daf))
- simplify user identity storage options/configuration
  ([#390](https://github.com/amplitude/Amplitude-TypeScript/issues/390))
  ([f8cf0cc](https://github.com/amplitude/Amplitude-TypeScript/commit/f8cf0cca8c2a17738f13878642fa5b37c0070f77))
- use server side user agent parser ([#382](https://github.com/amplitude/Amplitude-TypeScript/issues/382))
  ([69bd255](https://github.com/amplitude/Amplitude-TypeScript/commit/69bd2558cb37d027064b6459cc2887c219196973))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [1.10.5](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@1.10.4...@amplitude/analytics-browser@1.10.5) (2023-06-05)

**Note:** Version bump only for package @amplitude/analytics-browser

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [1.10.4](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@1.10.3...@amplitude/analytics-browser@1.10.4) (2023-06-02)

**Note:** Version bump only for package @amplitude/analytics-browser

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [1.10.3](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@1.10.2...@amplitude/analytics-browser@1.10.3) (2023-05-04)

**Note:** Version bump only for package @amplitude/analytics-browser

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [1.10.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@1.10.1...@amplitude/analytics-browser@1.10.2) (2023-04-27)

### Bug Fixes

- add connector event listener after plugins and queued functions
  ([#378](https://github.com/amplitude/Amplitude-TypeScript/issues/378))
  ([a2fc8b6](https://github.com/amplitude/Amplitude-TypeScript/commit/a2fc8b6a7ec87dd8eab6538c1e9929c57804b899))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [1.10.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@1.10.0...@amplitude/analytics-browser@1.10.1) (2023-04-27)

**Note:** Version bump only for package @amplitude/analytics-browser

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

# [1.10.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@1.9.4...@amplitude/analytics-browser@1.10.0) (2023-04-25)

### Features

- persist last event id - to be used on next initialization
  ([#374](https://github.com/amplitude/Amplitude-TypeScript/issues/374))
  ([4fd7691](https://github.com/amplitude/Amplitude-TypeScript/commit/4fd76911142969bbc76d6d6e2cb986331201af37))
- send user_agent with events ([#375](https://github.com/amplitude/Amplitude-TypeScript/issues/375))
  ([26086b5](https://github.com/amplitude/Amplitude-TypeScript/commit/26086b543d7f0ee2d35e09b43199b5c26ed24e36))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [1.9.4](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@1.9.3...@amplitude/analytics-browser@1.9.4) (2023-04-06)

**Note:** Version bump only for package @amplitude/analytics-browser

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [1.9.3](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@1.9.2...@amplitude/analytics-browser@1.9.3) (2023-03-31)

**Note:** Version bump only for package @amplitude/analytics-browser

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [1.9.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@1.9.2-beta.0...@amplitude/analytics-browser@1.9.2) (2023-03-31)

**Note:** Version bump only for package @amplitude/analytics-browser

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [1.9.2-beta.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@1.9.1...@amplitude/analytics-browser@1.9.2-beta.0) (2023-03-31)

**Note:** Version bump only for package @amplitude/analytics-browser

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [1.9.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@1.9.1-beta.1...@amplitude/analytics-browser@1.9.1) (2023-03-03)

**Note:** Version bump only for package @amplitude/analytics-browser

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [1.9.1-beta.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@1.9.1-beta.0...@amplitude/analytics-browser@1.9.1-beta.1) (2023-03-03)

### Bug Fixes

- event types and properties for default events ([#341](https://github.com/amplitude/Amplitude-TypeScript/issues/341))
  ([707522d](https://github.com/amplitude/Amplitude-TypeScript/commit/707522d440d5aa3be48809afcb44a4147f103903))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [1.9.1-beta.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@1.9.0...@amplitude/analytics-browser@1.9.1-beta.0) (2023-03-03)

### Bug Fixes

- push user id and device id changes to analytics connector
  ([#342](https://github.com/amplitude/Amplitude-TypeScript/issues/342))
  ([3214b08](https://github.com/amplitude/Amplitude-TypeScript/commit/3214b0836eb03e39b5753b1e6be30e1c2f5770ca))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

# [1.9.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@1.9.0-beta.4...@amplitude/analytics-browser@1.9.0) (2023-02-27)

**Note:** Version bump only for package @amplitude/analytics-browser

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

# [1.9.0-beta.4](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@1.9.0-beta.3...@amplitude/analytics-browser@1.9.0-beta.4) (2023-02-27)

### Bug Fixes

- attach listener to nested nodes ([#339](https://github.com/amplitude/Amplitude-TypeScript/issues/339))
  ([f6d19c4](https://github.com/amplitude/Amplitude-TypeScript/commit/f6d19c4ef72d44fac6072e677d4de87fd198e5dd))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

# [1.9.0-beta.3](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@1.9.0-beta.2...@amplitude/analytics-browser@1.9.0-beta.3) (2023-02-26)

### Bug Fixes

- improve error handling for file download tracking
  ([#338](https://github.com/amplitude/Amplitude-TypeScript/issues/338))
  ([46cf131](https://github.com/amplitude/Amplitude-TypeScript/commit/46cf131945539ec634a74b257088bf7fe67e2181))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

# [1.9.0-beta.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@1.9.0-beta.1...@amplitude/analytics-browser@1.9.0-beta.2) (2023-02-25)

### Bug Fixes

- inconsistent user and device id on session events
  ([#337](https://github.com/amplitude/Amplitude-TypeScript/issues/337))
  ([0dfbc6c](https://github.com/amplitude/Amplitude-TypeScript/commit/0dfbc6c78335a7578fc0207d91c1ef9845950f16))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

# [1.9.0-beta.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@1.9.0-beta.0...@amplitude/analytics-browser@1.9.0-beta.1) (2023-02-24)

### Bug Fixes

- improper cookie usage ([#330](https://github.com/amplitude/Amplitude-TypeScript/issues/330))
  ([e670091](https://github.com/amplitude/Amplitude-TypeScript/commit/e670091e59014bb35bd9b3ec2a7192f259393575))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

# [1.9.0-beta.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@1.8.0...@amplitude/analytics-browser@1.9.0-beta.0) (2023-02-24)

### Bug Fixes

- consolidate web attribution and page view tracking plugins for marketing analytics use case
  ([c268997](https://github.com/amplitude/Amplitude-TypeScript/commit/c26899787611daeda7fca288e260bbc42a831130))
- update event types of default events
  ([5bd7887](https://github.com/amplitude/Amplitude-TypeScript/commit/5bd7887abce9cc893a624747108d5df35aa23da4))

### Features

- add form interaction and file download plugins
  ([22b10f1](https://github.com/amplitude/Amplitude-TypeScript/commit/22b10f1dada8ab264f9bd74a4065c06e9aec4334))
- add session start/end event tracker ([#332](https://github.com/amplitude/Amplitude-TypeScript/issues/332))
  ([e26cf15](https://github.com/amplitude/Amplitude-TypeScript/commit/e26cf15503c59d3b25bd54391bb330a8c634eca3))
- allow custom page view event type ([#335](https://github.com/amplitude/Amplitude-TypeScript/issues/335))
  ([0a4f8ed](https://github.com/amplitude/Amplitude-TypeScript/commit/0a4f8ede6e30ec3450ac0a468cf22b9266b0b23c))
- pass amplitude instance to plugin.setup for enhanced plugin capabilities
  ([#328](https://github.com/amplitude/Amplitude-TypeScript/issues/328))
  ([91eeaa0](https://github.com/amplitude/Amplitude-TypeScript/commit/91eeaa0d6bff6bde39538bb54548a938df784462))
- retrofit web attribution and page view plugins to browser SDK
  ([#331](https://github.com/amplitude/Amplitude-TypeScript/issues/331))
  ([ba845d3](https://github.com/amplitude/Amplitude-TypeScript/commit/ba845d3329bd6bebe3b89f24f4f316088c2d62b9))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

# [1.8.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@1.7.1...@amplitude/analytics-browser@1.8.0) (2023-02-09)

### Features

- add file download tracker plugin ([#322](https://github.com/amplitude/Amplitude-TypeScript/issues/322))
  ([1604409](https://github.com/amplitude/Amplitude-TypeScript/commit/16044091135b0983f2edb3931ddf5d2c213be3fc))
- add form interaction event tracker plugin ([#323](https://github.com/amplitude/Amplitude-TypeScript/issues/323))
  ([f6ee918](https://github.com/amplitude/Amplitude-TypeScript/commit/f6ee918a22138f6be260580a5b48ecff60ff950f))
- add named instances for google tag manager use case
  ([#326](https://github.com/amplitude/Amplitude-TypeScript/issues/326))
  ([327ef9a](https://github.com/amplitude/Amplitude-TypeScript/commit/327ef9a3d097f892e41814cb02b90453e2d39ed5))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [1.7.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@1.7.0...@amplitude/analytics-browser@1.7.1) (2023-02-02)

**Note:** Version bump only for package @amplitude/analytics-browser

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

# [1.7.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@1.7.0-beta.0...@amplitude/analytics-browser@1.7.0) (2023-01-31)

**Note:** Version bump only for package @amplitude/analytics-browser

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

# [1.7.0-beta.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@1.6.8...@amplitude/analytics-browser@1.7.0-beta.0) (2023-01-26)

### Features

- allow opt out of deleting legacy sdk cookies
  ([c6a82fb](https://github.com/amplitude/Amplitude-TypeScript/commit/c6a82fb52e1301e427116891d1f31208bcfc6548))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [1.6.8](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@1.6.7...@amplitude/analytics-browser@1.6.8) (2023-01-11)

**Note:** Version bump only for package @amplitude/analytics-browser

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [1.6.7](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@1.6.6...@amplitude/analytics-browser@1.6.7) (2022-12-21)

### Bug Fixes

- upgrade dependencies to resolve dependabot vulnerability alerts
  ([#299](https://github.com/amplitude/Amplitude-TypeScript/issues/299))
  ([7dd1cd1](https://github.com/amplitude/Amplitude-TypeScript/commit/7dd1cd1b23a71981a4ad90b4b30cc9b7d28c4412))

### Reverts

- Revert "Updated dependencies"
  ([7ca9964](https://github.com/amplitude/Amplitude-TypeScript/commit/7ca9964781e4b900c6c027bdddf2ae1e7428ba18))

## [1.6.6](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@1.6.5...@amplitude/analytics-browser@1.6.6) (2022-12-06)

**Note:** Version bump only for package @amplitude/analytics-browser

## [1.6.5](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@1.6.4...@amplitude/analytics-browser@1.6.5) (2022-12-05)

**Note:** Version bump only for package @amplitude/analytics-browser

## [1.6.4](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@1.6.3...@amplitude/analytics-browser@1.6.4) (2022-11-28)

**Note:** Version bump only for package @amplitude/analytics-browser

## [1.6.3](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@1.6.2...@amplitude/analytics-browser@1.6.3) (2022-11-22)

### Bug Fixes

- removed es6 syntax to support GTM usage ([#282](https://github.com/amplitude/Amplitude-TypeScript/issues/282))
  ([29f885a](https://github.com/amplitude/Amplitude-TypeScript/commit/29f885ae2258949124c1a450354525c2cc5316cf))

## [1.6.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@1.6.1...@amplitude/analytics-browser@1.6.2) (2022-11-15)

**Note:** Version bump only for package @amplitude/analytics-browser

## [1.6.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@1.6.0...@amplitude/analytics-browser@1.6.1) (2022-11-01)

**Note:** Version bump only for package @amplitude/analytics-browser

# [1.6.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@1.5.8...@amplitude/analytics-browser@1.6.0) (2022-11-01)

### Features

- enhance logger with debug information ([#254](https://github.com/amplitude/Amplitude-TypeScript/issues/254))
  ([5c6175e](https://github.com/amplitude/Amplitude-TypeScript/commit/5c6175e9372cbeea264ddb34c6cc68148063d4f7))

## [1.5.8](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@1.5.7...@amplitude/analytics-browser@1.5.8) (2022-10-26)

**Note:** Version bump only for package @amplitude/analytics-browser

## [1.5.7](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@1.5.7-beta.1...@amplitude/analytics-browser@1.5.7) (2022-10-25)

**Note:** Version bump only for package @amplitude/analytics-browser

## [1.5.7-beta.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@1.5.7-beta.0...@amplitude/analytics-browser@1.5.7-beta.1) (2022-10-25)

### Reverts

- add logging around cookie storage ([#256](https://github.com/amplitude/Amplitude-TypeScript/issues/256))
  ([12016e7](https://github.com/amplitude/Amplitude-TypeScript/commit/12016e7eddb7bec885883c0ebf1619fc447beb87))

## [1.5.7-beta.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@1.5.6...@amplitude/analytics-browser@1.5.7-beta.0) (2022-10-25)

### Bug Fixes

- add logging around cookie storage ([#255](https://github.com/amplitude/Amplitude-TypeScript/issues/255))
  ([dee9d32](https://github.com/amplitude/Amplitude-TypeScript/commit/dee9d3299b90b71576a8c435c26a03c1dcabdae4))

## [1.5.6](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@1.5.5...@amplitude/analytics-browser@1.5.6) (2022-10-25)

### Bug Fixes

- add safe check for global scope before loading SDK
  ([#252](https://github.com/amplitude/Amplitude-TypeScript/issues/252))
  ([a3f4f6f](https://github.com/amplitude/Amplitude-TypeScript/commit/a3f4f6f7b11abd9cdbdf064e31e32d5fc3e92031))
- invoke pre-init track fns after attribution ([#253](https://github.com/amplitude/Amplitude-TypeScript/issues/253))
  ([b8996d7](https://github.com/amplitude/Amplitude-TypeScript/commit/b8996d793f74d388c1a96e0cde5c0ac060c1e565))

## [1.5.5](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@1.5.4...@amplitude/analytics-browser@1.5.5) (2022-10-14)

### Bug Fixes

- globalThis polyfill ([#250](https://github.com/amplitude/Amplitude-TypeScript/issues/250))
  ([c52f263](https://github.com/amplitude/Amplitude-TypeScript/commit/c52f2631f7a1884a7bac89538407681f6224a27e))
- run queued functions after attribution in browser-client.ts
  ([#249](https://github.com/amplitude/Amplitude-TypeScript/issues/249))
  ([751b7ca](https://github.com/amplitude/Amplitude-TypeScript/commit/751b7ca6b0f05131dc932b89dd89e8979e334b4b))
- update userId/deviceId in identify call if eventOptions contains userId/deviceId
  ([#244](https://github.com/amplitude/Amplitude-TypeScript/issues/244))
  ([578cbe2](https://github.com/amplitude/Amplitude-TypeScript/commit/578cbe218de84d7fdd4930f75820beda6f85ce6d))

## [1.5.4](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@1.5.3...@amplitude/analytics-browser@1.5.4) (2022-10-04)

**Note:** Version bump only for package @amplitude/analytics-browser

## [1.5.3](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@1.5.2...@amplitude/analytics-browser@1.5.3) (2022-09-30)

**Note:** Version bump only for package @amplitude/analytics-browser

## [1.5.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@1.5.1...@amplitude/analytics-browser@1.5.2) (2022-09-30)

### Bug Fixes

- cover the case when apiKey is missing in the runtime
  ([#240](https://github.com/amplitude/Amplitude-TypeScript/issues/240))
  ([308bbe8](https://github.com/amplitude/Amplitude-TypeScript/commit/308bbe8337cbab366a0ca255f2d665101f4781a0))

## [1.5.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@1.5.1-beta.1...@amplitude/analytics-browser@1.5.1) (2022-09-28)

**Note:** Version bump only for package @amplitude/analytics-browser

## [1.5.1-beta.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@1.5.1-beta.0...@amplitude/analytics-browser@1.5.1-beta.1) (2022-09-27)

### Bug Fixes

- define correct dependencies for @amplitude/analytics-connector
  ([#234](https://github.com/amplitude/Amplitude-TypeScript/issues/234))
  ([41c1351](https://github.com/amplitude/Amplitude-TypeScript/commit/41c1351e441b890b016ba123c4ed5747a4c33adb))

## [1.5.1-beta.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@1.5.0...@amplitude/analytics-browser@1.5.1-beta.0) (2022-09-26)

**Note:** Version bump only for package @amplitude/analytics-browser

# [1.5.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@1.4.1...@amplitude/analytics-browser@1.5.0) (2022-09-26)

### Features

- add analytics-marketing-analytics-browser package
  ([#215](https://github.com/amplitude/Amplitude-TypeScript/issues/215))
  ([8ce4f52](https://github.com/amplitude/Amplitude-TypeScript/commit/8ce4f5288868c7f63fd08be82510b4ed9029381a))

## [1.4.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@1.4.0...@amplitude/analytics-browser@1.4.1) (2022-09-22)

**Note:** Version bump only for package @amplitude/analytics-browser

# [1.4.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@1.3.0...@amplitude/analytics-browser@1.4.0) (2022-09-16)

### Features

- new marketing analytics plugin ([#213](https://github.com/amplitude/Amplitude-TypeScript/issues/213))
  ([02ff174](https://github.com/amplitude/Amplitude-TypeScript/commit/02ff174e3361173dbf15ed3acf72e950810e174f))

# [1.3.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@1.2.3...@amplitude/analytics-browser@1.3.0) (2022-09-08)

### Features

- add ingestion_metadata field ([#212](https://github.com/amplitude/Amplitude-TypeScript/issues/212))
  ([ebe8448](https://github.com/amplitude/Amplitude-TypeScript/commit/ebe8448b23609134f846e18da2e769158ca30bf1))

## [1.2.3](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@1.2.2...@amplitude/analytics-browser@1.2.3) (2022-08-31)

**Note:** Version bump only for package @amplitude/analytics-browser

## [1.2.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@1.2.1...@amplitude/analytics-browser@1.2.2) (2022-08-29)

### Bug Fixes

- add conditional check for window.location.search
  ([#198](https://github.com/amplitude/Amplitude-TypeScript/issues/198))
  ([e61b4db](https://github.com/amplitude/Amplitude-TypeScript/commit/e61b4db25e2e7677a3dcb2c8e71f26bcac9a9fd5))

## [1.2.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@1.2.0...@amplitude/analytics-browser@1.2.1) (2022-08-23)

### Bug Fixes

- pass options to testStorage ([#201](https://github.com/amplitude/Amplitude-TypeScript/issues/201))
  ([6e22eb0](https://github.com/amplitude/Amplitude-TypeScript/commit/6e22eb0c101c743b15bb49d9491082fd1fe1d90e))

# [1.2.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@1.1.5...@amplitude/analytics-browser@1.2.0) (2022-08-18)

### Bug Fixes

- handle parsing malformed urls for web attribution
  ([#192](https://github.com/amplitude/Amplitude-TypeScript/issues/192))
  ([cd254d6](https://github.com/amplitude/Amplitude-TypeScript/commit/cd254d6319d8bc7d92affc263ec12c9c39f82fb2))
- prevent concurrent init calls ([#191](https://github.com/amplitude/Amplitude-TypeScript/issues/191))
  ([efda076](https://github.com/amplitude/Amplitude-TypeScript/commit/efda0760f4f1e92e47a3150985e18efcc3b108d9))
- removes unused tracking options ([#193](https://github.com/amplitude/Amplitude-TypeScript/issues/193))
  ([2b57a8e](https://github.com/amplitude/Amplitude-TypeScript/commit/2b57a8e07971312b40c8287e2daddcfb2b55a832))

### Features

- adds create instance api ([#188](https://github.com/amplitude/Amplitude-TypeScript/issues/188))
  ([050c1d9](https://github.com/amplitude/Amplitude-TypeScript/commit/050c1d96cedbc9e68aedf6fd55e85d2d3dc2fee4))

## [1.1.5](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@1.1.4...@amplitude/analytics-browser@1.1.5) (2022-08-16)

**Note:** Version bump only for package @amplitude/analytics-browser

## [1.1.4](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@1.1.3...@amplitude/analytics-browser@1.1.4) (2022-08-13)

**Note:** Version bump only for package @amplitude/analytics-browser

## [1.1.3](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@1.1.2...@amplitude/analytics-browser@1.1.3) (2022-08-12)

### Bug Fixes

- add callable queue when init is pending ([#181](https://github.com/amplitude/Amplitude-TypeScript/issues/181))
  ([d8fc361](https://github.com/amplitude/Amplitude-TypeScript/commit/d8fc36195b96e2c10ccc5106027beaa7e970e0c0))

## [1.1.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@1.1.1...@amplitude/analytics-browser@1.1.2) (2022-08-02)

### Bug Fixes

- implement integration with experiment sdk for browser
  ([#156](https://github.com/amplitude/Amplitude-TypeScript/issues/156))
  ([075ba84](https://github.com/amplitude/Amplitude-TypeScript/commit/075ba84bb4d05fb6a256272d19c03cb692cb0c28))

## [1.1.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@1.1.0...@amplitude/analytics-browser@1.1.1) (2022-07-30)

### Bug Fixes

- fixes auto gen of snippet instructions ([#160](https://github.com/amplitude/Amplitude-TypeScript/issues/160))
  ([bbdf284](https://github.com/amplitude/Amplitude-TypeScript/commit/bbdf2840665f58507391ccdd9ca1398676bab194))

# [1.1.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@1.0.3...@amplitude/analytics-browser@1.1.0) (2022-07-29)

### Features

- add reset method for resetting userId and deviceId
  ([#157](https://github.com/amplitude/Amplitude-TypeScript/issues/157))
  ([8bfc864](https://github.com/amplitude/Amplitude-TypeScript/commit/8bfc864b15dd7e427556a50bc3de6b43b2485189))

## [1.0.3](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@1.0.2...@amplitude/analytics-browser@1.0.3) (2022-07-22)

### Bug Fixes

- missing tracked events before init issue ([#144](https://github.com/amplitude/Amplitude-TypeScript/issues/144))
  ([60d0f68](https://github.com/amplitude/Amplitude-TypeScript/commit/60d0f6848087f7b8fc3c870d55489a238e841b26))
- removes saveEvents config ([#147](https://github.com/amplitude/Amplitude-TypeScript/issues/147))
  ([6fde736](https://github.com/amplitude/Amplitude-TypeScript/commit/6fde736ca8a865462522082a8085673756dbcc7d))
- update default flush config for node ([#152](https://github.com/amplitude/Amplitude-TypeScript/issues/152))
  ([2445dff](https://github.com/amplitude/Amplitude-TypeScript/commit/2445dff0842e7e0a2b7ee767ab926b5a93348214))

## [1.0.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@1.0.1...@amplitude/analytics-browser@1.0.2) (2022-07-15)

**Note:** Version bump only for package @amplitude/analytics-browser

## [1.0.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@1.0.0...@amplitude/analytics-browser@1.0.1) (2022-07-13)

### Bug Fixes

- added flush to snippet template ([#131](https://github.com/amplitude/Amplitude-TypeScript/issues/131))
  ([97cf2b9](https://github.com/amplitude/Amplitude-TypeScript/commit/97cf2b90e852f4e2e72df8e2ba6b05f5583ac35a))

# [1.0.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@0.7.1...@amplitude/analytics-browser@1.0.0) (2022-06-29)

**Note:** Version bump only for package @amplitude/analytics-browser

## [0.7.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@0.7.0...@amplitude/analytics-browser@0.7.1) (2022-06-29)

### Bug Fixes

- encode cookies and set top level domain ([#130](https://github.com/amplitude/Amplitude-TypeScript/issues/130))
  ([0276dc4](https://github.com/amplitude/Amplitude-TypeScript/commit/0276dc4b3a24f96612cac94d742e7382ceed32bf))
- remove Awaited type to support older versions of typescript
  ([#121](https://github.com/amplitude/Amplitude-TypeScript/issues/121))
  ([23d36f8](https://github.com/amplitude/Amplitude-TypeScript/commit/23d36f8aade258b995132dafd725ada00e400916))

# [0.7.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@0.6.1...@amplitude/analytics-browser@0.7.0) (2022-06-29)

### Features

- add flush() api to send all events immediately ([#125](https://github.com/amplitude/Amplitude-TypeScript/issues/125))
  ([b5dbcbb](https://github.com/amplitude/Amplitude-TypeScript/commit/b5dbcbb803c76ee5ade7ea85f76fbea50d8bab49))
- make storage interface async to enable react-native
  ([#122](https://github.com/amplitude/Amplitude-TypeScript/issues/122))
  ([42bb39c](https://github.com/amplitude/Amplitude-TypeScript/commit/42bb39c967db015d5899487618d066f3540c9f18))

## [0.6.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@0.6.0...@amplitude/analytics-browser@0.6.1) (2022-06-24)

### Bug Fixes

- opt in auto page tracking ([#123](https://github.com/amplitude/Amplitude-TypeScript/issues/123))
  ([6db195b](https://github.com/amplitude/Amplitude-TypeScript/commit/6db195b7e46b1db48ff6c237a57a4503ae4c056e))

# [0.6.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@0.5.1...@amplitude/analytics-browser@0.6.0) (2022-06-24)

### Features

- add marketing campaign tracking ([#112](https://github.com/amplitude/Amplitude-TypeScript/issues/112))
  ([bca73ed](https://github.com/amplitude/Amplitude-TypeScript/commit/bca73ede308ecb1663986a99600657732969d60c))

## [0.5.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@0.5.0...@amplitude/analytics-browser@0.5.1) (2022-06-21)

### Bug Fixes

- remove userId and deviceId from createIdentifyEvent and createGroupIdentifyEvent
  ([#119](https://github.com/amplitude/Amplitude-TypeScript/issues/119))
  ([e7726bb](https://github.com/amplitude/Amplitude-TypeScript/commit/e7726bb9ba16c390638b51042169ede9e083e331))

# [0.5.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@0.4.1...@amplitude/analytics-browser@0.5.0) (2022-06-17)

### Bug Fixes

- allow setting undefined user id via setUserId() ([#116](https://github.com/amplitude/Amplitude-TypeScript/issues/116))
  ([46f63b5](https://github.com/amplitude/Amplitude-TypeScript/commit/46f63b549fda76fb84cddb8fb26c5671bba7df82))
- upgrade to @amplitude/ua-parser-js@0.7.31 ([#108](https://github.com/amplitude/Amplitude-TypeScript/issues/108))
  ([91ab888](https://github.com/amplitude/Amplitude-TypeScript/commit/91ab888dcf55eb8b8e4cc65ff28493ad84fad350))

### Features

- add Plan option to config ([#117](https://github.com/amplitude/Amplitude-TypeScript/issues/117))
  ([194d7e6](https://github.com/amplitude/Amplitude-TypeScript/commit/194d7e66af0209cb8155cf6aa0b05a5dcb170f9d))
- add regenerateDeviceId method ([#111](https://github.com/amplitude/Amplitude-TypeScript/issues/111))
  ([8980233](https://github.com/amplitude/Amplitude-TypeScript/commit/89802339bedaf682845271c1c1edca68e37eb5ec))
- introduce NodeJS package ([#92](https://github.com/amplitude/Amplitude-TypeScript/issues/92))
  ([476fb44](https://github.com/amplitude/Amplitude-TypeScript/commit/476fb44efcf2dfcd84af6f0ef45e141ad87dac43))

## [0.4.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@0.4.0...@amplitude/analytics-browser@0.4.1) (2022-05-17)

**Note:** Version bump only for package @amplitude/analytics-browser

# [0.4.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@0.3.1...@amplitude/analytics-browser@0.4.0) (2022-05-12)

### Bug Fixes

- cookie expires prematurely due to incorrectly used option
  ([#91](https://github.com/amplitude/Amplitude-TypeScript/issues/91))
  ([d6cbf49](https://github.com/amplitude/Amplitude-TypeScript/commit/d6cbf49ac044f32c8bd784079179bd76fa36b403))

### Features

- parse old cookies and convert to new format ([#85](https://github.com/amplitude/Amplitude-TypeScript/issues/85))
  ([bda78be](https://github.com/amplitude/Amplitude-TypeScript/commit/bda78be5d2de335e7b1ff6da413b20d3dc751aca))

## [0.3.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@0.3.0...@amplitude/analytics-browser@0.3.1) (2022-04-09)

**Note:** Version bump only for package @amplitude/analytics-browser

# [0.3.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@0.2.4...@amplitude/analytics-browser@0.3.0) (2022-04-09)

### Bug Fixes

- fix error handling in fetch client ([#79](https://github.com/amplitude/Amplitude-TypeScript/issues/79))
  ([749925f](https://github.com/amplitude/Amplitude-TypeScript/commit/749925f907ba72f0e67f3828da99151d00278e6b))

### Features

- minify snippet file and add script to update readme for minified snippet
  ([#77](https://github.com/amplitude/Amplitude-TypeScript/issues/77))
  ([9917e44](https://github.com/amplitude/Amplitude-TypeScript/commit/9917e44738a62251abea328c83d98922450387ca))

## [0.2.4](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@0.2.3...@amplitude/analytics-browser@0.2.4) (2022-04-06)

**Note:** Version bump only for package @amplitude/analytics-browser

## [0.2.3](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@0.2.2...@amplitude/analytics-browser@0.2.3) (2022-04-02)

### Bug Fixes

- move types to analytics-types ([#70](https://github.com/amplitude/Amplitude-TypeScript/issues/70))
  ([0cb4155](https://github.com/amplitude/Amplitude-TypeScript/commit/0cb41556f2f6be41a7b4838d33ce517289d4d880))

## [0.2.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@0.2.1...@amplitude/analytics-browser@0.2.2) (2022-04-01)

**Note:** Version bump only for package @amplitude/analytics-browser

## [0.2.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@0.2.0...@amplitude/analytics-browser@0.2.1) (2022-04-01)

**Note:** Version bump only for package @amplitude/analytics-browser

# [0.2.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@0.1.1...@amplitude/analytics-browser@0.2.0) (2022-04-01)

### Bug Fixes

- context plugin library version
  ([8d29c6f](https://github.com/amplitude/Amplitude-TypeScript/commit/8d29c6f4a612510188d920ac243c0bdb116fe02c))

### Features

- add snippet promise support ([#64](https://github.com/amplitude/Amplitude-TypeScript/issues/64))
  ([4d23c98](https://github.com/amplitude/Amplitude-TypeScript/commit/4d23c98c25c7caa4cd5e63b2a37398f711991288))

## [0.1.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-browser@0.1.0...@amplitude/analytics-browser@0.1.1) (2022-03-31)

### Bug Fixes

- add missing dependency
  ([6283f64](https://github.com/amplitude/Amplitude-TypeScript/commit/6283f64dc40b070d68a0243a93ab58d95d436664))
- move src/version update to npm prepare
  ([2101ab9](https://github.com/amplitude/Amplitude-TypeScript/commit/2101ab92ee874dd1536071c65318dd9c6fac123f))

# 0.1.0 (2022-03-31)

### Bug Fixes

- address issues with usage in service worker and server-side rendering
  ([#46](https://github.com/amplitude/Amplitude-TypeScript/issues/46))
  ([28131b8](https://github.com/amplitude/Amplitude-TypeScript/commit/28131b85a0d86bfb8276993d8152f815d2a3d74d))
- couple plugins with config instance ([#43](https://github.com/amplitude/Amplitude-TypeScript/issues/43))
  ([abf687a](https://github.com/amplitude/Amplitude-TypeScript/commit/abf687a5d7a395638d8154f65ececc9b5464c366))
- deserialize json stored in cookies and local storage
  ([#11](https://github.com/amplitude/Amplitude-TypeScript/issues/11))
  ([e4346f7](https://github.com/amplitude/Amplitude-TypeScript/commit/e4346f73e020f59ea8fce1af968b7aedd4a73ba0))
- snippet install script and public interface ([#57](https://github.com/amplitude/Amplitude-TypeScript/issues/57))
  ([93f5b89](https://github.com/amplitude/Amplitude-TypeScript/commit/93f5b89c40d49e81f61daf66cea5627b768f58b5))
- update cookies last event time ([#54](https://github.com/amplitude/Amplitude-TypeScript/issues/54))
  ([73a26ca](https://github.com/amplitude/Amplitude-TypeScript/commit/73a26ca87c0b8ae3be0b58d1789bf874cb0cf814))
- update event results callback parameter ([#29](https://github.com/amplitude/Amplitude-TypeScript/issues/29))
  ([1acd3c0](https://github.com/amplitude/Amplitude-TypeScript/commit/1acd3c02310e5e9a2b7ab19140f7d6249e9a8452))
- update logger config to logger provider ([#19](https://github.com/amplitude/Amplitude-TypeScript/issues/19))
  ([ef89d9f](https://github.com/amplitude/Amplitude-TypeScript/commit/ef89d9f5ffdc9dd88c3652ac36705c79741f53d1))
- update tracking options for browser client ([#23](https://github.com/amplitude/Amplitude-TypeScript/issues/23))
  ([acb9960](https://github.com/amplitude/Amplitude-TypeScript/commit/acb99608012d6c885d94971fdd855526356edc6c))
- updates library event field in context plugin ([#28](https://github.com/amplitude/Amplitude-TypeScript/issues/28))
  ([4821675](https://github.com/amplitude/Amplitude-TypeScript/commit/48216752f2105b6f2f71114913c5d9e19d192c7c))
- use config reference as plugin instance property ([#21](https://github.com/amplitude/Amplitude-TypeScript/issues/21))
  ([38c2e33](https://github.com/amplitude/Amplitude-TypeScript/commit/38c2e3334b27063e23275c020207f647acbbaf6f))
- use uuid for default device id ([#20](https://github.com/amplitude/Amplitude-TypeScript/issues/20))
  ([7f058e8](https://github.com/amplitude/Amplitude-TypeScript/commit/7f058e8723b9611ffb8fccb9ba80ba9bb296be4e))
- window reference and intellisense type def for IDE
  ([#55](https://github.com/amplitude/Amplitude-TypeScript/issues/55))
  ([14eef98](https://github.com/amplitude/Amplitude-TypeScript/commit/14eef98fe7e7275ba8222586922101b326d28c43))

### Features

- add amplitude built-in plugins ([#22](https://github.com/amplitude/Amplitude-TypeScript/issues/22))
  ([443a424](https://github.com/amplitude/Amplitude-TypeScript/commit/443a424d6dfd3a2c867f528f953429151de96ed0))
- add context plugin ([#13](https://github.com/amplitude/Amplitude-TypeScript/issues/13))
  ([3d63991](https://github.com/amplitude/Amplitude-TypeScript/commit/3d639917905b25cab0bb012286b8ba487d0f63fb))
- add EU and batch endpoint support ([#50](https://github.com/amplitude/Amplitude-TypeScript/issues/50))
  ([af6be60](https://github.com/amplitude/Amplitude-TypeScript/commit/af6be606a0e049657129ddbcbbf83c3dff844443))
- add getter and setter for config and group ([#45](https://github.com/amplitude/Amplitude-TypeScript/issues/45))
  ([60e0073](https://github.com/amplitude/Amplitude-TypeScript/commit/60e00734a73002dffc98ddf6171ee74c5ac53aa4))
- add partner_id in event options ([#38](https://github.com/amplitude/Amplitude-TypeScript/issues/38))
  ([880fe57](https://github.com/amplitude/Amplitude-TypeScript/commit/880fe57e5813d8bbe05c2a2a9428bd8a0a1e7d08))
- add serverZone check while calling getApiHost ([#51](https://github.com/amplitude/Amplitude-TypeScript/issues/51))
  ([fa3014d](https://github.com/amplitude/Amplitude-TypeScript/commit/fa3014dd730e624b6320769edbdf35350d0edc3d))
- add snippet installation ([#36](https://github.com/amplitude/Amplitude-TypeScript/issues/36))
  ([85348d5](https://github.com/amplitude/Amplitude-TypeScript/commit/85348d5ff719bf30ed3a93ed11dd97ed98ff862a))
- adds session management ([#15](https://github.com/amplitude/Amplitude-TypeScript/issues/15))
  ([e23a563](https://github.com/amplitude/Amplitude-TypeScript/commit/e23a563c27befa5a3dc31ee55c559359e0159de3))
- attribution tracking ([#24](https://github.com/amplitude/Amplitude-TypeScript/issues/24))
  ([c12678e](https://github.com/amplitude/Amplitude-TypeScript/commit/c12678e2aad98d333982ddb1ea4afb67a050bb1d))
- browser init config ([#6](https://github.com/amplitude/Amplitude-TypeScript/issues/6))
  ([c5a0992](https://github.com/amplitude/Amplitude-TypeScript/commit/c5a09925e64f8a613eeab612ee6efb43419f39b4))
- create browser folder structure ([#5](https://github.com/amplitude/Amplitude-TypeScript/issues/5))
  ([b1b279d](https://github.com/amplitude/Amplitude-TypeScript/commit/b1b279da067af7a5ca0c797b4f45fc154e3c2ae4))
- create cookie/events storage providers ([#7](https://github.com/amplitude/Amplitude-TypeScript/issues/7))
  ([b3d6fab](https://github.com/amplitude/Amplitude-TypeScript/commit/b3d6fab5239d0d14854af9aa8a0c31826447ac48))
- create transport providers (fetch/xhr/sendBeacon) ([#8](https://github.com/amplitude/Amplitude-TypeScript/issues/8))
  ([5ad3477](https://github.com/amplitude/Amplitude-TypeScript/commit/5ad3477974c779d696088922f56cae38a89f911c))
- expose core apis ([#37](https://github.com/amplitude/Amplitude-TypeScript/issues/37))
  ([ea034de](https://github.com/amplitude/Amplitude-TypeScript/commit/ea034de03737570ae42e9b844835744362cc73df))
- implement save events to storage on destination plugin
  ([#26](https://github.com/amplitude/Amplitude-TypeScript/issues/26))
  ([5f47677](https://github.com/amplitude/Amplitude-TypeScript/commit/5f476773f0a546db15de45fc40725a138a037c97))
- implements optOut config ([#30](https://github.com/amplitude/Amplitude-TypeScript/issues/30))
  ([bdf1eb0](https://github.com/amplitude/Amplitude-TypeScript/commit/bdf1eb0c46f535947f66162639dd0b23f154ce28))
- improve browser config logic ([#56](https://github.com/amplitude/Amplitude-TypeScript/issues/56))
  ([3054c68](https://github.com/amplitude/Amplitude-TypeScript/commit/3054c6856dd8f8ed49c9326f25c14b672890915b))
- introduce amplitude sdk promises ([#52](https://github.com/amplitude/Amplitude-TypeScript/issues/52))
  ([75f79c0](https://github.com/amplitude/Amplitude-TypeScript/commit/75f79c023b136b9148b79514f65515342e9b3d37))
- set transport api ([#58](https://github.com/amplitude/Amplitude-TypeScript/issues/58))
  ([addd2dd](https://github.com/amplitude/Amplitude-TypeScript/commit/addd2dd70d25b6977ad7faa044da518bf7b9295b))
- update track event ([#25](https://github.com/amplitude/Amplitude-TypeScript/issues/25))
  ([bcccd65](https://github.com/amplitude/Amplitude-TypeScript/commit/bcccd659f83bd235ce7cb59848e259e14e1df392))
