# @amplitude/session-replay-react-native

Amplitude Session Replay for React Native

## Installation

```sh
npm install @amplitude/session-replay-react-native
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
      ["@amplitude/session-replay-react-native/expo-compose", { "composeVersion": "1.9.5" }]
    ]
  }
}
```

## React Native New Architecture

This SDK supports both the New Architecture (Bridgeless / TurboModules) and the
legacy architecture. On the New Architecture the native module is exposed as a
TurboModule; on the legacy architecture it continues to work as a standard bridge
module. No configuration is required — the correct implementation is selected
automatically based on how your app is built.

`peerDependencies` are intentionally left unconstrained (`react-native: "*"`) so
the SDK keeps working on older React Native versions on the legacy architecture.
The TurboModule code path is compiled only when the New Architecture is enabled,
which itself requires React Native 0.74 or newer.

## Usage

### Session Replay React Native Standalone SDK

Initialize the SDK with your Amplitude API key and the session identifier that
matches the Session ID on your analytics events:

```js
import { init, SessionReplayConfig } from '@amplitude/session-replay-react-native';

const config: SessionReplayConfig = {
  apiKey: 'YOUR_API_KEY',
  deviceId: 'YOUR_DEVICE_ID',
  sessionId: Date.now(),
};

await init(config);
```

Session Replay does not capture anything until a valid session id is set — a
positive number or a non-empty string. Until then the SDK stays configured but
idle, even after `start()`.

### SDK diagnostics (Android)

Session Replay sends diagnostics about the SDK itself, such as errors and performance,
to Amplitude. There is no option to turn this off in React Native.

### Targeted Replay Capture (Android)

When a targeting rule applies, it replaces the sample rate. Forward each event
in the current session with `onEvent()` so Session Replay can evaluate the rule.
Set known user properties after `init()` and before assigning a session ID so
the first rule evaluation uses them. Pass the complete property set each time it changes.

```js
import { init, onEvent, setSessionId, setUserProperties, start } from '@amplitude/session-replay-react-native';

await init({ apiKey: 'YOUR_API_KEY' });
await setUserProperties({ plan: 'paid', seats: 2 });
await setSessionId(Date.now());
await start();

await onEvent({ event_type: 'Checkout', event_properties: { items: 5 } });
```

### Capture quality (iOS only)

`quality` sets how much the iOS SDK captures. Lower profiles capture fewer
frames per second and smaller, more compressed images, which reduces memory and
CPU use at the cost of replay fidelity. It defaults to `'high'`.

| Value | Frame rate | Image scale | Max image size |
| --- | --- | --- | --- |
| `'high'` (default) | 10 fps | 100% | 1920px |
| `'medium'` | 4 fps | 75% | 1280px |
| `'low'` | 1 fps | 50% | 720px |

`'auto'` picks a profile from the device model: `'high'` on A17-class devices
and newer, `'medium'` on A15/A16-class devices, and `'low'` on older devices.
Simulators and unrecognized devices resolve to `'high'`.

```js
await init({
  apiKey: 'YOUR_API_KEY',
  sessionId: Date.now(),
  quality: 'auto',
});
```

If you see memory pressure or main-thread hangs on older iPhones, try `'auto'`
or `'low'`. Android ignores this option. Unknown values log a warning and fall
back to `'high'`.

To use Amplitude Session Replay with Amplitude Analytics, use the [`@amplitude/plugin-session-replay-react-native`](https://www.npmjs.com/package/@amplitude/plugin-session-replay-react-native) plugin package.

## Recording status

`isRecording()` returns a `Promise<boolean>`. Await it to check whether native Replay
is recording and providing UI-change signals:

```js
import { isRecording } from '@amplitude/session-replay-react-native';

const recording = await isRecording();
```

## Recording logs

`recordLog(level, message, timestamp?)` adds an entry to the replay's console panel.
The SDK does not capture `console.*` calls automatically; forward the logs you want.
With the standalone `SessionReplayPlugin`, call `plugin.recordLog(...)` instead.

```js
import { recordLog } from '@amplitude/session-replay-react-native';

recordLog('error', `Checkout failed: ${error.message}\n${error.stack}`);
```

- `level` is `'error'`, `'warn'`, `'log'`, or any other console level string.
- `timestamp` is Unix time in milliseconds and defaults to `Date.now()`.
- There is no separate stack trace field; put the stack in `message`.
- Calls are fire-and-forget and never throw. Logs are recorded only after `init()`
  resolves and `start()` has begun recording; otherwise they are dropped.

> **Log text is not masked.** `privacyConfig` does not apply to logs. Do not pass
> passwords, tokens, or other personal data.

`recordLogOptions` caps logs per session and message length (native defaults: 1000 logs, 2000 characters):

```js
await init({ apiKey: 'YOUR_API_KEY', recordLogOptions: { logCountThreshold: 500, maxMessageLength: 1000 } });
```

## Masking views

To mask certain views, add the `AmpMaskView` tag with the mask property `amp-mask` around the section to be masked

`<AmpMaskView>` lays out exactly like a plain `<View>` and works on both React Native architectures: on the New Architecture it is a native Fabric component, on the old architecture it uses the classic view managers.

```js
import { AmpMaskView } from '@amplitude/session-replay-react-native';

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
</AmpMaskView>;
```

## Unmasking views

To unmask views, add the `AmpMaskView` tag with the mask property `amp-unmask` around the section to be unmasked

```js
import { AmpMaskView } from '@amplitude/session-replay-react-native';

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
</AmpMaskView>;
```

## Tracking Web Views (Beta)

Web views are blocked by default and will not be tracked. If you'd like webviews to be tracked, you can manually unmask
them by doing the following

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
