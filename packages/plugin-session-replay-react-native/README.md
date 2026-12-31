# @amplitude/plugin-session-replay-react-native

Amplitude Session Replay plugin for React Native

## Installation

```sh
npm install @amplitude/plugin-session-replay-react-native
```

## Jetpack Compose content (Android)

Apply the Session Replay Gradle plugin if your app displays Jetpack Compose
content, including React Native views inside `react-native-pager-view` 9 and
later. Without the plugin, that content appears as a gray block in replays.
Apps without Compose can skip this setup. The plugin supports Compose 1.9
through 1.13. Update any Compose dependencies below 1.9.

**Without Expo prebuild.** Add the plugin to the `plugins` block at the top of
`android/app/build.gradle`, after `buildscript` if present.

```groovy
plugins {
    id "com.amplitude.session-replay" version "1.3.0"
}
```

`react-native-pager-view` 9.x and 10.x default to Compose 1.7.8, which fails the
build. If you use them, set `ext.composeVersion` in `android/build.gradle` before
applying the React Native root project plugin. If something else in your app brings
a newer Compose, such as `@expo/ui`, use that version instead of 1.9.5.

```groovy
ext.composeVersion = "1.9.5"
apply plugin: "com.facebook.react.rootproject"
```

**With Expo prebuild.** Add the config plugin to `app.json`. Set `composeVersion`
as described above, or leave it out if you don't use `react-native-pager-view` or
your Gradle files already set it.

```json
{
  "expo": {
    "plugins": [
      ["@amplitude/plugin-session-replay-react-native/expo-compose", { "composeVersion": "1.9.5" }]
    ]
  }
}
```

## Usage
Add the session replay plugin to your Amplitude instance as follows

```js
import { SessionReplayPlugin } from '@amplitude/plugin-session-replay-react-native';

// ...

const config: SessionReplayConfig = {
    enableRemoteConfig: true, // default true
    sampleRate: 1, // default 0
    logLevel: LogLevel.Warn, // default LogLevel.Warn
    privacyConfig: { maskLevel: 'medium' }, // 'medium' is the default
    quality: 'high', // iOS only; 'high' is the default
};
await init('YOUR_API_KEY').promise;
await add(new SessionReplayPlugin(config)).promise;

```

### SDK diagnostics (Android)

Session Replay sends diagnostics about the SDK itself, such as errors and performance,
to Amplitude. There is no option to turn this off in React Native.

### Targeted Replay Capture (Android)

When a targeting rule applies, it replaces the sample rate. The Amplitude
Analytics plugin automatically forwards events and user properties so Session
Replay can evaluate the rule.

Targeting applies `set`, `unset`, and `clearAll` to user properties identified
since app launch, ignoring `setOnce`, `add`, `append`, and other Identify
operations. Call `identify()` on each launch if a rule depends on a user property.

## Recording status

`isRecording()` returns a `Promise<boolean>`. Await it to check whether native Replay
is recording and providing UI-change signals:

```js
import { isRecording } from '@amplitude/plugin-session-replay-react-native';

const recording = await isRecording();
```

## Recording logs

`plugin.recordLog(level, message, timestamp?)` adds an entry to the replay's console panel.
The SDK does not capture `console.*` calls automatically; forward the logs you want.

```js
const sessionReplay = new SessionReplayPlugin(config);
await add(sessionReplay).promise;

sessionReplay.recordLog('error', `Checkout failed: ${error.message}\n${error.stack}`);
```

- `level` is `'error'`, `'warn'`, `'log'`, or any other console level string.
- `timestamp` is Unix time in milliseconds and defaults to `Date.now()`.
- There is no separate stack trace field; put the stack in `message`.
- Calls are fire-and-forget and never throw. Logs are dropped before the plugin's
  `setup()` completes and while native Replay is not recording.

> **Log text is not masked.** `privacyConfig` does not apply to logs. Do not pass
> passwords, tokens, or other personal data.

