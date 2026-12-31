import { readFileSync } from 'fs';
import { join } from 'path';

type Config = { modResults: { language: string; contents: string } };

jest.mock(
  'expo/config-plugins',
  () => ({
    withAppBuildGradle: (config: Config, mod: (config: Config) => Config) => mod(config),
  }),
  { virtual: true },
);

it('uses the same Gradle plugin version as the pinned Android SDK', () => {
  const sdkGradle = readFileSync(join(__dirname, '../android/build.gradle'), 'utf8');
  const sdkVersion = sdkGradle.match(
    /implementation\(['"]com\.amplitude:session-replay-android:(\d+\.\d+\.\d+)['"]\)/,
  )?.[1];
  const withSessionReplay = jest.requireActual<(config: Config) => Config>('../expo-compose');
  const config = withSessionReplay({ modResults: { language: 'groovy', contents: '' } });
  const pluginVersion = config.modResults.contents.match(/id "com\.amplitude\.session-replay" version "([^"]+)"/)?.[1];
  expect(sdkVersion).toBeDefined();
  expect(pluginVersion).toBe(sdkVersion);
});

it('ships the same config plugin as the standalone SDK', () => {
  const contents = readFileSync(join(__dirname, '../expo-compose.js'), 'utf8');
  const standalone = readFileSync(join(__dirname, '../../session-replay-react-native/expo-compose.js'), 'utf8');
  expect(contents).toBe(standalone);
});
