const {getDefaultConfig, mergeConfig} = require('@react-native/metro-config');

const core = '@amplitude/analytics-core';
const replayPlugin = '@amplitude/plugin-session-replay-react-native';

/**
 * Metro configuration
 * https://reactnative.dev/docs/metro
 *
 * @type {import('metro-config').MetroConfig}
 */
const config = {
  resolver: {
    resolveRequest(context, moduleName, platform) {
      // Only the local plugin needs Core's source on an unbuilt checkout.
      if (moduleName === core) {
        const origin = context.getPackageForModule(context.originModulePath);
        if (origin?.packageJson.name === replayPlugin) {
          return context.resolveRequest(context, `${core}/src/index`, platform);
        }
      }
      return context.resolveRequest(context, moduleName, platform);
    },
  },
};

module.exports = mergeConfig(getDefaultConfig(__dirname), config);
