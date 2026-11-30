# Change Log

All notable changes to this project will be documented in this file.
See [Conventional Commits](https://conventionalcommits.org) for commit guidelines.

# [2.64.0-video-analytics-13.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.63.1...@amplitude/analytics-core@2.64.0-video-analytics-13.0) (2026-11-30)


### Bug Fixes

* add error handling to video element ([#1981](https://github.com/amplitude/Amplitude-TypeScript/issues/1981)) ([f880e75](https://github.com/amplitude/Amplitude-TypeScript/commit/f880e7555eac43545ff12f71138e847c2cc3cde1))
* **analytics-browser:** rename Video events to align with new standards ([#1971](https://github.com/amplitude/Amplitude-TypeScript/issues/1971)) ([5728a20](https://github.com/amplitude/Amplitude-TypeScript/commit/5728a2024068b3aaab486475a50cf996e046dc8a))
* **analytics-browser:** retry unacknowledged video heartbeat events ([#2172](https://github.com/amplitude/Amplitude-TypeScript/issues/2172)) ([697237f](https://github.com/amplitude/Amplitude-TypeScript/commit/697237fb58d301eeb4fb58c2914c42823f727ab4))
* **analytics-core:** flush heartbeat events before awaiting delivery ([#2199](https://github.com/amplitude/Amplitude-TypeScript/issues/2199)) ([fe3ec72](https://github.com/amplitude/Amplitude-TypeScript/commit/fe3ec728e2e29e5ad3d7ff8124743a93c4737cbe))
* **analytics-core:** track video playback on playing (SDK-723) ([#2177](https://github.com/amplitude/Amplitude-TypeScript/issues/2177)) ([faed380](https://github.com/amplitude/Amplitude-TypeScript/commit/faed380274ba2be492f79efe296175fbf411fda5))
* **browser:** finalize untracked media stops before teardown ([#2162](https://github.com/amplitude/Amplitude-TypeScript/issues/2162)) ([ac5b95d](https://github.com/amplitude/Amplitude-TypeScript/commit/ac5b95d7b9c114c66c1dae770ecce6af36c894cb))
* fixes delayed events cleanup logic ([#1977](https://github.com/amplitude/Amplitude-TypeScript/issues/1977)) ([486e7b5](https://github.com/amplitude/Amplitude-TypeScript/commit/486e7b5549171e7399965aa3e91dee8836e4821c))
* show content_changed as cause of stop on src change ([#2061](https://github.com/amplitude/Amplitude-TypeScript/issues/2061)) ([b51386c](https://github.com/amplitude/Amplitude-TypeScript/commit/b51386c86e1bde324fd2d714be20e8ab7255097a))
* suppress stale event error logs ([#2129](https://github.com/amplitude/Amplitude-TypeScript/issues/2129)) ([ad0d071](https://github.com/amplitude/Amplitude-TypeScript/commit/ad0d07110ace93faab08a5625156f6f96b4714a4))
* transpose pause and ended handlers ([#1986](https://github.com/amplitude/Amplitude-TypeScript/issues/1986)) ([bdea070](https://github.com/amplitude/Amplitude-TypeScript/commit/bdea070c490b141cba5c7379d809903631aa2931))
* **video-analytics:** capture video ended when video changes ([#2053](https://github.com/amplitude/Amplitude-TypeScript/issues/2053)) ([23c6e15](https://github.com/amplitude/Amplitude-TypeScript/commit/23c6e1581d6e5aa49ba549bbfb4e7db581e86d74))
* **video-analytics:** refine taxonomy to align with definition better ([#2012](https://github.com/amplitude/Amplitude-TypeScript/issues/2012)) ([b4bbc54](https://github.com/amplitude/Amplitude-TypeScript/commit/b4bbc54202007f7b3ca6b0361a34c7616d8ecdf3))
* **video-analytics:** tweak taxonomy to match mobile ([#2006](https://github.com/amplitude/Amplitude-TypeScript/issues/2006)) ([75a61cc](https://github.com/amplitude/Amplitude-TypeScript/commit/75a61ccb24748d0605ce7e0a7df7d8211ed95683))
* **video-analytics:** update taxonomy + remove start_time ([#2058](https://github.com/amplitude/Amplitude-TypeScript/issues/2058)) ([648e0e3](https://github.com/amplitude/Amplitude-TypeScript/commit/648e0e30b45a599944e5510d527382d8db45ddec))
* **video:** make video flush on pageHide ([#2025](https://github.com/amplitude/Amplitude-TypeScript/issues/2025)) ([b6cdc48](https://github.com/amplitude/Amplitude-TypeScript/commit/b6cdc483e0c2552bf5cc9453a2f584a3c7480703))


### Features

* **analytics-browser:** add heartbeat service to video tracker ([#1839](https://github.com/amplitude/Amplitude-TypeScript/issues/1839)) ([cecda1b](https://github.com/amplitude/Amplitude-TypeScript/commit/cecda1ba78e17ddb615e7a88d2b2e0fbc18ac03b))
* **browser-analytics:** add engaged-time tracking ([#2062](https://github.com/amplitude/Amplitude-TypeScript/issues/2062)) ([25e7804](https://github.com/amplitude/Amplitude-TypeScript/commit/25e7804721d65be5c564c7341fab1d3199f37fe3))
* **browser:** integrate independent engaged-time tracking (SDK-692) ([#2173](https://github.com/amplitude/Amplitude-TypeScript/issues/2173)) ([7a8fc25](https://github.com/amplitude/Amplitude-TypeScript/commit/7a8fc256ba8f4e4e6a934df42d2e291d2fef20cd))
* **browser:** support shared custom HTTP clients ([#2207](https://github.com/amplitude/Amplitude-TypeScript/issues/2207)) ([3b775b3](https://github.com/amplitude/Amplitude-TypeScript/commit/3b775b3bc246ca32db8cd3dfa30d46fb16863110))
* **engagement:** add independent engaged-time plugin (SDK-692) ([#2166](https://github.com/amplitude/Amplitude-TypeScript/issues/2166)) ([1d3c573](https://github.com/amplitude/Amplitude-TypeScript/commit/1d3c573561388a35ce4dd7654594c6f659116ae7))





## [2.63.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.63.0...@amplitude/analytics-core@2.63.1) (2026-11-25)


### Bug Fixes

* **analytics-core:** save the restored event queue once ([#2158](https://github.com/amplitude/Amplitude-TypeScript/issues/2158)) ([c29b8d7](https://github.com/amplitude/Amplitude-TypeScript/commit/c29b8d7aa1b7ed44f50bf9e1d867fc6ea483a4fb))





# [2.63.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.62.2...@amplitude/analytics-core@2.63.0) (2026-11-23)


### Bug Fixes

* **analytics-core:** decode form query parameters without truncation ([#2189](https://github.com/amplitude/Amplitude-TypeScript/issues/2189)) ([ae35aec](https://github.com/amplitude/Amplitude-TypeScript/commit/ae35aecfa78a9d662f3e5e671797b6a4f5bb84d1))


### Features

* **analytics-browser:** remove custom enrichment plugin ([#2190](https://github.com/amplitude/Amplitude-TypeScript/issues/2190)) ([d656d16](https://github.com/amplitude/Amplitude-TypeScript/commit/d656d16bea9aba05a7266f76b12fc6c15ca052d7))
* **analytics-react-native:** support Dead Clicks in react native ([#2132](https://github.com/amplitude/Amplitude-TypeScript/issues/2132)) ([b94a033](https://github.com/amplitude/Amplitude-TypeScript/commit/b94a0333beda4bf5fe87ff286e01fb962fe8aa82))





## [2.62.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.62.1...@amplitude/analytics-core@2.62.2) (2026-11-19)


### Bug Fixes

* **analytics-core:** save the event queue once when restoring unsent events ([#2136](https://github.com/amplitude/Amplitude-TypeScript/issues/2136)) ([2a3b980](https://github.com/amplitude/Amplitude-TypeScript/commit/2a3b9800bf79061f1cb8f9fe3ef323b31d7a27ba))
* **autocapture:** mask sensitive strings before truncating ([#2171](https://github.com/amplitude/Amplitude-TypeScript/issues/2171)) ([e7f0905](https://github.com/amplitude/Amplitude-TypeScript/commit/e7f0905092ac9bf28f13f9e1b1fc204f8b84ff35))





## [2.62.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.62.0...@amplitude/analytics-core@2.62.1) (2026-11-06)

**Note:** Version bump only for package @amplitude/analytics-core





# [2.62.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.61.0...@amplitude/analytics-core@2.62.0) (2026-10-30)


### Features

* **analytics-browser:** add page context and SDK initialization offset ([#2067](https://github.com/amplitude/Amplitude-TypeScript/issues/2067)) ([cc7389f](https://github.com/amplitude/Amplitude-TypeScript/commit/cc7389fd5a3547f46d078ebd7971134f1c9f2411))
* **core:** add shared network request event factory ([#2093](https://github.com/amplitude/Amplitude-TypeScript/issues/2093)) ([42a171b](https://github.com/amplitude/Amplitude-TypeScript/commit/42a171b7f3dd22f8f14c86155d93c727e5871541))





# [2.61.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.60.3...@amplitude/analytics-core@2.61.0) (2026-10-20)


### Bug Fixes

* **browser:** share page view ids across sdk instances ([#2052](https://github.com/amplitude/Amplitude-TypeScript/issues/2052)) ([4de670b](https://github.com/amplitude/Amplitude-TypeScript/commit/4de670bec16521fbdf93e3541f6c4d57132ecd96))


### Features

* **analytics-react-native:** make React Native autocapture generally available ([#2064](https://github.com/amplitude/Amplitude-TypeScript/issues/2064)) ([9243572](https://github.com/amplitude/Amplitude-TypeScript/commit/92435722b698af23cc6542687d82ac0ef72de488))





## [2.60.3](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.60.2...@amplitude/analytics-core@2.60.3) (2026-10-15)


### Bug Fixes

* **unified:** bump connector and experiment deps for exposure groups ([#2060](https://github.com/amplitude/Amplitude-TypeScript/issues/2060)) ([8a5d342](https://github.com/amplitude/Amplitude-TypeScript/commit/8a5d3420da90edca33507f8aed848a8943594420))





## [2.60.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.60.1...@amplitude/analytics-core@2.60.2) (2026-10-09)


### Bug Fixes

* **analytics-react-native:** support errorClick singular format Remote Config ([#2041](https://github.com/amplitude/Amplitude-TypeScript/issues/2041)) ([3e25191](https://github.com/amplitude/Amplitude-TypeScript/commit/3e25191a9417f81dbe56ac5109b41ddc0b13f90a))





## [2.60.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.60.0...@amplitude/analytics-core@2.60.1) (2026-10-08)


### Bug Fixes

* **analytics-core:** clarify README package description ([#2045](https://github.com/amplitude/Amplitude-TypeScript/issues/2045)) ([ce14843](https://github.com/amplitude/Amplitude-TypeScript/commit/ce1484327ab2d6676dfd085d723cf13fa759a6e1))





# [2.60.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.59.0...@amplitude/analytics-core@2.60.0) (2026-10-07)


### Bug Fixes

* **analytics-core:** resolve hung promises for duplicate insert_id during upload ([#2029](https://github.com/amplitude/Amplitude-TypeScript/issues/2029)) ([ee67ead](https://github.com/amplitude/Amplitude-TypeScript/commit/ee67ead46f1624c1bfa697f70e71ef064a0bf641))


### Features

* **analytics-react-native:** experimental -- error clicks ([#2017](https://github.com/amplitude/Amplitude-TypeScript/issues/2017)) ([17e9da4](https://github.com/amplitude/Amplitude-TypeScript/commit/17e9da421df456c50c88273c1d4cc3fb9db36040))
* **plugin-autocapture-browser:** support shadow dom in elementInteractions ([#2035](https://github.com/amplitude/Amplitude-TypeScript/issues/2035)) ([02ec439](https://github.com/amplitude/Amplitude-TypeScript/commit/02ec439d5768fe2c4f707d217299ece19bdbe348))





# [2.59.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.58.1...@amplitude/analytics-core@2.59.0) (2026-09-29)


### Features

* **analytics-react-native:** support Rage Clicks ([#2014](https://github.com/amplitude/Amplitude-TypeScript/issues/2014)) ([a7ca1dd](https://github.com/amplitude/Amplitude-TypeScript/commit/a7ca1ddf1711ee0160ce6f314a1535d9a6a9fd0e))





## [2.58.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.58.0...@amplitude/analytics-core@2.58.1) (2026-09-25)

**Note:** Version bump only for package @amplitude/analytics-core





# [2.58.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.57.0...@amplitude/analytics-core@2.58.0) (2026-09-23)


### Features

* **plugin-web-vitals-browser:** [@experimental](https://github.com/experimental) add reportSoftNav option for soft navigation reporting ([#1965](https://github.com/amplitude/Amplitude-TypeScript/issues/1965)) ([0e341de](https://github.com/amplitude/Amplitude-TypeScript/commit/0e341dec23e1d5a643c87c80507bbdb9c753c6ab))





# [2.57.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.56.0...@amplitude/analytics-core@2.57.0) (2026-09-21)


### Features

* **analytics-react-native:** support Remote Config autocapture ([#1988](https://github.com/amplitude/Amplitude-TypeScript/issues/1988)) ([eef3342](https://github.com/amplitude/Amplitude-TypeScript/commit/eef33427cdf3294c285f94ae6dbe1bd45738a60d))





# [2.56.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.55.0...@amplitude/analytics-core@2.56.0) (2026-09-16)


### Bug Fixes

* **analytics-core:** safely stringify timeline events ([#1967](https://github.com/amplitude/Amplitude-TypeScript/issues/1967)) ([a0d72dd](https://github.com/amplitude/Amplitude-TypeScript/commit/a0d72ddb4ece1fb887d2cb571a96c119c79fc4e6))
* **browser:** normalize empty instance names ([#1956](https://github.com/amplitude/Amplitude-TypeScript/issues/1956)) ([942c8bc](https://github.com/amplitude/Amplitude-TypeScript/commit/942c8bc3a1ac341988c02a5ea42db1813bb61519))


### Features

* **react-native:** apply diagnostics sample rate from remote config ([#1983](https://github.com/amplitude/Amplitude-TypeScript/issues/1983)) ([0b4a09a](https://github.com/amplitude/Amplitude-TypeScript/commit/0b4a09ab6ad24a7ee2c78daadfc6ee0b70391e47))





# [2.55.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.54.2...@amplitude/analytics-core@2.55.0) (2026-08-24)


### Features

* **analytics-react-native:** add diagnostics client ([#1939](https://github.com/amplitude/Amplitude-TypeScript/issues/1939)) ([8d150ce](https://github.com/amplitude/Amplitude-TypeScript/commit/8d150ce6611b628e9e10a59ea96da07ec71e9fcf))





## [2.54.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.54.1...@amplitude/analytics-core@2.54.2) (2026-08-12)


### Bug Fixes

* **analytics-core:** drop events with an empty event type before upload ([#1920](https://github.com/amplitude/Amplitude-TypeScript/issues/1920)) ([87486e9](https://github.com/amplitude/Amplitude-TypeScript/commit/87486e9a9e75a977eeb27b128f94c204ff6400a8))
* **analytics-node:** add a request timeout to the HTTP transport ([#1923](https://github.com/amplitude/Amplitude-TypeScript/issues/1923)) ([fa799ea](https://github.com/amplitude/Amplitude-TypeScript/commit/fa799eac3ebbce8ca64e9773bcc644f5fb3bbdf0))





## [2.54.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.54.0...@amplitude/analytics-core@2.54.1) (2026-07-28)

**Note:** Version bump only for package @amplitude/analytics-core





# [2.54.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.53.2...@amplitude/analytics-core@2.54.0) (2026-07-22)


### Features

* **session-replay-browser:** apply body masking rules in SR network logging ([#1896](https://github.com/amplitude/Amplitude-TypeScript/issues/1896)) ([66dfd6c](https://github.com/amplitude/Amplitude-TypeScript/commit/66dfd6c6de4ca97f646cb1964b262ac172f1437d))





## [2.53.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.53.1...@amplitude/analytics-core@2.53.2) (2026-07-20)

**Note:** Version bump only for package @amplitude/analytics-core





## [2.53.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.53.0...@amplitude/analytics-core@2.53.1) (2026-07-17)

**Note:** Version bump only for package @amplitude/analytics-core





# [2.53.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.52.2...@amplitude/analytics-core@2.53.0) (2026-07-14)


### Features

* **analytics-browser:** enable event property attribution by default (SDKW-27) ([#1860](https://github.com/amplitude/Amplitude-TypeScript/issues/1860)) ([dfe6124](https://github.com/amplitude/Amplitude-TypeScript/commit/dfe6124169546843bb16fc44112670dc3a6e516c))





## [2.52.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.52.1...@amplitude/analytics-core@2.52.2) (2026-07-13)


### Bug Fixes

* **analytics-core:** catch uncaught errors when IndexedDB fails ([#1875](https://github.com/amplitude/Amplitude-TypeScript/issues/1875)) ([9c7e9dc](https://github.com/amplitude/Amplitude-TypeScript/commit/9c7e9dc8c4e4b35f97aff7eaa112fc314d8fcf24))
* **analytics-core:** queued functions not being flushed when init not awaited ([#1873](https://github.com/amplitude/Amplitude-TypeScript/issues/1873)) ([e0931a1](https://github.com/amplitude/Amplitude-TypeScript/commit/e0931a132e40c9f72a9bab87fd7f578457bc6c8f))





## [2.52.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.52.0...@amplitude/analytics-core@2.52.1) (2026-07-09)


### Bug Fixes

* **analytics-core:** bump background capture version to 1.0.3 ([#1864](https://github.com/amplitude/Amplitude-TypeScript/issues/1864)) ([5fe00b3](https://github.com/amplitude/Amplitude-TypeScript/commit/5fe00b3ae8026862d5f219028e175c7e1c3bc405))





# [2.52.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.51.0...@amplitude/analytics-core@2.52.0) (2026-06-30)


### Features

* **session-replay-browser:** custom transport hooks for authenticated proxies (SR-4497) ([#1862](https://github.com/amplitude/Amplitude-TypeScript/issues/1862)) ([5c4d1d7](https://github.com/amplitude/Amplitude-TypeScript/commit/5c4d1d7ec4adc145d0cba76af2f8adc070cdf9ce))





# [2.51.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.50.0...@amplitude/analytics-core@2.51.0) (2026-06-25)


### Features

* **analytics-react-native:** offline connectivity plugin + JS wiring (SDKRN-5) [1/5] ([#1802](https://github.com/amplitude/Amplitude-TypeScript/issues/1802)) ([670111d](https://github.com/amplitude/Amplitude-TypeScript/commit/670111d013fc5c94d76a0588d9a48866e6cb8af3))





# [2.50.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.49.0...@amplitude/analytics-core@2.50.0) (2026-06-11)


### Features

* **analytics-browser, analytics-core:** support referrerPolicy in FetchTransport ([#1805](https://github.com/amplitude/Amplitude-TypeScript/issues/1805)) ([871e432](https://github.com/amplitude/Amplitude-TypeScript/commit/871e4326debc1c90028fa305056d9bbe234e0e1e))





# [2.49.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.48.2...@amplitude/analytics-core@2.49.0) (2026-06-05)


### Bug Fixes

* **analytics-react-native:** "can't find variable btoa error" message ([#1800](https://github.com/amplitude/Amplitude-TypeScript/issues/1800)) ([d1de0aa](https://github.com/amplitude/Amplitude-TypeScript/commit/d1de0aaea6a5cbcfd41ed5163ae882c9562e3d34))


### Features

* **analytics-browser:** enable fetch keepalive by default to survive page navigation ([#1781](https://github.com/amplitude/Amplitude-TypeScript/issues/1781)) ([8b51b6e](https://github.com/amplitude/Amplitude-TypeScript/commit/8b51b6e75726454c32cdeea2c01a9b3ccb5a96d7))





## [2.48.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.48.1...@amplitude/analytics-core@2.48.2) (2026-05-21)


### Bug Fixes

* **analytics-browser:** bump background capture version ([#1750](https://github.com/amplitude/Amplitude-TypeScript/issues/1750)) ([516719a](https://github.com/amplitude/Amplitude-TypeScript/commit/516719a2ff5e8d7da48612032bb8ae77639f4fe6))





## [2.48.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.48.0...@amplitude/analytics-core@2.48.1) (2026-05-05)


### Bug Fixes

* **analytics-browser:** make autocapture opt-in within Chrome Extension ([#1710](https://github.com/amplitude/Amplitude-TypeScript/issues/1710)) ([de5ff6e](https://github.com/amplitude/Amplitude-TypeScript/commit/de5ff6e4fc9bfcf5d880fb291c796614ef86cc59))
* **analytics-core:** close TOCTOU race in Timeline.register() ([#1702](https://github.com/amplitude/Amplitude-TypeScript/issues/1702)) ([3c399a5](https://github.com/amplitude/Amplitude-TypeScript/commit/3c399a5770097e657dafb7394023b4518076eca5))





# [2.48.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.47.1...@amplitude/analytics-core@2.48.0) (2026-04-28)


### Features

* remove experimental request body compression backdoor ([#1699](https://github.com/amplitude/Amplitude-TypeScript/issues/1699)) ([98ecb9d](https://github.com/amplitude/Amplitude-TypeScript/commit/98ecb9dc1f3658cf6d0dfae1e9784335c9d33b5e))





## [2.47.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.47.0...@amplitude/analytics-core@2.47.1) (2026-04-22)


### Bug Fixes

* **analytics-browser:** replace "blocklist" with "excludelist" in networkTracking ([#1692](https://github.com/amplitude/Amplitude-TypeScript/issues/1692)) ([f84374e](https://github.com/amplitude/Amplitude-TypeScript/commit/f84374eb0a4754e9fedfec0fbb9694531ba021e9))





# [2.47.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.46.0...@amplitude/analytics-core@2.47.0) (2026-04-21)


### Features

* add long task tracking ([#1622](https://github.com/amplitude/Amplitude-TypeScript/issues/1622)) ([d995e1f](https://github.com/amplitude/Amplitude-TypeScript/commit/d995e1f2c098441808d65f6c171e171587e37ac2))





# [2.46.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.45.0...@amplitude/analytics-core@2.46.0) (2026-04-14)


### Features

* **analytics-browser:** event property attribution ([#1628](https://github.com/amplitude/Amplitude-TypeScript/issues/1628)) ([6d37e79](https://github.com/amplitude/Amplitude-TypeScript/commit/6d37e797976e0e77dc11046b9259eb4b80259996))
* **analytics-browser:** make "attribution.excludeInternalReferrers" GA ([#1660](https://github.com/amplitude/Amplitude-TypeScript/issues/1660)) ([72bcc33](https://github.com/amplitude/Amplitude-TypeScript/commit/72bcc335ad78c54512d26c0e359ae0c47611fd30))
* **analytics-browser:** make errorClicks and thrashedCursor GA ([#1658](https://github.com/amplitude/Amplitude-TypeScript/issues/1658)) ([bfd0b9f](https://github.com/amplitude/Amplitude-TypeScript/commit/bfd0b9fbe9f0b7f954b20012ecc448afd3535be5))





# [2.45.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.44.1...@amplitude/analytics-core@2.45.0) (2026-04-09)


### Features

* **analytics-browser:** [experimental] add video tracking function ([#1652](https://github.com/amplitude/Amplitude-TypeScript/issues/1652)) ([3af90e2](https://github.com/amplitude/Amplitude-TypeScript/commit/3af90e2f662d9ed82c56a506c8d2ef6d5da85bd8))





## [2.44.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.44.0...@amplitude/analytics-core@2.44.1) (2026-04-01)

**Note:** Version bump only for package @amplitude/analytics-core





# [2.44.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.43.1...@amplitude/analytics-core@2.44.0) (2026-03-26)


### Features

* **autocapture:** add viewportContentUpdated support to remote config ([#1621](https://github.com/amplitude/Amplitude-TypeScript/issues/1621)) ([f40b150](https://github.com/amplitude/Amplitude-TypeScript/commit/f40b150ddb44da9c69bc97da69f9ba003d1eb7d6))





## [2.43.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.43.0...@amplitude/analytics-core@2.43.1) (2026-03-23)

**Note:** Version bump only for package @amplitude/analytics-core





# [2.43.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.42.0...@amplitude/analytics-core@2.43.0) (2026-03-20)


### Bug Fixes

* **analytics-browser:** double thrashed cursor threshold ([#1604](https://github.com/amplitude/Amplitude-TypeScript/issues/1604)) ([32cb4b6](https://github.com/amplitude/Amplitude-TypeScript/commit/32cb4b63ddce39dc6b68d3ae3b3798b0ae73ccd4))
* **analytics-core:** network request event circular dependency ([#1606](https://github.com/amplitude/Amplitude-TypeScript/issues/1606)) ([12ef222](https://github.com/amplitude/Amplitude-TypeScript/commit/12ef222ee990188f5700a8dd27d31cabd36f0ffc))


### Features

* **plugin-custom-enrichment:** add custom enrichment plugin ([#1339](https://github.com/amplitude/Amplitude-TypeScript/issues/1339)) ([b236190](https://github.com/amplitude/Amplitude-TypeScript/commit/b236190fa30d0e4325c37b8896824e11f980e20c))
* **plugin-custom-enrichment:** add plugin based on remote config settings ([#1586](https://github.com/amplitude/Amplitude-TypeScript/issues/1586)) ([617ebfe](https://github.com/amplitude/Amplitude-TypeScript/commit/617ebfe7aaee04b0aef3db09b48ed11bad9a6ca3))





# [2.42.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.41.7...@amplitude/analytics-core@2.42.0) (2026-03-19)


### Bug Fixes

* **analytics-core:** filter invalid event properties instead of rejecting whole object ([#1598](https://github.com/amplitude/Amplitude-TypeScript/issues/1598)) ([882db5c](https://github.com/amplitude/Amplitude-TypeScript/commit/882db5c6361c6279fd4b487b5ce681263e18d35f))
* **analytics-core:** treat 403 as invalid API key in remote config client ([#1603](https://github.com/amplitude/Amplitude-TypeScript/issues/1603)) ([1c70064](https://github.com/amplitude/Amplitude-TypeScript/commit/1c70064e347219b5c8f6283d05c6e609580140e5))


### Features

* **autocapture:** zoning beta  ([#1589](https://github.com/amplitude/Amplitude-TypeScript/issues/1589)) ([2bb3608](https://github.com/amplitude/Amplitude-TypeScript/commit/2bb36088dc1342512ba0289fb1108ed8a61361f6))





## [2.41.7](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.41.6...@amplitude/analytics-core@2.41.7) (2026-03-17)


### Bug Fixes

* **analytics-browser:** catch navigator.locks exceptions and fallback to no-locking ([#1600](https://github.com/amplitude/Amplitude-TypeScript/issues/1600)) ([8f58ef7](https://github.com/amplitude/Amplitude-TypeScript/commit/8f58ef753ceeae958eb0f22fa1430b7e30133308))





## [2.41.6](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.41.5...@amplitude/analytics-core@2.41.6) (2026-03-16)

**Note:** Version bump only for package @amplitude/analytics-core





## [2.41.5](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.41.4...@amplitude/analytics-core@2.41.5) (2026-03-13)


### Bug Fixes

* **analytics-core:** check document before writing cookie ([#1594](https://github.com/amplitude/Amplitude-TypeScript/issues/1594)) ([d88bd4e](https://github.com/amplitude/Amplitude-TypeScript/commit/d88bd4eca1f4b1dd19733c194f45f2317e7cb545))





## [2.41.4](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.41.3...@amplitude/analytics-core@2.41.4) (2026-03-12)


### Bug Fixes

* **analytics-core:** remote config should not retry client side error except 429 ([#1590](https://github.com/amplitude/Amplitude-TypeScript/issues/1590)) ([b1445cb](https://github.com/amplitude/Amplitude-TypeScript/commit/b1445cb43272281ceb60da5055283fb42c494068))





## [2.41.3](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.41.2...@amplitude/analytics-core@2.41.3) (2026-03-09)


### Bug Fixes

* **analytics-browser:** remove zen observable version with bad polyfill ([#1580](https://github.com/amplitude/Amplitude-TypeScript/issues/1580)) ([e07cbe4](https://github.com/amplitude/Amplitude-TypeScript/commit/e07cbe4eaccb261ce8db05d3fd6bd561e7e6da1b))
* **analytics-browser:** Safari cookie writing race condition + extra exception catching ([#1578](https://github.com/amplitude/Amplitude-TypeScript/issues/1578)) ([bbcc6d7](https://github.com/amplitude/Amplitude-TypeScript/commit/bbcc6d77342a78388fce3fdf8b01d208e6403acf))





## [2.41.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.41.1...@amplitude/analytics-core@2.41.2) (2026-03-05)


### Bug Fixes

* make getTopLevelDomain and isEnabled synchronous to avoid re-entrancy ([#1564](https://github.com/amplitude/Amplitude-TypeScript/issues/1564)) ([ab9b09f](https://github.com/amplitude/Amplitude-TypeScript/commit/ab9b09f9ec9b9583f92c7cdffb7194cc30e0ea9f))





## [2.41.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.41.0...@amplitude/analytics-core@2.41.1) (2026-03-03)

**Note:** Version bump only for package @amplitude/analytics-core





# [2.41.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.40.2...@amplitude/analytics-core@2.41.0) (2026-03-03)


### Bug Fixes

* **analytics-browser:** duplicate cookie resolution bugfix ([#1566](https://github.com/amplitude/Amplitude-TypeScript/issues/1566)) ([3fe77c6](https://github.com/amplitude/Amplitude-TypeScript/commit/3fe77c6034799afad8668373d296b367b2fd478c))


### Features

* **analytics-browser:** add config attribution.excludeInternalReferrers ([#1548](https://github.com/amplitude/Amplitude-TypeScript/issues/1548)) ([df16648](https://github.com/amplitude/Amplitude-TypeScript/commit/df1664856bea96afde1dbac8dc523b4d69925c2a))
* **analytics-browser:** support gzip request body compression ([#1542](https://github.com/amplitude/Amplitude-TypeScript/issues/1542)) ([0d2a7d2](https://github.com/amplitude/Amplitude-TypeScript/commit/0d2a7d2d873c86d8854dad16109af461ad392166))
* manual opt in gzip ([#1568](https://github.com/amplitude/Amplitude-TypeScript/issues/1568)) ([303c130](https://github.com/amplitude/Amplitude-TypeScript/commit/303c130429c51b0913f3903db4ace5263e1c78e7))





## [2.40.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.40.1...@amplitude/analytics-core@2.40.2) (2026-02-26)


### Bug Fixes

* early return isEnabled false when document not present ([#1555](https://github.com/amplitude/Amplitude-TypeScript/issues/1555)) ([50c9a38](https://github.com/amplitude/Amplitude-TypeScript/commit/50c9a38580997b952e7cec6835139239d5de63a8))





## [2.40.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.40.0...@amplitude/analytics-core@2.40.1) (2026-02-24)


### Bug Fixes

* import globalScope from named versus root ([#1554](https://github.com/amplitude/Amplitude-TypeScript/issues/1554)) ([b565551](https://github.com/amplitude/Amplitude-TypeScript/commit/b56555199782f070b0a8e5163add3ff36d5350ea))





# [2.40.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.39.0...@amplitude/analytics-core@2.40.0) (2026-02-19)


### Bug Fixes

* **analytics-browser:** handle XHR open vs send race condition ([#1541](https://github.com/amplitude/Amplitude-TypeScript/issues/1541)) ([b952b81](https://github.com/amplitude/Amplitude-TypeScript/commit/b952b8145f8be436ccf1fe62d1275162c8a92f70))
* **analytics-browser:** prevent circular reference in logBrowserOptions ([#1537](https://github.com/amplitude/Amplitude-TypeScript/issues/1537)) ([23b4fdb](https://github.com/amplitude/Amplitude-TypeScript/commit/23b4fdb106a242e4f64b81842f4227bcf771432b))
* **analytics-core:** diagnostics supports multiple script urls ([#1538](https://github.com/amplitude/Amplitude-TypeScript/issues/1538)) ([8ae3b27](https://github.com/amplitude/Amplitude-TypeScript/commit/8ae3b27e9011a7fddcb63b6dd421d943f26873d8))


### Features

* screenshot capture messenger ([#1535](https://github.com/amplitude/Amplitude-TypeScript/issues/1535)) ([93ef551](https://github.com/amplitude/Amplitude-TypeScript/commit/93ef551ff0ab7dc48014aa5fa25841437d641993))





# [2.39.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.38.0...@amplitude/analytics-core@2.39.0) (2026-02-17)


### Bug Fixes

* **analytics-browser:** cookie re-entrancy problem in isEnabled ([#1539](https://github.com/amplitude/Amplitude-TypeScript/issues/1539)) ([bb4b25e](https://github.com/amplitude/Amplitude-TypeScript/commit/bb4b25e03d05ca2b86e2bfb530b371c155ba70d1))


### Features

* **analytics-browser:** add setIdentity() ([#1517](https://github.com/amplitude/Amplitude-TypeScript/issues/1517)) ([314b3c1](https://github.com/amplitude/Amplitude-TypeScript/commit/314b3c1b7ee5b0ef135848a66156eb2874daec5f))





# [2.38.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.37.0...@amplitude/analytics-core@2.38.0) (2026-02-10)


### Bug Fixes

* **analytics-browser:** defer session_start and attribution when optOut is "true" ([#1509](https://github.com/amplitude/Amplitude-TypeScript/issues/1509)) ([3a3818d](https://github.com/amplitude/Amplitude-TypeScript/commit/3a3818d19bd84e4aa8405e10f8538886dd647f38))
* **analytics-core:** add ValidPropertyType type ([#1525](https://github.com/amplitude/Amplitude-TypeScript/issues/1525)) ([f63c657](https://github.com/amplitude/Amplitude-TypeScript/commit/f63c6570f95acab087ad47d9ce9442fe42765a2c))


### Features

* **analytics-browser:** [@experimental](https://github.com/experimental) add Thrashed Cursor frustration signal ([#1523](https://github.com/amplitude/Amplitude-TypeScript/issues/1523)) ([376b034](https://github.com/amplitude/Amplitude-TypeScript/commit/376b0342716057c82430ab72c0fc5bab55bc0dba))





# [2.37.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.36.1...@amplitude/analytics-core@2.37.0) (2026-01-26)


### Features

* **analytics-browser:** add shouldTrackSubmit for custom form validation ([#1500](https://github.com/amplitude/Amplitude-TypeScript/issues/1500)) ([1d76745](https://github.com/amplitude/Amplitude-TypeScript/commit/1d76745dc202e27d188bfe47ae76d69806bbb566))





## [2.36.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.36.0...@amplitude/analytics-core@2.36.1) (2026-01-21)

**Note:** Version bump only for package @amplitude/analytics-core





# [2.36.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.35.2...@amplitude/analytics-core@2.36.0) (2026-01-15)


### Features

* **analytics-core:** add console observer helper ([#1478](https://github.com/amplitude/Amplitude-TypeScript/issues/1478)) ([f81ad91](https://github.com/amplitude/Amplitude-TypeScript/commit/f81ad91459cb0b69d1fdb2c4bcc463ac887dd44f))





## [2.35.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.35.1...@amplitude/analytics-core@2.35.2) (2026-01-14)


### Bug Fixes

* **analytics-browser:** re-entrant error in cookies.isEnabled ([#1493](https://github.com/amplitude/Amplitude-TypeScript/issues/1493)) ([ed4f62c](https://github.com/amplitude/Amplitude-TypeScript/commit/ed4f62cb57a389deb1b67f3fdb310e30caf7e3e2))
* **plugin-autocapture-browser:** allow selective configuration of frustration interactions ([#1489](https://github.com/amplitude/Amplitude-TypeScript/issues/1489)) ([5350f5b](https://github.com/amplitude/Amplitude-TypeScript/commit/5350f5b53d134b516f1e0e0cd202090015751ce0))





## [2.35.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.35.0...@amplitude/analytics-core@2.35.1) (2026-01-14)


### Bug Fixes

* **analytics-browser:** two cookie problem resolution ([#1490](https://github.com/amplitude/Amplitude-TypeScript/issues/1490)) ([506638a](https://github.com/amplitude/Amplitude-TypeScript/commit/506638a2a412dc3843b0da9450325f70ff465422))





# [2.35.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.34.1...@amplitude/analytics-core@2.35.0) (2025-12-24)


### Features

* **analytics-browser:** add support to set headers for transport pro… ([#1444](https://github.com/amplitude/Amplitude-TypeScript/issues/1444)) ([c277239](https://github.com/amplitude/Amplitude-TypeScript/commit/c277239d317106496f7a08fc2933e72e391be9de))





## [2.34.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.34.0...@amplitude/analytics-core@2.34.1) (2025-12-16)


### Bug Fixes

* **plugin-page-url-enrichment-browser:** add internalDomains config for subdomain matching ([#1433](https://github.com/amplitude/Amplitude-TypeScript/issues/1433)) ([cf97ca3](https://github.com/amplitude/Amplitude-TypeScript/commit/cf97ca344e81666d4227aba67b0368d2213c9b34))





# [2.34.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.33.0...@amplitude/analytics-core@2.34.0) (2025-12-09)


### Features

* diagnostics uncaught sdk errors installed by script  ([#1419](https://github.com/amplitude/Amplitude-TypeScript/issues/1419)) ([dc0b3cc](https://github.com/amplitude/Amplitude-TypeScript/commit/dc0b3cc9df5915d1bfb773b64099c70fc9408fda))





# [2.33.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.32.2...@amplitude/analytics-core@2.33.0) (2025-11-21)


### Features

* **analytics-browser:** reduce bundle size via refactoring out rxjs ([#1391](https://github.com/amplitude/Amplitude-TypeScript/issues/1391)) ([09ade0b](https://github.com/amplitude/Amplitude-TypeScript/commit/09ade0b37cfdbaacb0e328cb812168d60dc25124))





## [2.32.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.32.1...@amplitude/analytics-core@2.32.2) (2025-11-20)


### Bug Fixes

* **analytics-core:** record unsuccessful response from catch error ([#1411](https://github.com/amplitude/Amplitude-TypeScript/issues/1411)) ([c298d58](https://github.com/amplitude/Amplitude-TypeScript/commit/c298d58e3d32eb3bafe61d7d6efbcb9c775c363b))





## [2.32.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.32.0...@amplitude/analytics-core@2.32.1) (2025-11-17)


### Bug Fixes

* **analytics-core:** record unsuccessful response ([#1405](https://github.com/amplitude/Amplitude-TypeScript/issues/1405)) ([7e842fe](https://github.com/amplitude/Amplitude-TypeScript/commit/7e842feb0aa36ec4274b97a205b19613f3b5c642))





# [2.32.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.31.1...@amplitude/analytics-core@2.32.0) (2025-11-17)


### Bug Fixes

* **analytics-core:** batch remote config requests ([#1398](https://github.com/amplitude/Amplitude-TypeScript/issues/1398)) ([29da299](https://github.com/amplitude/Amplitude-TypeScript/commit/29da299e7c378a2c4221826f1b87e94aa6df3cb7))
* **analytics-core:** remote config should not return null from cache for first time users ([#1401](https://github.com/amplitude/Amplitude-TypeScript/issues/1401)) ([568554a](https://github.com/amplitude/Amplitude-TypeScript/commit/568554a4849ff9069ae6948783458bc3c2997523))


### Features

* **analytics-browser:** add reset listener API ([#1393](https://github.com/amplitude/Amplitude-TypeScript/issues/1393)) ([7bd85e5](https://github.com/amplitude/Amplitude-TypeScript/commit/7bd85e51b01cefdb43b8474d930e8c219b739323))


### Reverts

* "fix: make setDiagnosticsRate an optional function ([#1382](https://github.com/amplitude/Amplitude-TypeScript/issues/1382))" ([#1394](https://github.com/amplitude/Amplitude-TypeScript/issues/1394)) ([f8ddc88](https://github.com/amplitude/Amplitude-TypeScript/commit/f8ddc88961e14a3ae7ad7e79ac7a182e84b158a0))





## [2.31.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.31.0...@amplitude/analytics-core@2.31.1) (2025-11-05)


### Bug Fixes

* make setDiagnosticsRate an optional function ([#1382](https://github.com/amplitude/Amplitude-TypeScript/issues/1382)) ([8898186](https://github.com/amplitude/Amplitude-TypeScript/commit/889818637c41c6469a89b70553e8dcfc9725ab87))





# [2.31.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.30.0...@amplitude/analytics-core@2.31.0) (2025-10-29)


### Features

* more diagnostics metrics ([#1371](https://github.com/amplitude/Amplitude-TypeScript/issues/1371)) ([40e255c](https://github.com/amplitude/Amplitude-TypeScript/commit/40e255c89c98f4ffffd883296d3d8a9947326aaa))





# [2.30.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.29.0...@amplitude/analytics-core@2.30.0) (2025-10-23)


### Features

* **autocapture:** set page url enrichment plugin to default on and add/fix tests ([#1287](https://github.com/amplitude/Amplitude-TypeScript/issues/1287)) ([d96d7dd](https://github.com/amplitude/Amplitude-TypeScript/commit/d96d7dd7db156eae51a342b4956db2530ca64d29))





# [2.29.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.28.0...@amplitude/analytics-core@2.29.0) (2025-10-23)


### Features

* **analytics-browser:** add remote config server url to proxy remote config requests ([#1348](https://github.com/amplitude/Amplitude-TypeScript/issues/1348)) ([461b598](https://github.com/amplitude/Amplitude-TypeScript/commit/461b59876a75af0d97fd639c35ce08f6b0f4c24b))





# [2.28.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.27.2...@amplitude/analytics-core@2.28.0) (2025-10-17)


### Features

* make web-vitals autocapture GA ([#1347](https://github.com/amplitude/Amplitude-TypeScript/issues/1347)) ([178862f](https://github.com/amplitude/Amplitude-TypeScript/commit/178862f87e6ea8a882c1d612f48692ab1ab65e14))





## [2.27.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.27.1...@amplitude/analytics-core@2.27.2) (2025-10-15)


### Bug Fixes

* **plugin-page-view-tracking-browser:** migrate to analytics-core ([#1341](https://github.com/amplitude/Amplitude-TypeScript/issues/1341)) ([676d347](https://github.com/amplitude/Amplitude-TypeScript/commit/676d347a04a6bd1ab5264ac8f58a358fd983ea54))





## [2.27.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.27.0...@amplitude/analytics-core@2.27.1) (2025-10-14)


### Bug Fixes

* **analytics-core:** diagnostics client use temp sampling algo ([#1340](https://github.com/amplitude/Amplitude-TypeScript/issues/1340)) ([3e89dd7](https://github.com/amplitude/Amplitude-TypeScript/commit/3e89dd7a678cf7043d843949b0c7934e74f59d29))





# [2.27.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.26.2...@amplitude/analytics-core@2.27.0) (2025-10-14)


### Features

* **autocapture:** refactor getPageTitle from autocapture to make it reusable ([#1331](https://github.com/amplitude/Amplitude-TypeScript/issues/1331)) ([44eabd1](https://github.com/amplitude/Amplitude-TypeScript/commit/44eabd1139252ed71845d29a86ceccd2ef119d15))
* **plugin-network-capture-browser:** make networkTracking headers + body capturing GA ([#1334](https://github.com/amplitude/Amplitude-TypeScript/issues/1334)) ([8b57656](https://github.com/amplitude/Amplitude-TypeScript/commit/8b576569d28f323b21f6c82d708867d91c641063))





## [2.26.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.26.1...@amplitude/analytics-core@2.26.2) (2025-10-03)


### Bug Fixes

* add diagnostics to client and track autocapture getHierachy block time ([#1312](https://github.com/amplitude/Amplitude-TypeScript/issues/1312)) ([a919e22](https://github.com/amplitude/Amplitude-TypeScript/commit/a919e223428083a87954cffa50bc765baa5360b0))





## [2.26.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.26.0...@amplitude/analytics-core@2.26.1) (2025-10-01)


### Bug Fixes

* suppress relative url errors ([#1311](https://github.com/amplitude/Amplitude-TypeScript/issues/1311)) ([9f3b3b0](https://github.com/amplitude/Amplitude-TypeScript/commit/9f3b3b0ded160ef56e046a35d7f0eb747a2a4ef3))





# [2.26.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.25.0...@amplitude/analytics-core@2.26.0) (2025-09-25)


### Features

* **analytics-browser:** add "identify" to config ([#1303](https://github.com/amplitude/Amplitude-TypeScript/issues/1303)) ([693720c](https://github.com/amplitude/Amplitude-TypeScript/commit/693720c348eaac0ffef8b88454deae06ceca0bb4))





# [2.25.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.24.1...@amplitude/analytics-core@2.25.0) (2025-09-23)


### Bug Fixes

* **analytics-core:** add events support for diagnostics client ([#1301](https://github.com/amplitude/Amplitude-TypeScript/issues/1301)) ([9671929](https://github.com/amplitude/Amplitude-TypeScript/commit/9671929b6cfa63621e6e8ca6f2575d057990775e))


### Features

* **analytics-core:** add diagnostics client ([#1281](https://github.com/amplitude/Amplitude-TypeScript/issues/1281)) ([c511002](https://github.com/amplitude/Amplitude-TypeScript/commit/c5110024832f09d3f69d25077c4c5b825e538e6c))





## [2.24.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.24.0...@amplitude/analytics-core@2.24.1) (2025-09-18)


### Bug Fixes

* **analytics-browser:** add URI decoding to Element Clicked event attribute ([#1297](https://github.com/amplitude/Amplitude-TypeScript/issues/1297)) ([ebb2120](https://github.com/amplitude/Amplitude-TypeScript/commit/ebb212080948e8acbaeadbdc410580e04202f818))





# [2.24.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.23.0...@amplitude/analytics-core@2.24.0) (2025-09-12)


### Features

* **analytics-browser:** make frustrationInteractions GA ([#1286](https://github.com/amplitude/Amplitude-TypeScript/issues/1286)) ([40d62be](https://github.com/amplitude/Amplitude-TypeScript/commit/40d62be5e1713a3756464f83bd15d25fe1294956))





# [2.23.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.22.1...@amplitude/analytics-core@2.23.0) (2025-09-05)


### Bug Fixes

* **analytics-core:** strip out basic auth from url ([#1279](https://github.com/amplitude/Amplitude-TypeScript/issues/1279)) ([d9ee8af](https://github.com/amplitude/Amplitude-TypeScript/commit/d9ee8afc34537cf96c05e98bebfad94b3bc426ad))


### Features

* **autocapture:** include pageUrlExcludelist ([#1264](https://github.com/amplitude/Amplitude-TypeScript/issues/1264)) ([dd2aa7f](https://github.com/amplitude/Amplitude-TypeScript/commit/dd2aa7fbb476ead45831f2dc39a94db224131699))





## [2.22.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.22.0...@amplitude/analytics-core@2.22.1) (2025-08-28)


### Bug Fixes

* **analytics-core:** handle XHR responseType JSON ([#1276](https://github.com/amplitude/Amplitude-TypeScript/issues/1276)) ([cd35193](https://github.com/amplitude/Amplitude-TypeScript/commit/cd35193ba51cdb986b3a4b8a50989067e3f8bf5b))





# [2.22.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.21.2...@amplitude/analytics-core@2.22.0) (2025-08-26)


### Bug Fixes

* **plugin-network-autocapture:** replace consumption check with cache ([#1274](https://github.com/amplitude/Amplitude-TypeScript/issues/1274)) ([9c41081](https://github.com/amplitude/Amplitude-TypeScript/commit/9c41081ce23aea51ff9c9a82f0b8b9e5e3c53061))


### Features

* **autocapture:** add maskTextRegex option to autocapture ([#1259](https://github.com/amplitude/Amplitude-TypeScript/issues/1259)) ([2f1cf07](https://github.com/amplitude/Amplitude-TypeScript/commit/2f1cf075b3e0728f4124bb5c30c8a7e7c21d5a12))





## [2.21.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.21.1...@amplitude/analytics-core@2.21.2) (2025-08-25)


### Bug Fixes

* **plugin-autocapture-browser:** make rage click less noisy ([#1265](https://github.com/amplitude/Amplitude-TypeScript/issues/1265)) ([a31acd3](https://github.com/amplitude/Amplitude-TypeScript/commit/a31acd34f2389d12427daba776ce22a262db7874))





## [2.21.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.21.0...@amplitude/analytics-core@2.21.1) (2025-08-22)


### Bug Fixes

* **analytics-core:** fix typo in Reddit click-id ([#1267](https://github.com/amplitude/Amplitude-TypeScript/issues/1267)) ([43e581d](https://github.com/amplitude/Amplitude-TypeScript/commit/43e581d6465546a38373f758f179eee103172755))





# [2.21.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.20.2...@amplitude/analytics-core@2.21.0) (2025-08-21)


### Features

* **analytics-browser:** add urls matching attribute to network capture rules (experimental) ([#1252](https://github.com/amplitude/Amplitude-TypeScript/issues/1252)) ([c28a98c](https://github.com/amplitude/Amplitude-TypeScript/commit/c28a98c13536d3eb2472edcce6ec225539db00aa))
* **plugin-network-capture-browser:** add ability to capture headers (experimental) ([#1253](https://github.com/amplitude/Amplitude-TypeScript/issues/1253)) ([52cfc0c](https://github.com/amplitude/Amplitude-TypeScript/commit/52cfc0c6dab309f30cfce56c091065ff95d95fc2))
* **plugin-network-capture-browser:** add request + response body capture (experimental) ([#1256](https://github.com/amplitude/Amplitude-TypeScript/issues/1256)) ([1850c58](https://github.com/amplitude/Amplitude-TypeScript/commit/1850c58d145973b3bd104ab70368eb4e2fdbafbc))





## [2.20.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.20.1...@amplitude/analytics-core@2.20.2) (2025-08-13)

**Note:** Version bump only for package @amplitude/analytics-core





## [2.20.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.20.0...@amplitude/analytics-core@2.20.1) (2025-08-08)


### Bug Fixes

* **analytics-core:** should abort remote config request ([#1234](https://github.com/amplitude/Amplitude-TypeScript/issues/1234)) ([394f18b](https://github.com/amplitude/Amplitude-TypeScript/commit/394f18b52c383f30fbed85cb0dcf4fa80df527b5))





# [2.20.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.19.0...@amplitude/analytics-core@2.20.0) (2025-08-05)


### Bug Fixes

* **analtyics-browser): Revert "feat(analytics-browser:** add page-url-previous-page plugin" ([#1237](https://github.com/amplitude/Amplitude-TypeScript/issues/1237)) ([dfd7340](https://github.com/amplitude/Amplitude-TypeScript/commit/dfd7340f6519e647a814b3c66913b0c96b0567cf))
* **analytics-browser:** use the new remote config client ([#1191](https://github.com/amplitude/Amplitude-TypeScript/issues/1191)) ([9af61ea](https://github.com/amplitude/Amplitude-TypeScript/commit/9af61ea1f29fa97644910f37440562e5a6d5eeba))
* **plugin-autocapture-browser:** remove unused configurations from FrustrationInteractions ([#1229](https://github.com/amplitude/Amplitude-TypeScript/issues/1229)) ([d7af23b](https://github.com/amplitude/Amplitude-TypeScript/commit/d7af23b4b02d475475c3249d67ee6e24c49136af))


### Features

* **analytics-browser:** add page-url-previous-page plugin ([#1110](https://github.com/amplitude/Amplitude-TypeScript/issues/1110)) ([dc053ed](https://github.com/amplitude/Amplitude-TypeScript/commit/dc053ed9f0b6378fce6a49f6a6e4196f3622bd25))
* **plugin-page-url-enrichment-browser:** AMP-130401 create Page URL Enrichment plugin for additional Page URL related properties ([#1238](https://github.com/amplitude/Amplitude-TypeScript/issues/1238)) ([4673be8](https://github.com/amplitude/Amplitude-TypeScript/commit/4673be86ab5535fdca66d1743ef4ee071d5fdef7))





# [2.19.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.18.0...@amplitude/analytics-core@2.19.0) (2025-07-29)


### Bug Fixes

* **analytics-react-native:** migrate to analytics-core v2 ([#1216](https://github.com/amplitude/Amplitude-TypeScript/issues/1216)) ([76e85a1](https://github.com/amplitude/Amplitude-TypeScript/commit/76e85a1daa704a1c4c44d0176a56c8dd8d4ad3f1))


### Features

* **analytics-core:** expose unified AmplitudeContext and AnalyticsClient ([#1222](https://github.com/amplitude/Amplitude-TypeScript/issues/1222)) ([7e32712](https://github.com/amplitude/Amplitude-TypeScript/commit/7e327128b4032592897dc6bb50dedda053ad8eda))
* **autocapture:** fetch page actions from remote config ([#1168](https://github.com/amplitude/Amplitude-TypeScript/issues/1168)) ([da213cc](https://github.com/amplitude/Amplitude-TypeScript/commit/da213cc33c4986bcebff2b4264b2c17314f5f310))





# [2.18.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.17.0...@amplitude/analytics-core@2.18.0) (2025-07-17)


### Features

* **analytics-browser:** support autocapture.webVitals ([#1195](https://github.com/amplitude/Amplitude-TypeScript/issues/1195)) ([a186f52](https://github.com/amplitude/Amplitude-TypeScript/commit/a186f523a28d8a322842566b892f50bcf2643142))





# [2.17.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.16.0...@amplitude/analytics-core@2.17.0) (2025-07-15)


### Bug Fixes

* **analytics-browser:** prevent infinite Amplitude network requests ([#1100](https://github.com/amplitude/Amplitude-TypeScript/issues/1100)) ([fde763c](https://github.com/amplitude/Amplitude-TypeScript/commit/fde763cd4889bda41edc55789ee18186711d825e))


### Features

* **analytics-browser:** add experimental frustrationInteractions ([#1209](https://github.com/amplitude/Amplitude-TypeScript/issues/1209)) ([e321744](https://github.com/amplitude/Amplitude-TypeScript/commit/e3217444c58be15e779ff1fd54a55027c93f5db0))
* **analytics-node:** migrate to v2.x core  ([#1207](https://github.com/amplitude/Amplitude-TypeScript/issues/1207)) ([e1c1b28](https://github.com/amplitude/Amplitude-TypeScript/commit/e1c1b28ed2036f7ebb68173f8da2e6cbb82cb287))





# [2.16.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.15.0...@amplitude/analytics-core@2.16.0) (2025-07-08)


### Bug Fixes

* **analytics-core:** more logs in timeline ([#1180](https://github.com/amplitude/Amplitude-TypeScript/issues/1180)) ([dcb6cee](https://github.com/amplitude/Amplitude-TypeScript/commit/dcb6ceee00e3587b8eaf601074940696c94a4466))
* **analytics-core:** remote config use new schema & config group ([#1185](https://github.com/amplitude/Amplitude-TypeScript/issues/1185)) ([db54ae5](https://github.com/amplitude/Amplitude-TypeScript/commit/db54ae5ce87d5d7a4ae49c80aab5037dee3dd03c))


### Features

* **analytics-browser:** change definition of rage click ([#1183](https://github.com/amplitude/Amplitude-TypeScript/issues/1183)) ([108f930](https://github.com/amplitude/Amplitude-TypeScript/commit/108f930114629fdb3d600532a2c6b8b4f6cafd01))





# [2.15.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.14.0...@amplitude/analytics-core@2.15.0) (2025-06-30)


### Features

* add getOptOut() and getIdentity() ([#1174](https://github.com/amplitude/Amplitude-TypeScript/issues/1174)) ([72017c8](https://github.com/amplitude/Amplitude-TypeScript/commit/72017c8a1a54d929542e883e61d61168f214a780))





# [2.14.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.13.0...@amplitude/analytics-core@2.14.0) (2025-06-26)


### Features

* **plugin-autocapture-browser:** add rage+dead clicks to autocapture plugin ([#1146](https://github.com/amplitude/Amplitude-TypeScript/issues/1146)) ([c850f02](https://github.com/amplitude/Amplitude-TypeScript/commit/c850f020a6b56bbd8d64e0f946acaf0eac15ccf7))





# [2.13.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.12.3...@amplitude/analytics-core@2.13.0) (2025-06-25)


### Features

* **autocapture:** Added config to capture event properties ([#1111](https://github.com/amplitude/Amplitude-TypeScript/issues/1111)) ([109c3e2](https://github.com/amplitude/Amplitude-TypeScript/commit/109c3e220293fff92f870f8efe1a6cb4a20bebf4))





## [2.12.3](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.12.2...@amplitude/analytics-core@2.12.3) (2025-06-11)

**Note:** Version bump only for package @amplitude/analytics-core





## [2.12.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.12.1...@amplitude/analytics-core@2.12.2) (2025-06-03)


### Bug Fixes

* **analytics-core:** bump version ([#1123](https://github.com/amplitude/Amplitude-TypeScript/issues/1123)) ([65ab775](https://github.com/amplitude/Amplitude-TypeScript/commit/65ab77559dc0a61895043eb10c08922ad4f19690))





## [2.12.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.12.0...@amplitude/analytics-core@2.12.1) (2025-05-27)


### Bug Fixes

* **analytics-browser:** support autocapture.networkTracking as object ([#1095](https://github.com/amplitude/Amplitude-TypeScript/issues/1095)) ([121abc7](https://github.com/amplitude/Amplitude-TypeScript/commit/121abc7e69a354cc704de7cbe493b8c79fa6eacd))
* **analytics-browser:** support XHR in network capture ([#1089](https://github.com/amplitude/Amplitude-TypeScript/issues/1089)) ([339d49c](https://github.com/amplitude/Amplitude-TypeScript/commit/339d49cfa7b07ffc20fe085b8548f6489a3029f3))





# [2.12.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.11.2...@amplitude/analytics-core@2.12.0) (2025-05-13)


### Bug Fixes

* **analytics-core:** make network observer event callbacks handle exceptions ([#1071](https://github.com/amplitude/Amplitude-TypeScript/issues/1071)) ([baf46e2](https://github.com/amplitude/Amplitude-TypeScript/commit/baf46e22585f58924b801e301db78c7aecda1b4a))


### Features

* **analytics-core:** add plugins to look up plugin by class type ([#1079](https://github.com/amplitude/Amplitude-TypeScript/issues/1079)) ([14c73b9](https://github.com/amplitude/Amplitude-TypeScript/commit/14c73b9bffcf621b44f66febc2801582e26b7cae))





## [2.11.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.11.1...@amplitude/analytics-core@2.11.2) (2025-05-05)


### Bug Fixes

* **analytics-browser:** use performance.now in network capture ([#1060](https://github.com/amplitude/Amplitude-TypeScript/issues/1060)) ([70917e2](https://github.com/amplitude/Amplitude-TypeScript/commit/70917e26369d27adf62e6b9a44a39599a312b3ef))





## [2.11.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.11.0...@amplitude/analytics-core@2.11.1) (2025-05-02)

**Note:** Version bump only for package @amplitude/analytics-core





# [2.11.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.10.1...@amplitude/analytics-core@2.11.0) (2025-05-02)


### Features

* **analytics-browser:** autocapture network errors ([#1050](https://github.com/amplitude/Amplitude-TypeScript/issues/1050)) ([104350f](https://github.com/amplitude/Amplitude-TypeScript/commit/104350ffe8b1bd1a7090482ac3bf24d85672bd43))





## [2.10.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.10.0...@amplitude/analytics-core@2.10.1) (2025-04-22)


### Bug Fixes

* **analytics-core:** add missing analytics-connector dependency ([#1031](https://github.com/amplitude/Amplitude-TypeScript/issues/1031)) ([820a761](https://github.com/amplitude/Amplitude-TypeScript/commit/820a7614cba3ce58c5e42cdf0f61880619196750))





# [2.10.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.9.0...@amplitude/analytics-core@2.10.0) (2025-04-17)


### Bug Fixes

* **analytics-core:** add support for experiment plugin ([#1033](https://github.com/amplitude/Amplitude-TypeScript/issues/1033)) ([69a20c7](https://github.com/amplitude/Amplitude-TypeScript/commit/69a20c7a895eb4bb4668583ea3371d0ca2df18d2))


### Features

* **analytics-core:** new plugin interfaces onXXXchanged() ([#1025](https://github.com/amplitude/Amplitude-TypeScript/issues/1025)) ([e6fd23b](https://github.com/amplitude/Amplitude-TypeScript/commit/e6fd23b17809d0c7d94e7627636b200166d41a0f))





# [2.9.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.8.1...@amplitude/analytics-core@2.9.0) (2025-04-15)


### Features

* **session-replay-browser:** migrate to core v2.x ([#1022](https://github.com/amplitude/Amplitude-TypeScript/issues/1022)) ([7a665d5](https://github.com/amplitude/Amplitude-TypeScript/commit/7a665d55fff89092ed5f2bb94caa1eb2c7efe5b1))





## [2.8.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.8.0...@amplitude/analytics-core@2.8.1) (2025-04-10)


### Bug Fixes

* **uuid:** set UUID's using crypto libraries instead of Math.random ([#852](https://github.com/amplitude/Amplitude-TypeScript/issues/852)) ([54b86bb](https://github.com/amplitude/Amplitude-TypeScript/commit/54b86bba518261e365a0b3ff49cb44521531491c))





# [2.8.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.7.0...@amplitude/analytics-core@2.8.0) (2025-04-07)


### Features

* **analytics-core:** remote config client ([#997](https://github.com/amplitude/Amplitude-TypeScript/issues/997)) ([9a25350](https://github.com/amplitude/Amplitude-TypeScript/commit/9a25350802fc6326501bd31a201534d2f906985b))





# [2.7.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.6.1...@amplitude/analytics-core@2.7.0) (2025-04-02)


### Bug Fixes

* **analytics-browser:** export more types ([#1011](https://github.com/amplitude/Amplitude-TypeScript/issues/1011)) ([561afc2](https://github.com/amplitude/Amplitude-TypeScript/commit/561afc2538da25867db02646829b2eb81693abcd))


### Features

* **analytics-browser:** set default for fetchRemoteConfig option to true ([#1008](https://github.com/amplitude/Amplitude-TypeScript/issues/1008)) ([5138cd1](https://github.com/amplitude/Amplitude-TypeScript/commit/5138cd16be1ff3bb57c38ec0eae5098a1b7933fc))





## [2.6.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.6.0...@amplitude/analytics-core@2.6.1) (2025-03-21)


### Bug Fixes

* **analytics-browser:** replace analytics-types with analytics-core ([#993](https://github.com/amplitude/Amplitude-TypeScript/issues/993)) ([f180f05](https://github.com/amplitude/Amplitude-TypeScript/commit/f180f05854393bf18d94f1753d284778ba3b5377))





# [2.6.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.5.6...@amplitude/analytics-core@2.6.0) (2025-03-14)


### Features

* **analytics-core:** add support for revenue receipt and receipt sig ([#991](https://github.com/amplitude/Amplitude-TypeScript/issues/991)) ([e736a65](https://github.com/amplitude/Amplitude-TypeScript/commit/e736a65e35f0462a6b6080e66a27ffaec9a512b5))
* **analytics-core:** merge analytics-client-common  ([#977](https://github.com/amplitude/Amplitude-TypeScript/issues/977)) ([1746ae5](https://github.com/amplitude/Amplitude-TypeScript/commit/1746ae5efb1ecd0e7586bc22ff8a704a6928c26a))
* **analytics-core:** merge analytics-types ([#989](https://github.com/amplitude/Amplitude-TypeScript/issues/989)) ([9f7ed68](https://github.com/amplitude/Amplitude-TypeScript/commit/9f7ed68e8ec468f5c597ce427c70ffd855dde629))





## [2.5.6](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.5.5...@amplitude/analytics-core@2.5.6) (2025-02-28)


### Bug Fixes

* ability to send revenue currency to amplitude ([d4f52e7](https://github.com/amplitude/Amplitude-TypeScript/commit/d4f52e74e9840a3361784dfc37ef21125375d02e))
* adding tests ([ba9688a](https://github.com/amplitude/Amplitude-TypeScript/commit/ba9688a31377a3e7903e9689970a99878e635569))
* **analytics-core:** should not flush until previous request resolves ([#964](https://github.com/amplitude/Amplitude-TypeScript/issues/964)) ([771ce55](https://github.com/amplitude/Amplitude-TypeScript/commit/771ce556cb131b71ddb28461268a6feb5f3a1b1d))


### Reverts

* Revert "chore(release): publish" ([d392f62](https://github.com/amplitude/Amplitude-TypeScript/commit/d392f6290b8bb4dd955d6e6f20b00191679489c4))





## [2.5.5](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.5.4...@amplitude/analytics-core@2.5.5) (2024-12-17)


### Bug Fixes

* amplitude.remove should only remove if plugin was already registered ([ad84bf6](https://github.com/amplitude/Amplitude-TypeScript/commit/ad84bf62a8b113a3d59de1b16a052b72ffe14c22))
* **analytics-browser:** should send batches sequentially ([#935](https://github.com/amplitude/Amplitude-TypeScript/issues/935)) ([ad319d6](https://github.com/amplitude/Amplitude-TypeScript/commit/ad319d602d167b1db7ee3c8d07beb4c00be8c080))





## [2.5.4](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.5.3...@amplitude/analytics-core@2.5.4) (2024-11-05)


### Bug Fixes

* **analytics-types:** allow an array of objects as identity value type ([#914](https://github.com/amplitude/Amplitude-TypeScript/issues/914)) ([a6ddf9f](https://github.com/amplitude/Amplitude-TypeScript/commit/a6ddf9f369fb0240f7fe9ca7040ef36a48a65d41))





## [2.5.3](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.5.2...@amplitude/analytics-core@2.5.3) (2024-10-21)

**Note:** Version bump only for package @amplitude/analytics-core





## [2.5.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.5.1...@amplitude/analytics-core@2.5.2) (2024-09-17)

**Note:** Version bump only for package @amplitude/analytics-core





## [2.5.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.5.0...@amplitude/analytics-core@2.5.1) (2024-09-10)

**Note:** Version bump only for package @amplitude/analytics-core





# [2.5.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.4.0...@amplitude/analytics-core@2.5.0) (2024-08-13)


### Features

* support remote config for each autocapture field ([#848](https://github.com/amplitude/Amplitude-TypeScript/issues/848)) ([939d49f](https://github.com/amplitude/Amplitude-TypeScript/commit/939d49f488bda8bbe4fa57cd2a2ab23f75540fc5))





# [2.4.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.3.0...@amplitude/analytics-core@2.4.0) (2024-08-02)


### Features

* remote config ([#832](https://github.com/amplitude/Amplitude-TypeScript/issues/832)) ([c415f79](https://github.com/amplitude/Amplitude-TypeScript/commit/c415f792a98253ac60885eb1dc7e53b78ca47dcb)), closes [#769](https://github.com/amplitude/Amplitude-TypeScript/issues/769) [#772](https://github.com/amplitude/Amplitude-TypeScript/issues/772) [#780](https://github.com/amplitude/Amplitude-TypeScript/issues/780) [#782](https://github.com/amplitude/Amplitude-TypeScript/issues/782) [#811](https://github.com/amplitude/Amplitude-TypeScript/issues/811) [#828](https://github.com/amplitude/Amplitude-TypeScript/issues/828)





# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

# [2.3.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.2.8...@amplitude/analytics-core@2.3.0) (2024-06-17)

### Features

- **analytics-browser:** consume remote config ([#769](https://github.com/amplitude/Amplitude-TypeScript/issues/769))
  ([9c4e03c](https://github.com/amplitude/Amplitude-TypeScript/commit/9c4e03c3b3989213ac04410c8b9bf5e78ed393cf))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [2.2.8](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.2.7...@amplitude/analytics-core@2.2.8) (2024-05-21)

**Note:** Version bump only for package @amplitude/analytics-core

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [2.2.7](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.2.6...@amplitude/analytics-core@2.2.7) (2024-05-15)

### Bug Fixes

- **core:** api calls should queue while awaiting queued promises
  ([60fe272](https://github.com/amplitude/Amplitude-TypeScript/commit/60fe272d7bc4ea20944dbf444f73fa14e4785030))
- **core:** flush queue if more functions are added while awaiting promises in queue
  ([1b7ce6d](https://github.com/amplitude/Amplitude-TypeScript/commit/1b7ce6dd36c98ac4a0d49241284d763cf56960cb))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [2.2.6](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.2.5...@amplitude/analytics-core@2.2.6) (2024-05-03)

### Bug Fixes

- **core:** correctly await promises called before init
  ([b329e05](https://github.com/amplitude/Amplitude-TypeScript/commit/b329e057023d266abb6b1145ea45e3c3471335fc))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [2.2.5](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.2.4...@amplitude/analytics-core@2.2.5) (2024-04-29)

### Bug Fixes

- error when sending data to Amplitude should get retried
  ([fb29785](https://github.com/amplitude/Amplitude-TypeScript/commit/fb297852288a9cd158b6171e79697e990f375a49))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [2.2.4](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.2.4-beta.0...@amplitude/analytics-core@2.2.4) (2024-04-09)

**Note:** Version bump only for package @amplitude/analytics-core

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [2.2.4-beta.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.2.3...@amplitude/analytics-core@2.2.4-beta.0) (2024-03-28)

### Bug Fixes

- fix event drop issue ([#689](https://github.com/amplitude/Amplitude-TypeScript/issues/689))
  ([43a0ca3](https://github.com/amplitude/Amplitude-TypeScript/commit/43a0ca3e1797bdb8a74938c6a0f65d6dec1e5b89))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [2.2.3](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.2.2...@amplitude/analytics-core@2.2.3) (2024-03-23)

### Bug Fixes

- stop accumulating bad events
  ([9fc9550](https://github.com/amplitude/Amplitude-TypeScript/commit/9fc9550c20c5693bc0322bf376cd7958d1a2154e))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [2.2.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.2.1...@amplitude/analytics-core@2.2.2) (2024-03-12)

### Bug Fixes

- fix event flush process ([#673](https://github.com/amplitude/Amplitude-TypeScript/issues/673))
  ([043987f](https://github.com/amplitude/Amplitude-TypeScript/commit/043987f1382172fa5b700220b0b39f0e655514e4))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [2.2.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.2.0...@amplitude/analytics-core@2.2.1) (2024-02-23)

**Note:** Version bump only for package @amplitude/analytics-core

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

# [2.2.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.1.3...@amplitude/analytics-core@2.2.0) (2024-01-24)

### Features

- add offline mode ([#644](https://github.com/amplitude/Amplitude-TypeScript/issues/644))
  ([f2cd717](https://github.com/amplitude/Amplitude-TypeScript/commit/f2cd717316eef66b101153cb8eedf37fadc6de0c))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [2.1.3](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.1.2...@amplitude/analytics-core@2.1.3) (2023-12-20)

### Reverts

- update attribution plugin to apply utm params to the `session_start` event
  ([#638](https://github.com/amplitude/Amplitude-TypeScript/issues/638))
  ([c820279](https://github.com/amplitude/Amplitude-TypeScript/commit/c820279cbef2123d890beb7861d7edbbc3926f6e))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [2.1.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.1.2-beta.0...@amplitude/analytics-core@2.1.2) (2023-12-01)

**Note:** Version bump only for package @amplitude/analytics-core

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [2.1.2-beta.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.1.1...@amplitude/analytics-core@2.1.2-beta.0) (2023-11-22)

### Bug Fixes

- update attribution plugin to apply utm params to the `session_start` event
  ([#619](https://github.com/amplitude/Amplitude-TypeScript/issues/619))
  ([bf45ca6](https://github.com/amplitude/Amplitude-TypeScript/commit/bf45ca6c17ac8d656cb6c5bb4f4fa19ff344ac85))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [2.1.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.1.0...@amplitude/analytics-core@2.1.1) (2023-11-16)

### Bug Fixes

- npm latest tags ([#624](https://github.com/amplitude/Amplitude-TypeScript/issues/624))
  ([76bf7a4](https://github.com/amplitude/Amplitude-TypeScript/commit/76bf7a4c871375649fac45d549b711ac52c16b0d))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

# [2.1.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.0.5...@amplitude/analytics-core@2.1.0) (2023-10-18)

### Features

- add client upload time ([#601](https://github.com/amplitude/Amplitude-TypeScript/issues/601))
  ([b80d090](https://github.com/amplitude/Amplitude-TypeScript/commit/b80d090c5a70f75b4d3cb653efa1af48ff2fcd34))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [2.0.5](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.0.4...@amplitude/analytics-core@2.0.5) (2023-09-18)

**Note:** Version bump only for package @amplitude/analytics-core

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [2.0.4](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.0.3...@amplitude/analytics-core@2.0.4) (2023-08-24)

### Bug Fixes

- apply 'core' changes fom 1.x/migrate-legacy-data
  ([#531](https://github.com/amplitude/Amplitude-TypeScript/issues/531))
  ([502a080](https://github.com/amplitude/Amplitude-TypeScript/commit/502a080b6eca2bc390b5d8076f24b9137d213f89))
- **core:** allow no destination plugins on instance
  ([2c72800](https://github.com/amplitude/Amplitude-TypeScript/commit/2c728009c79116aa4fc038cd266fba830a6ca0b6))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [2.0.3](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.0.2...@amplitude/analytics-core@2.0.3) (2023-06-30)

### Bug Fixes

- allow plugins to teardown to remove listeners ([#460](https://github.com/amplitude/Amplitude-TypeScript/issues/460))
  ([c337363](https://github.com/amplitude/Amplitude-TypeScript/commit/c337363c25b0a1285e8df455511516fc0a9bec7e))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [2.0.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.0.1...@amplitude/analytics-core@2.0.2) (2023-06-22)

**Note:** Version bump only for package @amplitude/analytics-core

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [2.0.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.0.0...@amplitude/analytics-core@2.0.1) (2023-06-21)

**Note:** Version bump only for package @amplitude/analytics-core

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

# [2.0.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.0.0-beta.8...@amplitude/analytics-core@2.0.0) (2023-06-14)

**Note:** Version bump only for package @amplitude/analytics-core

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

# [2.0.0-beta.8](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.0.0-beta.7...@amplitude/analytics-core@2.0.0-beta.8) (2023-06-14)

**Note:** Version bump only for package @amplitude/analytics-core

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

# [2.0.0-beta.7](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.0.0-beta.6...@amplitude/analytics-core@2.0.0-beta.7) (2023-06-14)

**Note:** Version bump only for package @amplitude/analytics-core

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

# [2.0.0-beta.6](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.0.0-beta.5...@amplitude/analytics-core@2.0.0-beta.6) (2023-06-13)

### Features

- add option for instance name ([#428](https://github.com/amplitude/Amplitude-TypeScript/issues/428))
  ([1a8ff7d](https://github.com/amplitude/Amplitude-TypeScript/commit/1a8ff7d665d2a936db7cb42f4cde5350379b7cae))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

# [2.0.0-beta.5](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.0.0-beta.4...@amplitude/analytics-core@2.0.0-beta.5) (2023-06-13)

### Features

- log response body from API to logger ([#415](https://github.com/amplitude/Amplitude-TypeScript/issues/415))
  ([#422](https://github.com/amplitude/Amplitude-TypeScript/issues/422))
  ([d14b5c0](https://github.com/amplitude/Amplitude-TypeScript/commit/d14b5c00a88f1a61149a61128bb4c4d07ed35836))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

# [2.0.0-beta.4](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.0.0-beta.3...@amplitude/analytics-core@2.0.0-beta.4) (2023-06-08)

**Note:** Version bump only for package @amplitude/analytics-core

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

# [2.0.0-beta.3](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.0.0-beta.2...@amplitude/analytics-core@2.0.0-beta.3) (2023-06-07)

**Note:** Version bump only for package @amplitude/analytics-core

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

# [2.0.0-beta.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@2.0.0-beta.1...@amplitude/analytics-core@2.0.0-beta.2) (2023-06-06)

### Bug Fixes

- simplify plugins and eliminate enums ([#407](https://github.com/amplitude/Amplitude-TypeScript/issues/407))
  ([890ec66](https://github.com/amplitude/Amplitude-TypeScript/commit/890ec6695a8b25cd6988e9f7ae584d4ba2835f67))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

# [2.0.0-beta.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@0.13.3...@amplitude/analytics-core@2.0.0-beta.1) (2023-06-06)

### Features

- simplify browser SDK options and plugin options interface
  ([#384](https://github.com/amplitude/Amplitude-TypeScript/issues/384))
  ([b464cfb](https://github.com/amplitude/Amplitude-TypeScript/commit/b464cfb8e09d722bf06ed3c11955f77465a23daf))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [0.13.3](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@0.13.2...@amplitude/analytics-core@0.13.3) (2023-05-04)

**Note:** Version bump only for package @amplitude/analytics-core

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [0.13.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@0.13.1...@amplitude/analytics-core@0.13.2) (2023-04-27)

### Bug Fixes

- do not overwrite flushIntervalMillis=0 with default value (10 seconds)
  ([#377](https://github.com/amplitude/Amplitude-TypeScript/issues/377))
  ([02dc428](https://github.com/amplitude/Amplitude-TypeScript/commit/02dc428a5b5b453a245d893a4baaf7ef8757d7ca))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [0.13.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@0.13.0...@amplitude/analytics-core@0.13.1) (2023-04-25)

**Note:** Version bump only for package @amplitude/analytics-core

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

# [0.13.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@0.12.1...@amplitude/analytics-core@0.13.0) (2023-04-06)

### Features

- update Plugin implementation to allow for dropping events
  ([#361](https://github.com/amplitude/Amplitude-TypeScript/issues/361))
  ([3db4d13](https://github.com/amplitude/Amplitude-TypeScript/commit/3db4d1327e87ebcf7a2a8c1d50a62e5c8bc2b418))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [0.12.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@0.12.0...@amplitude/analytics-core@0.12.1) (2023-03-31)

**Note:** Version bump only for package @amplitude/analytics-core

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

# [0.12.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@0.12.0-beta.0...@amplitude/analytics-core@0.12.0) (2023-02-27)

**Note:** Version bump only for package @amplitude/analytics-core

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

# [0.12.0-beta.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@0.11.4...@amplitude/analytics-core@0.12.0-beta.0) (2023-02-24)

### Features

- pass amplitude instance to plugin.setup for enhanced plugin capabilities
  ([#328](https://github.com/amplitude/Amplitude-TypeScript/issues/328))
  ([91eeaa0](https://github.com/amplitude/Amplitude-TypeScript/commit/91eeaa0d6bff6bde39538bb54548a938df784462))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [0.11.4](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@0.11.3...@amplitude/analytics-core@0.11.4) (2023-02-09)

**Note:** Version bump only for package @amplitude/analytics-core

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [0.11.3](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@0.11.3-beta.0...@amplitude/analytics-core@0.11.3) (2023-01-31)

**Note:** Version bump only for package @amplitude/analytics-core

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [0.11.3-beta.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@0.11.2...@amplitude/analytics-core@0.11.3-beta.0) (2023-01-26)

**Note:** Version bump only for package @amplitude/analytics-core

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [0.11.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@0.11.1...@amplitude/analytics-core@0.11.2) (2023-01-11)

### Bug Fixes

- avoid loading types node ([#301](https://github.com/amplitude/Amplitude-TypeScript/issues/301))
  ([1141807](https://github.com/amplitude/Amplitude-TypeScript/commit/1141807e77ea86423b092943dbbe357813967bd0))

# Change Log

All notable changes to this project will be documented in this file. See
[Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [0.11.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@0.11.0...@amplitude/analytics-core@0.11.1) (2022-12-21)

### Bug Fixes

- upgrade dependencies to resolve dependabot vulnerability alerts
  ([#299](https://github.com/amplitude/Amplitude-TypeScript/issues/299))
  ([7dd1cd1](https://github.com/amplitude/Amplitude-TypeScript/commit/7dd1cd1b23a71981a4ad90b4b30cc9b7d28c4412))

### Reverts

- Revert "Updated dependencies"
  ([7ca9964](https://github.com/amplitude/Amplitude-TypeScript/commit/7ca9964781e4b900c6c027bdddf2ae1e7428ba18))

# [0.11.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@0.10.1...@amplitude/analytics-core@0.11.0) (2022-11-28)

### Features

- add nest.js example app and improve response message with body content
  ([#275](https://github.com/amplitude/Amplitude-TypeScript/issues/275))
  ([1379195](https://github.com/amplitude/Amplitude-TypeScript/commit/1379195677af0120a09cdf632c3bae36baa4fd1c))

## [0.10.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@0.10.0...@amplitude/analytics-core@0.10.1) (2022-11-15)

### Bug Fixes

- clear open timeouts when flush is called
  ([0cebcb7](https://github.com/amplitude/Amplitude-TypeScript/commit/0cebcb72d10de9c4af8c6665a098434b511a6de1))
- clear open timeouts when flush is called
  ([f404100](https://github.com/amplitude/Amplitude-TypeScript/commit/f4041003a6024875b9fe03806d487382d7f044d4))

# [0.10.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@0.9.7...@amplitude/analytics-core@0.10.0) (2022-11-01)

### Features

- enhance logger with debug information ([#254](https://github.com/amplitude/Amplitude-TypeScript/issues/254))
  ([5c6175e](https://github.com/amplitude/Amplitude-TypeScript/commit/5c6175e9372cbeea264ddb34c6cc68148063d4f7))

## [0.9.7](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@0.9.6...@amplitude/analytics-core@0.9.7) (2022-10-25)

### Bug Fixes

- invoke pre-init track fns after attribution ([#253](https://github.com/amplitude/Amplitude-TypeScript/issues/253))
  ([b8996d7](https://github.com/amplitude/Amplitude-TypeScript/commit/b8996d793f74d388c1a96e0cde5c0ac060c1e565))

## [0.9.6](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@0.9.5...@amplitude/analytics-core@0.9.6) (2022-10-14)

### Bug Fixes

- run queued functions after attribution in browser-client.ts
  ([#249](https://github.com/amplitude/Amplitude-TypeScript/issues/249))
  ([751b7ca](https://github.com/amplitude/Amplitude-TypeScript/commit/751b7ca6b0f05131dc932b89dd89e8979e334b4b))

## [0.9.5](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@0.9.4...@amplitude/analytics-core@0.9.5) (2022-10-04)

**Note:** Version bump only for package @amplitude/analytics-core

## [0.9.4](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@0.9.4-beta.0...@amplitude/analytics-core@0.9.4) (2022-09-28)

**Note:** Version bump only for package @amplitude/analytics-core

## [0.9.4-beta.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@0.9.3...@amplitude/analytics-core@0.9.4-beta.0) (2022-09-26)

**Note:** Version bump only for package @amplitude/analytics-core

## [0.9.3](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@0.9.2...@amplitude/analytics-core@0.9.3) (2022-09-26)

**Note:** Version bump only for package @amplitude/analytics-core

## [0.9.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@0.9.1...@amplitude/analytics-core@0.9.2) (2022-09-22)

**Note:** Version bump only for package @amplitude/analytics-core

## [0.9.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@0.9.0...@amplitude/analytics-core@0.9.1) (2022-09-16)

**Note:** Version bump only for package @amplitude/analytics-core

# [0.9.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@0.8.1...@amplitude/analytics-core@0.9.0) (2022-09-08)

### Features

- add ingestion_metadata field ([#212](https://github.com/amplitude/Amplitude-TypeScript/issues/212))
  ([ebe8448](https://github.com/amplitude/Amplitude-TypeScript/commit/ebe8448b23609134f846e18da2e769158ca30bf1))

## [0.8.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@0.8.0...@amplitude/analytics-core@0.8.1) (2022-08-31)

**Note:** Version bump only for package @amplitude/analytics-core

# [0.8.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@0.7.0...@amplitude/analytics-core@0.8.0) (2022-08-18)

### Bug Fixes

- prevent concurrent init calls ([#191](https://github.com/amplitude/Amplitude-TypeScript/issues/191))
  ([efda076](https://github.com/amplitude/Amplitude-TypeScript/commit/efda0760f4f1e92e47a3150985e18efcc3b108d9))

### Features

- adds create instance api ([#188](https://github.com/amplitude/Amplitude-TypeScript/issues/188))
  ([050c1d9](https://github.com/amplitude/Amplitude-TypeScript/commit/050c1d96cedbc9e68aedf6fd55e85d2d3dc2fee4))

# [0.7.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@0.6.6...@amplitude/analytics-core@0.7.0) (2022-08-16)

### Bug Fixes

- add event options to setGroup
  ([6ee19e2](https://github.com/amplitude/Amplitude-TypeScript/commit/6ee19e2abb326a687e6e43ecb95fe84adf35a8ce))

### Features

- add 'extra' to eventOptions ([#186](https://github.com/amplitude/Amplitude-TypeScript/issues/186))
  ([32266f4](https://github.com/amplitude/Amplitude-TypeScript/commit/32266f459c180b75236d036bac66c3e7ecd33920))

## [0.6.6](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@0.6.5...@amplitude/analytics-core@0.6.6) (2022-08-13)

**Note:** Version bump only for package @amplitude/analytics-core

## [0.6.5](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@0.6.4...@amplitude/analytics-core@0.6.5) (2022-08-12)

### Bug Fixes

- add callable queue when init is pending ([#181](https://github.com/amplitude/Amplitude-TypeScript/issues/181))
  ([d8fc361](https://github.com/amplitude/Amplitude-TypeScript/commit/d8fc36195b96e2c10ccc5106027beaa7e970e0c0))

## [0.6.4](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@0.6.3...@amplitude/analytics-core@0.6.4) (2022-07-22)

### Bug Fixes

- adds error handling for invalid api ([#153](https://github.com/amplitude/Amplitude-TypeScript/issues/153))
  ([c03f9d7](https://github.com/amplitude/Amplitude-TypeScript/commit/c03f9d7dad51e3026673dca31418a74591d79bbc))
- allow undefined storage provider ([#146](https://github.com/amplitude/Amplitude-TypeScript/issues/146))
  ([e704342](https://github.com/amplitude/Amplitude-TypeScript/commit/e704342761c8ad7de3921ba21901ef8d3a768188))
- missing tracked events before init issue ([#144](https://github.com/amplitude/Amplitude-TypeScript/issues/144))
  ([60d0f68](https://github.com/amplitude/Amplitude-TypeScript/commit/60d0f6848087f7b8fc3c870d55489a238e841b26))
- removes saveEvents config ([#147](https://github.com/amplitude/Amplitude-TypeScript/issues/147))
  ([6fde736](https://github.com/amplitude/Amplitude-TypeScript/commit/6fde736ca8a865462522082a8085673756dbcc7d))
- update default flush config for node ([#152](https://github.com/amplitude/Amplitude-TypeScript/issues/152))
  ([2445dff](https://github.com/amplitude/Amplitude-TypeScript/commit/2445dff0842e7e0a2b7ee767ab926b5a93348214))

## [0.6.3](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@0.6.2...@amplitude/analytics-core@0.6.3) (2022-07-15)

**Note:** Version bump only for package @amplitude/analytics-core

## [0.6.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@0.6.1...@amplitude/analytics-core@0.6.2) (2022-07-13)

### Bug Fixes

- handle error gracefully when identify is set with null
  ([#138](https://github.com/amplitude/Amplitude-TypeScript/issues/138))
  ([e0458d1](https://github.com/amplitude/Amplitude-TypeScript/commit/e0458d1256d2a96195bc8029c3df0d6ac257a588))

## [0.6.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@0.6.0...@amplitude/analytics-core@0.6.1) (2022-06-29)

### Bug Fixes

- remove Awaited type to support older versions of typescript
  ([#121](https://github.com/amplitude/Amplitude-TypeScript/issues/121))
  ([23d36f8](https://github.com/amplitude/Amplitude-TypeScript/commit/23d36f8aade258b995132dafd725ada00e400916))

# [0.6.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@0.5.0...@amplitude/analytics-core@0.6.0) (2022-06-29)

### Features

- add flush() api to send all events immediately ([#125](https://github.com/amplitude/Amplitude-TypeScript/issues/125))
  ([b5dbcbb](https://github.com/amplitude/Amplitude-TypeScript/commit/b5dbcbb803c76ee5ade7ea85f76fbea50d8bab49))
- make storage interface async to enable react-native
  ([#122](https://github.com/amplitude/Amplitude-TypeScript/issues/122))
  ([42bb39c](https://github.com/amplitude/Amplitude-TypeScript/commit/42bb39c967db015d5899487618d066f3540c9f18))

# [0.5.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@0.4.1...@amplitude/analytics-core@0.5.0) (2022-06-24)

### Features

- add marketing campaign tracking ([#112](https://github.com/amplitude/Amplitude-TypeScript/issues/112))
  ([bca73ed](https://github.com/amplitude/Amplitude-TypeScript/commit/bca73ede308ecb1663986a99600657732969d60c))

## [0.4.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@0.4.0...@amplitude/analytics-core@0.4.1) (2022-06-21)

### Bug Fixes

- remove userId and deviceId from createIdentifyEvent and createGroupIdentifyEvent
  ([#119](https://github.com/amplitude/Amplitude-TypeScript/issues/119))
  ([e7726bb](https://github.com/amplitude/Amplitude-TypeScript/commit/e7726bb9ba16c390638b51042169ede9e083e331))

# [0.4.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@0.3.1...@amplitude/analytics-core@0.4.0) (2022-06-17)

### Features

- add event bridge components ([#93](https://github.com/amplitude/Amplitude-TypeScript/issues/93))
  ([64452fc](https://github.com/amplitude/Amplitude-TypeScript/commit/64452fcfeee66e10367220da023137232b2ea112))
- add Plan option to config ([#117](https://github.com/amplitude/Amplitude-TypeScript/issues/117))
  ([194d7e6](https://github.com/amplitude/Amplitude-TypeScript/commit/194d7e66af0209cb8155cf6aa0b05a5dcb170f9d))
- introduce NodeJS package ([#92](https://github.com/amplitude/Amplitude-TypeScript/issues/92))
  ([476fb44](https://github.com/amplitude/Amplitude-TypeScript/commit/476fb44efcf2dfcd84af6f0ef45e141ad87dac43))

## [0.3.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@0.3.0...@amplitude/analytics-core@0.3.1) (2022-05-17)

### Bug Fixes

- allow min_id_length option in http payload ([#99](https://github.com/amplitude/Amplitude-TypeScript/issues/99))
  ([85ec965](https://github.com/amplitude/Amplitude-TypeScript/commit/85ec965d1202f8ee68ca15fbc46015fba76ba3c9))
- allow option.serverUrl to be used in destination plugin
  ([#104](https://github.com/amplitude/Amplitude-TypeScript/issues/104))
  ([f353367](https://github.com/amplitude/Amplitude-TypeScript/commit/f353367b8b264f86b6ea15b15f30385f8d5b8ad5))

# [0.3.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@0.2.4...@amplitude/analytics-core@0.3.0) (2022-05-12)

### Bug Fixes

- allow event level groups tracking ([#90](https://github.com/amplitude/Amplitude-TypeScript/issues/90))
  ([3240660](https://github.com/amplitude/Amplitude-TypeScript/commit/3240660e94db9e5c5a1ce4280d07faced2b5fd4d))
- fix early return if array element is a valid object
  ([#95](https://github.com/amplitude/Amplitude-TypeScript/issues/95))
  ([2a82b37](https://github.com/amplitude/Amplitude-TypeScript/commit/2a82b37ec06573318703f3f89d72b44a10b7a392))
- handle 400 error with invalid id lengths ([#81](https://github.com/amplitude/Amplitude-TypeScript/issues/81))
  ([fd1686f](https://github.com/amplitude/Amplitude-TypeScript/commit/fd1686fa427588d1dcb6d2125cb4d53647c699e8))

### Features

- parse old cookies and convert to new format ([#85](https://github.com/amplitude/Amplitude-TypeScript/issues/85))
  ([bda78be](https://github.com/amplitude/Amplitude-TypeScript/commit/bda78be5d2de335e7b1ff6da413b20d3dc751aca))

## [0.2.4](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@0.2.3...@amplitude/analytics-core@0.2.4) (2022-04-09)

### Bug Fixes

- fix error handling in fetch client ([#79](https://github.com/amplitude/Amplitude-TypeScript/issues/79))
  ([749925f](https://github.com/amplitude/Amplitude-TypeScript/commit/749925f907ba72f0e67f3828da99151d00278e6b))

## [0.2.3](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@0.2.2...@amplitude/analytics-core@0.2.3) (2022-04-02)

**Note:** Version bump only for package @amplitude/analytics-core

## [0.2.2](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@0.2.1...@amplitude/analytics-core@0.2.2) (2022-04-01)

**Note:** Version bump only for package @amplitude/analytics-core

## [0.2.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@0.2.0...@amplitude/analytics-core@0.2.1) (2022-04-01)

**Note:** Version bump only for package @amplitude/analytics-core

# [0.2.0](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@0.1.1...@amplitude/analytics-core@0.2.0) (2022-04-01)

### Bug Fixes

- context plugin library version
  ([8d29c6f](https://github.com/amplitude/Amplitude-TypeScript/commit/8d29c6f4a612510188d920ac243c0bdb116fe02c))

### Features

- add snippet promise support ([#64](https://github.com/amplitude/Amplitude-TypeScript/issues/64))
  ([4d23c98](https://github.com/amplitude/Amplitude-TypeScript/commit/4d23c98c25c7caa4cd5e63b2a37398f711991288))

## [0.1.1](https://github.com/amplitude/Amplitude-TypeScript/compare/@amplitude/analytics-core@0.1.0...@amplitude/analytics-core@0.1.1) (2022-03-31)

### Bug Fixes

- add missing dependency
  ([6283f64](https://github.com/amplitude/Amplitude-TypeScript/commit/6283f64dc40b070d68a0243a93ab58d95d436664))

# 0.1.0 (2022-03-31)

### Bug Fixes

- add log message ([#44](https://github.com/amplitude/Amplitude-TypeScript/issues/44))
  ([92325bc](https://github.com/amplitude/Amplitude-TypeScript/commit/92325bc34cf0143f5f33ec4b0afd3e2d148c3d38))
- couple plugins with config instance ([#43](https://github.com/amplitude/Amplitude-TypeScript/issues/43))
  ([abf687a](https://github.com/amplitude/Amplitude-TypeScript/commit/abf687a5d7a395638d8154f65ececc9b5464c366))
- max retry limit ([#53](https://github.com/amplitude/Amplitude-TypeScript/issues/53))
  ([fdc0391](https://github.com/amplitude/Amplitude-TypeScript/commit/fdc0391885ac9822f42324d2fd66a8aace001afe))
- update event results callback parameter ([#29](https://github.com/amplitude/Amplitude-TypeScript/issues/29))
  ([1acd3c0](https://github.com/amplitude/Amplitude-TypeScript/commit/1acd3c02310e5e9a2b7ab19140f7d6249e9a8452))
- update logger config to logger provider ([#19](https://github.com/amplitude/Amplitude-TypeScript/issues/19))
  ([ef89d9f](https://github.com/amplitude/Amplitude-TypeScript/commit/ef89d9f5ffdc9dd88c3652ac36705c79741f53d1))
- use config reference as plugin instance property ([#21](https://github.com/amplitude/Amplitude-TypeScript/issues/21))
  ([38c2e33](https://github.com/amplitude/Amplitude-TypeScript/commit/38c2e3334b27063e23275c020207f647acbbaf6f))

### Features

- add amplitude built-in plugins ([#22](https://github.com/amplitude/Amplitude-TypeScript/issues/22))
  ([443a424](https://github.com/amplitude/Amplitude-TypeScript/commit/443a424d6dfd3a2c867f528f953429151de96ed0))
- add context plugin ([#13](https://github.com/amplitude/Amplitude-TypeScript/issues/13))
  ([3d63991](https://github.com/amplitude/Amplitude-TypeScript/commit/3d639917905b25cab0bb012286b8ba487d0f63fb))
- add EU and batch endpoint support ([#50](https://github.com/amplitude/Amplitude-TypeScript/issues/50))
  ([af6be60](https://github.com/amplitude/Amplitude-TypeScript/commit/af6be606a0e049657129ddbcbbf83c3dff844443))
- add getter and setter for config and group ([#45](https://github.com/amplitude/Amplitude-TypeScript/issues/45))
  ([60e0073](https://github.com/amplitude/Amplitude-TypeScript/commit/60e00734a73002dffc98ddf6171ee74c5ac53aa4))
- add identify class and handle identify logging ([#10](https://github.com/amplitude/Amplitude-TypeScript/issues/10))
  ([9075b1f](https://github.com/amplitude/Amplitude-TypeScript/commit/9075b1f0cf4270dacc05b1b7f4bad36c50e2500b))
- add partner_id in event options ([#38](https://github.com/amplitude/Amplitude-TypeScript/issues/38))
  ([880fe57](https://github.com/amplitude/Amplitude-TypeScript/commit/880fe57e5813d8bbe05c2a2a9428bd8a0a1e7d08))
- add serverZone check while calling getApiHost ([#51](https://github.com/amplitude/Amplitude-TypeScript/issues/51))
  ([fa3014d](https://github.com/amplitude/Amplitude-TypeScript/commit/fa3014dd730e624b6320769edbdf35350d0edc3d))
- adds default logger provider ([#14](https://github.com/amplitude/Amplitude-TypeScript/issues/14))
  ([c5c3d62](https://github.com/amplitude/Amplitude-TypeScript/commit/c5c3d62cf505e3df949a4225e3fa3ae2b56d5a0a))
- adds group identify api ([#18](https://github.com/amplitude/Amplitude-TypeScript/issues/18))
  ([8871527](https://github.com/amplitude/Amplitude-TypeScript/commit/8871527fb74d0f5745c57a053492a00d19a68c5a))
- adds session management ([#15](https://github.com/amplitude/Amplitude-TypeScript/issues/15))
  ([e23a563](https://github.com/amplitude/Amplitude-TypeScript/commit/e23a563c27befa5a3dc31ee55c559359e0159de3))
- analytics core initialization ([#2](https://github.com/amplitude/Amplitude-TypeScript/issues/2))
  ([7ba8a7b](https://github.com/amplitude/Amplitude-TypeScript/commit/7ba8a7b1e9b7dfc0af304dd44718a3deb5912fe9))
- browser init config ([#6](https://github.com/amplitude/Amplitude-TypeScript/issues/6))
  ([c5a0992](https://github.com/amplitude/Amplitude-TypeScript/commit/c5a09925e64f8a613eeab612ee6efb43419f39b4))
- core timeline implementation ([#3](https://github.com/amplitude/Amplitude-TypeScript/issues/3))
  ([ac8bc3a](https://github.com/amplitude/Amplitude-TypeScript/commit/ac8bc3a7212c4e13240fca0da1fbca2cdf7d68c2))
- create browser folder structure ([#5](https://github.com/amplitude/Amplitude-TypeScript/issues/5))
  ([b1b279d](https://github.com/amplitude/Amplitude-TypeScript/commit/b1b279da067af7a5ca0c797b4f45fc154e3c2ae4))
- create cookie/events storage providers ([#7](https://github.com/amplitude/Amplitude-TypeScript/issues/7))
  ([b3d6fab](https://github.com/amplitude/Amplitude-TypeScript/commit/b3d6fab5239d0d14854af9aa8a0c31826447ac48))
- create transport providers (fetch/xhr/sendBeacon) ([#8](https://github.com/amplitude/Amplitude-TypeScript/issues/8))
  ([5ad3477](https://github.com/amplitude/Amplitude-TypeScript/commit/5ad3477974c779d696088922f56cae38a89f911c))
- implement revenue ([#12](https://github.com/amplitude/Amplitude-TypeScript/issues/12))
  ([dafd10e](https://github.com/amplitude/Amplitude-TypeScript/commit/dafd10e9feb84513bdcd415a965e3216b044206a))
- implement save events to storage on destination plugin
  ([#26](https://github.com/amplitude/Amplitude-TypeScript/issues/26))
  ([5f47677](https://github.com/amplitude/Amplitude-TypeScript/commit/5f476773f0a546db15de45fc40725a138a037c97))
- implemented destination plugin with retry ([#4](https://github.com/amplitude/Amplitude-TypeScript/issues/4))
  ([f4f085e](https://github.com/amplitude/Amplitude-TypeScript/commit/f4f085ed343ea3a0571c778f2d40d637573817d7))
- implements optOut config ([#30](https://github.com/amplitude/Amplitude-TypeScript/issues/30))
  ([bdf1eb0](https://github.com/amplitude/Amplitude-TypeScript/commit/bdf1eb0c46f535947f66162639dd0b23f154ce28))
- improve browser config logic ([#56](https://github.com/amplitude/Amplitude-TypeScript/issues/56))
  ([3054c68](https://github.com/amplitude/Amplitude-TypeScript/commit/3054c6856dd8f8ed49c9326f25c14b672890915b))
- update track event ([#25](https://github.com/amplitude/Amplitude-TypeScript/issues/25))
  ([bcccd65](https://github.com/amplitude/Amplitude-TypeScript/commit/bcccd659f83bd235ce7cb59848e259e14e1df392))
