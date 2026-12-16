import { createPrivacyRecorderOptions, maskFn, parsePrivacyConfig } from '../src';

const validate = (selector: string) => {
  document.createDocumentFragment().querySelector(selector);
};

describe('shared DOM privacy contract', () => {
  test.each(['class="amp-mask"', 'data-amp-mask', 'class="configured"'])(
    'prioritizes %s above nested shadow hosts over a local unmask',
    (marker) => {
      document.body.innerHTML = `<section ${marker}><div></div></section>`;
      const host = document.querySelector('div');
      if (!host) throw new Error('Missing host');
      const inner = host.attachShadow({ mode: 'open' }).appendChild(document.createElement('div'));
      const root = inner.attachShadow({ mode: 'open' });
      const text = root.appendChild(document.createElement('span'));
      text.className = 'amp-unmask';
      const input = root.appendChild(document.createElement('input'));
      input.className = 'visible';
      const callback = jest.fn();
      for (const defaultMaskLevel of ['light', 'medium', 'conservative'] as const) {
        const options = createPrivacyRecorderOptions({
          defaultMaskLevel,
          maskSelector: ['.configured'],
          unmaskSelector: ['.visible'],
          maskAttributes: ['title'],
          maskTextFn: callback,
          maskInputFn: callback,
        });
        expect(options.maskTextFn('one two', text)).toBe('*** ***');
        expect(options.maskInputFn('value', input)).toBe('*****');
        expect(options.maskAttributeFn('title', 'name', text)).toBe('****');
        // Direct shadow-root text is delivered with its host by newer recorders.
        expect(options.maskTextFn('direct', inner)).toBe('******');
      }
      expect(callback).not.toHaveBeenCalled();
    },
  );

  test.each(['class="amp-unmask"', 'data-amp-unmask', 'class="visible"'])(
    'applies %s on a host when no mask takes priority',
    (marker) => {
      document.body.innerHTML = `<div ${marker}></div>`;
      const host = document.querySelector('div');
      if (!host) throw new Error('Missing host');
      const text = host.attachShadow({ mode: 'open' }).appendChild(document.createElement('span'));
      const options = createPrivacyRecorderOptions({ defaultMaskLevel: 'conservative', unmaskSelector: ['.visible'] });
      expect(options.maskTextFn('shown', text)).toBe('shown');
      text.setAttribute('data-amp-mask', '');
      expect(options.maskTextFn('hidden', text)).toBe('******');
    },
  );

  test('redacts explicitly routed text without a parent element', () => {
    const options = createPrivacyRecorderOptions({ defaultMaskLevel: 'light' });
    expect(options.maskTextFn('a b', null)).toBe('* *');
  });

  test('uses the supplied host for direct text on a light route with wildcard routing', () => {
    const options = createPrivacyRecorderOptions({
      defaultMaskLevel: 'light',
      urlMaskLevels: [{ match: '/private/**', maskLevel: 'conservative' }],
    });
    const host = document.createElement('div');
    host.attachShadow({ mode: 'open' }).append('text');
    expect(options.maskTextSelector).toBe('*');
    expect(options.maskTextFn('text', host)).toBe('text');
    host.className = 'amp-mask';
    expect(options.maskTextFn('text', host)).toBe('****');
  });

  test('masking attributes on ancestors beat unmasking descendants', () => {
    document.body.innerHTML = '<section data-amp-mask><span data-amp-unmask>secret</span></section>';
    const element = document.querySelector('span');
    expect(maskFn('text', { defaultMaskLevel: 'light' })('secret', element)).toBe('******');
  });

  test('attribute unmasking follows class unmasking and preserves whitespace', () => {
    document.body.innerHTML = '<section data-amp-unmask><span>hello world</span></section>';
    const element = document.querySelector('span');
    expect(maskFn('text', { defaultMaskLevel: 'conservative' })('hello world', element)).toBe('hello world');
  });

  test('URL changes are evaluated without rebuilding callbacks', () => {
    let url = 'https://example.com/public';
    const options = createPrivacyRecorderOptions(
      {
        defaultMaskLevel: 'medium',
        urlMaskLevels: [{ match: 'https://example.com/private/**', maskLevel: 'conservative' }],
      },
      () => url,
    );
    expect(options.maskTextSelector).toBe('*');
    expect(options.maskTextFn('secret', null)).toBe('secret');
    url = 'https://example.com/private';
    expect(options.maskTextFn('secret', null)).toBe('******');
  });

  test('attribute values use policy and style is never processed', () => {
    const element = document.createElement('input');
    const options = createPrivacyRecorderOptions({ maskAttributes: ['placeholder', 'style'] });
    expect(options.maskAttributeFn('placeholder', 'secret', element)).toBe('******');
    expect(options.maskAttributeFn('style', 'color:red', element)).toBe('color:red');
  });

  test('block attributes and classes are recognized without configuration', () => {
    expect(createPrivacyRecorderOptions().blockSelector).toBe('[data-amp-block]');
    expect(createPrivacyRecorderOptions().blockClass).toBe('amp-block');
    expect(createPrivacyRecorderOptions({ blockSelector: ['.secret'] }).blockSelector).toBe('.secret,[data-amp-block]');
  });

  test.each([
    null,
    [],
    { defaultMaskLevel: 'invalid' },
    { blockSelector: 42 },
    { maskSelector: [42] },
    { urlMaskLevels: [{ match: '*', maskLevel: 'invalid' }] },
    { blockSelector: '[' },
  ])('rejects malformed remote policy %j', (input) => {
    expect(() => parsePrivacyConfig(input, validate)).toThrow();
  });

  test('normalizes remote policy without retaining unknown fields or mutating input', () => {
    const input = { blockSelector: '.secret', futureField: 'ignored' };
    expect(parsePrivacyConfig(input, validate)).toEqual({ blockSelector: ['.secret'] });
    expect(input.blockSelector).toBe('.secret');
  });

  test('parsePrivacyConfig does not accept callbacks from remote policy', () => {
    const parsed = parsePrivacyConfig({ defaultMaskLevel: 'conservative', maskTextFn: 'x' }, validate);
    expect(parsed.maskTextFn).toBeUndefined();
  });

  test('recorder options route through custom maskTextFn', () => {
    const options = createPrivacyRecorderOptions({
      defaultMaskLevel: 'conservative',
      maskTextFn: (text) => text.toUpperCase(),
    });
    expect(options.maskTextSelector).toBe('*');
    expect(options.maskTextFn('abc', null)).toBe('ABC');
  });
});
