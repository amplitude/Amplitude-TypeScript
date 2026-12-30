import { getElementSelectorRemoteConfig } from '../src/element-selector-remote-config';

describe('getElementSelectorRemoteConfig', () => {
  test('returns elementSelector unchanged without shadow overrides', () => {
    const elementSelector = { enabled: true, shadowDomEnabled: false };
    expect(getElementSelectorRemoteConfig({ elementSelector })).toBe(elementSelector);
    expect(getElementSelectorRemoteConfig({})).toBeUndefined();
  });

  test('lets elementInteractions shadow settings override elementSelector', () => {
    expect(
      getElementSelectorRemoteConfig({
        elementSelector: { enabled: true, shadowDomEnabled: false, maxShadowDomDepth: 1 },
        elementInteractions: { shadowDomEnabled: true, maxShadowDomDepth: 3 },
      }),
    ).toEqual({ enabled: true, shadowDomEnabled: true, maxShadowDomDepth: 3 });
  });

  test('applies shadow overrides without an elementSelector', () => {
    expect(getElementSelectorRemoteConfig({ elementInteractions: { shadowDomEnabled: true } })).toEqual({
      shadowDomEnabled: true,
    });
    expect(getElementSelectorRemoteConfig({ elementInteractions: { maxShadowDomDepth: 2 } })).toEqual({
      maxShadowDomDepth: 2,
    });
  });

  test('ignores shadow overrides of the wrong type', () => {
    expect(
      getElementSelectorRemoteConfig({
        elementSelector: { enabled: true },
        elementInteractions: { shadowDomEnabled: 'true', maxShadowDomDepth: '3' },
      }),
    ).toEqual({ enabled: true });
  });
});
