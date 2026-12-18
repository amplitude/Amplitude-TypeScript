<p align="center">
  <a href="https://amplitude.com" target="_blank" align="center">
    <img src="https://static.amplitude.com/brand/amplitude-logo-with-text.svg" width="280">
  </a>
  <br />
</p>

# @amplitude/plugin-page-url-enrichment-browser

Official Browser SDK plugin for page url enrichment

## Installation

This package is published on NPM registry and is available to be installed using npm and yarn.

```sh
# npm
npm install @amplitude/plugin-page-url-enrichment-browser

# yarn
yarn add @amplitude/plugin-page-url-enrichment-browser
```

## Usage

This plugin works on top of Amplitude Browser SDK and adds page url enrichment properties to all events. To use this plugin, you need to install `@amplitude/analytics-browser` version `v2.0.0` or later.

### 1. Import Amplitude packages

* `@amplitude/plugin-page-url-enrichment-browser`

```typescript
import { pageUrlEnrichmentPlugin } from '@amplitude/plugin-page-url-enrichment-browser';
```

### 2. Instantiate page url enrichment plugin
```typescript
const pageUrlEnrichment = pageUrlEnrichmentPlugin();
```

#### Classify navigation between subdomains

By default, moving from `app.example.com` to `shop.example.com` counts as external navigation because the hostnames differ. To treat that transition as internal, replace the plugin declaration above with:

```typescript
const pageUrlEnrichment = pageUrlEnrichmentPlugin({
  internalDomains: ['example.com'],
});
```

The experimental `internalDomains` option defaults to `[]`. Pass lowercase hostname strings without a scheme or path. The plugin checks whether each hostname **contains** a configured string. For example, `example.com` also matches `notexample.com`. Use specific hostnames to narrow the match.

When the plugin can access session storage, it sets `[Amplitude] Previous Page Type` as follows:

| Previous page | Current page | Result with the configuration above |
| --- | --- | --- |
| No previous hostname | `shop.example.com` | `direct` |
| `shop.example.com` | `shop.example.com` | `internal` |
| `app.example.com` | `shop.example.com` | `internal` |
| `news.example.org` | `shop.example.com` | `external` |

Identical hostnames always count as internal. For different hostnames, both must match the list, though they can match different entries.

### 3. Install plugin to Amplitude SDK

```typescript
amplitude.add(pageUrlEnrichment);
```

### 4. Initialize Amplitude SDK

```typescript
amplitude.init('API_KEY');
```

## Resulting Page URL properties

This plugin adds Page URL properties to all events based on your configuration

#### Event type
* No event type added

#### Event properties

| Property                               | Description                                                                                                                                                          |
| -------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `'[Amplitude] Page Domain'`            | The website's hostname or `location.hostname`                                                                                                                        |
| `'[Amplitude] Page Location'`          | The website's full url or `location.href`                                                                                                                            |
| `'[Amplitude] Page Path'`              | The website's pathname or `location.pathname`                                                                                                                        |
| `'[Amplitude] Page Title'`             | The website's title or `document.title`                                                                                                                              |
| `'[Amplitude] Page URL'`               | The website's url excluding query parameters                                                                                                                         |
| `'[Amplitude] Previous Page Location'` | The URL of the previous page the user visited; document.referrer if coming from an external domain; and using the sessionStorage which tracks the last url otherwise |
| `'[Amplitude] Previous Page Type'` | `direct`, `internal`, or `external` as described [above](#classify-navigation-between-subdomains). |
