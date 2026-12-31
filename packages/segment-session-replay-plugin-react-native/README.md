# @amplitude/segment-session-replay-plugin-react-native

Amplitude Segment Session Replay Plugin for React Native

## Installation

```sh
npm install @amplitude/segment-session-replay-plugin-react-native
```

### Dependencies

This plugin requires the following dependencies to be installed:

```sh
npm install @amplitude/session-replay-react-native @segment/analytics-react-native
```

**Important**: This plugin requires the `@segment/analytics-react-native-plugin-amplitude-session` plugin to extract session IDs from Amplitude integration data. Make sure to add this plugin to your Segment client **before** adding the session replay plugin.

## Usage

### Segment Session Replay Plugin

Add the segment session replay plugin to your Segment Analytics instance to automatically integrate Amplitude Session Replay with your Segment events.

```js
import { createSegmentSessionReplayPlugin } from '@amplitude/segment-session-replay-plugin-react-native';
import { createClient } from '@segment/analytics-react-native';
import { AmplitudeSessionPlugin } from '@segment/analytics-react-native-plugin-amplitude-session';

// Initialize Segment client
const segmentClient = createClient({
  writeKey: 'YOUR_SEGMENT_WRITE_KEY',
});

// Configure session replay plugin
const sessionReplayConfig = {
  apiKey: 'YOUR_AMPLITUDE_API_KEY',
  deviceId: 'YOUR_DEVICE_ID'
};

// Add the Amplitude session plugin first (required for session ID extraction)
segmentClient.add({ plugin: new AmplitudeSessionPlugin() });

// Add the session replay plugin to Segment
segmentClient.add({ plugin: createSegmentSessionReplayPlugin(sessionReplayConfig) });
```

### Plugin Configuration

The plugin accepts a `SegmentSessionReplayPluginConfig` object: every option from the
`SessionReplayConfig` of `@amplitude/session-replay-react-native`, plus:

| Option | Default | Description |
| --- | --- | --- |
| `autoStart` | `true` | Start recording as soon as the plugin is added to the Segment client. |

Set `autoStart: false` to control when recording begins, then call `start()` from
`@amplitude/session-replay-react-native` yourself:

```js
import { start } from '@amplitude/session-replay-react-native';

segmentClient.add({ plugin: createSegmentSessionReplayPlugin({ ...sessionReplayConfig, autoStart: false }) });

// later, once you're ready to record
await start();
```

### Automatic Integration

The plugin automatically:

1. **Initializes Session Replay**: Sets up Amplitude Session Replay with your configuration
2. **Starts Recording**: Begins recording once configured, unless `autoStart` is `false`
3. **Syncs Session Data**: Updates session ID and device ID for each Segment event
4. **Manages Lifecycle**: Handles start/stop operations for session replay

### Event Processing

For every event, the plugin:
- Extracts session ID from event properties or Amplitude integration data
- Extracts device ID from event context or anonymous ID
- Forwards both to Session Replay so the recording is attributed correctly

On Android, an Identify event without a session ID applies its traits to the active session.

Events are passed through unmodified; the plugin does not add properties to them.

### Targeted Replay Capture (Android)

When a targeting rule applies, it replaces the sample rate. The plugin forwards what
Session Replay needs to evaluate the rule:

- **Track events**, with their name and properties.
- **Screen events**, named `Viewed {name}`. This is the default in Segment's Amplitude
  (Actions) destination. A rule won't match screen events if you changed that mapping.
- **User traits**, as user properties.

This requires `@amplitude/session-replay-react-native` 1.3.0 or later. Update both
packages together.

### Jetpack Compose content (Android)

If your app displays Compose content, follow the
[Compose setup](https://github.com/amplitude/Amplitude-TypeScript/tree/main/packages/session-replay-react-native#jetpack-compose-content-android)
for `@amplitude/session-replay-react-native`.