`recordLogOptions` caps logs per session and message length (native defaults: 1000 logs, 2000 characters):

```js
new SessionReplayPlugin({ recordLogOptions: { logCountThreshold: 500, maxMessageLength: 1000 } });
```

## Mask levels

Control how aggressively Session Replay masks sensitive content via the `privacyConfig.maskLevel` config option:

| Value | What gets masked |
|---|---|
| `'light'` | Password and phone-number `<TextInput>` fields only |
| `'medium'` (default) | All `<TextInput>` fields |
| `'conservative'` | All `<TextInput>` fields **and** all `<Text>` elements |

```js
import { SessionReplayPlugin } from '@amplitude/plugin-session-replay-react-native';

const config: SessionReplayConfig = {
    privacyConfig: { maskLevel: 'conservative' }, // mask all text and inputs
};
```

## Capture quality (iOS only)

`quality` sets how much the iOS SDK captures. Lower profiles capture fewer
frames per second and smaller, more compressed images, which reduces memory and
CPU use at the cost of replay fidelity. It defaults to `'high'`.

| Value | Frame rate | Image scale | Max image size |
|---|---|---|---|
| `'high'` (default) | 10 fps | 100% | 1920px |
| `'medium'` | 4 fps | 75% | 1280px |
| `'low'` | 1 fps | 50% | 720px |

`'auto'` picks a profile from the device model: `'high'` on A17-class devices
and newer, `'medium'` on A15/A16-class devices, and `'low'` on older devices.
Simulators and unrecognized devices resolve to `'high'`.

```js
const config: SessionReplayConfig = {
    quality: 'auto',
};
```

If you see memory pressure or main-thread hangs on older iPhones, try `'auto'`
or `'low'`. Android ignores this option. Unknown values log a warning and fall
back to `'high'`.

> **Note:** Third-party text renderers that bypass UIKit/Android's standard text views (for example `react-native-svg`, `@shopify/react-native-skia`) are not detected by automatic masking. Wrap such content in `<AmpMaskView mask="amp-mask">` to mask it manually.

## Masking views
To mask certain views, add the `AmpMaskView` tag with the mask property `amp-mask` around the section to be masked

```js
import { AmpMaskView } from '@amplitude/plugin-session-replay-react-native';

// ...

<AmpMaskView mask="amp-mask">
    <Text
    style={[
        styles.sectionTitle,
        {
        color: isDarkMode ? Colors.white : Colors.black,
        },
    ]}
    >
    {title}
    </Text>
</AmpMaskView>
```

## Unmasking views
To unmask views, add the `AmpMaskView` tag with the mask property `amp-unmask` around the section to be unmasked

```js
import { AmpMaskView } from '@amplitude/plugin-session-replay-react-native';

// ...

<AmpMaskView mask="amp-unmask">
    <Text
    style={[
        styles.sectionTitle,
        {
        color: isDarkMode ? Colors.white : Colors.black,
        },
    ]}
    >
    {title}
    </Text>
</AmpMaskView>
```

## Tracking Web Views (Beta)
Web views are blocked by default and will not be tracked. If you'd like webviews to be tracked, you can manually unmask them by doing the following

```js
<AmpMaskView mask="amp-unmask" style={{ flex: 1 }}>
    <WebView source={{ uri: 'https://reactnative.dev/' }} style={{ flex: 1 }} />
</AmpMaskView>
```


## UI change timestamps

`addUiChangeListener` passes the UI change time as milliseconds since the Unix epoch:

```typescript
const unsubscribe = addUiChangeListener((timestamp) => {
  console.log('UI changed at', new Date(timestamp));
});
```

Existing callbacks that take no arguments continue to work. On iOS, the timestamp
comes from Session Replay's interface signal. On Android, it records when the
native SDK invokes its UI-change callback. Older native binaries without a timestamp
fall back to the time JavaScript receives the notification.
