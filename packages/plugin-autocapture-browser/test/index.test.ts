import * as plugin from '../src';

describe('public API', () => {
  test('exports the capture rules', () => {
    for (const fn of [
      plugin.getClosestElement,
      plugin.getElementSelectorRemoteConfig,
      plugin.isUntrackedInputType,
      plugin.isUrlAllowed,
      plugin.shadowModeFromConfig,
    ]) {
      expect(typeof fn).toBe('function');
    }
  });
});
