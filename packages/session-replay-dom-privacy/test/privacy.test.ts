import { createPrivacyRecorderOptions, maskFn, parsePrivacyConfig } from '../src';

const validate = (selector: string) => {
  document.createDocumentFragment().querySelector(selector);
};

describe('shared DOM privacy contract', () => {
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

describe('recorder policy across DOM boundaries', () => {
  test('routes all default controls and hidden fields through the input policy', () => {
    expect(createPrivacyRecorderOptions().maskInputOptions).toEqual(
      Object.fromEntries(
        'color date datetime-local email month number range search tel text time url week textarea select password hidden'
          .split(' ')
          .map((key) => [key, true]),
      ),
    );
  });

  test('editable text respects nested boundaries, explicit overrides and the current level', () => {
    const container = document.createElement('section');
    container.innerHTML =
      '<div contenteditable="plaintext-only"><b></b><i contenteditable="FALSE"></i><span class="public"></span></div>';
    const options = createPrivacyRecorderOptions({ unmaskSelector: ['.public'] });
    const bold = container.querySelector('b');
    expect(options.maskTextFn('abc', bold)).toBe('***');
    expect(options.maskTextFn('abc', container.querySelector('i'))).toBe('abc');
    expect(options.maskTextFn('abc', container.querySelector('span'))).toBe('abc');
    expect(options.maskTextFn('abc', container)).toBe('abc');
    expect(createPrivacyRecorderOptions({ defaultMaskLevel: 'light' }).maskTextFn('abc', bold)).toBe('abc');
    expect(createPrivacyRecorderOptions({ maskTextFn: () => 'custom' }).maskTextFn('abc', bold)).toBe('custom');
  });

  test.each(['class="amp-mask"', 'data-amp-mask', 'class="private"'])('honors %s outside nested roots', (marker) => {
    const outer = document.createElement('div');
    outer.innerHTML = '<section ' + marker + '><aside></aside></section>';
    const host = outer.querySelector('aside') as HTMLElement;
    const nested = document.createElement('div');
    host.attachShadow({ mode: 'open' }).appendChild(nested);
    const shadow = nested.attachShadow({ mode: 'open' });
    shadow.innerHTML = '<input data-amp-unmask>';
    const input = shadow.querySelector('input') as HTMLInputElement;
    for (const defaultMaskLevel of ['light', 'medium', 'conservative'] as const) {
      const opts = createPrivacyRecorderOptions({
        defaultMaskLevel,
        maskSelector: ['.private'],
        maskAttributes: ['placeholder'],
        maskTextFn: () => 'partial',
      });
      expect(opts.maskTextFn('abc', input)).toBe('***');
      expect(opts.maskInputFn('abc', input)).toBe('***');
      expect(opts.maskAttributeFn('placeholder', 'abc', input)).toBe('***');
    }
  });

  test('crosses hosts for unmask rules and tolerates plain fragments', () => {
    const host = document.createElement('div');
    const element = document.createElement('span');
    host.attachShadow({ mode: 'open' }).appendChild(element);
    const opts = createPrivacyRecorderOptions({ defaultMaskLevel: 'conservative', unmaskSelector: ['.public'] });
    host.className = 'public';
    expect(opts.maskTextFn('abc', element)).toBe('abc');
    host.className = 'amp-unmask';
    expect(opts.maskTextFn('abc', element)).toBe('abc');
    document.createDocumentFragment().appendChild(element);
    expect(opts.maskTextFn('abc', element)).toBe('***');
    expect(createPrivacyRecorderOptions({ defaultMaskLevel: 'light' }).maskTextFn('abc', null)).toBe('***');
  });
});
